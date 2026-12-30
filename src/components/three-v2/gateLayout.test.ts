import { describe, expect, it } from 'vitest'
import { gateLayout, slideLayout } from './gateLayout'

/** Tooth spacing of the rack (GateScene). */
const TOOTH = 0.0188

describe('sliding gate', () => {
  it.each([2, 4, 6, 12])('stays on its motor and between its rollers all the way, %s m wide', (w) => {
    const s = slideLayout(w)
    for (const position of [0, 0.25, 0.5, 0.75, 1]) {
      const from = s.shut + position * s.run
      const to = from + s.leafWidth
      expect(s.motorX - (from + s.rackInset)).toBeGreaterThan(TOOTH * 2)
      expect(to - s.rackInset - s.motorX).toBeGreaterThan(TOOTH * 2)
      expect(s.guideX - from).toBeGreaterThanOrEqual(0.1)
      expect(to - s.guideX).toBeGreaterThanOrEqual(0.1)
    }
  })

  it.each([2, 4, 12])('covers the opening shut and clears it open, %s m wide', (w) => {
    const s = slideLayout(w)
    expect(s.shut).toBeLessThan(-w / 2)
    expect(s.shut + s.leafWidth).toBeGreaterThan(w / 2)
    expect(s.shut + s.run).toBeGreaterThanOrEqual(w / 2)
  })

  it.each([2, 4, 12])('parks on its own block, along its own fence, %s m wide', (w) => {
    const s = slideLayout(w)
    const l = gateLayout({ kind: 'sliding', widthM: w })
    expect(l.runBack![1]).toBeGreaterThan(s.track[1])
    expect(l.edge + l.runs[1]).toBeGreaterThan(s.track[1])
    expect(l.half).toBeGreaterThan(s.track[1])
  })
})
