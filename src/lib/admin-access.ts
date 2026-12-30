import 'server-only'

import { redirect } from 'next/navigation'
import { Role } from '@prisma/client'
import { getSession, type Session } from './auth'
import { adminMfaRequired } from './mfa/policy'
import { prisma } from './prisma'
import { can, RbacError, requirePermission, type Permission } from './rbac'

/**
 * The gate for every admin action.
 *
 * The admin pages check for two-step sign-in when they are drawn, but an
 * action can be called without drawing a page. So the same rule runs again
 * here: the right permission, and two-step sign-in set up where it is
 * required. (A session whose code hasn't been entered yet is already
 * treated as signed out by getSession.)
 */

export const ADMIN_TWO_STEP_MESSAGE = 'Set up two-step sign-in on your account’s security page first. Admin accounts need it.'

/** True for an admin who must have two-step sign-in and hasn't set it up. */
export async function adminTwoStepMissing(session: Session): Promise<boolean> {
  if (session.role !== Role.ADMIN || !adminMfaRequired()) return false
  const credential = await prisma.mfaCredential.findUnique({ where: { userId: session.userId }, select: { confirmedAt: true } })
  return !credential?.confirmedAt
}

/** Throws RbacError with a message fit to show. For actions that return an error to their form. */
export async function requireAdmin(permission: Permission = 'admin:settings'): Promise<Session> {
  const session = requirePermission(await getSession(), permission)
  if (session.role !== Role.ADMIN) throw new RbacError('Only Doorlink admins can do that.', 403)
  if (await adminTwoStepMissing(session)) throw new RbacError(ADMIN_TWO_STEP_MESSAGE, 403)
  return session
}

/** The same gate for plain buttons, which have nowhere to show an error: sends the person where they can fix it. */
export async function requireAdminOrRedirect(back: string, permission: Permission = 'admin:settings'): Promise<Session> {
  const session = await getSession()
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(back)}`)
  if (session.role !== Role.ADMIN || !can(session.role, permission)) redirect('/')
  if (await adminTwoStepMissing(session)) redirect('/account/security?required=1')
  return session
}
