/**
 * Whose inspections and whose saved designs, through the real actions and a
 * real Postgres database: every business that signed up gets its own
 * register, its team shares it, and nobody reaches another company's. A
 * person renames, changes and deletes only their own designs, and a design
 * a company is already working from never changes under them.
 *
 * Runs only with DOORLINK_DB_TESTS=1 (it creates and deletes its own fixtures).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

let current: Session | null = null
vi.mock('next/server', () => ({ after: () => undefined }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined, unstable_cache: (fn: unknown) => fn }))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/lib/auth', () => ({ getSession: async () => current }))

import { AssetType, Role } from '@prisma/client'
import { createAssetAction, createClientAction, createSiteAction, startInspectionAction } from '@/app/inspections/actions'
import type { Session } from '@/lib/auth'
import { businessContexts } from '@/lib/business/access'
import { ensureBusinessProfile } from '@/lib/business/profile'
import { parseDesign } from '@/lib/configurator/design'
import { DESIGNER_START_SPEC } from '@/lib/configurator/options'
import { requireInspectionScope } from '@/lib/inspections/scope'
import { prisma } from '@/lib/prisma'
import { createDesign, deleteDesign, renameDesign, updateDesign } from '@/lib/saved-designs'

const run = process.env.DOORLINK_DB_TESTS === '1'
const tag = `reg${Date.now().toString(36)}`
const who: Record<string, Session> = {}
const orgIds: string[] = []
const profiles: Record<string, string> = {}
let planId = ''

async function person(name: string, role: Role, organizationId: string | null = null): Promise<Session> {
  const u = await prisma.user.create({ data: { email: `${tag}-${name}@example.test`, name: `${name} ${tag}`, role } })
  return (who[name] = { userId: u.id, email: u.email, name: u.name, role, organizationId })
}
const subscribe = (userId: string) =>
  prisma.subscription.create({ data: { userId, planId, status: 'ACTIVE', currentPeriodEnd: new Date(Date.now() + 864e5) } })
const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}
/** Runs an action that moves on when it works, and returns where it went or what it said. */
async function go(session: Session, action: (state: object, data: FormData) => Promise<{ error?: string }>, values: Record<string, string>) {
  current = session
  try {
    return (await action({}, form(values))).error ?? 'stayed'
  } catch (error) {
    return (error as Error).message
  }
}
const param = (url: string, name: string) => new URLSearchParams(url.split('?')[1]).get(name)!

