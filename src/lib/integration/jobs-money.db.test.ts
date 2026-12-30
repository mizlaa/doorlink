/**
 * A job from price to invoice, through the real server actions and a real
 * Postgres database: an invoice is only ever for the job it was opened
 * from, a business that isn't registered for GST never quotes any, a
 * job's time is its visit in the calendar, and sending a form twice makes
 * one record.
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
// The paywall has its own tests; these are about prices, jobs and invoices.
vi.mock('@/lib/trade-subscription', async (original) => ({
  ...(await original<object>()),
  requireTradeSubscription: async () => undefined,
  tradeSubscriptionAccess: async () => ({ allowed: true }),
}))
vi.mock('@/lib/pricing/business', async (original) => ({ ...(await original<object>()), businessIsSubscribed: async () => true }))

import { JobStatus, Role, type Prisma } from '@prisma/client'
import type { Session } from '@/lib/auth'
import { bookAction } from '@/app/business/calendar/actions'
import { startInvoiceAction } from '@/app/business/invoices/actions'
import { createClientAction } from '@/app/inspections/actions'
import { acceptAndPayAction, confirmBookingAction, setPriceAction } from '@/app/jobs/[id]/flow-actions'
import { transitionJobAction } from '@/app/jobs/actions'
import { saveRuleAction } from '@/app/pricing/actions'
import { answerGstAction } from '@/app/pricing/gst-actions'
import { bookQuoteAction } from '@/app/quotes/[reference]/actions'
import { acceptMeasureRequest, ChooseCompaniesError, createMeasureRequest, measureCompanies, readMeasureForm } from '@/lib/requests/measure'
import { ACCEPTANCE_FIELD, VERSIONS_FIELD, documentsFor, versionStamp } from '@/lib/legal/acceptance'
import { ensureBusinessProfile } from '@/lib/business/profile'
import { businessContexts, type BusinessContext } from '@/lib/business/access'
import { DEFAULT_SPEC } from '@/lib/configurator/options'
import { createDraft, InvoiceError, issueInvoice, loadInvoice } from '@/lib/invoices/service'
import { compareQuotes } from '@/lib/pricing/compare'
import { localCompanies } from '@/lib/pricing/local'
import { requestFromSpec } from '@/lib/pricing/products'
import { prisma } from '@/lib/prisma'

const run = process.env.DOORLINK_DB_TESTS === '1'
const tag = `mny${Date.now().toString(36)}`
// Christmas Island: no demo business covers it, so only ours answers.
const POSTCODE = '6798'
const who: Record<string, Session> = {}
let context: BusinessContext
let keyCount = 0
const submissionKey = () => `${tag}-key-000000-${keyCount++}`

async function person(name: string, role: Role): Promise<Session> {
  const u = await prisma.user.create({ data: { email: `${tag}-${name}@example.test`, name: `${name} ${tag}`, role } })
  return (who[name] = { userId: u.id, email: u.email, name: u.name, role, organizationId: null })
}

const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

/** Runs an action that ends by moving to another page, and says where. */
async function goesTo(run: Promise<unknown>): Promise<string> {
  try {
    const state = await run
    throw new Error(`Stayed on the page: ${JSON.stringify(state)}`)
  } catch (error) {
    const to = /^REDIRECT (.*)$/.exec((error as Error).message)?.[1]
    if (!to) throw error
    return to
  }
}

const job = (name: string, status: JobStatus, extra: Partial<Prisma.JobUncheckedCreateInput> = {}) =>
  prisma.job.create({
    data: { reference: `${tag}-${name}`, title: `Door ${name}`, description: 'Test door', status, businessId: context.businessId, customerId: who.customer.userId, workerId: who.owner.userId, ...extra },
  })

const ruleForm = (gst: string, price = '3000') =>
  form({ product: 'GARAGE_DOOR', productStyle: '', productBrand: 'Gliderol', motorIncluded: 'yes', installation: 'INCLUDED', minWidthMm: '1000', maxWidthMm: '9000', minHeightMm: '1000', maxHeightMm: '6000', price, gst, active: 'on' })

const spec = { ...DEFAULT_SPEC }
const compare = async () => {
  const reference = await compareQuotes({
    customerId: who.customer.userId,
    customerFirstName: 'Cass',
    spec,
    request: requestFromSpec(spec, { brand: null, installRequired: true }),
    postcode: POSTCODE,
    suburb: null,
    accessories: [],
  })
  return prisma.quoteComparison.findUniqueOrThrow({ where: { reference }, include: { quotes: { include: { options: true } } } })
}

