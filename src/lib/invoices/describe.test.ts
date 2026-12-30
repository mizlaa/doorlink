import { describe, expect, it } from 'vitest'
import { DEFAULT_SPEC } from '@/lib/configurator/options'
import type { QuoteLine } from '@/lib/pricing/engine'
import { describeQuoteLine, describeWholeQuote, type QuotedOption, type QuotedWork } from './describe'

const work: QuotedWork = { product: 'GARAGE_DOOR', productStyle: 'sectional', widthMm: 4800, heightMm: 2100, spec: { ...DEFAULT_SPEC } }
const option: QuotedOption = { productBrand: 'Gliderol', motorIncluded: true, motorBrand: null, installation: 'INCLUDED' }
const line = (kind: QuoteLine['kind'], label = 'Product'): QuoteLine => ({ kind, label, amountCents: 100, gst: 'INCLUSIVE' })

describe('invoice descriptions', () => {
  it('says the type, size, colour, motor and whether it is installed', () => {
    const text = describeQuoteLine(line('base'), work, option, [line('base')])
    expect(text).toContain('4800 × 2100 mm, Charcoal, motor included, supplied and installed')
    expect(text).toMatch(/^Gliderol sectional.*garage door/)
    expect(text).not.toContain('Product')
  })
  it('doesn’t repeat parts that have a line of their own', () => {
    const lines = [line('base'), line('installation', 'Installation'), line('motor', 'Motor')]
    const separate = { ...option, installation: 'SEPARATE' as const }
    const [door, fitting, motor] = lines.map((l) => describeQuoteLine(l, work, separate, lines))
    expect(door).toMatch(/Charcoal, supplied$/)
    expect(fitting).toBe('Installation of the garage door')
    expect(motor).toBe('Motor for the garage door')
  })
  it('makes up nothing the quote didn’t record', () => {
    const text = describeQuoteLine(line('base'), { ...work, product: 'FENCE', productStyle: null, spec: null }, { ...option, productBrand: null, motorIncluded: false, installation: 'NOT_INCLUDED' }, [line('base')])
    expect(text).toBe('Fence, 4800 × 2100 mm, supply only')
  })
  it('puts an estimate confirmed at another price on one line', () => {
    const lines = [line('base'), line('installation'), line('accessory', 'Remote')]
    expect(describeWholeQuote(work, { ...option, installation: 'SEPARATE' }, lines)).toMatch(/motor included, supplied and installed, Remote$/)
  })
})
