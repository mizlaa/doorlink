/**
 * Checks that the rules in prisma/constraints.sql are in the database.
 * Prisma can't see them, so `prisma migrate diff` says "No difference
 * detected" without them. Only reads. Part of `npm run db:check`.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PrismaClient } from '@prisma/client'

const sql = readFileSync(join(__dirname, '../../prisma/constraints.sql'), 'utf8')
const wanted = [...sql.matchAll(/ADD CONSTRAINT "(\w+)"/g)].map((match) => match[1])

// The same address the migrations use.
const prisma = new PrismaClient({ datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL })

async function main() {
  const rows = await prisma.$queryRaw<Array<{ conname: string }>>`
    SELECT conname FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace AND convalidated AND conname = ANY(${wanted})`
  const found = new Set(rows.map((row) => row.conname))
  const missing = wanted.filter((name) => !found.has(name))
  if (wanted.length === 0) throw new Error('No rules were found in prisma/constraints.sql.')
  if (missing.length > 0) {
    console.error(`Missing database rules: ${missing.join(', ')}\nRun: npm run db:constraints`)
    process.exitCode = 1
    return
  }
  console.log(`All ${wanted.length} database rules are in place.`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