const bookQuote = async (quote: { reference: string; options: Array<{ id: string }> }) => {
  current = who.customer
  const to = await goesTo(
    bookQuoteAction(
      {},
      form({
        reference: quote.reference, optionId: quote.options[0].id, name: 'Cass Tomer', phone: '0412 345 678', address: '1 Test St', suburb: 'Perth', state: 'WA', postcode: '6000', timing: 'flexible',
        [ACCEPTANCE_FIELD]: 'on', [VERSIONS_FIELD]: versionStamp(documentsFor('booking')),
      })
    )
  )
  return prisma.job.findUniqueOrThrow({ where: { id: /^\/jobs\/([^?]+)/.exec(to)![1] } })
}

describe.skipIf(!run)('jobs, prices and invoices', () => {
  beforeAll(async () => {
    await person('owner', Role.TECHNICIAN)
    await person('customer', Role.CUSTOMER)
    const profile = await ensureBusinessProfile({ kind: 'user', id: who.owner.userId })
    await prisma.businessProfile.update({
      where: { id: profile.id },
      data: { timezone: 'Australia/Perth', status: 'APPROVED', products: ['GARAGE_DOOR'], serviceAreas: { create: { fromPostcode: POSTCODE, toPostcode: POSTCODE, travelFeeCents: 5000 } } },
    })
    context = (await businessContexts(who.owner))[0]
  }, 60_000)

  beforeEach(() => {
    current = who.owner
  })

  afterAll(async () => {
    const ids = Object.values(who).map((s) => s.userId)
    const register = `biz_${context.businessId}`
    await prisma.client.deleteMany({ where: { organizationId: register } })
    await prisma.organization.deleteMany({ where: { id: register } })
    await prisma.quoteComparison.deleteMany({ where: { customerId: { in: ids } } })
    await prisma.automatedQuote.deleteMany({ where: { customerId: { in: ids } } })
    await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } })
    await prisma.serviceRequest.deleteMany({ where: { customerId: { in: ids } } })
    await prisma.invoice.deleteMany({ where: { businessId: context.businessId } })
    await prisma.job.deleteMany({ where: { workerId: { in: ids } } })
    await prisma.pricingRule.deleteMany({ where: { ownerId: { in: ids } } })
    await prisma.businessProfile.deleteMany({ where: { id: context.businessId } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
    await prisma.$disconnect()
  }, 60_000)

  describe('GST', () => {
    it('asks about GST before the first price', async () => {
      expect((await saveRuleAction({}, ruleForm('EXCLUSIVE')))?.error).toMatch(/registered for GST/)
      expect(await prisma.pricingRule.count({ where: { ownerId: who.owner.userId } })).toBe(0)
      expect((await answerGstAction({}, form({}))).error).toBeTruthy()
    })

    it('hides old “plus GST” prices until the business answers, then uses them as the full price', async () => {
      const rule = await prisma.pricingRule.create({
        data: { ownerId: who.owner.userId, product: 'GARAGE_DOOR', motorIncluded: true, installation: 'INCLUDED', minWidthMm: 1000, maxWidthMm: 9000, minHeightMm: 1000, maxHeightMm: 6000, priceCents: 300_000, gst: 'EXCLUSIVE' },
      })
      const before = await compare()
      expect(before.quotes).toHaveLength(0)
      expect((await localCompanies(spec, POSTCODE, { showPrices: true }))[0].price).toBeNull()

      expect(await answerGstAction({}, form({ gstRegistered: 'no' }))).toEqual({})
      expect(await prisma.pricingRule.findUniqueOrThrow({ where: { id: rule.id } })).toMatchObject({ priceCents: 300_000, gst: 'INCLUSIVE' })
      expect((await localCompanies(spec, POSTCODE, { showPrices: true }))[0].price).toMatchObject({ fromCents: 305_000, gst: false })
      await prisma.pricingRule.delete({ where: { id: rule.id } })
    })

    it('saves only full prices for a business that isn’t registered, whatever the form says', async () => {
      expect(await goesTo(saveRuleAction({}, ruleForm('EXCLUSIVE')))).toBe('/pricing?saved=1')
      expect(await prisma.pricingRule.findFirstOrThrow({ where: { ownerId: who.owner.userId } })).toMatchObject({ gst: 'INCLUSIVE', priceCents: 300_000 })
    })

    it('quotes, books and invoices the one price, with no GST in it', async () => {
      const [quote] = (await compare()).quotes
      // $3,000 plus the $50 travel fee.
      expect(quote.options[0]).toMatchObject({ totalIncGstCents: 305_000, subtotalExGstCents: 305_000, gstCents: 0 })

      const booked = await bookQuote(quote)
      expect(booked).toMatchObject({ agreedPriceCents: 305_000, agreedExGstCents: 305_000 })
      // The price lives on the job alone, so a later change never leaves two.
      expect(booked.description).not.toMatch(/GST|\$/)

      current = who.owner
      expect(await confirmBookingAction({}, form({ jobId: booked.id }))).toMatchObject({ ok: true })
      await prisma.job.update({ where: { id: booked.id }, data: { status: 'ACCEPTED' } })
      const id = await createDraft(context, who.owner.userId, { jobId: booked.id })
      await issueInvoice(context, who.owner.userId, id)
      const invoice = await loadInvoice(context.businessId, id)
      expect(invoice).toMatchObject({ totalCents: 305_000, gstCents: 0 })
      // The line says what was bought, not "Product".
      const [door] = invoice!.lines
      expect(door.description).toMatch(new RegExp(`Gliderol .*garage door, ${spec.widthMm} × ${spec.heightMm} mm, Charcoal, .*motor included, supplied and installed`))
    })

    it('a quote sent with GST before, booked now, is accepted as one full price', async () => {
      const [quote] = (await compare()).quotes
      const lines = [{ kind: 'base', label: 'Product', amountCents: 300_000, gst: 'EXCLUSIVE' }]
      await prisma.automatedQuoteOption.update({ where: { id: quote.options[0].id }, data: { gst: 'EXCLUSIVE', priceCents: 300_000, subtotalExGstCents: 300_000, gstCents: 30_000, totalIncGstCents: 330_000, lines } })
      const booked = await bookQuote(quote)
      expect(booked).toMatchObject({ agreedPriceCents: 330_000, agreedExGstCents: 330_000 })
      const option = await prisma.automatedQuoteOption.findUniqueOrThrow({ where: { id: quote.options[0].id } })
      expect(option).toMatchObject({ totalIncGstCents: 330_000, gstCents: 0, priceCents: 330_000, gst: 'INCLUSIVE' })

      // Registering later changes neither the booking nor what was accepted.
      current = who.owner
      await answerGstAction({}, form({ gstRegistered: 'yes' }))
      expect(await prisma.job.findUniqueOrThrow({ where: { id: booked.id } })).toMatchObject({ agreedPriceCents: 330_000, agreedExGstCents: 330_000 })
      const [registered] = (await compare()).quotes
      expect(registered.options[0]).toMatchObject({ totalIncGstCents: 305_000, gstCents: 27_727 })
      await answerGstAction({}, form({ gstRegistered: 'no' }))
      expect((await prisma.automatedQuoteOption.findUniqueOrThrow({ where: { id: registered.options[0].id } })).gstCents).toBe(27_727)
    })

    it('an estimate confirmed at another price is invoiced at the price accepted', async () => {
      const [quote] = (await compare()).quotes
      await prisma.automatedQuoteOption.update({ where: { id: quote.options[0].id }, data: { priceType: 'ESTIMATE' } })
      const booked = await bookQuote(quote)
      current = who.owner
      expect(await confirmBookingAction({}, form({ jobId: booked.id, finalPrice: '3420.50' }))).toMatchObject({ ok: true })
      await prisma.job.update({ where: { id: booked.id }, data: { status: 'ACCEPTED' } })
      const id = await createDraft(context, who.owner.userId, { jobId: booked.id })
      await issueInvoice(context, who.owner.userId, id)
      const invoice = await loadInvoice(context.businessId, id)
      expect(invoice!.totalCents).toBe(342_050)
      expect(invoice!.lines).toHaveLength(1)
      expect(invoice!.lines[0].description).toMatch(/garage door/)
    })
  })

  describe('asking for a free measure', () => {
    const asked = (businesses: string[], postcode = POSTCODE) => {
      const data = form({ contactName: 'Cass Tomer', contactPhone: '0412 345 678', contactEmail: `${tag}-c@example.test`, addressLine: '1 Test St', suburb: 'Settlement', state: 'WA', postcode, notes: '', idempotencyKey: submissionKey(), spec: JSON.stringify(spec) })
      for (const key of businesses) data.append('business', key)
      const read = readMeasureForm(data)
      if (!read.ok) throw new Error(read.error)
      return createMeasureRequest(who.customer.userId, read.data)
    }

    it('shows who covers the postcode, and never sends to anyone not chosen', async () => {
      const companies = await measureCompanies(spec, POSTCODE)
      expect(companies.map((c) => c.key)).toEqual([context.businessKey])
      await expect(asked([])).rejects.toThrow(ChooseCompaniesError)
      await expect(asked(['u_someone-else'])).rejects.toThrow(ChooseCompaniesError)
      expect(await prisma.serviceRequest.count({ where: { customerId: who.customer.userId } })).toBe(0)
      expect(await asked([context.businessKey])).toMatchObject({ recipients: 1, created: true })
    })

    it('a paused business can’t take the request', async () => {
      const request = await prisma.serviceRequest.findFirstOrThrow({ where: { customerId: who.customer.userId } })
      const paused = { ...context, profile: { ...context.profile, status: 'SUSPENDED' as const } }
      await expect(acceptMeasureRequest(paused, request.id, who.owner.userId)).rejects.toThrow(/isn’t approved/)
      expect((await prisma.serviceRequest.findUniqueOrThrow({ where: { id: request.id } })).status).toBe('OPEN')
    })
  })

  describe('invoices', () => {
    let customerId = ''
    beforeAll(async () => {
      customerId = (await prisma.businessCustomer.create({ data: { businessId: context.businessId, name: `Billy ${tag}` } })).id
    })

    it('refuses a job that isn’t ready, in one line, and never bills another', async () => {
      await job('READY', JobStatus.ACCEPTED, { businessCustomerId: customerId, agreedPriceCents: 100_000 })
      const before = await prisma.invoice.count({ where: { businessId: context.businessId } })
      for (const [status, reason] of [
        [JobStatus.REQUESTED, /haven’t confirmed/],
        [JobStatus.AWAITING_PAYMENT, /hasn’t accepted/],
        [JobStatus.CANCELLED, /cancelled/],
        [JobStatus.DECLINED, /declined/],
      ] as const) {
        const j = await job(`NOT-${status}`, status, { businessCustomerId: customerId, agreedPriceCents: 200_000 })
        await expect(createDraft(context, who.owner.userId, { jobId: j.id })).rejects.toThrow(InvoiceError)
        expect((await startInvoiceAction({}, form({ source: `job:${j.id}`, submissionKey: submissionKey() }))).error).toMatch(reason)
      }
      expect(await prisma.invoice.count({ where: { businessId: context.businessId } })).toBe(before)
    })

    it('starts the invoice for the job asked for, and doesn’t bill its price twice', async () => {
      const j = await job('MINE', JobStatus.COMPLETED, { businessCustomerId: customerId, agreedPriceCents: 150_000 })
      const to = await goesTo(startInvoiceAction({}, form({ source: `job:${j.id}`, submissionKey: submissionKey() })))
      const id = /invoices\/([^/]+)/.exec(to)![1]
      const draft = await loadInvoice(context.businessId, id)
      expect(draft).toMatchObject({ jobId: j.id })
      expect(draft!.lines.map((l) => l.unitPriceCents)).toEqual([150_000])
      await issueInvoice(context, who.owner.userId, id)
      const second = await createDraft(context, who.owner.userId, { jobId: j.id })
      expect(second).not.toBe(id)
      expect((await loadInvoice(context.businessId, second))!.lines).toHaveLength(0)
    })

    it('sending the new customer form twice, even at once, makes one customer and one draft', async () => {
      const values = { source: 'new', name: `Twice ${tag}`, email: '', phone: '', submissionKey: submissionKey() }
      const places = await Promise.all([goesTo(startInvoiceAction({}, form(values))), goesTo(startInvoiceAction({}, form(values)))])
      places.push(await goesTo(startInvoiceAction({}, form(values))))
      expect(new Set(places).size).toBe(1)
      expect(await prisma.businessCustomer.count({ where: { businessId: context.businessId, name: `Twice ${tag}` } })).toBe(1)
      expect(await prisma.invoice.count({ where: { businessId: context.businessId, customer: { name: `Twice ${tag}` } } })).toBe(1)
      // A form opened afresh is a new customer's, if that's what they want.
      expect(await goesTo(startInvoiceAction({}, form({ ...values, submissionKey: submissionKey() })))).not.toBe(places[0])
    })

    it('so does an inspection customer', async () => {
      const values = { name: `Site ${tag}`, submissionKey: submissionKey() }
      const places = await Promise.all([goesTo(createClientAction({}, form(values))), goesTo(createClientAction({}, form(values)))])
      expect(places[0]).toMatch(/^\/inspections\/new\?clientId=c/)
      expect(places[1]).toBe(places[0])
      expect(await prisma.client.count({ where: { name: `Site ${tag}` } })).toBe(1)
    })
  })

  describe('booking a time', () => {
    const year = new Date().getFullYear() + 2
    const visits = (jobId: string) => prisma.appointment.findMany({ where: { jobId }, orderBy: { startsAt: 'asc' }, include: { events: true } })
    const at = (jobId: string, scheduledAt: string) => transitionJobAction({}, form({ jobId, toStatus: 'SCHEDULED', scheduledAt }))

    it('books a visit in the business’s time zone, then moves that same visit', async () => {
      const j = await job('V1', JobStatus.ACCEPTED, { agreedPriceCents: 100_000 })
      expect(await at(j.id, `${year}-01-11T09:00`)).toEqual({ ok: true })
      const [first] = await visits(j.id)
      // 9 am in Perth is 1 am UTC.
      expect(first).toMatchObject({ status: 'BOOKED', kind: 'INSTALL', timezone: 'Australia/Perth', technicianId: who.owner.userId, businessId: context.businessId })
      expect(first.startsAt.toISOString()).toBe(`${year}-01-11T01:00:00.000Z`)
      expect(await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).toMatchObject({ status: 'SCHEDULED', scheduledAt: first.startsAt })

      expect(await at(j.id, `${year}-01-12T13:30`)).toEqual({ ok: true })
      const moved = await visits(j.id)
      expect(moved).toHaveLength(1)
      expect(moved[0].startsAt.toISOString()).toBe(`${year}-01-12T05:30:00.000Z`)
      expect(moved[0].events.map((e) => e.type).sort()).toEqual(['BOOKED', 'RESCHEDULED'])
      expect((await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).scheduledAt).toEqual(moved[0].startsAt)
    })

    it('won’t double-book the technician, and leaves the job as it was', async () => {
      const j = await job('V2', JobStatus.ACCEPTED, { agreedPriceCents: 100_000 })
      expect((await at(j.id, `${year}-01-12T13:30`)).error).toMatch(/already booked/)
      expect(await visits(j.id)).toHaveLength(0)
      expect((await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).status).toBe('ACCEPTED')
    })

    it('two presses at once book one visit', async () => {
      const j = await job('V3', JobStatus.ACCEPTED, { agreedPriceCents: 100_000 })
      const results = await Promise.all([at(j.id, `${year}-02-01T09:00`), at(j.id, `${year}-02-01T09:00`)])
      expect(results.some((r) => r.ok)).toBe(true)
      expect(await visits(j.id)).toHaveLength(1)

      const other = await job('V4', JobStatus.ACCEPTED)
      const values = { jobId: other.id, kind: 'MEASURE', title: 'Measure', date: `${year}-02-02`, time: '09:00', duration: '60', technicianId: '', submissionKey: submissionKey() }
      const places = await Promise.all([goesTo(bookAction({}, form(values))), goesTo(bookAction({}, form(values)))])
      expect(places[0]).toBe(places[1])
      expect(await visits(other.id)).toHaveLength(1)
    })

    it('an older job with no business record is linked and booked the same way', async () => {
      const j = await job('V5', JobStatus.ACCEPTED, { businessId: null })
      expect(await at(j.id, `${year}-03-01T09:00`)).toEqual({ ok: true })
      expect(await visits(j.id)).toHaveLength(1)
      expect((await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).businessId).toBe(context.businessId)
    })

    it('cancelling the job takes its visits off the calendar', async () => {
      const j = await job('V6', JobStatus.ACCEPTED)
      await at(j.id, `${year}-04-01T09:00`)
      expect(await transitionJobAction({}, form({ jobId: j.id, toStatus: 'CANCELLED', note: 'Customer moved house' }))).toEqual({ ok: true })
      expect((await visits(j.id)).map((v) => v.status)).toEqual(['CANCELLED'])
    })

    const visit = (jobId: string, n: string, startsAt: Date, extra: Partial<Prisma.AppointmentUncheckedCreateInput> = {}) =>
      prisma.appointment.create({
        data: { reference: `${tag}-${n}`, businessId: context.businessId, jobId, kind: 'INSTALL', title: n, startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000), timezone: 'Australia/Perth', ...extra },
      })

    it('finishing the job closes the visit that happened and cancels the one that won’t', async () => {
      const j = await job('V7', JobStatus.IN_PROGRESS, { agreedPriceCents: 100_000 })
      await visit(j.id, 'V7a', new Date(Date.now() - 7_200_000), { status: 'IN_PROGRESS' })
      await visit(j.id, 'V7b', new Date(Date.now() + 5 * 86_400_000))
      expect(await transitionJobAction({}, form({ jobId: j.id, toStatus: 'BUSINESS_COMPLETED' }))).toEqual({ ok: true })
      const [done, later] = await visits(j.id)
      expect(done).toMatchObject({ status: 'COMPLETED' })
      expect(done.completedAt).not.toBeNull()
      expect(later).toMatchObject({ status: 'CANCELLED' })
    })

    it('after a measure: sets an itemised price, waits for the customer, then invoices those lines', async () => {
      const customerId = (await prisma.businessCustomer.create({ data: { businessId: context.businessId, name: `Measured ${tag}` } })).id
      const j = await job('M1', JobStatus.SCHEDULED, { businessCustomerId: customerId })
      await visit(j.id, 'M1a', new Date(Date.now() - 10_800_000), { kind: 'MEASURE' })
      const invoice = () => startInvoiceAction({}, form({ source: `job:${j.id}`, submissionKey: submissionKey() }))
      expect(await invoice()).toMatchObject({ error: expect.stringMatching(/no agreed price yet/) })

      const priced = (over: Record<string, string> = {}) => {
        const data = form({ jobId: j.id, ...over })
        for (const [description, quantity, price] of [['Garage door, supplied', '1', '2400'], ['Fitting', '2', '300.50']])
          for (const [key, value] of Object.entries({ kind: 'OTHER', description, quantity, price, gst: 'taxable', stock: '' })) data.append(`line.${key}`, value)
        return data
      }
      current = who.customer
      expect((await setPriceAction({}, priced())).error).toBeTruthy()
      current = who.owner
      expect((await setPriceAction({}, form({ jobId: j.id }))).error).toBeTruthy()
      expect(await setPriceAction({}, priced({ note: 'Ready in two weeks.' }))).toEqual({ ok: true })
      expect((await setPriceAction({}, priced())).error).toMatch(/already has a price/)
      expect(await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).toMatchObject({ status: 'AWAITING_PAYMENT', agreedPriceCents: 300_100, agreedExGstCents: 300_100, businessNote: 'Ready in two weeks.' })
      expect((await visits(j.id))[0].status).toBe('COMPLETED')
      expect(await invoice()).toMatchObject({ error: expect.stringMatching(/hasn’t accepted/) })

      current = who.customer
      expect(await acceptAndPayAction({}, form({ jobId: j.id, [ACCEPTANCE_FIELD]: 'on', [VERSIONS_FIELD]: versionStamp(documentsFor('payment')) }))).toMatchObject({ ok: true })
      expect((await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).status).toBe('ACCEPTED')

      current = who.owner
      const id = /invoices\/([^/]+)/.exec(await goesTo(invoice()))![1]
      await issueInvoice(context, who.owner.userId, id)
      const issued = await loadInvoice(context.businessId, id)
      expect(issued!.totalCents).toBe(300_100)
      expect(issued!.lines.map((l) => l.unitPriceCents)).toEqual([240_000, 30_050])
    })

    it('work without a price can’t be marked finished', async () => {
      const j = await job('M2', JobStatus.IN_PROGRESS)
      expect((await transitionJobAction({}, form({ jobId: j.id, toStatus: 'BUSINESS_COMPLETED' }))).error).toMatch(/Set your price first/)
    })
  })
})
