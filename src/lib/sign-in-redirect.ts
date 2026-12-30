import 'server-only'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { CURRENT_PATH_HEADER } from './current-path'
import { signInPath } from './safe-next'

/**
 * Sends a signed-out visitor to sign in, and back to this page afterwards.
 *
 *   if (!session) return redirectToSignIn()
 *
 * The page is read from the request, so it works the same in a page, a
 * layout or an action, with nothing to keep in step when a route moves.
 */
export async function redirectToSignIn(): Promise<never> {
  redirect(signInPath((await headers()).get(CURRENT_PATH_HEADER)))
}
