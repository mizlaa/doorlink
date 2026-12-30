import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AppointmentStatus, InvoicePaymentStatus, InvoiceStatus } from '@prisma/client'
import { getSession } from '@/lib/auth'
import { VISIT_STILL_ON } from '@/lib/appointments'
import { KIND_LABELS } from '@/lib/appointments/rules'
import { logoUrl } from '@/lib/branding/brand'
import { parseDesign } from '@/lib/configurator/design'
import { describeSpec } from '@/lib/configurator/options'
import { invoiceNumberLabel, PAYMENT_STATE_LABELS, paymentState, receiptNumberLabel } from '@/lib/invoices/money'
import { jobStatus, LEAD_STATUS_LABELS } from '@/lib/labels'
import { formatMoney } from '@/lib/money'
import { businessCard, decodeBusinessKey } from '@/lib/pricing/business'
import { PageHeader, PrimaryLink, SecondaryLink } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { jobTitle } from '@/lib/jobs/title'
import { prisma } from '@/lib/prisma'
import { formatInZone, formatTimeRange } from '@/lib/timezone'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'My home', robots: { index: false } }

const REQUEST_LABELS = { OPEN: 'Waiting for a company', ACCEPTED: 'Accepted', CANCELLED: 'Cancelled', CLOSED: 'No company took it' } as Record<string, string>

/**
 * The customer's own records, in one place: designs, requests and quotes,
 * visits, invoices and receipts. Every query is keyed on the signed-in
 * customer, and each company's work carries that company's name and logo.
 */
