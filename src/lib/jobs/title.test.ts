import { describe, expect, it } from 'vitest'
import { jobTitle } from './title'

const quote = { product: 'GARAGE_DOOR' as const, widthMm: 4800, heightMm: 2100 }

describe('jobTitle', () => {
  it('prefers the name the job was given', () => {
    expect(jobTitle({ title: 'Roller shutter repair', lead: { title: 'Shutter' }, automatedQuote: quote, description: 'x' })).toBe('Roller shutter repair')
  })
  it('falls back through the request title, the product and the description', () => {
    expect(jobTitle({ title: ' ', lead: { title: 'Shutter' }, automatedQuote: quote })).toBe('Shutter')
    expect(jobTitle({ automatedQuote: quote, description: 'x' })).toMatch(/4800 × 2100 mm$/)
    expect(jobTitle({ description: '\n  Spring snapped\nUrgent' })).toBe('Spring snapped')
  })
  it('shortens a long first line and never comes back empty', () => {
    expect(jobTitle({ description: 'a'.repeat(200) })).toHaveLength(80)
    expect(jobTitle({ description: '', reference: 'JOB-1' })).toBe('JOB-1')
    expect(jobTitle({})).toBe('Job')
  })
})
