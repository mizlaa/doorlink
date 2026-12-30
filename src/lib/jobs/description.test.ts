import { describe, expect, it } from 'vitest'
import { workDescription } from './description'
import { needsPrice, readMeasuredPrice } from './measured-price'

describe('workDescription', () => {
  const old = 'Garage door\nTotal $3,050.00 inc GST\nTiming: flexible'
  it('names the old total for what it was on a booked job', () => {
    expect(workDescription(old, { estimate: true })).toBe('Garage door\nOriginal estimate: $3,050.00 inc GST\nTiming: flexible')
    expect(workDescription(old, { estimate: false })).toContain('Original quote: $3,050.00')
  })
  it('leaves what a customer typed alone', () => {
    expect(workDescription(old, null)).toBe(old)
    expect(workDescription('Total replacement of $50 spring', { estimate: true })).toBe('Total replacement of $50 spring')
  })
})

describe('a price after a measure', () => {
  const lines = (...rows: Array<[string, string]>) => {
    const data = new FormData()
    for (const [description, price] of rows)
      for (const [key, value] of Object.entries({ kind: 'OTHER', description, quantity: '1', price, gst: 'taxable', stock: '' })) data.append(`line.${key}`, value)
    return data
  }
  it('is needed only while the job is going ahead without one', () => {
    expect(needsPrice({ status: 'ACCEPTED', agreedPriceCents: null })).toBe(true)
    expect(needsPrice({ status: 'ACCEPTED', agreedPriceCents: 100 })).toBe(false)
    expect(needsPrice({ status: 'COMPLETED', agreedPriceCents: null })).toBe(false)
  })
  it('is always the full price, with GST inside it only when registered', () => {
    expect(readMeasuredPrice(lines(['Door', '1100']), true)).toMatchObject({ ok: true, totalCents: 110_000, exGstCents: 100_000 })
    expect(readMeasuredPrice(lines(['Door', '1100']), false)).toMatchObject({ ok: true, totalCents: 110_000, exGstCents: 110_000 })
  })
  it('refuses nothing at all and nothing sensible', () => {
    expect(readMeasuredPrice(lines(), true).ok).toBe(false)
    expect(readMeasuredPrice(lines(['Door', '0']), true).ok).toBe(false)
    expect(readMeasuredPrice(lines(['Door', '1000001']), true).ok).toBe(false)
  })
})
