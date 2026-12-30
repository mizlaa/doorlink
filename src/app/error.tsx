'use client'

import { startTransition } from 'react'
import { useRouter } from 'next/navigation'
import { SecondaryLink } from '@/components/business/ui'
import { Button } from '@/components/ui/Button'

/** Shown inside the normal header and footer when a page or a button fails. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter()

  // Reset alone would show the same failed page again: fetch it fresh too.
  const tryAgain = () =>
    startTransition(() => {
      router.refresh()
      reset()
    })

  return (
    <div role="alert" className="mx-auto flex max-w-shell flex-col items-center gap-4 px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold text-graphite">Something went wrong</h1>
      <p className="max-w-prose text-sm text-graphite-soft">
        Sorry, that didn&apos;t work. Please try again. If you were sending or paying for something, check whether it went
        through before you do it again.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={tryAgain}>Try again</Button>
        <SecondaryLink href="/">Go to the home page</SecondaryLink>
      </div>
      {error.digest ? <p className="text-micro text-zinc-deep">If you ask us for help, mention code {error.digest}.</p> : null}
    </div>
  )
}
