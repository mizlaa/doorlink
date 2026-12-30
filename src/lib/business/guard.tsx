import 'server-only'

import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { getSession, type Session } from '@/lib/auth'
import { NotForYou } from '@/components/business/NotForYou'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'
import { BusinessAccessError, requireBusinessRole, type BusinessContext, type BusinessRole } from './access'

/**
 * The front door for business pages. Returns the session and the business,
 * or the screen to show instead: sign-in, a paywall, or a plain "not for
 * this account". The same check runs again inside every action.
 */
export async function businessPage(
  min: BusinessRole,
  next: string,
  options: { withoutPlan?: boolean } = {}
): Promise<{ ok: true; session: Session; business: BusinessContext } | { ok: false; screen: ReactNode }> {
  const session = await getSession()
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(next)}`)
  try {
    return { ok: true, session, business: await requireBusinessRole(session, min, options) }
  } catch (error) {
    if (!(error instanceof BusinessAccessError)) throw error
    if (error.reason === 'subscription')
      return {
        ok: false,
        screen: (
          <div className="mx-auto max-w-shell px-4 py-10">
            <TradeSubscriptionPaywall />
          </div>
        ),
      }
    return {
      ok: false,
      screen: (
        <NotForYou
          session={session}
          title={
            error.reason === 'role'
              ? 'That’s for the owner or a manager'
              : 'This is for businesses and their teams'
          }
        >
          {error.reason === 'role'
            ? 'Your own visits are on Today.'
            : 'Installers and suppliers run their requests, calendar and invoices here.'}
        </NotForYou>
      ),
    }
  }
}

/** The same gate for server actions: the business, or an error message. */
export async function businessAction(
  min: BusinessRole,
  options: { withoutPlan?: boolean } = {}
): Promise<{ ok: true; session: Session; business: BusinessContext } | { ok: false; error: string }> {
  const session = await getSession()
  try {
    const business = await requireBusinessRole(session, min, options)
    return { ok: true, session: session!, business }
  } catch (error) {
    if (error instanceof BusinessAccessError) return { ok: false, error: error.message }
    throw error
  }
}
