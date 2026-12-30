'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { JobStatus, NotificationType, PaymentKind, type Prisma } from '@prisma/client'
import { getSession, type Session } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ADMIN_TWO_STEP_MESSAGE, adminTwoStepMissing } from '@/lib/admin-access'
import { finishJobMeasures, syncJobWithAppointments } from '@/lib/appointments'
import { resolveJobActor } from '@/lib/business/access'
import { needsPrice, readMeasuredPrice } from '@/lib/jobs/measured-price'
import { readAcceptance, recordAcceptance } from '@/lib/legal/acceptance'
import { formatMoney } from '@/lib/money'
import { notify } from '@/lib/notifications'
import { notifyCustomer } from '@/lib/pricing/notify'
import { parseMoney } from '@/lib/pricing/validation'
import type { JobActor } from '@/lib/marketplace'
import { canTakeOnlinePayment, loadBusinessProfile } from '@/lib/business/profile'
import { encodeBusinessKey } from '@/lib/pricing/business'
import { connectConfigured } from '@/lib/payments/connect'
import { createJobTransactions, outstandingPayment, startCheckout } from '@/lib/payments/job-payments'
import { mediaUploadsAvailable, readImageFiles, saveImages } from '@/lib/media'

export type FlowState = { error?: string; ok?: boolean }

const SIGNED_OUT = 'You’ve been signed out. Sign in again, then come back to this job.'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

async function loadFor(session: Session, jobId: string) {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: { automatedQuote: { select: { id: true, reference: true, comparisonId: true, businessOrganizationId: true, businessUserId: true } } },
  })
  if (!job) return null
  const actor = await resolveJobActor(job, session)
  return actor ? { job, actor } : null
}

/**
 * Pricing and declining are the office's: the owner or a manager, or a
 * Doorlink admin. Returns why not, or null.
 */
async function officeProblem(session: Session, actor: JobActor): Promise<string | null> {
  if (actor === 'customer') return 'Job not found.'
  if (actor === 'technician') return 'Ask the owner or a manager to answer this booking.'
  if (actor === 'admin' && (await adminTwoStepMissing(session))) return ADMIN_TWO_STEP_MESSAGE
  return null
}

async function businessProfileFor(job: { organizationId: string | null; workerId: string | null }) {
  const key = job.organizationId
    ? encodeBusinessKey({ kind: 'organization', id: job.organizationId })
    : job.workerId
      ? encodeBusinessKey({ kind: 'user', id: job.workerId })
      : null
  return key ? loadBusinessProfile(key) : null
}

async function moveStatus(jobId: string, from: JobStatus, to: JobStatus, actorId: string | null, note: string | null, data: object = {}) {
  return prisma.$transaction(async (tx) => {
    const moved = await tx.job.updateMany({ where: { id: jobId, status: from }, data: { status: to, ...data } })
    if (moved.count === 0) return false
    await tx.jobStatusEvent.create({ data: { jobId, fromStatus: from, toStatus: to, actorId, note } })
    return true
  })
}

/**
 * The business confirms a booking request. A fixed price stands; for an
 * estimate the business sets the final price (after inspecting the site
 * if needed). The payments due are recorded, with Doorlink's fee on each,
 * and the customer is asked to accept and pay.
 */
