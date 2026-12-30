import { describe, expect, it } from 'vitest'
import { clearSpaceRow, describeDesign, designAsBrief, parseDesign } from './design'
import { DESIGNER_START_SPEC, specForType } from './options'

const gate = { ...specForType(DESIGNER_START_SPEC, 'sliding-gate'), slideDirection: 'left', widthMm: 4000 }

describe('a design that carries the clear space', () => {
  it('keeps the space through a save or a link and tells the installer', () => {
    const design = parseDesign(JSON.parse(JSON.stringify({ ...gate, room: { 'slide-left': 4200 } })))
    expect(design.room).toEqual({ 'slide-left': 4200 })
    expect(clearSpaceRow(design)).toEqual({ label: 'Clear space on the left', value: '4200 mm measured, 4000 mm needed' })
    expect(describeDesign(design).at(-1)).toEqual(clearSpaceRow(design))
    expect(designAsBrief(design)).toContain('Clear space on the left: 4200 mm measured')
  })

  it('drops a space that is for another way of opening, isn’t a number, or doesn’t apply', () => {
    for (const room of [{ 'slide-right': 4200 }, { 'slide-left': '<b>' }, { 'slide-left': -1 }, { 'slide-left': 1e9 }, 'x', null])
      expect(parseDesign({ ...gate, room }).room).toBeUndefined()
    expect(parseDesign({ ...DESIGNER_START_SPEC, room: { 'slide-left': 4200 } }).room).toBeUndefined()
    expect(parseDesign(null).room).toBeUndefined()
  })
})
