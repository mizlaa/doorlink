import { familyOf, isMotorised, type DoorSpec } from '@/lib/configurator/options'
import type { MotionSettings } from './drive'

/**
 * How a design moves and what its remote says, from the saved spec.
 *
 * The pace figures are ordinary residential speeds, used only to make the
 * preview feel right. They are not a specification for any motor.
 */
export interface MotionProfile extends MotionSettings {
  noun: string
  openLabel: string
  closeLabel: string
  partLabel: string | null
  /** Words for the two directions of travel, e.g. "Rising". */
  openingWord: string
  closingWord: string
  /** Why there is no remote, and the option that would add a motor. */
  handNote: string | null
  addMotor: { label: string; key: keyof DoorSpec; value: string } | null
}

/** Metres a second for things that run along a track or rise. */
const DOOR_SPEED = 0.16
const SLIDING_SPEED = 0.18
const SHUTTER_SPEED = 0.12
/** Seconds for a leaf to turn through a right angle, per metre of leaf. */
const SWING_SECONDS_PER_METRE = 6

/** Null for something that does not open, such as a fence. */
export function motionProfile(spec: DoorSpec): MotionProfile | null {
  const family = familyOf(spec.productType)
  const width = spec.widthMm / 1000
  const height = spec.heightMm / 1000

  if (family === 'garage') {
    // "Keep my existing opener" is still a motorised door.
    return {
      noun: 'door',
      openLabel: 'Open',
      closeLabel: 'Close',
      partLabel: null,
      partPosition: null,
      openingWord: 'Rising',
      closingWord: 'Lowering',
      realSeconds: seconds(height / DOOR_SPEED),
      powered: true,
      handNote: null,
      addMotor: null,
    }
  }

  if (family === 'gate') {
    const sliding = spec.productType === 'sliding-gate'
    const leaf = spec.productType === 'swing-gate' && spec.leaves !== '1' ? width / 2 : width
    const powered = isMotorised(spec)
    return {
      noun: 'gate',
      openLabel: 'Open',
      closeLabel: 'Close',
      // A gap wide enough to walk through, without running the whole gate back.
      partLabel: sliding && width >= 2 ? 'Walk-through' : null,
      partPosition: sliding && width >= 2 ? Math.min(0.6, 1 / width) : null,
      openingWord: sliding ? 'Sliding open' : 'Swinging open',
      closingWord: sliding ? 'Sliding shut' : 'Swinging shut',
      realSeconds: seconds(sliding ? width / SLIDING_SPEED : leaf * SWING_SECONDS_PER_METRE + 5),
      powered,
      handNote: powered ? null : 'This gate opens by hand.',
      addMotor: powered ? null : { label: 'Add a motor', key: 'operation', value: 'motorised' },
    }
  }

  if (family === 'shutter') {
    const powered = isMotorised(spec)
    const shop = spec.productType === 'shop-shutter'
    return {
      noun: 'shutter',
      openLabel: 'Open',
      closeLabel: 'Close',
      partLabel: 'Halfway',
      partPosition: 0.5,
      openingWord: 'Rolling up',
      closingWord: 'Rolling down',
      realSeconds: seconds(height / SHUTTER_SPEED),
      powered,
      handNote: powered
        ? null
        : shop
          ? 'This shutter is lifted by hand.'
          : 'This shutter uses a strap or winder.',
      addMotor: powered
        ? null
        : shop
          ? { label: 'Add a motor', key: 'operation', value: 'motorised' }
          : { label: 'Add a remote', key: 'control', value: 'radio' },
    }
  }

  return null
}

const seconds = (value: number) => Math.round(Math.min(40, Math.max(8, value)))
