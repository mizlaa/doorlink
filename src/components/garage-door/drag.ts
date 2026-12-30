/** Movement below this is a tap, not a drag. */
export const DRAG_SLOP = 4
/** How far the door has to be moved from rest before letting go sends it on. */
const COMMIT = 0.25

/** Where the door is after dragging `up` pixels on an opening of this height. */
export function dragPosition(from: number, up: number, openingHeight: number): number {
  return Math.min(1, Math.max(0, from + up / Math.max(1, openingHeight)))
}

/**
 * Which way the door runs when it is let go: on the way it was being moved
 * once it has gone far enough, otherwise back to where it was.
 */
export function settleAfterDrag(from: number, to: number): 'open' | 'close' {
  const moved = to - from
  if (moved >= COMMIT) return 'open'
  if (moved <= -COMMIT) return 'close'
  return from >= 0.5 ? 'open' : 'close'
}
