import { describe, expect, it } from 'vitest'
import { tradePlanIncludes } from './trade-plan-includes'

const INSPECTIONS = 'Inspections and equipment records'

describe('what a trade plan covers', () => {
  it('promises inspections to every business, and not to a manufacturer', () => {
    expect(tradePlanIncludes('TECHNICIAN')).toContain(INSPECTIONS)
    expect(tradePlanIncludes('SUPPLIER')).toContain(INSPECTIONS)
    expect(tradePlanIncludes('MANUFACTURER')).not.toContain(INSPECTIONS)
  })

  it('never promises a supplier the job board or a manufacturer the business tools', () => {
    expect(tradePlanIncludes('SUPPLIER')).not.toContain('Quoting on the job board')
    expect(tradePlanIncludes('MANUFACTURER')).toEqual(['Selling on the marketplace', 'Keeping your catalogue up to date'])
  })
})
