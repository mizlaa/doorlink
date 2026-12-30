import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { formatMoney } from '@/lib/money'
import { subscriptionCheckoutAvailable } from '@/lib/payments'
import { entitlementsFor } from '@/lib/entitlements'
import { roleRequiresTradeSubscription } from '@/lib/trade-subscription'
import { NotConnected } from '@/components/ui/NotConnected'
import { Card, Notice, PageHeader, PrimaryLink } from '@/components/business/ui'
import { PlanIncludes } from '@/components/subscription/PlanIncludes'
import { tradePlanIncludes } from '@/lib/trade-plan-includes'
import { PlansSubscribePanel } from './PlansSubscribePanel'

export const metadata: Metadata = {
  title: 'Plans',
  description: 'Doorlink subscription plans.',
  alternates: { canonical: '/plans' },
}

const INTERVAL_SUFFIX = { WEEK: 'a week', MONTH: 'a month', YEAR: 'a year' } as const

export default async function PlansPage() {
  const session = await getSession()
  if (session && !roleRequiresTradeSubscription(session.role)) redirect('/account')

  let plans
  try {
    plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <div className="mx-auto max-w-shell px-4 py-10">
        <NotConnected feature="Plans" reason="Can't reach the database right now." />
      </div>
    )
  }

  const entitlements = await entitlementsFor(session?.userId ?? null)
  const checkoutReady = subscriptionCheckoutAvailable()
  const tradeAccount = session ? roleRequiresTradeSubscription(session.role) : false

  const forSale = plans.some((plan) => plan.priceCents !== null && plan.stripePriceId) && checkoutReady

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-10">
      <PageHeader
        title="Trade plan"
        subtitle="For installers, suppliers and manufacturers. Customers use Doorlink free."
      />

      <div className="flex flex-col gap-5">
        {entitlements.subscribed && (
          <Notice tone="ok">
            You’re on <span className="font-medium">{entitlements.planName}</span>.{' '}
            <Link href="/account/subscription" className="font-medium text-signal hover:text-signal-hover">
              Your subscription
            </Link>
          </Notice>
        )}

        {plans.length > 0 && (
          <div className={plans.length > 1 ? 'grid grid-cols-1 gap-4 sm:grid-cols-2' : undefined}>
            {plans.map((plan) => {
              const buyable =
                plan.priceCents !== null && !!plan.stripePriceId && checkoutReady && !entitlements.subscribed
              return (
                <Card key={plan.id} className="flex flex-col !p-6">
                  <p className="font-medium text-graphite">{plan.name}</p>
                  <p className="mt-2 text-3xl font-semibold tracking-tight text-graphite">
                    {plan.priceCents !== null ? (
                      <>
                        {formatMoney(plan.priceCents, plan.currency)}
                        <span className="ml-1.5 text-sm font-normal text-graphite-soft">
                          {INTERVAL_SUFFIX[plan.interval]}
                        </span>
                      </>
                    ) : (
                      <span className="text-lg font-normal text-graphite-soft">Price to be confirmed</span>
                    )}
                  </p>
                  {plan.description && <p className="mt-3 text-sm text-graphite-soft">{plan.description}</p>}
                  {plan.trialDays ? (
                    <p className="mt-2 text-sm text-graphite-soft">First {plan.trialDays} days free.</p>
                  ) : null}
                  {buyable && (
                    <div className="mt-auto pt-5">
                      <PlansSubscribePanel
                        planId={plan.id}
                        canSubscribe={tradeAccount}
                        reason={null}
                        showSignIn={!session}
                      />
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        )}

        <Card>
          <h2 className="mb-3 text-base font-semibold text-graphite">What’s included</h2>
          <PlanIncludes
            items={tradePlanIncludes(session?.role ?? null, session ? !!session.organizationId : true)}
          />
        </Card>

        {/* One way to start when a plan can't be bought here, rather than a button that goes nowhere. */}
        {!forSale && !entitlements.subscribed && (
          <Card>
            <p className="font-medium text-graphite">Online sign-up isn’t open yet</p>
            <p className="mb-4 mt-1 text-sm text-graphite-soft">Contact us and we’ll help you get started.</p>
            <PrimaryLink href="/support/new">{session ? 'Contact us' : 'Sign in to contact us'}</PrimaryLink>
          </Card>
        )}
      </div>
    </div>
  )
}
