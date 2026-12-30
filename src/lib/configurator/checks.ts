import type { MotorCandidate } from '@/lib/motors/specs'
import { recommendMotors } from '@/lib/motors/specs'
import type { RuleProduct } from '@/lib/regulations/register'
import { requirementFor } from './estimate'
import { familyOf, isMotorised, optionLabel, type DoorSpec, type ProductType } from './options'
import { metres, type StepId } from './steps'

/**
 * What can't work, and what an installer needs to look at.
 *
 * Every limit here is the designer's own size range, a rating published in
 * the motor catalogue, or plain geometry (a gate can't slide into a space
 * shorter than itself). Nothing else is known, so nothing else is claimed:
 * no manufacturer's clearances, no legal rules. Those are questions for the
 * installer, or for the rules register.
 */

export type SizeReading = { ok: true; mm: number } | { ok: false; error: string; suggestMm?: number }

/** Reads a typed size in millimetres, and spots metres or centimetres typed by habit. */
export function readMm(raw: string, range: { min: number; max: number }, name: string): SizeReading {
  const value = Number(raw.replace(/[,\s]/g, '').replace(/mm$/i, ''))
  if (!raw.trim()) return { ok: false, error: `Enter the ${name} in millimetres.` }
  if (!Number.isFinite(value) || value < 0) return { ok: false, error: `Enter the ${name} as a number, in millimetres.` }
  const mm = Math.round(value)
  const inRange = (n: number) => n >= range.min && n <= range.max
  if (value > 0 && value < 100 && inRange(Math.round(value * 1000)))
    return { ok: false, error: `That looks like metres. Did you mean ${Math.round(value * 1000)} mm?`, suggestMm: Math.round(value * 1000) }
  if (inRange(mm)) return { ok: true, mm }
  if (value >= 100 && value < 1000 && mm < range.min && inRange(mm * 10))
    return { ok: false, error: `That looks like centimetres. Did you mean ${mm * 10} mm?`, suggestMm: mm * 10 }
  return {
    ok: false,
    error: `${mm < range.min ? 'Too small' : 'Too big'} to draw here. The ${name} can be ${range.min} to ${range.max} mm. Book a measure for other sizes.`,
  }
}

/** Clear space the customer has measured, keyed by the way the gate moves. */
export type SiteRoom = Record<string, number>

export interface RoomNeed {
  key: string
  needMm: number
  label: string
  help: string
}

/** The clear space a gate needs to open, from its own shape. Null for anything else. */
export function roomNeed(spec: DoorSpec): RoomNeed | null {
  if (spec.productType === 'sliding-gate')
    return {
      key: `slide-${spec.slideDirection}`,
      needMm: spec.widthMm,
      label: `Clear space on the ${spec.slideDirection} (mm)`,
      help: `The gate slides back along the fence, so it needs at least ${metres(spec.widthMm)} m clear on the ${spec.slideDirection}, seen from inside the property.`,
    }
  if (spec.productType === 'swing-gate' || spec.productType === 'pedestrian-gate') {
    const double = spec.productType === 'swing-gate' && spec.leaves !== '1'
    const needMm = double ? Math.ceil(spec.widthMm / 2) : spec.widthMm
    const out = spec.swingDirection === 'out'
    return {
      key: `swing-${spec.swingDirection}`,
      needMm,
      label: `Clear space ${out ? 'in front of' : 'behind'} the gate (mm)`,
      help: `${double ? 'Each leaf is' : 'The leaf is'} about ${metres(needMm)} m long, so it needs at least that much clear ground ${out ? 'towards the street' : 'inside'} to swing over.`,
    }
  }
  return null
}

export interface Check {
  id: string
  /** `stop` can't work as drawn. `ask` may work, but someone needs to look. */
  level: 'stop' | 'ask'
  step: StepId
  text: string
  /** A change that clears it, when there is one obvious answer. */
  fix?: { label: string; set: Partial<DoorSpec> }
}

export function checkDesign(spec: DoorSpec, room: SiteRoom = {}, motors: MotorCandidate[] = []): Check[] {
  const checks: Check[] = []

  const need = roomNeed(spec)
  const have = need ? room[need.key] : undefined
  if (need && have !== undefined && have < need.needMm) {
    const space = `It needs ${metres(need.needMm)} m clear and you have ${metres(have)} m.`
    if (spec.productType === 'sliding-gate') {
      checks.push({ id: 'room', level: 'stop', step: 'size', text: `This gate has nowhere to slide. ${space} Try the other side, or a swing gate.` })
    } else {
      const halves = spec.productType === 'swing-gate' && spec.leaves === '1' && have >= spec.widthMm / 2
      checks.push({
        id: 'room',
        level: 'stop',
        step: 'size',
        text: `This gate can’t swing fully open. ${space}${halves ? ' Two shorter leaves would fit.' : spec.productType === 'swing-gate' ? ' A sliding gate may suit.' : ' Try it opening the other way.'}`,
        fix: halves ? { label: 'Use two leaves', set: { leaves: '2' } } : undefined,
      })
    }
  }

  if (spec.productType === 'sectional' && spec.panelProfile === 'full-view' && spec.windows !== 'none')
    checks.push({
      id: 'windows',
      level: 'stop',
      step: 'style',
      text: 'A Full View door is already glass, so it can’t have separate windows.',
      fix: { label: 'Remove the windows', set: { windows: 'none' } },
    })

  // The catalogue isn't every motor made, so no match is a question, not a stop.
  const requirement = requirementFor(spec)
  if (requirement && motors.length > 0) {
    const brand = spec.motorBrand === 'any' ? undefined : spec.motorBrand
    const any = recommendMotors(requirement, motors, { limit: 1 }).length > 0
    if (!any)
      checks.push({
        id: 'motor',
        level: 'ask',
        step: 'motor',
        text: `No motor in our catalogue is rated for this ${familyOf(spec.productType)}. Your installer can advise${familyOf(spec.productType) === 'gate' && spec.material !== 'aluminium' ? ', or try a lighter material' : ''}.`,
      })
    else if (brand && recommendMotors(requirement, motors, { brand, limit: 1 }).length === 0)
      checks.push({
        id: 'motor',
        level: 'ask',
        step: 'motor',
        text: `No ${optionLabel('motorBrand', brand)} motor in our catalogue is rated for this ${familyOf(spec.productType)}.`,
        fix: { label: 'Use any brand', set: { motorBrand: 'any' } },
      })
  }
  return checks
}

