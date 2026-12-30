'use client'

import { useId } from 'react'
import { Input } from '@/components/ui/Field'
import { cn } from '@/lib/utils'
import { usePhotoPicker, type PhotoPickerOptions } from './usePhotoPicker'

export interface PhotoPickerProps extends PhotoPickerOptions {
  id: string
  /** The form field the photos are sent as. Leave out when `onReady` handles them. */
  name?: string
  required?: boolean
  /** True while the form is being sent. */
  sending?: boolean
  /** Only where no <Field> label points at `id`. */
  'aria-label'?: string
}

/**
 * The one way photos and logos are added anywhere in Doorlink: pick, see
 * them, take one out, send. Big photos are made smaller on the way in.
 */
export function PhotoPicker({ id, name, required, sending = false, 'aria-label': ariaLabel, ...options }: PhotoPickerProps) {
  const { enhanced, inputRef, photos, problems, progress, onChange, remove } = usePhotoPicker(options)
  const statusId = useId()
  const { max, logo = false } = options
  const thing = logo ? 'logo' : 'photo'
  const full = max > 1 && photos.length >= max
  const busy = Boolean(progress) || sending
  const prompt = photos.length === 0 ? `Add ${max > 1 ? 'photos' : `a ${thing}`}` : max > 1 ? 'Add another photo' : `Change ${thing}`

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={logo ? 'Chosen logo' : 'Chosen photos'}>
          {photos.map((photo, index) => (
            <li
              key={photo.id}
              className={cn('relative h-24 overflow-hidden rounded-md border border-line bg-rail', logo ? 'w-40' : 'w-24')}
            >
              <img
                src={photo.url}
                alt={logo ? 'Your new logo' : `Photo ${index + 1}`}
                className={cn('size-full', logo ? 'object-contain p-2' : 'object-cover')}
              />
              {!busy && (
                <button
                  type="button"
                  onClick={() => {
                    remove(photo.id)
                    inputRef.current?.focus()
                  }}
                  aria-label={logo ? 'Remove logo' : `Remove photo ${index + 1}`}
                  className="absolute right-0 top-0 flex size-11 items-start justify-end p-1 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal"
                >
                  <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full bg-graphite text-base leading-none text-rail">
                    ×
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Before the page's script runs this is a plain file field; after, the
          same field sits invisibly over the button so it still takes taps,
          keys, dropped files and the browser's own "required" message. */}
      <div
        className={cn(
          enhanced && full && 'sr-only',
          enhanced &&
            !full &&
            'relative flex min-h-14 items-center justify-center gap-2 rounded-md border border-dashed border-edge bg-rail px-4 py-3 text-sm font-medium text-signal hover:border-signal hover:bg-signal/5 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-signal',
          enhanced && busy && 'pointer-events-none'
        )}
      >
        {enhanced && (
          <span aria-hidden="true" className="flex items-center gap-2">
            {progress ? (
              `Getting ${max > 1 ? 'photos' : `your ${thing}`} ready…`
            ) : (
              <>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
                {prompt}
              </>
            )}
          </span>
        )}
        <Input
          ref={inputRef}
          id={id}
          name={name}
          type="file"
          // Once we can shrink and convert, take any image: an iPhone then
          // hands over a JPEG, and anything unusable gets a plain explanation.
          accept={enhanced ? 'image/*' : 'image/jpeg,image/png,image/webp'}
          multiple={max > 1}
          required={required}
          tabIndex={full ? -1 : undefined}
          aria-label={ariaLabel}
          aria-describedby={statusId}
          onChange={onChange}
          className={enhanced ? 'absolute inset-0 h-full cursor-pointer opacity-0' : 'h-auto min-h-11 py-2'}
        />
      </div>

      {progress && progress.of > 1 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
          <div
            className="h-full rounded-full bg-signal motion-safe:transition-[width]"
            style={{ width: `${Math.max(8, (progress.done / progress.of) * 100)}%` }}
          />
        </div>
      )}
      <p id={statusId} role="status" className="text-micro text-zinc-deep empty:hidden">
        {progress
          ? progress.of > 1
            ? `Getting photo ${Math.min(progress.done + 1, progress.of)} of ${progress.of} ready…`
            : ''
          : sending && photos.length > 0
            ? `Sending your ${thing}${photos.length > 1 ? 's' : ''}. Keep this page open.`
            : max > 1 && photos.length > 0
              ? `${photos.length} of ${max} added.`
              : ''}
      </p>
      {problems.length > 0 && (
        <div role="alert" className="flex flex-col gap-1 text-sm text-bad">
          {problems.map((problem, index) => (
            <p key={index}>{problem}</p>
          ))}
        </div>
      )}
      <noscript>
        <p className="text-micro text-zinc-deep">{max > 1 ? 'Keep the photos under 4 MB in total.' : 'Keep the file under 4 MB.'}</p>
      </noscript>
    </div>
  )
}
