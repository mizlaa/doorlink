import 'server-only'

import { OrgType, Prisma } from '@prisma/client'
import type { Session } from '@/lib/auth'
import { BusinessAccessError, requireBusinessRole, type BusinessContext } from '@/lib/business/access'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/rbac'

// The isolation boundary for the inspection engine.
//
// Every client, site, asset and inspection belongs to exactly one
// Organization, and a query that forgets to say which one returns
// another company's customer list. That is not a bug that announces
// itself — the page renders fine, with the wrong data — so the scope is
// not left to each call site to remember.
//
// The rule: reads and writes filter on the value returned by
// `requireInspectionScope`, and there is no code path that takes an
// organizationId from a form, a query string, or a route param. Those
// are all attacker-controlled; the session is not.
//
// Whose register it is follows the same rule as invoices and the calendar:
// the business the person is working in, whether they own it or are on its
// team. A company account's register is its own Organization. A sole trader
// has no Organization, and giving them a membership in one would change
// their business key and orphan their prices, invoices and profile. So
// theirs hangs off a register-only Organization whose id is worked out from
// the business, and which nobody is a member of.

export interface InspectionScope {
  session: Session
  organizationId: string
}

export function inspectionOrganizationId(business: Pick<BusinessContext, 'businessId' | 'key'>): string {
  return business.key.kind === 'organization' ? business.key.id : `biz_${business.businessId}`
}

/** Creates a sole trader's register the first time they add to it, and keeps its name (printed on reports) current. */
async function ensureRegister(business: BusinessContext): Promise<void> {
  if (business.key.kind === 'organization') return
  const id = inspectionOrganizationId(business)
  const existing = await prisma.organization.findUnique({ where: { id }, select: { name: true } })
  if (existing?.name === business.name) return
  try {
    await prisma.organization.upsert({
      where: { id },
      update: { name: business.name },
      create: { id, name: business.name, type: OrgType.TECHNICIAN_COMPANY },
    })
  } catch (error) {
    // Two first requests at once: the other one made it.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return
    throw error
  }
}

/**
 * The register this person may use, or a BusinessAccessError saying why not
 * (signed out, no business, no plan). Everyone in the business can carry out
 * inspections, technicians included.
 */
export async function requireInspectionScope(
  session: Session | null,
  mode: 'read' | 'write' = 'read'
): Promise<InspectionScope> {
  let business: BusinessContext
  try {
    business = await requireBusinessRole(session, 'TECHNICIAN')
  } catch (error) {
    // An admin has no business of their own, but may have been put in an organisation.
    if (
      session?.organizationId &&
      error instanceof BusinessAccessError &&
      error.reason === 'no-business' &&
      can(session.role, mode === 'read' ? 'inspection:read' : 'inspection:write')
    )
      return { session, organizationId: session.organizationId }
    throw error
  }
  if (mode === 'write') await ensureRegister(business)
  return { session: session!, organizationId: inspectionOrganizationId(business) }
}

/** The register they can see, or null when they have none. For pages that work without one. */
export async function readableRegister(session: Session | null): Promise<string | null> {
  try {
    return (await requireInspectionScope(session)).organizationId
  } catch (error) {
    if (error instanceof BusinessAccessError) return null
    throw error
  }
}
