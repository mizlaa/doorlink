import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentCatalogueScope, manufacturerAccounts } from '@/lib/catalogue-access'
import { ManufacturerForm } from '../ManufacturerForm'

export const metadata: Metadata = { title: 'New manufacturer' }

export default async function NewManufacturerPage() {
  const scope = await currentCatalogueScope()
  // One brand per manufacturer account.
  if (!scope.admin && scope.brandId) redirect('/admin/manufacturers')

  return (
    <div>
      <Link href="/admin/manufacturers" className="mb-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
        ← Manufacturers
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-graphite">{scope.admin ? 'New manufacturer' : 'Add your brand'}</h1>
      <ManufacturerForm accounts={scope.admin ? await manufacturerAccounts() : null} />
    </div>
  )
}
