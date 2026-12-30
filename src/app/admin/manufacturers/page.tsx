import type { Metadata } from 'next'
import Link from 'next/link'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { PageHeader, PrimaryLink } from '@/components/business/ui'
import { RecordTable, ROW_ACTION } from '@/components/admin/RecordTable'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotConnected } from '@/components/ui/NotConnected'
import { AdminDeleteButton } from '@/components/admin/AdminDeleteButton'
import { deleteManufacturerAction } from './actions'

export const metadata: Metadata = { title: 'Manufacturers' }

export default async function ManufacturersPage() {
  // A manufacturer sees and edits their own brand only.
  const scope = await currentCatalogueScope()
  let manufacturers
  try {
    manufacturers = await prisma.manufacturer.findMany({
      where: scope.admin ? undefined : { id: scope.brandId ?? '' },
      orderBy: { name: 'asc' },
      include: { _count: { select: { models: true } } },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load manufacturers right now." />
  }

  return (
    <div>
      <PageHeader
        title={scope.admin ? 'Manufacturers' : 'Your brand'}
        action={
          (scope.admin || !scope.brandId) && (
            <PrimaryLink href="/admin/manufacturers/new">
              {scope.admin ? 'New manufacturer' : 'Add your brand'}
            </PrimaryLink>
          )
        }
      />

      {manufacturers.length === 0 ? (
        <EmptyState
          title={scope.admin ? 'No manufacturers yet' : 'Your brand isn’t here yet'}
          description={
            scope.admin
              ? 'Create the first one to start building the catalogue.'
              : 'Add it to list your products. If Doorlink already lists your brand, contact support and we’ll link it to your account.'
          }
        />
      ) : (
        <RecordTable
          label="Manufacturers"
          titleColumn="Name"
          columns={['Web name', 'Models', 'Source']}
          rows={manufacturers.map((manufacturer) => ({
            key: manufacturer.id,
            title: manufacturer.name,
            cells: [
              <span key="slug" className="font-code">
                {manufacturer.slug}
              </span>,
              manufacturer._count.models,
              <SourceBadge key="source" source={manufacturer.dataSource} />,
            ],
            actions: (
              <>
                <Link href={`/admin/manufacturers/${manufacturer.id}/edit`} className={ROW_ACTION}>
                  Edit<span className="sr-only"> {manufacturer.name}</span>
                </Link>
                {scope.admin && (
                  <AdminDeleteButton
                    id={manufacturer.id}
                    name={manufacturer.name}
                    action={deleteManufacturerAction}
                  />
                )}
              </>
            ),
          }))}
        />
      )}
    </div>
  )
}
