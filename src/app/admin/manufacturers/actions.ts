'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { DataSource, OrgType, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin-access'
import { mayEditBrand, OTHER_BRAND_MESSAGE, requireCatalogueEditor, sourceLabelFor } from '@/lib/catalogue-access'
import { RbacError } from '@/lib/rbac'
import { isDatabaseUnreachable, isRecordNotFound } from '@/lib/db-errors'
import { slugify } from '@/lib/slug'

export type ManufacturerFormState = { error?: string }

type CatalogueEditor = Awaited<ReturnType<typeof requireCatalogueEditor>>

const DATA_SOURCES = ['DEMO', 'MANUFACTURER_VERIFIED', 'ADMIN_VERIFIED', 'COMMUNITY_SUBMITTED', 'IMPORTED'] as const

const manufacturerSchema = z.object({
  name: z.string().trim().min(1, 'Enter a manufacturer name.'),
  slug: z.string().trim().optional(),
  // Only offered to admins; lib/catalogue-access.ts decides the label for everyone else.
  dataSource: z.enum(DATA_SOURCES).optional(),
  // Admins only: the manufacturer account that looks after this brand.
  organizationId: z.string().trim().optional(),
})

const requestedSource = (value: (typeof DATA_SOURCES)[number] | undefined) => (value ? DataSource[value] : null)

/** A brand is looked after by at most one manufacturer account, and an account by at most one brand. */
async function organizationProblem(organizationId: string | null | undefined, brandId?: string): Promise<string | null> {
  if (!organizationId) return null
  const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { type: true, manufacturer: { select: { id: true, name: true } } } })
  if (!organization || organization.type !== OrgType.MANUFACTURER) return 'Choose a manufacturer account.'
  if (organization.manufacturer && organization.manufacturer.id !== brandId) return `That account already looks after ${organization.manufacturer.name}.`
  return null
}

function isNameClash(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

export async function createManufacturerAction(
  _prevState: ManufacturerFormState,
  formData: FormData
): Promise<ManufacturerFormState> {
  let editor: CatalogueEditor
  try {
    editor = await requireCatalogueEditor()
  } catch (error) {
    if (error instanceof RbacError) return { error: error.message }
    throw error
  }

  const parsed = manufacturerSchema.safeParse({
    name: formData.get('name'),
    slug: formData.get('slug') || undefined,
    dataSource: formData.get('dataSource') || undefined,
    organizationId: formData.get('organizationId') ?? undefined,
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Check the form and try again.' }
  }

  const slug = slugify(parsed.data.slug || parsed.data.name)
  if (!slug) return { error: 'Enter a name that produces a usable slug.' }

  try {
    const existing = await prisma.manufacturer.findUnique({ where: { slug } })
    if (existing) return { error: `A manufacturer with the slug "${slug}" already exists.` }

    if (!editor.admin) {
      if (editor.brandId) return { error: 'Your account already has a brand. Contact Doorlink support to add another.' }
      if (!editor.session.organizationId) return { error: 'Your account isn’t linked to a business yet. Contact Doorlink support.' }
    }

    // A manufacturer's new brand belongs to their own organisation from the
    // start, so it is the one brand they can go on to edit.
    const organizationId = editor.admin ? parsed.data.organizationId || null : editor.session.organizationId
    const problem = await organizationProblem(organizationId)
    if (problem) return { error: problem }
    await prisma.manufacturer.create({
      data: { name: parsed.data.name, slug, dataSource: sourceLabelFor(editor, requestedSource(parsed.data.dataSource)), organizationId },
    })
  } catch (error) {
    if (isNameClash(error)) return { error: 'There’s already a manufacturer with that name.' }
    if (isDatabaseUnreachable(error)) return { error: 'We couldn’t do that just now. Please try again in a few minutes.' }
    throw error
  }

  revalidatePath('/admin/manufacturers')
  redirect('/admin/manufacturers')
}

export async function updateManufacturerAction(
  id: string,
  _prevState: ManufacturerFormState,
  formData: FormData
): Promise<ManufacturerFormState> {
  let editor: CatalogueEditor
  try {
    editor = await requireCatalogueEditor()
  } catch (error) {
    if (error instanceof RbacError) return { error: error.message }
    throw error
  }

  const parsed = manufacturerSchema.safeParse({
    name: formData.get('name'),
    slug: formData.get('slug') || undefined,
    dataSource: formData.get('dataSource') || undefined,
    organizationId: formData.get('organizationId') ?? undefined,
  })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Check the form and try again.' }
  }

  const slug = slugify(parsed.data.slug || parsed.data.name)
  if (!slug) return { error: 'Enter a name that produces a usable slug.' }

  try {
    if (!mayEditBrand(editor, id)) return { error: OTHER_BRAND_MESSAGE }
    const current = await prisma.manufacturer.findUnique({ where: { id }, select: { dataSource: true } })
    if (!current) return { error: 'This manufacturer no longer exists.' }

    const clashing = await prisma.manufacturer.findFirst({ where: { slug, NOT: { id } } })
    if (clashing) return { error: `Another manufacturer already uses the slug "${slug}".` }

    const organizationId = editor.admin && parsed.data.organizationId !== undefined ? parsed.data.organizationId || null : undefined
    const problem = await organizationProblem(organizationId, id)
    if (problem) return { error: problem }
    await prisma.manufacturer.update({
      where: { id },
      data: {
        name: parsed.data.name,
        slug,
        dataSource: sourceLabelFor(editor, requestedSource(parsed.data.dataSource), current.dataSource),
        ...(organizationId !== undefined ? { organizationId } : {}),
      },
    })
  } catch (error) {
    if (isRecordNotFound(error)) return { error: 'This manufacturer no longer exists.' }
    if (isNameClash(error)) return { error: 'There’s already a manufacturer with that name.' }
    if (isDatabaseUnreachable(error)) return { error: 'We couldn’t do that just now. Please try again in a few minutes.' }
    throw error
  }

  revalidatePath('/admin/manufacturers')
  redirect('/admin/manufacturers')
}

export async function deleteManufacturerAction(
  _prevState: ManufacturerFormState,
  formData: FormData
): Promise<ManufacturerFormState> {
  try {
    // Deleting takes the linked manuals and specs with it, so it stays with admins.
    await requireAdmin()
  } catch (error) {
    if (error instanceof RbacError) return { error: error.message }
    throw error
  }

  const id = String(formData.get('id') ?? '')
  if (!id) return { error: 'Missing manufacturer id.' }

  try {
    await prisma.manufacturer.delete({ where: { id } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return { error: 'Cannot delete: this manufacturer still has product lines or models linked to it.' }
    }
    if (isRecordNotFound(error)) return { error: 'This manufacturer no longer exists.' }
    if (isDatabaseUnreachable(error)) return { error: 'We couldn’t do that just now. Please try again in a few minutes.' }
    throw error
  }

  revalidatePath('/admin/manufacturers')
  redirect('/admin/manufacturers')
}
