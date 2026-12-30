import type { GateLook } from './GateScene'

/**
 * Where things stand along the front boundary, for the scene that draws
 * them and the camera that frames them. Metres; the boundary is z = 0,
 * the property is on +z and the street on -z. x is measured with a
 * sliding gate running back to +x (a gate sliding to the left is the same
 * installation mirrored).
 */

export const PILLAR = 0.4
/** Pedestrian gates hang between steel posts rather than masonry pillars. */
export const GATE_POST = 0.1
export const FENCE_POST = 0.075

/** Room the 2D height line and its label need beside what they measure, in pixels on screen. */
export const LABEL_ROOM_PX = 72

/** Viewers narrower than this have their 2D/3D switch top right rather than top left (designer.css). */
export const NARROW_PX = 700

/** The front of the block: footpath, verge, kerb, gutter, road, and the same again opposite. */
export const STREET = {
  footpath: [-0.3, -1.5],
  kerb: -3.2,
  gutter: -3.35,
  road: [-3.7, -10.3],
  farKerb: -10.8,
  farFootpath: [-12.4, -13.6],
  farHouses: -17.5,
} as const

export interface GateLayout {
  /** Width of the post or pillar either side of the opening (0 for a fence). */
  post: number
  /** Opening centre to the outer face of the post. */
  edge: number
  /** Fence beside the opening, on the plain side and on the side a sliding gate runs back to. */
  runs: [number, number]
  /** Half the width of the block. */
  half: number
  /** How far the side fences run back before the house. */
  depth: number
  /** Space along the inside of the fence that a sliding gate and its motor need, or null. */
  runBack: [number, number] | null
}

/**
 * Where a sliding gate's leaf, guide and motor stand. The leaf is longer
 * than the opening: its tail stays behind the pillar when the gate is
 * shut, so the top rail is always between the guide rollers and the rack
 * is always on the pinion, ready to start it moving.
 */
export interface SlideLayout {
  leafWidth: number
  /** Leading edge of the leaf when shut, and how far it travels to open. */
  shut: number
  run: number
  /** Trailing edge of the leaf when open. */
  parked: number
  guideX: number
  motorX: number
  /** The rack's inset from each end of the leaf. */
  rackInset: number
  track: [number, number]
}

const TAIL = 0.65

export function slideLayout(w: number): SlideLayout {
  const shut = -w / 2 - 0.05
  const leafWidth = w / 2 + TAIL - shut
  // Open, the leading edge is just clear of the opening.
  const run = w + 0.1
  const parked = shut + run + leafWidth
  return { leafWidth, shut, run, parked, guideX: w / 2 + 0.16, motorX: w / 2 + 0.46, rackInset: 0.02, track: [shut - 0.12, parked + 0.16] }
}

export function gateLayout(look: Pick<GateLook, 'kind' | 'widthM'>): GateLayout {
  const w = look.widthM
  if (look.kind === 'fence') {
    // A short run sits in a block of ordinary width: side fences only a
    // metre apart would wall the camera in. A long one gets a deeper block,
    // so there is room to stand back and see all of it.
    return { post: 0, edge: w / 2, runs: [0, 0], half: Math.max(w / 2, 3), depth: Math.max(16, w * 2.7 + 2), runBack: null }
  }
  const post = look.kind === 'pedestrian' ? GATE_POST : PILLAR
  const edge = w / 2 + post
  const plain = Math.max(2.5, w * 0.6)
  const sliding = look.kind === 'sliding'
  const trackEnd = slideLayout(w).track[1]
  const back = sliding ? trackEnd + 0.3 - edge : plain
  return {
    post,
    edge,
    runs: [plain, back],
    half: Math.max(8.5, edge + back + 0.6, edge + plain + 0.6),
    depth: Math.max(16, w * 2.4),
    runBack: sliding ? [w / 2, trackEnd + 0.1] : null,
  }
}

/**
 * Which side the 2D elevation's height line stands on (-1 left, 1 right):
 * the latch side of a single leaf, or the side a gate does not slide to,
 * so it never crosses hinges, a motor or a moving gate. A shutter has
 * neither, so its line keeps away from the 2D/3D switch instead, which sits
 * top right in a narrow viewer and top left in a wide one.
 */
export function heightLineSide(look: Pick<GateLook, 'kind' | 'leaves' | 'slidesLeft'>, viewerPx: number): -1 | 1 {
  if (look.kind === 'sliding') return look.slidesLeft ? 1 : -1
  if (look.kind === 'shutter' || look.kind === 'shop') return viewerPx < NARROW_PX ? -1 : 1
  return look.kind === 'pedestrian' || (look.kind === 'swing' && look.leaves === 1) ? 1 : -1
}
