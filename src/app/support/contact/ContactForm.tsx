'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { CONTACT_TOPICS } from '@/lib/contact-message'
import { keepValuesOnSubmit } from '@/lib/keep-form-values'
import { sendContactMessageAction, type ContactFormState } from './actions'

const initialState: ContactFormState = {}

export function ContactForm() {
  const [state, formAction, isPending] = useActionState(sendContactMessageAction, initialState)

  return (
    <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="flex flex-col gap-4">
      <Field label="What is it about?" htmlFor="topic">
        <Select id="topic" name="topic" required defaultValue="">
          <option value="" disabled>
            Choose one
          </option>
          {Object.entries(CONTACT_TOPICS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" htmlFor="name">
          <Input id="name" name="name" required maxLength={120} autoComplete="name" />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
        </Field>
      </div>
      <Field label="Your message" htmlFor="body" hint="Tell us which business, job or page it’s about if you can.">
        <Textarea id="body" name="body" required minLength={10} maxLength={4000} rows={6} />
      </Field>
      <p className="text-sm text-graphite-soft">
        We use your details to answer you.{' '}
        <Link href="/legal/privacy" target="_blank" className="font-medium text-signal hover:text-signal-hover">
          How we use your details
          <span className="sr-only"> (opens in a new tab)</span>
        </Link>
      </p>
      {state.error && (
        <p role="alert" className="text-sm text-bad">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={isPending}>
        {isPending ? 'Sending…' : 'Send'}
      </Button>
    </form>
  )
}
