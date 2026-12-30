'use client'

import { useActionState, useState } from 'react'
import { keepValuesOnSubmit } from '@/lib/keep-form-values'
import Link from 'next/link'
import { saveRuleAction, type RuleFormState } from './actions'
import {
  gstBreakdown,
  type GstTreatmentId,
  type InstallationTermsId,
  type PricedProductId,
} from '@/lib/pricing/engine'
import {
  GARAGE_STYLES,
  motorBrandIsListed,
  motorBrandsFor,
  PRICED_PRODUCTS,
  productHasMotor,
} from '@/lib/pricing/products'
import { parseMoney, RULE_MATERIALS } from '@/lib/pricing/validation'
import { formatMoney } from '@/lib/money'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Field'
import { cn } from '@/lib/utils'

export interface RuleFormValues {
  id?: string
  product: PricedProductId
  productStyle: string
  productBrand: string
  productModel: string
  material: string
  priceType: 'FIXED' | 'ESTIMATE'
  motorIncluded: boolean
  motorBrand: string
  motorAddOn: string
  installation: InstallationTermsId
  installPrice: string
  minWidthMm: string
  maxWidthMm: string
  minHeightMm: string
  maxHeightMm: string
  price: string
  gst: GstTreatmentId
  note: string
  active: boolean
}

export const EMPTY_RULE: RuleFormValues = {
  product: 'GARAGE_DOOR',
  productStyle: '',
  productBrand: '',
  productModel: '',
  material: '',
  priceType: 'FIXED',
  motorIncluded: true,
  motorBrand: '',
  motorAddOn: '',
  installation: 'INCLUDED',
  installPrice: '',
  minWidthMm: '',
  maxWidthMm: '',
  minHeightMm: '',
  maxHeightMm: '',
  price: '',
  gst: 'EXCLUSIVE',
  note: '',
  active: true,
}

const initialState: RuleFormState = {}

