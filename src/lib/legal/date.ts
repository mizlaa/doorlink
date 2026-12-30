/** "2026-12-30" as "30 December 2026", whatever time zone the server is in. */
export function legalDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
