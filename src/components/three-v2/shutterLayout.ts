import type { GateLook } from './GateScene'

/** Where a shutter's parts sit on its wall, and how its curtain goes together. Metres. */
export interface ShutterLayout {
  shop: boolean
  /** Bottom of the opening: a window is up the wall; doors and shopfronts stand on the ground. */
  sill: number
  wallW: number
  wallH: number
  wallT: number
  /** Outer face of the wall. */
  face: number
  boxH: number
  boxD: number
  guideW: number
  /** Middle of the curtain, in front of the wall. */
  curtainZ: number
  slatDepth: number
  /** Height of the bottom bar. */
  bar: number
  roomDepth: number
  /** Floor to ceiling behind the opening. */
  roomH: number
  /** A house opening tall enough to be sliding doors, at floor level. */
  door: boolean
  height: number
}

/** An opening this tall is a pair of sliding doors standing on the floor, not a window up the wall. */
const DOOR_HEIGHT = 1.9

/** Bottom of the opening above the ground. */
export function shutterSill(kind: GateLook['kind'], heightM: number): number {
  return kind === 'shop' || heightM >= DOOR_HEIGHT ? 0 : 0.9
}

export function shutterLayout(look: Pick<GateLook, 'kind' | 'widthM' | 'heightM' | 'slatM'>): ShutterLayout {
  const shop = look.kind === 'shop'
  const large = look.slatM > 0.045
  const sill = shutterSill(look.kind, look.heightM)
  // The ceiling clears the head of the opening, and the wall clears the ceiling.
  const roomH = shop ? look.heightM + 0.25 : Math.max(2.6, sill + look.heightM + 0.2)
  const boxH = shop ? 0.42 : large ? 0.25 : 0.2
  return {
    shop,
    sill,
    wallW: Math.max(look.widthM + 3.2, 5.5),
    wallH: Math.max(sill + look.heightM + boxH + 0.9, roomH + 0.15),
    wallT: 0.25,
    face: 0.125,
    boxH,
    boxD: shop ? 0.36 : 0.22,
    guideW: shop ? 0.08 : 0.055,
    curtainZ: 0.125 + (shop ? 0.05 : 0.036),
    slatDepth: shop ? 0.018 : large ? 0.013 : 0.009,
    bar: shop ? 0.08 : 0.055,
    roomDepth: shop ? 2.4 : 1.4,
    roomH,
    door: !shop && sill === 0,
    height: look.heightM,
  }
}

/** Slats at least partly below the box once the curtain has risen; the rest are wound up inside it. */
export function slatsShowing(l: Pick<ShutterLayout, 'height' | 'bar'>, slatM: number, rise: number): number {
  return Math.max(0, Math.ceil((l.height - l.bar - rise) / slatM - 1e-6))
}

export interface SlatPoint {
  y: number
  z: number
  ny: number
  nz: number
}

/** How far each slat's lip hangs over the one below. */
export const SLAT_LAP = 0.003

/**
 * The cross-section of a slat as strips to sweep across the width: a
 * bowed face whose lower lip hangs over the hook of the slat below, the
 * hook itself set back in the joint, and a plain back.
 */
export function slatOutline(pitch: number, depth: number): SlatPoint[][] {
  const steps = 7
  const top = pitch - Math.min(0.006, pitch * 0.12)
  const bow: SlatPoint[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const y = -SLAT_LAP + t * (top + SLAT_LAP)
    // A shallow arc, standing proud in the middle.
    const s = 2 * t - 1
    const z = depth * (0.5 - 0.42 * s * s)
    const slope = (depth * 0.42 * 2 * s * 2) / (top + SLAT_LAP)
    const length = Math.hypot(1, slope)
    bow.push({ y, z, ny: slope / length, nz: 1 / length })
  }
  const lip = bow[0].z
  const edge = bow[steps].z
  const hook = -depth * 0.25
  const flat = (y: number, z: number, ny: number, nz: number): SlatPoint => ({ y, z, ny, nz })
  return [
    [flat(-SLAT_LAP, -depth * 0.1, -1, 0), flat(-SLAT_LAP, lip, -1, 0)],
    bow,
    // The joint is always in shade: lit like an upward ledge, it would sparkle at a distance.
    [flat(top, edge, -0.6, 0.8), flat(top, hook, -0.6, 0.8)],
    [flat(top, hook, -0.6, 0.8), flat(pitch + 0.001, hook, -0.6, 0.8)],
    [flat(pitch + 0.001, -depth * 0.5, 0, -1), flat(-SLAT_LAP, -depth * 0.5, 0, -1)],
  ]
}
