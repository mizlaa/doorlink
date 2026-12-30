import 'server-only'

import type { BillingInterval } from '@prisma/client'
import { isDatabaseUnreachable } from './db-errors'
import { formatMoney } from './money'
import { subscriptionCheckoutAvailable } from './payments'
import { prisma } from './prisma'

const INTERVAL_WORDS: Record<BillingInterval, string> = { WEEK: 'a week', MONTH: 'a month', YEAR: 'a year' }

export function planPrice(plan: {
  priceCents: number | null
  currency: string
  interval: BillingInterval
}): string | null {
  return plan.priceCents === null
    ? null
    : `${formatMoney(plan.priceCents, plan.currency)} ${INTERVAL_WORDS[plan.interval]}`
}

/** The price to show and whether it can be bought right now, from the plan itself. */
export async function tradePlanOffer(): Promise<{ price: string | null; canBuy: boolean }> {
  try {
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true, priceCents: { not: null } },
      orderBy: { priceCents: 'asc' },
    })
    const buyable = subscriptionCheckoutAvailable() ? plans.find((plan) => plan.stripePriceId) : undefined
    const shown = buyable ?? plans[0]
    return { price: shown ? planPrice(shown) : null, canBuy: !!buyable }
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return { price: null, canBuy: false }
  }
}
