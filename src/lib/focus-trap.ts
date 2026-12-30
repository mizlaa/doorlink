/** Which control Tab should land on when it would leave the box, or null to let the browser move as usual. */
export function wrapFocus(count: number, current: number, backwards: boolean): number | null {
  if (count === 0) return null
  // -1: focus is on the box itself, or has already escaped it.
  if (current < 0) return backwards ? count - 1 : 0
  if (backwards) return current === 0 ? count - 1 : null
  return current === count - 1 ? 0 : null
}

const CAN_FOCUS = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex^="-"])'

/** Keeps Tab and Shift+Tab inside a box that covers the page. Call it from a keydown listener. */
export function trapTab(event: KeyboardEvent, box: HTMLElement | null) {
  if (event.key !== 'Tab' || !box) return
  const controls = [...box.querySelectorAll<HTMLElement>(CAN_FOCUS)].filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0)
  const next = wrapFocus(controls.length, controls.indexOf(document.activeElement as HTMLElement), event.shiftKey)
  if (next === null) {
    if (controls.length === 0) event.preventDefault()
    return
  }
  event.preventDefault()
  controls[next].focus()
}
