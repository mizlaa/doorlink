import { describe, expect, it } from 'vitest'
import { startingLocation, stateMismatch } from './location'

describe('startingLocation', () => {
  it('prefers the area in the address over the saved one and the last quote', () => {
    const area = startingLocation({ postcode: '2150', suburb: 'parramatta' }, { postcode: '4064' }, { postcode: '3220', suburb: 'Geelong' })
    expect(area).toEqual({ postcode: '2150', suburb: 'Parramatta', state: 'NSW' })
  })

  it('skips sources with no real postcode', () => {
    expect(startingLocation({ postcode: undefined }, { postcode: 'abcd' }, { postcode: '3220', suburb: null })?.postcode).toBe('3220')
    expect(startingLocation({}, null, undefined)).toBeNull()
  })

  it('never puts one area’s suburb on another area’s postcode', () => {
    expect(startingLocation({ postcode: '2150' }, { postcode: '4064', suburb: 'Paddington' })?.suburb).toBeNull()
    expect(startingLocation({ postcode: '4064' }, { postcode: '4064', suburb: 'Paddington' })?.suburb).toBe('Paddington')
  })
})

describe('stateMismatch', () => {
  it('accepts the state a postcode is in, and the neighbour it crosses into', () => {
    for (const [state, postcode] of [['VIC', '3220'], ['NSW', '2150'], ['ACT', '2600'], ['WA', '6000'], ['NSW', '2620'], ['ACT', '2620'], ['VIC', '3644'], ['NSW', '3644'], ['NSW', '4383'], ['NT', '0872'], ['SA', '0872']])
      expect(stateMismatch(state, postcode), `${state} ${postcode}`).toBeNull()
  })

  it('refuses any other pair and says which is which', () => {
    expect(stateMismatch('NSW', '3220')).toBe('Postcode 3220 is in VIC, not NSW. Check the state and postcode.')
    expect(stateMismatch('WA', '2620')).toMatch(/not WA/)
    expect(stateMismatch('NSW', '0001')).toMatch(/isn’t in use/)
  })
})
