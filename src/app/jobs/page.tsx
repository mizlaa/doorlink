import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { formatMoney } from '@/lib/money'
import { ACTIVE_JOB_STATUSES } from '@/lib/marketplace'
import { NotConnected } from '@/components/ui/NotConnected'
import type { JobStatus, PricedProduct } from '@prisma/client'
import { can } from '@/lib/rbac'
import { jobTitle, type TitledJob } from '@/lib/jobs/title'
import { BusinessTop } from '@/components/business/BusinessShell'
import { Empty, PageHeader, PrimaryLink, SecondaryLink, SectionTitle } from '@/components/business/ui'
import { JobStatusBadge } from '@/components/jobs/JobStatusBadge'

export const metadata: Metadata = { title: 'Jobs' }

export default async function JobsPage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()

  let jobs
  try {
    jobs = await prisma.job.findMany({
      where: { OR: [{ customerId: session.userId }, { workerId: session.userId }] },
      orderBy: { updatedAt: 'desc' },
      include: {
        customer: { select: { id: true, name: true } },
        businessCustomer: { select: { name: true } },
        worker: { select: { id: true, name: true, technicianProfile: { select: { businessName: true } } } },
        lead: { select: { title: true } },
        automatedQuote: { select: { product: true, widthMm: true, heightMm: true, businessName: true } },
        organization: { select: { name: true } },
        business: { select: { timezone: true } },
      },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <div className="mx-auto max-w-shell px-4 py-10">
        <NotConnected feature="Jobs" />
      </div>
    )
  }

  const active = jobs.filter((job) => ACTIVE_JOB_STATUSES.includes(job.status))
  const finished = jobs.filter((job) => !ACTIVE_JOB_STATUSES.includes(job.status))

  const worker = can(session.role, 'marketplace:quote')

  return (
    <>
      <BusinessTop />
      <div className="mx-auto w-full max-w-shell px-4 py-6 sm:py-8">
        <PageHeader
          title={worker ? 'Your own jobs' : 'Jobs'}
          subtitle={worker ? 'Work you were hired for, or hired someone to do.' : undefined}
        />
        {jobs.length === 0 ? (
          <Empty
            title="No jobs yet"
            action={
              worker ? (
                <SecondaryLink href="/leads">Open the job board</SecondaryLink>
              ) : (
                <PrimaryLink href="/configure">Design a door or gate</PrimaryLink>
              )
            }
          >
            {worker
              ? 'Quote on one to get started.'
              : 'Design it, compare quotes, then book. Your job shows here.'}
          </Empty>
        ) : (
          <>
            <JobSection
              title={`Active (${active.length})`}
              jobs={active}
              userId={session.userId}
              emptyLabel="Nothing active right now."
            />
            {finished.length > 0 && (
              <JobSection
                title={`Finished (${finished.length})`}
                jobs={finished}
                userId={session.userId}
                emptyLabel=""
              />
            )}
          </>
        )}
      </div>
    </>
  )
}

type JobRow = TitledJob & {
  id: string
  reference: string
  status: JobStatus
  agreedPriceCents: number | null
  currency: string
  scheduledAt: Date | null
  customerId: string | null
  customer: { id: string; name: string } | null
  worker: { id: string; name: string; technicianProfile: { businessName: string | null } | null } | null
  organization: { name: string } | null
  business: { timezone: string } | null
  businessCustomer: { name: string } | null
  automatedQuote: { product: PricedProduct; widthMm: number; heightMm: number; businessName: string } | null
}

function JobSection({
  title,
  jobs,
  userId,
  emptyLabel,
}: {
  title: string
  jobs: JobRow[]
  userId: string
  emptyLabel: string
}) {
  return (
    <section className="mb-10">
      <SectionTitle>{title}</SectionTitle>
      {jobs.length === 0 ? (
        <p className="text-sm text-graphite-soft">{emptyLabel}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {jobs.map((job) => {
            const viewingAsCustomer = job.customerId === userId
            const counterparty = viewingAsCustomer
              ? job.automatedQuote?.businessName ||
                job.organization?.name ||
                job.worker?.technicianProfile?.businessName ||
                job.worker?.name ||
                'Not assigned yet'
              : job.customer?.name || job.businessCustomer?.name || 'Not named'

            return (
              <li key={job.id}>
                <Link
                  href={`/jobs/${job.id}`}
                  className="block rounded-lg border border-line bg-rail p-4 shadow-panel transition-colors hover:border-signal sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-graphite">{jobTitle(job)}</p>
                      <p className="mt-1 font-code text-micro text-zinc-deep">{job.reference}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {job.agreedPriceCents !== null && (
                        <span className="font-medium text-graphite">
                          {formatMoney(job.agreedPriceCents, job.currency)}
                        </span>
                      )}
                      <JobStatusBadge
                        status={job.status}
                        viewer={viewingAsCustomer ? 'customer' : 'business'}
                      />
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-zinc-deep">
                    {viewingAsCustomer ? 'Business' : 'Customer'}: {counterparty}
                    {job.scheduledAt &&
                      ` · booked for ${job.scheduledAt.toLocaleDateString('en-AU', {
                        timeZone: job.business?.timezone ?? 'Australia/Sydney',
                        day: 'numeric',
                        month: 'short',
                      })}`}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
