/**
 * Editions of the pack's wording and law lists.
 *
 * A business has signed and filed documents from earlier editions, so an
 * edition is never changed once released: corrections go in a new one
 * (corrections.ts for wording, jurisdiction.ts for the law lists) and the
 * old one can still be opened with ?edition=. Only the wording is kept.
 * The business's own details always print as they are today.
 */
export interface Edition {
  id: string
  /** ISO date. */
  releasedOn: string
  /** When the law named in it was last compared with official sources. */
  lawCheckedOn: string | null
  changes: string[]
}

/** Newest first. */
export const EDITIONS: Edition[] = [
  {
    id: '2',
    releasedOn: '2026-12-30',
    lawCheckedOn: '2026-12-30',
    changes: [
      'New South Wales: the Work Health and Safety Regulation 2017 has been repealed. The list now names the Work Health and Safety Regulation 2025.',
      'New South Wales: the workers compensation regulation was named wrongly. It is the Workers Compensation Regulation 2016.',
      'Every other state and territory now has its own Acts, Regulations and regulator. Before, they printed as a gap.',
      'Policies no longer name one state’s Act and Regulation in their text. They point to the ones for your state.',
      'Safe Work Method Statement: your state’s law is now printed in section 09, with a note about fall heights that differ between states.',
      'Safe Work Method Statement: the gloves standard was given the wrong number (now AS/NZS 2161) and the scaffolding guide has a new edition (now AS 4576).',
      'Warranty Certificate: a clearer warning that required consumer law wording must be added before you give it to a customer.',
    ],
  },
  { id: '1', releasedOn: '2026-09-23', lawCheckedOn: null, changes: ['First edition.'] },
]

export const CURRENT_EDITION = EDITIONS[0]
/** The pack as first supplied, before any correction. */
export const SOURCE_EDITION_ID = '1'

/** Current when none is asked for; null when it never existed. */
export function findEdition(id: string | string[] | undefined): Edition | null {
  const wanted = Array.isArray(id) ? id[0] : id
  if (!wanted) return CURRENT_EDITION
  return EDITIONS.find((edition) => edition.id === wanted) ?? null
}
