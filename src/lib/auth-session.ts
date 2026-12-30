'use server'

import { limitFor, tooManyMessage } from '@/lib/rate-limit'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { safeNextPath } from './safe-next'
import { z } from 'zod'
import { Role } from '@prisma/client'
import { prisma } from './prisma'
import { isDatabaseUnreachable } from './db-errors'
import { isConnected } from './integrations'
import { readSignUpBusiness, registerDoorlinkUser } from './register-user'
import { readAcceptance } from './legal/acceptance'
import { DEV_SESSION_COOKIE, MFA_COOKIE } from './session-cookie'
import { afterSignInPath } from './mfa/after-sign-in'
import { createSupabaseAdminClient } from './supabase/admin'
import { withSupabaseServerClient } from './supabase/server'
import { AUTH_UNAVAILABLE_MESSAGE, AuthServiceUnavailableError } from './supabase/auth-service'
import { devRegisterAction, devSignInAction, devSignOutAction } from './dev-session'
import { AFTER_CONFIRM_COOKIE, signUpOutcome } from './sign-up-outcome'
import type { RegisterState, ResendState, SignInState } from './auth-state'

const REGISTRABLE_ROLES = ['CUSTOMER', 'TECHNICIAN', 'SUPPLIER', 'MANUFACTURER'] as const

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: passwordSchema,
})

const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter your name.'),
    email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
    password: passwordSchema,
    role: z.enum(REGISTRABLE_ROLES),
    organizationName: z.string().trim().optional(),
  })
  .refine(
    // Suppliers give a business name in the business details instead.
    (data) => (data.role === 'MANUFACTURER' ? !!data.organizationName : true),
    {
      message: 'Enter your organization name.',
      path: ['organizationName'],
    }
  )

async function supabaseSignInAction(_prevState: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Check the form and try again.' }
  }

  let result
  try {
    result = await withSupabaseServerClient((supabase) => supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    }))
  } catch (error) {
    if (error instanceof AuthServiceUnavailableError) return { error: AUTH_UNAVAILABLE_MESSAGE }
    throw error
  }
  const { error } = result
  if (error) {
    // Signed up, but the emailed link hasn't been opened yet.
    if (error.code === 'email_not_confirmed' || error.message === 'Email not confirmed') return { checkEmail: parsed.data.email }
    return { error: error.message === 'Invalid login credentials' ? 'Email or password is incorrect.' : error.message }
  }

  try {
    const doorlinkUser = await prisma.user.findUnique({ where: { email: parsed.data.email } })
    if (!doorlinkUser) {
      await withSupabaseServerClient((supabase) => supabase.auth.signOut())
      return {
        error:
          'There’s no Doorlink account for this email yet. Register with it, or contact us.',
      }
    }
  } catch (err) {
    if (isDatabaseUnreachable(err)) {
      await withSupabaseServerClient((supabase) => supabase.auth.signOut())
      return { error: 'We can’t reach your account right now. Please try again in a few minutes.' }
    }
    throw err
  }

  redirect(await afterSignInPath(parsed.data.email, safeNextPath(formData.get('next'))))
}

