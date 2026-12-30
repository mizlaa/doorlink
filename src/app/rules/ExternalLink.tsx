import type { ReactNode } from 'react'

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-signal underline-offset-4 hover:underline">
      Open the source: {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}
