import type { ReactNode } from 'react'
import { legalHref, legalMeta, type LegalDocumentId } from '@/lib/legal/catalogue'
import { ACCEPTANCE_FIELD, VERSIONS_FIELD, documentsFor, versionStamp, type AcceptanceContext } from '@/lib/legal/acceptance'

/** Opens in a new tab, so a half-filled form isn't lost to reading the terms. */
function LegalLink({ id }: { id: LegalDocumentId }) {
  return (
    <a
      href={legalHref(id)}
      target="_blank"
      rel="noopener"
      className="font-medium text-signal underline underline-offset-2 hover:text-signal-hover"
    >
      {legalMeta(id).title}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

function joined(ids: LegalDocumentId[]): ReactNode[] {
  return ids.flatMap((id, i) => [
    i === 0 ? null : i === ids.length - 1 ? ' and ' : ', ',
    <LegalLink key={id} id={id} />,
  ])
}

/** Things a person reads about rather than agrees to. */
const READ_ONLY: LegalDocumentId[] = ['privacy', 'refunds']

/**
 * The box to tick, with links to what is being agreed to. Never ticked for
 * the person, and the server checks it again (lib/legal/acceptance).
 */
export function AcceptTerms({ context, role, children }: { context: AcceptanceContext; role?: string; children?: ReactNode }) {
  const documents = documentsFor(context, role)
  const agree = documents.filter((id) => !READ_ONLY.includes(id))
  const read = documents.filter((id) => READ_ONLY.includes(id))
  return (
    <div>
      <input type="hidden" name={VERSIONS_FIELD} value={versionStamp(documents)} />
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm text-graphite">
        <input
          type="checkbox"
          name={ACCEPTANCE_FIELD}
          required
          className="mt-0.5 h-5 w-5 shrink-0 accent-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
        />
        <span>
          {children && <>{children} </>}
          I agree to the {joined(agree)}
          {read.length > 0 && <>, and I’ve read{read[0] === 'privacy' && ' the'} {joined(read)}</>}.
        </span>
      </label>
    </div>
  )
}
