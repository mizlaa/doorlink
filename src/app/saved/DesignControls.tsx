'use client'

import { useActionState, useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ConfirmButton } from '@/components/ui/ConfirmButton'
import { Field, Input } from '@/components/ui/Field'
import { keepValuesOnSubmit } from '@/lib/keep-form-values'
import { deleteDesignAction, renameDesignAction, type SavedDesignState } from './actions'

const initial: SavedDesignState = {}

/** Rename and delete, for one saved design. */
export function DesignControls({ id, name }: { id: string; name: string }) {
  const [renaming, setRenaming] = useState(false)
  const [renamed, rename, saving] = useActionState(renameDesignAction, initial)
  const [removed, remove] = useActionState(deleteDesignAction, initial)
  useEffect(() => {
    if (renamed.name) setRenaming(false)
  }, [renamed])

  if (renaming)
    return (
      <form action={rename} onSubmit={keepValuesOnSubmit(rename)} className="mt-2 flex w-full flex-wrap items-end gap-2 border-t border-line pt-3">
        <input type="hidden" name="id" value={id} />
        <div className="min-w-0 flex-1 basis-56">
          <Field label="Name" htmlFor={`name-${id}`} error={renamed.error}>
            <Input id={`name-${id}`} name="name" defaultValue={name} maxLength={120} required autoFocus />
          </Field>
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save name'}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setRenaming(false)}>
          Cancel
        </Button>
      </form>
    )

  return (
    <>
      <Button type="button" variant="ghost" className="px-2" onClick={() => setRenaming(true)}>
        Rename
      </Button>
      <form action={remove}>
        <input type="hidden" name="id" value={id} />
        <ConfirmButton question="Delete this design? A company you’ve sent it to keeps its copy." pendingLabel="Deleting…" className="px-2" />
      </form>
      {removed.error && (
        <p role="alert" className="w-full text-sm text-bad">
          {removed.error}
        </p>
      )}
    </>
  )
}
