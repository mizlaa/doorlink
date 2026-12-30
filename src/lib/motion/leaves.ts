/** How far behind the first leaf the second one runs, as a share of the travel. */
export const LEAF_LAG = 0.1

/**
 * A pair of swing gates doesn't move in step: the leaf carrying the stop
 * opens first and closes last, so the two never clash where they meet.
 */
export function leafPosition(position: number, leaf: 'first' | 'second'): number {
  const travel = leaf === 'first' ? position / (1 - LEAF_LAG) : (position - LEAF_LAG) / (1 - LEAF_LAG)
  return Math.min(1, Math.max(0, travel))
}