export async function confirmBookingAction(_prev: FlowState, formData: FormData): Promise<FlowState> {
  const session = await getSession()
  if (!session) return { error: SIGNED_OUT }
  const loaded = await loadFor(session, String(formData.get('jobId') ?? ''))
  if (!loaded) return { error: 'Job not found.' }
  const problem = await officeProblem(session, loaded.actor)
  if (problem) return { error: problem }
  const { job } = loaded
  if (job.status !== JobStatus.REQUESTED) return { error: 'This booking has already been answered.' }

  const note = String(formData.get('note') ?? '').trim().slice(0, 1000) || null
  const profile = await businessProfileFor(job)
  let price = job.agreedPriceCents ?? 0
  let exGst = job.agreedExGstCents ?? price
  if (job.priceType === 'ESTIMATE') {
    const final = parseMoney(String(formData.get('finalPrice') ?? ''))
    if (final === null || final <= 0 || final > 100_000_000) return { error: 'Enter the final price in dollars.' }
    // Keep the quote's GST proportion: an estimate changes the amount, not the tax treatment.
    // A business that isn't registered has none in it.
    exGst = price > 0 && profile?.gstRegistered ? Math.round((final * exGst) / price) : final
    price = final
  }
  if (price <= 0) return { error: 'This job has no price to confirm.' }

  const online = !!profile && canTakeOnlinePayment(profile) && connectConfigured()
  const ok = await prisma.$transaction(async (tx) => {
    const moved = await tx.job.updateMany({
      where: { id: job.id, status: JobStatus.REQUESTED },
      data: {
        status: JobStatus.AWAITING_PAYMENT,
        agreedPriceCents: price,
        agreedExGstCents: exGst,
        businessNote: note,
        businessConfirmedAt: new Date(),
        depositPercent: job.depositPercent ?? 100,
      },
    })
    if (moved.count === 0) return false
    await tx.jobStatusEvent.create({
      data: {
        jobId: job.id,
        fromStatus: JobStatus.REQUESTED,
        toStatus: JobStatus.AWAITING_PAYMENT,
        actorId: session.userId,
        note: `Confirmed at ${formatMoney(price, job.currency)}${note ? `. ${note}` : ''}`,
      },
    })
    await createJobTransactions(
      tx,
      {
        id: job.id,
        customerId: job.customerId,
        workerId: job.workerId,
        agreedPriceCents: price,
        agreedExGstCents: exGst,
        currency: job.currency,
        depositPercent: job.depositPercent ?? 100,
      },
      online ? profile!.stripeAccountId : null
    )
    return true
  })
  if (!ok) return { error: 'This booking has already been answered.' }

  if (job.customerId)
    await notifyCustomer(job.customerId, {
      type: NotificationType.BOOKING_UPDATE,
      title: 'Your chosen business accepted your job',
      body: `Final price ${formatMoney(price, job.currency)}. Review it and ${online ? 'pay securely' : 'accept it'} to lock in your booking.`,
      href: `/jobs/${job.id}`,
    })
  revalidatePath(`/jobs/${job.id}`)
  return { ok: true }
}

/**
 * After an on-site measure: the business sets an itemised price and the
 * customer is asked to accept it, exactly as for a confirmed booking. The
 * job can't be invoiced until they do.
 */
export async function setPriceAction(_prev: FlowState, formData: FormData): Promise<FlowState> {
  const session = await getSession()
  if (!session) return { error: SIGNED_OUT }
  const loaded = await loadFor(session, String(formData.get('jobId') ?? ''))
  if (!loaded) return { error: 'Job not found.' }
  const problem = await officeProblem(session, loaded.actor)
  if (problem) return { error: loaded.actor === 'technician' ? 'Ask the owner or a manager to set the price.' : problem }
  const { job } = loaded
  if (!needsPrice(job)) return { error: 'This job already has a price.' }
  if (!job.customerId) return { error: 'This job has no customer account to accept a price.' }

  const profile = await businessProfileFor(job)
  if (!profile) return { error: 'Set up your business profile first.' }
  const price = readMeasuredPrice(formData, profile.gstRegistered)
  if (!price.ok) return { error: price.error }
  const note = String(formData.get('note') ?? '').trim().slice(0, 1000) || null
  const online = canTakeOnlinePayment(profile) && connectConfigured()

  const ok = await prisma.$transaction(async (tx) => {
    const moved = await tx.job.updateMany({
      where: { id: job.id, status: job.status, agreedPriceCents: null },
      data: {
        status: JobStatus.AWAITING_PAYMENT,
        priceType: 'FIXED',
        priceLines: price.lines as unknown as Prisma.InputJsonValue,
        agreedPriceCents: price.totalCents,
        agreedExGstCents: price.exGstCents,
        businessNote: note,
        businessConfirmedAt: new Date(),
        depositPercent: profile.depositPercent,
      },
    })
    if (moved.count === 0) return false
    await finishJobMeasures(tx, job.id, session.userId)
    await tx.jobStatusEvent.create({
      data: {
        jobId: job.id,
        fromStatus: job.status,
        toStatus: JobStatus.AWAITING_PAYMENT,
        actorId: session.userId,
        note: `Price set at ${formatMoney(price.totalCents, job.currency)}${note ? `. ${note}` : ''}`,
      },
    })
    await createJobTransactions(
      tx,
      {
        id: job.id,
        customerId: job.customerId,
        workerId: job.workerId,
        agreedPriceCents: price.totalCents,
        agreedExGstCents: price.exGstCents,
        currency: job.currency,
        depositPercent: profile.depositPercent,
      },
      online ? profile.stripeAccountId : null
    )
    return true
  })
  if (!ok) return { error: 'This job was just updated by someone else. Refresh to see it.' }

  await notifyCustomer(job.customerId, {
    type: NotificationType.BOOKING_UPDATE,
    title: 'Your price is ready',
    body: `${formatMoney(price.totalCents, job.currency)} after your measure. Look it over and accept it if you’re happy. There’s no obligation.`,
    href: `/jobs/${job.id}`,
  })
  revalidatePath(`/jobs/${job.id}`)
  return { ok: true }
}