function Segmented<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string
  value: T
  options: Array<{ id: T; label: string }>
  onChange: (value: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <label
          key={option.id}
          className={cn(
            'inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-signal',
            value === option.id
              ? 'border-signal bg-signal text-paper'
              : 'border-edge/60 bg-rail text-graphite hover:border-edge'
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.id}
            checked={value === option.id}
            onChange={() => onChange(option.id)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

/** What the customer will be shown for this price, worked out as the business types. */
function PricePreview({ values, gstRegistered }: { values: RuleFormValues; gstRegistered: boolean }) {
  const price = parseMoney(values.price)
  const install = values.installation === 'SEPARATE' ? parseMoney(values.installPrice) : 0
  if (price === null || install === null) return null
  if (!gstRegistered)
    return (
      <p className="rounded border border-line bg-paper px-3 py-2 text-sm text-graphite">
        Customer pays <span className="font-semibold">{formatMoney(price + install)}</span>
        {values.installation === 'SEPARATE' && ' (with installation)'}
      </p>
    )
  const breakdown = gstBreakdown(price + install, values.gst)
  return (
    <p className="rounded border border-line bg-paper px-3 py-2 text-sm text-graphite">
      Customer sees {formatMoney(breakdown.subtotalExGstCents)} + GST {formatMoney(breakdown.gstCents)} ={' '}
      <span className="font-semibold">{formatMoney(breakdown.totalIncGstCents)} inc GST</span>
      {values.installation === 'SEPARATE' && ' (with installation)'}
    </p>
  )
}

export function PricingRuleForm({ initial = EMPTY_RULE, gstRegistered }: { initial?: RuleFormValues; gstRegistered: boolean }) {
  const [state, formAction, isPending] = useActionState(saveRuleAction, initialState)
  const [values, setValues] = useState<RuleFormValues>(initial)
  const set = <K extends keyof RuleFormValues>(key: K, value: RuleFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const listedMotors = motorBrandsFor(values.product)
  const hasMotor = productHasMotor(values.product)
  const hasMaterial = ['SLIDING_GATE', 'SWING_GATE', 'PEDESTRIAN_GATE', 'FENCE'].includes(values.product)
  // Decided once: an edit with details already filled in opens showing them.
  const [hasExtras] = useState(
    () =>
      !!(
        initial.productBrand ||
        initial.productModel ||
        initial.material ||
        initial.motorAddOn ||
        initial.motorBrand ||
        initial.note
      )
  )
  const showMotorBrand = values.motorIncluded || values.motorAddOn.trim() !== ''

  function changeProduct(product: PricedProductId) {
    setValues((current) => ({
      ...current,
      product,
      productStyle: product === 'GARAGE_DOOR' ? current.productStyle : '',
      material: ['SLIDING_GATE', 'SWING_GATE', 'PEDESTRIAN_GATE', 'FENCE'].includes(product)
        ? current.material
        : '',
      motorIncluded: productHasMotor(product) ? current.motorIncluded : false,
      // A listed brand from another product would not be valid here.
      motorBrand:
        motorBrandIsListed(product) && !motorBrandsFor(product).some((b) => b.id === current.motorBrand)
          ? ''
          : current.motorBrand,
    }))
  }

  return (
    <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="flex flex-col gap-5">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product" htmlFor="product">
          <Select
            id="product"
            name="product"
            value={values.product}
            onChange={(e) => changeProduct(e.target.value as PricedProductId)}
          >
            {PRICED_PRODUCTS.map((product) => (
              <option key={product.id} value={product.id}>
                {product.label}
              </option>
            ))}
          </Select>
        </Field>
        {values.product === 'GARAGE_DOOR' ? (
          <Field label="Door style" htmlFor="productStyle">
            <Select
              id="productStyle"
              name="productStyle"
              value={values.productStyle}
              onChange={(e) => set('productStyle', e.target.value)}
            >
              <option value="">All styles</option>
              {GARAGE_STYLES.map((style) => (
                <option key={style.id} value={style.id}>
                  {style.label}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <input type="hidden" name="productStyle" value="" />
        )}
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-graphite">
          Sizes this price covers (mm, both ends included)
        </legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ['minWidthMm', 'Width from'],
              ['maxWidthMm', 'Width to'],
              ['minHeightMm', 'Height from'],
              ['maxHeightMm', 'Height to'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex flex-col gap-1">
              <span className="text-micro text-zinc-deep">{label}</span>
              <Input
                name={key}
                type="number"
                inputMode="numeric"
                min={100}
                max={20000}
                step={1}
                required
                value={values[key]}
                onChange={(e) => set(key, e.target.value)}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={gstRegistered ? 'Price ($)' : 'Full price ($)'}
          htmlFor="price"
          hint={gstRegistered ? undefined : 'What the customer pays. You’re not registered for GST, so none is added.'}
        >
          <Input
            id="price"
            name="price"
            inputMode="decimal"
            required
            placeholder="3000"
            value={values.price}
            onChange={(e) => set('price', e.target.value)}
          />
        </Field>
        {gstRegistered ? (
          <Field label="GST" htmlFor="gst">
            <Select
              id="gst"
              name="gst"
              value={values.gst}
              onChange={(e) => set('gst', e.target.value as GstTreatmentId)}
            >
              <option value="EXCLUSIVE">Price plus GST</option>
              <option value="INCLUSIVE">Price includes GST</option>
            </Select>
          </Field>
        ) : (
          <input type="hidden" name="gst" value="INCLUSIVE" />
        )}
      </div>

      <PricePreview values={values} gstRegistered={gstRegistered} />

      {hasMotor ? (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-graphite">Motor</legend>
          <Segmented
            name="motorIncluded"
            value={values.motorIncluded ? 'yes' : 'no'}
            options={[
              { id: 'yes', label: 'Motor included' },
              { id: 'no', label: 'No motor' },
            ]}
            onChange={(v) => set('motorIncluded', v === 'yes')}
          />
        </fieldset>
      ) : (
        <input type="hidden" name="motorIncluded" value="no" />
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-graphite">Installation</legend>
        <Segmented
          name="installation"
          value={values.installation}
          options={[
            { id: 'INCLUDED', label: 'Included in price' },
            { id: 'SEPARATE', label: 'Priced separately' },
            { id: 'NOT_INCLUDED', label: 'Supply only' },
          ]}
          onChange={(v) => set('installation', v)}
        />
        {values.installation === 'SEPARATE' && (
          <div className="mt-3 max-w-xs">
            <Field
              label="Installation price ($)"
              htmlFor="installPrice"
              hint={gstRegistered ? 'Same GST treatment as the main price.' : undefined}
            >
              <Input
                id="installPrice"
                name="installPrice"
                inputMode="decimal"
                required
                value={values.installPrice}
                onChange={(e) => set('installPrice', e.target.value)}
              />
            </Field>
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-graphite">Price type</legend>
        <Segmented
          name="priceType"
          value={values.priceType}
          options={[
            { id: 'FIXED', label: 'Fixed price' },
            { id: 'ESTIMATE', label: 'Estimate, confirmed on inspection' },
          ]}
          onChange={(v) => set('priceType', v)}
        />
        <p className="mt-2 text-micro text-zinc-deep">
          With an estimate, you confirm the final price before the customer pays.
        </p>
      </fieldset>

      {/* Everything a price can do without. Hidden, not removed, so what was typed is still saved. */}
      <details className="group rounded-lg border border-line bg-paper" open={hasExtras}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 text-sm font-medium text-graphite focus-visible:outline focus-visible:outline-2 focus-visible:outline-signal [&::-webkit-details-marker]:hidden">
          More options
          <svg
            width="12"
            height="12"
            viewBox="0 0 10 10"
            fill="none"
            aria-hidden="true"
            className="group-open:rotate-180"
          >
            <path
              d="M2 3.5 5 6.5 8 3.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </summary>
        <div className="flex flex-col gap-5 border-t border-line p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Brand (optional)"
              htmlFor="productBrand"
              hint="The brand you supply, e.g. Gliderol. Leave blank if you don’t name one."
            >
              <Input
                id="productBrand"
                name="productBrand"
                maxLength={60}
                value={values.productBrand}
                onChange={(e) => set('productBrand', e.target.value)}
              />
            </Field>
            <Field label="Model or range (optional)" htmlFor="productModel">
              <Input
                id="productModel"
                name="productModel"
                maxLength={80}
                value={values.productModel}
                onChange={(e) => set('productModel', e.target.value)}
              />
            </Field>
          </div>

          {hasMaterial ? (
            <Field
              label="Material"
              htmlFor="material"
              hint="Customers who choose another material don’t match this price."
            >
              <Select
                id="material"
                name="material"
                value={values.material}
                onChange={(e) => set('material', e.target.value)}
              >
                <option value="">Any material</option>
                {RULE_MATERIALS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <input type="hidden" name="material" value="" />
          )}

          {hasMotor && (
            <div className="flex flex-col gap-1">
              {!values.motorIncluded && (
                <div className="max-w-xs">
                  <Field
                    label="Motor add-on price ($, optional)"
                    htmlFor="motorAddOn"
                    hint="Lets customers who want a motor get this price plus the motor."
                  >
                    <Input
                      id="motorAddOn"
                      name="motorAddOn"
                      inputMode="decimal"
                      value={values.motorAddOn}
                      onChange={(e) => set('motorAddOn', e.target.value)}
                    />
                  </Field>
                </div>
              )}
              {showMotorBrand && (
                <div className="mt-3 max-w-sm">
                  {listedMotors.length > 0 ? (
                    <Field
                      label="Motor brand"
                      htmlFor="motorBrand"
                      hint="Customers asking for a brand only match prices that name it."
                    >
                      <Select
                        id="motorBrand"
                        name="motorBrand"
                        value={values.motorBrand}
                        onChange={(e) => set('motorBrand', e.target.value)}
                      >
                        <option value="">Not specified</option>
                        {listedMotors.map((brand) => (
                          <option key={brand.id} value={brand.id}>
                            {brand.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  ) : (
                    <Field
                      label="Motor (optional)"
                      htmlFor="motorBrand"
                      hint="Shown on the quote, e.g. the opener model you fit."
                    >
                      <Input
                        id="motorBrand"
                        name="motorBrand"
                        maxLength={60}
                        value={values.motorBrand}
                        onChange={(e) => set('motorBrand', e.target.value)}
                      />
                    </Field>
                  )}
                </div>
              )}
            </div>
          )}

          <Field label="Note on the quote (optional)" htmlFor="note" hint="e.g. what’s included, lead time.">
            <Textarea
              id="note"
              name="note"
              maxLength={300}
              className="min-h-20"
              value={values.note}
              onChange={(e) => set('note', e.target.value)}
            />
          </Field>
        </div>
      </details>

      <label className="flex min-h-11 items-center gap-3 text-sm text-graphite">
        <input
          type="checkbox"
          name="active"
          checked={values.active}
          onChange={(e) => set('active', e.target.checked)}
          className="h-5 w-5 accent-signal"
        />
        Quote customers this price
      </label>

      {state.error && (
        <p role="alert" className="rounded-md border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Saving…' : values.id ? 'Save changes' : 'Add price'}
        </Button>
        {values.id && (
          <Link href="/pricing" className="text-sm font-medium text-signal hover:text-signal-hover">
            Cancel
          </Link>
        )}
      </div>
    </form>
  )
}
