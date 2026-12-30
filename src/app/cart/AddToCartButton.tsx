'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { addToCartAction, type CartActionState } from './actions'
import { Button } from '@/components/ui/Button'

const initialState: CartActionState = {}

export function AddToCartButton({ listingId }: { listingId: string }) {
  const [state, formAction, isPending] = useActionState(addToCartAction, initialState)

  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="listingId" value={listingId} />
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? 'Adding…' : 'Add to cart'}
      </Button>
      <div aria-live="polite">
        {state.error && <p className="text-sm text-bad">{state.error}</p>}
        {state.added && !isPending && (
          <p className="text-sm text-graphite">
            Added.{' '}
            <Link href="/cart" className="font-medium text-signal hover:text-signal-hover">
              View cart
            </Link>
          </p>
        )}
      </div>
    </form>
  )
}
