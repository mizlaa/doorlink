'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { activeItem, type BusinessNavItem } from '@/lib/business/nav'
import { cn } from '@/lib/utils'

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal'

/**
 * A row that scrolls sideways on a phone. It opens with the current page
 * in view, and fades at an edge while there is more past it.
 */
function ScrollRow({ current, children }: { current: string | null; children: ReactNode }) {
  const row = useRef<HTMLUListElement>(null)
  const [more, setMore] = useState({ left: false, right: false })

  useEffect(() => {
    const el = row.current
    if (!el) return
    const measure = () =>
      setMore({ left: el.scrollLeft > 4, right: el.scrollWidth - el.clientWidth - el.scrollLeft > 4 })
    const active = el.querySelector<HTMLElement>('[aria-current="page"]')
    // Moves the row only: scrollIntoView would also move the page.
    if (active) {
      const offset = active.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft
      el.scrollLeft = offset - (el.clientWidth - active.offsetWidth) / 2
    }
    measure()
    el.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      el.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [current])

  return (
    <div className="relative min-w-0 flex-1">
      <ul ref={row} className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </ul>
      {more.left && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-paper to-transparent"
        />
      )}
      {more.right && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-paper to-transparent"
        />
      )}
    </div>
  )
}

function Count({ value, active }: { value?: number; active: boolean }) {
  if (!value) return null
  return (
    <span
      className={cn(
        'rounded-full px-1.5 text-micro font-bold tabular-nums',
        active ? 'bg-paper text-graphite' : 'bg-caution text-paper'
      )}
    >
      {value}
    </span>
  )
}

/** Everything past the everyday screens. Wears the current page's name when you are on one of them. */
function MoreMenu({ items, active }: { items: BusinessNavItem[]; active: BusinessNavItem | null }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-label={active ? `${active.label}, more screens` : 'More screens'}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors',
          FOCUS,
          active
            ? 'border-graphite bg-graphite text-paper'
            : 'border-line bg-rail text-graphite hover:border-edge'
        )}
      >
        {active?.label ?? 'More'}
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          fill="none"
          aria-hidden="true"
          className={open ? 'rotate-180' : undefined}
        >
          <path
            d="M2 3.5 5 6.5 8 3.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <ul className="absolute right-0 top-full z-30 mt-2 w-60 rounded-lg border border-line bg-rail py-1.5 shadow-lift">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item === active ? 'page' : undefined}
                onClick={() => setOpen(false)}
                className={cn(
                  'flex min-h-11 items-center justify-between gap-2 px-4 text-sm hover:bg-paper',
                  FOCUS,
                  item === active ? 'font-semibold text-signal' : 'text-graphite'
                )}
              >
                {item.label}
                <Count value={item.count} active={false} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The business area's navigation: the same row on a phone and on desktop. */
export function BusinessNav({ items }: { items: BusinessNavItem[] }) {
  const pathname = usePathname()
  const active = activeItem(pathname, items)
  const row = items.filter((item) => !item.more)
  const more = items.filter((item) => item.more)
  const children = active?.children ?? []
  const activeChild = activeItem(pathname, children)

  return (
    <>
      <nav aria-label="Your business" className="flex items-center gap-2">
        <ScrollRow current={active?.href ?? null}>
          {row.map((item) => (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={item === active ? 'page' : undefined}
                className={cn(
                  'flex h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors',
                  FOCUS,
                  item === active
                    ? 'bg-graphite text-paper'
                    : 'text-graphite-soft hover:bg-rail hover:text-graphite'
                )}
              >
                {item.label}
                <Count value={item.count} active={item === active} />
              </Link>
            </li>
          ))}
        </ScrollRow>
        {more.length > 0 && <MoreMenu items={more} active={active?.more ? active : null} />}
      </nav>
      {children.length > 1 && (
        <nav aria-label={active!.label} className="mt-2 flex">
          <ScrollRow current={activeChild?.href ?? null}>
            {children.map((child) => (
              <li key={child.href} className="shrink-0">
                <Link
                  href={child.href}
                  aria-current={child === activeChild ? 'page' : undefined}
                  className={cn(
                    'flex h-11 items-center border-b-2 px-3 text-sm font-medium transition-colors',
                    FOCUS,
                    child === activeChild
                      ? 'border-signal text-graphite'
                      : 'border-transparent text-graphite-soft hover:text-graphite'
                  )}
                >
                  {child.label}
                </Link>
              </li>
            ))}
          </ScrollRow>
        </nav>
      )}
    </>
  )
}
