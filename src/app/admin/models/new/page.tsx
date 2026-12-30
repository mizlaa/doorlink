import type { Metadata } from 'next'
import Link from 'next/link'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { EmptyState } from '@/components/ui/EmptyState'
import { ModelForm } from '../ModelForm'

export const metadata: Metadata = { title: 'New model' }

export default async function NewModelPage() {
  const scope = await currentCatalogueScope()
  let manufacturers, categories, productLines
  try {
    ;[manufacturers, categories, productLines] = await Promise.all([
      prisma.manufacturer.findMany({ where: scope.admin ? undefined : { id: scope.brandId ?? '' }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
      prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
      prisma.productLine.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, manufacturerId: true },
      }),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load the form data right now." />
  }

  if (manufacturers.length === 0 || categories.length === 0) {
    return (
      <EmptyState
        title={scope.admin ? 'Add a manufacturer and a category first' : 'Add your brand first'}
        description={scope.admin ? 'A model needs both to exist before it can be created.' : 'Your products are listed under it.'}
      />
    )
  }

  return (
    <div>
      <Link href="/admin/models" className="mb-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
        ← Models
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-graphite">New model</h1>
      <ModelForm admin={scope.admin} manufacturers={manufacturers} categories={categories} productLines={productLines} />
    </div>
  )
}
