import { VerificationStatus } from '@prisma/client'
import { describe, expect, it } from 'vitest'
import { recheckAfterChange } from './technician'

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
