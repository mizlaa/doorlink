import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The frame for a customer page: two widths and one rhythm, so moving
 * between pages does not shift the title about. `wide` is for grids and
 * lists with a side column; `reading` is for forms, steps and records.
 */
export function Page({ width = 'wide', className, children }: { width?: 'wide' | 'reading'; className?: string; children: ReactNode }) {
  return (
    <div className={cn('mx-auto w-full px-4 pb-14 pt-6 sm:pt-10', width === 'wide' ? 'max-w-shell' : 'max-w-3xl', className)}>{children}</div>
  )
}
