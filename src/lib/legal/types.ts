import type { LegalDocumentId } from './catalogue'

/**
 * Legal documents are data, not JSX: the same text renders on screen, on
 * paper and in the tests, and a solicitor's changes are edits to plain
 * sentences.
 */
export type LegalBlock =
  | string
  | { list: string[] }
  /** Where the operator's name, ABN and contact details print, from operator.ts. */
  | { operator: true }

export interface LegalSection {
  id: string
  heading: string
  body: LegalBlock[]
  /** Questions for the solicitor about this section. Shown to admins only. */
  solicitor?: string[]
}

export interface LegalDocument {
  id: LegalDocumentId
  /** One or two sentences in plain words, above the first section. */
  summary: string
  sections: LegalSection[]
}
