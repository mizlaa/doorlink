/**
 * Who may hold a session at all, before their Doorlink account is looked up.
 * Kept free of Next and Prisma so the rules can be tested on their own.
 */

/** The seeded demo people. Everyone knows these addresses, and one is an admin. */
export function isDemoEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith('@demo.doorlink')
}

/**
 * Accounts are matched by email address, so an address nobody has proved
 * they own must never open one. Demo people are for development only: a
 * copied database may still hold them, and they stay locked out.
 */
export function mayHoldSession(
  user: { email?: string | null; email_confirmed_at?: string | null },
  production = process.env.NODE_ENV === 'production'
): user is { email: string; email_confirmed_at: string } {
  if (!user.email || !user.email_confirmed_at) return false
  return !(production && isDemoEmail(user.email))
}
