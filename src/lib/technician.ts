import 'server-only'

import { VerificationStatus } from '@prisma/client'
import { prisma } from './prisma'
import { localDateString } from './timezone'

/**
 * A technician's profile row is created lazily rather than at
 * registration, because a profile is something a person fills in, not
 * something an account automatically has. Everything that needs one
 * calls this, so no page has to cope with the row being absent.
 */
export async function ensureTechnicianProfile(userId: string) {
  const existing = await prisma.technicianProfile.findUnique({ where: { userId } })
  if (existing) return existing
  return prisma.technicianProfile.create({ data: { userId } })
}

/**
 * Which statuses a technician is allowed to move themselves into.
 *
 * Submitting is theirs; the decision is not. A technician can send their
 * documents in (UNVERIFIED/REJECTED -> SUBMITTED) and can withdraw a
 * submission that has not been picked up yet, but nothing they do can
 * reach VERIFIED. That transition belongs to an admin who has actually
 * looked at a licence, and until Doorlink has a real verification
 * process the badge has to mean exactly that and nothing more.
 */
export function canSubmitForVerification(status: VerificationStatus): boolean {
  return status === VerificationStatus.UNVERIFIED || status === VerificationStatus.REJECTED
}

export function canWithdrawVerification(status: VerificationStatus): boolean {
  return status === VerificationStatus.SUBMITTED
}

/**
 * Whether the insurance Doorlink checked is still running. The badge says
 * licence and insurance were checked, so it can't stay up after the policy's
 * last day. Expiry dates are stored as midnight UTC of the day itself.
 */
export function badgeIsCurrent(profile: { insuranceExpiresAt: Date | null }, now = new Date()): boolean {
  if (!profile.insuranceExpiresAt) return true
  return profile.insuranceExpiresAt.toISOString().slice(0, 10) >= localDateString(now, 'Australia/Sydney')
}

/**
 * The badge a customer sees. Publicly there are only two states: Doorlink
 * has checked this business and its insurance is still running, or not.
 * "Documents submitted" and "In review" read as almost-verified, which is
 * exactly the impression they must not give.
 */
export function publicBadge(
  profile: { verificationStatus: VerificationStatus; insuranceExpiresAt: Date | null },
  now = new Date()
): { verified: boolean; label: string; tone: 'good' | 'neutral' } {
  const verified = profile.verificationStatus === VerificationStatus.VERIFIED && badgeIsCurrent(profile, now)
  return verified ? { verified, label: 'Verified by Doorlink', tone: 'good' } : { verified, label: 'Not verified', tone: 'neutral' }
}

/** What an admin checked before giving the badge. */
const CHECKED_FIELDS = ['businessName', 'abn', 'licenceNumber', 'insurerName', 'insurancePolicyNumber', 'insuranceExpiresAt'] as const

type CheckedDetails = Partial<Record<(typeof CHECKED_FIELDS)[number], string | Date | null>>

/**
 * The badge means Doorlink looked at these exact details. Changing one of
 * them takes the badge off and puts the profile back in the queue, so
 * nobody can be checked under one licence and trade under another. Returns
 * the extra fields to save with the change, or nothing when the badge
 * isn't affected.
 */
export function recheckAfterChange(
  profile: Parameters<typeof missingForVerification>[0] & CheckedDetails & { verificationStatus: VerificationStatus },
  change: CheckedDetails
): { verificationStatus: VerificationStatus; verified: false; verifiedAt: null } | Record<string, never> {
  // Being looked at right now counts: the admin must decide on what is there now.
  const checked = profile.verificationStatus === VerificationStatus.VERIFIED || profile.verificationStatus === VerificationStatus.IN_REVIEW
  if (!checked) return {}
  const same = (a: string | Date | null | undefined, b: string | Date | null | undefined) =>
    (a instanceof Date ? a.toISOString() : (a ?? '')) === (b instanceof Date ? b.toISOString() : (b ?? ''))
  if (!CHECKED_FIELDS.some((field) => field in change && !same(profile[field], change[field]))) return {}

  const complete = missingForVerification({ ...profile, ...(change as Partial<typeof profile>) }).length === 0
  return {
    verificationStatus: complete ? VerificationStatus.SUBMITTED : VerificationStatus.UNVERIFIED,
    verified: false,
    verifiedAt: null,
  }
}

/**
 * What a verification submission needs before it is worth an admin's
 * time. Returned as a list of what is missing so the form can say so,
 * rather than a bare boolean.
 */
export function missingForVerification(profile: {
  businessName: string | null
  businessPhone: string | null
  abn: string | null
  licenceNumber: string | null
  baseSuburb: string | null
  baseState: string | null
}): string[] {
  const missing: string[] = []
  if (!profile.businessName) missing.push('a business or trading name')
  if (!profile.businessPhone) missing.push('a contact number')
  if (!profile.abn) missing.push('an ABN')
  if (!profile.licenceNumber) missing.push('a licence number')
  if (!profile.baseSuburb || !profile.baseState) missing.push('where you are based')
  return missing
}

/**
 * How complete a profile is, as the specific things still missing.
 * A percentage would be a made-up number; a list is something a person
 * can act on.
 */
export function profileGaps(profile: {
  businessName: string | null
  headline: string | null
  bio: string | null
  businessPhone: string | null
  baseSuburb: string | null
  serviceCount: number
  areaCount: number
}): string[] {
  const gaps: string[] = []
  if (!profile.businessName) gaps.push('Add a business or trading name')
  if (!profile.businessPhone) gaps.push('Add a contact number')
  if (!profile.headline) gaps.push('Write a one-line summary of what you do')
  if (!profile.bio) gaps.push('Write an "about" for customers comparing quotes')
  if (!profile.baseSuburb) gaps.push('Say where you are based')
  if (profile.serviceCount === 0) gaps.push('Choose the services you offer')
  if (profile.areaCount === 0) gaps.push('Add at least one postcode you cover')
  return gaps
}
