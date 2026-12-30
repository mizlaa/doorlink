import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_FILE_BYTES } from '@/lib/manuals/submission-files'

const session = { userId: 'user_1', role: 'CUSTOMER' }
const createSubmission = vi.fn(async (_input: { filename: string; storedKey?: string; bytes: Uint8Array }) => ({
  ok: true as const,
  reference: 'MAN-1',
}))
const alreadySent = vi.fn(async () => null as { id: string } | null)
const allowed = vi.fn(async () => ({ ok: true, remaining: 1, retryAfter: 60 }))

vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('@/lib/auth', () => ({ getSession: async () => session }))
vi.mock('@/lib/rbac', () => ({ can: () => true }))
vi.mock('@/lib/prisma', () => ({ prisma: { manualSubmission: { findFirst: () => alreadySent() } } }))
vi.mock('@/lib/db-errors', () => ({ isDatabaseUnreachable: () => false }))
vi.mock('@/lib/rate-limit', () => ({
  rateLimit: () => allowed(),
  limitFor: () => allowed(),
  tooManyMessage: () => 'Too many attempts.',
}))
vi.mock('@/lib/manuals/submissions', () => ({
  createSubmission: (input: never) => createSubmission(input),
}))

import { startManualUpload, submitManual } from './actions'

const ROOT = 'https://example.supabase.co/storage/v1'

// Supabase Storage's answers, over the few addresses this uses.
const objects = new Map<string, { bytes: Uint8Array<ArrayBuffer>; type: string }>()
async function fakeStorage(url: string, init: RequestInit = {}): Promise<Response> {
  const path = url.replace(ROOT, '')
  const key = path.replace(/^\/object\/(upload\/sign\/|authenticated\/)?doorlink-documents\//, '').split('?')[0]
  if (init.method === 'POST' && path.startsWith('/object/upload/sign/')) return Response.json({ url: `${path}?token=t` })
  if (init.method === 'DELETE') return Response.json({ deleted: objects.delete(key) })
  const object = objects.get(key)
  return object
    ? new Response(object.bytes, { headers: { 'content-type': object.type } })
    : Response.json({ error: 'not_found' }, { status: 400 })
}

function details(extra: Record<string, string> = {}): FormData {
  const form = new FormData()
  const values = { manufacturerName: 'Merlin', productName: 'Tiltmaster', modelCode: 'MT60', categorySlug: 'openers', ...extra }
  Object.entries(values).forEach(([key, value]) => form.set(key, value))
  return form
}

const file = (start: string, size = 6 * 1024 * 1024) => {
  const bytes = new Uint8Array(size)
  bytes.set(new TextEncoder().encode(start))
  return bytes
}

/** What the browser does between the two steps. */
async function upload(bytes: Uint8Array<ArrayBuffer>, type = 'application/pdf'): Promise<FormData> {
  const start = await startManualUpload(details({ filename: 'mt60.pdf', fileSize: String(bytes.length) }))
  if (!start.ok) throw new Error(start.error)
  objects.set(start.url.split('doorlink-documents/')[1].split('?')[0], { bytes, type })
  return details({ uploadTicket: start.ticket })
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role-test')
  vi.stubEnv('SUPABASE_STORAGE_BUCKET', 'doorlink-documents')
  vi.stubGlobal('fetch', fakeStorage)
  objects.clear()
  createSubmission.mockClear()
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('sending a manual straight to storage', () => {
  it('records the file that really arrived, where it already is', async () => {
    const form = await upload(file('%PDF-1.7'))
    expect(await submitManual({}, form)).toMatchObject({ ok: true, reference: 'MAN-1' })
    const input = createSubmission.mock.calls[0][0]
    expect(input.filename).toBe('mt60.pdf')
    expect(input.bytes.byteLength).toBe(6 * 1024 * 1024)
    expect(objects.has(input.storedKey!)).toBe(true)
  })

  it('refuses and removes a file that is not what it was called', async () => {
    const form = await upload(file('MZ'))
    expect((await submitManual({}, form)).error).toMatch(/not a type/)
    expect(createSubmission).not.toHaveBeenCalled()
    expect(objects.size).toBe(0)
  })

  it('refuses a real PDF stored under a type a browser would run', async () => {
    const form = await upload(file('%PDF-1.7<script>'), 'text/html')
    expect((await submitManual({}, form)).error).toBeTruthy()
    expect(objects.size).toBe(0)
  })

  it('refuses and removes a file bigger than was promised', async () => {
    const form = await upload(file('%PDF-1.7', 10))
    const [key] = objects.keys()
    objects.set(key, { bytes: file('%PDF-1.7', MAX_FILE_BYTES + 1), type: 'application/pdf' })
    expect((await submitManual({}, form)).error).toMatch(/25 MB/)
    expect(objects.size).toBe(0)
  })

  it('says so when nothing arrived, or it was already sent', async () => {
    const form = await upload(file('%PDF-1.7'))
    alreadySent.mockResolvedValueOnce({ id: 'sub_1' })
    expect((await submitManual({}, form)).error).toMatch(/already been sent/)
    objects.clear()
    expect((await submitManual({}, form)).error).toMatch(/didn’t arrive/)
    expect(createSubmission).not.toHaveBeenCalled()
  })

  it('keeps the upload when only a detail is wrong', async () => {
    const form = await upload(file('%PDF-1.7'))
    form.set('year', '1200')
    expect(await submitManual({}, form)).toMatchObject({ keepUpload: true })
    expect(objects.size).toBe(1)
    form.set('year', '2019')
    expect(await submitManual({}, form)).toMatchObject({ ok: true })
  })

  it('hands out no address for a file it would never take, or past the limit', async () => {
    expect(await startManualUpload(details({ filename: 'a.exe', fileSize: '10' }))).toMatchObject({ ok: false })
    expect(await startManualUpload(details({ filename: 'a.pdf', fileSize: String(MAX_FILE_BYTES + 1) }))).toMatchObject({ ok: false })
    expect(await startManualUpload(details({ filename: 'a.pdf', fileSize: '10', modelCode: '' }))).toMatchObject({ ok: false })
    allowed.mockResolvedValueOnce({ ok: false, remaining: 0, retryAfter: 60 })
    expect(await startManualUpload(details({ filename: 'a.pdf', fileSize: '10' }))).toMatchObject({ ok: false, error: 'Too many attempts.' })
  })
})

describe('sending a manual with the form itself', () => {
  it('still works without script', async () => {
    const form = details()
    form.set('file', new File([file('%PDF-1.7', 2000)], 'mt60.pdf', { type: 'application/pdf' }))
    expect(await submitManual({}, form)).toMatchObject({ ok: true })
    expect(createSubmission.mock.calls[0][0].storedKey).toBeUndefined()
  })
})
