'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { roleRequiresTradeSubscription } from '@/lib/trade-subscription'
import { prisma } from '@/lib/prisma'
import { activeSubscription } from '@/lib/entitlements'
import { readAcceptance, recordAcceptance } from '@/lib/legal/acceptance'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import {
  isPaymentsNotConfigured,
  requirePaymentProvider,
  subscriptionCheckoutAvailable,
} from '@/lib/payments'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

const planIdSchema = z.string().trim().min(1)

export async function startSubscriptionCheckout(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  if (!subscriptionCheckoutAvailable()) {
    return { error: 'You can’t subscribe online yet. Contact Doorlink support to set up your plan.' }
  }

  const session = await getSession()
  if (!session) redirect('/sign-in?next=/plans')

  if (!roleRequiresTradeSubscription(session.role)) {
    return { error: 'Plans are for technician, supplier and manufacturer accounts.' }
  }

  const parsed = planIdSchema.safeParse(formData.get('planId'))
  if (!parsed.success) return { error: 'Choose a plan.' }
  const acceptance = readAcceptance(formData, 'subscription')
  if (!acceptance.ok) return { error: acceptance.error }

  try {
    const existing = await activeSubscription(session.userId)
    if (existing) redirect('/account/subscription')

    const plan = await prisma.subscriptionPlan.findUnique({ where: { id: parsed.data } })
    if (
      !plan ||
      !plan.isActive ||
      plan.priceCents === null ||
      !plan.stripePriceId
    ) {
      return { error: 'You can’t subscribe to this plan yet.' }
    }

    await recordAcceptance(prisma, session.userId, acceptance.accepted, plan.id)
    const provider = requirePaymentProvider('start a subscription')
    const result = await provider.createSubscriptionCheckout({
      providerPriceId: plan.stripePriceId,
      customerEmail: session.email,
      userId: session.userId,
      planId: plan.id,
      trialDays: plan.trialDays,
      successUrl: `${siteUrl}/account/subscription?checkout=success`,
      cancelUrl: `${siteUrl}/account/subscription?checkout=cancel`,
    })

    redirect(result.url)
  } catch (error) {
    if (isPaymentsNotConfigured(error)) {
      return { error: 'You can’t subscribe online yet. Contact Doorlink support to set up your plan.' }
    }
    if (isDatabaseUnreachable(error)) {
      return { error: 'We can’t start your plan right now. Try again in a moment.' }
    }
    throw error
  }
}
