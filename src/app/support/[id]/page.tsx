import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { can } from '@/lib/rbac'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { SUPPORT_QUEUE_LABELS, SUPPORT_STATUS_LABELS } from '@/lib/labels'
import { PageHeader } from '@/components/business/ui'
import { Badge } from '@/components/ui/Badge'
import { ReplyForm } from './ReplyForm'
import { UpdateTicketControls } from './UpdateTicketControls'

type PageProps = { params: Promise<{ id: string }> }

export const metadata: Metadata = {
  title: 'Support ticket',
}

const STATUS_TONE = {
  OPEN: 'signal',
  PENDING: 'caution',
  RESOLVED: 'good',
  CLOSED: 'neutral',
} as const

export default async function SupportTicketPage({ params }: PageProps) {
  const { id } = await params
  const session = await getSession()
  if (!session) return redirectToSignIn()
  const isSupportAdmin = can(session.role, 'support:write:any')

  let ticket
  try {
    ticket = await prisma.supportTicket.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: 'asc' }, include: { sender: { select: { name: true } } } },
      },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="Support" />
  }

  // Not found rather than a permission error — a user shouldn't be able
  // to tell the difference between "doesn't exist" and "isn't yours".
  if (!ticket || (ticket.userId !== session.userId && !isSupportAdmin)) notFound()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader
          title={ticket.subject}
          back={ticket.userId === session.userId ? { href: '/support', label: 'Support' } : { href: '/support/queue', label: 'All requests' }}
        />
        <div className="-mt-3 mb-4 flex items-center gap-2">
          <Badge tone={STATUS_TONE[ticket.status]}>{(ticket.userId === session.userId ? SUPPORT_STATUS_LABELS : SUPPORT_QUEUE_LABELS)[ticket.status]}</Badge>
          {isSupportAdmin && <Badge tone="neutral">{ticket.priority.toLowerCase()} priority</Badge>}
        </div>
        {isSupportAdmin && (
          <UpdateTicketControls ticketId={ticket.id} status={ticket.status} priority={ticket.priority} />
        )}
      </div>

      <ul className="flex flex-col gap-4">
        {ticket.messages.map((message) => (
          <li key={message.id} className="rounded-lg border border-line bg-rail p-4">
            <p className="text-sm font-medium text-graphite">{message.sender.name}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-graphite-soft">{message.body}</p>
          </li>
        ))}
      </ul>

      <ReplyForm ticketId={ticket.id} />
    </div>
  )
}
