import type { Role } from '@prisma/client'
import { can } from '@/lib/rbac'
import { roleRequiresTradeSubscription } from '@/lib/trade-subscription'
import type { NavItem } from '@/lib/nav-current'

/**
 * One list of places and names for the whole app.
 *
 * The desktop header, the account menu, the phone menu and the bottom bar
 * all read from here, so the same screen never has two names and a new
 * one only has to be added once.
 */
export type NavIcon = 'home' | 'design' | 'hire' | 'work' | 'shop' | 'manuals' | 'account'

export interface NavTab extends NavItem {
  icon: NavIcon
}

export interface NavGroup {
  label: 'Work' | 'My projects' | 'Shop' | 'Account'
  items: NavItem[]
}

export interface Navigation {
  /** The row across the top on a desktop. */
  primary: NavItem[]
  /** Everything, grouped, for the menus. */
  groups: NavGroup[]
  /** The five places in the bottom bar on a phone. */
  tabs: NavTab[]
}

export interface NavigationInput {
  role: Role | null
  /** Their main place, from workHomeFor. */
  work: { href: string; label: string } | null
  counts?: { messages?: number; notifications?: number; cart?: number }
}

const DESIGN: NavItem = { href: '/configure', label: 'Design', covers: ['/quote', '/measure'] }
const HIRE: NavItem = {
  href: '/request-technician',
  label: 'Hire a pro',
  covers: ['/technicians', '/businesses'],
}
const MARKETPLACE: NavItem = { href: '/marketplace', label: 'Marketplace' }
const MANUALS: NavItem = { href: '/manuals', label: 'Manuals', covers: ['/model'] }
const TOOLS: NavItem = { href: '/tools', label: 'Tools', covers: ['/find', '/compliance', '/rules'] }

const JOB_BOARD: NavItem = { href: '/leads', label: 'Job board' }
const CUSTOMER_RECORDS = ['/my-requests', '/quotes', '/compare', '/jobs', '/invoices']

export function navigationFor({ role, work, counts = {} }: NavigationInput): Navigation {
  if (!role) {
    const findWork = { href: '/register?as=business', label: 'Find work' }
    return {
      primary: [DESIGN, HIRE, findWork, MARKETPLACE, MANUALS, TOOLS],
      groups: [{ label: 'Shop', items: [DESIGN, HIRE, MARKETPLACE, MANUALS, TOOLS, findWork] }],
      tabs: [
        { href: '/', label: 'Home', icon: 'home' },
        { ...DESIGN, icon: 'design' },
        { ...HIRE, label: 'Hire', icon: 'hire' },
        { ...MANUALS, icon: 'manuals' },
        { href: '/sign-in', label: 'Sign in', icon: 'account', covers: ['/register', '/forgot-password'] },
      ],
    }
  }

  // Someone on a business's team keeps their own customer records as well.
  const hasOwnRecords = can(role, 'quote:request')
  const worksHere = work && work.href !== '/portal' ? work : null
  const isTrade = can(role, 'marketplace:quote')

  const messages: NavItem = { href: '/messages', label: 'Messages', count: counts.messages }
  const notifications: NavItem = { href: '/notifications', label: 'Notifications', count: counts.notifications }
  const cart: NavItem = { href: '/cart', label: 'Cart', count: counts.cart }

  // Short on purpose. Prices, earnings, inspections and settings have their
  // own navigation inside the business area, so Business is the way to them.
  const workItems: NavItem[] = worksHere
    ? [
        worksHere,
        ...(isTrade ? [JOB_BOARD] : []),
        ...(hasOwnRecords ? [] : [{ href: '/jobs', label: 'Jobs' }]),
        messages,
        ...(can(role, 'support:write:any') ? [{ href: '/support/queue', label: 'Support queue' }] : []),
      ]
    : []

  const recordItems: NavItem[] = hasOwnRecords
    ? [
        { href: '/portal', label: 'My home', covers: ['/invoices', '/compare'] },
        { href: '/my-requests', label: 'My requests' },
        { href: '/quotes', label: 'My quotes' },
        { href: '/jobs', label: 'My jobs' },
        ...(worksHere ? [] : [messages]),
      ]
    : []

  const accountItems: NavItem[] = [
    { href: '/account', label: 'Account' },
    notifications,
    { href: '/saved', label: 'Saved' },
    ...(can(role, 'listing:write:own') ? [{ href: '/my-listings', label: 'My listings' }] : []),
    ...(roleRequiresTradeSubscription(role) ? [{ href: '/account/subscription', label: 'Subscription' }] : []),
    { href: '/support', label: 'Support' },
  ]

  const groups: NavGroup[] = []
  if (workItems.length > 0) groups.push({ label: 'Work', items: workItems })
  if (recordItems.length > 0) groups.push({ label: 'My projects', items: recordItems })
  groups.push({ label: 'Shop', items: [DESIGN, HIRE, MARKETPLACE, cart, MANUALS, TOOLS] })
  groups.push({ label: 'Account', items: accountItems })

  // The first tab is the person's own place; the logo still goes to the front page.
  const main: NavItem = worksHere
    ? {
        ...worksHere,
        covers:
          worksHere.href === '/business'
            ? ['/today', '/jobs', '/pricing', '/earnings', '/my-profile', '/inspections']
            : [],
      }
    : { href: '/portal', label: 'My home', covers: CUSTOMER_RECORDS }
  const account: NavTab = {
    href: '/account',
    label: 'Account',
    icon: 'account',
    covers: ['/notifications', '/saved', '/my-listings', '/support'],
  }

  return {
    primary: worksHere
      ? [main, ...(isTrade && role !== 'ADMIN' ? [JOB_BOARD] : []), DESIGN, MARKETPLACE, MANUALS, TOOLS]
      : [main, DESIGN, HIRE, MARKETPLACE, MANUALS, TOOLS],
    groups,
    tabs: [
      { ...main, icon: worksHere ? 'work' : 'home' },
      { ...DESIGN, icon: 'design' },
      worksHere
        ? isTrade && role !== 'ADMIN'
          ? { ...JOB_BOARD, icon: 'hire' }
          : { ...MARKETPLACE, label: 'Market', icon: 'shop' }
        : { ...HIRE, label: 'Hire', icon: 'hire' },
      { ...MANUALS, icon: 'manuals' },
      account,
    ],
  }
}
