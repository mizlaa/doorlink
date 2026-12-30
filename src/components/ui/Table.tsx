import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-rail shadow-panel">
      <table className={cn('w-full border-collapse text-sm', className)} {...props} />
    </div>
  )
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        'border-b border-line bg-paper px-4 py-2.5 text-left text-micro font-semibold text-zinc-deep',
        className
      )}
      {...props}
    />
  )
}

export function Td({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('border-b border-line px-4 py-2.5 text-graphite', className)} {...props} />
}

export interface SpecListItem {
  label: string
  value: string
  unit?: string
  /** A model or document code, set in the code face. Ordinary words are not. */
  code?: boolean
}

/**
 * `columns` exists because this list is used in two very different
 * places: the full-width spec table on a product page, where two columns
 * read well, and a ~288px sidebar, where two columns wrap a reference
 * like DL-JOB-0RE2Z9F onto three lines.
 */
export function SpecList({ items, columns = 2 }: { items: SpecListItem[]; columns?: 1 | 2 }) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-3', columns === 2 && 'sm:grid-cols-2')}>
      {items.map((item) => (
        <div key={item.label} className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
          <dt className="max-w-[55%] shrink-0 text-sm text-zinc-deep">{item.label}</dt>
          <dd className={cn('min-w-0 break-words text-right text-sm text-graphite', item.code && 'font-code')}>
            {item.value}
            {item.unit ? ` ${item.unit}` : ''}
          </dd>
        </div>
      ))}
    </dl>
  )
}
