import 'server-only'

import { prisma } from '@/lib/prisma'
import { ruleOwnerWhere, type BusinessKey } from './business'

/**
 * Whether a business charges GST, and whether it has told us.
 *
 * Only a business registered for GST may quote "plus GST" or "inc GST".
 * Until one says it is registered, customers see its full price and
 * nothing about GST, and any price it saved as "plus GST" waits: we can't
 * tell what the customer should pay until the business does.
 */

/** Written when the GST question on the prices page is answered. */
export const GST_ANSWERED = 'business.gst.update'

export async function gstAnswered(profile: { id: string; gstRegistered: boolean }): Promise<boolean> {
  if (profile.gstRegistered) return true
  // The settings page has always asked the same question.
  return (await prisma.auditLog.count({ where: { entityId: profile.id, action: { in: [GST_ANSWERED, 'business.settings.update'] } } })) > 0
}

/** Prices saved as "plus GST" that wait because the business isn't registered. */
export async function waitingPrices(key: BusinessKey, profileId: string): Promise<number> {
  const [rules, accessories] = await Promise.all([
    prisma.pricingRule.count({ where: { ...ruleOwnerWhere(key), gst: 'EXCLUSIVE' } }),
    prisma.businessAccessory.count({ where: { profileId, gst: 'EXCLUSIVE' } }),
  ])
  return rules + accessories
}

/**
 * Whether to show GST on a quote. An accepted quote keeps what the
 * customer accepted; one still open follows the business as it is now.
 */
export function showsGst(quote: { status: string }, option: { gstCents: number }, registered: boolean): boolean {
  return option.gstCents > 0 && (registered || quote.status === 'BOOKED')
}
