import type { Metadata } from 'next'
import Link from 'next/link'
import { RegisterForm } from '@/components/auth/RegisterForm'
import { Notice } from '@/components/business/ui'
import { isConnected } from '@/lib/integrations'
import { tradePlanOffer } from '@/lib/trade-plan'
import { safeNextPath, signInPath } from '@/lib/safe-next'

export const metadata: Metadata = {
  title: 'Register',
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ as?: string; next?: string }> }) {
  // /register?as=business opens on the installer option.
  const { as, next: rawNext } = await searchParams
  // Someone who came here to finish something goes back to it once they have an account.
  const next = safeNextPath(rawNext, '')
  const initialRole = as === 'business' ? 'TECHNICIAN' : 'CUSTOMER'
  const supabaseAuth = isConnected('auth')
  const { price: planPrice } = await tradePlanOffer()
  const devModeAvailable = !supabaseAuth && process.env.NODE_ENV !== 'production'

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="text-2xl font-semibold text-graphite">Create an account</h1>
      <p className="mt-2 text-sm text-graphite-soft">
        {supabaseAuth
          ? 'Customers get quotes and hire. Businesses get found and quote.'
          : 'Test mode: no password is needed.'}
      </p>

      <div className="mt-8">
        {supabaseAuth ? (
          <RegisterForm mode="supabase" initialRole={initialRole} next={next || undefined} planPrice={planPrice} />
        ) : devModeAvailable ? (
          <RegisterForm mode="dev" initialRole={initialRole} next={next || undefined} planPrice={planPrice} />
        ) : (
          <Notice tone="warn">New accounts aren’t available right now. Please try again later.</Notice>
        )}
      </div>

      <p className="mt-8 text-sm text-zinc-deep">
        Already have an account?{' '}
        <Link href={signInPath(next)} className="font-medium text-signal hover:text-signal-hover">
          Sign in
        </Link>
      </p>
    </div>
  )
}
