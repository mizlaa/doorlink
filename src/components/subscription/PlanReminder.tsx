import Link from 'next/link'
import type { Session } from '@/lib/auth'
import { businessIsSubscribed, businessKeyFor } from '@/lib/pricing/business'
import { roleRequiresTradeSubscription } from '@/lib/trade-subscription'
import { Notice } from '@/components/business/ui'

/** On the screens a business can fill in before it has a plan: what the plan is still needed for. */
export async function PlanReminder({ session }: { session: Session }) {
  if (!roleRequiresTradeSubscription(session.role) || (await businessIsSubscribed(businessKeyFor(session)))) return null
  return (
    <div className="mb-6">
      <Notice>
        <p>
          You can set this up now. You’ll need a trade plan before you can quote, take bookings or send
          invoices.
        </p>
        <p className="-mb-1 mt-1 flex flex-wrap gap-x-5">
          <Link
            href="/plans"
            className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
          >
            See the trade plan
          </Link>
          <Link
            href="/welcome"
            className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
          >
            Back to getting started
          </Link>
        </p>
      </Notice>
    </div>
  )
}
