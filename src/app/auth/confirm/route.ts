import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { AFTER_CONFIRM_COOKIE, failedLinkPath } from '@/lib/sign-up-outcome'
import { safeNextPath } from '@/lib/safe-next'
import { withSupabaseServerClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

/**
 * Where Supabase's emailed links land (password reset, email confirmation).
 * Swaps the one-time token for a session, then continues to `next`.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type') as EmailOtpType | null
  const asked = safeNextPath(url.searchParams.get('next'))
  // The sign-up email's link is the same for everyone. If this browser is the
  // one that signed up, go back to what they were doing instead.
  const confirming = type === 'email' || type === 'signup'
  const next = confirming ? safeNextPath(request.cookies.get(AFTER_CONFIRM_COOKIE)?.value, asked) : asked
  try {
    const { error } = code
      ? await withSupabaseServerClient((supabase) => supabase.auth.exchangeCodeForSession(code))
      : tokenHash && type
        ? await withSupabaseServerClient((supabase) => supabase.auth.verifyOtp({ token_hash: tokenHash, type }))
        : { error: new Error('missing token') }
    if (!error) {
      const response = NextResponse.redirect(new URL(next, url.origin))
      response.cookies.set(AFTER_CONFIRM_COOKIE, '', { path: '/auth/confirm', maxAge: 0 })
      return response
    }
  } catch (error) {
    console.error('Auth link could not be confirmed', error)
  }
  return NextResponse.redirect(new URL(failedLinkPath(type, asked), url.origin))
}
