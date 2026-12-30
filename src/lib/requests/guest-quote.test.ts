import { expect, it } from 'vitest'
import { guestQuoteEmail } from './guest-quote'

it('tells a guest where to see the quote, and repeats nothing typed into the form', () => {
  const lead = { email: 'guest@example.test', reference: 'DL-LEAD-7F3K2QX', title: 'Buy now http://bad.test', name: 'X' }
  const email = guestQuoteEmail(lead, 'https://doorlink.test')
  expect(email.to).toBe('guest@example.test')
  expect(email.text).toContain('https://doorlink.test/request-technician/thanks?ref=DL-LEAD-7F3K2QX')
  expect(email.text + email.subject).not.toContain('bad.test')
})
