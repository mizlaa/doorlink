/**
 * Which legal documents exist, and the version of each in force.
 *
 * Kept apart from the text so the sign-up and booking forms (client
 * components) can name the version being accepted without shipping every
 * document to the browser.
 *
 * To publish a change, follow docs/LEGAL.md. A test refuses edited text
 * that still carries the old version number, because an acceptance on
 * record has to keep pointing at the words the person saw.
 */
export type LegalDocumentId =
  | 'terms'
  | 'privacy'
  | 'booking'
  | 'refunds'
  | 'warranties'
  | 'providers'
  | 'safety'
  | 'marketplace'
  | 'acceptable-use'
  | 'ai-previews'

export type LegalStatus = 'Draft for solicitor review' | 'Current'

export interface LegalVersion {
  version: string
  /** ISO date. */
  date: string
  summary: string
}

export interface LegalMeta {
  id: LegalDocumentId
  title: string
  /** For the list on /legal. */
  description: string
  version: string
  status: LegalStatus
  effectiveDate: string
  reviewBy: string
  /** Newest first; the first entry is the version above. */
  history: LegalVersion[]
}

const DRAFT = {
  version: '0.1',
  status: 'Draft for solicitor review',
  effectiveDate: '2026-12-30',
  // Before the unfair trading and subscription rules start on 1 July 2027.
  reviewBy: '2027-05-31',
} as const

const firstDraft = (summary: string): LegalVersion[] => [{ version: '0.1', date: '2026-12-30', summary }]

export const LEGAL_CATALOGUE: LegalMeta[] = [
  {
    id: 'terms',
    title: 'Terms of use',
    description: 'What Doorlink does, what it doesn’t, and how accounts work.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
  {
    id: 'privacy',
    title: 'Privacy policy',
    description: 'What we collect, who sees it and how to ask about it.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
  {
    id: 'booking',
    title: 'Buying and booking terms',
    description: 'Quotes, site measures, deposits, payment and cancelling.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
  {
    id: 'refunds',
    title: 'Refunds and your consumer rights',
    description: 'What to do when something goes wrong, and the rights you always have.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
  {
    id: 'warranties',
    title: 'Warranties',
    description: 'Who gives a warranty, what it adds and how to claim.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
  {
    id: 'providers',
    title: 'Provider terms',
    description: 'For installers, suppliers and manufacturers using Doorlink.',
    ...DRAFT,
    version: '0.2',
    history: [
      { version: '0.2', date: '2026-12-30', summary: 'Says that a measure visit asked for through Doorlink is free for the customer.' },
      ...firstDraft('First version.'),
    ],
  },
  {
    id: 'safety',
    title: 'Safety and motorised products',
    description: 'Safe use of doors, gates, shutters, motors and remotes.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
  {
    id: 'marketplace',
    title: 'Marketplace terms',
    description: 'Buying and selling parts directly with other members.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use',
    description: 'What is not allowed, and what we do about it.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
  {
    id: 'ai-previews',
    title: 'AI previews and designs',
    description: 'What 3D designs and AI pictures can and can’t tell you.',
    ...DRAFT,
    history: firstDraft('First version.'),
  },
]

export function legalMeta(id: LegalDocumentId): LegalMeta {
  return LEGAL_CATALOGUE.find((doc) => doc.id === id)!
}

export function isLegalDocumentId(value: string): value is LegalDocumentId {
  return LEGAL_CATALOGUE.some((doc) => doc.id === value)
}

export const legalHref = (id: LegalDocumentId) => `/legal/${id}`
