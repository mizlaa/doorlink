'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { NavigationLink as Link } from '@/components/ui/NavigationLink'
import { currentHref } from '@/lib/nav-current'
import type { NavGroup } from '@/lib/navigation'
import { cn } from '@/lib/utils'
import { NavCount } from './NavCount'

// Everything that belongs to a signed-in account lives behind one "signed
// in as" button, so the public places in the header don't compete with it
// for the same row. A plain list of links rather than an ARIA menu: Tab
// moves through it the way people expect of links.
export function AccountMenu({
  name,
  groups,
  unread,
  signOutAction,
}: {
  name: string
  groups: NavGroup[]
  unread: number
  signOutAction: (formData: FormData) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const pathname = usePathname()
  const current = currentHref(
    pathname,
    groups.flatMap((group) => group.items)
  )

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const initial = name.trim().charAt(0).toUpperCase() || '?'

  return (
    <div ref={containerRef} className="relative border-l border-line pl-4">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="account-menu"
        className="flex h-11 items-center gap-2 rounded text-sm font-medium text-graphite hover:text-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-graphite text-xs font-semibold text-rail">
          {initial}
          {unread > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-rail bg-signal"
            />
          )}
        </span>
        <span className="max-w-[9rem] truncate">{name}</span>
        <span className="sr-only">{unread > 0 ? `, your menu, ${unread} unread` : ', your menu'}</span>
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          fill="none"
          aria-hidden="true"
          className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        >
          <path
            d="M2 3.5 5 6.5 8 3.5"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id="account-menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="absolute right-0 top-full z-30 mt-1 max-h-[calc(100dvh-5rem)] w-64 origin-top-right overflow-y-auto rounded-lg border border-line bg-rail py-2 shadow-lg"
          >
            {groups.map((group) => (
              <div key={group.label} className="border-b border-line pb-2 pt-1.5 first:pt-0">
                <p className="px-4 py-1 text-micro font-semibold text-zinc-deep">{group.label}</p>
                <ul>
                  {group.items.map((item) => {
                    const active = item.href === current
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setOpen(false)}
                          className={cn(
                            'flex min-h-9 items-center justify-between gap-3 px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal',
                            active
                              ? 'bg-signal-tint font-medium text-signal-hover'
                              : 'text-graphite hover:bg-paper'
                          )}
                        >
                          {item.label}
                          <NavCount count={item.count} />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
            <form action={signOutAction} className="pt-2">
              <button
                type="submit"
                className="flex min-h-11 w-full items-center px-4 text-left text-sm font-medium text-signal hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal"
              >
                Sign out
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