async function supabaseRegisterAction(_prevState: RegisterState, formData: FormData): Promise<RegisterState> {
  const parsed = registerSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    role: formData.get('role'),
    organizationName: formData.get('organizationName') || undefined,
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Check the form and try again.' }
  }

  const { name, email, password, organizationName } = parsed.data
  const role = Role[parsed.data.role]
  const signUpBusiness = readSignUpBusiness(parsed.data.role, formData)
  if (!signUpBusiness.ok) return { error: signUpBusiness.error }
  const acceptance = readAcceptance(formData, 'sign-up', role)
  if (!acceptance.ok) return { error: acceptance.error }

  try {
    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) return { error: 'An account with that email already exists.' }
  } catch (err) {
    if (isDatabaseUnreachable(err)) {
      return { error: 'We can’t reach your account right now. Please try again in a few minutes.' }
    }
    throw err
  }

  // Back to what they were doing, or the short list of what to set up first.
  const next = safeNextPath(formData.get('next'), '/welcome')
  let result
  try {
    result = await withSupabaseServerClient((supabase) => supabase.auth.signUp({ email, password, options: { emailRedirectTo: confirmLink(next) } }))
  } catch (error) {
    if (error instanceof AuthServiceUnavailableError) return { error: AUTH_UNAVAILABLE_MESSAGE }
    throw error
  }
  const { data: signUpData, error: signUpError } = result
  if (signUpError) {
    return { error: signUpError.message }
  }

  const outcome = signUpOutcome(signUpData)
  const authUserId = signUpData.user?.id
  if (outcome === 'failed' || !authUserId) {
    return { error: 'We couldn’t create your account. Please try again.' }
  }

  try {
    await registerDoorlinkUser({ name, email, role, organizationName, business: signUpBusiness.business, accepted: acceptance.accepted })
  } catch (err) {
    try {
      const admin = createSupabaseAdminClient()
      await admin.auth.admin.deleteUser(authUserId)
    } catch {
      // Best-effort rollback; surface the primary failure.
    }
    if (isDatabaseUnreachable(err)) {
      return { error: 'We couldn’t finish creating your account. Please try again in a few minutes.' }
    }
    throw err
  }

  if (outcome === 'check-email') {
    // The link opens on whatever page the email was set up with; this brings them back to what they were doing.
    ;(await cookies()).set(AFTER_CONFIRM_COOKIE, next, { httpOnly: true, sameSite: 'lax', path: '/auth/confirm', maxAge: 24 * 60 * 60, secure: process.env.NODE_ENV === 'production' })
    return { checkEmail: email }
  }
  if (outcome === 'has-login') redirect('/sign-in?registered=1')
  redirect(next)
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

function confirmLink(next: string): string {
  return `${SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}`
}

/**
 * Sends the "confirm your email" link again. The answer is the same whether
 * or not the address is waiting on one, so it can't be used to look people up.
 */
export async function resendConfirmationAction(_prev: ResendState, formData: FormData): Promise<ResendState> {
  if (!isConnected('auth')) return { error: 'Emails aren’t switched on for this site yet.' }
  const parsed = z.string().trim().toLowerCase().email().safeParse(formData.get('email'))
  if (!parsed.success) return { error: 'Enter the email you signed up with.' }
  const byClient = await limitFor('confirmEmail')
  if (!byClient.ok) return { error: tooManyMessage(byClient) }
  const byAccount = await limitFor('confirmEmail', parsed.data)
  if (!byAccount.ok) return { error: tooManyMessage(byAccount) }
  const next = safeNextPath(formData.get('next'), '/welcome')
  try {
    const { error } = await withSupabaseServerClient((supabase) =>
      supabase.auth.resend({ type: 'signup', email: parsed.data, options: { emailRedirectTo: confirmLink(next) } })
    )
    if (error) {
      console.error('Confirmation email could not be sent again', error.code ?? error.message)
      if (error.status === 429) return { error: 'We just sent one. Wait a minute, then try again.' }
    }
  } catch (error) {
    if (error instanceof AuthServiceUnavailableError) return { error: AUTH_UNAVAILABLE_MESSAGE }
    throw error
  }
  return { sent: true }
}

async function supabaseSignOutAction(_formData: FormData): Promise<void> {
  await withSupabaseServerClient((supabase) => supabase.auth.signOut())
  const store = await cookies()
  store.delete(DEV_SESSION_COOKIE)
  store.delete(MFA_COOKIE)
  redirect('/')
}

export async function signInAction(prev: SignInState, formData: FormData): Promise<SignInState> {
  // Per network and per account, so neither guessing one password nor spraying many accounts gets far.
  const byClient = await limitFor('signIn')
  if (!byClient.ok) return { error: tooManyMessage(byClient) }
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  if (email) {
    const byAccount = await limitFor('signInPerAccount', email)
    if (!byAccount.ok) return { error: tooManyMessage(byAccount) }
  }
  if (isConnected('auth')) return supabaseSignInAction(prev, formData)
  return devSignInAction(prev, formData)
}

export async function registerAction(prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const limited = await limitFor('register')
  if (!limited.ok) return { error: tooManyMessage(limited) }
  if (isConnected('auth')) return supabaseRegisterAction(prev, formData)
  return devRegisterAction(prev, formData)
}

export async function signOutAction(formData: FormData): Promise<void> {
  if (isConnected('auth')) return supabaseSignOutAction(formData)
  return devSignOutAction(formData)
}
