'use client'

import { useEffect } from 'react'
import { actionRedirectTarget } from '@/lib/action-redirect'

/** Long enough for a slow page to arrive the normal way. */
const WAIT_MS = 6000

/**
 * A safety net for forms that save and then move to another page.
 *
 * Now and then the save worked but the browser stayed on the form, so
 * people pressed the button again. When a saved form says where to go and
 * the page still hasn't moved a few seconds later, this opens that page
 * the ordinary way. If the page moved, or the person went somewhere else
 * themselves, it does nothing.
 */
export function ActionRedirectGuard() {
  useEffect(() => {
    const original = window.fetch
    let timer: number | undefined
    const guarded: typeof window.fetch = async (input, init) => {
      const response = await original(input, init)
      const target = actionRedirectTarget(response.headers.get('x-action-redirect'), window.location.href)
      if (target) {
        const from = window.location.href
        window.clearTimeout(timer)
        timer = window.setTimeout(() => {
          if (window.location.href === from) window.location.assign(target)
        }, WAIT_MS)
      }
      return response
    }
    window.fetch = guarded
    return () => {
      window.clearTimeout(timer)
      // Someone else may have wrapped it since; only undo our own.
      if (window.fetch === guarded) window.fetch = original
    }
  }, [])
  return null
}
