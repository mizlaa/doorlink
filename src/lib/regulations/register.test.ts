import { describe, expect, it } from 'vitest'
import { AU_STATES } from '../australia'
import { daysToReview, findRules, REGISTER, registerProblems, type Rule, DEPOSIT_RULE_IDS, depositRule } from './register'

describe('the rules register', () => {
  it('is complete enough to publish', () => {
    expect(registerProblems(REGISTER)).toEqual([])
  })

  it('covers the country and every state and territory', () => {
    const covered = new Set(REGISTER.records.map((rule) => rule.jurisdiction))
    for (const place of ['National', ...AU_STATES]) expect(covered).toContain(place)
  })

  it('never promises compliance', () => {
    for (const rule of REGISTER.records) expect(rule.requirement).not.toMatch(/guarantees? (that )?(your|the) (job|work|installation)/i)
  })

  it('shows a state its own rules and the national ones, and nobody else’s', () => {
    const places = new Set(findRules({ state: 'QLD' }).map((rule) => rule.jurisdiction))
    expect(places).toEqual(new Set(['QLD', 'National']))
  })

  it('keeps rules for every product when one product is chosen', () => {
    const rules = findRules({ product: 'fence' })
    expect(rules.length).toBeGreaterThan(0)
    expect(rules.every((rule) => rule.products.includes('all') || rule.products.includes('fence'))).toBe(true)
  })

  it('leaves business-only rules out for a home, and hides nothing from a business', () => {
    const everything = findRules({ state: 'NSW', product: 'garage-door' })
    const home = findRules({ state: 'NSW', product: 'garage-door', audience: 'home' })
    expect(home.length).toBeGreaterThan(5)
    expect(home.length).toBeLessThan(everything.length / 2)
    expect(home.every((rule) => rule.audience === 'home' && rule.topic !== 'whs')).toBe(true)
    expect(findRules({ state: 'NSW', product: 'garage-door', audience: 'business' })).toEqual(everything)
  })

  it('gives one answer on where the 2022 code asks for wind-rated garage doors', () => {
    const about2022 = REGISTER.records.filter((rule) => rule.jurisdiction === 'National' && rule.topic === 'wind-structural' && /NCC 2022/.test(rule.requirement))
    expect(about2022.map((rule) => rule.id)).toEqual(['national-garage-door-wind-ncc-2022'])
    expect(about2022[0].requirement).toContain('wind regions C and D only')
  })

  it('refuses a summary full of codes', () => {
    const bad = { ...REGISTER.records[0], summary: 'See AS/NZS 4505 and H7D4.' }
    expect(registerProblems({ ...REGISTER, records: [bad] })).toEqual([`${bad.id}: summary uses a code or technical word`])
  })

  it('counts down to the next check', () => {
    const rule = { checkedOn: '2026-01-01' } as Rule
    expect(daysToReview(rule, new Date('2026-01-11T00:00:00Z'), 30)).toBe(20)
    expect(daysToReview(rule, new Date('2026-02-10T00:00:00Z'), 30)).toBe(-10)
  })

  it('reports what is wrong with a bad record', () => {
    const bad = { ...REGISTER.records[0], source: { name: '', url: '' }, checkedOn: 'soon' }
    expect(registerProblems({ ...REGISTER, records: [bad, bad] }).length).toBeGreaterThanOrEqual(4)
  })
})

describe('deposit rules', () => {
  it('points every state at its own record about deposits', () => {
    for (const [state, id] of Object.entries(DEPOSIT_RULE_IDS)) {
      const rule = depositRule(state)
      expect(rule?.id).toBe(id)
      expect(rule?.jurisdiction).toBe(state)
      expect(rule?.topic).toBe('consumer')
      expect(rule?.requirement.toLowerCase()).toContain('deposit')
    }
  })
  it('says nothing when the state isn’t known', () => {
    expect(depositRule(null)).toBeNull()
    expect(depositRule('XYZ')).toBeNull()
  })
})
