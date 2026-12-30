import { z } from 'zod'

/** What someone without an account can write to us about. Stored as the id. */
export const CONTACT_TOPICS = {
  privacy: 'My privacy or my details',
  complaint: 'A complaint',
  safety: 'Something unsafe',
  other: 'Something else',
} as const
export type ContactTopic = keyof typeof CONTACT_TOPICS

export const contactTopicLabel = (topic: string) => CONTACT_TOPICS[topic as ContactTopic] ?? CONTACT_TOPICS.other

export const contactMessageSchema = z.object({
  topic: z.enum(Object.keys(CONTACT_TOPICS) as [ContactTopic, ...ContactTopic[]], { message: 'Choose what it’s about.' }),
  name: z.string().trim().min(1, 'Enter your name.').max(120, 'Keep your name under 120 characters.'),
  email: z.string().trim().toLowerCase().max(254).email('Enter a valid email address, so we can reply.'),
  body: z.string().trim().min(10, 'Tell us a little more (at least 10 characters).').max(4000, 'Keep it under 4,000 characters.'),
})

/** Opens the admin's own email with the reply started. Doorlink doesn't send it. */
export function replyHref(message: { topic: string; email: string; body: string }): string {
  const quoted = message.body.slice(0, 1000).replace(/^/gm, '> ')
  // The address is typed by a stranger: encoded, it can't add recipients or a body of its own.
  return `mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent('Your message to Doorlink')}&body=${encodeURIComponent(`\n\n${quoted}`)}`
}
