'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { readBusinessDetails } from '@/lib/business-details'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { prisma } from '@/lib/prisma'
import { recheckAfterChange } from '@/lib/technician'
import { tradeSubscriptionAccess } from '@/lib/trade-subscription'
import { businessKeyFor, setupSession } from '@/lib/pricing/business'

export type BusinessDetailsState = { error?: string }

/**
 * Saves the signed-in business's own details. The business is derived
 * from the session, never from the form, and an organisation's details
 * can only be changed by its owner.
 */
export async function saveBusinessDetailsAction(
  _prev: BusinessDetailsState,
  formData: FormData
): Promise<BusinessDetailsState> {
  const session = setupSession(await getSession())
  if (!session) return { error: 'Only installer and supplier accounts have business details.' }

  const result = readBusinessDetails(formData)
  if (!result.ok) return { error: result.error }
  const d = result.data
  const key = businessKeyFor(session)

  try {
    if (key.kind === 'organization') {
      const owner = await prisma.organizationMember.findFirst({
        where: { organizationId: key.id, userId: session.userId, role: 'OWNER' },
      })
      if (!owner) return { error: 'Only the owner of the business can change its details.' }
      await prisma.organization.update({
        where: { id: key.id },
        data: {
          name: d.businessName,
          phone: d.phone,
          email: d.email,
          abn: d.abn,
          suburb: d.suburb,
          state: d.state,
          postcode: d.postcode,
        },
      })
    } else {
      const data = {
        businessName: d.businessName,
        businessPhone: d.phone,
        businessEmail: d.email,
        abn: d.abn,
        baseSuburb: d.suburb,
        baseState: d.state,
        basePostcode: d.postcode,
      }
      const profile = await prisma.technicianProfile.findUnique({ where: { userId: key.id } })
      await prisma.technicianProfile.upsert({
        where: { userId: key.id },
        // Changing the checked name or ABN here counts the same as on the profile page.
        update: { ...data, ...(profile ? recheckAfterChange(profile, data) : {}) },
        create: { userId: key.id, ...data },
      })
    }
  } catch (error) {
    if (isDatabaseUnreachable(error)) return { error: 'Can’t save right now. Please try again in a few minutes.' }
    throw error
  }

  revalidatePath('/pricing')
  // The price list needs a plan; before that, the list of what's left to set up is the place to go.
  redirect((await tradeSubscriptionAccess(session)).allowed ? '/pricing?details=saved' : '/welcome')
}
