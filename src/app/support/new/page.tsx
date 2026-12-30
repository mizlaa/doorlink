import type { Metadata } from 'next'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { Card, PageHeader } from '@/components/business/ui'
import { NewTicketForm } from './NewTicketForm'

export const metadata: Metadata = {
  title: 'Ask for help',
}

export default async function NewSupportTicketPage() {
  if (!(await getSession())) return redirectToSignIn()
  return (
    <>
      <PageHeader title="Ask for help" subtitle="Tell us what’s going on. We reply here in Support." back={{ href: '/support', label: 'Support' }} />
      <Card>
        <NewTicketForm />
      </Card>
    </>
  )
}
