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
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotConnected } from '@/components/ui/NotConnected'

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
  try {
    tickets = await prisma.supportTicket.findMany({
      orderBy: { updatedAt: 'desc' },
      include: { user: { select: { name: true, email: true } } },
    })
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
    </div>
  )
}
