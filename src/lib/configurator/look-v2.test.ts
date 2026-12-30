import { describe, expect, it } from 'vitest'
import { lookFromSpec, sectionsForHeight } from './look-v2'
import { DEFAULT_SPEC } from './options'

describe('door sections', () => {
  it('suggests sections of a sensible height for any door', () => {
    for (let height = 1800; height <= 3000; height += 50) {
      const each = height / sectionsForHeight(height)
      expect(each).toBeGreaterThanOrEqual(450)
      expect(each).toBeLessThanOrEqual(610)
    }
    expect(sectionsForHeight(2100)).toBe(4)
  })

  it('keeps the count a design was saved with, and fills in one that has none', () => {
    const tall = { ...DEFAULT_SPEC, heightMm: 3000 }
    expect(lookFromSpec({ ...tall, panelCount: '3' }).panelCount).toBe(3)
    expect(lookFromSpec({ ...tall, panelCount: '' }).panelCount).toBe(5)
  })
})
