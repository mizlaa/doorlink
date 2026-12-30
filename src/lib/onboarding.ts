import 'server-only'

import { ListingStatus, Role, VerificationStatus } from '@prisma/client'
import type { Session } from './auth'
import { prisma } from './prisma'
import { isDatabaseUnreachable } from './db-errors'
import { businessIsSubscribed, businessKeyFor, encodeBusinessKey, loadBusinessDetails } from './pricing/business'
import { tradePlanOffer } from './trade-plan'

/**
 * What a new account still has to do before Doorlink is any use to them.
 *
 * The important decision here is that **nothing is stored**. There is no
 * `onboardingStep` column, no `hasCompletedSetup` flag, no dismissed-at
 * timestamp. Every tick on this list is a query run now against the thing
 * it claims to be about: "you have posted a job" is a count of that
 * person's leads, "you have listed a part" is a count of their active
 * listings.
 *
 * A stored flag is the usual way these go wrong. It gets set optimistically
 * at the end of a wizard, the write it was meant to represent fails, and
 * the account is left with a green tick over an empty profile — the
 * checklist quietly becomes a claim nobody checked. Counting is slower and
 * it is honest, and at this scale slower does not matter.
 *
 * The consequence to keep in mind when editing: a step can go from done
 * back to not-done. Delete your last listing and the listing step unticks.
 * That is correct. The list describes the account as it is, not a path the
 * account once walked.
 */

export interface OnboardingStep {
  key: string
  title: string
  /** What doing this gets them. Not a restatement of the title. */
  description: string
  href: string
  cta: string
  done: boolean
  /**
   * Steps nobody has to do. They still appear, because "you could also
   * do this" is useful, but they do not count toward the total and they
   * never make the account look unfinished.
   */
  optional?: boolean
  /**
   * Set when the step is genuinely not the account holder's to complete —
   * verification, catalogue linking. The UI must not render these as
   * something they are failing to do.
   */
  waitingOnDoorlink?: boolean
}

export interface Onboarding {
  role: Role
  /** A one-line answer to "what is this account for". */
  summary: string
  steps: OnboardingStep[]
  /** Required steps done, and how many there are. Excludes optional. */
  done: number
  total: number
  /** True once every required step is done. */
  complete: boolean
}

/**
 * Null means the database could not be read. The page renders that as
 * unavailable rather than as an empty checklist, which would read as
 * "nothing left to do".
 */
export async function onboardingFor(session: Session): Promise<Onboarding | null> {
  try {
    const steps = await stepsFor(session)
    const required = steps.filter((step) => !step.optional && !step.waitingOnDoorlink)
    const done = required.filter((step) => step.done).length

    return {
      role: session.role,
      summary: SUMMARY[session.role],
      steps,
      done,
      total: required.length,
      complete: done === required.length,
    }
  } catch (error) {
    if (isDatabaseUnreachable(error)) return null
    throw error
  }
}

const SUMMARY: Record<Role, string> = {
  CUSTOMER:
    'Describe the door or gate that needs work, and technicians who cover your postcode send you quotes.',
  TECHNICIAN:
    'Do these in any order. With a trade plan and your postcodes added, customers near you can find you and ask for a price.',
  SUPPLIER: 'Do these in any order. With a trade plan, you can sell parts and customers near you can ask for a price.',
  MANUFACTURER:
    'Your products and manuals live in the Doorlink catalogue. Getting your organization linked to a catalogue entry is an admin step, not a self-serve one.',
  ADMIN: 'Run the catalogue, the verification queue, disputes and the commission rate.',
}

// ---------------------------------------------------------------------

async function stepsFor(session: Session): Promise<OnboardingStep[]> {
  switch (session.role) {
    case Role.CUSTOMER:
      return customerSteps(session)
    case Role.TECHNICIAN:
      return technicianSteps(session)
    case Role.SUPPLIER:
      return supplierSteps(session)
    case Role.MANUFACTURER:
      return manufacturerSteps(session)
    case Role.ADMIN:
      return adminSteps()
  }
}

