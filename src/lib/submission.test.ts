import { describe, expect, it } from 'vitest'
import { formParts, submissionId } from './submission'

const key = 'a'.repeat(32)
const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [name, value] of Object.entries(values)) data.set(name, value)
  return data
}

describe('submissionId', () => {
  it('is the same for the same form and different once anything changes', () => {
    const first = submissionId(key, 'biz', ...formParts(form({ name: 'Ann', phone: '1' })))
    expect(first).toMatch(/^c[0-9a-f]{24}$/)
    expect(submissionId(key, 'biz', ...formParts(form({ phone: '1', name: 'Ann ' })))).toBe(first)
    expect(submissionId(key, 'biz', ...formParts(form({ name: 'Bob', phone: '1' })))).not.toBe(first)
    expect(submissionId(key, 'other', ...formParts(form({ name: 'Ann', phone: '1' })))).not.toBe(first)
    expect(submissionId('b'.repeat(32), 'biz', ...formParts(form({ name: 'Ann', phone: '1' })))).not.toBe(first)
  })
  it('gives nothing without a proper key', () => {
    expect(submissionId(null, 'biz')).toBeNull()
    expect(submissionId('short', 'biz')).toBeNull()
  })
})
