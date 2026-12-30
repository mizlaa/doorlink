/**
 * The "Not sure?" guide: two questions, then where to look on the product
 * and the page that does the job. Product and need are ids in the address,
 * so the job form can be opened with a sensible title already in it.
 */

export const GUIDE_PRODUCTS = {
  door: 'Garage door',
  opener: 'Garage door opener',
  gate: 'Gate or gate motor',
  shutter: 'Shutter',
  remote: 'Remote or keypad',
  other: 'Something else',
} as const
export type GuideProduct = keyof typeof GUIDE_PRODUCTS

export const GUIDE_NEEDS = {
  fix: 'It needs fixing',
  part: 'I need a part or remote',
  manual: 'I need the manual',
  new: 'I want a new one',
} as const
export type GuideNeed = keyof typeof GUIDE_NEEDS

/** Where a make and model is usually printed. Nothing here asks anyone to open a cover or touch a spring. */
const WHERE_TO_LOOK: Record<GuideProduct, string[]> = {
  door: [
    'Look for a sticker on the inside of the door, often near one end of a panel.',
    'No sticker? Measure the width and height, and note if it rolls up, tilts or folds into panels.',
  ],
  opener: [
    'Look for a label on the motor unit, often near the power cable or on the back.',
    'The brand is often the same one printed on your remote.',
  ],
  gate: [
    'Look for a label on the outside of the motor box beside the gate.',
    'Note if the gate slides or swings, and how wide it is.',
  ],
  shutter: [
    'Look for a label on the wall switch or remote. The motor itself is usually hidden inside the roller.',
    'Note if it works by switch, remote, strap or winder.',
  ],
  remote: [
    'Look on the back of the remote, and inside the battery cover.',
    'Note how many buttons it has and their colour. The motor’s brand helps too.',
  ],
  other: ['Look for a sticker or metal plate with a brand and a code of letters and numbers.', 'Note what it does and where it is fitted.'],
}

export interface GuideStep {
  href: string
  title: string
  hint: string
}

export interface GuideAnswer {
  look: string[]
  steps: GuideStep[]
}

const DESIGNS: Record<GuideProduct, string> = {
  door: '/configure',
  opener: '/configure',
  gate: '/configure?product=sliding-gate',
  shutter: '/configure?product=window-shutter',
  remote: '/find',
  other: '/configure',
}

export function guideFor(product: GuideProduct, need: GuideNeed): GuideAnswer {
  const ask: GuideStep = { href: `/request-technician?about=${product}-${need}`, title: 'Ask a local pro', hint: 'Describe it and get quotes. It’s free.' }
  const finder: GuideStep = { href: '/find', title: 'Find your product', hint: 'Pick the type, then the make' }
  const steps: Record<GuideNeed, GuideStep[]> = {
    fix: [ask, { href: '/manuals', title: 'Check the manual', hint: 'Many list simple faults and resets' }],
    part: [{ href: '/marketplace', title: 'Look in the marketplace', hint: 'Parts from members and suppliers' }, finder, ask],
    manual: [{ href: '/manuals', title: 'Search the manuals', hint: 'By brand, model or a word inside' }, finder, ask],
    new:
      product === 'remote' || product === 'other'
        ? [{ href: '/marketplace', title: 'Look in the marketplace', hint: 'Parts from members and suppliers' }, ask]
        : [{ href: DESIGNS[product], title: 'Design yours', hint: 'See it on a house, then compare prices' }, ask],
  }
  return { look: WHERE_TO_LOOK[product], steps: steps[need] }
}

const JOB_TITLES: Record<GuideNeed, (thing: string) => string> = {
  fix: (thing) => `${thing} needs fixing`,
  part: (thing) => `Part needed: ${thing.toLowerCase()}`,
  manual: (thing) => `Help identifying: ${thing.toLowerCase()}`,
  new: (thing) => `New one needed: ${thing.toLowerCase()}`,
}

/** The job title for `?about=gate-fix`, or null for anything not on the list. */
export function jobTitleFor(about: string | undefined): string | null {
  const [product, need] = (about ?? '').split('-')
  if (!Object.hasOwn(GUIDE_PRODUCTS, product) || !need || !Object.hasOwn(GUIDE_NEEDS, need)) return null
  if (product === 'other') return need === 'fix' ? 'Something needs fixing' : null
  return JOB_TITLES[need as GuideNeed](GUIDE_PRODUCTS[product as GuideProduct])
}
