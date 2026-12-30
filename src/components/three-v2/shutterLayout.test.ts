import { describe, expect, it } from 'vitest'
import { shutterLayout, slatOutline, slatsShowing } from './shutterLayout'

const window39 = shutterLayout({ kind: 'shutter', widthM: 1.8, heightM: 1.5, slatM: 0.039 })

describe('what a raised shutter uncovers', () => {
  it.each([0.4, 1.5, 1.85, 1.9, 2.1, 2.8, 3])('keeps the head of a %s m opening under the ceiling, and the ceiling under the roof', (heightM) => {
    const l = shutterLayout({ kind: 'shutter', widthM: 1.8, heightM, slatM: 0.039 })
    expect(l.roomH).toBeGreaterThanOrEqual(l.sill + heightM + 0.19)
    expect(l.wallH).toBeGreaterThan(l.roomH + 0.1)
    // Never a window head up where a second storey would be.
    expect(l.sill + heightM).toBeLessThanOrEqual(3)
  })
})

describe('shutter curtain', () => {
  it('fills the opening when closed and leaves only the bottom bar when open', () => {
    const closed = slatsShowing(window39, 0.039, 0)
    expect(window39.bar + closed * 0.039).toBeGreaterThanOrEqual(1.5)
    // Whatever sticks up past the opening is hidden inside the box.
    expect(window39.bar + closed * 0.039 - 1.5).toBeLessThan(window39.boxH)
    expect(slatsShowing(window39, 0.039, 1.5 - window39.bar)).toBe(0)
  })

  it('winds slats in one at a time', () => {
    let last = slatsShowing(window39, 0.039, 0)
    for (let rise = 0; rise < 1.445; rise += 0.01) {
      const now = slatsShowing(window39, 0.039, rise)
      expect(last - now).toBeGreaterThanOrEqual(0)
      expect(last - now).toBeLessThanOrEqual(1)
      last = now
    }
  })

  it.each([
    [0.039, 0.009],
    [0.055, 0.013],
    [0.077, 0.018],
  ])('has no daylight between %s m slats', (pitch, depth) => {
    const points = slatOutline(pitch, depth).flat()
    const low = Math.min(...points.map((p) => p.y))
    const high = Math.max(...points.map((p) => p.y))
    expect(high - low).toBeGreaterThan(pitch)
    // The lip passes in front of the hook it hangs over, not through it.
    const [lip, , , hook] = slatOutline(pitch, depth)
    expect(Math.max(...lip.map((p) => p.z))).toBeGreaterThan(Math.max(...hook.map((p) => p.z)))
  })
})
