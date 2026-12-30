import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { currentCatalogueScope, mayEditBrand } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { ModelForm } from '../../ModelForm'

export const metadata: Metadata = { title: 'Edit model' }

type PageProps = { params: Promise<{ id: string }> }

export default async function EditModelPage({ params }: PageProps) {
  const { id } = await params

  const scope = await currentCatalogueScope()
  let model, manufacturers, categories, productLines
  try {
    ;[model, manufacturers, categories, productLines] = await Promise.all([
      prisma.model.findUnique({ where: { id } }),
      prisma.manufacturer.findMany({ where: scope.admin ? undefined : { id: scope.brandId ?? '' }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
      prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
      prisma.productLine.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, manufacturerId: true },
      }),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load this model right now." />
  }

  if (!model || !mayEditBrand(scope, model.manufacturerId)) notFound()

  return (
    <div>
      <Link href="/admin/models" className="mb-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
        ← Models
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-graphite">Edit {model.name}</h1>
      <ModelForm admin={scope.admin} model={model} manufacturers={manufacturers} categories={categories} productLines={productLines} />
    </div>
  )
}
