import type { Metadata } from 'next'
import Link from 'next/link'
import { QuoteStatus } from '@prisma/client'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { travelFeeFor } from '@/lib/business/coverage'
import { ensureBusinessProfile } from '@/lib/business/profile'
import { quotingProblem } from '@/lib/business/quoting'
import { businessKeyFor } from '@/lib/pricing/business'
import { can } from '@/lib/rbac'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { tradeSubscriptionAccess } from '@/lib/trade-subscription'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'
import { currentCommissionBps } from '@/lib/commission-settings'
import { matchLead, openLeadsFor } from '@/lib/marketplace'
import { formatBudgetRange, formatMoney } from '@/lib/money'
import { NotConnected } from '@/components/ui/NotConnected'
import { Empty, Notice, PageHeader, SecondaryLink, SectionTitle } from '@/components/business/ui'
import { NotForYou } from '@/components/business/NotForYou'
import { Badge } from '@/components/ui/Badge'
import {
  LEAD_STATUS_LABELS,
  LEAD_STATUS_TONE,
  QUOTE_STATUS_LABELS,
  QUOTE_STATUS_TONE,
  URGENCY_LABELS,
  URGENCY_TONE,
} from '@/lib/labels'
import { QuoteForm } from './QuoteForm'
import { OpenConversationButton } from '@/app/messages/OpenConversation'

export const metadata: Metadata = {
  title: 'Job board',
}

