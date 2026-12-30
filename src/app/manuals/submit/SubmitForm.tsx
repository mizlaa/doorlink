'use client'

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, Field, Input, Select, Textarea } from '@/components/ui'
import { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES, validateUpload } from '@/lib/manuals/submission-files'
import { sendFile } from '@/lib/uploads/send-file'
import { startManualUpload, submitManual, type SubmitState } from './actions'

export function SubmitForm({ categories }: { categories: Array<{ slug: string; name: string }> }) {
  const [state, action, checking] = useActionState<SubmitState, FormData>(submitManual, {})
  // How much of the file has gone, 0 to 1. Null when nothing is being sent.
  const [sent, setSent] = useState<number | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  // A file already in storage isn't sent twice when only a detail needs fixing.
  const uploaded = useRef<{ file: string; ticket: string } | null>(null)
  useEffect(() => {
    if (!state.keepUpload) uploaded.current = null
  }, [state])

  const sending = sent !== null
  const error = problem ?? (sending || checking ? null : state.error)

  /**
   * Manuals are too big to pass through the web server, so the file goes
   * straight to storage and only the details go with the form. Without
   * script the form posts the file itself, within the host's smaller limit.
   */
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending || checking) return
    const details = new FormData(event.currentTarget)
    const file = details.get('file')
    details.delete('file')
    if (!(file instanceof File)) return
    setProblem(null)

    const same = `${file.name}:${file.size}:${file.lastModified}`
    if (uploaded.current?.file !== same) {
      setSent(0)
      const failure = await upload(file, details, same)
      setSent(null)
      if (failure) return setProblem(failure)
    }
    details.set('uploadTicket', uploaded.current!.ticket)
    startTransition(() => action(details))
  }

  async function upload(file: File, details: FormData, same: string): Promise<string | null> {
    try {
      const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
      const verdict = validateUpload({ filename: file.name, sizeBytes: file.size, head })
      if (!verdict.ok) return verdict.message ?? 'That file can’t be used.'

      const request = new FormData()
      details.forEach((value, key) => request.append(key, value))
      request.set('filename', file.name)
      request.set('fileSize', String(file.size))
      const start = await startManualUpload(request)
      if (!start.ok) return start.error
      if (!(await sendFile(start.url, file, verdict.detectedMime!, setSent)))
        return 'The file didn’t get through. Check your connection and send it again.'
      uploaded.current = { file: same, ticket: start.ticket }
      return null
    } catch {
      return 'The file didn’t get through. Check your connection and send it again.'
    }
  }

  if (state.ok) {
    return (
      <div className="rounded border border-line bg-rail p-6">
        <h2 className="text-lg font-semibold text-graphite">Thank you, it&apos;s with us</h2>
        <p className="mt-2 max-w-prose text-sm text-graphite-soft">
          Your reference is <strong className="font-mono">{state.reference}</strong>. Quote it if you need
          to ask about this upload.
        </p>
        <p className="mt-3 max-w-prose text-sm text-graphite-soft">
          It is not in the library yet. An automated check looks at the document first, and then a person
          reads it and decides. You&apos;ll get a notification either way, and if we need to ask you
          something.
        </p>
      </div>
    )
  }

  return (
    <form action={action} onSubmit={onSubmit} className="flex flex-col gap-5">
      <Field label="Manufacturer or brand" htmlFor="manufacturerName">
        <Input id="manufacturerName" name="manufacturerName" required maxLength={120} autoComplete="off" />
      </Field>

      <Field label="Product name" htmlFor="productName" hint="What the unit is called, such as “Controll-A-Door 4”.">
        <Input id="productName" name="productName" required maxLength={160} autoComplete="off" />
      </Field>

      <Field
        label="Model number"
        htmlFor="modelCode"
        hint="Usually on a label on the motor or the first page of the manual."
      >
        <Input id="modelCode" name="modelCode" required maxLength={80} autoComplete="off" />
      </Field>

      <Field label="Type of equipment" htmlFor="categorySlug">
        <Select id="categorySlug" name="categorySlug" required defaultValue="">
          <option value="" disabled>
            Choose the closest one
          </option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </Select>
      </Field>

      {/* Everything below is optional on purpose — nobody should be
          blocked from contributing a manual because they cannot read a
          serial number off someone else's motor. */}
      <Field label="Serial number (optional)" htmlFor="serialNumber">
        <Input id="serialNumber" name="serialNumber" maxLength={120} autoComplete="off" />
      </Field>

      <Field label="Year (optional)" htmlFor="year" hint="Roughly when it was made or installed, if you know.">
        <Input id="year" name="year" inputMode="numeric" pattern="[0-9]*" maxLength={4} autoComplete="off" />
      </Field>

      <Field
        label="Anything else (optional)"
        htmlFor="description"
        hint="Where it came from, what it covers, anything a reviewer should know."
      >
        <Textarea id="description" name="description" maxLength={2000} />
      </Field>

      <Field
        label="The manual"
        htmlFor="file"
        hint={`PDF, Word or a photo, up to ${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB.`}
      >
        <Input id="file" name="file" type="file" required accept={ACCEPTED_EXTENSIONS.join(',')} className="h-auto min-h-11 py-2" />
      </Field>
      <noscript>
        <p className="text-micro text-zinc-deep">Keep the file under 4 MB. Turn on JavaScript to send bigger ones.</p>
      </noscript>

      {sending || checking ? (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-sm text-graphite">
            {checking ? 'Uploaded. Checking the manual, which can take a few minutes. Keep this page open.' : 'Uploading. Keep this page open.'}
          </p>
          <div
            role="progressbar"
            aria-label="Upload"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={checking ? 100 : Math.round((sent ?? 0) * 100)}
            className="h-2 overflow-hidden rounded-full bg-line"
          >
            <div
              className="h-full rounded-full bg-signal motion-safe:transition-[width]"
              style={{ width: `${checking ? 100 : Math.max(3, (sent ?? 0) * 100)}%` }}
            />
          </div>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-md border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">
          {error}
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={sending || checking}>
          {checking ? 'Checking…' : sending ? 'Uploading…' : 'Send for review'}
        </Button>
      </div>
    </form>
  )
}
