/**
 * What a job says under "The work". Jobs booked from a quote used to store
 * the quoted total in this text; once the business confirms another price
 * the page showed two. New jobs leave it out, and on older ones the line is
 * named for what it is.
 */
export function workDescription(description: string, booked: { estimate: boolean } | null): string {
  if (!booked) return description
  return description.replace(/^Total (\$[\d,]+\.\d{2}(?: inc GST)?)$/m, `Original ${booked.estimate ? 'estimate' : 'quote'}: $1`)
}
