import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { formatMoney } from '@/lib/money'
import { PageHeader, PrimaryLink } from '@/components/business/ui'
import { RecordTable, ROW_ACTION } from '@/components/admin/RecordTable'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotConnected } from '@/components/ui/NotConnected'
import { AdminDeleteButton } from '@/components/admin/AdminDeleteButton'
import { deleteListingAction } from './actions'

const STATUS_TONE = {
  DRAFT: 'neutral',
  ACTIVE: 'good',
  PAUSED: 'caution',
  SOLD_OUT: 'caution',
  ARCHIVED: 'neutral',
} as const

const STATUS_LABELS = {
  DRAFT: 'Draft',
  ACTIVE: 'On sale',
  PAUSED: 'Paused',
  SOLD_OUT: 'Sold out',
  ARCHIVED: 'Archived',
} as const

export const metadata: Metadata = { title: 'My listings' }

export default async function MyListingsPage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()
  const userId = session.userId
  const organizationId = session.organizationId

  let listings
  try {
    listings = await prisma.listing.findMany({
      where: organizationId ? { organizationId } : { sellerId: userId },
      orderBy: { createdAt: 'desc' },
      include: { model: { select: { name: true, modelCode: true } } },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="Your listings" reason="Can't load your listings right now." />
  }

  return (
    <div>
      <PageHeader
        title="My listings"
        subtitle="What you’re selling on the marketplace."
        action={<PrimaryLink href="/my-listings/new">New listing</PrimaryLink>}
      />

      {listings.length === 0 ? (
        <EmptyState
          title="No listings yet"
          description="Add something you’re selling and it shows on the marketplace."
        />
      ) : (
        <RecordTable
          label="My listings"
          titleColumn="Title"
          columns={['Model', 'Price', 'In stock', 'Status']}
          rows={listings.map((listing) => ({
            key: listing.id,
            title: listing.title,
            cells: [
              <span key="model" className="whitespace-nowrap font-code">
                {listing.model.modelCode}
              </span>,
              formatMoney(listing.priceCents, listing.currency),
              listing.stockQty,
              <Badge key="status" tone={STATUS_TONE[listing.status]}>
                {STATUS_LABELS[listing.status]}
              </Badge>,
            ],
            actions: (
              <>
                <Link href={`/my-listings/${listing.id}/edit`} className={ROW_ACTION}>
                  Edit<span className="sr-only"> {listing.title}</span>
                </Link>
                <AdminDeleteButton id={listing.id} name={listing.title} action={deleteListingAction} />
              </>
            ),
          }))}
        />
      )}
    </div>
  )
}
