import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { Role } from '@prisma/client'
import { adminTwoStepMissing } from '@/lib/admin-access'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { can, type Permission } from '@/lib/rbac'
import { tradeSubscriptionAccess } from '@/lib/trade-subscription'
import { AdminNav } from '@/components/admin/AdminNav'
import { NotForYou } from '@/components/business/NotForYou'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'

// `permission` is the gate for the link, not just for the page behind
// it: this section is open to anyone who can edit the catalogue, which
// includes manufacturers, and they have no business being shown a link
// to Doorlink's commission rate.
const ADMIN_NAV: Array<{
  label: string | null
  items: Array<{ href: string; label: string; permission?: Permission }>
}> = [
  { label: null, items: [{ href: '/admin', label: 'Overview' }] },
  {
    label: 'Catalogue',
    items: [
      { href: '/admin/manufacturers', label: 'Manufacturers' },
      { href: '/admin/models', label: 'Models' },
      { href: '/admin/categories', label: 'Categories', permission: 'admin:settings' },
      { href: '/admin/compatibility', label: 'Compatibility', permission: 'admin:settings' },
      { href: '/admin/manuals', label: 'Manual library' },
      { href: '/admin/manual-submissions', label: 'Manual submissions', permission: 'manual:review' },
    ],
  },
  {
    label: 'Marketplace',
    items: [
      { href: '/admin/marketplace', label: 'Requests and jobs', permission: 'lead:write:any' },
      { href: '/admin/disputes', label: 'Disputes', permission: 'admin:settings' },
      { href: '/admin/reports', label: 'Reports', permission: 'admin:settings' },
    ],
  },
  {
    label: 'People',
    items: [
      { href: '/admin/businesses', label: 'Businesses', permission: 'admin:settings' },
      { href: '/admin/verification', label: 'Verification', permission: 'admin:settings' },
      { href: '/admin/users', label: 'Users', permission: 'admin:settings' },
    ],
  },
  {
    label: 'Money',
    items: [
      { href: '/admin/subscriptions', label: 'Subscriptions', permission: 'admin:settings' },
      { href: '/admin/metrics', label: 'Metrics', permission: 'admin:settings' },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/admin/ai', label: 'AI usage', permission: 'admin:settings' },
      { href: '/admin/integrations', label: 'Integrations', permission: 'admin:settings' },
      { href: '/admin/settings', label: 'Settings', permission: 'admin:settings' },
    ],
  },
]

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getSession()
  if (!session) return redirectToSignIn()
  if (!can(session.role, 'catalogue:write')) {
    return <NotForYou session={session} title="This area is for Doorlink admins and manufacturers" />
  }
  // Admin accounts can change anyone's access, so they must use two-step sign-in.
  if (await adminTwoStepMissing(session)) redirect('/account/security?required=1')

  if (session.role === Role.MANUFACTURER) {
    const access = await tradeSubscriptionAccess(session)
    if (!access.allowed) {
      return (
        <div className="mx-auto max-w-shell px-4 py-10">
          <TradeSubscriptionPaywall />
        </div>
      )
    }
  }

  const groups = ADMIN_NAV.map((group) => ({
    label: group.label,
    items: group.items
      .filter((item) => !item.permission || can(session.role, item.permission))
      .map(({ href, label }) => ({ href, label })),
  })).filter((group) => group.items.length > 0)

  return (
    <div className="mx-auto flex max-w-shell flex-col gap-6 px-4 py-6 lg:flex-row lg:gap-10 lg:py-10">
      <AdminNav groups={groups} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
