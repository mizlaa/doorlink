import { createHash } from 'node:crypto'

/**
 * Makes sending the same form twice harmless.
 *
 * The page puts a random key in the form. The record it creates takes an id
 * worked out from that key and everything that was typed, so a second press
 * (or a press after a page that looked stuck) asks for the same id and gets
 * the first record back. Changing the form, or opening it afresh, gives a
 * new id. No extra column is needed: the primary key does the work.
 */

const KEY = /^[A-Za-z0-9_-]{16,64}$/

/** An id for this submission, or null when the form carried no usable key. */
export function submissionId(key: unknown, ...parts: Array<string | null | undefined>): string | null {
  if (typeof key !== 'string' || !KEY.test(key)) return null
  const digest = createHash('sha256').update(JSON.stringify([key, ...parts.map((part) => part ?? '')])).digest('hex')
  // The same shape as the app's other ids.
  return `c${digest.slice(0, 24)}`
}

/** Everything typed in a form, in a fixed order, for submissionId. Files are left out. */
export function formParts(formData: FormData): string[] {
  return [...formData.entries()]
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && !entry[0].startsWith('$'))
    .map(([name, value]) => `${name}=${value.trim()}`)
    .sort()
}

/**
 * Creates a record once per submission: the first one again when this form
 * has already been sent, even if the two arrive at the same moment.
 * `find` must look only among records this person may see.
 */
export async function createOnce<T>(id: string | null, find: (id: string) => Promise<T | null>, create: () => Promise<T>): Promise<T> {
  const first = id ? await find(id) : null
  if (first) return first
  try {
    return await create()
  } catch (error) {
    const taken = id && typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002'
    const winner = taken ? await find(id) : null
    if (winner) return winner
    throw error
  }
}
