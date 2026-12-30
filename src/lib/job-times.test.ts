// The server's own zone is UTC in production. Set before any date is made,
// so these fail if a job time is ever read in the server's zone again.
process.env.TZ = 'UTC'

import { describe, expect, it } from 'vitest'
import { formatInZone, parseCalendarDate, parseZonedDateTime } from './timezone'

const iso = (value: string, zone: string) => {
  const result = parseZonedDateTime(value, zone)
  return result.ok ? result.utc.toISOString() : result.reason
}

describe('parseZonedDateTime on a server running in UTC', () => {
  it('reads the time in the business’s zone, in and out of daylight saving', () => {
    expect(new Date().getTimezoneOffset()).toBe(0)
    expect(iso('2027-01-11T09:00', 'Australia/Sydney')).toBe('2027-01-10T22:00:00.000Z')
    expect(iso('2027-07-12T09:00', 'Australia/Sydney')).toBe('2027-07-11T23:00:00.000Z')
    expect(iso('2027-01-11T09:00', 'Australia/Brisbane')).toBe('2027-01-10T23:00:00.000Z')
    expect(iso('2027-01-11T09:00', 'Australia/Perth')).toBe('2027-01-11T01:00:00.000Z')
  })

  it('shows the customer the time the business typed', () => {
    const result = parseZonedDateTime('2027-01-11T09:00', 'Australia/Perth')
    expect(result.ok && formatInZone(result.utc, 'Australia/Perth', { dateStyle: 'full', timeStyle: 'short' })).toMatch(/Monday.*11 January 2027.*9:00/)
  })

  it('accepts the seconds some browsers add', () => {
    expect(iso('2027-01-11T09:00:00', 'Australia/Sydney')).toBe('2027-01-10T22:00:00.000Z')
  })

  it('refuses anything that isn’t a real date and time', () => {
    for (const value of ['', 'tomorrow', '2027-02-30T09:00', '2027-01-11', '2027-01-11T25:00', '2027-13-01T09:00']) {
      expect(iso(value, 'Australia/Sydney')).toBe('invalid')
    }
    // 2:30 am doesn't happen on the night the clocks go forward.
    expect(iso('2027-10-03T02:30', 'Australia/Sydney')).toBe('gap')
  })
})

describe('parseCalendarDate', () => {
  it('keeps the day as typed and refuses days that don’t exist', () => {
    expect(parseCalendarDate('2027-01-11')?.toISOString()).toBe('2027-01-11T00:00:00.000Z')
    for (const value of ['', '2027-02-30', 'soon', '0001-01-01', '9999-01-01']) expect(parseCalendarDate(value)).toBeNull()
  })
})
