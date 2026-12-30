'use server'

import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import {
  isPaymentsNotConfigured,
  requirePaymentProvider,
  subscriptionCheckoutAvailable,
} from '@/lib/payments'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

// A plain button has nowhere to show an error, so the page says it.
const UNAVAILABLE = '/account/subscription?billing=unavailable'

export async function openBillingPortal(): Promise<void> {
  if (!subscriptionCheckoutAvailable()) {
    redirect(UNAVAILABLE)
  }

  const session = await getSession()
  if (!session) redirect('/sign-in?next=/account/subscription')

  try {
    const subscription = await prisma.subscription.findFirst({
      where: { userId: session.userId, providerCustomerId: { not: null } },
      orderBy: { createdAt: 'desc' },
    })
    if (!subscription?.providerCustomerId) {
      redirect(UNAVAILABLE)
    }

    const provider = requirePaymentProvider('manage a subscription')
    const result = await provider.createBillingPortalSession({
      providerCustomerId: subscription.providerCustomerId,
      returnUrl: `${siteUrl}/account/subscription`,
    })

    redirect(result.url)
  } catch (error) {
    if (isPaymentsNotConfigured(error)) {
      redirect(UNAVAILABLE)
    }
    if (isDatabaseUnreachable(error)) {
      redirect(UNAVAILABLE)
    }
    throw error
  }
}
