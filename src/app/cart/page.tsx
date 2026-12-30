import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { formatMoney, sumMinorUnits } from '@/lib/money'
import { PageHeader, PrimaryLink } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { InterestedButton } from '@/components/marketplace/InterestedButton'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotConnected } from '@/components/ui/NotConnected'
import { CartItemControls } from './CartItemControls'

export const metadata: Metadata = {
  title: 'Your cart',
}

export default async function CartPage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()

  let cart
  try {
    cart = await prisma.cart.findUnique({
      where: { userId: session.userId },
      include: {
        items: {
          include: {
            listing: {
              include: {
                model: { select: { id: true, name: true, modelCode: true } },
                organization: { select: { name: true } },
                seller: { select: { name: true } },
              },
            },
          },
        },
      },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <Page>
        <NotConnected feature="Your cart" />
      </Page>
    )
  }

  const items = cart?.items ?? []
  const total = sumMinorUnits(...items.map((item) => item.listing.priceCents * item.quantity))

  return (
    <Page width="reading">
      <PageHeader title="Your cart" back={{ href: '/marketplace', label: 'Marketplace' }} />

      {items.length === 0 ? (
        <div>
          <EmptyState
            title="Your cart is empty"
            description="Add something from the marketplace to see it here."
            action={
              <PrimaryLink href="/marketplace" className="mt-2">
                Browse the marketplace
              </PrimaryLink>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col items-start justify-between gap-4 rounded-lg border border-line bg-rail p-4 shadow-panel sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-code text-sm text-zinc-deep">{item.listing.model.modelCode}</p>
                  <Link
                    href={`/model/${item.listing.model.id}`}
                    className="font-medium text-graphite hover:text-signal"
                  >
                    {item.listing.title}
                  </Link>
                  <p className="text-sm text-zinc-deep">
                    Sold by {item.listing.organization?.name ?? item.listing.seller?.name ?? 'a Doorlink member'} ·{' '}
                    {formatMoney(item.listing.priceCents, item.listing.currency)} each
                  </p>
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
                  <CartItemControls itemId={item.id} quantity={item.quantity} />
                  <InterestedButton listingId={item.listing.id} />
                </div>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between border-t border-line pt-4">
            <p className="text-lg font-semibold text-graphite">Total: {formatMoney(total)}</p>
          </div>

          <div className="rounded-lg border border-line bg-rail p-4 text-sm text-graphite-soft">
            <p className="font-medium text-graphite">You buy direct from each seller</p>
            <p className="mt-1">Get the seller’s contact above, then arrange payment and pickup with them.</p>
          </div>
        </div>
      )}
    </Page>
  )
}
