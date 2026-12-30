/**
 * One line of JSON per server error, so a host's log search can count and
 * group them. Personal details stay out: no web address with its ids and
 * query, no headers, no account, and nothing from a database error's text,
 * which can quote the row being saved.
 *
 * Runs in the edge runtime too, so it must not import Prisma or Node code.
 */

export interface ServerErrorLine {
  level: 'error'
  event: 'server_error'
  time: string
  /** Next's reference for the error, the same one the error page shows. */
  digest?: string
  name: string
  code?: string
  message?: string
  /** The page or route as written in the code, e.g. /jobs/[id]. */
  route?: string
  kind?: string
  method?: string
  /** Where in our code it happened. */
  at?: string[]
  release?: string
}

const text = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined)

/** Removes anything that could identify a person, a record or a secret. */
export function scrub(message: string): string {
  return message
    .replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[url]')
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, '[email]')
    .replace(/(["'`“‘]).*?(["'`”’])/gs, '[value]')
    .replace(/\b(?=\w*\d)[\w-]{12,}\b/g, '[id]')
    .replace(/\+?\d[\d ()-]{4,}\d/g, '[number]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
}

/** The first few stack frames as file and line, without the message above them. */
function frames(stack: string | undefined): string[] | undefined {
  const lines = (stack ?? '')
    .split('\n')
    .filter((line) => /^\s*at /.test(line) && !line.includes('node:'))
    .slice(0, 4)
    .map((line) => line.trim().replace(/^at /, '').replace(/(?:file:\/\/)?\/\S*?(?=\.next\/|src\/|node_modules\/)/, '').replace(/\?\S*?(?=:\d)/, ''))
  return lines.length ? lines : undefined
}

export function serverErrorLine(
  error: unknown,
  request: { method?: string },
  context: { routePath?: string; routeType?: string },
  now = new Date()
): ServerErrorLine {
  const e = (error ?? {}) as { name?: unknown; code?: unknown; message?: unknown; digest?: unknown; stack?: unknown }
  const name = text(e.name) ?? 'Error'
  const code = text(e.code)
  const fromDatabase = name.startsWith('Prisma') || /^P\d{4}$/.test(code ?? '')
  const message = text(e.message)
  return {
    level: 'error',
    event: 'server_error',
    time: now.toISOString(),
    digest: text(e.digest),
    name,
    code,
    message: message && !fromDatabase ? scrub(message) : undefined,
    route: text(context.routePath),
    kind: text(context.routeType),
    method: text(request.method),
    at: frames(text(e.stack)),
    release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
  }
}
