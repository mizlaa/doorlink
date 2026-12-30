'use client'

import { useActionState } from 'react'
import { ConfirmButton } from '@/components/ui/ConfirmButton'

interface DeleteState {
  error?: string
}

export function AdminDeleteButton({
  id,
  name,
  alsoRemoves,
  action,
}: {
  id: string
  /** What is being deleted, so the question names it. */
  name: string
  /** Anything that goes with it, said before they decide. */
  alsoRemoves?: string
  action: (prevState: DeleteState, formData: FormData) => Promise<DeleteState>
}) {
  const [state, formAction] = useActionState(action, {})

  return (
    <form action={formAction} className="flex flex-col gap-1 md:items-end">
      <input type="hidden" name="id" value={id} />
      <ConfirmButton
        question={alsoRemoves ? `Delete ${name}? ${alsoRemoves}` : `Delete ${name}?`}
        pendingLabel="Deleting…"
        questionClassName="pl-3 md:justify-end md:py-1 md:pl-0"
      />
      {state.error && (
        <p role="alert" className="max-w-xs text-sm text-bad md:text-right">
          {state.error}
        </p>
      )}
    </form>
  )
}
