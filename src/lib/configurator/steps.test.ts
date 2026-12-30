import { describe, expect, it } from 'vitest'
import { DESIGNER_START_SPEC, describeSpec, groupsFor, parseSpec, PRODUCT_TYPES, sizeLimitsFor, type ProductType } from './options'
import { reviewGroups, sizePresets, STEP_GROUPS, stepsFor, switchProduct } from './steps'

const TYPES = PRODUCT_TYPES.map((type) => type.id as ProductType)
const go = (type: ProductType, from = DESIGNER_START_SPEC, seen = {}) => switchProduct(from, type, seen)

describe('stepsFor', () => {
  it('skips steps a product has nothing to choose in', () => {
    expect(stepsFor('sectional')).toEqual(['product', 'size', 'style', 'colour', 'motor', 'review'])
    expect(stepsFor('fence')).not.toContain('motor')
    expect(stepsFor('shop-shutter')).not.toContain('style')
  })
  it('gives every option group a step, so none becomes unreachable', () => {
    const placed = [...Object.values(STEP_GROUPS).flatMap((g) => [...g.style, ...g.motor]), 'colour', 'finish']
    for (const type of TYPES) for (const group of groupsFor(type)) expect(placed, `${type} ${group.id}`).toContain(group.id)
  })
})

describe('switchProduct', () => {
  it('brings a product back as it was left, in the colour now chosen', () => {
    const door = { ...DESIGNER_START_SPEC, widthMm: 5200, opener: 'chain' }
    const gate = { ...go('sliding-gate', door), colour: 'oxide' }
    expect(gate).toMatchObject({ widthMm: 4000, productType: 'sliding-gate' })
    expect(go('sectional', gate, { sectional: door })).toMatchObject({ widthMm: 5200, opener: 'chain', colour: 'oxide' })
  })
  it('does not lose a wide gate to a narrower product’s limit', () => {
    const wide = { ...go('sliding-gate'), widthMm: 6000 }
    const walk = go('pedestrian-gate', wide)
    expect(walk.widthMm).toBe(1500)
    expect(go('sliding-gate', walk, { 'sliding-gate': wide }).widthMm).toBe(6000)
  })
  it('keeps a size typed since, within the same family', () => {
    const roller = { ...go('roller'), widthMm: 3000 }
    expect(go('sectional', roller, { sectional: DESIGNER_START_SPEC }).widthMm).toBe(3000)
  })
  it('starts garage doors at the double door', () => {
    expect(go('roller', go('fence')).widthMm).toBe(4800)
  })
})

describe('sizePresets', () => {
  it('only offers sizes the product allows', () => {
    for (const type of TYPES) {
      const limits = sizeLimitsFor(type)
      expect(sizePresets(type).length, type).toBeGreaterThan(0)
      for (const { widthMm, heightMm } of sizePresets(type)) {
        expect(parseSpec({ productType: type, widthMm, heightMm })).toMatchObject({ widthMm, heightMm })
        expect(widthMm).toBeLessThanOrEqual(limits.widthMm.max)
      }
    }
  })
})

describe('reviewGroups', () => {
  it('lists every choice once, under a step the product has', () => {
    for (const type of TYPES) {
      const spec = go(type)
      const groups = reviewGroups(spec)
      expect(groups.flatMap((g) => g.rows)).toHaveLength(describeSpec(spec).length)
      for (const { step } of groups) expect(stepsFor(type)).toContain(step)
    }
  })
})
