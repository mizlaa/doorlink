import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ signUp: vi.fn(), resend: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn() }))
const register = vi.hoisted(() => vi.fn())
const cookie = vi.hoisted(() => vi.fn())
vi.mock('next/headers', () => ({ cookies: async () => ({ set: cookie, delete: vi.fn() }) }))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`)
  },
}))
vi.mock('./integrations', () => ({ isConnected: () => true }))
vi.mock('./rate-limit', () => ({ limitFor: async () => ({ ok: true }), tooManyMessage: () => 'wait' }))
vi.mock('./prisma', () => ({ prisma: { user: { findUnique: async () => null } } }))
vi.mock('./supabase/server', () => ({ withSupabaseServerClient: (run: (c: unknown) => unknown) => run({ auth }) }))
vi.mock('./supabase/admin', () => ({ createSupabaseAdminClient: vi.fn() }))
vi.mock('./dev-session', () => ({ devRegisterAction: vi.fn(), devSignInAction: vi.fn(), devSignOutAction: vi.fn() }))
vi.mock('./mfa/after-sign-in', () => ({ afterSignInPath: async (_: string, next: string) => next }))
vi.mock('./legal/acceptance', () => ({ readAcceptance: () => ({ ok: true, accepted: [] }) }))
vi.mock('./register-user', () => ({ readSignUpBusiness: () => ({ ok: true }), registerDoorlinkUser: register }))

import { registerAction, resendConfirmationAction, signInAction } from './auth-session'

function form(values: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}
const person = form({ name: 'Ann', email: 'Ann@example.test', password: 'long enough', role: 'CUSTOMER', next: '/measure' })

describe('signing up when the email has to be confirmed', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates the account, says to check the email, and remembers where they were going', async () => {
    auth.signUp.mockResolvedValue({ data: { user: { id: 'u', identities: [{}] }, session: null }, error: null })
    expect(await registerAction({}, person)).toEqual({ checkEmail: 'ann@example.test' })
    expect(register).toHaveBeenCalledOnce()
    expect(auth.signUp.mock.calls[0][0].options.emailRedirectTo).toMatch(/\/auth\/confirm\?next=%2Fmeasure$/)
    expect(cookie).toHaveBeenCalledWith('doorlink-after-confirm', '/measure', expect.objectContaining({ httpOnly: true }))
  })

  it('goes straight on when confirming is off', async () => {
    auth.signUp.mockResolvedValue({ data: { user: { id: 'u', identities: [{}] }, session: {} }, error: null })
    await expect(registerAction({}, person)).rejects.toThrow('redirect /measure')
  })

  it('doesn’t leave someone waiting for an email that was never sent', async () => {
    auth.signUp.mockResolvedValue({ data: { user: { id: 'x', identities: [] }, session: null }, error: null })
    await expect(registerAction({}, person)).rejects.toThrow('redirect /sign-in?registered=1')
  })

  it('says the same when signing in too early', async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: 'email_not_confirmed', message: 'Email not confirmed' } })
    expect(await signInAction({}, person)).toEqual({ checkEmail: 'ann@example.test' })
  })

  it('sends the email again, with the same answer for an address it doesn’t know', async () => {
    auth.resend.mockResolvedValue({ error: null })
    expect(await resendConfirmationAction({}, person)).toEqual({ sent: true })
    expect(auth.resend.mock.calls[0][0]).toMatchObject({ type: 'signup', email: 'ann@example.test' })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    auth.resend.mockResolvedValue({ error: { code: 'user_not_found', message: 'x', status: 400 } })
    expect(await resendConfirmationAction({}, person)).toEqual({ sent: true })
  })
})