async function customerSteps(session: Session): Promise<OnboardingStep[]> {
  const [user, leadCount, hiredCount, savedCount] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.userId }, select: { phone: true } }),
    prisma.lead.count({ where: { customerId: session.userId } }),
    prisma.job.count({ where: { customerId: session.userId } }),
    prisma.savedManual.count({ where: { userId: session.userId } }),
  ])

  return [
    {
      key: 'contact',
      title: 'Add a contact number',
      description:
        'A technician you hire needs a way to reach you. It stays hidden until you accept a quote, so nobody browsing sees it.',
      href: '/account',
      cta: 'Add your number',
      done: Boolean(user?.phone),
    },
    {
      key: 'lead',
      title: 'Post what needs doing',
      description:
        'A photo and a sentence is enough. Technicians covering your postcode can quote on it; you pick one, or none.',
      href: '/request-technician',
      cta: 'Post a job',
      done: leadCount > 0,
    },
    {
      key: 'hire',
      title: 'Accept a quote',
      description:
        'Accepting turns a quote into a job with an agreed price, and only then do you and the technician get each other’s contact details.',
      href: '/my-requests',
      cta: 'See your quotes',
      done: hiredCount > 0,
      optional: true,
    },
    {
      key: 'manual',
      title: 'Save the manual for your door',
      description:
        'Find your model once and the manual stays on your account. It’s useful the next time something needs a part number.',
      href: '/manuals',
      cta: 'Search manuals',
      done: savedCount > 0,
      optional: true,
    },
  ]
}

/** The trade plan every business account needs before it can work through Doorlink. */
async function planStep(session: Session, whatFor: string): Promise<OnboardingStep> {
  const [subscribed, offer] = await Promise.all([businessIsSubscribed(businessKeyFor(session)), tradePlanOffer()])
  const buyable = subscribed || offer.canBuy
  return {
    key: 'plan',
    title: 'Choose your trade plan',
    description: subscribed
      ? 'Your plan is active.'
      : `${offer.price ? `It’s ${offer.price}. ` : ''}You need it ${whatFor}. ${
          buyable
            ? 'You can do the other steps first.'
            : 'You can’t buy it online just yet, so contact us and we’ll help. You can do the other steps now.'
        }`,
    href: subscribed ? '/account/subscription' : buyable ? '/plans' : '/support/new',
    cta: subscribed ? 'See your plan' : buyable ? 'See the plan' : 'Contact us',
    done: subscribed,
    // Nobody can finish this one while online payment is off.
    waitingOnDoorlink: !buyable,
  }
}

/** The business's own details. Sign-up asks for these, so this usually starts ticked. */
async function businessDetailsStep(session: Session): Promise<OnboardingStep> {
  const details = await loadBusinessDetails(businessKeyFor(session))
  const done = Boolean(details?.businessName && details.phone)
  return {
    key: 'details',
    title: 'Your business details',
    description: done
      ? `${details!.businessName}, ${details!.phone}. ${details!.abn ? '' : 'Add your ABN when you have it handy.'}`.trim()
      : 'Your business name and phone number. They go on your profile, quotes and invoices.',
    href: '/pricing/business',
    cta: done ? 'Change these' : 'Add your details',
    done,
  }
}

/** Brand and invoicing: a logo and the GST/terms settings saved once. */
async function brandStep(session: Session): Promise<OnboardingStep> {
  const businessKey = encodeBusinessKey(businessKeyFor(session))
  const profile = await prisma.businessProfile.findUnique({ where: { businessKey }, select: { id: true, logoVersionId: true } })
  const settings = profile ? await prisma.auditLog.count({ where: { action: 'business.settings.update', entityId: profile.id } }) : 0
  return {
    key: 'brand',
    title: 'Add your logo and invoice details',
    description: 'Upload a logo or make one free. Then say if you charge GST and when invoices are due.',
    href: '/business/setup',
    cta: 'Set up logo and invoices',
    done: !!profile?.logoVersionId && settings > 0,
  }
}

