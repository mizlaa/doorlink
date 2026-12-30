import 'server-only'

import { cache, type ReactNode } from 'react'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { businessContexts, currentBusiness, roleAtLeast } from '@/lib/business/access'
import { businessNavItems } from '@/lib/business/nav'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { businessIsSubscribed, businessKeyFor, encodeBusinessKey } from '@/lib/pricing/business'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/rbac'
import { tradeSubscriptionAccess } from '@/lib/trade-subscription'
import { BusinessNav } from '@/app/business/BusinessNav'
import { BusinessSwitcher } from '@/app/business/BusinessSwitcher'
import { cn } from '@/lib/utils'

/** What the navigation shows this person, or null when they have none: not a business, a technician, or no plan yet. */
const loadNav = cache(async () => {
  const session = await getSession()
  if (!session) return null
  try {
    const business = await currentBusiness(session)
    if (!business || !roleAtLeast(business.role, 'MANAGER')) return null
    // Without a plan every screen is the same "choose a plan" screen, so there is nothing to move between.
    if (!(await businessIsSubscribed(business.key))) return null
    const [choices, pendingRequests, overdueInvoices] = await Promise.all([
      businessContexts(session),
      prisma.serviceRequestRecipient.count({
        where: { businessId: business.businessId, status: 'PENDING', request: { status: 'OPEN' } },
      }),
      prisma.invoice.count({
        where: {
          businessId: business.businessId,
          status: 'ISSUED',
          dueDate: { lt: new Date() },
          paidCents: { lt: prisma.invoice.fields.totalCents },
        },
      }),
    ])
    const canPrice = can(session.role, 'pricing:write:own')
    const isOwnBusiness = canPrice && business.businessKey === encodeBusinessKey(businessKeyFor(session))
    return {
      name: business.name,
      currentId: business.businessId,
      isOwnBusiness,
      choices: choices.map((c) => ({ id: c.businessId, name: c.name })),
      items: businessNavItems({
        isOwner: business.role === 'OWNER',
        isOwnBusiness,
        // The pricing screens ask for this person's own plan, which office staff on a company account may not have.
        canPrice: canPrice && (await tradeSubscriptionAccess(session)).allowed,
        canQuote: can(session.role, 'marketplace:quote'),
        hasInspections: can(session.role, 'inspection:read') && !!session.organizationId,
        pendingRequests,
        overdueInvoices,
      }),
    }
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return null
  }
})

/**
 * The business's name and navigation. `own` is for screens that always
 * show your own business (prices, earnings), even while you are working in
 * one you joined: those say so rather than sit under the other one's name.
 */
export async function BusinessBar({ own = false, className }: { own?: boolean; className?: string }) {
  const nav = await loadNav()
  if (!nav) return null
  if (own && !nav.isOwnBusiness)
    return (
      <p
        className={cn(
          'rounded-lg border border-line bg-rail px-4 py-3 text-sm text-graphite print:hidden',
          className
        )}
      >
        This is your own business. You’re working in {nav.name}.{' '}
        <Link href="/business" className="font-medium text-signal hover:text-signal-hover">
          Back to {nav.name}
        </Link>
      </p>
    )
  return (
    <div className={cn('border-b border-line pb-2 print:hidden', className)}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-micro font-semibold uppercase tracking-wide text-zinc-deep">
          {nav.name}
        </p>
        {nav.choices.length > 1 && <BusinessSwitcher choices={nav.choices} currentId={nav.currentId} />}
      </div>
      <BusinessNav items={nav.items} />
    </div>
  )
}

/** The bar above a page that brings its own width and spacing. */
export async function BusinessTop({ own }: { own?: boolean }) {
  if (!(await loadNav())) return null
  return (
    <div className="mx-auto w-full max-w-shell px-4 pt-6 print:hidden">
      <BusinessBar own={own} />
    </div>
  )
}

/** The frame every business screen sits in. */
export function BusinessShell({ own, children }: { own?: boolean; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-shell px-4 py-6 sm:py-8 print:max-w-none print:p-0">
      <BusinessBar own={own} className="mb-6" />
      {children}
    </div>
  )
}
