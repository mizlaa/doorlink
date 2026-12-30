import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const TIMEOUT_MS = 5_000

/**
 * For an uptime check: 200 when the app and its database both answer, 503
 * when they don't. Open to anyone, so it says nothing about why.
 */
export async function GET() {
  let timer: ReturnType<typeof setTimeout> | undefined
  let ok = false
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timed out')), TIMEOUT_MS)
      }),
    ])
    ok = true
  } catch {
    // The status code is the whole answer.
  } finally {
    clearTimeout(timer)
  }
  return NextResponse.json({ ok }, { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } })
}
