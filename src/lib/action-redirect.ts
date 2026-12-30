/**
 * Where a server action asked the browser to go, from its response, as a
 * path on this site. Null when it asked for nothing, or for another site
 * (Next.js handles those itself).
 */
export function actionRedirectTarget(header: string | null, current: string): string | null {
  if (!header) return null
  // "/path?query;push" or "/path?query;replace"
  const to = header.replace(/;(push|replace)$/, '')
  try {
    const here = new URL(current)
    const url = new URL(to, here)
    if (url.origin !== here.origin || url.href === here.href) return null
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}

/** Long enough for a slow page to arrive the normal way. */
export const REDIRECT_WAIT_MS = 6000

/**
 * Opens `target` the ordinary way if the browser hasn't moved at all by the
 * end of the wait. `moved()` calls it off for good: once the address has
 * changed, being back where we started means the person chose to go back.
 */
export function createRedirectWatch(go: (target: string) => void, wait = REDIRECT_WAIT_MS) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const moved = () => {
    clearTimeout(timer)
    timer = undefined
  }
  return {
    expect(target: string) {
      moved()
      timer = setTimeout(() => {
        timer = undefined
        go(target)
      }, wait)
    },
    moved,
  }
}
