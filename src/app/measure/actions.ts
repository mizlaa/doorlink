'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { limitFor, tooManyMessage } from '@/lib/rate-limit'
import { can } from '@/lib/rbac'
import { parseDesign } from '@/lib/configurator/design'
import { readLocation } from '@/lib/location'
import { cancelMeasureRequest, ChooseCompaniesError, createMeasureRequest, measureCompanies, readMeasureForm, type MeasureCompany } from '@/lib/requests/measure'

/** The companies found for one postcode. */
export type MeasureLookup = { postcode: string; companies: MeasureCompany[] }
export type MeasureState = { error?: string; lookup?: MeasureLookup }

/** Who covers the postcode being typed, so the customer sees who they are asking before anything is sent. */
export async function measureCompaniesAction(input: { spec: string; postcode: string }): Promise<MeasureLookup | null> {
  const location = readLocation(input)
  if (!location || !(await getSession())) return null
  if (!(await limitFor('localQuotes')).ok) return null
  try {
    return { postcode: location.postcode, companies: await measureCompanies(parseDesign(JSON.parse(input.spec)), location.postcode) }
  } catch (error) {
    if (error instanceof SyntaxError || isDatabaseUnreachable(error)) return null
    throw error
  }
}

/**
 * "Request On-Site Measure". Free, for customer accounts. The design and
 * the address are sent once; a second tap or a retry with the same form
 * makes no second request.
 */
export async function requestMeasureAction(_prev: MeasureState, formData: FormData): Promise<MeasureState> {
  const session = await getSession()
  if (!session) return { error: 'Sign in to send your request.' }
  if (!can(session.role, 'quote:request')) return { error: 'Measure requests are for customer accounts.' }

  const form = readMeasureForm(formData)
  if (!form.ok) return { error: form.error }

  const limited = await limitFor('measureRequest', session.userId)
  if (!limited.ok) return { error: tooManyMessage(limited) }

  let reference: string
  try {
    reference = (await createMeasureRequest(session.userId, form.data)).reference
  } catch (error) {
    if (error instanceof ChooseCompaniesError)
      return {
        error: 'Companies cover this postcode. Choose who to ask, then send it.',
        lookup: { postcode: form.data.postcode, companies: await measureCompanies(form.data.spec, form.data.postcode) },
      }
    if (isDatabaseUnreachable(error)) return { error: 'We couldn’t send your request just now. Please try again in a few minutes.' }
    throw error
  }
  redirect(`/measure/${reference}?sent=1`)
}

export async function cancelMeasureAction(formData: FormData): Promise<void> {
  const session = await getSession()
  if (!session) return redirectToSignIn()
  const reference = String(formData.get('reference') ?? '')
  await cancelMeasureRequest(session.userId, reference)
  revalidatePath(`/measure/${reference}`)
}
