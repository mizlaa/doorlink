'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useFormStatus } from 'react-dom'
import { cn } from '@/lib/utils'
import { Button } from './Button'

/**
 * The submit button for anything that can't be undone. The first tap asks,
 * in place; only the second one submits the form it sits in.
 *
 *   <form action={deleteThing}>
 *     <input type="hidden" name="id" value={id} />
 *     <ConfirmButton question="Delete Northgate?" />
 *   </form>
 */
export function ConfirmButton({
  label = 'Delete',
  question,
  confirmLabel = `Yes, ${label.toLowerCase()}`,
  pendingLabel = 'Working…',
  className,
  questionClassName,
}: {
  label?: string
  question: string
  confirmLabel?: string
  pendingLabel?: string
  className?: string
  /** For the question and its two answers, when they need to line up with something else. */
  questionClassName?: string
}) {
  const [asking, setAsking] = useState(false)
  const { pending } = useFormStatus()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)
  const wasAsking = useRef(false)
  const wasPending = useRef(false)

  // The safe answer takes the focus, so a stray Enter keeps the thing.
  useEffect(() => {
    if (asking) keepRef.current?.focus()
    else if (wasAsking.current) triggerRef.current?.focus()
    wasAsking.current = asking
  }, [asking])

  // Finished but still here: it was refused, so go back to the start and let the message show.
  useEffect(() => {
    if (wasPending.current && !pending) setAsking(false)
    wasPending.current = pending
  }, [pending])

  if (!asking) {
    return (
      <Button
        key="ask"
        ref={triggerRef}
        type="button"
        variant="ghost"
        className={cn('px-3 text-bad hover:bg-bad/5', className)}
        onClick={() => setAsking(true)}
      >
        {label}
      </Button>
    )
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') setAsking(false)
  }

  return (
    <div
      role="group"
      aria-label={question}
      onKeyDown={handleKeyDown}
      className={cn('flex flex-wrap items-center gap-2', questionClassName)}
    >
      <p className="text-sm font-medium text-graphite">{question}</p>
      <div className="flex gap-2">
        <Button key="yes" type="submit" disabled={pending} className="bg-bad px-3 hover:bg-bad/90">
          {pending ? pendingLabel : confirmLabel}
        </Button>
        <Button
          key="keep"
          ref={keepRef}
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => setAsking(false)}
          className="px-3"
        >
          Keep
        </Button>
      </div>
    </div>
  )
}
