import type { Metadata } from 'next'
import Link from 'next/link'
import { SignInForm } from '@/components/auth/SignInForm'
import { isConnected } from '@/lib/integrations'
import { safeNextPath } from '@/lib/safe-next'
import { redirect } from 'next/navigation'
import { Notice, PrimaryLink } from '@/components/business/ui'
import { getPendingMfaSession, getSession } from '@/lib/auth'

export const metadata: Metadata = {
  title: 'Sign in',
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; confirm?: string; registered?: string }> }) {
  // Back to where the person was — a quote they were about to request,
  // say — but only ever to a page on this site.
  const { next: rawNext, confirm, registered } = await searchParams
  const next = safeNextPath(rawNext, '')
  // Password done, code still owed: straight to the code screen.
  if (await getPendingMfaSession()) redirect(`/account/mfa?next=${encodeURIComponent(next || '/')}`)
  const session = await getSession()
  const supabaseAuth = isConnected('auth')
  const devModeAvailable = !supabaseAuth && process.env.NODE_ENV !== 'production'

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-semibold text-graphite">Sign in</h1>
      <p className="mt-2 text-sm text-graphite-soft">
        {supabaseAuth
          ? 'Sign in with the email and password for your Doorlink account.'
          : 'Test mode: pick a demo account or enter its email. There is no password.'}
      </p>

      {session && (
        <div className="mt-6 rounded-lg border border-line bg-rail p-4 text-sm text-graphite">
          <p>
            You’re already signed in as <span className="font-medium">{session.email}</span>.
          </p>
          <PrimaryLink href={next || '/account'} className="mt-3 w-full">
            Continue
          </PrimaryLink>
          <p className="mt-3 text-graphite-soft">Or sign in below with a different account.</p>
        </div>
      )}

      {!session && confirm === 'expired' && (
        <div className="mt-6">
          <Notice tone="warn">
            That link has expired or was already used. Try signing in. If your email still needs confirming, we
            can send you a new link.
          </Notice>
        </div>
      )}
      {!session && registered === '1' && (
        <div className="mt-6">
          <Notice>
            You already have a password for this email. Sign in with it, or use “Forgot your password?” below.
          </Notice>
        </div>
      )}

      <div className="mt-8">
        {supabaseAuth ? (
          <SignInForm mode="supabase" next={next || undefined} />
        ) : devModeAvailable ? (
          <SignInForm mode="dev" next={next || undefined} />
        ) : (
          <Notice tone="warn">Sign-in isn’t available right now. Please try again later.</Notice>
        )}
      </div>

      {supabaseAuth && (
        <p className="mt-6 text-sm">
          <Link href="/forgot-password" className="font-medium text-signal hover:text-signal-hover">
            Forgot your password?
          </Link>
        </p>
      )}
      <p className="mt-8 text-sm text-zinc-deep">
        No account?{' '}
        <Link
          href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}
          className="font-medium text-signal hover:text-signal-hover"
        >
          Register
        </Link>
      </p>
    </div>
  )
}
