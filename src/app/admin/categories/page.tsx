import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { PageHeader, PrimaryLink } from '@/components/business/ui'
import { RecordTable, ROW_ACTION } from '@/components/admin/RecordTable'
import { EmptyState } from '@/components/ui/EmptyState'
import { NotConnected } from '@/components/ui/NotConnected'
import { AdminDeleteButton } from '@/components/admin/AdminDeleteButton'
import { deleteCategoryAction } from './actions'

export const metadata: Metadata = { title: 'Categories' }

export default async function CategoriesPage() {
  // Shared by every brand, so only Doorlink admins look after it.
  if (!(await currentCatalogueScope()).admin) redirect('/admin')
  let categories
  try {
    categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { parent: { select: { name: true } }, _count: { select: { models: true, children: true } } },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load categories right now." />
  }

  return (
    <div>
      <PageHeader
        title="Categories"
        action={<PrimaryLink href="/admin/categories/new">New category</PrimaryLink>}
      />

      {categories.length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Create the first one to start building the catalogue."
        />
      ) : (
        <RecordTable
          label="Categories"
          titleColumn="Name"
          columns={['Web name', 'Sits under', 'Models']}
          rows={categories.map((category) => ({
            key: category.id,
            title: category.name,
            cells: [
              <span key="slug" className="font-code">
                {category.slug}
              </span>,
              category.parent?.name ?? 'Top level',
              category._count.models,
            ],
            actions: (
              <>
                <Link href={`/admin/categories/${category.id}/edit`} className={ROW_ACTION}>
                  Edit<span className="sr-only"> {category.name}</span>
                </Link>
                <AdminDeleteButton id={category.id} name={category.name} action={deleteCategoryAction} />
              </>
            ),
          }))}
        />
      )}
    </div>
  )
}
