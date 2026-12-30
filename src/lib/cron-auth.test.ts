import { describe, expect, it } from 'vitest'
import { isScheduler } from './cron-auth'

const call = (authorization?: string) => new Request('https://example.test/api/cron/jobs', { headers: authorization ? { authorization } : {} })

describe('isScheduler', () => {
  it('accepts the header Vercel sends', () => expect(isScheduler(call('Bearer s3cret'), 's3cret')).toBe(true))
  it('refuses a wrong, partial or missing secret', () => {
    for (const header of ['Bearer wrong!', 'Bearer s3cre', 's3cret', undefined]) expect(isScheduler(call(header), 's3cret')).toBe(false)
  })
  it('refuses everyone when no secret is set, including an empty one', () => {
    expect(isScheduler(call('Bearer '), '')).toBe(false)
    expect(isScheduler(call('Bearer undefined'), undefined)).toBe(false)
  })
})
