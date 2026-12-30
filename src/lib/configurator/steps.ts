import {
  defaultSizeFor,
  describeSpec,
  DESIGNER_START_SPEC,
  familyOf,
  groupsFor,
  parseSpec,
  sizeLimitsFor,
  specForType,
  type DoorSpec,
  type ProductFamily,
  type ProductType,
} from './options'

/** The designer's path. A product skips a step it has nothing to choose in. */
export type StepId = 'product' | 'size' | 'style' | 'colour' | 'motor' | 'review'

export const STEP_LABELS: Record<StepId, string> = {
  product: 'Product',
  size: 'Size',
  style: 'Style',
  colour: 'Colour',
  motor: 'Motor',
  review: 'Review',
}

/** Which option groups belong to the style and motor steps, in order. */
export const STEP_GROUPS: Record<ProductFamily, { style: string[]; motor: string[] }> = {
  garage: { style: ['panelProfile', 'windows', 'panelCount', 'handles', 'hardware', 'insulation'], motor: ['opener'] },
  gate: {
    style: ['infill', 'material', 'leaves', 'swingDirection', 'slideDirection', 'hardware'],
    motor: ['operation', 'swingMotor', 'motorBrand'],
  },
  fence: { style: ['infill', 'material'], motor: [] },
  shutter: { style: ['slat'], motor: ['control', 'operation', 'motorBrand'] },
}

export function stepsFor(productType: ProductType): StepId[] {
  const groups = groupsFor(productType).map((group) => group.id)
  const has = (step: 'style' | 'motor') => STEP_GROUPS[familyOf(productType)][step].some((id) => groups.includes(id))
  return ['product', 'size', ...(has('style') ? (['style'] as const) : []), 'colour', ...(has('motor') ? (['motor'] as const) : []), 'review']
}

export function isStepId(value: unknown): value is StepId {
  return typeof value === 'string' && value in STEP_LABELS
}

const clamp = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, value))

/**
 * Switches product without losing what was chosen for the last one.
 * `seen` holds each product as it was left. Coming back restores its own
 * options; colour and finish follow the customer. Its size comes back too,
 * unless they typed a new one in the same family since, which wins.
 */
export function switchProduct(current: DoorSpec, productType: ProductType, seen: Partial<Record<ProductType, DoorSpec>>): DoorSpec {
  if (current.productType === productType) return current
  const sameFamily = familyOf(current.productType) === familyOf(productType)
  const before = seen[productType]
  if (!before) {
    const next = specForType(current, productType)
    // Garage doors start at the designer's double door, not a single.
    return !sameFamily && familyOf(productType) === 'garage'
      ? { ...next, widthMm: DESIGNER_START_SPEC.widthMm, heightMm: DESIGNER_START_SPEC.heightMm }
      : next
  }
  const from = sizeLimitsFor(current.productType)
  const typed = sameFamily && (clamp(before.widthMm, from.widthMm) !== current.widthMm || clamp(before.heightMm, from.heightMm) !== current.heightMm)
  const size = typed ? current : before
  return parseSpec({
    ...before,
    colour: current.colour,
    customColour: current.customColour,
    finish: current.finish,
    widthMm: size.widthMm,
    heightMm: size.heightMm,
  })
}

/** Quick starting sizes. Any size in range can still be typed. */
export function sizePresets(productType: ProductType): Array<{ label: string; widthMm: number; heightMm: number }> {
  if (familyOf(productType) === 'garage')
    return [
      { label: 'Single', widthMm: 2400, heightMm: 2100 },
      { label: 'Double', widthMm: 4800, heightMm: 2100 },
      { label: 'Wide', widthMm: 5400, heightMm: 2100 },
    ]
  const { heightMm } = defaultSizeFor(productType)
  const widths: Partial<Record<ProductType, number[]>> = {
    'sliding-gate': [3000, 4000, 5000],
    'swing-gate': [3000, 3600, 4200],
    'pedestrian-gate': [900, 1000, 1100],
    fence: [6000, 12000, 18000],
    'window-shutter': [900, 1200, 1800],
    'shop-shutter': [2400, 3000, 4000],
  }
  return (widths[productType] ?? []).map((widthMm) => ({ label: `${metres(widthMm)} m`, widthMm, heightMm }))
}

export function metres(mm: number): string {
  return (mm / 1000).toFixed(mm % 100 === 0 ? 1 : 2)
}

const ROW_STEP: Record<string, StepId> = {
  'Door type': 'product',
  'Gate type': 'product',
  Fence: 'product',
  Shutter: 'product',
  Opening: 'size',
  Run: 'size',
  Window: 'size',
  Colour: 'colour',
  Finish: 'colour',
  Opener: 'motor',
  Operation: 'motor',
  Control: 'motor',
  'Motor style': 'motor',
  'Motor brand': 'motor',
}

/** Everything chosen, under the step where it can be changed. */
export function reviewGroups(spec: DoorSpec): Array<{ step: StepId; rows: Array<{ label: string; value: string }> }> {
  const rows = describeSpec(spec)
  return stepsFor(spec.productType)
    .filter((step) => step !== 'review')
    .map((step) => ({ step, rows: rows.filter((row) => (ROW_STEP[row.label] ?? 'style') === step) }))
    .filter((group) => group.rows.length > 0)
}
