import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { formatMoney } from '@/lib/money'
import { prisma } from '@/lib/prisma'
import { clearSpaceRow, parseDesign } from '@/lib/configurator/design'
import { describeSpec } from '@/lib/configurator/options'
import { accessoryLabel } from '@/lib/pricing/accessories'
import { businessKeyFor, quoteBusinessWhere, pricingSession } from '@/lib/pricing/business'
import { ensureBusinessProfile } from '@/lib/business/profile'
import { showsGst } from '@/lib/pricing/gst'
import { productLabel } from '@/lib/pricing/products'
import { Badge } from '@/components/ui/Badge'
import { Empty, PageHeader, SecondaryLink } from '@/components/business/ui'
import { JobStatusBadge } from '@/components/jobs/JobStatusBadge'
import { CustomReplyForm } from './CustomReplyForm'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'

// Per-account data: always rendered for the signed-in visitor, never cached.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Quotes sent' }

export default async function QuotesIssuedPage() {
  const session = await pricingSession(await getSession())
  if (!session) return <TradeSubscriptionPaywall />
  const { gstRegistered } = await ensureBusinessProfile(businessKeyFor(session))
  // Only this business's own quotes, requests and bookings.
  const quotes = await prisma.automatedQuote.findMany({
    where: quoteBusinessWhere(businessKeyFor(session)),
    orderBy: { createdAt: 'desc' },
    include: {
      customer: { select: { name: true } },
      options: { orderBy: { sortOrder: 'asc' }, take: 1 },
      _count: { select: { options: true } },
      job: {
        select: {
          id: true,
          status: true,
          agreedPriceCents: true,
          currency: true,
          transactions: { select: { commissionCents: true, workerPayoutCents: true, status: true } },
        },
      },
    },
    take: 300,
  })

  const requests = quotes.filter((q) => q.status === 'CUSTOM_REQUESTED')
  const jobs = quotes.filter((q) => q.job)
  const issued = quotes.filter((q) => !q.job && q.status !== 'CUSTOM_REQUESTED')

  if (quotes.length === 0) {
    return (
      <>
        <PageHeader title="Quotes sent" />
        <Empty title="No quotes yet" action={<SecondaryLink href="/pricing">Check your prices</SecondaryLink>}>
          They’re sent for you when a customer’s door or gate fits one of your prices.
        </Empty>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Quotes sent" subtitle="From your prices, and customers asking for a custom one." />
      <div className="flex flex-col gap-8">
        {requests.length > 0 && (
          <section aria-labelledby="requests-heading">
            <h2 id="requests-heading" className="mb-3 text-base font-semibold text-graphite">
              Custom quote requests <Badge tone="caution">{requests.length}</Badge>
            </h2>
            <ul className="flex flex-col gap-3">
              {requests.map((quote) => {
                let rows: Array<{ label: string; value: string }> = []
                try {
                  const design = parseDesign(quote.spec)
                  const clear = clearSpaceRow(design)
                  rows = [...describeSpec(design).slice(0, 8), ...(clear ? [clear] : [])]
                } catch {}
                return (
                  <li key={quote.id} className="rounded-lg border border-caution/40 bg-rail p-4 shadow-panel">
                    <p className="font-medium text-graphite">
                      {productLabel(quote.product)} · {quote.widthMm} × {quote.heightMm} mm
                    </p>
                    <p className="text-sm text-zinc-deep">
                      {quote.customer.name.split(' ')[0]} · {quote.postcode} ·{' '}
                      {quote.installRequired ? 'supply and install' : 'supply only'}
                      {quote.accessories.length > 0 && ` · ${quote.accessories.map(accessoryLabel).join(', ')}`}
                    </p>
                    {rows.length > 0 && (
                      <p className="mt-1 text-sm text-graphite-soft">
                        {rows.map((r) => `${r.label}: ${r.value}`).join(' · ')}
                      </p>
                    )}
                    {quote.customMessage && (
                      <p className="mt-2 rounded bg-paper px-3 py-2 text-sm text-graphite">
                        “{quote.customMessage}”
                      </p>
                    )}
                    <CustomReplyForm quoteId={quote.id} gstRegistered={gstRegistered} />
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {jobs.length > 0 && (
          <section aria-labelledby="jobs-heading">
            <h2 id="jobs-heading" className="mb-3 text-base font-semibold text-graphite">
              Bookings
            </h2>
            <ul className="flex flex-col gap-2">
              {jobs.map((quote) => {
                const paidPayout = quote
                  .job!.transactions.filter((t) => t.status === 'PAID')
                  .reduce((sum, t) => sum + t.workerPayoutCents, 0)
                return (
                  <li key={quote.id}>
                    <Link
                      href={`/jobs/${quote.job!.id}`}
                      className="flex items-center justify-between gap-4 rounded-lg border border-line bg-rail p-4 hover:border-signal"
                    >
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2 font-medium text-graphite">
                          {productLabel(quote.product)} · {quote.widthMm} × {quote.heightMm} mm
                          <JobStatusBadge status={quote.job!.status} viewer="business" />
                        </span>
                        <span className="block text-sm text-zinc-deep">
                          {quote.customer.name.split(' ')[0]} ·{' '}
                          {quote.createdAt.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney' })}
                        </span>
                      </span>
                      <span className="shrink-0 text-right font-semibold text-graphite">
                        {formatMoney(quote.job!.agreedPriceCents ?? 0, quote.job!.currency)}
                        {paidPayout > 0 && (
                          <span className="block text-micro font-normal text-zinc-deep">
                            {formatMoney(paidPayout, quote.job!.currency)} paid so far
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {issued.length > 0 && (
          <section aria-labelledby="issued-heading">
            <h2 id="issued-heading" className="mb-3 text-base font-semibold text-graphite">
              Quotes issued
            </h2>
            <ul className="flex flex-col gap-2">
              {issued.map((quote) => (
                <li
                  key={quote.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-line bg-rail p-4"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 font-medium text-graphite">
                      {productLabel(quote.product)} · {quote.widthMm} × {quote.heightMm} mm
                      {quote.status === 'DECLINED' && <Badge>Declined</Badge>}
                    </span>
                    <span className="block text-sm text-zinc-deep">
                      {quote.customer.name.split(' ')[0]} · {quote.postcode ?? ''} ·{' '}
                      {quote.createdAt.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney' })} ·{' '}
                      <span className="font-code">{quote.reference}</span>
                    </span>
                  </span>
                  {quote.options[0] && (
                    <span className="shrink-0 text-right font-semibold text-graphite">
                      {formatMoney(quote.options[0].totalIncGstCents, quote.options[0].currency)}
                      <span className="block text-micro font-normal text-zinc-deep">
                        {[quote._count.options > 1 && 'from', showsGst(quote, quote.options[0], gstRegistered) && 'inc GST'].filter(Boolean).join(', ')}
                      </span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}
