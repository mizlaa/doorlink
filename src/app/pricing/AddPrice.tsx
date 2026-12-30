'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { PricingRuleForm } from './PricingRuleForm'

/** Adding a price: a button that opens the form on a phone, the form itself where there's room beside the list. */
export function AddPrice({ startOpen, gstRegistered }: { startOpen: boolean; gstRegistered: boolean }) {
  const [open, setOpen] = useState(startOpen)
  // The "still to do" links open the form as well as jumping to it.
  useEffect(() => {
    const check = () => {
      if (window.location.hash === '#add-price') setOpen(true)
    }
    check()
    window.addEventListener('hashchange', check)
    return () => window.removeEventListener('hashchange', check)
  }, [])
  return (
    <section id="add-price" aria-labelledby="add-heading" className="scroll-mt-10">
      <div className="flex items-center justify-between gap-3">
        <h2 id="add-heading" className="text-base font-semibold text-graphite">
          Add a price
        </h2>
        <Button
          type="button"
          variant={open ? 'ghost' : 'primary'}
          aria-expanded={open}
          className="lg:hidden"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Close' : 'Add a price'}
        </Button>
      </div>
      <div className={cn('mt-4 lg:block', !open && 'hidden')}>
        <PricingRuleForm gstRegistered={gstRegistered} />
      </div>
    </section>
  )
}
