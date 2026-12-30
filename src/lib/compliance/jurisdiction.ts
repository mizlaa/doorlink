import { AU_STATES, type AuState } from '../australia'
import { CURRENT_EDITION, SOURCE_EDITION_ID } from './editions'

/**
 * Jurisdiction handling: the most important honesty boundary in this
 * feature.
 *
 * Doorlink generates documents branded with a business's name, so a
 * Victorian business must never be handed one that cites New South Wales
 * law as its own. Each state has its own list, every name in it checked
 * against the state's legislation site or regulator (the `sources` below,
 * read as search extracts on the edition's lawCheckedOn date). A state
 * that isn't recorded prints as a visible gap, never as a guess.
 *
 * The first edition held New South Wales only. Its lists are frozen at the
 * bottom so documents already issued from it can be reprinted as they were.
 */

/** Applies everywhere in Australia. Transcribed from the source pack. */
export const COMMONWEALTH_LEGISLATION: string[] = [
  'Fair Work Act 2009 (Cth)',
  'Independent Contractors Act 2006 (Cth)',
  'Privacy Act 1988 (Cth)',
]

/** Closes every list in the source pack, and is not state-specific. */
export const GENERAL_LEGISLATION: string[] = [
  'Electrical safety legislation and the Australian Standards applicable to the works being undertaken',
]

export interface StateLaw {
  /** Work health and safety Act and Regulations. */
  safety: string[]
  workersCompensation: string[]
  discrimination: string[]
  regulator: string
  /** Something about this place a reader would otherwise get wrong. */
  note?: string
  sources: string[]
}

/** Names of every anti-discrimination Act below. */
const DISCRIMINATION_SOURCE = 'https://humanrights.gov.au/sites/default/files/2024-06/GPGB_quick_guide_to_discrimination_laws.pdf'

export const STATE_LAW: Record<AuState, StateLaw> = {
  NSW: {
    safety: ['Work Health and Safety Act 2011 (NSW)', 'Work Health and Safety Regulation 2025 (NSW)'],
    workersCompensation: ['Workers Compensation Act 1987 (NSW)', 'Workers Compensation Regulation 2016 (NSW)'],
    discrimination: ['Anti-Discrimination Act 1977 (NSW)'],
    regulator: 'SafeWork NSW',
    note: 'Since 1 July 2026, an approved code of practice must be followed in New South Wales, or the risk managed another way to the same or a higher standard.',
    sources: [
      'https://www.safework.nsw.gov.au/legal-obligations/legislation',
      'https://legislation.nsw.gov.au/view/whole/html/inforce/2026-07-20/sl-2025-0440',
      'https://legislation.nsw.gov.au/view/whole/html/inforce/2026-07-01/sl-2016-0559',
      'https://legislation.nsw.gov.au/view/whole/html/inforce/current/act-1977-048',
    ],
  },
  VIC: {
    safety: ['Occupational Health and Safety Act 2004 (Vic)', 'Occupational Health and Safety Regulations 2017 (Vic)'],
    workersCompensation: [
      'Workplace Injury Rehabilitation and Compensation Act 2013 (Vic)',
      'Workplace Injury Rehabilitation and Compensation Regulations 2024 (Vic)',
    ],
    discrimination: ['Equal Opportunity Act 2010 (Vic)'],
    regulator: 'WorkSafe Victoria',
    note: 'Victoria has its own occupational health and safety law. Where this pack says “WHS” or “PCBU”, read it as the Victorian Act and the employer’s duties, and have the wording checked.',
    sources: [
      'https://www.worksafe.vic.gov.au/safe-work-method-statements-swms',
      'https://www.worksafe.vic.gov.au/workplace-injury-rehabilitation-and-compensation-act-and-regulations',
      DISCRIMINATION_SOURCE,
    ],
  },
  QLD: {
    safety: ['Work Health and Safety Act 2011 (Qld)', 'Work Health and Safety Regulation 2011 (Qld)'],
    workersCompensation: [
      'Workers’ Compensation and Rehabilitation Act 2003 (Qld)',
      'Workers’ Compensation and Rehabilitation Regulation 2025 (Qld)',
    ],
    discrimination: ['Anti-Discrimination Act 1991 (Qld)'],
    regulator: 'Workplace Health and Safety Queensland',
    sources: [
      'https://www.legislation.qld.gov.au/view/html/inforce/current/sl-2011-0240',
      'https://www.legislation.qld.gov.au/view/html/inforce/2026-12-15/sl-2025-0116',
      DISCRIMINATION_SOURCE,
    ],
  },
  WA: {
    safety: ['Work Health and Safety Act 2020 (WA)', 'Work Health and Safety (General) Regulations 2022 (WA)'],
    workersCompensation: [
      'Workers Compensation and Injury Management Act 2023 (WA)',
      'Workers Compensation and Injury Management Regulations 2024 (WA)',
    ],
    discrimination: ['Equal Opportunity Act 1984 (WA)'],
    regulator: 'WorkSafe WA',
    sources: [
      'https://www.worksafe.wa.gov.au/work-health-and-safety-laws',
      'https://www.legislation.wa.gov.au/legislation/statutes.nsf/law_s53267.html',
      'https://www.workcover.wa.gov.au/resources/legislative-framework-approved-instruments-forms-and-notices/',
      DISCRIMINATION_SOURCE,
    ],
  },
  SA: {
    safety: ['Work Health and Safety Act 2012 (SA)', 'Work Health and Safety Regulations 2012 (SA)'],
    workersCompensation: ['Return to Work Act 2014 (SA)', 'Return to Work Regulations 2015 (SA)'],
    discrimination: ['Equal Opportunity Act 1984 (SA)'],
    regulator: 'SafeWork SA',
    sources: [
      'https://safework.sa.gov.au/resources/legislation',
      'https://www.legislation.sa.gov.au/_legislation-documents/lz/c/r/work-health-and-safety-regulations-2012/current/2012.268.auth.pdf',
      DISCRIMINATION_SOURCE,
    ],
  },
  TAS: {
    safety: ['Work Health and Safety Act 2012 (Tas)', 'Work Health and Safety Regulations 2022 (Tas)'],
    workersCompensation: [
      'Workers Rehabilitation and Compensation Act 1988 (Tas)',
      'Workers Rehabilitation and Compensation Regulations 2021 (Tas)',
    ],
    discrimination: ['Anti-Discrimination Act 1998 (Tas)'],
    regulator: 'WorkSafe Tasmania',
    sources: [
      'https://worksafe.tas.gov.au/topics/laws-and-compliance/acts-and-regulations',
      'https://www.legislation.tas.gov.au/view/whole/html/inforce/current/sr-2021-049',
      DISCRIMINATION_SOURCE,
    ],
  },
  NT: {
    safety: [
      'Work Health and Safety (National Uniform Legislation) Act 2011 (NT)',
      'Work Health and Safety (National Uniform Legislation) Regulations 2011 (NT)',
    ],
    workersCompensation: ['Return to Work Act 1986 (NT)', 'Return to Work Regulations 1986 (NT)'],
    discrimination: ['Anti-Discrimination Act 1992 (NT)'],
    regulator: 'NT WorkSafe',
    sources: ['https://worksafe.nt.gov.au/laws-and-compliance/workplace-safety-laws', DISCRIMINATION_SOURCE],
  },
  ACT: {
    safety: ['Work Health and Safety Act 2011 (ACT)', 'Work Health and Safety Regulation 2011 (ACT)'],
    workersCompensation: ['Workers Compensation Act 1951 (ACT)', 'Workers Compensation Regulation 2002 (ACT)'],
    discrimination: ['Discrimination Act 1991 (ACT)'],
    regulator: 'WorkSafe ACT',
    sources: ['https://www.worksafe.act.gov.au/laws-and-compliance/acts-and-regulations', DISCRIMINATION_SOURCE],
  },
}

