'use client'

import { usePathname } from 'next/navigation'
import { NavigationLink as Link } from '@/components/ui/NavigationLink'
import { currentHref, type NavItem } from '@/lib/nav-current'
import { cn } from '@/lib/utils'

/** The desktop row of places, with the one you are in underlined. */
export function PrimaryNav({ items }: { items: NavItem[] }) {
  const current = currentHref(usePathname(), items)
  return (
    <ul className="flex items-stretch">
      {items.map((item) => {
        const active = item.href === current
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-16 items-center whitespace-nowrap border-b-2 px-2.5 text-sm font-medium transition-colors xl:px-3',
                'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-signal',
                active
                  ? 'border-signal text-signal'
                  : 'border-transparent text-graphite-soft hover:text-graphite'
              )}
            >
              {item.label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
