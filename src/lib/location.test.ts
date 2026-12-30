import { describe, expect, it } from 'vitest'
import { startingLocation } from './location'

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
