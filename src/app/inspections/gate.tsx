import 'server-only'

import type { ReactNode } from 'react'
import { getSession, type Session } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { BusinessAccessError } from '@/lib/business/access'
import { requireInspectionScope, type InspectionScope } from '@/lib/inspections/scope'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotForYou } from '@/components/business/NotForYou'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'
import { NotConnected } from '@/components/ui/NotConnected'

/** The front door for every inspection page: the business's register, or the screen to show instead. */
export async function inspectionPage(
  mode: 'read' | 'write' = 'read'
): Promise<{ ok: true; session: Session; scope: InspectionScope } | { ok: false; screen: ReactNode }> {
  const session = await getSession()
  if (!session) return redirectToSignIn()
  try {
    return { ok: true, session, scope: await requireInspectionScope(session, mode) }
  } catch (error) {
    if (isDatabaseUnreachable(error))
      return {
        ok: false,
        screen: (
          <div className="mx-auto max-w-shell px-4 py-10">
            <NotConnected feature="Inspections" />
          </div>
        ),
      }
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
        <NotForYou session={session} title="Inspections are for businesses">
          Installers and their teams record equipment checks here.
        </NotForYou>
      ),
    }
  }
}
