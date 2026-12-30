import { BillingInterval, type PrismaClient } from '@prisma/client'
import { COMMISSION_SETTING_KEY, DEFAULT_COMMISSION_BPS } from './commission'
import { seedInspectionTemplates } from './inspections/seed-templates'

// The rows Doorlink needs before anyone can use it properly: the kinds of
// work installers and customers choose from, the trade plan, the fee rate
// and the inspection checklists. Real settings, never demo content.
//
// No `server-only` guard: this is run from scripts, where it doesn't resolve.

export const SERVICE_CATEGORIES = [
  { slug: 'garage-door-repair', name: 'Garage door repair', description: 'Door not opening, off its tracks, noisy or damaged.' },
  { slug: 'garage-door-installation', name: 'Garage door installation', description: 'Supply and install a new garage door.' },
  { slug: 'garage-door-replacement', name: 'Garage door replacement', description: 'Replace an existing door, keeping or upgrading the opener.' },
  { slug: 'motor-opener-repair', name: 'Motor / opener repair', description: 'Opener or motor faults, including control board issues.' },
  { slug: 'motor-opener-replacement', name: 'Motor / opener replacement', description: 'Replace a failed or obsolete opener unit.' },
  { slug: 'gate-installation', name: 'Gate installation', description: 'New swing or sliding gate, manual or automated.' },
  { slug: 'gate-repair', name: 'Gate repair', description: 'Gate or gate automation not working correctly.' },
  { slug: 'automated-gate-installation', name: 'Automated gate installation', description: 'Automate an existing gate, or install a new automated gate.' },
  { slug: 'remote-programming', name: 'Remote & keypad programming', description: 'Pair remotes, code keypads, replace lost transmitters.' },
  { slug: 'access-control', name: 'Access control', description: 'Intercoms, keypads, card readers and entry systems.' },
  { slug: 'roller-shutter', name: 'Roller shutter work', description: 'Roller shutter installation, repair or motorisation.' },
  { slug: 'maintenance-service', name: 'Maintenance & servicing', description: 'Scheduled servicing, lubrication, balance and safety checks.' },
  { slug: 'safety-inspection', name: 'Safety inspection', description: 'Inspection and compliance check of an automated system.' },
  { slug: 'emergency-repair', name: 'Emergency repair', description: 'Urgent callout — door or gate stuck, security compromised.' },
  { slug: 'other', name: 'Something else', description: 'Anything not covered by the categories above.' },
]

// Trade accounts subscribe monthly at $9.99 AUD. Weekly and annual plans
// stay in the database for history but are not offered for new sign-ups.
export const PLANS = [
  {
    code: 'doorlink-weekly',
    name: 'Doorlink Weekly',
    description: 'Legacy weekly billing.',
    interval: BillingInterval.WEEK,
    priceCents: 499,
    sortOrder: 1,
    isActive: false,
  },
  {
    code: 'doorlink-monthly',
    name: 'Doorlink Trade',
    description: 'Trade access for technicians, suppliers, and manufacturers, billed monthly.',
    interval: BillingInterval.MONTH,
    priceCents: 999,
    sortOrder: 2,
    isActive: true,
  },
  {
    code: 'doorlink-annual',
    name: 'Doorlink Annual',
    description: 'Full access, billed yearly.',
    interval: BillingInterval.YEAR,
    priceCents: null,
    sortOrder: 3,
    isActive: false,
  },
]

/**
 * Adds whatever is missing. Safe to run on a live database as often as you
 * like: a row that is already there is left exactly as it is, so a renamed
 * service, a changed fee or a plan linked to Stripe is never put back.
 */
export async function installReferenceData(db: PrismaClient) {
  const categories = await db.serviceCategory.createMany({
    data: SERVICE_CATEGORIES.map((category, sortOrder) => ({ ...category, sortOrder })),
    skipDuplicates: true,
  })
  const plans = await db.subscriptionPlan.createMany({
    data: PLANS.map((plan) => ({ ...plan, currency: 'AUD' })),
    skipDuplicates: true,
  })
  const settings = await db.platformSetting.createMany({
    data: [{ key: COMMISSION_SETTING_KEY, value: DEFAULT_COMMISSION_BPS }],
    skipDuplicates: true,
  })
  const checklists = await seedInspectionTemplates(db)
  return { categories: categories.count, plans: plans.count, settings: settings.count, checklists }
}
