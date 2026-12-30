import type { Metadata } from 'next'
import { getSession } from '@/lib/auth'
import { canManageBusiness, ensureBusinessProfile } from '@/lib/business/profile'
import { formatRange } from '@/lib/business/coverage'
import { prisma } from '@/lib/prisma'
import { Card, PageHeader, SecondaryLink } from '@/components/business/ui'
import { logoUrl } from '@/lib/branding/brand'
import { mediaUploadsAvailable, mediaUrl } from '@/lib/media'
import { businessKeyFor, encodeBusinessKey, loadBusinessDetails, setupSession } from '@/lib/pricing/business'
import { depositRule } from '@/lib/regulations/register'
import { PlanReminder } from '@/components/subscription/PlanReminder'
import { AccessoriesForm, CoverageForm, PortfolioForm, ProfileForm } from './ProfileForms'
import { removePortfolioAction } from './actions'

// Per-account data: always rendered for the signed-in visitor, never cached.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Profile and postcodes' }

function centsToDollars(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}

export default async function BusinessProfilePage() {
  const session = setupSession(await getSession())
  if (!session) return null
  const key = businessKeyFor(session)
  const [profile, manage] = await Promise.all([ensureBusinessProfile(key), canManageBusiness(session, key)])

  if (!manage) {
    return (
      <>
        <PageHeader title="Profile and postcodes" />
        <p className="max-w-prose text-sm text-graphite-soft">Only the business owner can change these.</p>
      </>
    )
  }

  // One row per travel fee, so the form reads the way it was entered.
  const byFee = new Map<number, string[]>()
  for (const area of profile.serviceAreas) {
    byFee.set(area.travelFeeCents, [...(byFee.get(area.travelFeeCents) ?? []), formatRange(area)])
  }
  const coverage = [...byFee.entries()]
    .sort(([a], [b]) => a - b)
    .map(([fee, ranges]) => ({ text: ranges.join(', '), fee: fee === 0 ? '' : centsToDollars(fee) }))

  const accessories = Object.fromEntries(
    profile.accessories.map((a) => [a.accessory, { price: centsToDollars(a.priceCents), gst: a.gst }])
  )
  // Postcodes used to be kept on the trade profile too. Offer those rather than asking again.
  const older =
    coverage.length === 0
      ? await prisma.workerServiceArea.findMany({
          where: { worker: { userId: session.userId } },
          select: { postcode: true },
          orderBy: { postcode: 'asc' },
        })
      : []
  // Failing that, the postcode given at sign-up is somewhere to start.
  const details = await loadBusinessDetails(key)
  const base = coverage.length === 0 && older.length === 0 ? details?.postcode : null
  const rule = depositRule(details?.state)

  return (
    <>
      <PageHeader
        title="Profile and postcodes"
        subtitle="What customers see before they choose you."
        action={
          <SecondaryLink href={`/businesses/${encodeBusinessKey(key)}`}>View as a customer</SecondaryLink>
        }
      />
      <PlanReminder session={session} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-semibold text-graphite">About your business</h2>
          <ProfileForm
            depositRule={rule && { title: rule.title, requirement: rule.requirement, state: rule.jurisdiction, checkedOn: rule.checkedOn }}
            logoUrl={logoUrl(profile.logoVersionId) ?? mediaUrl(profile.logoKey)}
            initial={{
              description: profile.description ?? '',
              warranty: profile.warranty ?? '',
              leadTimeDays: profile.leadTimeDays === null ? '' : String(profile.leadTimeDays),
              depositPercent: profile.depositPercent,
              products: profile.products,
            }}
          />
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <h2 id="coverage" className="mb-3 scroll-mt-24 text-base font-semibold text-graphite">
              Postcodes you cover
            </h2>
            <CoverageForm initial={coverage} suggested={base || older.map((a) => a.postcode).join(', ')} />
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-graphite">Accessory prices</h2>
            <AccessoriesForm
              initial={accessories}
              gstRegistered={profile.gstRegistered}
              waiting={!profile.gstRegistered && profile.accessories.some((a) => a.gst === 'EXCLUSIVE')}
            />
          </Card>
        </div>

        <Card className="lg:col-span-2">
          <h2 className="mb-1 text-base font-semibold text-graphite">Photos of your work</h2>
          <p className="mb-4 text-sm text-graphite-soft">Finished jobs, shown on your profile.</p>
          {profile.portfolio.length > 0 && (
            <ul className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {profile.portfolio.map((item) => (
                <li key={item.id} className="overflow-hidden rounded-lg border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mediaUrl(item.imageKey)!}
                    alt={item.caption ?? 'Installation'}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                    <span className="truncate text-micro text-zinc-deep">{item.caption}</span>
                    <form action={removePortfolioAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <button
                        type="submit"
                        className="inline-flex min-h-11 items-center px-1 text-sm font-medium text-bad hover:underline"
                      >
                        Remove
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {mediaUploadsAvailable() ? (
            <PortfolioForm />
          ) : (
            <p className="text-sm text-graphite-soft">You can’t add photos just yet.</p>
          )}
        </Card>
      </div>
    </>
  )
}
