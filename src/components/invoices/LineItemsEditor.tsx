'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  formatQuantity,
  invoiceTotals,
  LINE_KINDS,
  parseDollars,
  parseQuantity,
  type LineInput,
} from '@/lib/invoices/money'
import { cn } from '@/lib/utils'

interface Row {
  key: number
  kind: string
  description: string
  quantity: string
  price: string
  gst: boolean
  stock: string
}

export interface StockOption {
  id: string
  name: string
  unit: string
  sellPriceCents: number | null
  onHand: string
}

const field =
  'rounded border border-edge/60 bg-rail text-base text-graphite sm:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-signal'

const dollars = (cents: number) => (cents / 100).toFixed(2)
const money = (cents: number) =>
  new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(cents / 100)

/**
 * The items on a quote or an invoice. The total shown here is a running
 * preview worked with the same function the server uses; what is saved is
 * always recalculated on the server from the lines themselves.
 */
export function LineItemsEditor({
  initial,
  gstRegistered,
  initialIncludesGst = true,
  stock = [],
  paidCents = 0,
  abnMissing = false,
  fullPricesOnly = false,
}: {
  initial: LineInput[]
  gstRegistered: boolean
  initialIncludesGst?: boolean
  stock?: StockOption[]
  /** Already paid on the job (a deposit), shown against the total. */
  paidCents?: number
  /** Registered for GST, but no ABN to charge it under. */
  abnMissing?: boolean
  /** Prices a customer is asked to accept are always the full amount, with any GST in them. */
  fullPricesOnly?: boolean
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    (initial.length
      ? initial
      : [
          {
            kind: 'DOOR',
            description: '',
            quantityX100: 100,
            unitPriceCents: 0,
            gstApplicable: true,
          } as LineInput,
        ]
    ).map((line, i) => ({
      key: i,
      kind: line.kind,
      description: line.description,
      quantity: formatQuantity(line.quantityX100),
      price: line.unitPriceCents ? dollars(line.unitPriceCents) : '',
      gst: line.gstApplicable,
      stock: line.stockItemId ?? '',
    }))
  )
  const [nextKey, setNextKey] = useState(initial.length + 1)
  const [includesGst, setIncludesGst] = useState(initialIncludesGst)

  const update = (key: number, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  const add = (kind: string) => {
    setRows((current) => [
      ...current,
      { key: nextKey, kind, description: '', quantity: '1', price: '', gst: true, stock: '' },
    ])
    setNextKey((k) => k + 1)
  }

  const totals = useMemo(
    () =>
      invoiceTotals(
        rows.map((row) => ({
          quantityX100: parseQuantity(row.quantity) ?? 0,
          unitPriceCents: parseDollars(row.price) ?? 0,
          gstApplicable: row.gst,
        })),
        { gstRegistered, pricesIncludeGst: includesGst }
      ),
    [rows, gstRegistered, includesGst]
  )

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name="pricesIncludeGst" value={includesGst ? '1' : '0'} />
      {gstRegistered && !fullPricesOnly && (
        <fieldset className="flex flex-wrap items-center gap-2 text-sm">
          <legend className="sr-only">Prices</legend>
          <span className="text-zinc-deep">The prices I type</span>
          {[
            { value: true, label: 'include GST' },
            { value: false, label: 'are before GST' },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={includesGst === option.value}
              onClick={() => setIncludesGst(option.value)}
              className={cn(
                'inline-flex h-11 items-center rounded-full border px-4 font-medium',
                includesGst === option.value
                  ? 'border-signal bg-signal text-paper'
                  : 'border-line bg-paper text-graphite hover:border-zinc'
              )}
            >
              {option.label}
            </button>
          ))}
        </fieldset>
      )}

      <ul className="flex flex-col gap-3">
        {rows.map((row, index) => {
          const amount = Math.round(((parseQuantity(row.quantity) ?? 0) * (parseDollars(row.price) ?? 0)) / 100)
          return (
            <li key={row.key} className="rounded-lg border border-line bg-paper p-3">
              <input type="hidden" name="line.gst" value={row.gst ? 'gst' : 'free'} />
              <input type="hidden" name="line.stock" value={row.stock} />
              {/* On a phone: what it is, then a full-width description, then the numbers. One row from sm up. */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_5rem_7rem_auto] sm:items-start">
                <label className="block sm:order-1">
                  <span className="sr-only">Type of item {index + 1}</span>
                  <select
                    name="line.kind"
                    value={row.kind}
                    onChange={(event) => update(row.key, { kind: event.target.value })}
                    className={cn(field, 'field-select h-11 w-full appearance-none pl-2.5 pr-8')}
                  >
                    {LINE_KINDS.map((kind) => (
                      <option key={kind.id} value={kind.id}>
                        {kind.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setRows((current) =>
                      current.length > 1 ? current.filter((r) => r.key !== row.key) : current
                    )
                  }
                  disabled={rows.length === 1}
                  aria-label={`Remove item ${index + 1}`}
                  className="flex h-11 items-center justify-center justify-self-end rounded px-3 text-sm text-graphite-soft hover:bg-paper hover:text-bad disabled:invisible sm:order-5 sm:w-11 sm:px-0"
                >
                  <span aria-hidden="true">✕</span>
                  <span className="ml-1.5 sm:sr-only">Remove</span>
                </button>
                <label className="col-span-2 block min-w-0 sm:order-2 sm:col-span-1">
                  <span className="sr-only">Description of item {index + 1}</span>
                  {/* Wraps so a long description can be read in full; an invoice line is one line, so Enter adds nothing. */}
                  <textarea
                    name="line.description"
                    value={row.description}
                    onChange={(event) =>
                      update(row.key, { description: event.target.value.replace(/\s*\n\s*/g, ' ') })
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') event.preventDefault()
                    }}
                    rows={2}
                    maxLength={200}
                    placeholder="Description"
                    className={cn(
                      field,
                      'block min-h-16 w-full resize-none px-3 py-2 [field-sizing:content] placeholder:text-zinc'
                    )}
                  />
                </label>
                <label className="block sm:order-3">
                  <span className="mb-0.5 block text-micro text-zinc-deep sm:sr-only">Quantity</span>
                  <input
                    name="line.quantity"
                    value={row.quantity}
                    onChange={(event) => update(row.key, { quantity: event.target.value })}
                    inputMode="decimal"
                    aria-label={`Quantity of item ${index + 1}`}
                    className={cn(field, 'h-11 w-full px-2.5 text-right tabular-nums')}
                  />
                </label>
                <label className="block sm:order-4">
                  <span className="mb-0.5 block text-micro text-zinc-deep sm:sr-only">Price each ($)</span>
                  <input
                    name="line.price"
                    value={row.price}
                    onChange={(event) => update(row.key, { price: event.target.value })}
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-label={`Price each of item ${index + 1}`}
                    className={cn(field, 'h-11 w-full px-2.5 text-right tabular-nums placeholder:text-zinc')}
                  />
                </label>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  {gstRegistered && (
                    <label className="flex min-h-11 items-center gap-2 text-graphite">
                      <input
                        type="checkbox"
                        checked={row.gst}
                        onChange={(event) => update(row.key, { gst: event.target.checked })}
                        className="h-5 w-5 accent-signal"
                      />
                      GST applies
                    </label>
                  )}
                  {stock.length > 0 && (row.kind === 'PART' || row.kind === 'MOTOR' || row.kind === 'DOOR') && (
                    <label className="flex items-center gap-1.5 text-zinc-deep">
                      <span>From stock</span>
                      <select
                        value={row.stock}
                        onChange={(event) => {
                          const item = stock.find((s) => s.id === event.target.value)
                          update(row.key, {
                            stock: event.target.value,
                            ...(item && !row.description ? { description: item.name } : {}),
                            ...(item?.sellPriceCents && !row.price
                              ? { price: dollars(item.sellPriceCents) }
                              : {}),
                          })
                        }}
                        className={cn(field, 'field-select h-11 max-w-[11rem] appearance-none pl-2 pr-8')}
                      >
                        <option value="">Not tracked</option>
                        {stock.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} ({item.onHand} {item.unit})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <span className="ml-auto font-semibold tabular-nums text-graphite">{money(amount)}</span>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="flex flex-wrap gap-2">
        <span className="self-center text-sm text-zinc-deep">Add</span>
        {LINE_KINDS.map((kind) => (
          <button
            key={kind.id}
            type="button"
            onClick={() => add(kind.id)}
            className="inline-flex h-11 items-center rounded-full border border-line bg-rail px-4 text-sm font-medium text-graphite hover:border-signal"
          >
            + {kind.label}
          </button>
        ))}
      </div>

      <dl className="ml-auto w-full max-w-xs text-sm" aria-live="polite">
        {gstRegistered && (
          <>
            <div className="flex justify-between py-0.5">
              <dt className="text-zinc-deep">Subtotal (before GST)</dt>
              <dd className="tabular-nums">{money(totals.subtotalExGstCents)}</dd>
            </div>
            <div className="flex justify-between py-0.5">
              <dt className="text-zinc-deep">GST (10%)</dt>
              <dd className="tabular-nums">{money(totals.gstCents)}</dd>
            </div>
          </>
        )}
        <div className="flex justify-between border-t border-line py-1.5 text-base font-semibold text-graphite">
          <dt>{gstRegistered ? 'Total including GST' : 'Total'}</dt>
          <dd className="tabular-nums">{money(totals.totalCents)}</dd>
        </div>
        {paidCents > 0 && (
          <>
            <div className="flex justify-between py-0.5 text-zinc-deep">
              <dt>Deposit already paid</dt>
              <dd className="tabular-nums">-{money(paidCents)}</dd>
            </div>
            <div className="flex justify-between py-0.5 font-semibold text-graphite">
              <dt>Remaining balance</dt>
              <dd className="tabular-nums">{money(Math.max(0, totals.totalCents - paidCents))}</dd>
            </div>
          </>
        )}
      </dl>
      {!gstRegistered && (
        <p className="text-sm text-graphite-soft sm:text-right">
          {abnMissing ? (
            <>
              No GST added: your ABN is missing.{' '}
              <Link href="/pricing/business" className="font-medium text-signal hover:text-signal-hover">
                Add your ABN
              </Link>
            </>
          ) : (
            'No GST added: you’re not registered for it.'
          )}
        </p>
      )}
    </div>
  )
}
