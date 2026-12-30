import { describe, expect, it } from 'vitest'
import { DEFAULT_SPEC, PRODUCT_TYPES, specForType, type ProductType } from '@/lib/configurator/options'
import { motionProfile } from './profile'

const spec = (type: ProductType) => specForType(DEFAULT_SPEC, type)

describe('motionProfile', () => {
  it('gives every product except the fence a way to open', () => {
    for (const type of PRODUCT_TYPES) {
      const profile = motionProfile(spec(type.id as ProductType))
      if (type.id === 'fence') expect(profile).toBeNull()
      else {
        expect(profile, type.id).not.toBeNull()
        expect(profile!.realSeconds).toBeGreaterThanOrEqual(8)
        expect(profile!.realSeconds).toBeLessThanOrEqual(40)
      }
    }
  })

  it('offers a motor when the design is worked by hand', () => {
    const gate = motionProfile({ ...spec('sliding-gate'), operation: 'manual' })!
    expect(gate.powered).toBe(false)
    expect(gate.addMotor).toMatchObject({ key: 'operation', value: 'motorised' })
    const shutter = motionProfile({ ...spec('window-shutter'), control: 'manual' })!
    expect(shutter.addMotor).toMatchObject({ key: 'control', value: 'radio' })
    for (const p of [
      { ...spec('sliding-gate'), operation: 'manual' },
      { ...spec('window-shutter'), control: 'manual' },
      { ...spec('shop-shutter'), operation: 'manual' },
    ]) {
      const fix = motionProfile(p)!.addMotor!
      expect(motionProfile({ ...p, [fix.key]: fix.value })!.powered).toBe(true)
    }
  })

  it('opens a sliding gate about a metre for the walk-through gap', () => {
    expect(motionProfile({ ...spec('sliding-gate'), widthMm: 4000 })!.partPosition).toBeCloseTo(0.25)
  })
})