export default async function PortalPage({ searchParams }: { searchParams: Promise<{ company?: string }> }) {
  const session = await getSession()
  if (!session) redirect('/sign-in?next=/portal')
  const only = (await searchParams).company ?? null
  const mine = { userId: session.userId }
  const businessFilter = only ? { business: { businessKey: only } } : {}

  const [designs, requests, quotes, jobs, visits, invoices, leads] = await Promise.all([
    only ? Promise.resolve([]) : prisma.doorConfiguration.findMany({ where: { userId: session.userId }, orderBy: { updatedAt: 'desc' }, take: 6, select: { id: true, name: true, spec: true } }),
    only ? Promise.resolve([]) : prisma.serviceRequest.findMany({ where: { customerId: session.userId }, orderBy: { createdAt: 'desc' }, take: 10, select: { reference: true, status: true, suburb: true, createdAt: true, widthMm: true, heightMm: true } }),
    only ? Promise.resolve([]) : prisma.automatedQuote.findMany({ where: { customerId: session.userId }, orderBy: { createdAt: 'desc' }, take: 10, select: { reference: true, businessName: true, status: true, createdAt: true } }),
    prisma.job.findMany({ where: { customerId: session.userId, ...businessFilter }, orderBy: { updatedAt: 'desc' }, take: 20, select: { id: true, reference: true, title: true, description: true, status: true, lead: { select: { title: true } }, automatedQuote: { select: { product: true, widthMm: true, heightMm: true } }, business: { select: { businessKey: true } } } }),
    prisma.appointment.findMany({
      where: { ...VISIT_STILL_ON, customer: mine, ...businessFilter, status: { in: [AppointmentStatus.BOOKED, AppointmentStatus.EN_ROUTE, AppointmentStatus.IN_PROGRESS] }, endsAt: { gte: new Date() } },
      orderBy: { startsAt: 'asc' },
      take: 10,
      select: { id: true, kind: true, status: true, startsAt: true, endsAt: true, jobId: true, technician: { select: { name: true } }, business: { select: { businessKey: true, timezone: true } }, property: { select: { addressLine: true, suburb: true } } },
    }),
    prisma.invoice.findMany({
      where: { customer: mine, ...businessFilter, status: { not: InvoiceStatus.DRAFT } },
      orderBy: { issuedAt: 'desc' },
      take: 30,
      select: { id: true, number: true, status: true, totalCents: true, paidCents: true, dueDate: true, currency: true, logoVersionId: true, business: { select: { businessKey: true } }, payments: { where: { status: InvoicePaymentStatus.CONFIRMED }, select: { id: true, receiptNumber: true, amountCents: true } } },
    }),
    only
      ? Promise.resolve([])
      : prisma.lead.findMany({
          where: { customerId: session.userId },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, title: true, message: true, status: true, _count: { select: { quotes: true } } },
        }),
  ])

  const keys = [...new Set([...jobs.map((j) => j.business?.businessKey), ...visits.map((v) => v.business.businessKey), ...invoices.map((i) => i.business.businessKey)].filter((k): k is string => !!k))]
  const cards = new Map((await Promise.all(keys.map(async (k) => [k, await brandFor(k)] as const))).filter((entry): entry is readonly [string, { name: string; logo: string | null }] => !!entry[1]))
  const blank = [designs, requests, quotes, jobs, visits, invoices, leads].every((list) => list.length === 0)
  const company = only ? cards.get(only) : null
  const owing = invoices.filter((i) => i.status === InvoiceStatus.ISSUED && i.paidCents < i.totalCents)

  return (
    <Page width="reading">
      {company ? (
        <header className="mb-6 flex items-center gap-4">
          {company.logo && (
            // eslint-disable-next-line @next/next/no-img-element -- the company's own logo
            <img src={company.logo} alt="" className="h-12 max-w-[10rem] object-contain" />
          )}
          <div>
            <h1 className="text-2xl font-semibold text-graphite">{company.name}</h1>
            <Link href="/portal" className="text-sm font-medium text-signal hover:text-signal-hover">
              All my companies
            </Link>
          </div>
        </header>
      ) : (
        <PageHeader
          title="My home"
          subtitle="Your designs, requests, visits and invoices."
          action={blank ? undefined : <SecondaryLink href="/request-technician">Hire a pro</SecondaryLink>}
        />
      )}

      {blank && !only && (
        <section className="rounded-lg border border-line bg-rail p-6 shadow-panel sm:p-8">
          <h2 className="text-xl font-semibold tracking-tight text-graphite">Start your first project</h2>
          <p className="mt-2 max-w-prose text-graphite-soft">
            Design a door, gate, fence or shutter and compare prices, or tell local pros what needs doing. Everything you book, sign and pay for shows up here.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <PrimaryLink href="/configure">Design yours</PrimaryLink>
            <SecondaryLink href="/request-technician">Hire a pro</SecondaryLink>
          </div>
        </section>
      )}
      {blank && only && <p className="rounded-lg border border-line bg-rail p-4 text-sm text-graphite-soft">Nothing here yet. Visits, jobs and invoices from this company will show up here.</p>}

      {owing.length > 0 && (
        <Link href={`/invoices/${owing[0].id}`} className="mb-6 flex items-center justify-between gap-3 rounded-lg bg-signal p-4 text-white hover:bg-signal-hover">
          <span>
            <span className="block font-semibold">
              {owing.length === 1 ? `Invoice ${invoiceNumberLabel(owing[0].number)} to pay` : `${owing.length} invoices to pay`}
            </span>
            <span className="text-sm opacity-90">{formatMoney(owing.reduce((s, i) => s + i.totalCents - i.paidCents, 0))} owing</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      <Section title="Upcoming visits" show={visits.length > 0}>
        {visits.map((v) => (
          <Row
            key={v.id}
            href={v.jobId ? `/jobs/${v.jobId}` : null}
            title={KIND_LABELS[v.kind]}
            when={`${formatInZone(v.startsAt, v.business.timezone, { weekday: 'long', day: 'numeric', month: 'long' })}, ${formatTimeRange(v.startsAt, v.endsAt, v.business.timezone)}`}
            detail={[cards.get(v.business.businessKey)?.name, v.technician?.name, v.property ? `${v.property.addressLine}, ${v.property.suburb}` : null].filter(Boolean).join(' · ')}
          />
        ))}
      </Section>

      <Section title="Invoices and receipts" show={invoices.length > 0}>
        {invoices.map((i) => (
          <li key={i.id} className="py-3">
            <Link href={`/invoices/${i.id}`} className="flex items-center justify-between gap-3 hover:text-signal">
              <span className="min-w-0">
                <span className="block font-medium text-graphite">
                  {cards.get(i.business.businessKey)?.name ?? 'Invoice'} · {invoiceNumberLabel(i.number)}
                </span>
                <span className="block text-sm text-zinc-deep">
                  {formatMoney(i.totalCents, i.currency)} · {PAYMENT_STATE_LABELS[paymentState(i)]}
                </span>
              </span>
              <span aria-hidden="true" className="text-zinc-deep">→</span>
            </Link>
            {i.payments.length > 0 && (
              <span className="mt-1 flex flex-wrap gap-x-4 text-sm">
                {i.payments.map((p) => (
                  <a key={p.id} href={`/api/invoices/${i.id}/receipts/${p.id}`} className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover">
                    Receipt {receiptNumberLabel(p.receiptNumber)} ({formatMoney(p.amountCents, i.currency)})
                  </a>
                ))}
              </span>
            )}
          </li>
        ))}
      </Section>

      <Section title="Jobs" show={jobs.length > 0}>
        {jobs.map((j) => (
          <Row key={j.id} href={`/jobs/${j.id}`} title={jobTitle(j)} detail={[j.business ? cards.get(j.business.businessKey)?.name : null, j.reference, jobStatus(j.status, 'customer').label].filter(Boolean).join(' · ')} />
        ))}
      </Section>

      {!only && (
        <>
          <Section title="Jobs you posted" show={leads.length > 0} action={{ href: '/my-requests', label: 'See all' }}>
            {leads.map((l) => (
              <Row key={l.id} href={`/my-requests/${l.id}`} title={l.title ?? l.message.slice(0, 80)} detail={`${l._count.quotes} quote${l._count.quotes === 1 ? '' : 's'} · ${LEAD_STATUS_LABELS[l.status]}`} />
            ))}
          </Section>
          <Section title="Measure requests" show={requests.length > 0}>
            {requests.map((r) => (
              <Row key={r.reference} href={`/measure/${r.reference}`} title={`${r.widthMm} × ${r.heightMm} mm · ${r.suburb}`} detail={`${r.reference} · ${REQUEST_LABELS[r.status] ?? r.status}`} />
            ))}
          </Section>
          <Section title="Quotes" show={quotes.length > 0}>
            {quotes.map((q) => (
              <Row key={q.reference} href={`/quotes/${q.reference}`} title={q.businessName} detail={`${q.reference} · ${q.status === 'BOOKED' ? 'Booked' : q.status === 'ISSUED' ? 'Open' : q.status.toLowerCase()}`} />
            ))}
          </Section>
          <Section title="Designs" show={designs.length > 0} action={{ href: '/configure', label: 'Design a door' }}>
            {designs.map((d) => {
              const spec = parseDesign(d.spec)
              return <Row key={d.id} href={`/configure?saved=${d.id}&spec=${encodeURIComponent(JSON.stringify(spec))}`} title={d.name} detail={describeSpec(spec).slice(0, 3).map((r) => r.value).join(' · ')} />
            })}
          </Section>
          {cards.size > 0 && (
            <Section title="Your companies" show>
              {[...cards.entries()].map(([key, card]) => (
                <Row key={key} href={`/portal?company=${encodeURIComponent(key)}`} title={card.name} detail="Their visits, jobs and invoices" />
              ))}
            </Section>
          )}
        </>
      )}
    </Page>
  )
}

async function brandFor(businessKey: string): Promise<{ name: string; logo: string | null } | null> {
  const key = decodeBusinessKey(businessKey)
  if (!key) return null
  const [card, profile] = await Promise.all([businessCard(key), prisma.businessProfile.findUnique({ where: { businessKey }, select: { logoVersionId: true } })])
  return card ? { name: card.name, logo: logoUrl(profile?.logoVersionId) ?? card.logoUrl } : null
}

function Section({ title, show, action, children }: { title: string; show: boolean; action?: { href: string; label: string }; children: React.ReactNode }) {
  if (!show) return null
  return (
    <section className="mb-6">
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-graphite">{title}</h2>
        {action && (
          <Link href={action.href} className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
            {action.label}
          </Link>
        )}
      </div>
      <ul className="divide-y divide-line rounded-lg border border-line bg-rail px-4 shadow-panel">{children}</ul>
    </section>
  )
}

function Row({ href, title, when, detail }: { href: string | null; title: string; when?: string; detail: string }) {
  const body = (
    <>
      <span className="min-w-0">
        <span className="line-clamp-2 font-medium text-graphite">{title}</span>
        {when && <span className="block text-sm font-medium text-signal-hover">{when}</span>}
        <span className="mt-0.5 block text-sm text-zinc-deep">{detail}</span>
      </span>
      {href && <span aria-hidden="true" className="text-zinc-deep">→</span>}
    </>
  )
  return <li>{href ? <Link href={href} className="flex min-h-14 items-center justify-between gap-3 py-3 hover:text-signal">{body}</Link> : <div className="flex min-h-14 items-center justify-between gap-3 py-3">{body}</div>}</li>
}
