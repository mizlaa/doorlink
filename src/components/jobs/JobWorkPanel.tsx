import Link from 'next/link'
import { AppointmentStatus, InvoiceStatus, JobStatus } from '@prisma/client'
import { KIND_LABELS } from '@/lib/appointments/rules'
import { parseDesign } from '@/lib/configurator/design'
import { DesignSummary } from '@/components/designer/DesignSummary'
import { invoiceNumberLabel, PAYMENT_STATE_LABELS, paymentState } from '@/lib/invoices/money'
import { invoiceProblem } from '@/lib/invoices/readiness'
import { formatMoney } from '@/lib/money'
import { prisma } from '@/lib/prisma'
import { formatInZone, formatTimeRange, formatWhen } from '@/lib/timezone'

const VISIT_LABELS: Record<AppointmentStatus, string> = {
  BOOKED: 'Booked',
  EN_ROUTE: 'On the way',
  IN_PROGRESS: 'On site',
  COMPLETED: 'Done',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'Missed',
}

/** Stages a visit can be booked in. */
const BOOKABLE: JobStatus[] = [JobStatus.ACCEPTED, JobStatus.PAYMENT_CONFIRMED, JobStatus.SCHEDULED, JobStatus.IN_PROGRESS]
const MOVABLE: AppointmentStatus[] = [AppointmentStatus.BOOKED, AppointmentStatus.EN_ROUTE]

/** What to say when a job has no visits, for the stage it is at. */
function noVisits(status: JobStatus, bookedFor: string | null, customer: boolean): string {
  // Older jobs were given a time without a visit in the calendar.
  if (status === JobStatus.SCHEDULED && bookedFor) return customer ? `Booked for ${bookedFor}.` : `Set for ${bookedFor}, but not in your calendar yet.`
  if (!customer) return 'None booked.'
  switch (status) {
    case JobStatus.IN_PROGRESS:
      return 'The work is under way.'
    case JobStatus.BUSINESS_COMPLETED:
    case JobStatus.COMPLETED:
      return 'The work is finished.'
    case JobStatus.DECLINED:
    case JobStatus.CANCELLED:
    case JobStatus.DISPUTED:
      return 'No visits are booked.'
    default:
      return 'The business will book a time with you.'
  }
}

/**
 * The work on a job, linked: the design, the visits and the
 * invoices. The business sees links to manage each; the customer sees their
 * visit times and invoices; a technician sees the visits only.
 */
