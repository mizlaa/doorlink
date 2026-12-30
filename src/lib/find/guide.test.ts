import { describe, expect, it } from 'vitest'
import { PRODUCT_TYPES } from '@/lib/configurator/options'
import { GUIDE_NEEDS, GUIDE_PRODUCTS, guideFor, jobTitleFor, type GuideNeed, type GuideProduct } from './guide'

const products = Object.keys(GUIDE_PRODUCTS) as GuideProduct[]
const needs = Object.keys(GUIDE_NEEDS) as GuideNeed[]

describe('the "Not sure?" guide', () => {
  it('always gives somewhere to look and a way to ask a person', () => {
    for (const product of products)
      for (const need of needs) {
        const answer = guideFor(product, need)
        expect(answer.look.length).toBeGreaterThan(0)
        expect(answer.steps.some((step) => step.href.startsWith('/request-technician'))).toBe(true)
        expect(new Set(answer.steps.map((step) => step.href)).size).toBe(answer.steps.length)
      }
  })

  it('only opens the designer on products the designer has', () => {
    const known = new Set<string>(PRODUCT_TYPES.map((type) => type.id))
    for (const product of products)
      for (const step of guideFor(product, 'new').steps) {
        const id = new URL(step.href, 'http://x').searchParams.get('product')
        if (id) expect(known.has(id)).toBe(true)
      }
  })

  it('turns its own ids into a job title and ignores anything else', () => {
    expect(jobTitleFor('gate-fix')).toBe('Gate or gate motor needs fixing')
    expect(jobTitleFor('other-new')).toBeNull()
    expect(jobTitleFor('<script>-fix')).toBeNull()
    expect(jobTitleFor('constructor-fix')).toBeNull()
    expect(jobTitleFor(undefined)).toBeNull()
  })
})
