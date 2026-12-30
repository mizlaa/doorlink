import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { CategoryForm } from '../CategoryForm'

export const metadata: Metadata = { title: 'New category' }

export default async function NewCategoryPage() {
  // Shared by every brand, so only Doorlink admins look after it.
  if (!(await currentCatalogueScope()).admin) redirect('/admin')
  let parentOptions
  try {
    parentOptions = await prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load categories right now." />
  }

  return (
    <div>
      <Link href="/admin/categories" className="mb-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
        ← Categories
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-graphite">New category</h1>
      <CategoryForm parentOptions={parentOptions} />
    </div>
  )
}
