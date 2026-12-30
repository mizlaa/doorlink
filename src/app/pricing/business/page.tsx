import type { Metadata } from 'next'
import { getSession } from '@/lib/auth'
import { businessKeyFor, loadBusinessDetails, pricingSession } from '@/lib/pricing/business'
import { Card, PageHeader } from '@/components/business/ui'
import { canManageBusiness } from '@/lib/business/profile'
import { BusinessDetailsForm } from './BusinessDetailsForm'

// Per-account data: always rendered for the signed-in visitor, never cached.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Name, ABN and contact' }

export default async function BusinessDetailsPage() {
  const session = await pricingSession(await getSession())
  if (!session) return null
  const key = businessKeyFor(session)
  const [details, manage] = await Promise.all([loadBusinessDetails(key), canManageBusiness(session, key)])
  if (!details) return null

  return (
    <>
      <PageHeader
        title="Name, ABN and contact"
        subtitle="Used on your profile, quotes, invoices and receipts."
      />
      <Card className="max-w-xl">
        {manage ? (
          <BusinessDetailsForm initial={details} />
        ) : (
          <p className="text-sm text-graphite-soft">Only the business owner can change these.</p>
        )}
      </Card>
    </>
  )
}
