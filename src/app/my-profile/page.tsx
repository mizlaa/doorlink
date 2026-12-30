import type { Metadata } from 'next'
import Link from 'next/link'
import { VerificationStatus } from '@prisma/client'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { can } from '@/lib/rbac'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import {
  canSubmitForVerification,
  canWithdrawVerification,
  ensureTechnicianProfile,
  missingForVerification,
  profileGaps,
} from '@/lib/technician'
import { NotConnected } from '@/components/ui/NotConnected'
import { NotForYou } from '@/components/business/NotForYou'
import { Card, Notice, PageHeader, SecondaryLink } from '@/components/business/ui'
import { formatRange } from '@/lib/business/coverage'
import { canManageBusiness, ensureBusinessProfile } from '@/lib/business/profile'
import { businessKeyFor, loadBusinessDetails } from '@/lib/pricing/business'
import { Badge } from '@/components/ui/Badge'
import { tradeSubscriptionAccess } from '@/lib/trade-subscription'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'
import { VERIFICATION_LABELS, VERIFICATION_TONE } from '@/lib/labels'
import {
  AvailabilityEditor,
  BaseForm,
  CertificationEditor,
  CredentialsForm,
  DetailsForm,
  ServiceAreaEditor,
  ServiceEditor,
  VerificationControls,
} from './ProfileForms'

export const metadata: Metadata = { title: 'Licence and hours' }

// What each verification state actually means, said plainly. The brief is
// explicit that nothing may imply a legal check that has not happened,
// and "Verified by Doorlink" is exactly the kind of badge people read as
// more than it is — so the page says what was checked and by whom.
const VERIFICATION_EXPLANATION: Record<VerificationStatus, string> = {
  UNVERIFIED: 'Customers see “not verified” until Doorlink checks your licence and insurance.',
  SUBMITTED: 'We’ll check your details soon. Your profile stays “not verified” until then.',
  IN_REVIEW: 'We’re checking your details now.',
  VERIFIED:
    'Doorlink matched the licence and insurance details you gave us to your account. That’s what the badge means. We aren’t a licensing authority.',
  REJECTED: 'We couldn’t match the details you gave us. Correct them and send them again.',
}

