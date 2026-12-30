import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { ListingForm } from '../../ListingForm'
import { PageHeader } from '@/components/business/ui'

export const metadata: Metadata = { title: 'Edit listing' }

type PageProps = { params: Promise<{ id: string }> }

export default async function EditListingPage({ params }: PageProps) {
  const { id } = await params
  const session = await getSession()
  if (!session) return redirectToSignIn()
  const { userId, organizationId } = session

  let listing, models
  try {
    ;[listing, models] = await Promise.all([
      prisma.listing.findUnique({ where: { id } }),
      prisma.model.findMany({ orderBy: { name: 'asc' }, include: { manufacturer: { select: { name: true } } } }),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="Your listings" reason="Can't load this listing right now." />
  }

  // Not found rather than a permission error — nobody should be able to
  // tell the difference between "doesn't exist" and "isn't yours". A
  // listing is owned by an organization (business path) or a seller
  // (peer-to-peer path) — never both, never neither.
  const owns = listing && (organizationId ? listing.organizationId === organizationId : listing.sellerId === userId)
  if (!listing || !owns) notFound()

  const options = models.map((model) => ({
    id: model.id,
    label: `${model.modelCode} | ${model.manufacturer.name} ${model.name}`,
  }))

  return (
    <div>
      <PageHeader title="Edit listing" back={{ href: '/my-listings', label: 'My listings' }} />
      <ListingForm listing={listing} models={options} />
    </div>
  )
}
