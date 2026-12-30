import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Card, Notice, PageHeader, SecondaryLink } from '@/components/business/ui'
import { getSession } from '@/lib/auth'
import { ContactForm } from './ContactForm'

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Ask about your privacy, make a complaint or report something unsafe. No account needed.',
  alternates: { canonical: '/support/contact' },
}

type Props = { searchParams: Promise<{ sent?: string }> }

export default async function ContactPage({ searchParams }: Props) {
  if ((await searchParams).sent === '1')
    return (
      <>
        <PageHeader title="Message sent" subtitle="Thanks. We’ll reply by email, so please check your inbox and junk folder." back={{ href: '/support', label: 'Support' }} />
        <SecondaryLink href="/">Back to home</SecondaryLink>
      </>
    )
  // Someone signed in gets a thread they can follow here.
  if (await getSession()) redirect('/support/new')
  return (
    <>
      <PageHeader title="Contact us" subtitle="No account needed. We’ll reply by email." back={{ href: '/support', label: 'Support' }} />
      <div className="mb-4">
        <Notice tone="warn">If someone is in danger or hurt, call 000 first.</Notice>
      </div>
      <Card>
        <ContactForm />
      </Card>
    </>
  )
}
