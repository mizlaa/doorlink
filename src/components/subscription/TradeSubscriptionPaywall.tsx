import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { tradePlanOffer } from '@/lib/trade-plan'
import { tradePlanIncludes } from '@/lib/trade-plan-includes'
import { Card, PrimaryLink } from '@/components/business/ui'
import { PlanIncludes } from './PlanIncludes'

/** What a trade account sees before it has a plan: what it gets, what it costs, and the one way to start. */
export async function TradeSubscriptionPaywall() {
  const [session, offer] = await Promise.all([getSession(), tradePlanOffer()])
  // A team member's access comes from the owner's plan, so there is nothing for them to buy.
  const customer = session?.role === 'CUSTOMER'
  return (
    <Card className="mx-auto max-w-prose !p-6">
      <h1 className="text-xl font-semibold tracking-tight text-graphite">
        {customer ? 'This business has no active plan' : 'Start your trade plan'}
      </h1>
      {customer ? (
        <p className="mt-2 text-sm text-graphite-soft">
          Ask the owner to start or renew it. Your work is still here.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-graphite-soft">
            You need a plan to use this part of Doorlink.{offer.price ? ` ${offer.price}.` : ''}
          </p>
          <div className="my-5">
            <PlanIncludes items={tradePlanIncludes(session?.role ?? null)} />
          </div>
          {offer.canBuy ? (
            <PrimaryLink href="/plans">See the plan</PrimaryLink>
          ) : (
            <>
              <p className="mb-3 text-sm text-graphite">
                Online sign-up isn’t open yet. Contact us and we’ll help you get started.
              </p>
              <PrimaryLink href="/support/new">Contact us</PrimaryLink>
            </>
          )}
          <p className="mt-4 text-sm">
            <Link
              href="/account/subscription"
              className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
            >
              Your subscription
            </Link>
            {(session?.role === 'TECHNICIAN' || session?.role === 'SUPPLIER') && (
              <span className="block text-graphite-soft">
                You can fill in your profile, postcodes and logo first.{' '}
                <Link
                  href="/welcome"
                  className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
                >
                  Getting started
                </Link>
              </span>
            )}
          </p>
        </>
      )}
    </Card>
  )
}
