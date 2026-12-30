import { describe, expect, it } from 'vitest'
import { tiltLinkage, tiltPose, trolleyLead } from './linkage'

describe('tilt door linkage', () => {
  it.each([1.75, 2.05, 2.95])('keeps the arm rigid and the door always moving back (%s m panel)', (panel) => {
    const l = tiltLinkage(panel)
    let before = { in: -1, angle: -1 }
    for (let i = 0; i <= 50; i++) {
      const pose = tiltPose(l, i / 50)
      // From the jamb pivot to the pin on the door.
      const inwards = pose.in - l.pin * Math.sin(pose.angle)
      const down = l.pin * Math.cos(pose.angle) - l.pivot
      expect(Math.hypot(inwards, down)).toBeCloseTo(l.arm, 6)
      expect(pose.in).toBeGreaterThanOrEqual(before.in)
      expect(pose.angle).toBeGreaterThan(before.angle)
      before = pose
    }
  })

  it('starts upright in the opening and ends level, two thirds inside', () => {
    const l = tiltLinkage(2.1)
    expect(tiltPose(l, 0)).toEqual({ in: expect.closeTo(0, 6), angle: 0 })
    expect(tiltPose(l, 1).in).toBeCloseTo(1.4, 6)
    expect(tiltPose(l, 1).angle).toBeCloseTo(Math.PI / 2, 6)
  })
})

it('leads the door by the opener arm’s length once it lies level', () => {
  expect(trolleyLead(0.5, 0)).toBe(0.5)
  expect(trolleyLead(0.5, 0.3)).toBeCloseTo(0.4)
})
