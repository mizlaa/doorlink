import type { Metadata } from 'next'
import { PrimaryLink, SecondaryLink } from '@/components/business/ui'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <div className="mx-auto max-w-prose px-4 py-16 sm:py-24">
      <h1 className="text-2xl font-semibold tracking-tight text-graphite">We couldn’t find that page</h1>
      <p className="mt-2 text-graphite-soft">
        It may have moved, or the link may be cut short or out of date. If someone sent it to you, ask them for
        the full link.
      </p>
      <form action="/search" role="search" className="mt-6 flex gap-2">
        <label htmlFor="not-found-search" className="sr-only">
          Search Doorlink
        </label>
        <Input
          id="not-found-search"
          name="q"
          type="search"
          placeholder="What are you after?"
          className="min-w-0 flex-1"
        />
        <Button type="submit">Search</Button>
      </form>
      <div className="mt-6 flex flex-wrap gap-3">
        <PrimaryLink href="/">Go home</PrimaryLink>
        <SecondaryLink href="/request-technician">Hire a pro</SecondaryLink>
        <SecondaryLink href="/manuals">Find a manual</SecondaryLink>
      </div>
    </div>
  )
}
