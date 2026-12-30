/**
 * Where to send someone after signing in. Only a path on this site is
 * accepted — "/quote?spec=…" yes, "//evil.example" or "https://…" no — so
 * a crafted sign-in link cannot bounce a customer to another site.
 */
export function safeNextPath(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback
  const next = value.trim()
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  if (/[\u0000-\u001f]/.test(next)) return fallback
  return next.length > 2000 ? fallback : next
}

/** The sign-in link that brings someone back to `next` once they are in. */
export function signInPath(next: unknown): string {
  const path = safeNextPath(next, '')
  // Home is where sign-in goes anyway, and returning to a sign-in screen would be a loop.
  if (!path || path === '/' || /^\/(sign-in|register|forgot-password)(\/|\?|$)/.test(path)) return '/sign-in'
  return `/sign-in?next=${encodeURIComponent(path)}`
}
