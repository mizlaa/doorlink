/**
 * Adds the rows Doorlink can't do without (services, trade plan, fee rate,
 * inspection checklists) when they are missing. Changes nothing that is
 * there. Part of `npm run db:deploy`; on its own: npm run db:reference
 */
import { PrismaClient } from '@prisma/client'
import { installReferenceData } from '../../src/lib/reference-data'

// The same address the migrations use, so a deploy can't change one database and fill another.
const prisma = new PrismaClient({ datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL })

installReferenceData(prisma)
  .then((added) =>
    console.log(
      `Needed rows are in place. Added now: ${added.categories} services, ${added.plans} plans, ${added.settings} settings, ${added.checklists} checklists.`
    )
  )
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
