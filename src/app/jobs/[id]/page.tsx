import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { formatMoney } from '@/lib/money'
import { formatCommissionRate } from '@/lib/commission'
import { allowedTransitions, isReviewable } from '@/lib/marketplace'
import { jobTimezone, mayRefundJob, resolveJobActor } from '@/lib/business/access'
import { isConnected } from '@/lib/integrations'
import { NotConnected } from '@/components/ui/NotConnected'
import { SpecList } from '@/components/ui/Table'
import { timingLabel } from '@/lib/pricing/booking'
import { formatAddress } from '@/lib/business/crm'
import { workDescription } from '@/lib/jobs/description'
import { needsPrice } from '@/lib/jobs/measured-price'
import { jobTitle } from '@/lib/jobs/title'
import { lineAmountCents, type LineInput } from '@/lib/invoices/money'
import { coveredPayments, directPaymentLabel, isDirectPayment } from '@/lib/payments/direct'
import { jobStatus, TRANSACTION_STATUS_LABELS, type JobStatusViewer } from '@/lib/labels'
import { BusinessTop } from '@/components/business/BusinessShell'
import { Card, Notice, PageHeader, PrimaryLink, SectionTitle } from '@/components/business/ui'
import { JobStatusBadge } from '@/components/jobs/JobStatusBadge'
import { JobTransitionControls, ReviewForm, ReviewReplyForm } from './JobControls'
import { AcceptAndPayForm, ConfirmBookingForm, JobUpdateForm, PayBalanceForm, SetPriceForm } from './FlowForms'
import { completeOverdueJobs } from '@/lib/jobs/auto-complete'
import { connectConfigured } from '@/lib/payments/connect'
import { jobHasOnlinePayment } from '@/lib/payments/job-payments'
import { mediaUploadsAvailable, mediaUrl } from '@/lib/media'
import { InvoiceStatus, JobStatus } from '@prisma/client'
import { OpenConversationButton } from '@/app/messages/OpenConversation'
import { BUSINESS_FEE_LINE } from '@/lib/pricing/payment-wording'
import { JobWorkPanel } from '@/components/jobs/JobWorkPanel'

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ booked?: string; paid?: string; payment?: string }>
}

/** Named only for someone who may open the job: the tab title is not a way to read other people's. */
export async function generateMetadata({ params }: Pick<PageProps, 'params'>): Promise<Metadata> {
  const session = await getSession()
  if (!session) return { title: 'Job' }
  try {
    const job = await prisma.job.findUnique({
      where: { id: (await params).id },
      include: {
        lead: { select: { title: true } },
        automatedQuote: { select: { product: true, widthMm: true, heightMm: true } },
      },
    })
    return { title: job && (await resolveJobActor(job, session)) ? jobTitle(job) : 'Job' }
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return { title: 'Job' }
  }
}

const contactLink =
  'inline-flex h-11 items-center justify-center rounded border border-line bg-rail px-4 text-sm font-medium text-graphite transition-colors hover:bg-paper'

