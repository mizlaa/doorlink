import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface RecordRow {
  key: string
  /** What the row is, first and in bold. */
  title: ReactNode
  /** One entry for each of `columns`. */
  cells: ReactNode[]
  actions?: ReactNode
}

/**
 * A table on a desktop, a list of cards on a phone.
 *
 * The same markup does both: under the md breakpoint the rows stack, each
 * value sits beside its column's name, and Edit and Delete are at the
 * bottom of the card rather than off the side of the screen. The roles are
 * spelled out because browsers drop them once a table is laid out as blocks.
 */
export function RecordTable({
  titleColumn,
  columns,
  rows,
  label,
}: {
  titleColumn: string
  columns: string[]
  rows: RecordRow[]
  label: string
}) {
  const hasActions = rows.some((row) => row.actions)
  const th = 'border-b border-line bg-paper px-4 py-2.5 text-left text-micro font-semibold text-zinc-deep'
  return (
    <div className="md:overflow-x-auto md:rounded-lg md:border md:border-line md:bg-rail md:shadow-panel">
      <table role="table" aria-label={label} className="block w-full border-collapse text-sm md:table">
        <thead role="rowgroup" className="sr-only md:not-sr-only md:table-header-group">
          <tr role="row" className="md:table-row">
            {[titleColumn, ...columns].map((column) => (
              <th key={column} role="columnheader" scope="col" className={th}>
                {column}
              </th>
            ))}
            {hasActions && (
              <th role="columnheader" scope="col" className={th}>
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody role="rowgroup" className="flex flex-col gap-3 md:table-row-group">
          {rows.map((row) => (
            <tr
              key={row.key}
              role="row"
              className="block rounded-lg border border-line bg-rail p-4 shadow-panel md:table-row md:rounded-none md:border-0 md:p-0 md:shadow-none"
            >
              <th
                role="rowheader"
                scope="row"
                className="block pb-2 text-left text-base font-semibold text-graphite md:table-cell md:border-b md:border-line md:px-4 md:py-2.5 md:text-sm md:font-medium"
              >
                {row.title}
              </th>
              {row.cells.map((cell, index) => (
                <td
                  key={columns[index]}
                  role="cell"
                  className="flex items-baseline justify-between gap-4 py-1 text-right text-graphite max-md:[overflow-wrap:anywhere] md:table-cell md:border-b md:border-line md:px-4 md:py-2.5 md:text-left"
                >
                  <span aria-hidden="true" className="shrink-0 text-zinc-deep md:hidden">
                    {columns[index]}
                  </span>
                  {/* One box, so a value made of several pieces stays together beside its name. */}
                  <span className="min-w-0">{cell}</span>
                </td>
              ))}
              {hasActions && (
                <td
                  role="cell"
                  className={cn(
                    'mt-2 flex flex-wrap items-center gap-x-2 border-t border-line pt-2',
                    'md:mt-0 md:table-cell md:border-b md:border-t-0 md:px-4 md:py-1'
                  )}
                >
                  <div className="-ml-3 flex flex-wrap items-center gap-x-1 md:ml-0 md:justify-end">
                    {row.actions}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The class for a text link in a row's actions: a full-size target that still looks like a link. */
export const ROW_ACTION =
  'inline-flex min-h-11 items-center rounded px-3 text-sm font-medium text-signal hover:bg-signal-tint focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal'
