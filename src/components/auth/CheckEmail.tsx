'use client'

import { useActionState } from 'react'
import { resendConfirmationAction } from '@/lib/auth-session'
import type { ResendState } from '@/lib/auth-state'
import { Button } from '@/components/ui/Button'

const initial: ResendState = {}

/** The account exists but its email isn't confirmed yet: what to do, and a way to get the email again. */
export function CheckEmail({ email, next }: { email: string; next?: string }) {
  const [state, action, pending] = useActionState(resendConfirmationAction, initial)
  return (
    <div role="status" className="rounded-lg border border-line bg-rail p-5">
      <h2 className="text-lg font-semibold text-graphite">Check your email to finish signing up</h2>
      <p className="mt-2 text-sm text-graphite-soft">
        We sent a link to <span className="break-all font-medium text-graphite">{email}</span>. Open it and
        you’re in.
      </p>
      <p className="mt-2 text-sm text-graphite-soft">Can’t see it? Give it a few minutes and check your junk folder.</p>
      <form action={action} className="mt-4 flex flex-col items-start gap-2">
        <input type="hidden" name="email" value={email} />
        {next && <input type="hidden" name="next" value={next} />}
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? 'Sending…' : 'Send the email again'}
        </Button>
        {state.error && (
          <p role="alert" className="text-sm text-bad">
            {state.error}
          </p>
        )}
        {state.sent && <p className="text-sm text-good">Sent. Use the newest email, as older links stop working.</p>}
      </form>
    </div>
  )
}
