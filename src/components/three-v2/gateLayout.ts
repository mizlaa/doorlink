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

export function gateLayout(look: Pick<GateLook, 'kind' | 'widthM'>): GateLayout {
  const w = look.widthM
  if (look.kind === 'fence') {
    // A short run sits in a block of ordinary width: side fences only a
    // metre apart would wall the camera in. A long one gets a deeper block,
    // so there is room to stand back and see all of it.
    return { post: 0, edge: w / 2, runs: [0, 0], half: Math.max(w / 2, 3), depth: Math.min(60, Math.max(16, w * 2.4)), runBack: null }
  }
  const post = look.kind === 'pedestrian' ? GATE_POST : PILLAR
  const edge = w / 2 + post
  const plain = Math.max(2.5, w * 0.6)
  const sliding = look.kind === 'sliding'
  const back = sliding ? w + 0.8 : plain
  return {
    post,
    edge,
    runs: [plain, back],
    half: Math.max(8.5, edge + back + 0.6, edge + plain + 0.6),
    depth: Math.max(16, w * 2.4),
    runBack: sliding ? [w / 2, w * 1.5 + 0.7] : null,
  }
}
