'use client'

import { useState, useTransition } from 'react'
import { revealListingContactAction, type ContactRevealResult } from '@/lib/listing-contact'
import { Button } from '@/components/ui/Button'

export function InterestedButton({ listingId }: { listingId: string }) {
  const [isPending, startTransition] = useTransition()
  const [result, setResult] = useState<ContactRevealResult | null>(null)

  function handleClick() {
    startTransition(async () => {
      setResult(await revealListingContactAction(listingId))
    })
  }

  if (result?.email) {
    return (
      <p className="text-sm text-graphite">
        Contact {result.name}:{' '}
        <a href={`mailto:${result.email}`} className="font-medium text-signal hover:text-signal-hover">
          {result.email}
        </a>
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="secondary" className="w-full" onClick={handleClick} disabled={isPending}>
        {isPending ? 'Loading…' : 'Get seller’s contact'}
      </Button>
      {result?.error && <p className="text-sm text-bad">{result.error}</p>}
    </div>
  )
}
