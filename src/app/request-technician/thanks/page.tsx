import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { prisma } from '@/lib/prisma'
import { PageHeader, PrimaryLink, SecondaryLink } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { Button } from '@/components/ui/Button'
import { followJobAction } from '../actions'

export const metadata: Metadata = {
  title: 'Job posted',
  robots: { index: false },
}

type SearchParams = Promise<{ ref?: string }>

/** What this visitor can do with the job: open it, add it to their account, or sign in first. */
async function jobFor(ref: string | undefined) {
  const session = await getSession()
  if (!ref || !session) return { signedIn: Boolean(session), id: null, canFollow: false }
  try {
    const lead = await prisma.lead.findFirst({ where: { reference: ref }, select: { id: true, customerId: true, email: true } })
    return {
      signedIn: true,
      id: lead?.customerId === session.userId ? lead.id : null,
      canFollow: lead?.customerId === null && lead.email === session.email.toLowerCase(),
    }
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return { signedIn: true, id: null, canFollow: false }
  }
}

export default async function RequestTechnicianThanksPage({ searchParams }: { searchParams: SearchParams }) {
  const { ref } = await searchParams
  // Nothing was posted if there is no reference, so don't say it was.
  if (!ref) redirect('/request-technician')
  const job = await jobFor(ref)
  const here = `/request-technician/thanks?ref=${encodeURIComponent(ref)}`

  return (
    <Page width="reading">
      <PageHeader title="Your job is posted" subtitle="Technicians who cover your area can now see it and send you a quote." />

      <div className="rounded-lg border border-line bg-rail p-4 shadow-panel">
        <p className="text-sm text-zinc-deep">Your reference</p>
        <p className="mt-1 font-code text-lg text-graphite">{ref}</p>
      </div>

      {job.id ? (
        <p className="mt-5 text-graphite-soft">New quotes show up in your notifications and on the job itself.</p>
      ) : job.canFollow ? (
        <p className="mt-5 text-graphite-soft">Add this job to your account to see quotes as they come in.</p>
      ) : (
        !job.signedIn && (
          <p className="mt-5 text-graphite-soft">
            To see your quotes, sign in or create a free account with the same email you used for this job.
          </p>
        )
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {job.id ? (
          <PrimaryLink href={`/my-requests/${job.id}`}>View your job</PrimaryLink>
        ) : job.canFollow ? (
          <form action={followJobAction}>
            <input type="hidden" name="ref" value={ref} />
            <Button type="submit">Add to my account</Button>
          </form>
        ) : !job.signedIn ? (
          <>
            <PrimaryLink href={`/sign-in?next=${encodeURIComponent(here)}`}>Sign in to see quotes</PrimaryLink>
            <SecondaryLink href={`/register?next=${encodeURIComponent(here)}`}>Create a free account</SecondaryLink>
          </>
        ) : (
          <PrimaryLink href="/my-requests">Your requests</PrimaryLink>
        )}
        <Link href="/" className="inline-flex h-11 items-center px-2 text-sm font-medium text-signal hover:text-signal-hover">
          Back to home
        </Link>
      </div>
    </Page>
  )
}
