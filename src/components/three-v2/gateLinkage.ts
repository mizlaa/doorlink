/**
 * How a swing gate's motor moves with the leaf. Every part is rigid: the
 * ram's body and rod only slide in each other, and the folding arm's two
 * links keep their length.
 *
 * Seen in plan, in metres, from the hinge: x runs along the closed leaf
 * into the opening, z towards the property, where the motor always is. A
 * right-hand leaf is the mirror image. These are workable proportions for
 * a drawing, not any maker's installation sizes.
 */

export interface Point {
  x: number
  z: number
}

/** A little short of square, as a real stop leaves it. */
export const FULL_SWING = (Math.PI / 2) * 0.94
export const LEAF_DEPTH = 0.05

/** Where a point on the leaf (`along` it, `off` the hinge face towards the property) is once it has turned. */
export function onLeaf(along: number, off: number, angle: number, out: boolean): Point {
  const turn = out ? -angle : angle
  return { x: along * Math.cos(turn) - off * Math.sin(turn), z: along * Math.sin(turn) + off * Math.cos(turn) }
}

/** Hinges sit on the face the leaf turns towards, so the leaf's property face is this far from the hinge line. */
export const insideFace = (out: boolean) => (out ? LEAF_DEPTH : 0)

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

export interface Ram {
  bracket: Point
  /** Along the leaf to its bracket, and how far that stands off. */
  along: number
  off: number
  body: number
  rod: number
}

/**
 * Opening in, the ram pulls from a bracket beside the hinge. Opening out,
 * it stays inside the property and pushes, so its bracket has to stand
 * out into the opening.
 */
export function ramFor(width: number, out: boolean): Ram {
  const along = Math.min(0.85, width * 0.6)
  const off = insideFace(out) + 0.03
  const bracket = out ? { x: 0.1, z: 0.25 } : { x: -0.12, z: 0.135 }
  const shut = distance(bracket, onLeaf(along, off, 0, out))
  const open = distance(bracket, onLeaf(along, off, FULL_SWING, out))
  const body = Math.min(0.55, Math.min(shut, open) - 0.05)
  return { bracket, along, off, body, rod: Math.max(shut, open) - body + 0.03 }
}

export interface Arm {
  pivot: Point
  along: number
  off: number
  /** Motor to elbow, and elbow to leaf. */
  first: number
  second: number
}

/** `mount` is how far the motor's shaft stands from the hinge line, clear of the pillar behind it. */
export function armFor(width: number, out: boolean, mount: Point): Arm {
  const off = insideFace(out) + 0.03
  return out
    ? // Folds round the pillar's corner and through the opening.
      { pivot: mount, along: Math.min(0.35, width * 0.4), off, first: 0.5, second: 0.8 }
    : { pivot: mount, along: Math.min(0.65, width * 0.6), off, first: 0.45, second: 0.5 }
}

/** Where the arm meets the leaf and where its elbow is. The elbow always folds away from the leaf. */
export function armPose(arm: Arm, angle: number, out: boolean): { attach: Point; elbow: Point } {
  const attach = onLeaf(arm.along, arm.off, angle, out)
  const { pivot, first, second } = arm
  const d = distance(pivot, attach)
  const ux = (attach.x - pivot.x) / d
  const uz = (attach.z - pivot.z) / d
  const along = (first * first - second * second + d * d) / (2 * d)
  const across = Math.sqrt(Math.max(0, first * first - along * along))
  return { attach, elbow: { x: pivot.x + ux * along - uz * across, z: pivot.z + uz * along + ux * across } }
}
