import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { actionRedirectTarget, createRedirectWatch, REDIRECT_WAIT_MS } from './action-redirect'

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

describe('createRedirectWatch', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('opens the page when the browser never moved', () => {
    const go = vi.fn()
    createRedirectWatch(go).expect('/compare')
    vi.advanceTimersByTime(REDIRECT_WAIT_MS - 1)
    expect(go).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(go).toHaveBeenCalledExactlyOnceWith('/compare')
  })

  it('leaves someone alone who arrived and then pressed Back', () => {
    const go = vi.fn()
    const watch = createRedirectWatch(go)
    watch.expect('/compare')
    vi.advanceTimersByTime(500)
    watch.moved() // reached /compare
    vi.advanceTimersByTime(1500)
    watch.moved() // back on /quote, the address it started from
    vi.advanceTimersByTime(REDIRECT_WAIT_MS * 2)
    expect(go).not.toHaveBeenCalled()
  })

  it('still watches the next save, and only the newest one', () => {
    const go = vi.fn()
    const watch = createRedirectWatch(go)
    watch.expect('/one')
    watch.moved()
    watch.expect('/two')
    watch.expect('/three')
    vi.advanceTimersByTime(REDIRECT_WAIT_MS * 2)
    expect(go).toHaveBeenCalledExactlyOnceWith('/three')
  })
})