export async function declineBookingAction(_prev: FlowState, formData: FormData): Promise<FlowState> {
  const session = await getSession()
  if (!session) return { error: SIGNED_OUT }
  const loaded = await loadFor(session, String(formData.get('jobId') ?? ''))
  if (!loaded) return { error: 'Job not found.' }
  const problem = await officeProblem(session, loaded.actor)
  if (problem) return { error: problem }
  const { job } = loaded
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 500)
  if (!reason) return { error: 'Tell the customer why, briefly.' }

  const moved = await moveStatus(job.id, JobStatus.REQUESTED, JobStatus.DECLINED, session.userId, reason, {
    declinedReason: reason,
    cancelledAt: new Date(),
  })
  if (!moved) return { error: 'This booking has already been answered.' }
  if (job.automatedQuote) {
    await prisma.automatedQuote.update({
      where: { id: job.automatedQuote.id },
      data: { status: 'DECLINED', declinedReason: reason },
    })
  }
  const comparison = job.automatedQuote?.comparisonId
    ? await prisma.quoteComparison.findUnique({ where: { id: job.automatedQuote.comparisonId }, select: { reference: true } })
    : null
  if (job.customerId)
    await notifyCustomer(job.customerId, {
      type: NotificationType.BOOKING_UPDATE,
      title: 'The business can’t take your booking',
      body: `${reason} Your other quotes are still available to choose from.`,
      href: comparison ? `/compare/${comparison.reference}` : '/quotes',
    })
  revalidatePath(`/jobs/${job.id}`)
  return { ok: true }
}

/**
 * The customer accepts the final price and terms. With online payments,
 * they go to Stripe Checkout for the deposit or full amount; the job
 * moves on only when Stripe confirms the payment. Without, they pay the
 * business directly and the job is confirmed now.
 */
export async function acceptAndPayAction(_prev: FlowState, formData: FormData): Promise<FlowState> {
  const session = await getSession()
  if (!session) return { error: SIGNED_OUT }
  const loaded = await loadFor(session, String(formData.get('jobId') ?? ''))
  if (!loaded || loaded.actor !== 'customer') return { error: 'Job not found.' }
  const { job } = loaded
  if (job.status !== JobStatus.AWAITING_PAYMENT) return { error: 'This job isn’t waiting on payment.' }
  const acceptance = readAcceptance(formData, 'payment')
  if (!acceptance.ok) return { error: acceptance.error }

  const payment = await outstandingPayment(job.id, 'upfront')
  if (!payment) return { error: 'Nothing is due on this job right now.' }

  await prisma.$transaction(async (tx) => {
    await tx.job.update({ where: { id: job.id }, data: { termsAcceptedAt: job.termsAcceptedAt ?? new Date() } })
    await recordAcceptance(tx, session.userId, acceptance.accepted, job.id)
  })

  if (payment.stripeAccountId) {
    if (!connectConfigured()) return { error: 'Online payment is unavailable right now. Try again shortly.' }
    let url: string
    try {
      url = await startCheckout({
        transactionId: payment.id,
        jobId: job.id,
        jobReference: job.reference,
        description: `${payment.kind === PaymentKind.DEPOSIT ? 'Deposit' : 'Payment'} · job ${job.reference}`,
        customerEmail: session.email,
        siteUrl: SITE_URL,
      })
    } catch (error) {
      console.error('Checkout failed', error)
      return { error: 'Payment couldn’t be started. Nothing was charged. Try again in a moment.' }
    }
    redirect(url)
  }

  // Paid directly to the business: the customer's acceptance confirms the job.
  const moved = await moveStatus(
    job.id,
    JobStatus.AWAITING_PAYMENT,
    JobStatus.ACCEPTED,
    session.userId,
    'Customer accepted the final price and terms. Paying the business directly.'
  )
  if (!moved) return { error: 'This job was just updated. Refresh to see it.' }
  // A visit already in the calendar puts the job straight back to booked.
  await prisma.$transaction((tx) => syncJobWithAppointments(tx, job.id, session.userId))
  if (job.workerId)
    await notify({
      userId: job.workerId,
      type: NotificationType.QUOTE_ACCEPTED,
      title: `Customer accepted: job ${job.reference}`,
      body: `They accepted ${formatMoney(job.agreedPriceCents ?? 0, job.currency)} and will pay you directly. Book a time.`,
      href: `/jobs/${job.id}`,
    })
  revalidatePath(`/jobs/${job.id}`)
  return { ok: true }
}

