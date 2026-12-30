/**
 * What Supabase's answer to a sign-up means.
 *
 *  - `signed-in`: "Confirm email" is off, so there is a session already.
 *  - `check-email`: the account waits for the link in the email.
 *  - `has-login`: the address already had a login. Supabase hides that by
 *    returning a made-up user with no identities and sending nothing, so
 *    "check your email" would leave the person waiting for ever.
 *  - `failed`: no user came back.
 */
export type SignUpOutcome = 'signed-in' | 'check-email' | 'has-login' | 'failed'

export function signUpOutcome(data: {
  user: { id: string; identities?: unknown[] | null } | null
  session: unknown
}): SignUpOutcome {
  if (!data.user?.id) return 'failed'
  if (data.session) return 'signed-in'
  return data.user.identities?.length === 0 ? 'has-login' : 'check-email'
}

/** Remembers where someone was heading while they go and open the email. */
export const AFTER_CONFIRM_COOKIE = 'doorlink-after-confirm'

/** Where an emailed link that didn't work sends people, by what it was for. */
export function failedLinkPath(type: string | null, next: string): string {
  // Reset links always carry their own page; anything else was a sign-up.
  return type === 'recovery' || next === '/reset-password' ? '/forgot-password?expired=1' : '/sign-in?confirm=expired'
}
