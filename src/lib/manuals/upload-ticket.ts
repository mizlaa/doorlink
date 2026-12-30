import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * What the browser hands back after sending a manual straight to storage:
 * proof that this server gave this person this one place to put it. Without
 * it, a form could name any file in storage as "my upload".
 */
export interface UploadTicket {
  userId: string
  key: string
  filename: string
  expiresAt: number
}

/** As long as Supabase keeps the upload address itself open. */
export const TICKET_LIFETIME_MS = 2 * 60 * 60 * 1000

function signature(payload: string): Buffer {
  // Tickets exist only while storage is connected, so its key is always there to sign with.
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error('Upload tickets need storage to be connected.')
  return createHmac('sha256', secret).update(`manual-upload:${payload}`).digest()
}

export function issueUploadTicket(ticket: Omit<UploadTicket, 'expiresAt'>, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ ...ticket, expiresAt: now + TICKET_LIFETIME_MS })).toString('base64url')
  return `${payload}.${signature(payload).toString('base64url')}`
}

export function readUploadTicket(value: string, userId: string, now = Date.now()): UploadTicket | null {
  const [payload, mac, extra] = value.split('.')
  if (!payload || !mac || extra !== undefined) return null
  const given = Buffer.from(mac, 'base64url')
  const expected = signature(payload)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  const ticket = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as UploadTicket
  return ticket.userId === userId && ticket.expiresAt > now ? ticket : null
}
