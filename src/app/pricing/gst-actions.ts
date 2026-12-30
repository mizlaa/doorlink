'use server'

import { revalidatePath } from 'next/cache'
import { audit } from '@/lib/audit'
import { getSession } from '@/lib/auth'
import { canManageBusiness, ensureBusinessProfile } from '@/lib/business/profile'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { prisma } from '@/lib/prisma'
import { businessKeyFor, ruleOwnerWhere, setupSession } from '@/lib/pricing/business'
import { GST_ANSWERED } from '@/lib/pricing/gst'

export type GstState = { error?: string }

/**
 * "Are you registered for GST?", asked before the first price. With "No",
 * any price saved as "plus GST" becomes the full price at the same
 * amount, which is what the question says it will do. Quotes already sent,
 * accepted prices and issued invoices are left alone.
 */
export async function answerGstAction(_prev: GstState, formData: FormData): Promise<GstState> {
  const session = setupSession(await getSession())
  if (!session) return { error: 'Sign in with your business account.' }
  const key = businessKeyFor(session)
  if (!(await canManageBusiness(session, key))) return { error: 'Only the business owner can answer this.' }
  const answer = formData.get('gstRegistered')
  if (answer !== 'yes' && answer !== 'no') return { error: 'Choose yes or no.' }
  const registered = answer === 'yes'

  try {
    const profile = await ensureBusinessProfile(key)
    await prisma.$transaction(async (tx) => {
      await tx.businessProfile.update({ where: { id: profile.id }, data: { gstRegistered: registered } })
      if (!registered) {
        await tx.pricingRule.updateMany({ where: { ...ruleOwnerWhere(key), gst: 'EXCLUSIVE' }, data: { gst: 'INCLUSIVE' } })
        await tx.businessAccessory.updateMany({ where: { profileId: profile.id, gst: 'EXCLUSIVE' }, data: { gst: 'INCLUSIVE' } })
      }
      await audit({ actorId: session.userId, action: GST_ANSWERED, entityType: 'BusinessProfile', entityId: profile.id, metadata: { gstRegistered: registered } }, tx)
    })
  } catch (error) {
    if (isDatabaseUnreachable(error)) return { error: 'Can’t save right now. Please try again in a few minutes.' }
    throw error
  }
  revalidatePath('/pricing', 'layout')
  revalidatePath('/business', 'layout')
  return {}
}