export async function payBalanceAction(_prev: FlowState, formData: FormData): Promise<FlowState> {
  const session = await getSession()
  if (!session) return { error: SIGNED_OUT }
  const loaded = await loadFor(session, String(formData.get('jobId') ?? ''))
  if (!loaded || loaded.actor !== 'customer') return { error: 'Job not found.' }
  const { job } = loaded
  if (job.status !== JobStatus.BUSINESS_COMPLETED && job.status !== JobStatus.COMPLETED)
    return { error: 'The balance is due once the business finishes the work.' }
  const payment = await outstandingPayment(job.id, 'balance')
  if (!payment?.stripeAccountId) return { error: 'No balance is due through Doorlink.' }
  if (!connectConfigured()) return { error: 'Online payment is unavailable right now.' }
  let url: string
  try {
    url = await startCheckout({
      transactionId: payment.id,
      jobId: job.id,
      jobReference: job.reference,
      description: `Balance · job ${job.reference}`,
      customerEmail: session.email,
      siteUrl: SITE_URL,
    })
  } catch (error) {
    console.error('Checkout failed', error)
    return { error: 'Payment couldn’t be started. Nothing was charged. Try again in a moment.' }
  }
  redirect(url)
}

const UPDATE_STATUSES: JobStatus[] = [
  JobStatus.ACCEPTED,
  JobStatus.PAYMENT_CONFIRMED,
  JobStatus.SCHEDULED,
  JobStatus.IN_PROGRESS,
  JobStatus.BUSINESS_COMPLETED,
]

/** A progress note from the business, with up to four photos. The customer is told. */
export async function postJobUpdateAction(_prev: FlowState, formData: FormData): Promise<FlowState> {
  const session = await getSession()
  if (!session) return { error: SIGNED_OUT }
  const loaded = await loadFor(session, String(formData.get('jobId') ?? ''))
  if (!loaded || loaded.actor === 'customer') return { error: 'Job not found.' }
  if (loaded.actor === 'admin' && (await adminTwoStepMissing(session))) return { error: ADMIN_TWO_STEP_MESSAGE }
  const { job } = loaded
  if (!UPDATE_STATUSES.includes(job.status)) return { error: 'Updates can be posted while the job is under way.' }

  const note = String(formData.get('note') ?? '').trim().slice(0, 1000)
  const read = await readImageFiles(formData.getAll('photos'), 4)
  if (!read.ok) return { error: read.error }
  const photos = read.images
  if (!note && photos.length === 0) return { error: 'Add a note or a photo.' }
  if (photos.length > 0 && !mediaUploadsAvailable()) return { error: 'Photo uploads aren’t connected yet.' }

  let photoKeys: string[]
  try {
    photoKeys = await saveImages('jobs', job.id, photos)
  } catch (error) {
    console.error('Job photos could not be stored', error)
    return { error: 'The photos couldn’t be saved, so nothing was posted. Try again in a moment.' }
  }
  await prisma.jobUpdate.create({ data: { jobId: job.id, authorId: session.userId, note: note || null, photoKeys } })
  if (job.customerId)
    await notifyCustomer(
      job.customerId,
      {
        type: NotificationType.BOOKING_UPDATE,
        title: `Update on job ${job.reference}`,
        body: note || `${photoKeys.length} new photo${photoKeys.length === 1 ? '' : 's'}.`,
        href: `/jobs/${job.id}`,
      },
      { email: false }
    )
  revalidatePath(`/jobs/${job.id}`)
  return { ok: true }
}
