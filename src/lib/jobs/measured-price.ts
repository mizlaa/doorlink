import type { JobStatus } from '@prisma/client'
import { invoiceTotals, readLines, type LineInput } from '@/lib/invoices/money'

/**
 * The price a business sets after an on-site measure. A measure request
 * becomes a job with no price; the business itemises one here and the
 * customer accepts it with the same step as any other booking.
 */

const PRICEABLE: JobStatus[] = ['ACCEPTED', 'SCHEDULED', 'IN_PROGRESS']

/** A job that is going ahead but has no agreed price yet. */
export function needsPrice(job: { status: JobStatus; agreedPriceCents: number | null }): boolean {
  return job.agreedPriceCents === null && PRICEABLE.includes(job.status)
}

export type MeasuredPrice = { ok: true; lines: LineInput[]; totalCents: number; exGstCents: number } | { ok: false; error: string }

/** Every line is the full price: a business registered for GST types it with GST in. */
export function readMeasuredPrice(formData: FormData, gstRegistered: boolean): MeasuredPrice {
  const read = readLines(formData)
  if (!read.ok) return read
  const lines = read.lines.map((line) => ({ ...line, stockItemId: null }))
  const totals = invoiceTotals(lines, { gstRegistered, pricesIncludeGst: true })
  if (totals.totalCents <= 0) return { ok: false, error: 'The total needs to be more than $0.' }
  if (totals.totalCents > 100_000_000) return { ok: false, error: 'A price can be up to $1,000,000.' }
  return { ok: true, lines, totalCents: totals.totalCents, exGstCents: totals.subtotalExGstCents }
}
