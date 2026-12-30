import type { InstallationTerms, PricedProduct } from '@prisma/client'
import { describeSpec, parseSpec } from '@/lib/configurator/options'
import type { QuoteLine } from '@/lib/pricing/engine'
import { motorLabel, productHasMotor, productLabel, styleLabel } from '@/lib/pricing/products'

/**
 * What an invoice line says about quoted work, from the quote itself:
 * "Gliderol sectional garage door, 4800 × 2100 mm, Charcoal, motor
 * included, supplied and installed". Only what the quote recorded.
 */

export interface QuotedWork {
  product: PricedProduct
  productStyle: string | null
  widthMm: number
  heightMm: number
  spec: unknown
}

export interface QuotedOption {
  productBrand: string | null
  motorIncluded: boolean
  motorBrand: string | null
  installation: InstallationTerms
}

/** An invoice line holds 200 characters. */
export const MAX_DESCRIPTION = 200

const fit = (text: string) => (text.length > MAX_DESCRIPTION ? `${text.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…` : text)
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function productName(work: QuotedWork, brand: string | null): string {
  const style = styleLabel(work.productStyle)
  return sentence([brand, brand ? style?.toLowerCase() : style, productLabel(work.product).toLowerCase()].filter(Boolean).join(' '))
}

function colourOf(spec: unknown): string | null {
  // parseSpec fills gaps with the designer's defaults, which nobody chose.
  if (!spec || typeof spec !== 'object' || !('colour' in spec)) return null
  return describeSpec(parseSpec(spec)).find((row) => row.label === 'Colour')?.value ?? null
}

function motorText(work: QuotedWork, option: QuotedOption): string | null {
  if (!productHasMotor(work.product)) return null
  if (!option.motorIncluded) return 'no motor'
  const brand = motorLabel(work.product, option.motorBrand)
  return brand ? `${brand} motor included` : 'motor included'
}

/** The product in one line. `separate` lists parts that have a line of their own. */
function describeWork(work: QuotedWork, option: QuotedOption, separate: Array<QuoteLine['kind']>): string {
  return fit(
    [
      productName(work, option.productBrand),
      `${work.widthMm} × ${work.heightMm} mm`,
      colourOf(work.spec),
      separate.includes('motor') ? null : motorText(work, option),
      option.installation === 'INCLUDED' ? 'supplied and installed' : separate.includes('installation') ? 'supplied' : 'supply only',
    ]
      .filter(Boolean)
      .join(', ')
  )
}

/**
 * Everything quoted, as one line at one price. Used when the business
 * confirmed a final price that differs from the quoted parts, so the
 * parts no longer add up to what the customer accepted.
 */
export function describeWholeQuote(work: QuotedWork, option: QuotedOption, lines: QuoteLine[]): string {
  const installed = option.installation === 'INCLUDED' || lines.some((l) => l.kind === 'installation')
  const extras = lines.filter((l) => l.kind === 'accessory').map((l) => l.label)
  const text = describeWork(work, { ...option, installation: installed ? 'INCLUDED' : 'NOT_INCLUDED' }, [])
  return fit([text, ...extras].join(', '))
}

/** One line of a quote, as the customer should read it on the invoice. */
export function describeQuoteLine(line: QuoteLine, work: QuotedWork, option: QuotedOption, all: QuoteLine[]): string {
  const name = productLabel(work.product).toLowerCase()
  if (line.kind === 'base') return describeWork(work, option, all.map((l) => l.kind))
  if (line.kind === 'installation') return `Installation of the ${name}`
  if (line.kind === 'motor') {
    const brand = motorLabel(work.product, option.motorBrand)
    return fit(brand ? `${brand} motor for the ${name}` : `Motor for the ${name}`)
  }
  return fit(line.label)
}