export async function JobWorkPanel({
  jobId,
  viewer,
}: {
  jobId: string
  viewer: 'manager' | 'technician' | 'customer'
}) {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      businessId: true,
      status: true,
      agreedPriceCents: true,
      scheduledAt: true,
      business: { select: { timezone: true } },
      design: { select: { id: true, name: true, spec: true } },
      appointments: {
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          kind: true,
          status: true,
          startsAt: true,
          endsAt: true,
          technician: { select: { name: true } },
        },
      },
      invoices: {
        where: viewer === 'customer' ? { status: { not: InvoiceStatus.DRAFT } } : {},
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          number: true,
          status: true,
          totalCents: true,
          paidCents: true,
          dueDate: true,
          currency: true,
        },
      },
    },
  })
  if (!job?.businessId) return null
  const tz = job.business?.timezone ?? 'Australia/Sydney'
  const visits = job.appointments.filter(
    (a) => viewer !== 'customer' || a.status !== AppointmentStatus.CANCELLED
  )
  const invoices = viewer === 'technician' ? [] : job.invoices
  const manager = viewer === 'manager'
  const billingProblem = invoiceProblem(job)
  const hasDraft = invoices.some((i) => i.status === InvoiceStatus.DRAFT)
  const hasIssued = invoices.some((i) => i.status === InvoiceStatus.ISSUED)

  return (
    <div className="flex flex-col gap-5 rounded-lg border border-line bg-rail p-4 shadow-panel sm:p-5">
      {job.design && (
        <div className="text-sm">
          <h2 className="mb-2 text-base font-semibold text-graphite">Design</h2>
          <DesignSummary spec={parseDesign(job.design.spec)} title={job.design.name || undefined} compact />
          <Link
            href={`/configure?spec=${encodeURIComponent(JSON.stringify(parseDesign(job.design.spec)))}`}
            className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
          >
            Open in 3D
          </Link>
        </div>
      )}

      <div className="text-sm">
        <h2 className="mb-1 flex items-center justify-between text-base font-semibold text-graphite">
          Visits
          {manager && BOOKABLE.includes(job.status) && (
            <Link
              href={`/business/calendar/new?job=${job.id}`}
              className="-my-2 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover"
            >
              Book a visit
            </Link>
          )}
        </h2>
        {visits.length === 0 ? (
          <p className="text-graphite-soft">
            {noVisits(job.status, job.scheduledAt && formatWhen(job.scheduledAt, tz), viewer === 'customer')}
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {visits.map((visit) => {
              const body = (
                <>
                  <span className="block font-medium text-graphite">
                    {KIND_LABELS[visit.kind]} ·{' '}
                    {formatInZone(visit.startsAt, tz, { weekday: 'short', day: 'numeric', month: 'short' })},{' '}
                    {formatTimeRange(visit.startsAt, visit.endsAt, tz)}
                  </span>
                  <span className="block text-micro text-zinc-deep">
                    {VISIT_LABELS[visit.status]}
                    {visit.technician
                      ? ` · ${visit.technician.name}`
                      : viewer === 'customer'
                        ? ''
                        : ' · no technician yet'}
                  </span>
                </>
              )
              return (
                <li key={visit.id} className="flex items-center justify-between gap-3">
                  {viewer === 'customer' ? (
                    <div>{body}</div>
                  ) : (
                    <Link
                      href={manager ? `/business/calendar/${visit.id}` : `/today#visit-${visit.id}`}
                      className="block py-1.5 hover:text-signal"
                    >
                      {body}
                    </Link>
                  )}
                  {manager && MOVABLE.includes(visit.status) && (
                    <Link
                      href={`/business/calendar/${visit.id}#move`}
                      className="inline-flex min-h-11 shrink-0 items-center font-medium text-signal hover:text-signal-hover"
                    >
                      Reschedule
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {viewer !== 'technician' && (
        <div className="text-sm">
          <h2 className="mb-1 flex items-center justify-between text-base font-semibold text-graphite">
            Invoices
            {manager && !billingProblem && (
              <Link
                href={`/business/invoices/new?job=${job.id}`}
                className="-my-2 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover"
              >
                {hasDraft ? 'Continue draft' : hasIssued ? 'Add another' : 'Create invoice'}
              </Link>
            )}
          </h2>
          {invoices.length === 0 ? (
            <p className="text-graphite-soft">{viewer === 'customer' ? 'None yet.' : (billingProblem ?? 'Not invoiced yet.')}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {invoices.map((invoice) => (
                <li key={invoice.id}>
                  <Link
                    href={
                      viewer === 'customer'
                        ? `/invoices/${invoice.id}`
                        : invoice.status === InvoiceStatus.DRAFT
                          ? `/business/invoices/${invoice.id}/edit`
                          : `/business/invoices/${invoice.id}`
                    }
                    className="flex min-h-11 items-center justify-between gap-2 hover:text-signal"
                  >
                    <span className="font-medium text-graphite">
                      {invoice.status === InvoiceStatus.DRAFT
                        ? 'Draft invoice'
                        : invoiceNumberLabel(invoice.number)}
                    </span>
                    <span className="text-micro text-zinc-deep">
                      {invoice.status !== InvoiceStatus.DRAFT &&
                        `${formatMoney(invoice.totalCents, invoice.currency)} · `}
                      {PAYMENT_STATE_LABELS[paymentState(invoice)]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