/** Why an option can't go with the rest of the design, in one line. Null when it can. */
export function whyNot(spec: DoorSpec, group: keyof DoorSpec, value: string, room: SiteRoom = {}): string | null {
  if (spec[group] === value) return null
  const next = { ...spec, [group]: value } as DoorSpec
  if (group === 'windows' && checkDesign(next).some((check) => check.id === 'windows')) return 'The glass panels are the windows on a Full View door.'
  if (group === 'leaves' && checkDesign(next, room).some((check) => check.id === 'room'))
    return `${value === '1' ? 'One leaf' : 'Two leaves'} would need ${metres(roomNeed(next)!.needMm)} m of clear space. You entered ${metres(room[roomNeed(next)!.key])} m.`
  return null
}

/** Questions for the site visit. The answers decide the fitting, so none of them is a promise. */
export function fittingQuestions(spec: DoorSpec): string[] {
  const height = metres(spec.heightMm)
  const powered = isMotorised(spec)
  const need = roomNeed(spec)
  switch (spec.productType) {
    case 'sectional':
      return [
        'How much headroom is there between the top of the opening and the ceiling?',
        'How much wall is there on each side of the opening for the tracks?',
        `Is the ceiling clear for about ${height} m back from the opening? The door rests there when it’s open.`,
        'Is the garage floor level across the opening?',
        ...openerQuestions(spec),
      ]
    case 'roller':
      return [
        'How much headroom is there above the opening for the rolled-up curtain?',
        'How much wall is there on each side of the opening for the guides and brackets?',
        'What is the wall made of where the door will be fixed?',
        'Is the garage floor level across the opening?',
        ...openerQuestions(spec),
      ]
    case 'tilt':
      return [
        'Is there clear space in front? The panel swings out as it opens, so a parked car must be clear of it.',
        'How much headroom is there inside for the open panel?',
        'Is the frame around the opening straight and solid?',
        ...openerQuestions(spec),
      ]
    case 'sliding-gate':
      return [
        `Is there at least ${metres(need!.needMm)} m clear on the ${spec.slideDirection} for the gate to slide into?`,
        'Is the ground level along the opening and the space beside it, for the track?',
        'Do any drains, pipes, trees or garden beds cross the track?',
        ...(powered ? ['Is there power near the end where the motor sits?', 'Where should the safety beams, keypad and intercom go?'] : []),
      ]
    case 'swing-gate':
      return [
        `Is there at least ${metres(need!.needMm)} m of clear ground for each leaf to swing over?`,
        'Does the driveway rise where the gate swings?',
        'Are the posts or pillars strong enough to carry the gate?',
        ...(spec.swingDirection === 'out' ? ['Will your council allow a gate that opens towards the street?'] : []),
        ...(powered
          ? [`Is there room at the posts for the ${optionLabel('swingMotor', spec.swingMotor).toLowerCase()} motor, and power nearby?`, 'Where should the safety beams, keypad and intercom go?']
          : []),
      ]
    case 'pedestrian-gate':
      return [
        `Is there at least ${metres(need!.needMm)} m of clear ground for the gate to swing over?`,
        'Is it part of a pool barrier? Pool gates must self-close, so tell your installer.',
        'Are there posts or walls to fix it to on both sides?',
        ...(powered ? ['Is there power near the hinge side?'] : ['What kind of latch or lock do you want?']),
      ]
    case 'fence':
      return [
        'Is it on a shared boundary, and does your neighbour agree?',
        'Does the ground slope along the run?',
        'Where do pipes and cables run under the fence line?',
        'What is at each end: a wall, a post or another fence?',
      ]
    case 'window-shutter':
      return [
        'Is there clear wall above the window for the shutter box?',
        'What is the wall made of: brick, cladding or a window frame?',
        'Does anything stick out, such as a sill, handle, tap or flyscreen?',
        ...(powered ? ['Is there power nearby for the motor?'] : ['Which side should the winder or strap go?']),
      ]
    case 'shop-shutter':
      return [
        'Is there room above the opening for the shutter hood?',
        'What is the wall made of where the guides will be fixed?',
        'Is this opening an exit people rely on?',
        'Does your landlord or centre need to approve it?',
        ...(powered ? ['Is there power near the top of the opening?'] : []),
      ]
  }
}

function openerQuestions(spec: DoorSpec): string[] {
  return [
    spec.opener === 'none' ? 'What make and model is your existing opener, and does it suit the new door?' : 'Is there a power point on or near the garage ceiling for the opener?',
  ]
}

/** The product name the rules register uses. */
export function ruleProductFor(productType: ProductType): RuleProduct {
  if (familyOf(productType) === 'garage') return 'garage-door'
  return productType === 'shop-shutter' ? 'roller-shutter' : (productType as RuleProduct)
}
