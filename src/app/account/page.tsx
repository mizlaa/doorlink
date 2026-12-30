import type { Metadata } from 'next'
import Link from 'next/link'
import { SupportStatus } from '@prisma/client'
import { Card, PageHeader, Pill } from '@/components/business/ui'
import { NotConnected } from '@/components/ui/NotConnected'
import { getSession } from '@/lib/auth'
import { signOutAction } from '@/lib/auth-session'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { unreadNotificationCount } from '@/lib/notifications'
import { onboardingFor } from '@/lib/onboarding'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/rbac'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { roleRequiresTradeSubscription } from '@/lib/trade-subscription'
import { ContactForm } from './ContactForm'

export const metadata: Metadata = {
  title: 'Account',
}

const ROLE_LABEL: Record<string, string> = {
  CUSTOMER: 'Customer',
  TECHNICIAN: 'Installer',
  SUPPLIER: 'Supplier',
  MANUFACTURER: 'Manufacturer',
  ADMIN: 'Admin',
}

interface Row {
  href: string
  label: string
  hint: string
  /** Where things stand, when that saves opening the page. */
  note?: string
}

/** The same simple list for everyone: their details, then each thing they can change, then sign out. */
export default async function AccountPage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()

  let data
  try {
    const [listings, tickets, notifications, organization, user, twoStep, onboarding] = await Promise.all([
      prisma.listing.count({
        where: session.organizationId
          ? { organizationId: session.organizationId }
          : { sellerId: session.userId },
      }),
      prisma.supportTicket.count({
        where: { userId: session.userId, status: { in: [SupportStatus.OPEN, SupportStatus.PENDING] } },
      }),
      unreadNotificationCount(session.userId),
      session.organizationId
        ? prisma.organization.findUnique({ where: { id: session.organizationId }, select: { name: true } })
        : null,
      prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select: { name: true, phone: true } }),
      prisma.mfaCredential.findUnique({ where: { userId: session.userId }, select: { confirmedAt: true } }),
      onboardingFor(session),
    ])
    data = { listings, tickets, notifications, organization, user, twoStep: !!twoStep?.confirmedAt, onboarding }
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <NotConnected feature="Your account" reason="Can't load your account right now." />
      </div>
    )
  }

  const { onboarding } = data
  const setupRemaining = onboarding && !onboarding.complete ? onboarding.total - onboarding.done : 0

  const rows: Row[] = [
    ...(can(session.role, 'pricing:write:own')
      ? [
          {
            href: '/business/settings',
            label: 'Business settings',
            hint: 'Logo, invoices, GST and payment terms',
          },
        ]
      : []),
    ...(roleRequiresTradeSubscription(session.role)
      ? [{ href: '/account/subscription', label: 'Subscription', hint: 'Your trade plan and billing' }]
      : []),
    {
      href: '/account/security',
      label: 'Sign-in security',
      hint: 'A code from your phone when you sign in',
      note: data.twoStep ? 'On' : 'Off',
    },
    {
      href: '/notifications',
      label: 'Notifications',
      hint: 'Quotes, jobs, messages and reviews',
      note: data.notifications > 0 ? `${data.notifications} unread` : undefined,
    },
    { href: '/saved', label: 'Saved', hint: 'Designs and manuals you’ve kept' },
    {
      href: '/my-listings',
      label: 'My listings',
      hint: 'Things you’re selling on the marketplace',
      note: data.listings > 0 ? String(data.listings) : undefined,
    },
    {
      href: '/support',
      label: 'Support',
      hint: 'Ask us for help',
      note: data.tickets > 0 ? `${data.tickets} open` : undefined,
    },
    { href: '/legal', label: 'Legal', hint: 'Terms, privacy and your rights' },
  ]

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-8">
      <PageHeader
        title="Account"
        subtitle={
          <>
            {session.email} · {ROLE_LABEL[session.role] ?? session.role}
            {data.organization && ` · ${data.organization.name}`}
          </>
        }
      />

      {/* An admin's list is a work queue, and that is what the admin area is for. */}
      {setupRemaining > 0 && session.role !== 'ADMIN' && (
        <Link
          href="/welcome"
          className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-signal/40 bg-signal-tint px-4 py-3 transition-colors hover:border-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
        >
          <span className="text-sm font-medium text-graphite">
            {setupRemaining} thing{setupRemaining === 1 ? '' : 's'} left to set up
          </span>
          <span className="shrink-0 text-sm font-semibold text-signal-hover">
            Finish<span className="sr-only"> setting up</span> <span aria-hidden="true">→</span>
          </span>
        </Link>
      )}

      <Card>
        <h2 className="mb-4 text-base font-semibold text-graphite">My details</h2>
        <ContactForm name={data.user.name} phone={data.user.phone} />
      </Card>

      <nav
        aria-label="Account"
        className="mt-6 overflow-hidden rounded-lg border border-line bg-rail shadow-panel"
      >
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.href}>
              <Link
                href={row.href}
                className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-graphite">{row.label}</span>
                  <span className="block text-sm text-graphite-soft">{row.hint}</span>
                </span>
                {row.note && <Pill>{row.note}</Pill>}
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className="shrink-0 text-edge"
                >
                  <path
                    d="m6 3.5 4.5 4.5L6 12.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
            </li>
          ))}
          <li>
            <form action={signOutAction}>
              <button
                type="submit"
                className="flex min-h-14 w-full items-center px-4 text-left font-medium text-signal hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal sm:px-5"
              >
                Sign out
              </button>
            </form>
          </li>
        </ul>
      </nav>
    </div>
  )
}
