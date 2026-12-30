import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { CategoryForm } from '../../CategoryForm'

export const metadata: Metadata = { title: 'Edit category' }

type PageProps = { params: Promise<{ id: string }> }

export default async function EditCategoryPage({ params }: PageProps) {
  // Shared by every brand, so only Doorlink admins look after it.
  if (!(await currentCatalogueScope()).admin) redirect('/admin')
  const { id } = await params

  let category
  let parentOptions
  try {
    ;[category, parentOptions] = await Promise.all([
      prisma.category.findUnique({ where: { id } }),
      prisma.category.findMany({
        where: { NOT: { id } },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      }),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load this category right now." />
  }

  if (!category) notFound()

  return (
    <div>
      <Link href="/admin/categories" className="mb-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
        ← Categories
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-graphite">Edit {category.name}</h1>
      <CategoryForm category={category} parentOptions={parentOptions} />
    </div>
  )
}
