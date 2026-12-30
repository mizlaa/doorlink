import type { NextRequest } from 'next/server'

/**
 * The page being asked for, passed from the middleware to the server.
 *
 * A layout or a shared guard has no other way to know which page it is
 * wrapping, and it is what lets sign-in return people to where they were.
 */
export const CURRENT_PATH_HEADER = 'x-doorlink-path'

/** The path and search of a request, without Next's own internal parameters. */
export function pathOf(url: Pick<URL, 'pathname' | 'search'>): string {
  const params = new URLSearchParams(url.search)
  params.delete('_rsc')
  const search = params.toString()
  return search ? `${url.pathname}?${search}` : url.pathname
}

/** Always overwrites, so a value sent by the browser is never trusted. */
export function rememberPath(request: NextRequest): void {
  // Header values must be ASCII; a pathname already is, and URLSearchParams encodes the rest.
  request.headers.set(CURRENT_PATH_HEADER, pathOf(request.nextUrl))
}
