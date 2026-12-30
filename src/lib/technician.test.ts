import { VerificationStatus } from '@prisma/client'
import { describe, expect, it } from 'vitest'
import { badgeIsCurrent, publicBadge, recheckAfterChange } from './technician'

const profile = {
  businessName: 'North Doors',
  businessPhone: '0400 000 000',
  abn: '51824753556',
  licenceNumber: 'L-100',
  baseSuburb: 'Hornsby',
  baseState: 'NSW',
  insurerName: 'Acme',
  insurancePolicyNumber: 'P-1',
  insuranceExpiresAt: new Date('2027-06-30'),
  verificationStatus: VerificationStatus.VERIFIED as VerificationStatus,
}

describe('recheckAfterChange', () => {
  it('takes the badge off and queues a new check when a checked detail changes', () => {
    for (const change of [{ licenceNumber: 'L-200' }, { businessName: 'Other Doors' }, { abn: '1' }, { insuranceExpiresAt: new Date('2028-06-30') }, { insurerName: null }]) {
      expect(recheckAfterChange(profile, change)).toEqual({ verificationStatus: 'SUBMITTED', verified: false, verifiedAt: null })
    }
  })

  it('doesn’t queue a profile that is now missing something', () => {
    expect(recheckAfterChange(profile, { licenceNumber: null })).toMatchObject({ verificationStatus: 'UNVERIFIED', verified: false })
  })

  it('also applies while an admin is part way through the check', () => {
    expect(recheckAfterChange({ ...profile, verificationStatus: VerificationStatus.IN_REVIEW }, { licenceNumber: 'L-200' })).toMatchObject({ verificationStatus: 'SUBMITTED' })
  })

  it('leaves the badge alone when nothing checked changed', () => {
    expect(recheckAfterChange(profile, { licenceNumber: 'L-100', insuranceExpiresAt: new Date('2027-06-30') })).toEqual({})
    expect(recheckAfterChange(profile, {})).toEqual({})
    expect(recheckAfterChange({ ...profile, insurerName: null }, { insurerName: '' as unknown as null })).toEqual({})
  })

  it('changes nothing for a profile that isn’t verified', () => {
    for (const status of [VerificationStatus.UNVERIFIED, VerificationStatus.SUBMITTED, VerificationStatus.REJECTED]) {
      expect(recheckAfterChange({ ...profile, verificationStatus: status }, { licenceNumber: 'L-200' })).toEqual({})
    }
  })
})

describe('publicBadge', () => {
  const now = new Date('2026-12-30T00:00:00Z')
  const running = new Date('2027-06-30T00:00:00Z')
  it('shows a checked business with running insurance as verified', () => {
    expect(publicBadge({ verificationStatus: 'VERIFIED', insuranceExpiresAt: running }, now)).toMatchObject({ verified: true, label: 'Verified by Doorlink' })
  })
  it('takes it away once the insurance has run out', () => {
    expect(publicBadge({ verificationStatus: 'VERIFIED', insuranceExpiresAt: new Date('2026-06-01T00:00:00Z') }, now).label).toBe('Not verified')
  })
  it('never hints that a business is nearly verified', () => {
    for (const verificationStatus of ['UNVERIFIED', 'SUBMITTED', 'IN_REVIEW', 'REJECTED'] as const)
      expect(publicBadge({ verificationStatus, insuranceExpiresAt: running }, now)).toEqual({ verified: false, label: 'Not verified', tone: 'neutral' })
  })
})

describe('badgeIsCurrent', () => {
  const insured = { insuranceExpiresAt: new Date('2027-06-30') }
  it('keeps the badge through the policy’s last day, in Sydney time', () => {
    expect(badgeIsCurrent(insured, new Date('2027-06-30T13:59:00Z'))).toBe(true)
    expect(badgeIsCurrent(insured, new Date('2027-06-30T14:01:00Z'))).toBe(false)
  })
  it('hides it once the insurance has run out, and not when no date was recorded', () => {
    expect(badgeIsCurrent(insured, new Date('2028-01-01'))).toBe(false)
    expect(badgeIsCurrent({ insuranceExpiresAt: null })).toBe(true)
  })
})
