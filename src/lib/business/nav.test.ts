import { describe, expect, it } from 'vitest'
import { activeItem, businessNavItems, type BusinessNavAccess } from './nav'

const owner: BusinessNavAccess = {
  isOwner: true,
  isOwnBusiness: true,
  canPrice: true,
  canQuote: true,
  hasInspections: false,
  pendingRequests: 2,
  overdueInvoices: 0,
}
const labelAt = (path: string, access = owner) => activeItem(path, businessNavItems(access))?.label

describe('business navigation', () => {
  it('marks one entry on every screen it wraps', () => {
    expect(labelAt('/business')).toBe('Overview')
    expect(labelAt('/business/invoices/abc/edit')).toBe('Invoices')
    expect(labelAt('/jobs/abc')).toBe('Jobs')
    expect(labelAt('/pricing')).toBe('Prices')
    expect(labelAt('/pricing/abc')).toBe('Prices')
    expect(labelAt('/pricing/quotes')).toBe('Prices')
    expect(labelAt('/leads')).toBe('Job board')
    expect(labelAt('/earnings')).toBe('Earnings')
  })

  it('puts every settings screen under Settings, and marks the right one', () => {
    for (const path of [
      '/business/settings',
      '/business/settings/logo',
      '/pricing/business',
      '/pricing/profile',
      '/pricing/payments',
      '/my-profile',
      '/account/subscription',
    ])
      expect(labelAt(path)).toBe('Settings')
    const settings = businessNavItems(owner).find((i) => i.label === 'Settings')!
    expect(activeItem('/pricing/profile', settings.children!)?.label).toBe('Profile and postcodes')
  })

  it('does not match an address that only starts the same way', () => {
    expect(labelAt('/business-news')).toBeUndefined()
    expect(labelAt('/jobsearch')).toBeUndefined()
  })

  it('never offers your own prices while you are working in someone else’s business', () => {
    const joined = businessNavItems({ ...owner, isOwner: false, isOwnBusiness: false }).map((i) => i.href)
    for (const href of [
      '/pricing',
      '/leads',
      '/earnings',
      '/my-profile',
      '/business/team',
      '/business/settings',
    ])
      expect(joined).not.toContain(href)
    expect(joined).toContain('/business/invoices')
  })

  it('shows a supplier no job board', () => {
    const supplier = businessNavItems({ ...owner, canQuote: false }).map((i) => i.href)
    expect(supplier).toContain('/pricing')
    expect(supplier).not.toContain('/leads')
  })
})
