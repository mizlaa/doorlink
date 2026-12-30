import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { currentCatalogueScope, manufacturerAccounts, mayEditBrand } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { ManufacturerForm } from '../../ManufacturerForm'

export const metadata: Metadata = { title: 'Edit manufacturer' }

type PageProps = { params: Promise<{ id: string }> }

export default async function EditManufacturerPage({ params }: PageProps) {
  const { id } = await params

  const scope = await currentCatalogueScope()
  let manufacturer
  try {
    manufacturer = await prisma.manufacturer.findUnique({ where: { id } })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load this manufacturer right now." />
  }

  if (!manufacturer || !mayEditBrand(scope, manufacturer.id)) notFound()

  return (
    <div>
      <Link href="/admin/manufacturers" className="mb-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
        ← Manufacturers
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-graphite">Edit {manufacturer.name}</h1>
      <ManufacturerForm manufacturer={manufacturer} accounts={scope.admin ? await manufacturerAccounts() : null} />
    </div>
  )
}
