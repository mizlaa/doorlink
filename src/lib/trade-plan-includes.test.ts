import { describe, expect, it } from 'vitest'
import { tradePlanIncludes } from './trade-plan-includes'

const INSPECTIONS = 'Inspections and equipment records, for company accounts'

describe('what a trade plan covers', () => {
  it('promises inspections only to an installer in a company', () => {
    expect(tradePlanIncludes('TECHNICIAN', false)).not.toContain(INSPECTIONS)
    expect(tradePlanIncludes('TECHNICIAN', true)).toContain(INSPECTIONS)
    expect(tradePlanIncludes('SUPPLIER', true)).not.toContain(INSPECTIONS)
  })

  it('never promises a supplier the job board or a manufacturer the business tools', () => {
    expect(tradePlanIncludes('SUPPLIER', false)).not.toContain('Quoting on the job board')
    expect(tradePlanIncludes('MANUFACTURER', false)).toEqual(['Selling on the marketplace', 'Keeping your catalogue up to date'])
  })
})
