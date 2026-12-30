import 'server-only'

import type Stripe from 'stripe'
import { CompliancePurchaseStatus, type CompliancePackPurchase } from '@prisma/client'
import { recordAcceptance, type AcceptedDocument } from '../legal/acceptance'
import type { PaymentProvider } from '../payments/types'
import { prisma } from '../prisma'
import { complianceAccess } from './entitlement'
import { COMPLIANCE_CURRENCY, purchaseReference } from './pricing'

/**
 * Buying the Compliance & Safety Pack.
 *
 * A purchase starts PENDING and becomes PAID only from a checkout Stripe
 * itself says was paid (its signed webhook, or the checkout read back from
 * Stripe), for the right amount. Nothing the browser sends can do it: a row
 * saying someone paid when no money moved would unlock the pack for free
 * and look exactly like a real sale.
 *
 * While a purchase is pending, `providerIntentId` holds its checkout
 * session (cs_...). Once paid it holds the payment (pi_...), which is what
 * a later refund refers to.
 */

export type StartPurchaseResult = { kind: 'checkout'; url: string } | { kind: 'owned' } | { kind: 'error'; message: string }

type Checkout = Pick<PaymentProvider, 'createCompliancePackCheckout' | 'readCheckout' | 'expireCheckout'>

/** Stripe won't take a card payment under 50 cents. */
const MIN_CHARGE_CENTS = 50

const CHECKOUT_MESSAGE = 'We couldn’t open the payment page. Nothing was charged. Try again in a minute.'

export async function startCompliancePurchase(
  buyer: { userId: string; email: string },
  priceCents: number,
  provider: Checkout,
  siteUrl: string,
  accepted: AcceptedDocument[]
): Promise<StartPurchaseResult> {
  const access = await complianceAccess(buyer.userId)
  if (access.granted) return { kind: 'owned' }
  if (!access.known) return { kind: 'error', message: 'We can’t check your purchases right now. Nothing was charged. Try again shortly.' }
  if (priceCents < MIN_CHARGE_CENTS) return { kind: 'error', message: 'The pack can’t be bought online right now. Contact Doorlink support.' }

  let purchase = await pendingPurchase(buyer.userId, priceCents)
  const previous = purchase.providerIntentId
  try {
    if (previous) {
      const checkout = await provider.readCheckout(previous)
      if (checkout.status === 'complete') {
        // Paid already, and the webhook hasn't arrived yet. Record it from
        // Stripe's own answer rather than asking them to pay twice.
        await completeCompliancePurchase(checkout.payload as Stripe.Checkout.Session)
        if ((await complianceAccess(buyer.userId)).granted) return { kind: 'owned' }
        return { kind: 'error', message: 'Your payment is still going through. Check back in a few minutes.' }
      }
      if (checkout.status === 'open' && purchase.priceCents === priceCents && checkout.url) {
        await recordAcceptance(prisma, buyer.userId, accepted, purchase.id)
        return { kind: 'checkout', url: checkout.url }
      }
      if (checkout.status === 'open') await provider.expireCheckout(previous)
    }

    // The price changed since they last tried: this attempt is at today's price.
    if (purchase.priceCents !== priceCents) {
      await prisma.compliancePackPurchase.updateMany({
        where: { id: purchase.id, status: CompliancePurchaseStatus.PENDING },
        data: { status: CompliancePurchaseStatus.CANCELLED },
      })
      purchase = await pendingPurchase(buyer.userId, priceCents)
      if (purchase.priceCents !== priceCents) return { kind: 'error', message: CHECKOUT_MESSAGE }
    }

    await recordAcceptance(prisma, buyer.userId, accepted, purchase.id)
    const checkout = await provider.createCompliancePackCheckout({
      purchaseId: purchase.id,
      reference: purchase.reference,
      userId: buyer.userId,
      customerEmail: buyer.email,
      amountCents: purchase.priceCents,
      currency: purchase.currency,
      idempotencyKey: `compliance-pack:${purchase.id}:${purchase.providerIntentId ?? 'first'}`,
      successUrl: `${siteUrl}/compliance?checkout=success`,
      cancelUrl: `${siteUrl}/compliance?checkout=cancel`,
    })
    await prisma.compliancePackPurchase.updateMany({
      where: { id: purchase.id, status: CompliancePurchaseStatus.PENDING },
      data: { providerIntentId: checkout.providerSessionId },
    })
    return { kind: 'checkout', url: checkout.url }
  } catch (error) {
    console.error('Compliance pack checkout failed', purchase.reference, error)
    return { kind: 'error', message: CHECKOUT_MESSAGE }
  }
}

/** The buyer's one open purchase, made if there isn't one. The lock stops a double click making two. */
async function pendingPurchase(userId: string, priceCents: number): Promise<CompliancePackPurchase> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`compliance-pack:${userId}`}))`
    const existing = await tx.compliancePackPurchase.findFirst({
      where: { userId, status: CompliancePurchaseStatus.PENDING },
      orderBy: { createdAt: 'desc' },
    })
    if (existing) return existing
    return tx.compliancePackPurchase.create({
      data: { userId, reference: purchaseReference(), priceCents, currency: COMPLIANCE_CURRENCY, status: CompliancePurchaseStatus.PENDING },
    })
  })
}

export function isComplianceCheckout(session: { metadata?: Record<string, string> | null }): boolean {
  return session.metadata?.kind === 'compliance_pack'
}

/**
 * Marks a purchase paid from a Stripe checkout session. Safe to run any
 * number of times: only the first one changes anything.
 */
export async function completeCompliancePurchase(session: Stripe.Checkout.Session): Promise<void> {
  if (!isComplianceCheckout(session) || session.payment_status !== 'paid') return

  const purchase = await prisma.compliancePackPurchase.findUnique({ where: { id: session.metadata?.purchaseId ?? '' } })
  if (!purchase || purchase.userId !== session.metadata?.userId) {
    console.warn('compliance checkout for an unknown purchase', session.id)
    return
  }
  if (session.amount_total !== purchase.priceCents || session.currency?.toUpperCase() !== purchase.currency.toUpperCase()) {
    console.error('compliance checkout amount mismatch', session.id, purchase.reference)
    return
  }

  const intent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id
  await prisma.compliancePackPurchase.updateMany({
    // CANCELLED counts too: someone may pay an old checkout in the moment it
    // is being replaced, and they still get what they paid for.
    where: { id: purchase.id, status: { in: [CompliancePurchaseStatus.PENDING, CompliancePurchaseStatus.CANCELLED] } },
    data: { status: CompliancePurchaseStatus.PAID, purchasedAt: new Date(), providerIntentId: intent ?? session.id },
  })
}

/** A full refund closes the pack again. A part refund doesn't. */
export async function applyComplianceRefund(paymentIntentId: string, refundedCents: number): Promise<void> {
  await prisma.compliancePackPurchase.updateMany({
    where: { providerIntentId: paymentIntentId, status: CompliancePurchaseStatus.PAID, priceCents: { lte: refundedCents } },
    data: { status: CompliancePurchaseStatus.REFUNDED, refundedAt: new Date() },
  })
}
