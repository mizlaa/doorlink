import type { Prisma } from '@prisma/client'
import { legalMeta, type LegalDocumentId } from './catalogue'

/**
 * Which documents a person agrees to, and when.
 *
 * Pure, so the form and the server action read the same list. The form
 * sends the versions it showed; the server refuses a mismatch rather than
 * recording that someone accepted words they never saw.
 */
export const ACCEPTANCE_FIELD = 'legalAccepted'
export const VERSIONS_FIELD = 'legalVersions'

export type AcceptanceContext = 'sign-up' | 'booking' | 'payment' | 'hire' | 'subscription' | 'compliance-pack'

const TRADE_ROLES = ['TECHNICIAN', 'SUPPLIER', 'MANUFACTURER']

export function documentsFor(context: AcceptanceContext, role?: string): LegalDocumentId[] {
  if (context === 'sign-up')
    return ['terms', 'acceptable-use', ...(role && TRADE_ROLES.includes(role) ? (['providers'] as const) : []), 'privacy']
  if (context === 'subscription') return ['providers']
  // The provider terms say what the pack is and isn't; refunds covers what Doorlink sells.
  if (context === 'compliance-pack') return ['providers', 'refunds']
  return ['booking', 'refunds']
}

/** What the hidden field carries: "terms@0.1,privacy@0.1". */
export function versionStamp(documents: LegalDocumentId[]): string {
  return documents.map((id) => `${id}@${legalMeta(id).version}`).join(',')
}

export interface AcceptedDocument {
  document: LegalDocumentId
  version: string
  context: AcceptanceContext
}

export function readAcceptance(
  formData: FormData,
  context: AcceptanceContext,
  role?: string
): { ok: true; accepted: AcceptedDocument[] } | { ok: false; error: string } {
  const documents = documentsFor(context, role)
  if (formData.get(ACCEPTANCE_FIELD) !== 'on')
    return {
      ok: false,
      error: `Tick the box to agree to the ${legalMeta(documents[0]).title}.`,
    }
  if (formData.get(VERSIONS_FIELD) !== versionStamp(documents))
    return { ok: false, error: 'Our terms have changed since you opened this page. Reload it, then read and tick again.' }
  return { ok: true, accepted: documents.map((document) => ({ document, version: legalMeta(document).version, context })) }
}

/** Written in the same transaction as the thing being agreed to, so one never exists without the other. */
export async function recordAcceptance(
  tx: Pick<Prisma.TransactionClient, 'legalAcceptance'>,
  userId: string,
  accepted: AcceptedDocument[],
  contextRef: string | null = null
): Promise<void> {
  await tx.legalAcceptance.createMany({ data: accepted.map((row) => ({ ...row, userId, contextRef })) })
}
