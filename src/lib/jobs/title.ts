import type { PricedProduct } from '@prisma/client'
import { productLabel } from '@/lib/pricing/products'

export interface TitledJob {
  title?: string | null
  description?: string | null
  reference?: string | null
  lead?: { title: string | null } | null
  automatedQuote?: { product: PricedProduct; widthMm: number; heightMm: number } | null
}

/**
 * What a job is called, the same in every list and on its own page: the
 * name it was given, the customer's own title, the product booked, or the
 * first line of what was asked for.
 */
export function jobTitle(job: TitledJob): string {
  const given = job.title?.trim() || job.lead?.title?.trim()
  if (given) return given
  const quote = job.automatedQuote
  if (quote) return `${productLabel(quote.product)} · ${quote.widthMm} × ${quote.heightMm} mm`
  const line = job.description
    ?.split('\n')
    .map((part) => part.trim())
    .find(Boolean)
  if (line) return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line
  return job.reference || 'Job'
}
