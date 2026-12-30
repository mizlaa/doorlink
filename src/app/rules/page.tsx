import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink } from './ExternalLink'
import { Badge } from '@/components/ui/Badge'
import { AU_STATES, isAuState } from '@/lib/australia'
import { findRules, REGISTER, RULE_PRODUCTS, RULE_TOPICS, type RuleProduct, type RuleTopic } from '@/lib/regulations/register'

export const metadata: Metadata = {
  title: 'Rules and approvals',
  description: 'Australian rules for garage doors, gates, fences and shutters, by state and product, with a link to each source.',
  alternates: { canonical: '/rules' },
}

const STATE_NAMES: Record<string, string> = {
  ACT: 'Australian Capital Territory',
  NSW: 'New South Wales',
  NT: 'Northern Territory',
  QLD: 'Queensland',
  SA: 'South Australia',
  TAS: 'Tasmania',
  VIC: 'Victoria',
  WA: 'Western Australia',
}

const SELECT = 'mt-1 h-11 w-full rounded border border-line bg-rail px-3 text-base text-graphite focus:border-signal'
const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

type SearchParams = Promise<Record<string, string | string[] | undefined>>
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ''

export default async function RulesPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams
  const stateParam = one(raw.state)
  const state = isAuState(stateParam) ? stateParam : undefined
  const productParam = one(raw.product)
  const product = productParam in RULE_PRODUCTS ? (productParam as RuleProduct) : undefined
  const topicParam = one(raw.topic)
  const topic = topicParam in RULE_TOPICS ? (topicParam as RuleTopic) : undefined
  const chosen = Boolean(state || product || topic)
  const rules = chosen ? findRules({ state, product, topic }) : []
  const topics = (Object.keys(RULE_TOPICS) as RuleTopic[])
    .map((id) => ({ id, rules: rules.filter((rule) => rule.topic === id) }))
    .filter((group) => group.rules.length)

  return (
    <div className="mx-auto max-w-shell px-4 py-10 sm:py-14">
      <header className="max-w-prose">
        <h1 className="text-2xl font-semibold tracking-tight text-graphite sm:text-3xl">Rules and approvals</h1>
        <p className="mt-2 text-graphite-soft">
          What to check before you order or fit a door, gate, fence or shutter. Pick your state and product.
        </p>
      </header>

      <form className="mt-6 grid gap-4 rounded-md border border-line bg-rail p-4 shadow-panel sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <label className="text-sm font-medium text-graphite">
          State or territory
          <select name="state" defaultValue={state ?? ''} className={SELECT}>
            <option value="">All of Australia</option>
            {AU_STATES.map((id) => (
              <option key={id} value={id}>
                {STATE_NAMES[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-graphite">
          Product
          <select name="product" defaultValue={product ?? ''} className={SELECT}>
            <option value="">All products</option>
            {Object.entries(RULE_PRODUCTS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-graphite">
          Topic
          <select name="topic" defaultValue={topic ?? ''} className={SELECT}>
            <option value="">All topics</option>
            {Object.entries(RULE_TOPICS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="h-11 rounded bg-signal px-6 font-medium text-white transition-colors hover:bg-signal/90">Show rules</button>
      </form>

      <aside className="mt-4 rounded-md border border-caution/40 bg-caution-tint px-4 py-3 text-sm leading-relaxed text-graphite">
        <strong className="font-semibold">A guide, not advice.</strong> It doesn’t cover every rule and can’t confirm that a job complies.
        We wrote it from search extracts of the sources, so open the link and check with your council, certifier or regulator before you act.
        Last updated {formatDate(REGISTER.checkedOn)}.
      </aside>

      {!chosen ? (
        <section className="mt-10">
          <h2 className="text-lg font-semibold text-graphite">Or start with a topic</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(RULE_TOPICS) as RuleTopic[]).map((id) => {
              const count = REGISTER.records.filter((rule) => rule.topic === id).length
              return (
                <li key={id}>
                  <Link
                    href={`/rules?topic=${id}`}
                    className="flex min-h-14 items-center justify-between rounded-md border border-line bg-rail px-4 py-3 font-medium text-graphite shadow-panel transition-colors hover:border-signal hover:text-signal"
                  >
                    {RULE_TOPICS[id]}
                    <span className="text-sm font-normal text-graphite-soft">{count}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ) : (
        <>
          <p className="mt-8 text-sm text-graphite-soft" role="status">
            {rules.length} {rules.length === 1 ? 'rule' : 'rules'}
            {state ? ` for ${STATE_NAMES[state]}, including national ones` : ''}
          </p>
          {!rules.length && <p className="mt-4 text-graphite">No rules recorded for that mix yet. Ask your council or certifier.</p>}
          {topics.map((group) => (
            <section key={group.id} className="mt-8" aria-labelledby={`topic-${group.id}`}>
              <h2 id={`topic-${group.id}`} className="text-lg font-semibold text-graphite">
                {RULE_TOPICS[group.id]}
              </h2>
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-md border border-line bg-rail shadow-panel">
                {group.rules.map((rule) => (
                  <li key={rule.id} id={rule.id}>
                    <details className="group">
                      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-rail [&::-webkit-details-marker]:hidden">
                        <Badge tone={rule.jurisdiction === 'National' ? 'neutral' : 'signal'} className="shrink-0">
                          {rule.jurisdiction}
                        </Badge>
                        <span className="flex-1 font-medium text-graphite">{rule.title}</span>
                        <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0 text-graphite-soft transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                          <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </summary>
                      <div className="max-w-prose px-4 pb-5 text-graphite-soft">
                        <p className="leading-relaxed text-graphite">{rule.requirement}</p>
                        <dl className="mt-4 space-y-3 text-sm">
                          <Row term="Where it comes from">{rule.instrument}</Row>
                          <Row term="Status">{rule.status}</Row>
                          <Row term="Who signs it off">{rule.professional}</Row>
                          <Row term="Last checked">
                            {formatDate(rule.checkedOn)}
                            {rule.checkedBy === 'search-extract' && ', from a search extract'}
                          </Row>
                        </dl>
                        {rule.paidStandard && (
                          <p className="mt-3 text-sm">The full standard has to be bought, and we haven’t read it. This is only its published description.</p>
                        )}
                        <ExternalLink href={rule.source.url}>{rule.source.name}</ExternalLink>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  )
}

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-medium text-graphite">{term}</dt>
      <dd className="mt-0.5 leading-relaxed">{children}</dd>
    </div>
  )
}
