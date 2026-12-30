/**
 * How a payment the customer makes straight to the business is described.
 *
 * Doorlink isn't part of it: the business gets the whole amount, and
 * Doorlink's fee is only recorded. It counts as paid once the business has
 * recorded that much money on the job's invoices.
 */
export function isDirectPayment(payment: { stripeAccountId: string | null; provider: string | null }): boolean {
  return !payment.stripeAccountId && !payment.provider
}

/** Which of a job's payments the recorded money covers, in the order they fall due. */
export function coveredPayments(payments: Array<{ id: string; grossCents: number }>, recordedCents: number): Set<string> {
  const covered = new Set<string>()
  let left = recordedCents
  for (const payment of payments) {
    if (left < payment.grossCents) break
    left -= payment.grossCents
    covered.add(payment.id)
  }
  return covered
}

export function directPaymentLabel(state: { paid: boolean; closed: boolean; viewer: 'customer' | 'business' }): string {
  if (state.paid) return 'Paid to the business directly'
  if (state.closed) return 'Not needed. The job didn’t go ahead.'
  return state.viewer === 'customer' ? 'Pay the business directly' : 'To be paid directly'
}
