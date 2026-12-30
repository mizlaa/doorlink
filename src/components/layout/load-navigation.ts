import 'server-only'

import { cache } from 'react'
import { getSession } from '@/lib/auth'
import { workHomeFor } from '@/lib/business/home'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { unreadMessageCount } from '@/lib/messaging'
import { navigationFor } from '@/lib/navigation'
import { unreadNotificationCount } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'

/**
 * Counts shown in the header are decoration, not the page. If one cannot
 * be fetched it shows no number rather than taking every page down with
 * it.
 */
async function countOrZero(run: () => Promise<number>): Promise<number> {
  try {
    return await run()
  } catch (error) {
    if (isDatabaseUnreachable(error)) return 0
    throw error
  }
}

/** The navigation for whoever is asking, read once per request and shared by the header and the bottom bar. */
export const loadNavigation = cache(async () => {
  const session = await getSession()
  if (!session) return { session: null, navigation: navigationFor({ role: null, work: null }) }

  const [work, messages, notifications, cart] = await Promise.all([
    workHomeFor(session),
    countOrZero(() => unreadMessageCount(session.userId)),
    countOrZero(() => unreadNotificationCount(session.userId)),
    countOrZero(() => prisma.cartItem.count({ where: { cart: { userId: session.userId } } })),
  ])
  return {
    session,
    navigation: navigationFor({ role: session.role, work, counts: { messages, notifications, cart } }),
  }
})
