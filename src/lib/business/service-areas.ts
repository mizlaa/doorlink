import 'server-only'

import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { formatRange } from './coverage'

/**
 * The postcodes a technician's public page and the search use: their
 * business's own list, set under Profile and postcodes, or the older list on
 * the trade profile when the business has none.
 */
export async function serviceAreaLabels(userId: string): Promise<string[]> {
  const membership = await prisma.organizationMember.findFirst({ where: { userId }, select: { organizationId: true } })
  const ranges = await prisma.businessServiceArea.findMany({
    where: { profile: membership ? { organizationId: membership.organizationId } : { userId } },
    orderBy: { fromPostcode: 'asc' },
    select: { fromPostcode: true, toPostcode: true },
  })
  if (ranges.length > 0) return ranges.map(formatRange)
  const older = await prisma.workerServiceArea.findMany({
    where: { worker: { userId } },
    orderBy: { postcode: 'asc' },
    select: { suburb: true, postcode: true },
  })
  return older.map((area) => [area.suburb, area.postcode].filter(Boolean).join(' '))
}

/** Trade profiles whose business covers a postcode. Null when the search isn't a postcode. */
export function coversPostcodeWhere(q: string): Prisma.TechnicianProfileWhereInput | null {
  if (!/^\d{4}$/.test(q)) return null
  // Postcodes are always four digits, so comparing them as text is comparing them as numbers.
  const covers = { serviceAreas: { some: { fromPostcode: { lte: q }, toPostcode: { gte: q } } } }
  return {
    user: {
      is: {
        OR: [
          { memberships: { none: {} }, businessProfile: { is: covers } },
          { memberships: { some: { organization: { businessProfile: { is: covers } } } } },
        ],
      },
    },
  }
}
