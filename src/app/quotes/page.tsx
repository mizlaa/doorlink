import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { formatMoney } from '@/lib/money'
import { prisma } from '@/lib/prisma'
import { productLabel } from '@/lib/pricing/products'
import { PageHeader, PrimaryLink } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'

// Per-account data: always rendered for the signed-in visitor, never cached.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'My quotes', robots: { index: false } }

export default async function MyQuotesPage() {
  const session = await getSession()
  if (!session) redirect('/sign-in?next=/quotes')

  // Only quotes issued to this account.
  const quotes = await prisma.automatedQuote.findMany({
    where: { customerId: session.userId },
    orderBy: { createdAt: 'desc' },
    include: { options: { orderBy: { sortOrder: 'asc' }, take: 1 } },
    take: 100,
  })

  return (
    <Page width="reading">
      <PageHeader title="My quotes" subtitle="Prices from businesses for your designs." back={{ href: '/portal', label: 'My home' }} />
      {quotes.length === 0 ? (
        <div>
          <EmptyState
            title="No quotes yet"
            description="Design a garage door, gate, fence or shutter, then choose a company to get an instant quote."
            action={
              <PrimaryLink href="/configure" className="mt-2">
                Start a design
              </PrimaryLink>
            }
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {quotes.map((quote) => (
            <li key={quote.id}>
              <Link
                href={`/quotes/${quote.reference}`}
                className="flex items-center justify-between gap-4 rounded-lg border border-line bg-rail p-4 hover:border-signal"
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-medium text-graphite">
                    {quote.businessName}
                    {quote.status === 'BOOKED' && <Badge tone="good">Booked</Badge>}
                  </span>
                  <span className="block text-sm text-zinc-deep">
                    {productLabel(quote.product)} · {quote.widthMm} × {quote.heightMm} mm ·{' '}
                    {quote.createdAt.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney' })}
                  </span>
                </span>
                {quote.options[0] && (
                  <span className="text-right font-semibold text-graphite">
                    {formatMoney(quote.options[0].totalIncGstCents, quote.options[0].currency)}
                    <span className="block text-micro font-normal text-zinc-deep">inc GST</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
