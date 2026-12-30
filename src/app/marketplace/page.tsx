import type { Metadata } from 'next'
import Link from 'next/link'
import type { ListingCondition, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { formatMoney } from '@/lib/money'
import { PageHeader, PrimaryLink } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { CategoryIcon } from '@/components/customer/CategoryIcon'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotConnected } from '@/components/ui/NotConnected'
import { Input, Select } from '@/components/ui/Field'
import { Filters } from './Filters'
import { AddToCartButton } from '@/app/cart/AddToCartButton'
import { InterestedButton } from '@/components/marketplace/InterestedButton'

export const metadata: Metadata = {
  title: 'Marketplace',
  description: 'Parts and accessories listed by other Doorlink members and businesses. Browse and buy directly.',
  // Points at the bare path regardless of which filters are applied, so
  // search engines don't treat every filter combination as separate
  // duplicate content.
  alternates: { canonical: '/marketplace' },
}

const CONDITIONS: { value: ListingCondition; label: string }[] = [
  { value: 'NEW', label: 'New' },
  { value: 'REFURBISHED', label: 'Refurbished' },
  { value: 'USED', label: 'Used' },
]

type SearchParams = Promise<{
  q?: string
  categoryId?: string
  manufacturerId?: string
  condition?: string
}>

export default async function MarketplacePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const q = params.q?.trim() || ''
  const categoryId = params.categoryId || ''
  const manufacturerId = params.manufacturerId || ''
  const condition = CONDITIONS.some((option) => option.value === params.condition) ? params.condition : ''

  const session = await getSession()

  const filterConditions: Prisma.ListingWhereInput[] = [{ status: 'ACTIVE' }]
  if (categoryId) filterConditions.push({ model: { categoryId } })
  if (manufacturerId) filterConditions.push({ model: { manufacturerId } })
  if (condition) filterConditions.push({ condition: condition as ListingCondition })
  if (q) {
    filterConditions.push({
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { model: { name: { contains: q, mode: 'insensitive' } } },
        { model: { modelCode: { contains: q, mode: 'insensitive' } } },
      ],
    })
  }
  const hasActiveFilters = Boolean(q || categoryId || manufacturerId || condition)

  let listings, categories, manufacturers
  try {
    ;[listings, categories, manufacturers] = await Promise.all([
      prisma.listing.findMany({
        where: { AND: filterConditions },
        orderBy: { createdAt: 'desc' },
        include: {
          model: { select: { id: true, name: true, modelCode: true, category: { select: { slug: true, name: true } } } },
          organization: { select: { name: true } },
          seller: { select: { name: true } },
        },
      }),
      prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
      prisma.manufacturer.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <Page>
        <NotConnected feature="The marketplace" />
      </Page>
    )
  }

  const noListingsAtAll = listings.length === 0 && !hasActiveFilters

  return (
    <Page>
      <PageHeader title="Marketplace" subtitle="Parts from other members. Buy direct from the seller." />

      <Filters
        active={[categoryId, manufacturerId, condition].filter(Boolean).length}
        search={<Input name="q" type="search" defaultValue={q} placeholder="Search parts or models" aria-label="Search listings" />}
      >
        <Select name="categoryId" defaultValue={categoryId} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        <Select name="manufacturerId" defaultValue={manufacturerId} aria-label="Manufacturer">
          <option value="">All manufacturers</option>
          {manufacturers.map((manufacturer) => (
            <option key={manufacturer.id} value={manufacturer.id}>
              {manufacturer.name}
            </option>
          ))}
        </Select>
        <Select name="condition" defaultValue={condition} aria-label="Condition">
          <option value="">Any condition</option>
          {CONDITIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </Filters>

      {listings.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={noListingsAtAll ? 'Nothing for sale yet' : 'Nothing matches those filters'}
            description={
              noListingsAtAll
                ? 'New parts show up here as members list them.'
                : 'Try fewer words or clear a filter.'
            }
            action={
              hasActiveFilters ? (
                <Link href="/marketplace" className="mt-2 inline-block text-sm font-medium text-signal hover:text-signal-hover">
                  Clear filters
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-6 flex min-h-11 items-center justify-between gap-3">
            <p className="text-sm text-zinc-deep">
              {listings.length} {listings.length === 1 ? 'item' : 'items'}
            </p>
            {hasActiveFilters && (
              <Link href="/marketplace" className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
                Clear filters
              </Link>
            )}
          </div>
          <ul className="mt-1 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <li key={listing.id} className="flex flex-col overflow-hidden rounded-lg border border-line bg-rail shadow-panel">
                {/* Listings carry no photos, so this says what kind of part it is and nothing more. */}
                <div className="flex h-28 items-center justify-center border-b border-line bg-paper text-edge">
                  <CategoryIcon slug={listing.model.category.slug} />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <Link href={`/model/${listing.model.id}`} className="font-semibold text-graphite hover:text-signal">
                    {listing.title}
                  </Link>
                  <p className="mt-1 text-sm text-zinc-deep">
                    {listing.model.category.name} · <span className="font-code">{listing.model.modelCode}</span>
                  </p>
                  <p className="mt-3 text-2xl font-semibold tabular-nums text-graphite">{formatMoney(listing.priceCents, listing.currency)}</p>
                  <p className="mt-1 text-sm text-graphite-soft">
                    {CONDITIONS.find((option) => option.value === listing.condition)?.label} · {listing.stockQty > 0 ? `${listing.stockQty} in stock` : 'Out of stock'}
                  </p>
                  <p className="text-sm text-graphite-soft">
                    Sold by {listing.organization?.name ?? listing.seller?.name ?? 'a Doorlink member'}
                  </p>
                  <div className="mt-3">
                    <SourceBadge source={listing.dataSource} />
                  </div>
                  <div className="mt-auto flex flex-col gap-2 pt-4">
                    {session ? (
                      <>
                        <AddToCartButton listingId={listing.id} />
                        <InterestedButton listingId={listing.id} />
                      </>
                    ) : (
                      <PrimaryLink href="/sign-in?next=/marketplace">Sign in to buy</PrimaryLink>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  )
}
