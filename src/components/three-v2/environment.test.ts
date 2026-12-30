import { describe, expect, it } from 'vitest'
import { DataUtils } from 'three'
import { neutralise } from './environment'

const W = 2
const H = 100
const SKY = [0.1, 0.16, 0.35]
const GRASS = [0.17, 0.21, 0.05]

function park() {
  const data = new Uint16Array(W * H * 4)
  for (let i = 0; i < W * H; i++) (i < (W * H) / 2 ? SKY : GRASS).forEach((v, k) => (data[i * 4 + k] = DataUtils.toHalfFloat(v)))
  return data
}
const pixel = (data: Uint16Array, y: number) => [0, 1, 2].map((k) => DataUtils.fromHalfFloat(data[y * W * 4 + k]))

describe('neutral surroundings', () => {
  it('leaves no green in the ground, and makes it darker', () => {
    const data = park()
    neutralise(data, W, H)
    const [r, g, b] = pixel(data, 90)
    expect(g).toBeLessThanOrEqual(r)
    expect(b / r).toBeGreaterThan(0.9)
    expect(g).toBeLessThan(GRASS[1])
  })

  it('keeps the sky a little cool', () => {
    const data = park()
    neutralise(data, W, H)
    const [r, , b] = pixel(data, 5)
    expect(b).toBeGreaterThan(r)
    expect(b / r).toBeLessThan(1.6)
  })

  it('caps the sun', () => {
    const data = park()
    data.fill(DataUtils.toHalfFloat(500), 0, 3)
    neutralise(data, W, H)
    for (const v of pixel(data, 0)) expect(v).toBeCloseTo(4, 1)
  })
})