describe.skipIf(!run)('registers and saved designs', () => {
  beforeAll(async () => {
    planId = (await prisma.subscriptionPlan.create({ data: { code: tag, name: tag, interval: 'MONTH', isActive: false } })).id
    await person('soloA', Role.TECHNICIAN)
    await person('soloB', Role.SUPPLIER)
    await person('unpaid', Role.TECHNICIAN)
    await person('helper', Role.CUSTOMER)
    await person('customer', Role.CUSTOMER)
    const org = await prisma.organization.create({ data: { name: `Org ${tag}`, type: 'TECHNICIAN_COMPANY' } })
    orgIds.push(org.id)
    await person('orgOwner', Role.TECHNICIAN, org.id)
    await prisma.organizationMember.create({ data: { organizationId: org.id, userId: who.orgOwner.userId, role: 'OWNER' } })
    for (const name of ['soloA', 'soloB', 'unpaid']) {
      const profile = await ensureBusinessProfile({ kind: 'user', id: who[name].userId })
      profiles[name] = profile.id
      orgIds.push(`biz_${profile.id}`)
    }
    await ensureBusinessProfile({ kind: 'organization', id: org.id })
    for (const name of ['soloA', 'soloB', 'orgOwner']) await subscribe(who[name].userId)
    await prisma.businessMember.create({ data: { businessId: profiles.soloA, userId: who.helper.userId, role: 'TECHNICIAN', status: 'ACTIVE' } })
  }, 60_000)

  afterAll(async () => {
    const ids = Object.values(who).map((s) => s.userId)
    await prisma.inspection.deleteMany({ where: { organizationId: { in: orgIds } } })
    await prisma.serviceRequest.deleteMany({ where: { customerId: { in: ids } } })
    await prisma.doorConfiguration.deleteMany({ where: { name: { contains: tag } } })
    await prisma.businessProfile.deleteMany({ where: { businessKey: { in: [...ids.map((id) => `u_${id}`), ...orgIds.map((id) => `o_${id}`)] } } })
    await prisma.organization.deleteMany({ where: { id: { in: orgIds } } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
    await prisma.subscriptionPlan.deleteMany({ where: { id: planId } })
    await prisma.$disconnect()
  }, 60_000)

  it('gives a sole trader a register without changing which business they are', async () => {
    const before = (await businessContexts(who.soloA))[0].key
    const scope = await requireInspectionScope(who.soloA, 'write')
    expect(scope.organizationId).toBe(`biz_${profiles.soloA}`)
    expect(await prisma.organization.count({ where: { id: scope.organizationId } })).toBe(1)
    expect((await businessContexts(who.soloA))[0].key).toEqual(before)
    expect(await prisma.organizationMember.count({ where: { userId: who.soloA.userId } })).toBe(0)
  })

  it('uses the company’s own register for a company, and the owner’s for the team', async () => {
    expect((await requireInspectionScope(who.orgOwner)).organizationId).toBe(orgIds[0])
    expect((await requireInspectionScope(who.helper)).organizationId).toBe(`biz_${profiles.soloA}`)
  })

  it('turns away customers, visitors and businesses with no plan', async () => {
    await expect(requireInspectionScope(null)).rejects.toMatchObject({ reason: 'signed-out' })
    await expect(requireInspectionScope(who.customer)).rejects.toMatchObject({ reason: 'no-business' })
    await expect(requireInspectionScope(who.unpaid)).rejects.toMatchObject({ reason: 'subscription' })
    expect(await prisma.organization.count({ where: { id: `biz_${profiles.unpaid}` } })).toBe(0)
  })

  it('lets a team member do a whole set-up, and stops another business at every step', async () => {
    const client = param(await go(who.helper, createClientAction, { name: `Client ${tag}` }), 'clientId')
    expect(await go(who.soloB, createSiteAction, { clientId: client, name: 'Sneaky' })).toBe('Customer not found.')
    expect(await go(who.helper, createSiteAction, { clientId: client, name: 'Shop', state: 'Victoria' })).toContain('state')
    expect(await go(who.helper, createSiteAction, { clientId: client, name: 'Shop', postcode: '99' })).toContain('four digits')

    const site = param(await go(who.helper, createSiteAction, { clientId: client, name: 'Shop', state: 'VIC', postcode: '3220' }), 'siteId')
    const door = { siteId: site, name: 'Front shutter', assetType: AssetType.ROLLER_SHUTTER }
    expect(await go(who.soloB, createAssetAction, door)).toBe('Site not found.')
    const asset = param(await go(who.helper, createAssetAction, door), 'assetId')
    expect(await go(who.soloB, startInspectionAction, { assetId: asset, templateId: 'any', inspectionType: 'x' })).toBe('Asset not found.')

    // The owner sees what their helper added.
    const owner = await requireInspectionScope(who.soloA)
    expect(await prisma.asset.count({ where: { id: asset, organizationId: owner.organizationId } })).toBe(1)
    const other = await requireInspectionScope(who.soloB)
    expect(await prisma.asset.count({ where: { organizationId: other.organizationId } })).toBe(0)
  })

  it('renames, updates and deletes only your own design', async () => {
    const mine = who.customer.userId
    const design = parseDesign(DESIGNER_START_SPEC)
    const saved = await createDesign(mine, `First ${tag}`, design)
    expect(await renameDesign(who.helper.userId, saved.id, 'x')).toBe(false)
    expect(await updateDesign(who.helper.userId, saved.id, 'x', design)).toBeNull()
    expect(await deleteDesign(who.helper.userId, saved.id)).toBe(false)

    expect(await renameDesign(mine, saved.id, `Second ${tag}`)).toBe(true)
    expect(await updateDesign(mine, saved.id, `Third ${tag}`, { ...design, widthMm: 3000 })).toEqual({ id: saved.id, name: `Third ${tag}` })
    const row = await prisma.doorConfiguration.findUniqueOrThrow({ where: { id: saved.id } })
    expect(parseDesign(row.spec).widthMm).toBe(3000)
    expect(await deleteDesign(mine, saved.id)).toBe(true)
    expect(await prisma.doorConfiguration.count({ where: { id: saved.id } })).toBe(0)
  })

  it('never changes a design a company was sent', async () => {
    const mine = who.customer.userId
    const design = { ...parseDesign(DESIGNER_START_SPEC), widthMm: 4000 }
    const sent = await createDesign(mine, `Sent ${tag}`, design)
    await prisma.serviceRequest.create({
      data: {
        reference: `${tag}-REQ`, customerId: mine, contactName: 'C', contactPhone: '0400000000', contactEmail: 'c@example.test',
        addressLine: '1 Test St', suburb: 'Geelong', state: 'VIC', postcode: '3220', designId: sent.id, spec: { ...design },
        product: 'GARAGE_DOOR', widthMm: 4000, heightMm: 2100, idempotencyKey: `${tag}-request-key`,
      },
    })
    const copy = await updateDesign(mine, sent.id, `Changed ${tag}`, { ...design, widthMm: 3000 })
    expect(copy!.id).not.toBe(sent.id)
    const kept = await prisma.doorConfiguration.findUniqueOrThrow({ where: { id: sent.id } })
    expect(kept.userId).toBeNull()
    expect(parseDesign(kept.spec).widthMm).toBe(4000)
    expect(await prisma.doorConfiguration.count({ where: { userId: mine, name: { contains: tag } } })).toBe(1)
    expect((await prisma.serviceRequest.findUniqueOrThrow({ where: { reference: `${tag}-REQ` } })).designId).toBe(sent.id)
  })
})
