'use client'

import { useActionState } from 'react'
import { createTicketAction, type SupportFormState } from '../actions'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { keepValuesOnSubmit } from '@/lib/keep-form-values'
import { Button } from '@/components/ui/Button'

const initialState: SupportFormState = {}

export function NewTicketForm() {
  const [state, formAction, isPending] = useActionState(createTicketAction, initialState)

  return (
    <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="flex flex-col gap-4">
      <Field label="What is it about?" htmlFor="subject">
        <Input id="subject" name="subject" required maxLength={160} />
      </Field>
      <Field label="Tell us more" htmlFor="body">
        <Textarea id="body" name="body" required maxLength={4000} rows={5} />
      </Field>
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
