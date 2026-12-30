import 'server-only'

import { DataSource, OrgType, Role } from '@prisma/client'
import { adminTwoStepMissing, ADMIN_TWO_STEP_MESSAGE } from './admin-access'
import { getSession, type Session } from './auth'
import { prisma } from './prisma'
import { RbacError, requirePermission } from './rbac'
import { isTradeSubscriptionRequiredError, requireTradeSubscription } from './trade-subscription'

/**
 * Who may change what in the product catalogue.
 *
 * Doorlink admins look after all of it. A manufacturer looks after one
 * brand: the one linked to their own organisation. Categories,
 * compatibility links, deleting, and the "verified" labels belong to
 * admins, because each of those speaks for more than one brand or for
 * Doorlink itself.
 */
export interface CatalogueScope {
  admin: boolean
  /** The manufacturer record the person's organisation owns, if any. Not used for admins. */
  brandId: string | null
}

export const OTHER_BRAND_MESSAGE = 'You can only change your own brand and its products.'

export async function catalogueScope(session: Session): Promise<CatalogueScope> {
  if (session.role === Role.ADMIN) return { admin: true, brandId: null }
  if (!session.organizationId) return { admin: false, brandId: null }
  const brand = await prisma.manufacturer.findUnique({
    where: { organizationId: session.organizationId },
    select: { id: true },
  })
  return { admin: false, brandId: brand?.id ?? null }
}

/** For catalogue pages. The admin layout has already sent signed-out people away; anyone else gets the narrowest view. */
export async function currentCatalogueScope(): Promise<CatalogueScope> {
  const session = await getSession()
  return session ? catalogueScope(session) : { admin: false, brandId: null }
}

/** The gate for catalogue actions. Throws RbacError with a message fit to show. */
export async function requireCatalogueEditor(): Promise<CatalogueScope & { session: Session }> {
  const session = requirePermission(await getSession(), 'catalogue:write')
  if (await adminTwoStepMissing(session)) throw new RbacError(ADMIN_TWO_STEP_MESSAGE, 403)
  try {
    await requireTradeSubscription(session)
  } catch (error) {
    if (isTradeSubscriptionRequiredError(error)) throw new RbacError(error.message, 403)
    throw error
  }
  return { ...(await catalogueScope(session)), session }
}

export function mayEditBrand(scope: CatalogueScope, manufacturerId: string): boolean {
  return scope.admin || (scope.brandId !== null && scope.brandId === manufacturerId)
}

/**
 * The source label a save ends up with. Only an admin may choose one: a
 * "verified" label says somebody checked the record, so a manufacturer's
 * own change takes it off until Doorlink has looked again.
 */
export function sourceLabelFor(
  scope: CatalogueScope,
  requested: DataSource | null,
  existing?: DataSource
): DataSource {
  if (scope.admin) return requested ?? existing ?? DataSource.COMMUNITY_SUBMITTED
  return existing === DataSource.DEMO ? DataSource.DEMO : DataSource.COMMUNITY_SUBMITTED
}

/** The manufacturer accounts an admin can link a brand to. */
export async function manufacturerAccounts(): Promise<Array<{ id: string; name: string }>> {
  return prisma.organization.findMany({
    where: { type: OrgType.MANUFACTURER },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  })
}