async function businessAreaCount(session: Session): Promise<number> {
  return prisma.businessServiceArea.count({ where: { profile: { businessKey: encodeBusinessKey(businessKeyFor(session)) } } })
}

async function technicianSteps(session: Session): Promise<OnboardingStep[]> {
  const [profile, quoteCount, areaCount, serviceCount, plan, details, brand] = await Promise.all([
    prisma.technicianProfile.findUnique({
      where: { userId: session.userId },
      include: { _count: { select: { services: true, serviceAreas: true, availability: true } } },
    }),
    prisma.quote.count({ where: { workerId: session.userId } }),
    businessAreaCount(session),
    prisma.serviceCategory.count({ where: { isActive: true } }),
    planStep(session, 'to see the job board, quote and send invoices'),
    businessDetailsStep(session),
    brandStep(session),
  ])

  const verification = profile?.verificationStatus ?? VerificationStatus.UNVERIFIED
  const submitted =
    verification !== VerificationStatus.UNVERIFIED && verification !== VerificationStatus.REJECTED
  const chosen = (profile?._count.services ?? 0) > 0

  return [
    plan,
    details,
    {
      key: 'profile',
      title: 'Say what you do',
      description: 'One line about your work. Customers read it when they compare quotes.',
      href: '/my-profile#about',
      cta: 'Write your line',
      done: Boolean(profile?.headline),
    },
    // With no services set up on this site there is nothing to choose, so the step can't be asked for.
    ...(serviceCount > 0 || chosen
      ? [
          {
            key: 'services',
            title: 'Choose the services you offer',
            description: 'Jobs that match go to the top of your job board.',
            href: '/my-profile#services',
            cta: 'Pick services',
            done: chosen,
          },
        ]
      : []),
    {
      key: 'areas',
      title: 'Add the postcodes you cover',
      description: 'Used for quotes, measure requests and the job board. Customers outside them won’t be shown your business.',
      href: '/pricing/profile#coverage',
      cta: 'Add postcodes',
      done: areaCount > 0 || (profile?._count.serviceAreas ?? 0) > 0,
    },
    brand,
    {
      key: 'verification',
      title: 'Send your licence in for checking',
      description:
        'Doorlink checks your licence and ABN, then customers see your Verified badge. You can quote and win work while you wait.',
      href: '/my-profile#verification',
      cta: submitted ? 'See status' : 'Send details',
      done: verification === VerificationStatus.VERIFIED,
      waitingOnDoorlink: submitted && verification !== VerificationStatus.VERIFIED,
    },
    // Quoting needs the plan, so it isn't something left undone until there is one.
    ...(plan.done
      ? [
          {
            key: 'quote',
            title: 'Quote on your first job',
            description: 'You see the job and the suburb. You get the customer’s address and number if they accept your quote.',
            href: '/leads',
            cta: 'See jobs',
            done: quoteCount > 0,
          },
        ]
      : []),
    {
      key: 'availability',
      title: 'Set the hours you work',
      description: 'Customers see when you normally work.',
      href: '/my-profile#availability',
      cta: 'Set hours',
      done: (profile?._count.availability ?? 0) > 0,
      optional: true,
    },
  ]
}

async function supplierSteps(session: Session): Promise<OnboardingStep[]> {
  const listingWhere = session.organizationId
    ? { organizationId: session.organizationId }
    : { sellerId: session.userId }

  const [listingCount, activeCount, areaCount, plan, details, brand] = await Promise.all([
    prisma.listing.count({ where: listingWhere }),
    prisma.listing.count({ where: { ...listingWhere, status: ListingStatus.ACTIVE } }),
    businessAreaCount(session),
    planStep(session, 'to sell, quote and send invoices'),
    businessDetailsStep(session),
    brandStep(session),
  ])

  return [
    plan,
    details,
    {
      key: 'areas',
      title: 'Say what you supply and where',
      description: 'The products you supply and the postcodes you cover. Customers there can ask you for a price.',
      href: '/pricing/profile',
      cta: 'Add products and postcodes',
      done: areaCount > 0,
    },
    brand,
    // Listing needs the plan, so these aren't left undone until there is one.
    ...(plan.done
      ? [
          {
            key: 'listing',
            title: 'List your first part',
            description: 'Choose the model it fits, and people looking for that model find it.',
            href: '/my-listings/new',
            cta: 'Create a listing',
            done: listingCount > 0,
          },
          {
            key: 'active',
            title: 'Publish a listing',
            description: 'Customers can’t find a draft. Publish it to put it on sale.',
            href: '/my-listings',
            cta: 'See your listings',
            done: activeCount > 0,
          },
        ]
      : []),
  ]
}

