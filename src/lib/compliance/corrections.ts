import type { Block, DocumentContent } from './blocks'
import { EDITIONS } from './editions'

/**
 * Corrections to the source pack, applied over content.ts.
 *
 * content.ts stays exactly as transcribed, so the first edition can always
 * be reprinted and every departure from the source is listed here with
 * its reason. Sources and check dates: docs/LEGAL.md.
 */
export interface Correction {
  /** The edition it first appears in. */
  edition: string
  code: string
  reason: string
  /** Exact text to swap. Each must match once, or a test fails. */
  replace?: Array<[from: string, to: string]>
  /** Blocks added after the block containing this text (as corrected). */
  insertAfter?: { text: string; blocks: Block[] }
}

const NAMED_NSW_LAW = 'Named an Act and Regulation as if they applied in every state, one of them repealed.'
const LAW_HERE = 'the work health and safety Act and Regulations that apply in the jurisdiction recorded in Section 01'

export const CORRECTIONS: Correction[] = [
  {
    edition: '2',
    code: 'DL-WHS-001',
    reason: NAMED_NSW_LAW,
    replace: [
      [
        'the Work Health and Safety Act 2011, the Work Health and Safety Regulation 2017 and the relevant SafeWork Codes of Practice applicable in the jurisdiction recorded in Section 01',
        'the work health and safety Act, Regulations and codes of practice that apply in the jurisdiction recorded in Section 01',
      ],
    ],
  },
  {
    edition: '2',
    code: 'DL-WHS-002',
    reason: NAMED_NSW_LAW,
    replace: [
      [
        'the WHS Act 2011, WHS Regulation 2017 and the SafeWork Codes of Practice applicable in the jurisdiction recorded in Section 01',
        'the work health and safety Act, Regulations and codes of practice that apply in the jurisdiction recorded in Section 01',
      ],
    ],
  },
  {
    edition: '2',
    code: 'DL-WHS-003',
    reason: NAMED_NSW_LAW,
    replace: [['the WHS Act 2011 and the WHS Regulation 2017 applicable in the jurisdiction recorded in Section 01', LAW_HERE]],
  },
  {
    edition: '2',
    code: 'DL-WHS-004',
    reason: NAMED_NSW_LAW,
    replace: [
      [
        'The WHS Act 2011 and WHS Regulation 2017 applicable in our jurisdiction',
        'The work health and safety Act and Regulations that apply in our jurisdiction',
      ],
      ['SafeWork alerts, updates and industry bulletins', 'Regulator alerts, updates and industry bulletins'],
    ],
  },
  {
    edition: '2',
    code: 'DL-WHS-005',
    reason: NAMED_NSW_LAW,
    replace: [['the WHS Act 2011 and WHS Regulation 2017 applicable in the jurisdiction recorded in Section 01', LAW_HERE]],
  },
  {
    edition: '2',
    code: 'DL-WHS-006',
    reason: NAMED_NSW_LAW,
    replace: [
      ['under the WHS Act 2011 and WHS Regulation 2017.', 'under the work health and safety Act and Regulations that apply where it operates.'],
    ],
  },
  {
    edition: '2',
    code: 'DL-WHS-007',
    reason: NAMED_NSW_LAW,
    replace: [
      ['under the WHS Act 2011 and WHS Regulation 2017.', 'under the work health and safety Act and Regulations that apply where it operates.'],
    ],
  },
  {
    edition: '2',
    code: 'DL-SWMS-001',
    reason: 'The height that makes a SWMS mandatory is not the same everywhere.',
    insertAfter: {
      text: 'A SWMS is required by the WHS Regulation for each of these activities.',
      blocks: [
        {
          kind: 'important',
          title: 'Fall heights differ',
          text: 'The 2 metre trigger applies in most places, including South Australia since 1 July 2026. In the Northern Territory it is 3 metres for residential construction work since 17 July 2026, and 2 metres for other construction work. Confirm the height with your regulator, and control the risk of a fall at any height.',
        },
      ],
    },
  },
  {
    edition: '2',
    code: 'DL-SWMS-001',
    reason: 'Section 09 listed New South Wales instruments for every state, one of them repealed.',
    replace: [
      [
        'Tick the instruments that apply to the works. References below are to New South Wales instruments; substitute the equivalent for your jurisdiction if you operate elsewhere.',
        'Tick the instruments that apply to the works. The Acts and Regulations are those for the jurisdiction in your business details. If this job is in another state or territory, use the ones for that place.',
      ],
      ['Legislation and codes of practice', 'Legislation and codes of practice. Codes have different names in some places, so use the ones your regulator publishes.'],
      ['Work Health and Safety Act 2011', 'The work health and safety Act listed above'],
      ['Work Health and Safety Regulation 2017', 'The work health and safety Regulations listed above'],
    ],
    insertAfter: {
      text: 'Tick the instruments that apply to the works. The Acts',
      blocks: [{ kind: 'legislation', only: 'safety', lead: 'Work health and safety law:' }],
    },
  },
  {
    edition: '2',
    code: 'DL-SWMS-001',
    reason: 'One standard had the wrong number and one had been replaced.',
    replace: [
      ['AS/NZS 2616 — Occupational protective gloves', 'AS/NZS 2161 — Occupational protective gloves'],
      ['AS/NZS 4576 — Guidelines for scaffolding', 'AS 4576 — Guidelines for scaffolding'],
    ],
  },
  {
    edition: '2',
    code: 'DL-JOB-001',
    reason: 'The mandatory wording is missing, and the original note could be skimmed past.',
    replace: [
      [
        'Confirm your warranty wording against the ACL warranties-against-defects requirements before issuing this certificate to consumers.',
        'This certificate does not yet include the wording the law requires. Before you give it to a consumer, copy the wording for goods, services or both, word for word, from regulation 90 of the Competition and Consumer Regulations 2010 on the Federal Register of Legislation (legislation.gov.au). The certificate must also say how to make a claim, who pays the cost of claiming, and your name, business address, phone number and email.',
      ],
    ],
  },
]

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

function mapStrings(value: Json, change: (text: string) => string): Json {
  if (typeof value === 'string') return change(value)
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, change))
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapStrings(item, change)]))
  return value
}

/** Adjusts one document from the source wording to the given edition's. */
export function applyCorrections(source: DocumentContent, editionId: string): DocumentContent {
  // EDITIONS is newest first, so everything from this edition back applies.
  const included = new Set(EDITIONS.slice(EDITIONS.findIndex((edition) => edition.id === editionId)).map((edition) => edition.id))
  let blocks = source.blocks
  for (const correction of CORRECTIONS) {
    if (correction.code !== source.code || !included.has(correction.edition)) continue
    for (const [from, to] of correction.replace ?? []) {
      let done = false
      blocks = mapStrings(blocks as unknown as Json, (text) => {
        if (done || !text.includes(from)) return text
        done = true
        return text.replace(from, () => to)
      }) as unknown as Block[]
      // Loud rather than silent: a missed correction would reprint repealed law.
      if (!done) throw new Error(`${source.code}: nothing matches "${from}"`)
    }
    if (correction.insertAfter) {
      const { text, blocks: added } = correction.insertAfter
      const at = blocks.findIndex((block) => JSON.stringify(block).includes(text))
      if (at === -1) throw new Error(`${source.code}: nothing matches "${text}"`)
      blocks = [...blocks.slice(0, at + 1), ...added, ...blocks.slice(at + 1)]
    }
  }
  return { ...source, blocks }
}
