'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { deleteDesign, renameDesign } from '@/lib/saved-designs'

export type SavedDesignState = { error?: string; name?: string }

const OFFLINE = 'We couldn’t save that just now. Please try again in a few minutes.'
const GONE = 'That design isn’t in your list any more. Reload the page.'
const nameSchema = z.string().trim().min(1, 'Give it a name.').max(120, 'Keep the name under 120 characters.')

export async function renameDesignAction(_prev: SavedDesignState, formData: FormData): Promise<SavedDesignState> {
  const session = await getSession()
  if (!session) redirect('/sign-in?next=/saved')
  const name = nameSchema.safeParse(formData.get('name'))
  if (!name.success) return { error: name.error.issues[0]?.message }
  try {
    if (!(await renameDesign(session.userId, String(formData.get('id') ?? ''), name.data))) return { error: GONE }
  } catch (error) {
    if (isDatabaseUnreachable(error)) return { error: OFFLINE }
    throw error
  }
  revalidatePath('/saved')
  return { name: name.data }
}

export async function deleteDesignAction(_prev: SavedDesignState, formData: FormData): Promise<SavedDesignState> {
  const session = await getSession()
  if (!session) redirect('/sign-in?next=/saved')
  try {
    if (!(await deleteDesign(session.userId, String(formData.get('id') ?? '')))) return { error: GONE }
  } catch (error) {
    if (isDatabaseUnreachable(error)) return { error: OFFLINE }
    throw error
  }
  revalidatePath('/saved')
  return {}
}
