import { describe, expect, it } from 'vitest'
import { isDemoEmail, mayHoldSession } from './session-rules'

const confirmed = '2026-12-01T00:00:00Z'

describe('mayHoldSession', () => {
  it('lets a confirmed address in', () => {
    expect(mayHoldSession({ email: 'sam@example.com', email_confirmed_at: confirmed }, true)).toBe(true)
  })

  it('refuses an address nobody has confirmed, everywhere', () => {
    for (const production of [true, false]) {
      expect(mayHoldSession({ email: 'sam@example.com', email_confirmed_at: null }, production)).toBe(false)
      expect(mayHoldSession({ email: 'sam@example.com' }, production)).toBe(false)
      expect(mayHoldSession({ email: 'sam@example.com', email_confirmed_at: '' }, production)).toBe(false)
    }
  })

  it('refuses demo people in production, however the address is written', () => {
    expect(mayHoldSession({ email: 'admin@demo.doorlink', email_confirmed_at: confirmed }, true)).toBe(false)
    expect(mayHoldSession({ email: ' Admin@Demo.Doorlink ', email_confirmed_at: confirmed }, true)).toBe(false)
    expect(mayHoldSession({ email: 'admin@demo.doorlink', email_confirmed_at: confirmed }, false)).toBe(true)
  })

  it('does not mistake a real address for a demo one', () => {
    expect(isDemoEmail('demo.doorlink@example.com')).toBe(false)
    expect(isDemoEmail('sam@notdemo.doorlink.com.au')).toBe(false)
  })
})
