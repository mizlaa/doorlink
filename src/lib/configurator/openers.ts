import 'server-only'

import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { firstNumber } from '@/lib/motors/specs'

/** A garage door opener that publishes its drive and the door weight it is rated for. */
export interface OpenerCandidate {
  id: string
  name: string
  /** Matches the designer's opener option: 'belt', 'chain' or 'direct'. */
  drive: string
  maxDoorKg: number
}

/** Catalogue openers with a published rating. Demo entries aren't real products, so they are never suggested. */
export async function loadOpeners(): Promise<OpenerCandidate[]> {
  try {
    const models = await prisma.model.findMany({
      where: { dataSource: { not: 'DEMO' }, category: { slug: 'garage-door-openers' }, specs: { some: { label: 'Drive type' } } },
      select: { id: true, modelCode: true, manufacturer: { select: { name: true } }, specs: { select: { label: true, value: true } } },
    })
    return models.flatMap((model) => {
      const value = (label: string) => model.specs.find((row) => row.label === label)?.value ?? ''
      const drive = ['belt', 'chain', 'direct'].find((kind) => value('Drive type').toLowerCase().includes(kind))
      const maxDoorKg = firstNumber(value('Max door weight'))
      return drive && maxDoorKg ? [{ id: model.id, name: `${model.manufacturer.name} ${model.modelCode}`, drive, maxDoorKg }] : []
    })
  } catch (error) {
    if (isDatabaseUnreachable(error)) return []
    throw error
  }
}
