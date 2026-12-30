/**
 * Puts the wording, order and price of the services and plans back to what
 * src/lib/reference-data.ts says, after that file changes. New installs don't
 * need it: `npm run db:deploy` and `npm run db:seed` add these rows themselves.
 *
 * Run with: npx tsx scripts/seed-marketplace.ts
 *
 * This is configuration, not demo content — these rows are what the
 * product actually offers, so they are upserted (safe to re-run) and
 * live outside prisma/seed.ts, which fabricates example catalogue data.
 */
import { PrismaClient } from '@prisma/client'
import { installReferenceData, PLANS, SERVICE_CATEGORIES } from '../src/lib/reference-data'

const prisma = new PrismaClient()

async function main() {
  for (const [index, category] of SERVICE_CATEGORIES.entries()) {
    await prisma.serviceCategory.upsert({
      where: { slug: category.slug },
      update: { name: category.name, description: category.description, sortOrder: index },
      create: { ...category, sortOrder: index },
    })
  }
  console.log(`  ✓ ${SERVICE_CATEGORIES.length} service categories`)

  for (const plan of PLANS) {
    await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        description: plan.description,
        interval: plan.interval,
        priceCents: plan.priceCents,
        sortOrder: plan.sortOrder,
        isActive: plan.isActive,
      },
      create: { ...plan, currency: 'AUD' },
    })
  }
  console.log(`  ✓ ${PLANS.length} subscription plans (monthly trade plan at $9.99 AUD)`)

  // Everything else is only added when missing: this must never reset a fee an admin has changed.
  await installReferenceData(prisma)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
