/**
 * How the rigid parts of a garage door move. No arm changes length: each
 * position is solved from the lengths, the way the steel would do it.
 *
 * Distances are metres. "In" is depth into the garage from the closed
 * door's plane; "down" is below the tilt door's top roller.
 */

export interface TiltLinkage {
  /** Roller to the point on the door the side arm is pinned to. */
  pin: number
  /** Track down to the arm's fixed pivot on the jamb. */
  pivot: number
  /** Length of the arm. */
  arm: number
  /** How far back the top roller ends up. */
  travel: number
}

/**
 * A canopy tilt door's side arms, in proportion to the panel below its top
 * roller. Pinned at 5/6 of the panel with the pivot at 2/5, the closed arm
 * hangs straight down the jamb and the open door lies level with two
 * thirds inside and one third out over the driveway.
 */
export function tiltLinkage(panel: number): TiltLinkage {
  return { pin: (panel * 5) / 6, pivot: panel * 0.4, arm: panel * (5 / 6 - 0.4), travel: (panel * 2) / 3 }
}

/** Where the top roller sits when the door has turned by `angle` (0 upright, π/2 level). */
function rollerIn(l: TiltLinkage, angle: number): number {
  const drop = l.pivot - l.pin * Math.cos(angle)
  return l.pin * Math.sin(angle) - Math.sqrt(Math.max(0, l.arm * l.arm - drop * drop))
}

/** The door at a share of its travel, the roller moving evenly along its track as an opener pulls it. */
export function tiltPose(l: TiltLinkage, position: number): { in: number; angle: number } {
  const target = Math.min(1, Math.max(0, position)) * l.travel
  let low = 0
  let high = Math.PI / 2
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2
    if (rollerIn(l, mid) < target) low = mid
    else high = mid
  }
  const angle = position <= 0 ? 0 : position >= 1 ? Math.PI / 2 : (low + high) / 2
  return { in: rollerIn(l, angle), angle }
}

/** How far behind the door bracket the opener's trolley rides, for a straight arm of fixed length. */
export function trolleyLead(arm: number, rise: number): number {
  return Math.sqrt(Math.max(0, arm * arm - rise * rise))
}
