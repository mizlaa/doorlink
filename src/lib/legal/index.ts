import { LEGAL_CATALOGUE, legalMeta, type LegalDocumentId, type LegalMeta } from './catalogue'
import type { LegalDocument } from './types'
import { acceptableUse } from './documents/acceptable-use'
import { aiPreviews } from './documents/ai-previews'
import { booking } from './documents/booking'
import { marketplace } from './documents/marketplace'
import { privacy } from './documents/privacy'
import { providers } from './documents/providers'
import { providersV01 } from './documents/providers-0.1'
import { refunds } from './documents/refunds'
import { safety } from './documents/safety'
import { terms } from './documents/terms'
import { warranties } from './documents/warranties'

const CURRENT: Record<LegalDocumentId, LegalDocument> = {
  terms,
  privacy,
  booking,
  refunds,
  warranties,
  providers,
  safety,
  marketplace,
  'acceptable-use': acceptableUse,
  'ai-previews': aiPreviews,
}

/**
 * Text that has been replaced, by "id@version", so anyone can read what
 * they agreed to. Copy the old document here before editing it.
 */
export const SUPERSEDED: Record<string, LegalDocument> = { 'providers@0.1': providersV01 }

export interface LegalView {
  meta: LegalMeta
  document: LegalDocument
  /** The version on screen, which may not be the one in force. */
  version: string
  current: boolean
}

export function legalDocument(id: LegalDocumentId, version?: string): LegalView | null {
  const meta = legalMeta(id)
  if (!version || version === meta.version) return { meta, document: CURRENT[id], version: meta.version, current: true }
  const document = SUPERSEDED[`${id}@${version}`]
  return document ? { meta, document, version, current: false } : null
}

export function allSolicitorQuestions(): Array<{ document: LegalMeta; section: string; question: string }> {
  return LEGAL_CATALOGUE.flatMap((meta) =>
    CURRENT[meta.id].sections.flatMap((section) =>
      (section.solicitor ?? []).map((question) => ({ document: meta, section: section.heading, question }))
    )
  )
}
