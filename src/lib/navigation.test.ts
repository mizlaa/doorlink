import { describe, expect, it } from 'vitest'
import { currentHref } from './nav-current'
import { navigationFor, type Navigation } from './navigation'

const everything = (nav: Navigation) => nav.groups.flatMap((g) => g.items)
const labels = (items: Array<{ label: string }>) => items.map((i) => i.label)

const people = {
  visitor: navigationFor({ role: null, work: null }),
  customer: navigationFor({ role: 'CUSTOMER', work: { href: '/portal', label: 'My home' } }),
  teamMember: navigationFor({ role: 'CUSTOMER', work: { href: '/today', label: 'Today' } }),
  technician: navigationFor({ role: 'TECHNICIAN', work: { href: '/business', label: 'Business' } }),
  supplier: navigationFor({ role: 'SUPPLIER', work: { href: '/business', label: 'Business' } }),
  manufacturer: navigationFor({ role: 'MANUFACTURER', work: { href: '/admin', label: 'Catalogue' } }),
  admin: navigationFor({ role: 'ADMIN', work: { href: '/admin', label: 'Admin' } }),
}

describe('navigationFor', () => {
  it.each(Object.entries(people))(
    'gives a %s one name per place, Design included, and five tabs',
    (_who, nav) => {
      const all = everything(nav)
      expect(new Set(all.map((i) => i.href)).size).toBe(all.length)
      expect(new Set(labels(all)).size).toBe(all.length)
      expect(labels(nav.primary)).toContain('Design')
      expect(labels(nav.tabs)).toContain('Design')
      expect(nav.tabs).toHaveLength(5)
      // Nothing in the top row or the bottom bar goes missing from the menu, bar the front page and sign-in.
      const inMenu = new Set(all.map((i) => i.href))
      for (const item of [...nav.primary, ...nav.tabs]) {
        if (item.href !== '/' && item.href !== '/sign-in') expect(inMenu).toContain(item.href)
      }
    }
  )

  it('keeps trade screens away from accounts that cannot open them', () => {
    for (const nav of [people.customer, people.supplier, people.manufacturer]) {
      expect(everything(nav).map((i) => i.href)).not.toContain('/leads')
    }
    expect(everything(people.customer).map((i) => i.href)).not.toContain('/pricing')
    expect(everything(people.customer).map((i) => i.href)).not.toContain('/account/subscription')
  })

  it('keeps a team member’s own projects alongside their work', () => {
    expect(people.teamMember.groups.map((g) => g.label)).toEqual(['Work', 'My projects', 'Shop', 'Account'])
    expect(everything(people.teamMember).map((i) => i.href)).toEqual(
      expect.arrayContaining(['/today', '/portal'])
    )
  })
})

describe('currentHref', () => {
  it('picks the closest match only', () => {
    const account = people.technician.groups.find((g) => g.label === 'Account')!.items
    expect(currentHref('/account/subscription', account)).toBe('/account/subscription')
    expect(currentHref('/account/security', account)).toBe('/account')
  })

  it('does not treat a shared prefix as the same place', () => {
    expect(currentHref('/manuals-old', people.visitor.primary)).toBeNull()
    expect(currentHref('/', people.customer.tabs)).toBeNull()
    expect(currentHref('/', people.visitor.tabs)).toBe('/')
  })

  it('keeps a place lit on the pages that belong to it', () => {
    expect(currentHref('/quotes/DL-1', people.customer.tabs)).toBe('/portal')
    expect(currentHref('/business/invoices', people.technician.tabs)).toBe('/business')
    expect(currentHref('/measure', people.visitor.primary)).toBe('/configure')
  })
})
