import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { workHomeFor } from '@/lib/business/home'
import { redirectToSignIn } from '@/lib/sign-in-redirect'

// An invoice lives at /invoices/<id>. A shortened link goes to this person's own list of them.
export default async function InvoicesIndex() {
  const session = await getSession()
  if (!session) return redirectToSignIn()
  const home = await workHomeFor(session)
  redirect(home?.href === '/business' ? '/business/invoices' : '/portal')
}
