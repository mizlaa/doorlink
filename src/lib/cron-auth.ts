import { timingSafeEqual } from 'node:crypto'

/**
 * True when a scheduler sent `Authorization: Bearer $CRON_SECRET`, which is
 * what Vercel's own cron sends and what any other scheduler is set up with.
 * With no secret set, nobody gets in.
 */
export function isScheduler(request: Request, secret = process.env.CRON_SECRET): boolean {
  if (!secret) return false
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}
