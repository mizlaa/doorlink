import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { canManageBusiness, ensureBusinessProfile } from '@/lib/business/profile'
import { businessKeyFor, businessUserIds, encodeBusinessKey, pricingSession } from '@/lib/pricing/business'
import { commissionBpsForBusiness } from '@/lib/commission-settings'
import { formatCommissionRate } from '@/lib/commission'
import { connectConfigured } from '@/lib/payments/connect'
import { formatMoney } from '@/lib/money'
import { prisma } from '@/lib/prisma'
import { TRANSACTION_STATUS_LABELS } from '@/lib/labels'
import { Card, Notice, PageHeader } from '@/components/business/ui'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { connectStripeAction, refreshStripeAction } from './actions'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Online payments' }

const ERRORS: Record<string, string> = {
  owner: 'Only the business owner can connect a payment account.',
  'not-configured': 'Card payments aren’t open yet. Customers pay you directly.',
  stripe: 'Stripe couldn’t be reached. Try again in a moment.',
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; return?: string }>
}) {
  const params = await searchParams
  const session = await pricingSession(await getSession())
  if (!session) return <TradeSubscriptionPaywall />
  const key = businessKeyFor(session)
  const [profile, manage, feeBps, userIds] = await Promise.all([
    ensureBusinessProfile(key),
    canManageBusiness(session, key),
    commissionBpsForBusiness(encodeBusinessKey(key)),
    businessUserIds(key),
  ])
  const payments = await prisma.transaction.findMany({
    where: { workerId: { in: userIds }, stripeAccountId: { not: null } },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { job: { select: { id: true, reference: true } } },
  })

  const live = profile.stripeChargesEnabled

  return (
    <>
      <PageHeader title="Online payments" subtitle="Let customers pay you by card." />
      <div className="flex flex-col gap-6">
        {params.error && ERRORS[params.error] && <Notice tone="error">{ERRORS[params.error]}</Notice>}
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-prose">
              <h2 className="flex items-center gap-2 text-base font-semibold text-graphite">
                Card payments
                {live ? (
                  <Badge tone="good">On</Badge>
                ) : profile.stripeAccountId ? (
                  <Badge tone="caution">Setting up</Badge>
                ) : (
                  <Badge>Off</Badge>
                )}
              </h2>
              <p className="mt-2 text-sm text-graphite-soft">
                Payments go straight to your own Stripe account, and Stripe pays your bank. Stripe’s card fee
                and Doorlink’s {formatCommissionRate(feeBps)} fee come out of each payment.
              </p>
              {profile.stripeAccountId && (
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-graphite">
                  <li>{profile.stripeDetailsSubmitted ? '✓ Details submitted' : '○ Details not finished'}</li>
                  <li>{profile.stripeChargesEnabled ? '✓ Can take payments' : '○ Can’t take payments yet'}</li>
                  <li>{profile.stripePayoutsEnabled ? '✓ Payouts on' : '○ Payouts not on yet'}</li>
                </ul>
              )}
              {!live && connectConfigured() && (
                <p className="mt-3 text-sm text-graphite-soft">Until this is on, customers pay you directly.</p>
              )}
            </div>
            {manage && (
              <div className="flex flex-col gap-2 sm:items-end">
                {connectConfigured() ? (
                  <form action={connectStripeAction}>
                    <Button type="submit">
                      {profile.stripeAccountId
                        ? live
                          ? 'Open Stripe setup'
                          : 'Finish Stripe setup'
                        : 'Connect Stripe'}
                    </Button>
                  </form>
                ) : (
                  <p className="text-sm font-medium text-graphite sm:max-w-56 sm:text-right">
                    {ERRORS['not-configured']}
                  </p>
                )}
                {profile.stripeAccountId && connectConfigured() && (
                  <form action={refreshStripeAction}>
                    <button
                      type="submit"
                      className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover"
                    >
                      Check status
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-graphite">Payments received</h2>
          {payments.length === 0 ? (
            <p className="mt-2 text-sm text-graphite-soft">Card payments from customers show here.</p>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-line">
              {payments.map((payment) => {
                const net =
                  payment.workerPayoutCents - (payment.processingFeeCents ?? 0) - payment.refundedCents
                return (
                  <li
                    key={payment.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span>
                      {payment.job ? (
                        <Link
                          href={`/jobs/${payment.job.id}`}
                          className="font-medium text-signal hover:text-signal-hover"
                        >
                          {payment.job.reference}
                        </Link>
                      ) : (
                        payment.reference
                      )}{' '}
                      · {payment.kind.toLowerCase()} ·{' '}
                      <Badge
                        tone={
                          payment.status === 'PAID' ? 'good' : payment.status === 'FAILED' ? 'bad' : 'caution'
                        }
                      >
                        {TRANSACTION_STATUS_LABELS[payment.status]}
                      </Badge>
                    </span>
                    <span className="text-graphite sm:text-right">
                      {formatMoney(payment.grossCents, payment.currency)} − fee{' '}
                      {formatMoney(payment.commissionCents, payment.currency)}
                      {payment.processingFeeCents !== null &&
                        ` − card ${formatMoney(payment.processingFeeCents, payment.currency)}`}
                      {payment.status === 'PAID' && (
                        <span className="block font-semibold">
                          You receive {formatMoney(net, payment.currency)}
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
