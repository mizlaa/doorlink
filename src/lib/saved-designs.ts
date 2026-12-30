import 'server-only'

import type { Prisma } from '@prisma/client'
import type { Design } from '@/lib/configurator/design'
import { prisma } from '@/lib/prisma'
import { makeReference } from '@/lib/reference'

/**
 * A person's own saved designs.
 *
 * A design that went out with a measure request or a job is what the
 * company is working from, so it is never changed or removed. Editing it
 * gives the person a new copy, and deleting it only takes it off their list.
 */

const json = (design: Design) => design as unknown as Prisma.InputJsonValue
const UNSENT = { jobs: { none: {} }, serviceRequests: { none: {} } } satisfies Prisma.DoorConfigurationWhereInput

type Client = Prisma.TransactionClient | typeof prisma

export function createDesign(userId: string, name: string, design: Design, db: Client = prisma) {
  return db.doorConfiguration.create({
    data: { userId, name, spec: json(design), shareSlug: makeReference('CFG').toLowerCase() },
    select: { id: true, name: true },
  })
}

/** Null when it isn't theirs, or has been deleted. */
export async function updateDesign(userId: string, id: string, name: string, design: Design): Promise<{ id: string; name: string } | null> {
  return prisma.$transaction(async (tx) => {
    const changed = await tx.doorConfiguration.updateMany({ where: { id, userId, ...UNSENT }, data: { name, spec: json(design) } })
    if (changed.count > 0) return { id, name }
    const released = await tx.doorConfiguration.updateMany({ where: { id, userId }, data: { userId: null } })
    return released.count > 0 ? createDesign(userId, name, design, tx) : null
  })
}

export async function renameDesign(userId: string, id: string, name: string): Promise<boolean> {
  return (await prisma.doorConfiguration.updateMany({ where: { id, userId }, data: { name } })).count > 0
}

export async function deleteDesign(userId: string, id: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const gone = await tx.doorConfiguration.deleteMany({ where: { id, userId, ...UNSENT } })
    if (gone.count > 0) return true
    return (await tx.doorConfiguration.updateMany({ where: { id, userId }, data: { userId: null } })).count > 0
  })
}
