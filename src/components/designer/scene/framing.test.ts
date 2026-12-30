import { describe, expect, it } from 'vitest'
import { acrossView, azimuthLimits, FOV_3D, framingFor, garageFraming, gateFraming, maxRadius } from './framing'

const gate = { kind: 'sliding', widthM: 4, heightM: 1.8, leaves: 1, slatM: 0.039 } as const
const PHONE = 390 / 844

/** Camera distance for `width` metres to fill the viewer at the 3D lens. */
const distanceFor = (width: number, aspect: number) => width / (2 * Math.tan((26 * Math.PI) / 180) * aspect)

describe('designer framing', () => {
  it('shows the whole run-back in a wide viewer and fills an upright one with the opening', () => {
    const wide = framingFor(gateFraming(gate), 1.5)
    const phone = framingFor(gateFraming(gate), PHONE)
    expect(wide.ends).toBeDefined()
    expect(phone.ends).toBeUndefined()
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

  it.each([3, 8, 20, 30])('shows both end posts of a %s m fence whatever the viewer’s shape', (widthM) => {
    for (const aspect of [PHONE, 1, 1.4, 1.95, 2.4]) {
      const f = framingFor(gateFraming({ ...gate, kind: 'fence', widthM }), aspect)
      const [low, high] = azimuthLimits(f, f.radius!)
      expect(f.azimuth).toBeGreaterThanOrEqual(low)
      expect(f.azimuth).toBeLessThanOrEqual(high)
      expect(f.radius!).toBeLessThanOrEqual(maxRadius(f) + 1e-6)
      for (const y of [0, 1.86]) {
        for (const x of [-widthM / 2 - 0.04, widthM / 2 + 0.04]) expect(Math.abs(acrossView(f, x, y, f.radius!, f.azimuth, aspect))).toBeLessThan(0.97)
      }
    }
  })

  it.each([
    ['sliding', 4],
    ['sliding', 12],
    ['swing', 3.6],
    ['swing', 8],
    ['pedestrian', 1],
  ] as const)('shows the whole of a %s gate of %s m in a wide viewer', (kind, widthM) => {
    for (const slidesLeft of [false, true]) {
      for (const aspect of [1.1, 1.4, 1.95]) {
        const f = framingFor(gateFraming({ ...gate, kind, widthM, slidesLeft }), aspect)
        const radius = f.radius ?? Math.min(Math.max(f.fit3d[1], f.fit3d[0] / aspect) / (2 * Math.tan((FOV_3D * Math.PI) / 360)), maxRadius(f))
        for (const x of [f.panX[0] + 1.5, f.panX[1] - 1.5]) expect(Math.abs(acrossView(f, x, 0, radius, f.azimuth, aspect))).toBeLessThan(1)
      }
    }
  })

  it('leaves room for the height line beside the product in 2D', () => {
    for (const kind of ['sliding', 'swing', 'pedestrian', 'fence', 'shutter', 'shop'] as const) {
      for (const [widthPx, aspect] of [
        [390, PHONE],
        [390, 1.1],
        [760, 1.95],
      ]) {
        const f = framingFor(gateFraming({ ...gate, kind, widthM: 6 }), aspect, widthPx)
        const { from, to } = f.sheet!
        const label = f.sheet!.label(widthPx)
        const [left, right] = [f.centreX2d - f.fit2d[0] / 2, f.centreX2d + f.fit2d[0] / 2]
        const room = (72 / widthPx) * f.fit2d[0] - 1e-6
        expect(from - left).toBeGreaterThanOrEqual(label < 0 ? room : -1e-6)
        expect(right - to).toBeGreaterThanOrEqual(label > 0 ? room : -1e-6)
      }
    }
  })

  it('keeps the width line above the viewer’s buttons in 2D, and the product in the picture', () => {
    for (const kind of ['sliding', 'swing', 'pedestrian', 'fence', 'shutter', 'shop'] as const) {
      for (const [widthPx, aspect] of [
        [390, 390 / 216],
        [390, PHONE],
        [760, 760 / 390],
      ]) {
        const f = framingFor(gateFraming({ ...gate, kind }), aspect, widthPx)
        const height = Math.max(f.fit2d[1], f.fit2d[0] / aspect)
        const across = (y: number) => 0.5 + (y - (height / 2) * f.ground2d) / height
        expect((across(f.sheet!.base) * widthPx) / aspect).toBeGreaterThan(103)
        expect(across(f.sheet!.top)).toBeLessThan(0.97)
      }
    }
  })

  it('has room to stand back far enough to see an 8 m fence on a phone', () => {
    const framing = framingFor(gateFraming({ ...gate, kind: 'fence', widthM: 8 }), PHONE)
    expect(maxRadius(framing)).toBeGreaterThanOrEqual(distanceFor(8, PHONE) - 0.5)
  })
})
