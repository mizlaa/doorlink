'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { keepValuesOnSubmit } from '@/lib/keep-form-values'
import { createLeadAction, type RequestFormState } from './actions'
import { Steps } from '@/components/customer/Steps'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { JOB_STEPS, stepOfField } from './steps'

interface Option {
  id: string
  label: string
  description?: string | null
}

const initialState: RequestFormState = {}

const URGENCY_OPTIONS = [
  { value: 'EMERGENCY', label: 'Emergency, today if possible' },
  { value: 'URGENT', label: 'Urgent, within a few days' },
  { value: 'STANDARD', label: 'Standard, within a couple of weeks' },
  { value: 'FLEXIBLE', label: 'Flexible, no rush' },
]

const STATES = ['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA']

/** This tab only, so a refresh or a detour to sign in doesn't lose the job. */
const DRAFT_KEY = 'doorlink:job-draft'

export function RequestForm({
  serviceCategories,
  models,
  signedIn,
  emailsQuotes,
  prefill,
  defaults,
}: {
  serviceCategories: Option[]
  models: Option[]
  signedIn: boolean
  /** Whether a guest really will get an email when a quote comes in. */
  emailsQuotes: boolean
  /** Arrives when someone came here from a design or the "Not sure?" guide. */
  prefill?: { title: string; message?: string }
  defaults: { suburb: string; state: string; postcode: string; name: string; email: string; phone: string }
}) {
  const [state, formAction, isPending] = useActionState(createLeadAction, initialState)
  const [step, setStep] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const last = JOB_STEPS.length - 1

  const saveDraft = () => {
    if (!form.current) return
    const values = [...new FormData(form.current)].filter(([name, value]) => typeof value === 'string' && !name.startsWith('$'))
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(Object.fromEntries(values)))
  }

  useEffect(() => {
    // A design or a guide answer in the address is newer than any draft.
    if (prefill || !form.current) return
    try {
      const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') as Record<string, string>
      for (const [name, value] of Object.entries(draft)) {
        const field = form.current.elements.namedItem(name)
        if (value && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) field.value = value
      }
    } catch {
      sessionStorage.removeItem(DRAFT_KEY)
    }
  }, [prefill])

  // Turned down by the server: keep what was typed and open the step it is about.
  useEffect(() => {
    if (!state.error) return
    saveDraft()
    if (state.field) setStep(stepOfField(state.field))
  }, [state])

  const go = (next: number) => {
    setStep(next)
    // The new step's title, so a screen reader and a phone both start at the top of it.
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0 })
    })
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    // Hidden steps were checked on the way here, so only this one can stop us.
    const panel = event.currentTarget.querySelector(`[data-step="${step}"]`)
    const fields = [...(panel?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, textarea, select') ?? [])]
    const wrong = fields.find((field) => !field.checkValidity())
    if (wrong) {
      event.preventDefault()
      wrong.closest('details')?.setAttribute('open', '')
      wrong.reportValidity()
      return
    }
    if (step < last) {
      event.preventDefault()
      go(step + 1)
      return
    }
    sessionStorage.removeItem(DRAFT_KEY)
    keepValuesOnSubmit(formAction)(event)
  }

  return (
    <>
      <Steps label="Posting a job" steps={JOB_STEPS.map((name) => ({ name }))} current={step} />
      {/* Without scripts the steps can't turn, so show the whole form. */}
      <noscript>
        <style>{'[data-step][hidden]{display:flex!important}[data-next]{display:none!important}[data-post]{display:inline-flex!important}'}</style>
      </noscript>

      <form ref={form} action={formAction} noValidate onSubmit={onSubmit} onChange={saveDraft} className="flex flex-col gap-5">
        <h2 ref={heading} tabIndex={-1} className="sr-only">
          Step {step + 1} of {JOB_STEPS.length}: {JOB_STEPS[step]}
        </h2>

        <Step index={0} current={step}>
          <Field label="What needs doing?" htmlFor="title" hint="For example: Roller door won’t close">
            <Input id="title" name="title" required maxLength={120} defaultValue={prefill?.title ?? ''} />
          </Field>

          <Field label="Tell us more" htmlFor="message" hint="What happens, any noises, when it started. At least 20 characters.">
            <Textarea id="message" name="message" required rows={5} minLength={20} defaultValue={prefill?.message ?? ''} />
          </Field>

          {(serviceCategories.length > 0 || models.length > 0) && (
            <div className="grid gap-5 sm:grid-cols-2">
              {serviceCategories.length > 0 && (
                <Field label="Kind of work (optional)" htmlFor="serviceCategoryId">
                  <Select id="serviceCategoryId" name="serviceCategoryId" defaultValue="">
                    <option value="">Not sure</option>
                    {serviceCategories.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              {models.length > 0 && (
                <Field label="Make and model (optional)" htmlFor="modelId">
                  <Select id="modelId" name="modelId" defaultValue="">
                    <option value="">Not sure</option>
                    {models.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>
          )}
        </Step>

        <Step index={1} current={step}>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
            <div className="col-span-2 sm:col-span-1">
              <Field label="Suburb" htmlFor="suburb">
                <Input id="suburb" name="suburb" autoComplete="address-level2" defaultValue={defaults.suburb} />
              </Field>
            </div>
            <Field label="State" htmlFor="state">
              <Select id="state" name="state" defaultValue={defaults.state}>
                <option value="">Select</option>
                {STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Postcode" htmlFor="postcode">
              <Input id="postcode" name="postcode" inputMode="numeric" maxLength={4} autoComplete="postal-code" defaultValue={defaults.postcode} />
            </Field>
          </div>

          <Field label="How soon do you need it?" htmlFor="urgency">
            <Select id="urgency" name="urgency" defaultValue="STANDARD">
              {URGENCY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>

          <details className="group rounded-lg border border-line bg-paper px-4" open={state.field?.startsWith('budget') || undefined}>
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-medium text-signal [&::-webkit-details-marker]:hidden">
              Add times or a budget (optional)
              <span aria-hidden="true" className="group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="flex flex-col gap-4 pb-4 pt-1">
              <Field label="Times that suit" htmlFor="preferredTiming" hint="For example: weekday mornings">
                <Input id="preferredTiming" name="preferredTiming" />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Budget from ($)" htmlFor="budgetMin">
                  <Input id="budgetMin" name="budgetMin" type="number" min="0" step="1" inputMode="decimal" />
                </Field>
                <Field label="Budget to ($)" htmlFor="budgetMax">
                  <Input id="budgetMax" name="budgetMax" type="number" min="0" step="1" inputMode="decimal" />
                </Field>
              </div>
            </div>
          </details>
        </Step>

        <Step index={2} current={step}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Your name" htmlFor="name">
              <Input id="name" name="name" required autoComplete="name" defaultValue={defaults.name} />
            </Field>
            <Field label="Email" htmlFor="email">
              <Input id="email" name="email" type="email" required autoComplete="email" defaultValue={defaults.email} />
            </Field>
          </div>
          <Field label="Phone (optional)" htmlFor="phone" hint="Kept private until you hire someone.">
            <Input id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={defaults.phone} />
          </Field>
          {!signedIn && (
            <div className="rounded-lg border border-caution/30 bg-caution-tint px-4 py-3 text-sm text-graphite">
              <p className="font-semibold">You need an account to see your quotes</p>
              <p className="mt-1">
                You can post without one, but quotes only show once you sign in with this same email.{' '}
                {emailsQuotes ? 'We’ll email you when one arrives.' : 'We can’t email you when one arrives, so you’d need to come back and check.'}{' '}
                <Link href="/sign-in?next=%2Frequest-technician" className="font-medium text-signal underline underline-offset-2 hover:text-signal-hover">
                  Sign in now
                </Link>{' '}
                and we’ll keep what you’ve typed.
              </p>
            </div>
          )}
          <p className="text-sm text-graphite-soft">
            Businesses see your job and area, and get your contact details when you hire them.{' '}
            <Link href="/legal/privacy" target="_blank" className="font-medium text-signal hover:text-signal-hover">
              How we use your details
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
          </p>
        </Step>

        {state.error && (
          <p role="alert" className="rounded border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">
            {state.error}
          </p>
        )}

        <div className="flex gap-3">
          {step > 0 && (
            <Button type="button" variant="secondary" size="lg" onClick={() => go(step - 1)}>
              Back
            </Button>
          )}
          {/* Both are here so the form still posts without scripts; Enter does what the visible one says. */}
          <Button type="submit" size="lg" data-next className={step === last ? 'hidden' : 'flex-1 sm:flex-none'}>
            Next
          </Button>
          <Button type="submit" size="lg" data-post disabled={isPending} className={step === last ? 'flex-1 sm:flex-none' : 'hidden'}>
            {isPending ? 'Posting…' : 'Post job'}
          </Button>
        </div>
        <p className="text-sm text-zinc-deep">Free to post. You only pay if you hire someone.</p>
      </form>
    </>
  )
}

function Step({ index, current, children }: { index: number; current: number; children: ReactNode }) {
  return (
    <div data-step={index} hidden={index !== current} className="flex-col gap-5 rounded-lg border border-line bg-rail p-5 shadow-panel sm:p-6 [&:not([hidden])]:flex">
      {children}
    </div>
  )
}
