import { describe, expect, it } from 'vitest'
import { actionRedirectTarget } from './action-redirect'

const here = 'https://doorlink.test/business/invoices/new?job=1'

describe('actionRedirectTarget', () => {
  it('reads where a saved form should go', () => {
    expect(actionRedirectTarget('/business/invoices/abc/edit;push', here)).toBe('/business/invoices/abc/edit')
    expect(actionRedirectTarget('/inspections/new?clientId=1&siteId=2;replace', here)).toBe('/inspections/new?clientId=1&siteId=2')
  })
  it('leaves everything else alone', () => {
    expect(actionRedirectTarget(null, here)).toBeNull()
    expect(actionRedirectTarget('https://checkout.example/pay;push', here)).toBeNull()
    expect(actionRedirectTarget('/business/invoices/new?job=1;push', here)).toBeNull()
  })
})
