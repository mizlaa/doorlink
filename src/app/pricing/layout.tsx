import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { can } from '@/lib/rbac'
import { tradeSubscriptionAccess } from '@/lib/trade-subscription'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'
import { ApprovalNotice } from '@/components/business/ApprovalNotice'
import { BusinessShell } from '@/components/business/BusinessShell'
import { NotForYou } from '@/components/business/NotForYou'
import { prisma } from '@/lib/prisma'
import { ensureBusinessProfile, profileChecklist } from '@/lib/business/profile'
import { businessKeyFor, loadBusinessDetails, ruleOwnerWhere } from '@/lib/pricing/business'

/**
 * The business pricing area. Technician and supplier accounts with an
 * active trade subscription only; the same checks run again in every
 * action, so this layout is the friendly front, not the lock.
 */
export default async function PricingLayout({ children }: { children: ReactNode }) {
  const session = await getSession()
  if (!session) redirect('/sign-in?next=/pricing')

  if (!can(session.role, 'pricing:write:own')) {
    return (
      <NotForYou session={session} title="Prices are for installers and suppliers">
        They set their own prices here, and customers get an instant quote. To price a door or gate, design it
        first.
      </NotForYou>
    )
  }

  const access = await tradeSubscriptionAccess(session)
  if (!access.allowed) {
    return (
      <div className="mx-auto max-w-shell px-4 py-10">
        <TradeSubscriptionPaywall />
      </div>
    )
  }

  const key = businessKeyFor(session)
  const [profile, details, priceCount] = await Promise.all([
    ensureBusinessProfile(key),
    loadBusinessDetails(key),
    prisma.pricingRule.count({ where: { ...ruleOwnerWhere(key), active: true } }),
  ])
  const checklist = profileChecklist(profile, {
    hasDetails: !!details?.businessName && !!details.phone && !!details.email,
    hasPrices: priceCount > 0,
    subscribed: true,
  })

  return (
    <BusinessShell own>
      {profile.status !== 'APPROVED' && (
        <div className="mb-6">
          <ApprovalNotice status={profile.status} note={profile.statusNote} checklist={checklist} />
        </div>
      )}
      {children}
    </BusinessShell>
  )
}
