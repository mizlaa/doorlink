'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { NavigationLink as Link } from '@/components/ui/NavigationLink'
import { currentHref } from '@/lib/nav-current'
import type { NavGroup } from '@/lib/navigation'
import { cn } from '@/lib/utils'
import { NavCount } from './NavCount'
import { SignInLink } from './SignInLink'

/**
 * The phone and tablet menu: a full-height sheet with every place in
 * groups, and signing in or out pinned to the bottom so it is always in
 * reach however long the list is.
 *
 * A native modal dialog, so it sits above the bottom bar, keeps the
 * keyboard inside it, closes on Escape and gives focus back to the button.
 */
export function MobileNavToggle({
  groups,
  name,
  unread,
  signOutAction,
}: {
  groups: NavGroup[]
  name: string | null
  unread: number
  signOutAction: (formData: FormData) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pathname = usePathname()
  const current = currentHref(
    pathname,
    groups.flatMap((group) => group.items)
  )

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !open) return
    dialog.showModal()
    // The page behind stays put while the sheet scrolls.
    const { overflow } = document.documentElement.style
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = overflow
      dialog.close()
    }
  }, [open])

  const linkClass =
    'flex min-h-12 items-center justify-between gap-2 rounded-md px-3 text-base font-medium focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal'

  return (
    <>
      <button
        type="button"
        className="relative flex h-11 w-11 items-center justify-center rounded text-graphite focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="sr-only">Open menu{unread > 0 ? `, ${unread} unread` : ''}</span>
        <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-3 w-3 rounded-full border-2 border-rail bg-signal"
          />
        )}
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Menu"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          // A tap on the dimmed page beside the sheet, on a tablet.
          if (event.target === dialogRef.current) setOpen(false)
        }}
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-none bg-rail p-0 text-graphite backdrop:bg-graphite/40 sm:max-w-sm"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-line pl-5 pr-4">
            <p className="min-w-0 truncate text-base font-semibold">{name ?? 'Menu'}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-11 w-11 items-center justify-center rounded focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal"
            >
              <span className="sr-only">Close menu</span>
              <svg width="22" height="22" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <nav aria-label="All places" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3">
            {groups.map((group) => (
              <section key={group.label} aria-label={group.label} className="mb-4 last:mb-0">
                <h2 className="px-3 pb-1 text-sm font-semibold text-zinc-deep">{group.label}</h2>
                <ul className="grid grid-cols-2 gap-x-1">
                  {group.items.map((item) => {
                    const active = item.href === current
                    return (
                      <li key={item.href} className="min-w-0">
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setOpen(false)}
                          className={cn(
                            linkClass,
                            active ? 'bg-signal-tint text-signal-hover' : 'hover:bg-paper'
                          )}
                        >
                          {item.label}
                          <NavCount count={item.count} />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </nav>

          <div
            className="shrink-0 border-t border-line px-4 pt-3"
            style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
          >
            {name ? (
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="flex h-12 w-full items-center justify-center rounded border border-edge/60 text-base font-medium hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
                >
                  Sign out
                </button>
              </form>
            ) : (
              <SignInLink
                onClick={() => setOpen(false)}
                className="flex h-12 w-full items-center justify-center rounded bg-signal text-base font-semibold text-rail hover:bg-signal-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
              >
                Sign in or register
              </SignInLink>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}
