import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { deliveryChannels } from '@/lib/notifications'
import { NotConnected } from '@/components/ui/NotConnected'
import { Notice, PageHeader } from '@/components/business/ui'
import { EmptyState } from '@/components/ui/EmptyState'
import { MarkAllRead } from './MarkAllRead'

export const metadata: Metadata = { title: 'Notifications' }

export default async function NotificationsPage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()

  let notifications
  try {
    notifications = await prisma.notification.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <div className="mx-auto max-w-shell px-4 py-10">
        <NotConnected feature="Notifications" reason="Can't reach the database right now." />
      </div>
    )
  }

  const unread = notifications.filter((n) => n.readAt === null).length
  const channels = deliveryChannels()

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <PageHeader
        title="Notifications"
        subtitle={notifications.length === 0 ? undefined : unread > 0 ? `${unread} unread` : 'You’re up to date.'}
        action={unread > 0 && <MarkAllRead />}
      />

      {/* Said here because people otherwise wait for an email or a buzz that isn't coming. */}
      {!channels.email && !channels.push && (
        <div className="mb-6">
          <Notice>Alerts only show here for now, so check back.</Notice>
        </div>
      )}

      {notifications.length === 0 ? (
        <EmptyState
          title="Nothing yet"
          description="Quotes, job updates, messages and reviews show up here."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {notifications.map((notification) => {
            const isUnread = notification.readAt === null
            const body = (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className={isUnread ? 'font-medium text-graphite' : 'text-graphite'}>
                    {isUnread && (
                      <span
                        aria-hidden="true"
                        className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-signal align-middle"
                      />
                    )}
                    {notification.title}
                    {isUnread && <span className="sr-only"> (unread)</span>}
                  </p>
                  <span className="text-micro text-zinc-deep">
                    {notification.createdAt.toLocaleString('en-AU', {
                      timeZone: 'Australia/Sydney',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
                <p className="mt-1 text-sm text-graphite-soft">{notification.body}</p>
              </>
            )

            return (
              <li key={notification.id}>
                {notification.href ? (
                  <Link
                    href={notification.href}
                    className={`block rounded-lg border p-4 transition-colors hover:border-signal ${
                      isUnread ? 'border-signal/40 bg-signal-tint' : 'border-line bg-rail'
                    }`}
                  >
                    {body}
                  </Link>
                ) : (
                  <div
                    className={`rounded-lg border p-4 ${
                      isUnread ? 'border-signal/40 bg-signal-tint' : 'border-line bg-rail'
                    }`}
                  >
                    {body}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
