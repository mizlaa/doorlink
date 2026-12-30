import 'server-only'

import type { BusinessStatus, Prisma } from '@prisma/client'
import { encodeBusinessKey } from '@/lib/pricing/business'
import { gstAnswered } from '@/lib/pricing/gst'
import { prisma } from '@/lib/prisma'

/**
 * Who may quote on the job board. The provider terms say Doorlink checks a
 * business before it can quote or take bookings, and may pause one, so the
 * same rule is read when a quote is sent and again when it is accepted.
 */

export const QUOTER_UNAVAILABLE = 'This business isn’t taking new jobs right now. Please choose another quote.'

/** Why a business can't quote, in words for the business, or null when it can. */
export function quotingProblem(status: BusinessStatus | null): { title: string; body: string } | null {
  if (status === 'APPROVED') return null
  if (status === 'SUSPENDED')
    return { title: 'Your profile is paused', body: 'You can’t send quotes while it’s paused. Contact us if you think this is a mistake.' }
  return { title: 'We’re still checking your business', body: 'You can send quotes as soon as it’s approved. Finish your profile so we can check it.' }
}

type Db = Pick<Prisma.TransactionClient, 'organizationMember' | 'businessProfile'>

/** The business an account quotes for: its organisation when it has one, else the account itself. */
export async function quoterProfile(userId: string, db: Db = prisma) {
  const membership = await db.organizationMember.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' }, select: { organizationId: true } })
  const businessKey = encodeBusinessKey(membership ? { kind: 'organization', id: membership.organizationId } : { kind: 'user', id: userId })
  return db.businessProfile.findUnique({ where: { businessKey }, select: { id: true, status: true, gstRegistered: true } })
}

/** What a customer comparing quotes needs to know about each one: can it be accepted, and is GST in the price. */
export async function quoterFacts(userIds: string[]): Promise<Map<string, { available: boolean; price: string }>> {
  const rows = await Promise.all(
    [...new Set(userIds)].map(async (id) => {
      const profile = await quoterProfile(id)
      const price = profile?.gstRegistered ? 'Full price, includes GST' : profile && (await gstAnswered(profile)) ? 'Full price, no GST' : 'Full price'
      return [id, { available: profile?.status === 'APPROVED', price }] as const
    })
  )
  return new Map(rows)
}
