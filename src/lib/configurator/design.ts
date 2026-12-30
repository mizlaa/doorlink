import { roomNeed, type SiteRoom } from './checks'
import { describeSpec, parseSpec, specAsBrief, type DoorSpec } from './options'

/**
 * A design as it is stored and sent: the product, plus the clear space the
 * customer measured for the way it opens now. The space belongs to the site,
 * not the product, so it stays out of prices and drawings.
 */
export type Design = DoorSpec & { room?: SiteRoom }

const MAX_ROOM_MM = 50_000

export function withRoom(spec: DoorSpec, room: unknown): Design {
  const need = roomNeed(spec)
  const mm = need && room && typeof room === 'object' ? (room as Record<string, unknown>)[need.key] : undefined
  if (!need || typeof mm !== 'number' || !Number.isFinite(mm) || mm < 0 || mm > MAX_ROOM_MM) return { ...spec }
  return { ...spec, room: { [need.key]: Math.round(mm) } }
}

/** Reads a stored design or one from a link. Anything that isn't a known option is dropped, as in parseSpec. */
export function parseDesign(raw: unknown): Design {
  return withRoom(parseSpec(raw), (raw as { room?: unknown } | null)?.room)
}

/** The clear space in words, when it was measured. */
export function clearSpaceRow(design: Design): { label: string; value: string } | null {
  const need = roomNeed(design)
  const have = need ? design.room?.[need.key] : undefined
  if (!need || have === undefined) return null
  return { label: need.label.replace(' (mm)', ''), value: `${have} mm measured, ${need.needMm} mm needed` }
}

/** Every choice as label and value, with the clear space last. */
export function describeDesign(design: Design): Array<{ label: string; value: string }> {
  const clear = clearSpaceRow(design)
  return [...describeSpec(design), ...(clear ? [clear] : [])]
}

export function designAsBrief(design: Design): string {
  const clear = clearSpaceRow(design)
  return clear ? `${specAsBrief(design)}\n${clear.label}: ${clear.value}` : specAsBrief(design)
}
