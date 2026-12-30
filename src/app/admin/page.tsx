import type { Metadata } from 'next'
import { BusinessStatus, DisputeStatus, ReportStatus, SupportStatus, VerificationStatus } from '@prisma/client'
import { PageHeader, SectionTitle, StatTile } from '@/components/business/ui'
import { NotConnected } from '@/components/ui/NotConnected'
import { getSession } from '@/lib/auth'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { REVIEWABLE_STATUSES } from '@/lib/manuals/submission-policy'
import { ACTIVE_JOB_STATUSES, QUOTABLE_LEAD_STATUSES } from '@/lib/marketplace'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/rbac'

export const metadata: Metadata = { title: 'Admin' }

interface Tile {
  label: string
  count: number
  href: string
}

/** The queues only a person at Doorlink can clear, each with the same rule its own page uses. */
async function waitingOnDoorlink(): Promise<Tile[]> {
  const [businesses, technicians, disputes, reports, manuals, tickets] = await Promise.all([
    prisma.businessProfile.count({ where: { status: BusinessStatus.PENDING } }),
    prisma.technicianProfile.count({
      where: { verificationStatus: { in: [VerificationStatus.SUBMITTED, VerificationStatus.IN_REVIEW] } },
    }),
    prisma.dispute.count({ where: { status: { in: [DisputeStatus.OPEN, DisputeStatus.IN_REVIEW] } } }),
    prisma.report.count({ where: { status: { in: [ReportStatus.OPEN, ReportStatus.IN_REVIEW] } } }),
    prisma.manualSubmission.count({ where: { status: { in: REVIEWABLE_STATUSES } } }),
    prisma.supportTicket.count({ where: { status: SupportStatus.OPEN } }),
  ])
  return [
    { label: 'Businesses to approve', count: businesses, href: '/admin/businesses' },
    { label: 'Technicians to verify', count: technicians, href: '/admin/verification' },
    { label: 'Open disputes', count: disputes, href: '/admin/disputes' },
    { label: 'Open reports', count: reports, href: '/admin/reports' },
    { label: 'Manuals to review', count: manuals, href: '/admin/manual-submissions' },
    { label: 'Support requests', count: tickets, href: '/support/queue' },
  ]
}

export default async function AdminOverviewPage() {
  const session = await getSession()
  // The layout has already turned away anyone without catalogue:write, so
  // what varies here is whether they run Doorlink or one brand's products.
  if (!session) return null
  const runsDoorlink = can(session.role, 'admin:settings')

  // A manufacturer's figures are about their own brand.
  const scope = await currentCatalogueScope()
  const brandId = scope.brandId ?? ''

  let queue: Tile[]
  let marketplace: Tile[]
  let catalogue: Tile[]
  try {
    ;[queue, marketplace, catalogue] = await Promise.all([
      runsDoorlink ? waitingOnDoorlink() : [],
      can(session.role, 'lead:write:any')
        ? Promise.all([
            prisma.lead.count({ where: { status: { in: QUOTABLE_LEAD_STATUSES } } }),
            prisma.job.count({ where: { status: { in: ACTIVE_JOB_STATUSES } } }),
          ]).then(([requests, jobs]) => [
            { label: 'Open requests', count: requests, href: '/admin/marketplace' },
            { label: 'Active jobs', count: jobs, href: '/admin/marketplace' },
          ])
        : [],
      Promise.all([
        prisma.manufacturer.count({ where: scope.admin ? undefined : { id: brandId } }),
        prisma.model.count({ where: scope.admin ? undefined : { manufacturerId: brandId } }),
        prisma.document.count({ where: scope.admin ? undefined : { manufacturerId: brandId } }),
        prisma.category.count(),
        prisma.compatibility.count(),
      ]).then(([manufacturers, models, documents, categories, compatibility]) => [
        {
          label: scope.admin ? 'Manufacturers' : 'Your brand',
          count: manufacturers,
          href: '/admin/manufacturers',
        },
        { label: 'Models', count: models, href: '/admin/models' },
        { label: 'Manuals and documents', count: documents, href: '/admin/manuals' },
        ...(scope.admin
          ? [
              { label: 'Categories', count: categories, href: '/admin/categories' },
              { label: 'Compatibility links', count: compatibility, href: '/admin/compatibility' },
            ]
          : []),
      ]),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="Admin" reason="Can't load the numbers right now." />
  }

  const waiting = queue.filter((tile) => tile.count > 0)
  const clear = queue.filter((tile) => tile.count === 0)

  return (
    <div>
      <PageHeader
        title={runsDoorlink ? 'Admin' : 'Catalogue'}
        subtitle={runsDoorlink ? undefined : 'Your brand, its products and their manuals.'}
      />
      <div className="flex flex-col gap-10">
        {runsDoorlink && (
          <section>
            <SectionTitle>Needs you</SectionTitle>
            {waiting.length > 0 ? (
              <TileGrid tiles={waiting} attention />
            ) : (
              <p className="rounded-lg border border-line bg-rail px-4 py-4 text-sm text-graphite">
                All caught up. Nothing is waiting on you.
              </p>
            )}
            {waiting.length > 0 && clear.length > 0 && (
              <p className="mt-3 text-sm text-graphite-soft">
                Nothing waiting in: {clear.map((tile) => tile.label.toLowerCase()).join(', ')}.
              </p>
            )}
          </section>
        )}
        {marketplace.length > 0 && (
          <section>
            <SectionTitle>Marketplace</SectionTitle>
            <TileGrid tiles={marketplace} />
          </section>
        )}
        <section>
          <SectionTitle>{runsDoorlink ? 'Catalogue' : 'Your products'}</SectionTitle>
          <TileGrid tiles={catalogue} />
        </section>
      </div>
    </div>
  )
}

function TileGrid({ tiles, attention = false }: { tiles: Tile[]; attention?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {tiles.map((tile) => (
        <StatTile
          key={tile.label}
          href={tile.href}
          value={tile.count}
          label={tile.label}
          tone={attention ? 'attention' : 'neutral'}
        />
      ))}
    </div>
  )
}