export interface LegislationList {
  /** Instruments Doorlink can state. */
  items: string[]
  /** The work health and safety instruments alone. Empty when the state is unknown. */
  safety: string[]
  /**
   * Set when state instruments are missing and the business has to
   * supply them. Rendered as a visible gap in the document, never
   * omitted quietly.
   */
  gap: string | null
  note: string | null
  regulator: string | null
  /** The jurisdiction this list was built for, for the document header. */
  state: string
}

const normalise = (state: string | null | undefined) => (state ?? '').trim().toUpperCase()
const lawFor = (state: string): StateLaw | null =>
  (AU_STATES as readonly string[]).includes(state) ? STATE_LAW[state as AuState] : null

export function legislationFor(state: string | null | undefined, edition: string = CURRENT_EDITION.id): LegislationList {
  const normalised = normalise(state)
  if (edition === SOURCE_EDITION_ID) return firstEditionLegislation(normalised)

  const law = lawFor(normalised)
  if (!law) {
    return {
      state: normalised || 'Not set',
      items: [...COMMONWEALTH_LEGISLATION, ...GENERAL_LEGISLATION],
      safety: [],
      gap: normalised
        ? `“${normalised}” is not a state or territory Doorlink knows. Correct it in your compliance details, or add the work health and safety, workers compensation and anti-discrimination instruments that apply there.`
        : UNSET_GAP,
      note: null,
      regulator: null,
    }
  }
  return {
    state: normalised,
    items: [...COMMONWEALTH_LEGISLATION, ...law.safety, ...law.workersCompensation, ...law.discrimination, ...GENERAL_LEGISLATION],
    safety: law.safety,
    gap: null,
    note: law.note ?? null,
    regulator: law.regulator,
  }
}

const UNSET_GAP =
  'No state or territory has been recorded. Set one in your compliance details, then add the work health and safety, workers compensation and anti-discrimination instruments that apply there.'

/** Edition 1 as it was issued, mistakes included. Never correct this. */
const FIRST_EDITION_NSW = [
  'Work Health and Safety Act 2011 (NSW)',
  'Work Health and Safety Regulation 2017 (NSW)',
  'Workers Compensation Act 1987 (NSW)',
  'Workers Compensation Regulation 2023 (NSW)',
  'Anti-Discrimination Act 1977 (NSW)',
]

function firstEditionLegislation(state: string): LegislationList {
  const base = { safety: [], note: null, regulator: null }
  if (state === 'NSW')
    return { ...base, state, items: [...COMMONWEALTH_LEGISLATION, ...FIRST_EDITION_NSW, ...GENERAL_LEGISLATION], gap: null }
  return {
    ...base,
    state: state || 'Not set',
    items: [...COMMONWEALTH_LEGISLATION, ...GENERAL_LEGISLATION],
    gap: state
      ? `Doorlink holds the New South Wales instrument list only. Before issuing this document, add the ${state} work health and safety, workers compensation and anti-discrimination Acts and Regulations, and confirm the applicable regulator.`
      : UNSET_GAP,
  }
}
