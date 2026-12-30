import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { EmptyState } from '@/components/ui/EmptyState'
import { CompatibilityForm } from '../CompatibilityForm'

export const metadata: Metadata = { title: 'New compatibility link' }

export default async function NewCompatibilityPage() {
  // Shared by every brand, so only Doorlink admins look after it.
  if (!(await currentCatalogueScope()).admin) redirect('/admin')
  let models
  try {
    models = await prisma.model.findMany({
      orderBy: { name: 'asc' },
      include: { manufacturer: { select: { name: true } } },
    })
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load models right now." />
  }

  if (models.length < 2) {
    return (
      <EmptyState
        title="Add at least two models first"
        description="A compatibility link needs two different models to connect."
      />
    )
  }

  const options = models.map((model) => ({
    id: model.id,
    label: `${model.modelCode} | ${model.manufacturer.name} ${model.name}`,
  }))

  return (
    <div>
      <Link href="/admin/compatibility" className="mb-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
        ← Compatibility
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-graphite">New compatibility link</h1>
      <CompatibilityForm models={options} />
    </div>
  )
}
