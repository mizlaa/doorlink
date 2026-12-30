'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { startCompliancePurchaseAction, type ComplianceActionState } from './actions'
import { Button } from '@/components/ui/Button'

const initial: ComplianceActionState = {}

export function PurchaseButton({ signedIn, canPay }: { signedIn: boolean; canPay: boolean }) {
  const [state, formAction, isPending] = useActionState(startCompliancePurchaseAction, initial)

  // Said first, so nobody signs in to find they can't buy it.
  if (!canPay) {
    return (
      <p className="max-w-prose text-sm text-graphite-soft">
        The pack can&apos;t be bought online yet. You can read the documents below in the meantime.
      </p>
    )
  }

  if (!signedIn) {
    return (
      <Link
        href="/sign-in?next=/compliance"
        className="inline-flex min-h-[44px] items-center font-medium text-signal hover:text-signal-hover"
      >
        Sign in to buy the pack<span aria-hidden="true">&nbsp;→</span>
      </Link>
    )
  }

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Opening payment…' : 'Buy the pack'}
        </Button>
      </div>

      {state.error && (
        <p role="alert" className="max-w-prose text-sm text-bad">
          {state.error}
        </p>
      )}
      {state.notice && !state.error && (
        <p role="status" className="text-sm text-good">
          {state.notice}
        </p>
      )}
    </form>
  )
}
