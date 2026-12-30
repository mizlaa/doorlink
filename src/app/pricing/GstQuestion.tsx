'use client'

import { useActionState } from 'react'
import { keepValuesOnSubmit } from '@/lib/keep-form-values'
import { Button } from '@/components/ui/Button'
import { answerGstAction, type GstState } from './gst-actions'

const initial: GstState = {}

/** Asked before a business sets its first price, or when prices saved as "plus GST" are waiting. */
export function GstQuestion({ waiting, answered, canAnswer }: { waiting: number; answered: boolean; canAnswer: boolean }) {
  const [state, formAction, pending] = useActionState(answerGstAction, initial)
  const some = waiting === 1 ? '1 price is' : `${waiting} prices are`
  return (
    <section id="gst" aria-labelledby="gst-heading" className="scroll-mt-10">
      <h2 id="gst-heading" className="text-base font-semibold text-graphite">
        Are you registered for GST?
      </h2>
      <p className="mt-1 text-sm text-graphite-soft">
        {answered
          ? 'You told us you’re not.'
          : 'We ask this first, so customers see the right price.'}
        {waiting > 0 && ` ${some} saved as “plus GST”, so customers can’t see ${waiting === 1 ? 'it' : 'them'} until this is sorted.`}
      </p>
      {!canAnswer ? (
        <p className="mt-3 text-sm text-graphite">Ask the business owner to answer this on their account.</p>
      ) : (
        <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="mt-3 flex flex-col gap-3">
          {[
            { value: 'yes', label: 'Yes', hint: 'You can set prices plus GST or including GST.' },
            {
              value: 'no',
              label: 'No',
              hint:
                waiting > 0
                  ? 'Customers see your full price only. The amounts you typed become the full price, with no GST added.'
                  : 'Customers see your full price only, with nothing added.',
            },
          ].map((option) => (
            <label
              key={option.value}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded border border-line bg-rail p-3 text-sm has-[:checked]:border-signal"
            >
              <input type="radio" name="gstRegistered" value={option.value} required className="mt-0.5" />
              <span>
                <span className="font-medium text-graphite">{option.label}</span>
                <span className="block text-micro text-zinc-deep">{option.hint}</span>
              </span>
            </label>
          ))}
          {state.error && (
            <p role="alert" className="text-sm text-bad">
              {state.error}
            </p>
          )}
          <Button type="submit" disabled={pending} className="self-start">
            {pending ? 'Saving…' : 'Save answer'}
          </Button>
        </form>
      )}
    </section>
  )
}
