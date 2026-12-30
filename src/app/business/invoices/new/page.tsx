import { randomUUID } from 'node:crypto'
import type { Metadata } from 'next'
import Link from 'next/link'
import { InvoiceStatus, type Prisma } from '@prisma/client'
import { businessPage } from '@/lib/business/guard'
import { formatAddress } from '@/lib/business/crm'
import { jobTitle } from '@/lib/jobs/title'
import { linkBusinessJobs } from '@/lib/business/links'
import { invoiceNumberLabel } from '@/lib/invoices/money'
import { BILLABLE_STATUSES, invoiceProblem } from '@/lib/invoices/readiness'
import { formatMoney } from '@/lib/money'
import { prisma } from '@/lib/prisma'
import { Card, Notice, PageHeader } from '@/components/business/ui'
import { Steps } from '../Steps'
import { StartForm } from './StartForm'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'New invoice' }

const JOB_SELECT = {
  id: true,
  status: true,
  reference: true,
  title: true,
  description: true,
  lead: { select: { title: true } },
  automatedQuote: { select: { product: true, widthMm: true, heightMm: true } },
  agreedPriceCents: true,
  currency: true,
  businessCustomerId: true,
  businessCustomer: { select: { name: true } },
  property: { select: { addressLine: true, suburb: true, state: true, postcode: true } },
  invoices: { where: { status: InvoiceStatus.ISSUED }, orderBy: { number: 'desc' }, select: { number: true } },
} satisfies Prisma.JobSelect

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ job?: string; customer?: string }> }) {
  const gate = await businessPage('MANAGER', '/business/invoices/new')
  if (!gate.ok) return gate.screen
  const { business } = gate
  const params = await searchParams

  // Older jobs may not carry the customer's record yet.
  if (params.job) await linkBusinessJobs(business)

  const [requested, others, customers] = await Promise.all([
    // The job they came from is always looked up itself, so it can never turn into another one.
    params.job ? prisma.job.findFirst({ where: { id: params.job, businessId: business.businessId }, select: JOB_SELECT }) : null,
    prisma.job.findMany({
      where: {
        businessId: business.businessId,
        status: { in: BILLABLE_STATUSES },
        businessCustomerId: { not: null },
        // Still waiting for a price the customer has accepted.
        NOT: { agreedPriceCents: null, status: { in: ['ACCEPTED', 'SCHEDULED', 'IN_PROGRESS'] } },
        // Jobs that haven't been invoiced yet come first; one with an issued invoice drops off.
        invoices: { none: { status: 'ISSUED' } },
        ...(params.job ? { id: { not: params.job } } : {}),
      },
      orderBy: [{ completedAt: 'desc' }, { updatedAt: 'desc' }],
      take: 30,
      select: JOB_SELECT,
    }),
    prisma.businessCustomer.findMany({
      where: { businessId: business.businessId, archivedAt: null },
      orderBy: { name: 'asc' },
      take: 400,
      select: { id: true, name: true, email: true, phone: true, properties: { take: 1, orderBy: { createdAt: 'desc' }, select: { suburb: true, postcode: true } } },
    }),
  ])
  const problem = !params.job
    ? null
    : !requested
      ? 'That job isn’t one of yours, so it can’t be invoiced here.'
      : (invoiceProblem(requested) ??
        (requested.businessCustomerId ? null : 'This job has no customer on it. Pick the customer below instead.'))
  const usable = requested && !problem ? requested : null
  const jobs = usable ? [usable, ...others] : others
  const billed = usable?.invoices[0]
  const preselected = usable ? `job:${usable.id}` : !params.job && params.customer && customers.some((c) => c.id === params.customer) ? `customer:${params.customer}` : null

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="New invoice" back={{ href: '/business/invoices', label: 'Invoices' }} />
      <Steps current={1} />
      {problem && (
        <div className="mb-5">
          <Notice tone="warn">
            <p className="font-semibold">{requested ? `Job ${requested.reference} can’t be invoiced` : 'We couldn’t use that job'}</p>
            <p className="mt-1">{problem}</p>
            {requested && (
              <Link href={`/jobs/${requested.id}`} className="mt-1 inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover">
                Back to the job
              </Link>
            )}
          </Notice>
        </div>
      )}
      {billed && (
        <div className="mb-5">
          <Notice>This job already has {invoiceNumberLabel(billed.number)}. This makes another invoice, with no items on it yet.</Notice>
        </div>
      )}
      <Card>
        <StartForm
          preselected={preselected}
          submissionKey={randomUUID()}
          jobs={jobs.map((j) => ({
            value: `job:${j.id}`,
            title: jobTitle(j),
            detail: [j.businessCustomer?.name ?? 'Customer', formatAddress(j.property), j.reference].filter(Boolean).join(' · '),
            // Already billed: the agreed price isn't what this next invoice will be.
            amount: j.agreedPriceCents !== null && j.invoices.length === 0 ? formatMoney(j.agreedPriceCents, j.currency) : null,
          }))}
          customers={customers.map((c) => ({
            value: `customer:${c.id}`,
            title: c.name,
            detail: [c.properties[0] ? `${c.properties[0].suburb} ${c.properties[0].postcode}` : null, c.email, c.phone].filter(Boolean).join(' · ') || 'No contact details yet',
            amount: null,
          }))}
        />
      </Card>
    </div>
  )
}
