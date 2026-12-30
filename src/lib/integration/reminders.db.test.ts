/**
 * Appointment reminders against a real Postgres database: every visit due is
 * reminded once and once only, even with two runs at the same time, and one
 * refused email doesn't stop the others.
 *
 * Runs only with DOORLINK_DB_TESTS=1 (see two-companies.db.test.ts).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { JobStatus, Role } from '@prisma/client'
import { sendAppointmentReminders } from '@/lib/appointments/reminders'
import { ensureBusinessProfile } from '@/lib/business/profile'
import { prisma } from '@/lib/prisma'

const run = process.env.DOORLINK_DB_TESTS === '1'
const tag = `rem${Date.now().toString(36)}`
// Far ahead, so no other row in the database can be due at the same time.
const now = new Date('2099-03-01T00:00:00Z')
const inHours = (hours: number, minutes = 0) => new Date(now.getTime() + hours * 3_600_000 + minutes * 60_000)

describe.skipIf(!run)('appointment reminders', () => {
  let ownerId = ''
  let businessId = ''

  beforeAll(async () => {
    const owner = await prisma.user.create({ data: { email: `${tag}@example.test`, name: 'Owner', role: Role.TECHNICIAN } })
    ownerId = owner.id
    await ensureBusinessProfile({ kind: 'user', id: ownerId })
    businessId = (await prisma.businessProfile.findUniqueOrThrow({ where: { businessKey: `u_${ownerId}` } })).id
    const ok = await prisma.businessCustomer.create({ data: { businessId, name: 'Fine Person', email: `${tag}-ok@example.test` } })
    const bad = await prisma.businessCustomer.create({ data: { businessId, name: 'Bounced Person', email: `${tag}@fail.test` } })
    let made = 0
    const visit = (startsAt: Date, customerId: string) => ({ reference: `${tag}-${++made}`, timezone: 'Australia/Sydney', businessId, customerId, kind: 'SERVICE' as const, title: tag, startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60_000), createdById: ownerId })
    await prisma.appointment.createMany({
      data: [
        ...Array.from({ length: 12 }, (_, i) => visit(inHours(19, i * 30), i === 3 ? bad.id : ok.id)),
        // Too soon and too far off: neither is due yet.
        visit(inHours(5), ok.id),
        visit(inHours(48), ok.id),
      ],
    })
  }, 60_000)

  afterAll(async () => {
    await prisma.appointment.deleteMany({ where: { title: { startsWith: tag } } })
    await prisma.job.deleteMany({ where: { businessId } })
    await prisma.businessProfile.deleteMany({ where: { id: businessId } })
    await prisma.user.deleteMany({ where: { id: ownerId } })
    await prisma.$disconnect()
  }, 60_000)

  it('reminds each visit once, with two runs at the same time and one refused email', async () => {
    const [a, b] = await Promise.all([sendAppointmentReminders(now), sendAppointmentReminders(now)])
    expect(a.claimed + b.claimed).toBe(12)
    expect(a.emailed + b.emailed).toBe(11)
    expect(a.emailFailed + b.emailFailed).toBe(1)
    expect(a.failed + b.failed + a.leftForNextRun + b.leftForNextRun).toBe(0)
    expect(await prisma.appointment.count({ where: { title: tag, reminderSentAt: null } })).toBe(2)
    expect((await sendAppointmentReminders(now)).claimed).toBe(0)
  }, 60_000)

  it('never reminds anyone of a visit on a job that is cancelled, declined or finished', async () => {
    const customer = await prisma.businessCustomer.findFirstOrThrow({ where: { businessId, name: 'Fine Person' } })
    for (const status of [JobStatus.CANCELLED, JobStatus.DECLINED, JobStatus.BUSINESS_COMPLETED, JobStatus.COMPLETED, JobStatus.SCHEDULED]) {
      const job = await prisma.job.create({ data: { reference: `${tag}-${status}`, description: 'Door', status, businessId } })
      await prisma.appointment.create({
        data: { reference: `${tag}-v-${status}`, timezone: 'Australia/Sydney', businessId, customerId: customer.id, jobId: job.id, kind: 'INSTALL', title: `${tag} ${status}`, startsAt: inHours(20), endsAt: inHours(21), createdById: ownerId },
      })
    }
    expect((await sendAppointmentReminders(now)).claimed).toBe(1)
    const reminded = await prisma.appointment.findMany({ where: { title: { startsWith: `${tag} ` }, reminderSentAt: { not: null } } })
    expect(reminded.map((v) => v.title)).toEqual([`${tag} SCHEDULED`])
  }, 60_000)
})
