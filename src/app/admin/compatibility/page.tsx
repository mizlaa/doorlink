import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { PageHeader, PrimaryLink } from '@/components/business/ui'
import { RecordTable, ROW_ACTION } from '@/components/admin/RecordTable'
import { Badge } from '@/components/ui/Badge'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotConnected } from '@/components/ui/NotConnected'
import { AdminDeleteButton } from '@/components/admin/AdminDeleteButton'
import { deleteCompatibilityAction } from './actions'

export const metadata: Metadata = { title: 'Compatibility' }

const CONFIDENCE_TONE = {
  CONFIRMED: 'good',
  LIKELY: 'signal',
  UNCONFIRMED: 'caution',
} as const

const CONFIDENCE_LABELS = { CONFIRMED: 'Confirmed', LIKELY: 'Likely', UNCONFIRMED: 'Unconfirmed' } as const

const KIND_LABELS: Record<string, string> = {
  REPLACEMENT_PART: 'Replacement part',
  ACCESSORY: 'Accessory',
  REMOTE_PAIR: 'Remote pair',
  CONTROL_BOARD_MATCH: 'Control board match',
  MOTOR_MATCH: 'Motor match',
}

export default async function CompatibilityPage() {
  // Shared by every brand, so only Doorlink admins look after it.
  if (!(await currentCatalogueScope()).admin) redirect('/admin')
  let links
  try {
    links = await prisma.compatibility.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        fromModel: { select: { name: true, modelCode: true } },
        toModel: { select: { name: true, modelCode: true } },
      },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load compatibility links right now." />
  }

  return (
    <div>
      <PageHeader
        title="Compatibility"
        action={<PrimaryLink href="/admin/compatibility/new">New link</PrimaryLink>}
      />

      {links.length === 0 ? (
        <EmptyState
          title="No compatibility links yet"
          description="Create the first one to connect two models."
        />
      ) : (
        <RecordTable
          label="Compatibility links"
          titleColumn="Models"
          columns={['Kind', 'Confidence', 'Source']}
          rows={links.map((link) => {
            const pair = `${link.fromModel.modelCode} and ${link.toModel.modelCode}`
            return {
              key: link.id,
              title: (
                <span className="font-code">
                  {link.fromModel.modelCode} <span aria-hidden="true">→</span>
                  <span className="sr-only">to</span> {link.toModel.modelCode}
                </span>
              ),
              cells: [
                KIND_LABELS[link.kind],
                <Badge key="confidence" tone={CONFIDENCE_TONE[link.confidence]}>
                  {CONFIDENCE_LABELS[link.confidence]}
                </Badge>,
                <SourceBadge key="source" source={link.dataSource} />,
              ],
              actions: (
                <>
                  <Link href={`/admin/compatibility/${link.id}/edit`} className={ROW_ACTION}>
                    Edit<span className="sr-only"> the link between {pair}</span>
                  </Link>
                  <AdminDeleteButton
                    id={link.id}
                    name={`the link between ${pair}`}
                    action={deleteCompatibilityAction}
                  />
                </>
              ),
            }
          })}
        />
      )}
    </div>
  )
}
