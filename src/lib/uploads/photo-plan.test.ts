import { describe, expect, it } from 'vitest'
import {
  LOGO_STEPS,
  PHOTO_STEPS,
  REQUEST_BUDGET_BYTES,
  fitToBudget,
  fitWithin,
  looksLikeHeic,
  refusePhoto,
  renamedFor,
  takeWhatFits,
  unreadablePhoto,
  type PlannedPhoto,
  type ShrinkStep,
} from './photo-plan'

const MB = 1024 * 1024

// Stands in for the canvas: bytes in proportion to pixels and quality.
// `busy` is how hard the photo is to compress.
type Fake = { busy: number }
const encode = async (source: Fake, step: ShrinkStep) => ({
  size: Math.round(step.maxSide * step.maxSide * 0.75 * step.quality * source.busy),
})
const plan = (...busy: number[]): PlannedPhoto<Fake, { size: number }>[] =>
  busy.map((b) => ({ source: { busy: b }, step: 0, output: null }))
const total = (photos: PlannedPhoto<Fake, { size: number }>[]) => photos.reduce((n, p) => n + p.output!.size, 0)

describe('fitWithin', () => {
  it('scales a 12 megapixel photo to 2000 on the longest side, either way up', () => {
    expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 })
    expect(fitWithin(3000, 4000, 2000)).toEqual({ width: 1500, height: 2000 })
  })
  it('never enlarges, and never rounds a thin image away to nothing', () => {
    expect(fitWithin(640, 480, 2000)).toEqual({ width: 640, height: 480 })
    expect(fitWithin(9000, 2, 2000)).toEqual({ width: 2000, height: 1 })
  })
})

describe('fitToBudget', () => {
  it('keeps the best quality when everything already fits', async () => {
    const photos = plan(0.3, 0.3)
    expect(await fitToBudget(photos, { totalBytes: REQUEST_BUDGET_BYTES, steps: PHOTO_STEPS, encode })).toBe(true)
    expect(photos.map((p) => p.step)).toEqual([0, 0])
  })

  it('gets six detailed photos under the limit of one request', async () => {
    const photos = plan(0.9, 0.9, 0.9, 0.9, 0.9, 0.9)
    expect(await fitToBudget(photos, { totalBytes: REQUEST_BUDGET_BYTES, steps: PHOTO_STEPS, encode })).toBe(true)
    expect(total(photos)).toBeLessThanOrEqual(REQUEST_BUDGET_BYTES)
    // Shared fairly: no photo is ruined while another keeps full size.
    const steps = photos.map((p) => p.step)
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThanOrEqual(1)
  })

  it('takes size from the biggest photo first', async () => {
    const photos = plan(0.2, 1.6)
    await fitToBudget(photos, { totalBytes: 3 * MB, steps: PHOTO_STEPS, encode })
    expect(photos[0].step).toBe(0)
    expect(photos[1].step).toBeGreaterThan(0)
  })

  it('does not redo photos that are ready when one more is added', async () => {
    let redrawn = 0
    const counting = (source: Fake, step: ShrinkStep) => {
      redrawn += 1
      return encode(source, step)
    }
    const photos = plan(0.2)
    const options = { totalBytes: REQUEST_BUDGET_BYTES, steps: PHOTO_STEPS, encode: counting }
    await fitToBudget(photos, options)
    photos.push(...plan(0.2))
    await fitToBudget(photos, options)
    expect(redrawn).toBe(2)
  })

  it('holds one logo to its own smaller limit', async () => {
    const photos = plan(3)
    expect(await fitToBudget(photos, { totalBytes: REQUEST_BUDGET_BYTES, perPhotoBytes: 512 * 1024, steps: LOGO_STEPS, encode })).toBe(true)
    expect(photos[0].output!.size).toBeLessThanOrEqual(512 * 1024)
  })

  it('says so when even the smallest version is too big', async () => {
    expect(await fitToBudget(plan(50, 50), { totalBytes: MB, steps: PHOTO_STEPS, encode })).toBe(false)
  })
})

describe('what people are told', () => {
  it('knows an iPhone photo by its type or, when the browser gives none, its name', () => {
    expect(looksLikeHeic({ name: 'x', type: 'image/heic' })).toBe(true)
    expect(looksLikeHeic({ name: 'IMG_1.HEIC', type: '' })).toBe(true)
    expect(unreadablePhoto({ name: 'IMG_1.HEIC', type: '' })).toContain('HEIC')
    expect(unreadablePhoto({ name: 'door.jpg', type: 'image/jpeg' })).not.toContain('HEIC')
  })

  it('refuses what is plainly not a usable photo and tries everything else', () => {
    expect(refusePhoto({ name: 'a.pdf', type: 'application/pdf', size: 10 })).toMatch(/isn’t a photo/)
    expect(refusePhoto({ name: 'a.svg', type: 'image/svg+xml', size: 10 })).toMatch(/SVG/)
    expect(refusePhoto({ name: 'a.jpg', type: 'image/jpeg', size: 0 })).toMatch(/empty/)
    expect(refusePhoto({ name: 'a.jpg', type: 'image/jpeg', size: 100 * MB })).toMatch(/too big/)
    expect(refusePhoto({ name: 'IMG_1.HEIC', type: '', size: 3 * MB })).toBeNull()
    expect(refusePhoto({ name: 'a.jpg', type: 'image/jpeg', size: 9 * MB })).toBeNull()
  })

  it('takes as many photos as there is room for', () => {
    expect(takeWhatFits([1, 2], 1, 4)).toEqual({ taken: [1, 2], message: null })
    expect(takeWhatFits([1, 2, 3], 2, 4)).toMatchObject({ taken: [1, 2], message: expect.stringContaining('up to 4') })
    expect(takeWhatFits([1], 4, 4)).toMatchObject({ taken: [], message: expect.stringContaining('Remove one') })
  })

  it('names the file for what it has become', () => {
    expect(renamedFor('IMG_0042.HEIC', 'image/jpeg')).toBe('IMG_0042.jpg')
    expect(renamedFor('logo.v2.webp', 'image/png')).toBe('logo.v2.png')
    expect(renamedFor('noextension', 'image/jpeg')).toBe('noextension.jpg')
  })
})
