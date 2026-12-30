'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { actionRedirectTarget, createRedirectWatch } from '@/lib/action-redirect'

/**
 * A safety net for forms that save and then move to another page.
 *
 * Now and then the save worked but the browser stayed on the form, so
 * people pressed the button again. When a saved form says where to go and
 * the page still hasn't moved a few seconds later, this opens that page
 * the ordinary way. Any move at all calls it off, so someone who arrives
 * and then presses Back is left alone.
 */
export function ActionRedirectGuard() {
  const watch = useRef<ReturnType<typeof createRedirectWatch> | null>(null)
  watch.current ??= createRedirectWatch((target) => window.location.assign(target))

  const address = `${usePathname()}?${useSearchParams()}`
  useEffect(() => watch.current?.moved(), [address])

  useEffect(() => {
    const redirects = watch.current!
    const original = window.fetch
    const guarded: typeof window.fetch = async (input, init) => {
      const response = await original(input, init)
      const target = actionRedirectTarget(response.headers.get('x-action-redirect'), window.location.href)
      if (target) redirects.expect(target)
      return response
    }
    window.fetch = guarded
    // Back and forward, including to a page that is still loading.
    window.addEventListener('popstate', redirects.moved)
    return () => {
      redirects.moved()
      window.removeEventListener('popstate', redirects.moved)
      // Someone else may have wrapped it since; only undo our own.
      if (window.fetch === guarded) window.fetch = original
    }
  }, [])
  return null
}
