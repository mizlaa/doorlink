import Link from 'next/link'
import { CURRENT_EDITION, type Edition } from '@/lib/compliance/editions'
import { legalDate } from '@/lib/legal/date'

/** Shown above an old edition, on screen only, so it isn't issued by mistake. */
export function EarlierEditionNote({ edition, currentHref }: { edition: Edition; currentHref: string }) {
  if (edition.id === CURRENT_EDITION.id) return null
  return (
    <div className="cp-hide-print mx-auto mb-5 max-w-shell px-4">
      <p role="status" className="rounded-lg border border-caution/30 bg-caution-tint px-4 py-3 text-sm text-graphite">
        <strong>This is edition {edition.id}, from {legalDate(edition.releasedOn)}.</strong> It names laws that have since changed. Use it only to match
        a copy you already issued. It prints with your details as they are now.{' '}
        <Link href={currentHref} className="font-medium text-signal underline underline-offset-2">
          Open the current edition
        </Link>
      </p>
    </div>
  )
}
