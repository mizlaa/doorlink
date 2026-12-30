import { describe, expect, it } from 'vitest'
import { armFor, armPose, FULL_SWING, onLeaf, ramFor, type Point } from './gateLinkage'

const steps = Array.from({ length: 21 }, (_, i) => (i / 20) * FULL_SWING)
const widths = [0.8, 0.9, 1.2, 1.8, 2.5, 4]
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

/** Whether a straight part passes through the pillar beside the hinge. */
function throughPillar(a: Point, b: Point, front: number, back: number) {
  return Array.from({ length: 41 }, (_, i) => i / 40).some((k) => {
    const x = a.x + (b.x - a.x) * k
    const z = a.z + (b.z - a.z) * k
    return x < -0.011 && x > -0.41 && z > front && z < back
  })
}

describe('swing gate motors', () => {
  for (const out of [false, true]) {
    const way = out ? 'outward' : 'inward'
    // The hinge sits near the pillar's back face opening in, near its front face opening out.
    const back = out ? 0.365 : 0.035
    const front = back - 0.4

    it(`keeps the ram attached with its rod inside its body, opening ${way}`, () => {
      for (const width of widths) {
        const ram = ramFor(width, out)
        expect(ram.body).toBeGreaterThan(0.2)
        for (const angle of steps) {
          const reach = gap(ram.bracket, onLeaf(ram.along, ram.off, angle, out))
          expect(reach).toBeGreaterThan(ram.body)
          // Some rod is always still in the body.
          expect(reach).toBeLessThan(ram.body + ram.rod)
          expect(ram.rod).toBeLessThan(ram.body + 0.06)
        }
      }
    })

    it(`pulls or pushes one way only, opening ${way}`, () => {
      for (const width of widths) {
        const ram = ramFor(width, out)
        const reach = steps.map((angle) => gap(ram.bracket, onLeaf(ram.along, ram.off, angle, out)))
        for (let i = 1; i < reach.length; i++) expect(Math.sign(reach[i] - reach[i - 1])).toBe(out ? 1 : -1)
      }
    })

    it(`folds the arm without stretching it or passing through the pillar, opening ${way}`, () => {
      for (const width of widths) {
        const arm = armFor(width, out, { x: -0.2, z: back + 0.145 })
        for (const angle of steps) {
          const { attach, elbow } = armPose(arm, angle, out)
          expect(gap(arm.pivot, elbow)).toBeCloseTo(arm.first, 6)
          expect(gap(elbow, attach)).toBeCloseTo(arm.second, 6)
          expect(throughPillar(arm.pivot, elbow, front, back)).toBe(false)
          expect(throughPillar(elbow, attach, front, back)).toBe(false)
        }
      }
    })
  }
})
