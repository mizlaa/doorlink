import type { Session } from '@/lib/auth'
import { workHomeFor } from '@/lib/business/home'
import { PrimaryLink } from './ui'

/** A screen meant for another kind of account: says so, and points to this person's own place. */
export async function NotForYou({
  session,
  title,
  children,
}: {
  session: Session
  title: string
  children?: string
}) {
  const home = (await workHomeFor(session)) ?? {
    href: session.role === 'ADMIN' ? '/admin' : '/account',
    label: session.role === 'ADMIN' ? 'Admin' : 'Account',
  }
  return (
    <div className="mx-auto max-w-prose px-4 py-12 sm:py-16">
      <h1 className="text-xl font-semibold tracking-tight text-graphite">{title}</h1>
      {children && <p className="mt-2 text-sm text-graphite-soft">{children}</p>}
      {/* People with two accounts are usually just in the wrong one. */}
      <p className="mb-5 mt-2 text-sm text-graphite-soft">
        You’re signed in as <span className="font-medium text-graphite">{session.email}</span>. If that’s the
        wrong account, sign out from the menu and use the other one.
      </p>
      <PrimaryLink href={home.href}>Go to {home.label}</PrimaryLink>
    </div>
  )
}
