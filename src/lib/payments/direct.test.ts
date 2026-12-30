import { expect, it } from 'vitest'
import { coveredPayments, directPaymentLabel, isDirectPayment } from './direct'

it('counts a payment as paid only once the recorded money covers it, in order', () => {
  const due = [{ id: 'deposit', grossCents: 1_000 }, { id: 'balance', grossCents: 4_000 }]
  expect([...coveredPayments(due, 0)]).toEqual([])
  expect([...coveredPayments(due, 1_000)]).toEqual(['deposit'])
  expect([...coveredPayments(due, 4_999)]).toEqual(['deposit'])
  expect([...coveredPayments(due, 5_000)]).toEqual(['deposit', 'balance'])
})

it('never says paid before it is, or asks for money on a job that is off', () => {
  expect(directPaymentLabel({ paid: false, closed: false, viewer: 'customer' })).toBe('Pay the business directly')
  expect(directPaymentLabel({ paid: false, closed: false, viewer: 'business' })).toBe('To be paid directly')
  expect(directPaymentLabel({ paid: true, closed: false, viewer: 'customer' })).toMatch(/^Paid/)
  expect(directPaymentLabel({ paid: false, closed: true, viewer: 'customer' })).toMatch(/Not needed/)
})

it('is direct only when no online payment is attached', () => {
  expect(isDirectPayment({ stripeAccountId: null, provider: null })).toBe(true)
  expect(isDirectPayment({ stripeAccountId: 'acct_1', provider: null })).toBe(false)
})
