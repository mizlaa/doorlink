'use client'

import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'

/**
 * On a phone the search stays in view and the other choices fold away, so
 * the first product isn't a screen down. From a tablet up it is one row.
 */
export function Filters({ search, active, children }: { search: ReactNode; active: number; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <form method="GET" className="flex flex-col gap-3 lg:flex-row">
      <div className="flex min-w-0 gap-2 lg:flex-[2]">
        <div className="min-w-0 flex-1">{search}</div>
        <Button type="submit" className="lg:hidden">
          Search
        </Button>
      </div>
      <Button type="button" variant="secondary" className="sm:hidden" aria-expanded={open} aria-controls="market-filters" onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide filters' : active > 0 ? `Filters (${active})` : 'Filters'}
      </Button>
      <div id="market-filters" className={`${open ? 'grid' : 'hidden'} gap-3 sm:grid sm:grid-cols-3 lg:flex-[3]`}>
        {children}
      </div>
      <Button type="submit" className={`${open ? 'inline-flex' : 'hidden'} sm:hidden lg:inline-flex`}>
        Show results
      </Button>
    </form>
  )
}
