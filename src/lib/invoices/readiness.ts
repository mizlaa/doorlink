import type { JobStatus } from '@prisma/client'
import { needsPrice } from '@/lib/jobs/measured-price'

/** Job stages that can be invoiced: the price is agreed and the job is going ahead or done. */
export const BILLABLE_STATUSES: JobStatus[] = [
  'ACCEPTED',
  'PAYMENT_CONFIRMED',
  'SCHEDULED',
  'IN_PROGRESS',
  'BUSINESS_COMPLETED',
  'COMPLETED',
]

/** Why a job can't be invoiced yet, in one line, or null when it can. */
export function invoiceProblem({ status, agreedPriceCents }: { status: JobStatus; agreedPriceCents: number | null }): string | null {
  if (needsPrice({ status, agreedPriceCents })) return 'This job has no agreed price yet. Set your price on the job, then invoice it once the customer accepts.'
  if (BILLABLE_STATUSES.includes(status)) return null
  switch (status) {
    case 'REQUESTED':
      return 'You haven’t confirmed this booking yet. Confirm it, then invoice it once the customer accepts.'
    case 'AWAITING_PAYMENT':
      return 'The customer hasn’t accepted the price yet. You can invoice this job once they do.'
    case 'DISPUTED':
      return 'There’s a problem reported on this job. Sort that out first, then invoice it.'
    case 'DECLINED':
      return 'This booking was declined, so there’s nothing to invoice.'
    case 'CANCELLED':
      return 'This job was cancelled, so there’s nothing to invoice.'
    default:
      return 'This job can’t be invoiced yet.'
  }
}
