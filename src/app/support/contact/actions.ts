'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { NotificationType, Role } from '@prisma/client'
import { requireAdminOrRedirect } from '@/lib/admin-access'
import { contactMessageSchema, contactTopicLabel } from '@/lib/contact-message'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { notifyMany } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { limitFor, tooManyMessage } from '@/lib/rate-limit'

export type ContactFormState = { error?: string }

/** No sign-in: privacy requests, complaints and safety reports come from people who may never have an account. */
export async function sendContactMessageAction(_prev: ContactFormState, formData: FormData): Promise<ContactFormState> {
  const limited = await limitFor('publicForm')
  if (!limited.ok) return { error: tooManyMessage(limited) }

  const parsed = contactMessageSchema.safeParse(Object.fromEntries(['topic', 'name', 'email', 'body'].map((key) => [key, formData.get(key) ?? ''])))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form and try again.' }

  try {
    await prisma.contactMessage.create({ data: parsed.data })
    const admins = await prisma.user.findMany({ where: { role: Role.ADMIN }, select: { id: true } })
    await notifyMany(
      admins.map(({ id }) => ({
        userId: id,
        type: NotificationType.SYSTEM,
        title: 'New message from the contact form',
        body: `About: ${contactTopicLabel(parsed.data.topic).toLowerCase()}. Reply by email.`,
        href: '/support/queue',
      }))
    )
  } catch (error) {
    if (isDatabaseUnreachable(error)) return { error: 'We couldn’t send that just now. Please try again in a few minutes.' }
    throw error
  }

  redirect('/support/contact?sent=1')
}

export async function markContactMessageAction(formData: FormData): Promise<void> {
  const admin = await requireAdminOrRedirect('/support/queue', 'support:write:any')
  const done = formData.get('done') === '1'
  await prisma.contactMessage.updateMany({
    where: { id: String(formData.get('id') ?? '') },
    data: done ? { handledAt: new Date(), handledBy: admin.userId } : { handledAt: null, handledBy: null },
  })
  revalidatePath('/support/queue')
}
