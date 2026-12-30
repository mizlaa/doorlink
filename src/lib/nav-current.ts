export interface NavItem {
  href: string
  label: string
  /** Something new to look at: unread messages, items in the cart. */
  count?: number
  /** Other addresses that belong to this place, so it stays highlighted on them. */
  covers?: string[]
}

function pathMatchLength(pathname: string, base: string): number {
  const path = base.split('?')[0]
  if (path === '/') return pathname === '/' ? 1 : 0
  return pathname === path || pathname.startsWith(`${path}/`) ? path.length : 0
}

/**
 * The one item to highlight, or null. The closest match wins, so
 * /account/subscription lights up Subscription and not Account as well.
 */
export function currentHref(pathname: string, items: NavItem[]): string | null {
  let best: { href: string; length: number } | null = null
  for (const item of items) {
    for (const base of [item.href, ...(item.covers ?? [])]) {
      const length = pathMatchLength(pathname, base)
      if (length > (best?.length ?? 0)) best = { href: item.href, length }
    }
  }
  return best?.href ?? null
}
