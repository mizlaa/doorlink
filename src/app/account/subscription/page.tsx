import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { roleRequiresTradeSubscription, tradeSubscriptionAccess } from '@/lib/trade-subscription'
import { planPrice, tradePlanOffer } from '@/lib/trade-plan'
import { tradePlanIncludes } from '@/lib/trade-plan-includes'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { subscriptionCheckoutAvailable } from '@/lib/payments'
import { refreshOpenStripeSubscriptions } from '@/lib/payments/subscription-sync'
import { ACTIVE_SUBSCRIPTION_STATUSES } from '@/lib/entitlements'
import { BusinessShell } from '@/components/business/BusinessShell'
import { Card, Notice, PageHeader, PrimaryLink, SectionTitle } from '@/components/business/ui'
import { PlanIncludes } from '@/components/subscription/PlanIncludes'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { NotConnected } from '@/components/ui/NotConnected'
import { SUBSCRIPTION_STATUS_LABELS } from '@/lib/labels'
import { openBillingPortal } from './actions'

export const metadata: Metadata = { title: 'Subscription' }

type PageProps = { searchParams: Promise<{ checkout?: string; billing?: string }> }

export default async function SubscriptionPage({ searchParams }: PageProps) {
  const session = await getSession()
  if (!session) return redirectToSignIn()
  if (!roleRequiresTradeSubscription(session.role)) redirect('/account')

  const params = await searchParams

  let history
  try {
    history = await prisma.subscription.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <div className="mx-auto max-w-shell px-4 py-10">
        <NotConnected feature="Your subscription" reason="Can't reach the database right now." />
      </div>
    )
  }

  if (subscriptionCheckoutAvailable()) {
    try {
      await refreshOpenStripeSubscriptions(session.userId)
      history = await prisma.subscription.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: 'desc' },
        include: { plan: true },
      })
    } catch (error) {
      if (!isDatabaseUnreachable(error)) throw error
    }
  }

  // The same check that opens or closes the trade tools, so this page can't say something different.
  const [access, offer] = await Promise.all([tradeSubscriptionAccess(session), tradePlanOffer()])
  const checkoutReady = subscriptionCheckoutAvailable()
  const current = history.find((row) => ACTIVE_SUBSCRIPTION_STATUSES.includes(row.status)) ?? null
  const subscribed = access.allowed && !!current
  const past = history.filter((row) => row !== current)
  const canManage = checkoutReady && Boolean(current?.providerCustomerId)
  const includes = tradePlanIncludes(session.role, !!session.organizationId)
  const day = (date: Date) =>
    date.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'long' })

  return (
    <BusinessShell>
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Subscription" back={{ href: '/account', label: 'Account' }} />

        <div className="flex flex-col gap-5">
          {params.checkout === 'success' && !subscribed && (
            <Notice>
              Thanks. We’re confirming your payment, and this page updates once it’s through. If nothing changes
              in a few minutes, contact us.
            </Notice>
          )}
          {params.billing === 'unavailable' && (
            <Notice>We couldn’t open your billing page. Try again in a moment, or contact us to change your plan.</Notice>
          )}
          {params.checkout === 'cancel' && (
            <Notice>Nothing was charged. You can start your plan whenever you’re ready.</Notice>
          )}

          {current ? (
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold text-graphite">{current.plan.name}</p>
                  {planPrice(current.plan) && (
                    <p className="mt-0.5 text-sm text-graphite-soft">{planPrice(current.plan)}</p>
                  )}
                </div>
                <Badge
                  tone={
                    !current.cancelAtPeriodEnd && (current.status === 'ACTIVE' || current.status === 'TRIALING')
                      ? 'good'
                      : 'caution'
                  }
                >
                  {current.cancelAtPeriodEnd ? 'Ending' : SUBSCRIPTION_STATUS_LABELS[current.status]}
                </Badge>
              </div>
              {current.status === 'PAST_DUE' && (
                <p className="mt-3 text-sm text-graphite">
                  Your last payment didn’t go through. Update your card to keep your plan.
                </p>
              )}
              {current.currentPeriodEnd && (
                <p className="mt-3 text-sm text-graphite-soft">
                  {current.cancelAtPeriodEnd ? 'You have access until' : 'Renews on'}{' '}
                  {day(current.currentPeriodEnd)}.
                </p>
              )}
              <div className="mt-5 border-t border-line pt-4">
                <SectionTitle>What’s included</SectionTitle>
                <PlanIncludes items={includes} />
              </div>
              <div className="mt-5 border-t border-line pt-4">
                {canManage ? (
                  <form action={openBillingPortal}>
                    <Button type="submit" variant="secondary">
                      Change card or cancel
                    </Button>
                  </form>
                ) : (
                  <p className="text-sm text-graphite-soft">
                    To change or cancel your plan,{' '}
                    <Link href="/support/new" className="font-medium text-signal hover:text-signal-hover">
                      contact us
                    </Link>
                    .
                  </p>
                )}
              </div>
            </Card>
          ) : (
            <Card>
              <p className="text-lg font-semibold text-graphite">You don’t have a trade plan yet</p>
              <p className="mt-1 text-sm text-graphite-soft">
                You need one for these tools.{offer.price ? ` ${offer.price}.` : ''}
              </p>
              <div className="my-5">
                <PlanIncludes items={includes} />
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
            </Card>
          )}

          {past.length > 0 && (
            <Card>
              <SectionTitle>Earlier plans</SectionTitle>
              <ul className="divide-y divide-line text-sm">
                {past.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"
                  >
                    <span>
                      <span className="block font-medium text-graphite">{row.plan.name}</span>
                      <span className="block text-micro text-zinc-deep">Started {day(row.createdAt)}</span>
                    </span>
                    <Badge>{SUBSCRIPTION_STATUS_LABELS[row.status]}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </BusinessShell>
  )
}
