import Link from 'next/link'
import type { BusinessStatus } from '@prisma/client'
import { Notice } from './ui'

const STEP_LINKS: Record<string, { href: string; label: string }> = {
  details: { href: '/pricing/business', label: 'Name, phone and email' },
  profile: { href: '/pricing/profile', label: 'Description and products' },
  coverage: { href: '/pricing/profile#coverage', label: 'Postcodes' },
  prices: { href: '/pricing#add-price', label: 'A price' },
  subscription: { href: '/account/subscription', label: 'Trade plan' },
}

/** Whether customers can see the business yet, and only what is still left to do. */
export function ApprovalNotice({
  status,
  note,
  checklist,
}: {
  status: BusinessStatus
  note: string | null
  checklist: Array<{ id: string; done: boolean }>
}) {
  if (status === 'SUSPENDED')
    return (
      <Notice tone="error">
        <span className="font-semibold">Your business is suspended.</span> Customers can’t see or book it.{' '}
        {note ? `${note} ` : ''}
        <Link href="/support/new" className="font-medium underline">
          Contact us
        </Link>
      </Notice>
    )
  if (status !== 'PENDING') return null
  const left = checklist.filter((item) => !item.done && STEP_LINKS[item.id])
  if (left.length === 0)
    return (
      <Notice>
        <span className="font-semibold">Waiting for approval.</span> Nothing left for you to do. We’ll let you
        know when customers can see you.
      </Notice>
    )
  return (
    <Notice tone="warn">
      <p>
        <span className="font-semibold">Customers can’t see you yet.</span> Add these so we can approve your
        business:
      </p>
      <ul className="-mb-1 mt-1 flex flex-wrap gap-x-5">
        {left.map((item) => (
          <li key={item.id}>
            <Link
              href={STEP_LINKS[item.id].href}
              className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
            >
              {STEP_LINKS[item.id].label}
            </Link>
          </li>
        ))}
      </ul>
    </Notice>
  )
}
