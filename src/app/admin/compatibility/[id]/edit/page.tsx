import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { currentCatalogueScope } from '@/lib/catalogue-access'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { NotConnected } from '@/components/ui/NotConnected'
import { CompatibilityForm } from '../../CompatibilityForm'

export const metadata: Metadata = { title: 'Edit compatibility link' }

type PageProps = { params: Promise<{ id: string }> }

export default async function EditCompatibilityPage({ params }: PageProps) {
  // Shared by every brand, so only Doorlink admins look after it.
  if (!(await currentCatalogueScope()).admin) redirect('/admin')
  const { id } = await params

  let compatibility, models
  try {
    ;[compatibility, models] = await Promise.all([
      prisma.compatibility.findUnique({ where: { id } }),
      prisma.model.findMany({ orderBy: { name: 'asc' }, include: { manufacturer: { select: { name: true } } } }),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return <NotConnected feature="The catalogue database" reason="Can't load this link right now." />
  }

  if (!compatibility) notFound()

  const options = models.map((model) => ({
    id: model.id,
    label: `${model.modelCode} | ${model.manufacturer.name} ${model.name}`,
  }))

  return (
    <div>
      <Link href="/admin/compatibility" className="mb-1 inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
        ← Compatibility
      </Link>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-graphite">Edit compatibility link</h1>
      <CompatibilityForm compatibility={compatibility} models={options} />
    </div>
  )
}
