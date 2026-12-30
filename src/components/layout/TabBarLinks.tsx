'use client'

import { usePathname } from 'next/navigation'
import { NavigationLink as Link } from '@/components/ui/NavigationLink'
import { currentHref } from '@/lib/nav-current'
import type { NavTab } from '@/lib/navigation'
import { cn } from '@/lib/utils'
import { NavIcon } from './NavIcons'
import { SignInLink } from './SignInLink'

export function TabBarLinks({ tabs }: { tabs: NavTab[] }) {
  const current = currentHref(usePathname(), tabs)
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-rail/95 backdrop-blur sm:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Main places"
    >
      <ul className="flex items-stretch justify-around">
        {tabs.map((tab) => {
          const active = tab.href === current
          const link = {
            'aria-current': active ? ('page' as const) : undefined,
            className: cn(
              'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal',
              active
                ? 'text-signal before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:rounded-full before:bg-signal'
                : 'text-graphite-soft hover:text-graphite'
            ),
            children: (
              <>
                <NavIcon name={tab.icon} />
                <span
                  className={cn('max-w-full truncate text-micro', active ? 'font-semibold' : 'font-medium')}
                >
                  {tab.label}
                </span>
              </>
            ),
          }
          return (
            <li key={tab.href} className="min-w-0 flex-1">
              {tab.href === '/sign-in' ? <SignInLink {...link} /> : <Link href={tab.href} {...link} />}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
