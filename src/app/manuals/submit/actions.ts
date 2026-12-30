'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { can } from '@/lib/rbac'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { prisma } from '@/lib/prisma'
import { rateLimit, tooManyMessage } from '@/lib/rate-limit'
import { canUpload, readStoredFile, removeStoredFile, signedUploadUrl } from '@/lib/storage'
import { createSubmission } from '@/lib/manuals/submissions'
import {
  ACCEPTED_EXTENSIONS,
  MAX_FILE_BYTES,
  directUploadKey,
  safeDisplayFilename,
  validateUpload,
} from '@/lib/manuals/submission-files'
import { issueUploadTicket, readUploadTicket } from '@/lib/manuals/upload-ticket'

export type SubmitState = {
  error?: string
  ok?: boolean
  reference?: string
  /** The file is safely in storage; only the details need another go. */
  keepUpload?: boolean
}

export type UploadStart = { ok: true; url: string; ticket: string } | { ok: false; error: string }

const TOO_LARGE = `That file is larger than the ${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB limit.`

const schema = z.object({
  manufacturerName: z.string().trim().min(1, 'Which manufacturer made it?').max(120),
  productName: z.string().trim().min(1, 'What is the product called?').max(160),
  modelCode: z.string().trim().min(1, 'The model number is on the unit or the manual.').max(80),
  categorySlug: z.string().trim().min(1, 'Pick the closest category.').max(80),
  // Optional throughout, per the brief: a submitter must not be blocked
  // on things they cannot reasonably know about someone else's hardware.
  serialNumber: z.string().trim().max(120).optional().transform((v) => v || null),
  year: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number.parseInt(v, 10) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 1950 && v <= new Date().getFullYear() + 1), {
      message: 'That year does not look right.',
    }),
  description: z.string().trim().max(2000).optional().transform((v) => v || null),
})

function readDetails(formData: FormData) {
  return schema.safeParse({
    manufacturerName: formData.get('manufacturerName'),
    productName: formData.get('productName'),
    modelCode: formData.get('modelCode'),
    categorySlug: formData.get('categorySlug'),
    serialNumber: formData.get('serialNumber') ?? undefined,
    year: formData.get('year') ?? undefined,
    description: formData.get('description') ?? undefined,
  })
}

/**
 * Step one of sending a manual straight from the browser to storage: who
 * you are, the details and the claimed size are checked before any address
 * is handed out. None of that is trusted afterwards; `submitManual` reads
 * the file itself.
 */
export async function startManualUpload(formData: FormData): Promise<UploadStart> {
  const session = await getSession()
  if (!session) return { ok: false, error: 'Sign in to add a manual.' }
  if (!can(session.role, 'manual:submit')) return { ok: false, error: 'This account cannot add manuals.' }

  const parsed = readDetails(formData)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the details and try again.' }

  const filename = String(formData.get('filename') ?? '')
  const size = Number(formData.get('fileSize'))
  if (!Number.isInteger(size) || size <= 0) return { ok: false, error: 'Choose the manual file to upload.' }
  if (size > MAX_FILE_BYTES) return { ok: false, error: TOO_LARGE }
  const key = directUploadKey(filename)
  if (!key) return { ok: false, error: `Upload a ${ACCEPTED_EXTENSIONS.join(', ')} file.` }

  const limit = await rateLimit(`manualUpload:${session.userId}`, 20, 24 * 60 * 60)
  if (!limit.ok) return { ok: false, error: tooManyMessage(limit) }

  const url = canUpload() ? await signedUploadUrl(key) : null
  if (!url) return { ok: false, error: 'Manuals can’t be uploaded right now. Try again in a few minutes.' }
  return {
    ok: true,
    url,
    ticket: issueUploadTicket({ userId: session.userId, key, filename: safeDisplayFilename(filename) }),
  }
}

type ReceivedFile =
  | { ok: true; filename: string; bytes: Uint8Array; storedKey?: string }
  | { ok: false; error: string; keepUpload?: boolean }

/** Step two: fetches what the browser really sent and checks it before anything is recorded. */
async function collectDirectUpload(ticketValue: string, userId: string): Promise<ReceivedFile> {
  const ticket = readUploadTicket(ticketValue, userId)
  if (!ticket) return { ok: false, error: 'That upload has expired. Choose the file and send it again.' }
  if (await prisma.manualSubmission.findFirst({ where: { fileKey: ticket.key }, select: { id: true } }))
    return { ok: false, error: 'That manual has already been sent.' }

  const stored = await readStoredFile(ticket.key, MAX_FILE_BYTES)
  if (!stored.ok) {
    if (stored.reason === 'too-large') await removeStoredFile(ticket.key)
    if (stored.reason === 'unavailable')
      return { ok: false, keepUpload: true, error: 'Your file arrived but can’t be checked right now. Try again in a moment.' }
    return { ok: false, error: stored.reason === 'too-large' ? TOO_LARGE : 'The file didn’t arrive. Send it again.' }
  }

  const verdict = validateUpload({ filename: ticket.filename, sizeBytes: stored.bytes.byteLength, head: stored.bytes.subarray(0, 16) })
  // The type it was stored under is what a reviewer's browser will believe, so it must be true.
  if (!verdict.ok || verdict.detectedMime !== stored.contentType) {
    await removeStoredFile(ticket.key)
    return { ok: false, error: verdict.message ?? 'That file could not be accepted. Choose it again.' }
  }
  return { ok: true, filename: ticket.filename, bytes: stored.bytes, storedKey: ticket.key }
}

/** The manual sent with the form itself, as a browser without script does. */
async function collectFormFile(file: FormDataEntryValue | null): Promise<ReceivedFile> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'Choose the manual file to upload.' }
  // Checked before the bytes are read into memory. The real validation
  // happens on the bytes themselves in createSubmission — this is only
  // here so a hostile upload is refused before it is buffered.
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: TOO_LARGE }
  return { ok: true, filename: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }
}

export async function submitManual(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  const session = await getSession()
  if (!session) return { error: 'Sign in to add a manual.' }
  if (!can(session.role, 'manual:submit')) {
    return { error: 'This account cannot add manuals.' }
  }

  const parsed = readDetails(formData)
  if (!parsed.success) {
    return { keepUpload: true, error: parsed.error.issues[0]?.message ?? 'Check the details and try again.' }
  }

  try {
    const ticket = formData.get('uploadTicket')
    if (!ticket) {
      const limit = await rateLimit(`manualUpload:${session.userId}`, 20, 24 * 60 * 60)
      if (!limit.ok) return { error: tooManyMessage(limit) }
    }
    const received = ticket ? await collectDirectUpload(String(ticket), session.userId) : await collectFormFile(formData.get('file'))
    if (!received.ok) return { error: received.error, keepUpload: received.keepUpload }

    const result = await createSubmission({
      submittedById: session.userId,
      ...parsed.data,
      filename: received.filename,
      bytes: received.bytes,
      storedKey: received.storedKey,
    })
    if (!result.ok) return { error: result.message }

    revalidatePath('/manuals/submit')
    return { ok: true, reference: result.reference }
  } catch (error) {
    if (isDatabaseUnreachable(error)) {
      return { keepUpload: true, error: "Can't reach the database right now. Nothing was saved. Try again shortly." }
    }
    throw error
  }
}