export default async function MyProfilePage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()
  if (!can(session.role, 'marketplace:quote'))
    return (
      <NotForYou session={session} title="Trade profiles are for installers">
        Installers keep their licence, services and hours here.
      </NotForYou>
    )

  const tradeAccess = await tradeSubscriptionAccess(session)
  if (!tradeAccess.allowed) return <TradeSubscriptionPaywall />

  let profile
  let categories
  let details
  let business
  let manages
  const key = businessKeyFor(session)
  try {
    const base = await ensureTechnicianProfile(session.userId)
    ;[profile, categories, details, business, manages] = await Promise.all([
      prisma.technicianProfile.findUniqueOrThrow({
        where: { id: base.id },
        include: {
          services: {
            include: { category: { select: { id: true, name: true } } },
            orderBy: { createdAt: 'asc' },
          },
          serviceAreas: { orderBy: { postcode: 'asc' } },
          availability: { orderBy: [{ dayOfWeek: 'asc' }, { startMinute: 'asc' }] },
          certifications: { orderBy: { createdAt: 'desc' } },
        },
      }),
      prisma.serviceCategory.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true },
      }),
      loadBusinessDetails(key),
      ensureBusinessProfile(key),
      canManageBusiness(session, key),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="Your trade profile" reason="Can't reach the database right now." />
  }

  // The business's own details are the one place these are kept. A company
  // account's are on the company, so its people's rows can be blank: that
  // is not something missing.
  const facts = {
    businessName: details?.businessName || profile.businessName,
    businessPhone: details?.phone || profile.businessPhone,
    abn: details?.abn || profile.abn,
    baseSuburb: details?.suburb || profile.baseSuburb,
    baseState: details?.state || profile.baseState,
    basePostcode: details?.postcode || profile.basePostcode,
  }
  // Carried by the forms below: what is stored stays, and only blanks are filled from the business.
  const carried = {
    ...profile,
    businessName: profile.businessName || facts.businessName,
    businessPhone: profile.businessPhone || facts.businessPhone,
    abn: profile.abn || facts.abn,
    baseSuburb: profile.baseSuburb || facts.baseSuburb,
    baseState: profile.baseState || facts.baseState,
    basePostcode: profile.basePostcode || facts.basePostcode,
  }
  const ranges = business.serviceAreas
  const gaps = profileGaps({
    businessName: facts.businessName,
    headline: profile.headline,
    bio: profile.bio,
    businessPhone: facts.businessPhone,
    baseSuburb: facts.baseSuburb,
    // Nobody can choose a service before Doorlink has listed any.
    serviceCount: categories.length === 0 ? 1 : profile.services.length,
    areaCount: ranges.length + profile.serviceAreas.length,
  })
  const missing = missingForVerification({ ...profile, ...facts })
  // Checked on what is saved here, so blanks filled from the business need one save first.
  const needsSave = missing.length === 0 && missingForVerification(profile).length > 0

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Licence and hours"
        subtitle="Customers see this when they compare your quote on the job board."
        action={<SecondaryLink href={`/technicians/${session.userId}`}>View as a customer</SecondaryLink>}
      />

      {gaps.length > 0 && (
        <div className="mb-6">
          <Notice tone="warn">
            <p className="font-semibold">Still to add</p>
            <ul className="mt-1 list-disc pl-5">
              {gaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          </Notice>
        </div>
      )}

      <Section title="Your business">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ['Name', facts.businessName],
            ['Phone', facts.businessPhone],
            ['ABN', facts.abn],
            ['Based in', [facts.baseSuburb, facts.baseState, facts.basePostcode].filter(Boolean).join(' ')],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-micro text-zinc-deep">{label}</dt>
              <dd className="text-graphite">{value || 'Not added yet'}</dd>
            </div>
          ))}
        </dl>
        {manages && (
          <Link
            href="/pricing/business"
            className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover"
          >
            Change these
          </Link>
        )}
      </Section>

      <Section id="about" title="About you">
        <DetailsForm profile={carried} />
      </Section>

      <Section id="areas" title="Postcodes you cover">
        {ranges.length > 0 && <p className="text-sm text-graphite">{ranges.map(formatRange).join(', ')}</p>}
        {manages && (
          <Link
            href="/pricing/profile#coverage"
            className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover"
          >
            {ranges.length > 0 ? 'Change postcodes' : 'Add your postcodes'}
          </Link>
        )}
        {(!manages || profile.serviceAreas.length > 0) && (
          <div className="mt-3">
            {ranges.length > 0 && profile.serviceAreas.length > 0 && (
              <p className="mb-2 text-sm text-graphite-soft">Just for you on the job board:</p>
            )}
            <ServiceAreaEditor areas={profile.serviceAreas} canAdd={!manages} />
          </div>
        )}
        <div className="mt-5 border-t border-line pt-5">
          <BaseForm profile={carried} />
        </div>
      </Section>

      <Section id="services" title="What you do">
        <ServiceEditor services={profile.services} categories={categories} />
      </Section>

      <Section title="Licence and insurance">
        <CredentialsForm profile={profile} />
      </Section>

      <Section
        id="availability"
        title="Hours you normally work"
        description="Shown on your profile. Your calendar can still take visits outside these hours."
      >
        <AvailabilityEditor availability={profile.availability} />
      </Section>

      <Section id="verification" title="Verification">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={VERIFICATION_TONE[profile.verificationStatus]}>
              {VERIFICATION_LABELS[profile.verificationStatus]}
            </Badge>
          </div>

          <p className="max-w-prose text-sm text-graphite-soft">
            {VERIFICATION_EXPLANATION[profile.verificationStatus]}
          </p>

          {profile.verificationNote && (
            <p className="rounded-md border border-line bg-rail p-3 text-sm text-graphite">
              <span className="font-medium">Note from Doorlink: </span>
              {profile.verificationNote}
            </p>
          )}

          {canSubmitForVerification(profile.verificationStatus) &&
            (missing.length > 0 ? (
              <p className="text-sm text-graphite-soft">Before you can submit, add {missing.join(', ')}.</p>
            ) : needsSave ? (
              <p className="text-sm text-graphite-soft">
                Save “About you” and “How far you travel” once, then you can submit.
              </p>
            ) : (
              <VerificationControls mode="submit" />
            ))}

          {canWithdrawVerification(profile.verificationStatus) && <VerificationControls mode="withdraw" />}
        </div>
      </Section>

      <Section
        title="Certifications"
        description="Training and accreditations. Shown as your own claim until Doorlink checks them."
      >
        <CertificationEditor certifications={profile.certifications} />
      </Section>
    </div>
  )
}

function Section({
  id,
  title,
  description,
  children,
}: {
  // The getting-started checklist links straight at a section, so these
  // ids are part of an interface, not decoration — renaming one breaks a
  // link in src/lib/onboarding.ts.
  id?: string
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className="mb-5 scroll-mt-24">
      <Card>
        <h2 className="text-base font-semibold text-graphite">{title}</h2>
        {description && <p className="mt-1 max-w-prose text-sm text-graphite-soft">{description}</p>}
        <div className="mt-4">{children}</div>
      </Card>
    </section>
  )
}
