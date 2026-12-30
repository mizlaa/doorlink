'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  LOGO_STEPS,
  PHOTO_STEPS,
  REQUEST_BUDGET_BYTES,
  fitToBudget,
  refusePhoto,
  takeWhatFits,
  unreadablePhoto,
  type PlannedPhoto,
} from '@/lib/uploads/photo-plan'
import { shrinkPhoto } from '@/lib/uploads/shrink-photo'

type Photo = PlannedPhoto<File, File> & { id: number; url: string }

export interface PhotoPickerOptions {
  max: number
  /** Logos keep a clear background; photos become JPEGs. */
  logo?: boolean
  /** The most one file may weigh, where the server's own limit is lower than the shared one. */
  maxBytes?: number
  /** Pass something new (such as a successful form state) to empty the picker. */
  clearWhen?: unknown
  /** The ready-to-send files, for forms that don't send the input itself. */
  onReady?: (files: File[]) => void
}

const never = () => () => {}

/** Whether this browser lets a page put the smaller photos back into the file field. */
function canReplaceFiles(): boolean {
  try {
    return typeof DataTransfer === 'function' && Boolean(new DataTransfer().items)
  } catch {
    return false
  }
}

/**
 * Shrinks chosen photos and puts the small versions back into the real file
 * field, so any form that sends that field works unchanged. Until the page's
 * script is running the field is an ordinary one, checked by the server.
 */
export function usePhotoPicker({ max, logo = false, maxBytes, clearWhen, onReady }: PhotoPickerOptions) {
  const enhanced = useSyncExternalStore(never, canReplaceFiles, () => false)
  const inputRef = useRef<HTMLInputElement>(null)
  const photosRef = useRef<Photo[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [problems, setProblems] = useState<string[]>([])
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null)

  const nextId = useRef(1)
  const working = useRef(false)
  // Clearing or picking again makes work already under way stale.
  const round = useRef(0)
  const waitingSubmit = useRef<{ submitter: HTMLElement | null } | null>(null)
  const onReadyRef = useRef(onReady)
  useEffect(() => {
    onReadyRef.current = onReady
  })

  /** The field always holds exactly the photos on screen. */
  const publish = useCallback((next: Photo[]) => {
    photosRef.current = next
    setPhotos(next)
    const files = next.flatMap((photo) => (photo.output ? [photo.output] : []))
    if (inputRef.current) {
      const transfer = new DataTransfer()
      files.forEach((file) => transfer.items.add(file))
      inputRef.current.files = transfer.files
    }
    onReadyRef.current?.(files)
  }, [])

  const clear = useCallback(() => {
    round.current += 1
    working.current = false
    waitingSubmit.current = null
    photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url))
    setProgress(null)
    setProblems([])
    publish([])
  }, [publish])

  const add = useCallback(
    async (chosen: File[]) => {
      if (working.current) return
      const kept = max === 1 ? [] : photosRef.current
      const { taken, message } = takeWhatFits(chosen, kept.length, max)
      const notes = message ? [message] : []
      const mine = ++round.current
      working.current = true
      setProblems([])
      setProgress({ done: 0, of: taken.length })

      const steps = logo ? LOGO_STEPS : PHOTO_STEPS
      const limits = {
        totalBytes: REQUEST_BUDGET_BYTES,
        perPhotoBytes: maxBytes,
        steps,
        encode: (source: File, step: (typeof steps)[number]) => shrinkPhoto(source, step, logo),
      }
      const added: Photo[] = []
      for (const [index, file] of taken.entries()) {
        const refusal = refusePhoto(file)
        if (refusal) notes.push(refusal)
        else {
          const photo: Photo = { id: nextId.current++, source: file, step: 0, output: null, url: '' }
          try {
            if (await fitToBudget([photo], limits)) added.push(photo)
            else notes.push(`${file.name} is still too big after shrinking. Try a simpler image.`)
          } catch {
            notes.push(unreadablePhoto(file))
          }
        }
        if (round.current !== mine) return
        setProgress({ done: index + 1, of: taken.length })
      }

      // A replacement that didn't work leaves the one already there alone.
      let all = max === 1 && added.length === 0 ? photosRef.current : [...kept, ...added]
      try {
        if (!(await fitToBudget(all, limits))) {
          notes.push('Together these photos are too big to send. Send some now and the rest after.')
          all = kept
        }
      } catch {
        // The phone ran out of memory part-way. What was ready before still is.
        notes.push('Those photos couldn’t be prepared. Add them one at a time.')
        all = kept.filter((photo) => photo.output)
      }
      if (round.current !== mine) return

      // Previews show what will be sent, so they are refreshed if a photo shrank again.
      const before = photosRef.current
      const next = all.map((photo) => ({ ...photo, url: URL.createObjectURL(photo.output!) }))
      before.forEach((photo) => URL.revokeObjectURL(photo.url))
      working.current = false
      setProgress(null)
      setProblems(notes)
      publish(next)

      // Someone who pressed send early gets their send, unless there is something to read first.
      const waiting = waitingSubmit.current
      waitingSubmit.current = null
      if (waiting && notes.length === 0) inputRef.current?.form?.requestSubmit(waiting.submitter)
    },
    [logo, max, maxBytes, publish]
  )

  const remove = useCallback(
    (id: number) => {
      if (working.current) return
      const gone = photosRef.current.find((photo) => photo.id === id)
      if (gone) URL.revokeObjectURL(gone.url)
      setProblems([])
      publish(photosRef.current.filter((photo) => photo.id !== id))
    },
    [publish]
  )

  const onChange = useCallback(() => {
    if (!enhanced) return
    const input = inputRef.current
    const chosen = Array.from(input?.files ?? [])
    // Closing the chooser without picking empties the field in some browsers.
    if (chosen.length === 0) publish(photosRef.current)
    else void add(chosen)
  }, [add, enhanced, publish])

  useEffect(() => {
    const form = inputRef.current?.form
    if (!enhanced || !form) return
    // Photos chosen before the page finished loading.
    if (photosRef.current.length === 0 && inputRef.current?.files?.length) onChange()

    const hold = (event: SubmitEvent) => {
      const offline = navigator.onLine === false && photosRef.current.length > 0
      if (!working.current && !offline) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (working.current) waitingSubmit.current = { submitter: event.submitter }
      else setProblems(['You’re offline. Your photos are still here. Send them when you have signal.'])
    }
    // Capture, so this runs before the form's own handler sends anything.
    form.addEventListener('submit', hold, true)
    form.addEventListener('reset', clear)
    return () => {
      form.removeEventListener('submit', hold, true)
      form.removeEventListener('reset', clear)
    }
  }, [clear, enhanced, onChange])

  useEffect(() => {
    if (clearWhen) clear()
  }, [clear, clearWhen])

  useEffect(
    () => () => {
      round.current += 1
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url))
    },
    []
  )

  return { enhanced, inputRef, photos, problems, progress, onChange, remove }
}
