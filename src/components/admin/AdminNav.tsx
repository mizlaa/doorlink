'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { NavigationLink as Link } from '@/components/ui/NavigationLink'
import { currentHref } from '@/lib/nav-current'
import { cn } from '@/lib/utils'

export interface AdminNavGroup {
  label: string | null
  items: Array<{ href: string; label: string }>
}

/**
 * Where you are in admin, and everywhere else you can go.
 *
 * A grouped list down the side on a desktop. On a phone it is one button
 * naming the current section, so the page itself starts at the top of the
 * screen; tapping it opens the same groups.
 */
export function AdminNav({ groups }: { groups: AdminNavGroup[] }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const phoneRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const items = groups.flatMap((group) => group.items)
  // The overview's address starts every other one, so it only counts exactly.
  const current =
    pathname === '/admin'
      ? '/admin'
      : currentHref(
          pathname,
          items.filter((item) => item.href !== '/admin')
        )
  const currentGroup = groups.find((group) => group.items.some((item) => item.href === current))
  const currentItem = items.find((item) => item.href === current)

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    function handlePointerDown(event: PointerEvent) {
      if (!phoneRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [open])

  const list = (columns: boolean) =>
    groups.map((group, index) => (
      <div key={group.label ?? 'overview'} className={cn(index > 0 && 'mt-4')}>
        {group.label && <h2 className="px-3 pb-1 text-micro font-semibold text-zinc-deep">{group.label}</h2>}
        <ul className={cn(columns && 'grid grid-cols-2 gap-1')}>
          {group.items.map((item) => {
            const active = item.href === current
            return (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center rounded-md px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal',
                    columns ? 'min-h-11' : 'min-h-9',
                    active
                      ? 'bg-graphite text-rail'
                      : 'text-graphite-soft hover:bg-graphite/5 hover:text-graphite'
                  )}
                >
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    ))

  return (
    <>
      <div ref={phoneRef} className="relative lg:hidden">
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={open}
          aria-controls="admin-sections"
          onClick={() => setOpen((value) => !value)}
          className="flex h-12 w-full items-center justify-between gap-3 rounded-lg border border-edge/60 bg-rail px-4 text-left text-base font-medium text-graphite focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
        >
          <span className="min-w-0 truncate">
            <span className="text-zinc-deep">{currentGroup?.label ?? 'Admin'}</span>
            <span className="text-zinc-deep"> / </span>
            {currentItem?.label ?? 'All sections'}
          </span>
          <span className="flex shrink-0 items-center gap-2 text-sm text-signal">
            {open ? 'Close' : 'Change'}
            <svg
              width="12"
              height="12"
              viewBox="0 0 10 10"
              fill="none"
              aria-hidden="true"
              className={cn('transition-transform', open && 'rotate-180')}
            >
              <path
                d="M2 3.5 5 6.5 8 3.5"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </button>
        {open && (
          <nav
            id="admin-sections"
            aria-label="Admin sections"
            className="absolute inset-x-0 top-full z-10 mt-1 max-h-[70dvh] overflow-y-auto rounded-lg border border-line bg-rail p-3 shadow-lg"
          >
            {list(true)}
          </nav>
        )}
      </div>

      <nav aria-label="Admin sections" className="hidden w-48 shrink-0 lg:block">
        {list(false)}
      </nav>
    </>
  )
}
