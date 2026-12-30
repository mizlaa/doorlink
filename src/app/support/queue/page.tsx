import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { can } from '@/lib/rbac'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { Table, Th, Td } from '@/components/ui/Table'
import { SUPPORT_QUEUE_LABELS } from '@/lib/labels'
import { PageHeader } from '@/components/business/ui'
import { contactTopicLabel, replyHref } from '@/lib/contact-message'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotConnected } from '@/components/ui/NotConnected'
import { markContactMessageAction } from '../contact/actions'

export const metadata: Metadata = {
  title: 'All support tickets',
}

const STATUS_TONE = {
  OPEN: 'signal',
  PENDING: 'caution',
  RESOLVED: 'good',
  CLOSED: 'neutral',
} as const

export default async function SupportQueuePage() {
  const session = await getSession()
  if (!session || !can(session.role, 'support:write:any')) redirect('/support')

  let tickets
  let messages
  try {
    ;[tickets, messages] = await Promise.all([
      prisma.supportTicket.findMany({
        orderBy: { updatedAt: 'desc' },
        include: { user: { select: { name: true, email: true } } },
      }),
      // Waiting ones first, oldest at the top: a privacy request has a time limit.
      prisma.contactMessage.findMany({ orderBy: [{ handledAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'asc' }], take: 100 }),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="Support" />
  }

  return (
    <div className="flex flex-col">
      <PageHeader title="All requests" back={{ href: '/support', label: 'Support' }} />

      {tickets.length === 0 ? (
        <EmptyState title="Nothing waiting" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Subject</Th>
              <Th>From</Th>
              <Th>Status</Th>
              <Th>Priority</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket.id}>
                <Td>{ticket.subject}</Td>
                <Td>{ticket.user.name}</Td>
                <Td>
                  <Badge tone={STATUS_TONE[ticket.status]}>{SUPPORT_QUEUE_LABELS[ticket.status]}</Badge>
                </Td>
                <Td className="capitalize">{ticket.priority.toLowerCase()}</Td>
                <Td>
                  <Link
                    href={`/support/${ticket.id}`}
                    className="text-sm font-medium text-signal hover:text-signal-hover"
                  >
                    View
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      {messages.length > 0 && (
        <section className="mt-10" aria-labelledby="contact-messages">
          <h2 id="contact-messages" className="text-lg font-semibold text-graphite">
            From people without an account
          </h2>
          <p className="mt-1 text-sm text-graphite-soft">
            Reply by email. Anyone can type any address, so check who they are before you share or delete anything.
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {messages.map((message) => (
              <li key={message.id} className="rounded-lg border border-line bg-rail p-4 shadow-panel">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-medium text-graphite">{contactTopicLabel(message.topic)}</h3>
                  <Badge tone={message.handledAt ? 'good' : 'signal'}>{message.handledAt ? 'Done' : 'Waiting'}</Badge>
                </div>
                <p className="mt-1 break-words text-sm text-zinc-deep">
                  {message.name}, {message.email},{' '}
                  {message.createdAt.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-graphite-soft">{message.body}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <a href={replyHref(message)} className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
                    Reply by email
                  </a>
                  <form action={markContactMessageAction}>
                    <input type="hidden" name="id" value={message.id} />
                    <input type="hidden" name="done" value={message.handledAt ? '0' : '1'} />
                    <Button type="submit" variant="secondary">
                      {message.handledAt ? 'Not done yet' : 'Mark as done'}
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
