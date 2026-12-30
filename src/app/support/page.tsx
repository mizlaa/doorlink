import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { SUPPORT_STATUS_LABELS } from '@/lib/labels'
import { can } from '@/lib/rbac'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { PageHeader, PrimaryLink, SecondaryLink, SectionTitle } from '@/components/business/ui'
import { Badge } from '@/components/ui/Badge'
import { NotConnected } from '@/components/ui/NotConnected'

export const metadata: Metadata = {
  title: 'Support',
  description: 'Help with designs, quotes, bookings, manuals and your Doorlink account.',
  alternates: { canonical: '/support' },
}

const STATUS_TONE = {
  OPEN: 'signal',
  PENDING: 'caution',
  RESOLVED: 'good',
  CLOSED: 'neutral',
} as const

const TOPICS: Array<{ question: string; answer: string; link: { href: string; label: string } }> = [
  {
    question: 'Something is broken. How do I get it fixed?',
    answer: 'Post a job with what’s wrong and where you are. Local technicians send quotes and you pick who to hire. Posting is free.',
    link: { href: '/request-technician', label: 'Post a job' },
  },
  {
    question: 'How do I get prices for a new door, gate, fence or shutter?',
    answer: 'Design it first, add your postcode, then compare prices from businesses in your area. You can also book a free on-site measure.',
    link: { href: '/configure', label: 'Start a design' },
  },
  {
    question: 'Where are my quotes, visits and invoices?',
    answer: 'They’re all in My home once you’ve signed in.',
    link: { href: '/portal', label: 'Open My home' },
  },
  {
    question: 'I don’t know my make or model.',
    answer: 'Answer two quick questions and we’ll show you where to look.',
    link: { href: '/find/unknown', label: 'Help me work it out' },
  },
  {
    question: 'Where can I find a manual?',
    answer: 'Search by brand, model or a word from inside the manual.',
    link: { href: '/manuals', label: 'Search manuals' },
  },
]

export default async function SupportPage() {
  const session = await getSession()

  let tickets = null
  try {
    tickets = session ? await prisma.supportTicket.findMany({ where: { userId: session.userId }, orderBy: { updatedAt: 'desc' } }) : []
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
  }

  return (
    <>
      <PageHeader
        title="Support"
        subtitle="Quick answers, or ask us directly."
        action={
          session ? (
            <div className="flex flex-wrap gap-3">
              {can(session.role, 'support:write:any') && <SecondaryLink href="/support/queue">All requests</SecondaryLink>}
              <PrimaryLink href="/support/new">Ask for help</PrimaryLink>
            </div>
          ) : undefined
        }
      />

      {tickets === null && <NotConnected feature="Your requests for help" />}
      {tickets && tickets.length > 0 && (
        <section className="mb-8">
          <SectionTitle>Your requests</SectionTitle>
          <ul className="divide-y divide-line rounded-lg border border-line bg-rail px-4 shadow-panel">
            {tickets.map((ticket) => (
              <li key={ticket.id}>
                <Link href={`/support/${ticket.id}`} className="flex min-h-14 items-center justify-between gap-3 py-3 font-medium text-graphite hover:text-signal">
                  <span className="min-w-0 break-words">{ticket.subject}</span>
                  <Badge tone={STATUS_TONE[ticket.status]}>{SUPPORT_STATUS_LABELS[ticket.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <SectionTitle>Common questions</SectionTitle>
        <ul className="divide-y divide-line rounded-lg border border-line bg-rail px-4 shadow-panel">
          {TOPICS.map((topic) => (
            <li key={topic.question}>
              <details className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium text-graphite hover:text-signal [&::-webkit-details-marker]:hidden">
                  {topic.question}
                  <span aria-hidden="true" className="text-xl leading-none text-signal group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="text-graphite-soft">{topic.answer}</p>
                <Link href={topic.link.href} className="mb-2 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
                  {topic.link.label} →
                </Link>
              </details>
            </li>
          ))}
        </ul>
      </section>

      {!session && (
        <section className="mt-8 rounded-lg border border-line bg-rail p-5 shadow-panel">
          <h2 className="font-semibold text-graphite">Still stuck?</h2>
          <p className="mt-1 text-sm text-graphite-soft">Sign in to send us a message. Our replies stay here with your account.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <PrimaryLink href="/sign-in?next=/support/new">Sign in and ask</PrimaryLink>
            <SecondaryLink href="/register?next=/support/new">Create a free account</SecondaryLink>
          </div>
          <p className="mt-4 text-sm text-graphite-soft">
            No account? For a privacy request, a complaint or something unsafe,{' '}
            <Link href="/support/contact" className="font-medium text-signal underline underline-offset-2 hover:text-signal-hover">
              contact us here
            </Link>
            .
          </p>
        </section>
      )}
    </>
  )
}
