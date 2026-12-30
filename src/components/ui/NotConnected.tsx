import type { ReactNode } from 'react'

/** Every page says "can't reach the database" its own way; nobody reading it needs to know that. */
const OUTAGE = /\b(database|document database|catalogue database)\b.*\b(right now|unreachable)\b/i

/**
 * Something that can't be shown at the moment. Calm and plain: what is
 * missing, what to do about it, and nothing about how the app is built.
 */
export function NotConnected({ feature, reason, action }: { feature: string; reason?: string; action?: ReactNode }) {
  const outage = !reason || OUTAGE.test(reason)
  return (
    <div role="status" className="flex flex-col items-center gap-2 rounded-lg border border-line bg-rail px-6 py-10 text-center">
      <p className="font-medium text-graphite">{feature}</p>
      <p className="max-w-prose text-sm text-graphite-soft">
        Not available right now. {outage ? 'Please try again in a few minutes.' : reason}
      </p>
      {action}
    </div>
  )
}
