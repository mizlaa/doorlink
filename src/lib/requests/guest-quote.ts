/**
 * The email that tells someone who posted a job without an account that a
 * quote has come in. The address was typed into a public form, so it could
 * be a stranger's: it carries none of the job's own words and no price.
 */
export function guestQuoteEmail(lead: { email: string; reference: string }, site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000') {
  const link = new URL(`/request-technician/thanks?ref=${encodeURIComponent(lead.reference)}`, site).toString()
  return {
    to: lead.email,
    subject: 'You have a new quote',
    text: `A business has sent you a quote for the job you posted on Doorlink (${lead.reference}).\n\nTo see it, sign in or create a free account with this email address:\n${link}\n\nIf you didn’t post a job, you can ignore this email.`,
  }
}
