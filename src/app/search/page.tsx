import type { Metadata } from 'next'
import Link from 'next/link'
import { MIN_QUERY_LENGTH, search, SEARCH_KIND_LABELS, SEARCH_KINDS, type SearchKind } from '@/lib/search'
import { PageHeader, SecondaryLink } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { NotConnected } from '@/components/ui/NotConnected'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search Doorlink for manuals, products, technicians, services and parts.',
  alternates: { canonical: '/search' },
}

type PageProps = { searchParams: Promise<{ q?: string; kind?: string }> }

function parseKind(raw: string | undefined): SearchKind | null {
  return SEARCH_KINDS.includes(raw as SearchKind) ? (raw as SearchKind) : null
}

export default async function SearchPage({ searchParams }: PageProps) {
  const params = await searchParams
  const query = (params.q ?? '').trim()
  const kind = parseKind(params.kind)

  const results = await search(query, kind ? [kind] : SEARCH_KINDS)

  return (
    <Page width="reading">
      <PageHeader title="Search" subtitle="Manuals, products, technicians, services and parts." />

      {/* A plain GET form, so a search is a URL you can share, bookmark
          and go back to, and so it works before JavaScript loads. */}
      <form action="/search" className="flex gap-2">
        <label htmlFor="q" className="sr-only">
          Search Doorlink
        </label>
        <Input id="q" name="q" type="search" defaultValue={query} autoFocus placeholder="Model, brand or suburb" className="min-w-0 flex-1" />
        {kind && <input type="hidden" name="kind" value={kind} />}
        <Button type="submit">Search</Button>
      </form>

      {query.length >= MIN_QUERY_LENGTH && (
        <nav className="mt-4 flex flex-wrap gap-2" aria-label="Filter by type">
          <FilterChip href={`/search?q=${encodeURIComponent(query)}`} active={!kind}>
            Everything
          </FilterChip>
          {SEARCH_KINDS.map((candidate) => (
            <FilterChip
              key={candidate}
              href={`/search?q=${encodeURIComponent(query)}&kind=${candidate}`}
              active={kind === candidate}
            >
              {SEARCH_KIND_LABELS[candidate]}
            </FilterChip>
          ))}
        </nav>
      )}

      <div className="mt-8">
        {!results.available ? (
          <NotConnected feature="Search" />
        ) : query.length === 0 ? (
          <EmptyState
            title="What are you looking for?"
            description="Try a model code, a brand, words from a manual, or the suburb you need someone in."
          />
        ) : query.length < MIN_QUERY_LENGTH ? (
          <EmptyState
            title="Keep typing"
            description={`Type at least ${MIN_QUERY_LENGTH} characters.`}
          />
        ) : results.groups.length === 0 ? (
          <EmptyState
            title={`Nothing matches “${query}”`}
            description="Check the spelling, try fewer words, or let us help you work it out."
            action={
              <SecondaryLink href="/find/unknown" className="mt-2">
                Not sure what you need?
              </SecondaryLink>
            }
          />
        ) : (
          <div className="flex flex-col gap-10">
            {results.groups.map((group) => (
              <section key={group.kind}>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
                  <h2 className="text-base font-semibold text-graphite">
                    {SEARCH_KIND_LABELS[group.kind]}
                  </h2>
                  {/* Says when there is more than is shown, rather than
                      silently truncating. */}
                  {group.total > group.hits.length && (
                    <Link
                      href={`/search?q=${encodeURIComponent(query)}&kind=${group.kind}`}
                      className="text-sm font-medium text-signal hover:text-signal-hover"
                    >
                      All {group.total} →
                    </Link>
                  )}
                </div>

                <ul className="flex flex-col gap-2">
                  {group.hits.map((hit) => (
                    <li key={`${hit.kind}-${hit.id}`}>
                      <Link
                        href={hit.href}
                        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg border border-line bg-rail px-4 py-3 shadow-panel transition-colors hover:border-signal"
                      >
                        <span className="min-w-0">
                          <span className="block font-medium text-graphite">{hit.title}</span>
                          {hit.subtitle && (
                            <span className="mt-0.5 block text-micro text-zinc-deep">{hit.subtitle}</span>
                          )}
                        </span>
                        {hit.tag && (
                          <Badge tone="neutral">
                            <span className="font-code">{hit.tag}</span>
                          </Badge>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </Page>
  )
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full border px-4 text-sm transition-colors',
        active
          ? 'border-signal bg-signal-tint font-medium text-signal'
          : 'border-edge/60 bg-rail text-graphite hover:border-zinc'
      )}
    >
      {children}
    </Link>
  )
}
