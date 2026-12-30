import type { Metadata } from 'next'
import Link from 'next/link'
import { JobStatus, type Prisma } from '@prisma/client'
import { businessPage } from '@/lib/business/guard'
import { linkBusinessJobs } from '@/lib/business/links'
import { LIVE_VISIT, OPEN_JOB_STATUSES, TO_PRICE } from '@/lib/business/overview'
import { jobTitle } from '@/lib/jobs/title'
import { formatMoney } from '@/lib/money'
import { prisma } from '@/lib/prisma'
import { formatInZone } from '@/lib/timezone'
import { Empty, PageHeader, PrimaryLink, SecondaryLink } from '@/components/business/ui'
import { JobStatusBadge } from '@/components/jobs/JobStatusBadge'
import { Input } from '@/components/ui/Field'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Jobs' }

const FILTERS: Array<{ id: string; label: string; where: Prisma.JobWhereInput }> = [
  { id: 'open', label: 'Open', where: { status: { in: OPEN_JOB_STATUSES } } },
  { id: 'new', label: 'To confirm', where: { status: JobStatus.REQUESTED } },
  { id: 'price', label: 'To price', where: TO_PRICE },
  {
    id: 'unscheduled',
    label: 'No visit',
    where: {
      status: { in: [JobStatus.ACCEPTED, JobStatus.PAYMENT_CONFIRMED, JobStatus.SCHEDULED] },
      appointments: { none: { status: { in: LIVE_VISIT } } },
      NOT: TO_PRICE,
    },
  },
  { id: 'done', label: 'Done', where: { status: JobStatus.COMPLETED } },
  { id: 'all', label: 'All', where: {} },
]

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string; q?: string }>
}) {
  const gate = await businessPage('MANAGER', '/business/jobs')
  if (!gate.ok) return gate.screen
  const { business } = gate
  await linkBusinessJobs(business)
  const params = await searchParams
  const filter = FILTERS.find((f) => f.id === params.show) ?? FILTERS[0]
  const q = (params.q ?? '').trim().slice(0, 60)
  const search: Prisma.JobWhereInput = q
    ? {
        OR: [
          { reference: { contains: q, mode: 'insensitive' } },
          { title: { contains: q, mode: 'insensitive' } },
          { businessCustomer: { name: { contains: q, mode: 'insensitive' } } },
          { property: { suburb: { contains: q, mode: 'insensitive' } } },
        ],
      }
    : {}

  const jobs = await prisma.job.findMany({
    where: { businessId: business.businessId, ...filter.where, ...search },
    orderBy: { updatedAt: 'desc' },
    take: 200,
    select: {
      id: true,
      reference: true,
      title: true,
      description: true,
      status: true,
      agreedPriceCents: true,
      currency: true,
      updatedAt: true,
      lead: { select: { title: true } },
      automatedQuote: { select: { product: true, widthMm: true, heightMm: true } },
      businessCustomer: { select: { name: true } },
      property: { select: { suburb: true } },
      appointments: {
        where: { status: { in: LIVE_VISIT } },
        orderBy: { startsAt: 'asc' },
        take: 1,
        select: { startsAt: true, technician: { select: { name: true } } },
      },
    },
  })

  return (
    <>
      <PageHeader title="Jobs" action={<PrimaryLink href="/business/calendar/new">Book a visit</PrimaryLink>} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex flex-wrap gap-1.5" aria-label="Show">
          {FILTERS.map((f) => (
            <Link
              key={f.id}
              href={f.id === 'open' ? '/business/jobs' : `/business/jobs?show=${f.id}`}
              aria-current={filter.id === f.id ? 'true' : undefined}
              className={cn(
                'inline-flex h-11 items-center rounded-full border px-3.5 text-sm font-medium',
                filter.id === f.id
                  ? 'border-graphite bg-graphite text-paper'
                  : 'border-line bg-rail text-graphite-soft hover:text-graphite'
              )}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <form className="sm:w-64" role="search">
          {filter.id !== 'open' && <input type="hidden" name="show" value={filter.id} />}
          <Input name="q" defaultValue={q} placeholder="Customer, suburb or JOB-…" aria-label="Search jobs" />
        </form>
      </div>

      {jobs.length === 0 ? (
        <Empty
          title={q ? 'No match' : filter.id === 'open' ? 'No open jobs' : 'Nothing here'}
          action={
            !q && filter.id === 'open' ? (
              <SecondaryLink href="/business/requests">See requests</SecondaryLink>
            ) : undefined
          }
        >
          {q
            ? 'No jobs match that search.'
            : 'Jobs appear here when you accept a request or a customer books one of your quotes.'}
        </Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-rail">
          {jobs.map((job) => {
            const visit = job.appointments[0]
            return (
              <li key={job.id}>
                <Link
                  href={`/jobs/${job.id}`}
                  className="flex flex-col gap-2 px-4 py-3.5 hover:bg-paper sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="min-w-0">
                    <span className="line-clamp-2 font-medium text-graphite sm:line-clamp-1">
                      {jobTitle(job)}
                    </span>
                    <span className="block truncate text-micro text-zinc-deep">
                      {job.businessCustomer?.name ?? 'Customer'}
                      {job.property ? `, ${job.property.suburb}` : ''} · {job.reference}
                    </span>
                    {visit && (
                      <span className="block text-micro text-graphite">
                        Visit{' '}
                        {formatInZone(visit.startsAt, business.timezone, {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                        {visit.technician ? ` with ${visit.technician.name}` : ''}
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <JobStatusBadge status={job.status} viewer="business" />
                    {job.agreedPriceCents ? (
                      <span className="text-sm font-medium tabular-nums text-graphite">
                        {formatMoney(job.agreedPriceCents, job.currency)}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