export default async function JobDetailPage({ params, searchParams }: PageProps) {
  const { id } = await params
  const query = await searchParams
  const booked = query.booked === '1'
  const session = await getSession()
  if (!session) return redirectToSignIn()
  // A finished job whose customer didn't respond in time completes on the next view.
  await completeOverdueJobs({ id }).catch(() => 0)

  let job
  try {
    job = await prisma.job.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, name: true, email: true, phone: true } },
        worker: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            technicianProfile: {
              select: { businessName: true, businessPhone: true, businessEmail: true, headline: true },
            },
          },
        },
        lead: {
          select: {
            id: true,
            title: true,
            reference: true,
            suburb: true,
            state: true,
            postcode: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        quote: { select: { amountCents: true, message: true, currency: true } },
        organization: { select: { name: true, phone: true, email: true } },
        business: { select: { gstRegistered: true } },
        automatedQuote: {
          select: {
            reference: true,
            businessName: true,
            product: true,
            widthMm: true,
            heightMm: true,
            bookingName: true,
            bookingPhone: true,
            bookingAddress: true,
            bookingSuburb: true,
            bookingState: true,
            bookingPostcode: true,
            bookingTiming: true,
          },
        },
        businessCustomer: { select: { id: true, name: true, phone: true, email: true } },
        property: {
          select: { addressLine: true, suburb: true, state: true, postcode: true, accessNotes: true },
        },
        invoices: { select: { status: true, paidCents: true } },
        appointments: {
          where: { status: { in: ['BOOKED', 'EN_ROUTE', 'IN_PROGRESS'] } },
          select: { id: true },
        },
        _count: { select: { appointments: { where: { kind: 'MEASURE', status: 'COMPLETED' } } } },
        transactions: { orderBy: { createdAt: 'asc' } },
        updates: { orderBy: { createdAt: 'desc' }, include: { author: { select: { name: true } } } },
        workerReview: true,
        statusEvents: {
          orderBy: { createdAt: 'asc' },
          include: { actor: { select: { name: true } } },
        },
      },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <div className="mx-auto max-w-shell px-4 py-10">
        <NotConnected feature="This job" />
      </div>
    )
  }

  if (!job) notFound()

  const actor = await resolveJobActor(job, session)
  // Dates in the business's own zone (the server runs in UTC).
  const tz = await jobTimezone(job)
  // Which side of the linked work (visits, invoices) this person sees.
  const workViewer: 'manager' | 'technician' | 'customer' | null =
    actor === 'customer' || actor === 'technician' ? actor : actor ? 'manager' : null
  if (!actor) notFound()

  const paid = await jobHasOnlinePayment(job.id)
  const transitions = allowedTransitions(actor, job.status, {
    paid,
    mayRefund: await mayRefundJob(job, session, actor),
  })
  // Booking a visit in the calendar sets the time, so the owner isn't given a second way to do it.
  // Work can't be marked finished before its price is set.
  const unpriced = needsPrice(job)
  const moves = transitions.filter(
    (status) =>
      !(status === JobStatus.SCHEDULED && workViewer === 'manager' && job.businessId) &&
      !(status === JobStatus.BUSINESS_COMPLETED && unpriced && actor !== 'admin')
  )
  const upfront = job.transactions.find((t) => t.kind !== 'BALANCE')
  const balance = job.transactions.find((t) => t.kind === 'BALANCE')
  const online = !!upfront?.stripeAccountId && connectConfigured()
  const balanceDue =
    !!balance?.stripeAccountId &&
    balance.status !== 'PAID' &&
    (job.status === JobStatus.BUSINESS_COMPLETED || job.status === JobStatus.COMPLETED)

  // The customer's contact details come from the request they filled in,
  // not their account record: the phone number they want a technician to
  // ring is the one they typed on this job, and an account created years
  // ago may have no phone on it at all.
  // A job booked from an automated quote carries the booking: the site
  // and phone the customer gave, and the company it was booked with.
  const booking = job.automatedQuote
  const counterparty =
    actor === 'customer'
      ? {
          name:
            booking?.businessName ||
            job.organization?.name ||
            job.worker?.technicianProfile?.businessName ||
            job.worker?.name ||
            null,
          email:
            job.organization?.email ||
            job.worker?.technicianProfile?.businessEmail ||
            job.worker?.email ||
            null,
          phone:
            job.organization?.phone ||
            job.worker?.technicianProfile?.businessPhone ||
            job.worker?.phone ||
            null,
        }
      : {
          name:
            booking?.bookingName || job.lead?.name || job.businessCustomer?.name || job.customer?.name || null,
          email: job.lead?.email || job.businessCustomer?.email || job.customer?.email || null,
          phone:
            booking?.bookingPhone ||
            job.lead?.phone ||
            job.businessCustomer?.phone ||
            job.customer?.phone ||
            null,
        }
  const counterpartyLabel = actor === 'customer' ? 'Business' : 'Customer'

  const viewer: JobStatusViewer = actor === 'customer' ? 'customer' : actor === 'admin' ? 'admin' : 'business'
  const manager = workViewer === 'manager' && !!job.businessId
  const statusLabel = (status: JobStatus) => jobStatus(status, viewer).label

  const details: Array<{ label: string; value: string }> = [{ label: 'Reference', value: job.reference }]
  if (job.agreedPriceCents !== null) {
    details.push({ label: 'Agreed price', value: formatMoney(job.agreedPriceCents, job.currency) })
  }
  if (job.scheduledAt) {
    details.push({
      label: 'Booked for',
      value: job.scheduledAt.toLocaleString('en-AU', { timeZone: tz, dateStyle: 'medium', timeStyle: 'short' }),
    })
  }
  if (job.completedAt) {
    details.push({
      label: 'Finished',
      value: job.completedAt.toLocaleDateString('en-AU', {
        timeZone: tz,
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    })
  }
  const location = booking
    ? [
        booking.bookingAddress,
        [booking.bookingSuburb, booking.bookingState, booking.bookingPostcode].filter(Boolean).join(' '),
      ]
        .filter(Boolean)
        .join(', ')
    : job.property
      ? formatAddress(job.property)
      : [job.lead?.suburb, job.lead?.state, job.lead?.postcode].filter(Boolean).join(' ')
  // The business sees the address with the customer, beside the map.
  if (location && actor === 'customer') details.push({ label: booking ? 'Site' : 'Location', value: location })
  const timing = timingLabel(booking?.bookingTiming ?? null)
  if (timing) details.push({ label: 'Wanted', value: timing })
  if (booking) details.push({ label: 'Quote', value: booking.reference })

  const price = formatMoney(job.agreedPriceCents ?? 0, job.currency)
  const current = job
  // GST is only mentioned when it is really in the price.
  const gstInPrice =
    !!job.business?.gstRegistered && job.agreedExGstCents !== null && job.agreedExGstCents < (job.agreedPriceCents ?? 0)
  const priceLines = Array.isArray(job.priceLines) ? (job.priceLines as unknown as LineInput[]) : []
  const measured = job._count.appointments > 0
  // Money the business has recorded on the job's invoices, against the payments due.
  const direct = job.transactions.filter(isDirectPayment)
  const covered = coveredPayments(
    direct,
    job.invoices.filter((i) => i.status === InvoiceStatus.ISSUED).reduce((sum, i) => sum + i.paidCents, 0)
  )
  const closed = job.status === JobStatus.CANCELLED || job.status === JobStatus.DECLINED
  function NextStep() {
    const box = 'mb-5 rounded-lg border p-4 shadow-panel sm:p-5'
    if (current.status === JobStatus.REQUESTED) {
      return actor === 'customer' ? (
        <div className={`${box} border-line bg-rail`}>
          <p className="font-medium text-graphite">
            Waiting for {counterparty.name ?? 'the business'} to confirm
          </p>
          <p className="mt-1 text-sm text-graphite-soft">
            {current.priceType === 'ESTIMATE'
              ? `Your quote is an estimate, so they may inspect the site before they set the final price. You pay only after you accept it.`
              : `Fixed price ${price}. Once they confirm, you’ll be asked to accept it. You pay only after that.`}{' '}
            {BUSINESS_FEE_LINE}
          </p>
        </div>
      ) : actor === 'technician' ? (
        <div className={`${box} border-line bg-rail`}>
          <p className="font-medium text-graphite">New booking request</p>
          <p className="mt-1 text-sm text-graphite-soft">
            The owner or a manager confirms the price or declines it.
          </p>
        </div>
      ) : (
        <div className={`${box} border-signal/40 bg-rail`}>
          <p className="mb-3 font-medium text-graphite">Confirm this booking</p>
          <ConfirmBookingForm
            jobId={current.id}
            estimate={current.priceType === 'ESTIMATE'}
            quotedPrice={price}
            gstRegistered={!!current.business?.gstRegistered}
            gstInPrice={gstInPrice}
          />
        </div>
      )
    }
    if (current.status === JobStatus.AWAITING_PAYMENT) {
      const dueNow = upfront ? formatMoney(upfront.grossCents, current.currency) : price
      const dueLater = balance ? formatMoney(balance.grossCents, current.currency) : null
      return actor === 'customer' ? (
        <div className={`${box} border-signal/40 bg-rail`}>
          <p className="font-medium text-graphite">
            Accepted by {counterparty.name}. Final price {price}
            {gstInPrice ? ' inc GST' : ''}
          </p>
          {priceLines.length > 0 && (
            <ul className="mt-3 divide-y divide-line border-y border-line text-sm">
              {priceLines.map((line, i) => (
                <li key={i} className="flex justify-between gap-4 py-2">
                  <span className="text-graphite">{line.description}</span>
                  <span className="shrink-0 tabular-nums text-graphite">{formatMoney(lineAmountCents(line), current.currency)}</span>
                </li>
              ))}
            </ul>
          )}
          {current.businessNote && (
            <p className="mt-2 rounded bg-paper px-3 py-2 text-sm text-graphite">“{current.businessNote}”</p>
          )}
          <dl className="my-3 text-sm">
            <div className="flex justify-between py-1">
              <dt className="text-zinc-deep">{dueLater ? 'Deposit now' : 'Due now'}</dt>
              <dd className="font-semibold text-graphite">{online ? dueNow : 'Pay the business directly'}</dd>
            </div>
            {dueLater && online && (
              <div className="flex justify-between py-1">
                <dt className="text-zinc-deep">Balance when the work is finished</dt>
                <dd className="text-graphite">{dueLater}</dd>
              </div>
            )}
          </dl>
          <AcceptAndPayForm
            jobId={current.id}
            online={online}
            dueNow={dueNow}
            dueLater={online ? dueLater : null}
          />
        </div>
      ) : (
        <div className={`${box} border-line bg-rail`}>
          <p className="font-medium text-graphite">
            Waiting for the customer to accept {price}
            {online ? ' and pay' : ''}
          </p>
        </div>
      )
    }
    if (current.status === JobStatus.BUSINESS_COMPLETED && actor === 'customer') {
      return (
        <div className={`${box} border-signal/40 bg-rail`}>
          <p className="font-medium text-graphite">{counterparty.name} says the work is finished</p>
          <p className="mt-1 text-sm text-graphite-soft">
            Confirm it’s done{balanceDue ? ' and pay the balance' : ''}, or report a problem below.
            {current.autoCompleteAt &&
              ` If you do neither, it completes automatically on ${current.autoCompleteAt.toLocaleDateString('en-AU', { timeZone: tz, day: 'numeric', month: 'long' })}.`}
          </p>
          {balanceDue && (
            <div className="mt-3">
              <PayBalanceForm jobId={current.id} amount={formatMoney(balance!.grossCents, current.currency)} />
            </div>
          )}
        </div>
      )
    }
    if (balanceDue && actor === 'customer') {
      return (
        <div className={`${box} border-caution/40 bg-rail`}>
          <p className="mb-3 font-medium text-graphite">Balance due</p>
          <PayBalanceForm jobId={current.id} amount={formatMoney(balance!.grossCents, current.currency)} />
        </div>
      )
    }
    if (current.status === JobStatus.DECLINED) {
      return (
        <div className={`${box} border-line bg-rail`}>
          <p className="font-medium text-graphite">
            Declined{current.declinedReason ? `: ${current.declinedReason}` : ''}
          </p>
          {actor === 'customer' && booking && (
            <Link
              href={`/quotes/${booking.reference}`}
              className="mt-1 inline-block text-sm font-medium text-signal hover:text-signal-hover"
            >
              Choose another business
            </Link>
          )}
        </div>
      )
    }
    if (unpriced && measured && actor === 'customer') {
      return (
        <div className={`${box} border-line bg-rail`}>
          <p className="font-medium text-graphite">Your measure is done</p>
          <p className="mt-1 text-sm text-graphite-soft">
            {counterparty.name ?? 'The business'} is working out your price. You’ll be asked to accept it before any work is booked.
          </p>
        </div>
      )
    }
    if (unpriced && measured && manager) {
      return (
        <div className={`${box} border-signal/40 bg-rail`}>
          <p className="font-medium text-graphite">Next: set your price</p>
          <p className="mb-4 mt-1 text-sm text-graphite-soft">
            List what you’ll supply and do. The customer accepts it before you book the work or send an invoice.
          </p>
          <SetPriceForm jobId={current.id} gstRegistered={!!current.business?.gstRegistered} />
        </div>
      )
    }
    // The measure may have been done without anyone pressing Complete on the visit.
    const alreadyMeasured = unpriced && manager && (
      <details className="border-t border-line pt-1 text-sm">
        <summary className="cursor-pointer py-3 font-medium text-signal hover:text-signal-hover">Already measured? Set your price</summary>
        <div className="pt-2">
          <SetPriceForm jobId={current.id} gstRegistered={!!current.business?.gstRegistered} />
        </div>
      </details>
    )
    if (
      manager &&
      current.appointments.length === 0 &&
      ([JobStatus.ACCEPTED, JobStatus.PAYMENT_CONFIRMED, JobStatus.SCHEDULED] as JobStatus[]).includes(
        current.status
      )
    ) {
      return (
        <div className={`${box} flex flex-col gap-3 border-signal/40 bg-rail`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-medium text-graphite">{unpriced ? 'Next: book the measure' : 'Next: book a visit'}</p>
            <PrimaryLink href={`/business/calendar/new?job=${current.id}`}>Book a visit</PrimaryLink>
          </div>
          {alreadyMeasured}
        </div>
      )
    }
    if (alreadyMeasured) return <div className={`${box} border-line bg-rail !py-1`}>{alreadyMeasured}</div>
    if (
      manager &&
      current.invoices.every((i) => i.status === InvoiceStatus.VOID || i.status === InvoiceStatus.DRAFT) &&
      ([JobStatus.BUSINESS_COMPLETED, JobStatus.COMPLETED] as JobStatus[]).includes(current.status)
    ) {
      return (
        <div
          className={`${box} flex flex-col gap-3 border-signal/40 bg-rail sm:flex-row sm:items-center sm:justify-between`}
        >
          <p className="font-medium text-graphite">Next: send the invoice</p>
          <PrimaryLink href={`/business/invoices/new?job=${current.id}`}>
            {current.invoices.some((i) => i.status === InvoiceStatus.DRAFT)
              ? 'Continue the draft'
              : 'Create invoice'}
          </PrimaryLink>
        </div>
      )
    }
    return null
  }
  // Only the two people on the job's message thread can open it, and only the
  // business the review is about can reply. Same rules as the actions.
  const inConversation =
    !!job.customerId && !!job.workerId && (job.customerId === session.userId || job.workerId === session.userId)
  const canReply =
    job.workerId === session.userId || (!!job.organizationId && job.organizationId === session.organizationId)
  const canPostUpdates =
    actor !== 'customer' &&
    (
      [
        JobStatus.ACCEPTED,
        JobStatus.PAYMENT_CONFIRMED,
        JobStatus.SCHEDULED,
        JobStatus.IN_PROGRESS,
        JobStatus.BUSINESS_COMPLETED,
      ] as JobStatus[]
    ).includes(job.status)

  return (
    <>
      {actor !== 'customer' && <BusinessTop />}
      <div className="mx-auto w-full max-w-shell px-4 py-6 sm:py-8">
        <PageHeader
          title={jobTitle(job)}
          subtitle={<JobStatusBadge status={job.status} viewer={viewer} className="mt-1" />}
          back={
            actor === 'technician'
              ? { href: '/today', label: 'Today' }
              : manager
                ? { href: '/business/jobs', label: 'Jobs' }
                : { href: '/jobs', label: 'Jobs' }
          }
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div className="min-w-0">
            {booked && actor === 'customer' && job.status === JobStatus.REQUESTED && (
              <div className="mb-5">
                <Notice tone="ok">
                  <span className="font-semibold">Requested.</span> You pay only after you accept the final price.
                </Notice>
              </div>
            )}
            {query.paid === '1' && actor === 'customer' && (
              <div className="mb-5">
                <Notice tone="ok">
                  {job.status === JobStatus.AWAITING_PAYMENT
                    ? 'Thanks. Stripe is confirming your payment; this page updates once it does.'
                    : 'Payment confirmed. Thank you.'}
                </Notice>
              </div>
            )}
            {query.payment === 'cancelled' && actor === 'customer' && (
              <div className="mb-5">
                <Notice>Payment cancelled. Nothing was charged.</Notice>
              </div>
            )}

            <NextStep />

            {/* Contact details appear only once a job exists — that is the
              point at which both sides have agreed to work together. */}
            {counterparty.name && (
              <Card className="mb-5">
                <p className="text-micro text-zinc-deep">{counterpartyLabel}</p>
                {manager && job.businessCustomer ? (
                  <Link
                    href={`/business/customers/${job.businessCustomer.id}`}
                    className="font-semibold text-signal hover:text-signal-hover"
                  >
                    {counterparty.name}
                  </Link>
                ) : (
                  <p className="font-semibold text-graphite">{counterparty.name}</p>
                )}
                {actor !== 'customer' && location && (
                  <p className="mt-0.5 text-sm text-graphite-soft">{location}</p>
                )}
                {actor !== 'customer' && job.property?.accessNotes && (
                  <p className="mt-1 text-sm text-graphite">Access: {job.property.accessNotes}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {counterparty.phone && (
                    <a href={`tel:${counterparty.phone.replace(/\s+/g, '')}`} className={contactLink}>
                      Call {counterparty.phone}
                    </a>
                  )}
                  {inConversation && <OpenConversationButton jobId={job.id} label="Message" />}
                  {counterparty.email && (
                    <a href={`mailto:${counterparty.email}`} className={contactLink}>
                      Email
                    </a>
                  )}
                  {actor !== 'customer' && location && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
                      target="_blank"
                      rel="noreferrer"
                      className={contactLink}
                    >
                      Open in maps
                    </a>
                  )}
                </div>
              </Card>
            )}

            <Card className="mb-5">
              <SectionTitle>The work</SectionTitle>
              <p className="whitespace-pre-wrap text-sm text-graphite">
                {workDescription(job.description, booking ? { estimate: job.priceType === 'ESTIMATE' } : null)}
              </p>
              {job.quote?.message && (
                <div className="mt-4 border-t border-line pt-3">
                  <p className="text-micro text-zinc-deep">What the quote covers</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-graphite">{job.quote.message}</p>
                </div>
              )}
              {booking && (
                <Link
                  href={`/quotes/${booking.reference}`}
                  className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover"
                >
                  View the quote
                </Link>
              )}
            </Card>

            {moves.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-3 text-base font-semibold text-graphite">Update this job</h2>
                <JobTransitionControls jobId={job.id} transitions={moves} current={job.status} />
              </section>
            )}

            {actor !== 'customer' && job.workerReview && (
              <section className="mt-8 scroll-mt-24" id="review">
                <h2 className="mb-3 text-base font-semibold text-graphite">Customer review</h2>
                <div className="rounded border border-line bg-rail p-4">
                  <p className="text-caution" aria-label={`${job.workerReview.rating} out of 5`}>
                    {'★'.repeat(job.workerReview.rating)}
                    <span className="text-line">{'★'.repeat(5 - job.workerReview.rating)}</span>
                    {job.workerReview.status === 'HIDDEN' && (
                      <span className="ml-2 text-sm text-zinc-deep">(hidden by Doorlink)</span>
                    )}
                  </p>
                  {job.workerReview.body && (
                    <p className="mt-2 whitespace-pre-line text-sm text-graphite">{job.workerReview.body}</p>
                  )}
                  {canReply && (
                    <ReviewReplyForm reviewId={job.workerReview.id} existing={job.workerReview.workerReply} />
                  )}
                </div>
              </section>
            )}

            {actor === 'customer' && isReviewable(job.status) && (
              <section className="mt-8 scroll-mt-24" id="review">
                <h2 className="mb-3 text-base font-semibold text-graphite">
                  {job.workerReview ? 'Your review' : 'Leave a review'}
                </h2>
                <ReviewForm
                  jobId={job.id}
                  uploads={mediaUploadsAvailable()}
                  existing={
                    job.workerReview
                      ? {
                          rating: job.workerReview.rating,
                          body: job.workerReview.body,
                          workmanship: job.workerReview.workmanship,
                          communication: job.workerReview.communication,
                          valueForMoney: job.workerReview.valueForMoney,
                          punctuality: job.workerReview.punctuality,
                          recommend: job.workerReview.recommend,
                          photoCount: job.workerReview.photoKeys.length,
                        }
                      : null
                  }
                />
                {job.workerReview?.status === 'HIDDEN' && (
                  <p className="mt-2 text-sm text-caution">
                    This review is hidden by Doorlink
                    {job.workerReview.moderationNote ? `: ${job.workerReview.moderationNote}` : '.'}
                  </p>
                )}
                {job.workerReview?.workerReply && (
                  <div className="mt-3 rounded bg-rail px-3 py-2 text-sm">
                    <p className="text-micro font-medium text-zinc-deep">Reply from the business</p>
                    <p className="mt-1 whitespace-pre-line text-graphite">{job.workerReview.workerReply}</p>
                  </div>
                )}
              </section>
            )}

            {(job.updates.length > 0 || canPostUpdates) && (
              <section className="mt-8" aria-labelledby="updates-heading">
                <h2 id="updates-heading" className="mb-3 text-base font-semibold text-graphite">
                  Progress
                </h2>
                {canPostUpdates && (
                  <div className="mb-4 rounded border border-line bg-rail p-4">
                    <JobUpdateForm jobId={job.id} uploads={mediaUploadsAvailable()} />
                  </div>
                )}
                <ol className="flex flex-col gap-2">
                  {job.updates.map((update) => (
                    <li key={update.id} className="rounded border border-line bg-rail px-4 py-3 text-sm">
                      <p className="text-micro text-zinc-deep">
                        {update.author.name} ·{' '}
                        {update.createdAt.toLocaleString('en-AU', {
                          timeZone: tz,
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                      {update.note && <p className="mt-1 whitespace-pre-line text-graphite">{update.note}</p>}
                      {update.photoKeys.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-2">
                          {update.photoKeys.map((photo) => (
                            <li key={photo}>
                              <a href={mediaUrl(photo)!} target="_blank" rel="noreferrer">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={mediaUrl(photo)!}
                                  alt="Job photo"
                                  className="size-24 rounded border border-line object-cover"
                                />
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {job.statusEvents.length > 0 && (
              <section className="mt-8">
                <h2 className="mb-3 text-base font-semibold text-graphite">History</h2>
                <ol className="flex flex-col gap-2">
                  {job.statusEvents.map((event) => (
                    <li key={event.id} className="rounded border border-line bg-rail px-4 py-3 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-medium text-graphite">
                          {event.fromStatus
                            ? `${statusLabel(event.fromStatus)} → ${statusLabel(event.toStatus)}`
                            : statusLabel(event.toStatus)}
                        </span>
                        <span className="text-micro text-zinc-deep">
                          {event.createdAt.toLocaleString('en-AU', {
                            timeZone: tz,
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                          {event.actor && ` · ${event.actor.name}`}
                        </span>
                      </div>
                      {event.note && <p className="mt-1 text-graphite-soft">{event.note}</p>}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>

          <aside className="flex min-w-0 flex-col gap-5">
            {workViewer && <JobWorkPanel jobId={job.id} viewer={workViewer} />}
            <Card>
              <h2 className="mb-3 text-base font-semibold text-graphite">Details</h2>
              <SpecList items={details} columns={1} />
            </Card>

            {/* The fee is between Doorlink and the business: it comes out of
              their side and never changes what the customer pays, so the
              customer sees the agreed price and nothing else. */}
            {job.transactions.length > 0 && (
              <Card>
                <h2 className="mb-3 text-base font-semibold text-graphite">Payments</h2>
                <ul className="flex flex-col gap-2">
                  {job.transactions.map((payment) => (
                    <li key={payment.id} className="rounded border border-line bg-rail p-3 text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium text-graphite">
                          {payment.kind === 'DEPOSIT'
                            ? 'Deposit'
                            : payment.kind === 'BALANCE'
                              ? 'Balance'
                              : 'Payment'}
                        </span>
                        <span className="font-semibold text-graphite">
                          {formatMoney(payment.grossCents, payment.currency)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-micro text-zinc-deep">
                        {isDirectPayment(payment)
                          ? directPaymentLabel({ paid: covered.has(payment.id), closed, viewer: actor === 'customer' ? 'customer' : 'business' })
                          : TRANSACTION_STATUS_LABELS[payment.status]}
                        {payment.refundedCents > 0 &&
                          ` · ${formatMoney(payment.refundedCents, payment.currency)} refunded`}
                      </p>
                      {/* The fee is between Doorlink and the business: it comes out of
                        their side and never changes what the customer pays, so the
                        customer sees the price and nothing else. */}
                      {(actor === 'worker' || actor === 'admin') && (
                        <dl className="mt-2 border-t border-line pt-2 text-micro">
                          <div className="flex justify-between">
                            <dt className="text-graphite-soft">
                              Doorlink fee ({formatCommissionRate(payment.commissionRateBps)}{gstInPrice ? ' of ex GST' : ''})
                              {isDirectPayment(payment) && ', recorded but not taken from this payment'}
                            </dt>
                            <dd className="shrink-0 pl-3 text-graphite">
                              {isDirectPayment(payment) ? '' : '−'}{formatMoney(payment.commissionCents, payment.currency)}
                            </dd>
                          </div>
                          {payment.processingFeeCents !== null && (
                            <div className="flex justify-between">
                              <dt className="text-graphite-soft">Stripe card fee</dt>
                              <dd className="text-graphite">
                                −{formatMoney(payment.processingFeeCents, payment.currency)}
                              </dd>
                            </div>
                          )}
                          <div className="flex justify-between font-medium">
                            <dt className="text-graphite">
                              {actor === 'worker' ? 'You receive' : 'Business receives'}
                            </dt>
                            <dd className="text-graphite">
                              {formatMoney(
                                isDirectPayment(payment) ? payment.grossCents : payment.workerPayoutCents - (payment.processingFeeCents ?? 0),
                                payment.currency
                              )}
                            </dd>
                          </div>
                        </dl>
                      )}
                    </li>
                  ))}
                </ul>
                {!job.transactions.some((t) => t.stripeAccountId) &&
                  !isConnected('payments') &&
                  (actor === 'worker' || actor === 'admin') && (
                    <p className="mt-3 text-micro text-graphite-soft">
                      Online payments are off, so the customer pays{' '}
                      {actor === 'worker' ? 'you' : 'the business'} directly.
                    </p>
                  )}
              </Card>
            )}
          </aside>
        </div>
      </div>
    </>
  )
}