async function manufacturerSteps(session: Session): Promise<OnboardingStep[]> {
  const organization = session.organizationId
    ? await prisma.organization.findUnique({
        where: { id: session.organizationId },
        // The catalogue link is a Manufacturer row pointing back at this
        // organization, not a column here — so a self-registered business
        // cannot set it on itself.
        select: { id: true, name: true, manufacturer: { select: { id: true, name: true } } },
      })
    : null

  return [
    {
      key: 'organization',
      title: 'Your organization account',
      description: organization
        ? `Registered as ${organization.name}.`
        : 'No organization is attached to this account yet.',
      href: '/account',
      cta: 'View account',
      done: Boolean(organization),
    },
    {
      key: 'catalogue-link',
      title: 'Get linked to your catalogue entry',
      description: organization?.manufacturer
        ? `Linked to ${organization.manufacturer.name} in the Doorlink catalogue.`
        : 'Registering does not make this account the owner of a catalogue manufacturer. An admin has to match the two, otherwise anyone could claim a brand. Until that happens you have read access to the catalogue like everyone else.',
      href: '/support',
      cta: 'Ask an admin',
      done: Boolean(organization?.manufacturer),
      waitingOnDoorlink: Boolean(organization) && !organization?.manufacturer,
    },
    {
      key: 'browse',
      title: 'Check what Doorlink already holds for you',
      description:
        'Manuals and models under your brand may already be in the catalogue. Worth seeing what is there, and what revision it is.',
      href: '/manuals',
      cta: 'Search the catalogue',
      done: false,
      optional: true,
    },
  ]
}

async function adminSteps(): Promise<OnboardingStep[]> {
  const [pendingVerifications, openDisputes, openReports] = await Promise.all([
    prisma.technicianProfile.count({
      where: { verificationStatus: { in: [VerificationStatus.SUBMITTED, VerificationStatus.IN_REVIEW] } },
    }),
    prisma.dispute.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
    prisma.report.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
  ])

  // An admin has no setup to do, so this is a work queue rather than a
  // checklist — the counts are the point, and "done" means the queue is
  // empty right now, not that anything was completed once.
  return [
    {
      key: 'verifications',
      title:
        pendingVerifications === 0
          ? 'No technicians waiting on verification'
          : `${pendingVerifications} technician${pendingVerifications === 1 ? '' : 's'} waiting on verification`,
      description:
        'Nobody gets a verified badge without a person here matching their licence to their account.',
      href: '/admin/verification',
      cta: 'Open the queue',
      done: pendingVerifications === 0,
    },
    {
      key: 'disputes',
      title:
        openDisputes === 0
          ? 'No open disputes'
          : `${openDisputes} open dispute${openDisputes === 1 ? '' : 's'}`,
      description: 'A job in dispute cannot move until an admin decides what happens to it.',
      href: '/admin/disputes',
      cta: 'Open disputes',
      done: openDisputes === 0,
    },
    {
      key: 'reports',
      title:
        openReports === 0 ? 'No open reports' : `${openReports} open report${openReports === 1 ? '' : 's'}`,
      description: 'Reports about listings, profiles and messages land here.',
      href: '/admin/reports',
      cta: 'Open reports',
      done: openReports === 0,
    },
  ]
}
