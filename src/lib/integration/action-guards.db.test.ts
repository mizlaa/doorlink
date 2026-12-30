/**
 * The rules the server actions enforce, run through the real actions
 * against a real Postgres database: who may change a job, a catalogue
 * brand or an admin setting, that a quote is accepted only at the price
 * shown, and that the compliance pack opens only for a payment Stripe
 * confirmed.
 *
 * Runs only with DOORLINK_DB_TESTS=1 (it creates and deletes its own fixtures).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

let current: Session | null = null
vi.mock('next/server', () => ({ after: (task: unknown) => void (typeof task === 'function' ? (task as () => unknown)() : task) }))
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
// The paywall has its own tests; these are about who owns what.
vi.mock('@/lib/trade-subscription', async (original) => ({ ...(await original<object>()), requireTradeSubscription: async () => undefined }))

import { JobStatus, Role } from '@prisma/client'
import type { Session } from '@/lib/auth'
import { decideDisputeAction } from '@/app/admin/disputes/actions'
import { submitQuoteAction } from '@/app/leads/actions'
import { setBusinessStatusAction } from '@/app/admin/businesses/actions'
import { createCategoryAction } from '@/app/admin/categories/actions'
import { createManufacturerAction, deleteManufacturerAction, updateManufacturerAction } from '@/app/admin/manufacturers/actions'
import { createModelAction, updateModelAction } from '@/app/admin/models/actions'
import { confirmBookingAction, declineBookingAction } from '@/app/jobs/[id]/flow-actions'
import { transitionJobAction } from '@/app/jobs/actions'
import { updateCredentialsAction } from '@/app/my-profile/actions'
import { ensureBusinessProfile } from '@/lib/business/profile'
import { businessContexts, mayRefundJob, resolveJobActor } from '@/lib/business/access'
import { applyComplianceRefund, completeCompliancePurchase, startCompliancePurchase } from '@/lib/compliance/purchase'
import { complianceAccess } from '@/lib/compliance/entitlement'
import type { AcceptedDocument } from '@/lib/legal/acceptance'
import { QUOTER_UNAVAILABLE } from '@/lib/business/quoting'
import { acceptQuote, openLeadsFor, QUOTE_CHANGED_MESSAGE } from '@/lib/marketplace'
import { prisma } from '@/lib/prisma'

const ACCEPTED: AcceptedDocument[] = [{ document: 'providers', version: 'test', context: 'compliance-pack' }]
const run = process.env.DOORLINK_DB_TESTS === '1'
const tag = `act${Date.now().toString(36)}`
const who: Record<string, Session> = {}
const orgIds: string[] = []
let businessId = ''

async function person(name: string, role: Role, organizationId: string | null = null): Promise<Session> {
  const u = await prisma.user.create({ data: { email: `${tag}-${name}@example.test`, name: `${name} ${tag}`, role } })
  return (who[name] = { userId: u.id, email: u.email, name: u.name, role, organizationId })
}

const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

const job = (name: string, status: JobStatus) =>
  prisma.job.create({
    data: { reference: `${tag}-${name}`, description: 'Test door', status, businessId, customerId: who.customer.userId, workerId: who.owner.userId },
  })

describe.skipIf(!run)('server action rules', () => {
  beforeAll(async () => {
    await person('owner', Role.TECHNICIAN)
    await person('manager', Role.TECHNICIAN)
    await person('tech', Role.TECHNICIAN)
    await person('customer', Role.CUSTOMER)
    await person('admin', Role.ADMIN)
    for (const name of ['makerA', 'makerB']) {
      const org = await prisma.organization.create({ data: { name: `${name} ${tag}`, type: 'MANUFACTURER' } })
      orgIds.push(org.id)
      await person(name, Role.MANUFACTURER, org.id)
    }
    await ensureBusinessProfile({ kind: 'user', id: who.owner.userId })
    businessId = (await businessContexts(who.owner))[0].businessId
    await prisma.businessProfile.update({ where: { id: businessId }, data: { timezone: 'Australia/Perth', status: 'APPROVED' } })
    await prisma.businessMember.createMany({
      data: [
        { businessId, userId: who.manager.userId, role: 'MANAGER', status: 'ACTIVE' },
        { businessId, userId: who.tech.userId, role: 'TECHNICIAN', status: 'ACTIVE' },
      ],
    })
  }, 60_000)

  beforeEach(() => {
    current = null
    vi.unstubAllEnvs()
  })

  afterAll(async () => {
    const ids = Object.values(who).map((s) => s.userId)
    await prisma.model.deleteMany({ where: { name: { contains: tag } } })
    await prisma.manufacturer.deleteMany({ where: { name: { contains: tag } } })
    await prisma.category.deleteMany({ where: { name: { contains: tag } } })
    await prisma.job.deleteMany({ where: { reference: { startsWith: tag } } })
    await prisma.lead.deleteMany({ where: { reference: { startsWith: tag } } })
    await prisma.businessProfile.deleteMany({ where: { id: businessId } })
    await prisma.organization.deleteMany({ where: { id: { in: orgIds } } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
    await prisma.$disconnect()
  }, 60_000)

  it('a technician on the job can start it, but not price, decline or cancel it', async () => {
    const booked = await job('T1', JobStatus.SCHEDULED)
    const request = await job('T2', JobStatus.REQUESTED)
    const at = new Date(Date.now() + 86_400_000)
    await prisma.appointment.createMany({
      data: [booked, request].map((j, i) => ({ reference: `${tag}-${j.id}`, timezone: 'Australia/Perth', businessId, jobId: j.id, technicianId: who.tech.userId, title: 'Visit', kind: 'INSTALL' as const, startsAt: new Date(at.getTime() + i * 3_600_000), endsAt: new Date(at.getTime() + (i + 1) * 3_600_000) })),
    })
    expect(await resolveJobActor(booked, who.tech)).toBe('technician')

    current = who.tech
    expect((await transitionJobAction({}, form({ jobId: booked.id, toStatus: 'CANCELLED', note: 'No' }))).error).toMatch(/owner or a manager/)
    expect((await confirmBookingAction({}, form({ jobId: request.id, mode: 'as-quoted' }))).error).toMatch(/owner or a manager/)
    expect((await declineBookingAction({}, form({ jobId: request.id, reason: 'Too far' }))).error).toMatch(/owner or a manager/)
    expect((await prisma.job.findUniqueOrThrow({ where: { id: request.id } })).status).toBe('REQUESTED')

    expect(await transitionJobAction({}, form({ jobId: booked.id, toStatus: 'IN_PROGRESS' }))).toEqual({ ok: true })
  })

  it('only the owner may do what refunds a customer', async () => {
    const j = await job('R1', JobStatus.SCHEDULED)
    expect(await mayRefundJob(j, who.owner, 'worker')).toBe(true)
    expect(await mayRefundJob(j, who.manager, 'worker')).toBe(false)
    expect(await mayRefundJob(j, who.tech, 'technician')).toBe(false)
  })

  it('a job time is kept in the business’s time zone, and a bad one is refused kindly', async () => {
    const j = await job('Z1', JobStatus.ACCEPTED)
    current = who.owner
    const year = new Date().getFullYear() + 2
    expect(await transitionJobAction({}, form({ jobId: j.id, toStatus: 'SCHEDULED', scheduledAt: 'not a date' }))).toEqual({ error: 'Pick a valid date and time.' })
    expect(await transitionJobAction({}, form({ jobId: j.id, toStatus: 'SCHEDULED', scheduledAt: `${year}-01-11T09:00` }))).toEqual({ ok: true })
    expect((await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).scheduledAt?.toISOString()).toBe(`${year}-01-11T01:00:00.000Z`)
  })

  it('signed-out presses come back as a message, not a crash', async () => {
    const j = await job('S1', JobStatus.REQUESTED)
    expect((await confirmBookingAction({}, form({ jobId: j.id, mode: 'as-quoted' }))).error).toMatch(/sign/i)
    await expect(setBusinessStatusAction(form({ businessKey: 'x', status: 'SUSPENDED' }))).rejects.toThrow('REDIRECT /sign-in')
  })

  it('a manufacturer changes only their own brand', async () => {
    current = who.makerA
    await expect(createManufacturerAction({}, form({ name: `Brand A ${tag}`, dataSource: 'MANUFACTURER_VERIFIED' }))).rejects.toThrow('REDIRECT /admin/manufacturers')
    const brandA = await prisma.manufacturer.findFirstOrThrow({ where: { name: `Brand A ${tag}` } })
    expect(brandA.organizationId).toBe(who.makerA.organizationId)
    expect(brandA.dataSource).toBe('COMMUNITY_SUBMITTED')
    expect((await createManufacturerAction({}, form({ name: `Second ${tag}` }))).error).toMatch(/already has a brand/)

    expect((await createCategoryAction({}, form({ name: `Cat ${tag}`, slug: `${tag}-cat` }))).error).toBeTruthy()
    expect((await deleteManufacturerAction({}, form({ id: brandA.id }))).error).toBeTruthy()

    const category = await prisma.category.create({ data: { name: `Cat ${tag}`, slug: `${tag}-cat` } })
    const model = { manufacturerId: brandA.id, categoryId: category.id, name: `Door ${tag}`, modelCode: 'X1', dataSource: 'ADMIN_VERIFIED' }
    await expect(createModelAction({}, form(model))).rejects.toThrow('REDIRECT')
    const saved = await prisma.model.findFirstOrThrow({ where: { name: `Door ${tag}` } })
    expect(saved.dataSource).toBe('COMMUNITY_SUBMITTED')

    current = who.makerB
    await expect(createManufacturerAction({}, form({ name: `Brand B ${tag}` }))).rejects.toThrow('REDIRECT')
    const brandB = await prisma.manufacturer.findFirstOrThrow({ where: { name: `Brand B ${tag}` } })
    expect((await updateManufacturerAction(brandA.id, {}, form({ name: `Taken ${tag}` }))).error).toMatch(/only change your own brand/)
    expect((await createModelAction({}, form(model))).error).toMatch(/only change your own brand/)
    // Moving someone else's product into their own brand is refused too.
    expect((await updateModelAction(saved.id, {}, form({ ...model, manufacturerId: brandB.id }))).error).toMatch(/only change your own brand/)
    // A brand can't be attached to another company's account from the form.
    await expect(updateManufacturerAction(brandB.id, {}, form({ name: `Brand B ${tag}`, organizationId: '' }))).rejects.toThrow('REDIRECT')
    expect((await prisma.manufacturer.findUniqueOrThrow({ where: { id: brandB.id } })).organizationId).toBe(who.makerB.organizationId)
  })

  it('an admin without two-step sign-in can’t use an admin action where it is required', async () => {
    current = who.admin
    vi.stubEnv('MFA_REQUIRE_ADMIN', '1')
    expect((await createCategoryAction({}, form({ name: `Nope ${tag}` }))).error).toMatch(/two-step/)
    await expect(setBusinessStatusAction(form({ businessKey: 'x', status: 'SUSPENDED' }))).rejects.toThrow('REDIRECT /account/security')
    await prisma.mfaCredential.create({ data: { userId: who.admin.userId, secretEnc: 'x', confirmedAt: new Date() } })
    await expect(createCategoryAction({}, form({ name: `Yes ${tag}` }))).rejects.toThrow('REDIRECT /admin/categories')
  })

  it('a quote is accepted only at the price the customer was shown', async () => {
    const lead = await prisma.lead.create({ data: { reference: `${tag}-L`, customerId: who.customer.userId, name: 'C', email: `${tag}-customer@example.test`, title: 'Door', message: 'New door', postcode: '2000', status: 'QUOTED' } })
    const quote = await prisma.quote.create({ data: { leadId: lead.id, workerId: who.owner.userId, amountCents: 150_000, message: 'All in' } })
    expect(await acceptQuote(quote.id, who.customer.userId, 120_000, [])).toEqual({ error: QUOTE_CHANGED_MESSAGE })
    expect((await prisma.quote.findUniqueOrThrow({ where: { id: quote.id } })).status).toBe('PENDING')
    const accepted = await acceptQuote(quote.id, who.customer.userId, 150_000, [])
    expect('error' in accepted).toBe(false)
    await prisma.job.deleteMany({ where: { leadId: lead.id } })
  })

  it('a job posted without an account is on the board, and your own is not', async () => {
    const lead = (name: string, customerId: string | null) =>
      prisma.lead.create({ data: { reference: `${tag}-${name}`, customerId, name: 'G', email: `${tag}-guest@example.test`, title: 'Door', message: 'New door', postcode: '2000', status: 'OPEN_FOR_QUOTES' } })
    await lead('GUEST', null)
    await lead('OWN', who.owner.userId)
    await lead('OTHER', who.customer.userId)
    const seen = await prisma.lead.findMany({ where: { ...openLeadsFor(who.owner.userId), reference: { in: ['GUEST', 'OWN', 'OTHER'].map((n) => `${tag}-${n}`) } } })
    expect(seen.map((l) => l.reference).sort()).toEqual([`${tag}-GUEST`, `${tag}-OTHER`])
  })

  it('only an approved business can quote, or be hired on a quote it sent before', async () => {
    const setStatus = (status: 'PENDING' | 'APPROVED' | 'SUSPENDED') => prisma.businessProfile.update({ where: { id: businessId }, data: { status } })
    const lead = await prisma.lead.create({ data: { reference: `${tag}-P`, customerId: who.customer.userId, name: 'C', email: `${tag}-customer@example.test`, title: 'Door', message: 'New door', postcode: '2000', status: 'OPEN_FOR_QUOTES' } })
    const values = { leadId: lead.id, amount: '900', message: 'Supply and fit a new door.' }
    current = who.owner
    try {
      await setStatus('PENDING')
      expect((await submitQuoteAction({}, form(values))).error).toMatch(/still checking your business/)
      await setStatus('SUSPENDED')
      expect((await submitQuoteAction({}, form(values))).error).toMatch(/Your profile is paused/)
      expect(await prisma.quote.count({ where: { leadId: lead.id } })).toBe(0)

      await setStatus('APPROVED')
      expect((await submitQuoteAction({}, form(values))).error).toBeUndefined()
      const quote = await prisma.quote.findFirstOrThrow({ where: { leadId: lead.id } })
      await setStatus('SUSPENDED')
      expect(await acceptQuote(quote.id, who.customer.userId, quote.amountCents, [])).toEqual({ error: QUOTER_UNAVAILABLE })
      expect(await prisma.job.count({ where: { leadId: lead.id } })).toBe(0)
    } finally {
      await setStatus('APPROVED')
    }
  })

  it('deciding a problem closes the job’s visits with it', async () => {
    const start = Date.now() + 30 * 86_400_000
    for (const [i, outcome] of (['CANCELLED', 'COMPLETED'] as const).entries()) {
      const j = await job(`D-${outcome}`, JobStatus.DISPUTED)
      const dispute = await prisma.dispute.create({ data: { jobId: j.id, raisedById: who.customer.userId, reason: 'Not right' } })
      await prisma.appointment.create({ data: { reference: `${tag}-D${i}`, timezone: 'Australia/Perth', businessId, jobId: j.id, title: 'Visit', kind: 'INSTALL', startsAt: new Date(start + i * 7_200_000), endsAt: new Date(start + i * 7_200_000 + 3_600_000) } })
      current = who.admin
      await decideDisputeAction({}, form({ disputeId: dispute.id, decision: 'RESOLVED', jobOutcome: outcome, resolution: 'Looked at the photos and spoke to both sides.' })).catch((error: Error) => {
        if (!error.message.startsWith('REDIRECT')) throw error
      })
      expect((await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).status).toBe(outcome)
      expect((await prisma.appointment.findFirstOrThrow({ where: { jobId: j.id } })).status).toBe('CANCELLED')
    }
  })

  it('changing a checked licence takes the badge off and queues a new check', async () => {
    const details = { licenceNumber: 'L-1', insurerName: 'Acme', insurancePolicyNumber: 'P1', insuranceExpiresAt: '2030-06-30' }
    await prisma.technicianProfile.upsert({
      where: { userId: who.owner.userId },
      update: {},
      create: { userId: who.owner.userId },
    })
    await prisma.technicianProfile.update({
      where: { userId: who.owner.userId },
      data: { businessName: 'N', businessPhone: '1', abn: '1', baseSuburb: 'S', baseState: 'NSW', verificationStatus: 'VERIFIED', verified: true, verifiedAt: new Date(), ...details, insuranceExpiresAt: new Date('2030-06-30') },
    })
    current = who.owner
    expect(await updateCredentialsAction({}, form(details))).toEqual({ ok: true })
    expect(await updateCredentialsAction({}, form({ ...details, insuranceExpiresAt: '2030-02-31' }))).toEqual({ error: 'Pick a valid expiry date.' })
    expect((await updateCredentialsAction({}, form({ ...details, licenceNumber: 'L-2' }))).notice).toMatch(/check your new details/)
    expect(await prisma.technicianProfile.findUniqueOrThrow({ where: { userId: who.owner.userId } })).toMatchObject({ verificationStatus: 'SUBMITTED', verified: false, verifiedAt: null })
  })

  describe('buying the compliance pack', () => {
    type Session = Parameters<typeof completeCompliancePurchase>[0]
    const sessions = new Map<string, { status: 'open' | 'complete' | 'expired'; url: string; amount: number; metadata: Record<string, string> }>()
    const keys = new Map<string, string>()
    const provider: Parameters<typeof startCompliancePurchase>[2] = {
      async createCompliancePackCheckout(request) {
        const known = keys.get(request.idempotencyKey)
        const id = known ?? `cs_${tag}_${sessions.size + 1}`
        keys.set(request.idempotencyKey, id)
        if (!known) sessions.set(id, { status: 'open', url: `https://pay.test/${id}`, amount: request.amountCents, metadata: { kind: 'compliance_pack', purchaseId: request.purchaseId, userId: request.userId } })
        return { url: sessions.get(id)!.url, providerSessionId: id }
      },
      async readCheckout(id) {
        const s = sessions.get(id)!
        return { status: s.status, url: s.url, payload: event(id) }
      },
      async expireCheckout(id) {
        sessions.get(id)!.status = 'expired'
      },
    }
    const event = (id: string, change: object = {}) => {
      const s = sessions.get(id)!
      return { id, payment_status: s.status === 'complete' ? 'paid' : 'unpaid', amount_total: s.amount, currency: 'aud', metadata: s.metadata, payment_intent: `pi_${id}`, ...change } as unknown as Session
    }
    const buy = (cents: number) => startCompliancePurchase(who.customer, cents, provider, 'https://site.test', ACCEPTED)
    const rows = () => prisma.compliancePackPurchase.findMany({ where: { userId: who.customer.userId }, orderBy: { createdAt: 'asc' } })

    it('reuses one pending purchase and opens the pack only for the right payment, once', async () => {
      const [a, b] = await Promise.all([buy(2999), buy(2999)])
      expect(a).toEqual(b)
      expect(await buy(2999)).toEqual(a)
      expect(await rows()).toHaveLength(1)
      // What they agreed to is on record against the purchase before they pay.
      const agreed = await prisma.legalAcceptance.findFirst({ where: { userId: who.customer.userId, context: 'compliance-pack' } })
      expect(agreed).toMatchObject({ document: 'providers', contextRef: (await rows())[0].id })
      expect((await complianceAccess(who.customer.userId)).granted).toBe(false)

      // The price goes up: the old checkout is closed and a new one opened.
      const dearer = await buy(3999)
      expect(dearer).not.toEqual(a)
      const [first, second] = await rows()
      expect(first.status).toBe('CANCELLED')
      expect(sessions.get(first.providerIntentId!)!.status).toBe('expired')

      const id = second.providerIntentId!
      await completeCompliancePurchase(event(id))
      await completeCompliancePurchase(event(id, { payment_status: 'paid', amount_total: 1 }))
      await completeCompliancePurchase(event(id, { payment_status: 'paid', currency: 'usd' }))
      expect((await complianceAccess(who.customer.userId)).granted).toBe(false)

      sessions.get(id)!.status = 'complete'
      await completeCompliancePurchase(event(id))
      const paid = (await rows())[1]
      expect(paid).toMatchObject({ status: 'PAID', providerIntentId: `pi_${id}` })
      await completeCompliancePurchase(event(id))
      expect((await rows())[1].purchasedAt).toEqual(paid.purchasedAt)
      expect(await buy(3999)).toEqual({ kind: 'owned' })

      await applyComplianceRefund(`pi_${id}`, 1000)
      expect((await complianceAccess(who.customer.userId)).granted).toBe(true)
      await applyComplianceRefund(`pi_${id}`, 3999)
      expect((await complianceAccess(who.customer.userId)).granted).toBe(false)
      // A late repeat of the paid notice doesn't reopen a refunded pack.
      await completeCompliancePurchase(event(id))
      expect((await complianceAccess(who.customer.userId)).granted).toBe(false)
    })

    it('someone who already paid isn’t asked to pay again when the notice is late', async () => {
      const buyer = who.manager
      const first = await startCompliancePurchase(buyer, 2999, provider, 'https://site.test', ACCEPTED)
      expect(first.kind).toBe('checkout')
      const row = await prisma.compliancePackPurchase.findFirstOrThrow({ where: { userId: buyer.userId } })
      sessions.get(row.providerIntentId!)!.status = 'complete'
      expect(await startCompliancePurchase(buyer, 2999, provider, 'https://site.test', ACCEPTED)).toEqual({ kind: 'owned' })
    })
  })
})
