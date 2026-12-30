import { describe, expect, it } from 'vitest'
import { failedLinkPath, signUpOutcome } from './sign-up-outcome'

describe('what a sign-up answer means', () => {
  it('waits for the email when there is a user but no session', () => {
    expect(signUpOutcome({ user: { id: 'a', identities: [{}] }, session: null })).toBe('check-email')
    expect(signUpOutcome({ user: { id: 'a' }, session: null })).toBe('check-email')
  })
  it('carries straight on when confirming is off', () => {
    expect(signUpOutcome({ user: { id: 'a', identities: [{}] }, session: {} })).toBe('signed-in')
  })
  it('spots an address that already has a login, where no email is sent', () => {
    expect(signUpOutcome({ user: { id: 'a', identities: [] }, session: null })).toBe('has-login')
  })
  it('fails when no user came back', () => {
    expect(signUpOutcome({ user: null, session: null })).toBe('failed')
  })
})

describe('a link that didn’t work', () => {
  it('goes back to the thing it was for', () => {
    expect(failedLinkPath('recovery', '/reset-password')).toBe('/forgot-password?expired=1')
    expect(failedLinkPath(null, '/reset-password')).toBe('/forgot-password?expired=1')
    expect(failedLinkPath('email', '/welcome')).toBe('/sign-in?confirm=expired')
    expect(failedLinkPath(null, '/quote?spec=x')).toBe('/sign-in?confirm=expired')
  })
})
