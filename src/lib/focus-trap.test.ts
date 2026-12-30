import { expect, it } from 'vitest'
import { wrapFocus } from './focus-trap'

it('goes round from the last control to the first, and back again', () => {
  expect(wrapFocus(3, 2, false)).toBe(0)
  expect(wrapFocus(3, 0, true)).toBe(2)
})
it('leaves moves inside the box to the browser', () => {
  expect(wrapFocus(3, 0, false)).toBeNull()
  expect(wrapFocus(3, 2, true)).toBeNull()
})
it('brings focus back from the box itself or from behind it', () => {
  expect(wrapFocus(3, -1, false)).toBe(0)
  expect(wrapFocus(3, -1, true)).toBe(2)
  expect(wrapFocus(0, -1, false)).toBeNull()
})
