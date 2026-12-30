/**
 * The business area's one navigation. It wraps /business and the older
 * /pricing, /jobs, /leads, /earnings and /my-profile screens alike, so
 * what is in it and which entry is current are worked out here, away from
 * any one layout, and tested directly.
 */

export interface BusinessNavLink {
  href: string
  label: string
}

export interface BusinessNavItem extends BusinessNavLink {
  /** A count that needs attention (pending requests, overdue invoices). */
  count?: number
  /** Kept in the More menu rather than the row. */
  more?: boolean
  /** Other addresses this entry stands for. */
  also?: string[]
  /** Screens inside this one, shown as a second row while it is open. */
  children?: BusinessNavLink[]
}

export interface BusinessNavAccess {
  isOwner: boolean
  /** Acting in their own business, not one they joined as staff. The pricing screens only ever show your own. */
  isOwnBusiness: boolean
  canPrice: boolean
  canQuote: boolean
  hasInspections: boolean
  pendingRequests: number
  overdueInvoices: number
}

export function businessNavItems(a: BusinessNavAccess): BusinessNavItem[] {
  const own = a.isOwnBusiness && a.canPrice
  const settings: BusinessNavLink[] = [
    ...(a.isOwner ? [{ href: '/business/settings', label: 'Logo and invoices' }] : []),
    ...(own
      ? [
          { href: '/pricing/business', label: 'Name, ABN and contact' },
          { href: '/pricing/profile', label: 'Profile and postcodes' },
          { href: '/pricing/payments', label: 'Online payments' },
        ]
      : []),
    ...(own && a.canQuote ? [{ href: '/my-profile', label: 'Licence and hours' }] : []),
    ...(own ? [{ href: '/account/subscription', label: 'Subscription' }] : []),
  ]
  return [
    { href: '/business', label: 'Overview', also: ['/business/setup'] },
    { href: '/business/requests', label: 'Requests', count: a.pendingRequests },
    { href: '/business/calendar', label: 'Calendar' },
    { href: '/business/jobs', label: 'Jobs', also: ['/jobs'] },
    { href: '/business/customers', label: 'Customers' },
    { href: '/business/invoices', label: 'Invoices', count: a.overdueInvoices },
    ...(own
      ? [
          {
            href: '/pricing',
            label: 'Prices',
            children: [
              { href: '/pricing', label: 'Your prices' },
              { href: '/pricing/quotes', label: 'Quotes sent' },
            ],
          },
        ]
      : []),
    { href: '/today', label: 'My visits today', more: true },
    ...(own && a.canQuote ? [{ href: '/leads', label: 'Job board', more: true }] : []),
    { href: '/business/stock', label: 'Stock', more: true },
    { href: '/business/reports', label: 'Reports', more: true },
    ...(own && a.canQuote ? [{ href: '/earnings', label: 'Earnings', more: true }] : []),
    ...(a.hasInspections
      ? [{ href: '/inspections', label: 'Inspections', more: true, also: ['/assets'] }]
      : []),
    { href: '/compliance', label: 'Compliance pack', more: true },
    ...(a.isOwner ? [{ href: '/business/team', label: 'Team', more: true }] : []),
    ...(settings.length > 0
      ? [
          {
            href: settings[0].href,
            label: 'Settings',
            more: true,
            also: settings.map((s) => s.href),
            children: settings,
          },
        ]
      : []),
  ]
}

function matchLength(pathname: string, prefix: string): number {
  // The overview's address is the start of every other one, so it only counts exactly.
  if (prefix === '/business') return pathname === prefix ? prefix.length : -1
  return pathname === prefix || pathname.startsWith(`${prefix}/`) ? prefix.length : -1
}

/** The entry for this page: the most specific address wins, so /pricing/profile is Settings and not Prices. */
export function activeItem<T extends BusinessNavLink & { also?: string[] }>(
  pathname: string,
  items: T[]
): T | null {
  let best: T | null = null
  let length = -1
  for (const item of items) {
    const here = Math.max(...[item.href, ...(item.also ?? [])].map((prefix) => matchLength(pathname, prefix)))
    if (here > length) {
      best = item
      length = here
    }
  }
  return best
}
