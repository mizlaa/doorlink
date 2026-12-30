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
import { deleteModelAction } from './actions'

export const metadata: Metadata = { title: 'Models' }

export default async function ModelsPage() {
  // A manufacturer sees and edits their own brand's products only.
  const scope = await currentCatalogueScope()
  let models
  try {
    models = await prisma.model.findMany({
      where: scope.admin ? undefined : { manufacturerId: scope.brandId ?? '' },
      orderBy: { name: 'asc' },
      include: {
        manufacturer: { select: { name: true } },
        category: { select: { name: true } },
        productLine: { select: { name: true } },
        _count: { select: { listings: true } },
      },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load models right now." />
  }

  return (
    <div>
      <PageHeader title="Models" action={<PrimaryLink href="/admin/models/new">New model</PrimaryLink>} />

      {models.length === 0 ? (
        <EmptyState title="No models yet" description="Create the first one to start building the catalogue." />
      ) : (
        <RecordTable
          label="Models"
          titleColumn="Name"
          columns={['Code', 'Manufacturer', 'Category', 'Listings', 'Source']}
          rows={models.map((model) => ({
            key: model.id,
            title: model.name,
            cells: [
              <span key="code" className="whitespace-nowrap font-code">
                {model.modelCode}
              </span>,
              model.manufacturer.name,
              `${model.category.name}${model.productLine ? ` · ${model.productLine.name}` : ''}`,
              model._count.listings,
              <SourceBadge key="source" source={model.dataSource} />,
            ],
            actions: (
              <>
                <Link href={`/model/${model.id}`} className={ROW_ACTION}>
                  View<span className="sr-only"> {model.name}</span>
                </Link>
                <Link href={`/admin/models/${model.id}/edit`} className={ROW_ACTION}>
                  Edit<span className="sr-only"> {model.name}</span>
                </Link>
                {scope.admin && (
                  <AdminDeleteButton
                    id={model.id}
                    name={model.name}
                    alsoRemoves="Its manuals, specs and compatibility links go too."
                    action={deleteModelAction}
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
