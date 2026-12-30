import { describe, expect, it } from 'vitest'
import { callerAddress } from './proxy-address'

describe('callerAddress', () => {
  it('uses the only entry on Vercel, whatever the setting was on the old host', () => {
    expect(callerAddress('203.0.113.9', undefined)).toBe('203.0.113.9')
    expect(callerAddress('203.0.113.9', '')).toBe('203.0.113.9')
    expect(callerAddress('203.0.113.9', '2')).toBe('203.0.113.9')
  })
  it('ignores what a caller made up once the number of proxies is known', () => {
    expect(callerAddress('6.6.6.6, 203.0.113.9', '1')).toBe('203.0.113.9')
    expect(callerAddress('6.6.6.6, 203.0.113.9, 10.0.0.1', '2')).toBe('203.0.113.9')
  })
  it('has no answer without the header', () => expect(callerAddress(null, '1')).toBeUndefined())
})
