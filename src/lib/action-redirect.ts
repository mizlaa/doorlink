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