export default async function JobBoardPage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()
  if (!can(session.role, 'marketplace:quote'))
    return (
      <NotForYou session={session} title="The job board is for installers">
        Installers quote on customer jobs here.
      </NotForYou>
    )

  const tradeAccess = await tradeSubscriptionAccess(session)
  if (!tradeAccess.allowed) return <TradeSubscriptionPaywall />

  let openLeads
  let myQuotes
  let commissionRateBps
  let profile
  let business
  try {
    ;[openLeads, myQuotes, commissionRateBps, profile, business] = await Promise.all([
      prisma.lead.findMany({
        where: openLeadsFor(session.userId),
        orderBy: [{ urgency: 'asc' }, { createdAt: 'desc' }],
        include: {
          serviceCategory: { select: { id: true, name: true } },
          model: { select: { name: true, modelCode: true } },
          _count: { select: { quotes: true } },
          quotes: {
            where: { workerId: session.userId },
            select: { id: true, amountCents: true, message: true, status: true },
          },
        },
        take: 50,
      }),
      prisma.quote.findMany({
        where: { workerId: session.userId },
        orderBy: { updatedAt: 'desc' },
        include: {
          lead: {
            select: {
              id: true,
              reference: true,
              title: true,
              message: true,
              status: true,
              suburb: true,
              state: true,
            },
          },
        },
        take: 50,
      }),
      currentCommissionBps(),
      prisma.technicianProfile.findUnique({
        where: { userId: session.userId },
        select: {
          serviceAreas: { select: { postcode: true } },
          services: { select: { categoryId: true } },
        },
      }),
      ensureBusinessProfile(businessKeyFor(session)),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The job board" />
  }

  // Matching is set membership against what this technician typed into
  // their own profile, so the board can put the jobs they actually want
  // at the top. Nothing is hidden: every open job is still on the page,
  // and the reason a job is ranked where it is, is spelled out on it.
  // Postcodes come from the business's own list, plus any still on the trade profile from before there was one.
  const hasPostcodes = business.serviceAreas.length > 0 || (profile?.serviceAreas.length ?? 0) > 0
  const covered = openLeads.flatMap((lead) =>
    lead.postcode && travelFeeFor(business.serviceAreas, lead.postcode) !== null ? [lead.postcode] : []
  )
  const matcher =
    hasPostcodes || (profile?.services.length ?? 0) > 0
      ? {
          postcodes: new Set([...covered, ...(profile?.serviceAreas ?? []).map((a) => a.postcode)]),
          categoryIds: new Set((profile?.services ?? []).map((s) => s.categoryId)),
        }
      : null

  const matchedLeads = openLeads
    .map((lead) => ({
      lead,
      match: matchLead({ postcode: lead.postcode, serviceCategoryId: lead.serviceCategoryId }, matcher),
    }))
    .sort((a, b) => b.match.score - a.match.score)

  const problem = quotingProblem(business.status)
  const matchingCount = matchedLeads.filter((entry) => entry.match.score > 0).length

  return (
    <div className="flex flex-col gap-10">
      <div>
        <PageHeader
          title="Job board"
          subtitle="Quote on local jobs. You get the customer’s contact details once you’re hired."
        />
        {hasPostcodes ? (
          matchingCount > 0 && (
            <p className="text-sm text-graphite-soft">
              {matchingCount} in your area or services, listed first.
            </p>
          )
        ) : (
          <p className="text-sm text-graphite-soft">
            <Link href="/pricing/profile#coverage" className="font-medium text-signal hover:text-signal-hover">
              Add your postcodes
            </Link>{' '}
            to see jobs near you first.
          </p>
        )}
      </div>

      {problem && (
        <Notice tone="warn">
          <span className="font-semibold">{problem.title}.</span> {problem.body}{' '}
          <Link href={business.status === 'SUSPENDED' ? '/support' : '/pricing/profile'} className="font-medium text-signal hover:text-signal-hover">
            {business.status === 'SUSPENDED' ? 'Contact us' : 'Open your profile'}
          </Link>
        </Notice>
      )}

      <section className="flex flex-col gap-4">
        <SectionTitle>Open jobs ({openLeads.length})</SectionTitle>

        {openLeads.length === 0 ? (
          <Empty
            title="No open jobs right now"
            action={<SecondaryLink href="/business/requests">See requests sent to you</SecondaryLink>}
          >
            New jobs show here as customers post them.
          </Empty>
        ) : (
          <ul className="flex flex-col gap-4">
            {matchedLeads.map(({ lead, match }) => {
              const mine = lead.quotes[0]
              const budget = formatBudgetRange(lead.budgetMinCents, lead.budgetMaxCents)
              const location = [lead.suburb, lead.state, lead.postcode].filter(Boolean).join(' ')

              return (
                <li key={lead.id} className="rounded-lg border border-line bg-rail p-4 shadow-panel sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-graphite">{lead.title ?? lead.message.slice(0, 80)}</p>
                      <p className="mt-1 font-code text-micro text-zinc-deep">{lead.reference}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {match.reasons.length > 0 && <Badge tone="signal">{match.reasons.join(' · ')}</Badge>}
                      <Badge tone={URGENCY_TONE[lead.urgency]}>{URGENCY_LABELS[lead.urgency]}</Badge>
                      <Badge tone={LEAD_STATUS_TONE[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</Badge>
                    </div>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm text-graphite-soft">{lead.message}</p>

                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-deep">
                    {lead.serviceCategory && (
                      <div>
                        <dt className="inline font-medium text-graphite-soft">Service: </dt>
                        <dd className="inline">{lead.serviceCategory.name}</dd>
                      </div>
                    )}
                    {location && (
                      <div>
                        <dt className="inline font-medium text-graphite-soft">Location: </dt>
                        <dd className="inline">{location}</dd>
                      </div>
                    )}
                    {budget && (
                      <div>
                        <dt className="inline font-medium text-graphite-soft">Budget: </dt>
                        <dd className="inline">{budget}</dd>
                      </div>
                    )}
                    {lead.preferredTiming && (
                      <div>
                        <dt className="inline font-medium text-graphite-soft">Prefers: </dt>
                        <dd className="inline">{lead.preferredTiming}</dd>
                      </div>
                    )}
                    {lead.model && (
                      <div>
                        <dt className="inline font-medium text-graphite-soft">Product: </dt>
                        <dd className="inline font-code">{lead.model.modelCode}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="inline font-medium text-graphite-soft">Quotes so far: </dt>
                      <dd className="inline">{lead._count.quotes}</dd>
                    </div>
                  </dl>

                  {/* Contact details are deliberately absent until the
                      customer accepts a quote, the board shows the work,
                      not the person. */}
                  {problem ? (
                    mine && <p className="mt-4 border-t border-line pt-4 text-sm font-medium text-graphite">Your quote: {formatMoney(mine.amountCents)}</p>
                  ) : (
                  <details className="mt-4 border-t border-line pt-4" open={Boolean(mine)}>
                    <summary className="-my-2 cursor-pointer py-3 text-sm font-medium text-signal hover:text-signal-hover">
                      {mine ? `Your quote: ${formatMoney(mine.amountCents)} · edit` : 'Send a quote'}
                    </summary>
                    <div className="mt-4">
                      <QuoteForm
                        leadId={lead.id}
                        commissionRateBps={commissionRateBps}
                        existing={mine ? { amountCents: mine.amountCents, message: mine.message } : null}
                        gstRegistered={business.gstRegistered}
                      />
                    </div>
                  </details>
                  )}

                  {/* Only once you have quoted. Otherwise the board is a
                      way to message every customer on the platform. */}
                  {/* A job posted without an account has nobody to message yet. */}
                  {mine && lead.customerId && (
                    <div className="mt-4">
                      <OpenConversationButton leadId={lead.id} label="Ask the customer a question" />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <SectionTitle>Your quotes ({myQuotes.length})</SectionTitle>

        {myQuotes.length === 0 ? (
          <Empty title="No quotes yet">Open a job above and send your price.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {myQuotes.map((quote) => (
              <li key={quote.id} className="rounded-lg border border-line bg-rail p-4 shadow-panel">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-graphite">
                      {quote.lead.title ?? quote.lead.message.slice(0, 80)}
                    </p>
                    <p className="mt-1 font-code text-micro text-zinc-deep">{quote.lead.reference}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-medium text-graphite">{formatMoney(quote.amountCents)}</span>
                    <Badge tone={QUOTE_STATUS_TONE[quote.status]}>{QUOTE_STATUS_LABELS[quote.status]}</Badge>
                  </div>
                </div>
                {quote.status === QuoteStatus.ACCEPTED && (
                  <p className="mt-2 text-sm text-good">
                    Accepted.{' '}
                    <Link href="/business/jobs" className="font-medium underline">
                      See it in Jobs
                    </Link>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
