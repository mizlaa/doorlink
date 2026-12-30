/**
 * People without an account, through the real actions and a real Postgres
 * database: writing to Doorlink, and hearing about a quote on their job.
 *
 * Runs only with DOORLINK_DB_TESTS=1 (it creates and deletes its own rows).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

let current: Session | null = null
const sent: Array<{ to: string; subject: string; text: string }> = []
vi.mock('next/server', () => ({ after: (task: () => unknown) => void task() }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined, unstable_cache: (fn: unknown) => fn }))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`)
  },
}))
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }))
vi.mock('@/lib/auth', () => ({ getSession: async () => current }))
vi.mock('@/lib/rate-limit', async (original) => ({ ...(await original<object>()), limitFor: async () => ({ ok: true, remaining: 1, retryAfter: 1 }) }))
vi.mock('@/lib/trade-subscription', async (original) => ({ ...(await original<object>()), requireTradeSubscription: async () => undefined }))
vi.mock('@/lib/email', async (original) => ({
  ...(await original<object>()),
  emailConfigured: () => true,
  sendEmail: async (message: (typeof sent)[number]) => Boolean(sent.push(message)),
}))

import { Role } from '@prisma/client'
import { submitQuoteAction } from '@/app/leads/actions'
import { markContactMessageAction, sendContactMessageAction } from '@/app/support/contact/actions'
import type { Session } from '@/lib/auth'
import { ensureBusinessProfile } from '@/lib/business/profile'
import { prisma } from '@/lib/prisma'

const run = process.env.DOORLINK_DB_TESTS === '1'
const tag = `guest${Date.now().toString(36)}`
let businessId = ''
const who: Record<string, Session> = {}
const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

describe.skipIf(!run)('people without an account', () => {
  beforeAll(async () => {
    for (const role of [Role.ADMIN, Role.TECHNICIAN, Role.CUSTOMER]) {
      const u = await prisma.user.create({ data: { email: `${tag}-${role}@example.test`, name: `${role} ${tag}`, role } })
      who[role] = { userId: u.id, email: u.email, name: u.name, role, organizationId: null }
    }
    // Only a checked business can quote.
    const business = await ensureBusinessProfile({ kind: 'user', id: who.TECHNICIAN.userId })
    await prisma.businessProfile.update({ where: { id: (businessId = business.id) }, data: { status: 'APPROVED' } })
  })
  beforeEach(() => {
    current = null
    sent.length = 0
  })
  afterAll(async () => {
    const made = { email: { startsWith: tag } }
    // Every admin on this database was told, not only the one made here.
    const messages = await prisma.contactMessage.findMany({ where: made, select: { createdAt: true } })
    if (messages[0]) await prisma.notification.deleteMany({ where: { title: 'New message from the contact form', createdAt: { gte: messages[0].createdAt } } })
    await prisma.contactMessage.deleteMany({ where: made })
    await prisma.quote.deleteMany({ where: { lead: made } })
    await prisma.lead.deleteMany({ where: made })
    await prisma.businessProfile.deleteMany({ where: { id: businessId } })
    await prisma.user.deleteMany({ where: made })
    await prisma.$disconnect()
  })

  it('can send a privacy request, which an admin is told about and can finish', async () => {
    const email = `${tag}@example.test`
    expect(await sendContactMessageAction({}, form({ topic: 'privacy', name: 'Sam', email, body: 'short' }))).toHaveProperty('error')
    await expect(sendContactMessageAction({}, form({ topic: 'privacy', name: 'Sam', email, body: 'Please remove my phone number.' }))).rejects.toThrow('REDIRECT /support/contact?sent=1')
    const message = await prisma.contactMessage.findFirstOrThrow({ where: { email } })
    expect(message).toMatchObject({ topic: 'privacy', handledAt: null })
    expect(await prisma.notification.count({ where: { userId: who.ADMIN.userId, href: '/support/queue' } })).toBe(1)

    for (const role of [null, 'CUSTOMER', 'TECHNICIAN']) {
      current = role ? who[role] : null
      await expect(markContactMessageAction(form({ id: message.id, done: '1' }))).rejects.toThrow('REDIRECT')
    }
    expect((await prisma.contactMessage.findUniqueOrThrow({ where: { id: message.id } })).handledAt).toBeNull()
    current = who.ADMIN
    await markContactMessageAction(form({ id: message.id, done: '1' }))
    expect(await prisma.contactMessage.findUniqueOrThrow({ where: { id: message.id } })).toMatchObject({ handledBy: who.ADMIN.userId, handledAt: expect.any(Date) })
  })

  it('get one email per business when a quote comes in, and account holders get a notification instead', async () => {
    const job = { name: 'Sam', title: 'Door stuck', message: 'The door will not open at all.', status: 'OPEN_FOR_QUOTES' as const }
    const guest = await prisma.lead.create({ data: { ...job, reference: `${tag}-G`, email: `${tag}-g@example.test` } })
    const owned = await prisma.lead.create({ data: { ...job, reference: `${tag}-O`, email: `${tag}-o@example.test`, customerId: who.CUSTOMER.userId } })
    current = who.TECHNICIAN
    const quote = (leadId: string, amount: string) => submitQuoteAction({}, form({ leadId, amount, message: 'Fix the door and test it.' }))

    expect(await quote(guest.id, '250')).toEqual({ ok: true })
    expect(await quote(guest.id, '240')).toEqual({ ok: true })
    expect(sent.map((m) => m.to)).toEqual([guest.email])
    expect(sent[0].text).toContain(encodeURIComponent(guest.reference))

    expect(await quote(owned.id, '250')).toEqual({ ok: true })
    expect(sent).toHaveLength(1)
    expect(await prisma.notification.count({ where: { userId: who.CUSTOMER.userId, type: 'QUOTE_RECEIVED' } })).toBe(1)
  })
})
