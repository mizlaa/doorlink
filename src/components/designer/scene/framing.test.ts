import { describe, expect, it } from 'vitest'
import { azimuthLimits, framingFor, garageFraming, gateFraming, maxRadius } from './framing'

const gate = { kind: 'sliding', widthM: 4, heightM: 1.8, leaves: 1 } as const
const PHONE = 390 / 844

/** Camera distance for `width` metres to fill the viewer at the 3D lens. */
const distanceFor = (width: number, aspect: number) => width / (2 * Math.tan((26 * Math.PI) / 180) * aspect)

describe('designer framing', () => {
  it('shows the whole run-back in a wide viewer and fills an upright one with the opening', () => {
    const wide = framingFor(gateFraming(gate), 1.5)
    const phone = framingFor(gateFraming(gate), PHONE)
    expect(wide.fit3d[0]).toBeGreaterThan(4 * 1.5 + 0.9)
    expect(phone.fit3d[0]).toBeLessThan(6)
    expect(phone.fit3d[0]).toBeGreaterThan(4.6)
    expect(phone.azimuth).toBeLessThan(10)
  })

  it('leans towards whichever side the gate slides', () => {
    expect(framingFor(gateFraming(gate), PHONE).centre[0]).toBeGreaterThan(0)
    expect(framingFor(gateFraming({ ...gate, slidesLeft: true }), PHONE).centre[0]).toBeLessThan(0)
  })

  it('gives the garage door most of the width on a phone', () => {
    const phone = framingFor(garageFraming(4.8, 2.1), PHONE)
    expect(4.8 / phone.fit3d[0]).toBeCloseTo(0.8)
  })

  it.each([
    ['sliding', 4],
    ['swing', 3.6],
    ['pedestrian', 1],
    ['fence', 2.4],
    ['fence', 8],
    ['fence', 30],
  ] as const)('keeps the camera inside the block for a %s of %s m', (kind, widthM) => {
    for (const aspect of [1.6, PHONE]) {
      const framing = framingFor(gateFraming({ ...gate, kind, widthM }), aspect)
      const { half, depth } = framing.block!
      for (const radius of [3, 8, maxRadius(framing)]) {
        for (const degrees of azimuthLimits(framing, radius)) {
          const x = framing.centre[0] + radius * Math.sin((degrees * Math.PI) / 180)
          expect(Math.abs(x)).toBeLessThan(half)
        }
      }
      expect(framing.centre[2] + maxRadius(framing)).toBeLessThan(depth)
    }
  })

  it('has room to stand back far enough to see an 8 m fence on a phone', () => {
    const framing = framingFor(gateFraming({ ...gate, kind: 'fence', widthM: 8 }), PHONE)
    expect(maxRadius(framing)).toBeGreaterThanOrEqual(distanceFor(8, PHONE) - 0.5)
  })
})
