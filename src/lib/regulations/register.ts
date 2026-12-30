import data from '../../../data/regulations/register.json'
import { AU_STATES, type AuState } from '../australia'

/**
 * The register of Australian rules that touch doors, gates, fences,
 * shutters and the businesses that fit them.
 *
 * The rules themselves live in data/regulations/register.json, so a change
 * in the law is a data edit reviewed on GitHub, not a code change. How to
 * update it: docs/REGULATIONS.md. `npm run rules:check` finds records that
 * are due for another look.
 *
 * Nothing here is legal advice or a promise that a job complies, and no
 * screen may present it that way.
 */
export const RULE_PRODUCTS = {
  'garage-door': 'Garage doors',
  'roller-shutter': 'Roller shutters',
  'window-shutter': 'Window shutters',
  'sliding-gate': 'Sliding gates',
  'swing-gate': 'Swing gates',
  'pedestrian-gate': 'Pedestrian gates',
  fence: 'Fences',
  motor: 'Motors and remotes',
} as const
export type RuleProduct = keyof typeof RULE_PRODUCTS

export const RULE_TOPICS = {
  planning: 'Planning and approvals',
  building: 'Building rules',
  'wind-structural': 'Wind and strength',
  bushfire: 'Bushfire areas',
  'pool-barrier': 'Pool barriers',
  'product-safety': 'Product safety',
  electrical: 'Electrical work',
  licensing: 'Licences and contracts',
  insurance: 'Insurance',
  consumer: 'Customer rights',
  payments: 'Payments and invoices',
  privacy: 'Privacy',
  whs: 'Work safety',
} as const
export type RuleTopic = keyof typeof RULE_TOPICS

/** `home`: a homeowner needs to know it. `business`: only someone selling, fitting or running a business does. */
export type RuleAudience = 'home' | 'business'

export interface Rule {
  id: string
  title: string
  /** One plain sentence or two, with no codes or jargon. What people read first. */
  summary: string
  audience: RuleAudience
  /** The Act, regulation, standard or guidance the rule comes from. */
  instrument: string
  jurisdiction: 'National' | AuState
  products: (RuleProduct | 'all')[]
  topic: RuleTopic
  requirement: string
  source: { name: string; url: string }
  status: string
  /** Whether, and by whom, professional certification is needed. */
  professional: string
  /** The full text is sold by the publisher and has not been read. */
  paidStandard: boolean
  /** ISO date the record was last compared with its source. */
  checkedOn: string
  /** `search-extract`: read from a search engine's extract of the source, not the page itself. */
  checkedBy: 'search-extract' | 'source-page'
}

export interface Register {
  version: string
  checkedOn: string
  reviewEveryDays: number
  changes: { version: string; date: string; summary: string }[]
  records: Rule[]
}

export const REGISTER = data as Register

/** Where each state's deposit rule is recorded. The words shown always come from the record. */
export const DEPOSIT_RULE_IDS: Record<AuState, string> = {
  ACT: 'act-deposit',
  NSW: 'nsw-contract-deposit',
  NT: 'nt-contract-deposit',
  QLD: 'qld-deposit-caps',
  SA: 'sa-deposit-cap',
  TAS: 'tas-contracts-deposit',
  VIC: 'vic-deposit-current',
  WA: 'wa-home-building-contracts',
}

/** The register's deposit rule for a state, or null when the state or the record isn't known. */
export function depositRule(state: string | null | undefined): Rule | null {
  const id = state ? DEPOSIT_RULE_IDS[state as AuState] : undefined
  return (id && REGISTER.records.find((rule) => rule.id === id)) || null
}

/** The rules that call for a decision before ordering come first. */
const TOPIC_ORDER = Object.keys(RULE_TOPICS) as RuleTopic[]

export interface RuleFilter {
  state?: AuState
  product?: RuleProduct
  topic?: RuleTopic
  /** `home` leaves out what only a business needs. A business has to follow both, so `business` hides nothing. */
  audience?: RuleAudience
}

/** National rules always apply, so choosing a state adds that state's to them. */
export function findRules(filter: RuleFilter, rules: Rule[] = REGISTER.records): Rule[] {
  return rules
    .filter(
      (rule) =>
        (!filter.state || rule.jurisdiction === 'National' || rule.jurisdiction === filter.state) &&
        (!filter.product || rule.products.includes('all') || rule.products.includes(filter.product)) &&
        (!filter.topic || rule.topic === filter.topic) &&
        (filter.audience !== 'home' || rule.audience === 'home'),
    )
    .sort(
      (a, b) =>
        TOPIC_ORDER.indexOf(a.topic) - TOPIC_ORDER.indexOf(b.topic) ||
        // The state's own rule says more about this job than the national one.
        Number(a.jurisdiction === 'National') - Number(b.jurisdiction === 'National') ||
        a.title.localeCompare(b.title),
    )
}

/** Days until (or, negative, since) a record is due to be checked again. */
export function daysToReview(rule: Rule, today: Date, every = REGISTER.reviewEveryDays): number {
  const due = Date.parse(`${rule.checkedOn}T00:00:00Z`) + every * 86_400_000
  return Math.floor((due - today.getTime()) / 86_400_000)
}

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))

/** Everything wrong with a register, in words. Empty when it is fit to publish. */
export function registerProblems(register: Register): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  if (register.changes[0]?.version !== register.version) problems.push('The newest change entry does not match the version')
  for (const rule of register.records) {
    const say = (problem: string) => problems.push(`${rule.id || '(no id)'}: ${problem}`)
    if (!/^[a-z0-9-]+$/.test(rule.id)) say('id must be lower-case words and dashes')
    if (seen.has(rule.id)) say('id is used twice')
    seen.add(rule.id)
    for (const field of ['title', 'summary', 'instrument', 'requirement', 'status', 'professional'] as const) {
      if (!rule[field]?.trim()) say(`${field} is empty`)
    }
    if (!['home', 'business'].includes(rule.audience)) say('audience must be home or business')
    if ((rule.summary?.length ?? 0) > 180) say('summary is too long for one plain line')
    if (/\b(AS|NZS|NCC|PCBU|EESS|SWMS|AS\/NZS)\b|\bClass \d|\bH\dD\d|—/.test(rule.summary ?? '')) say('summary uses a code or technical word')
    if (!(rule.topic in RULE_TOPICS)) say(`unknown topic "${rule.topic}"`)
    if (rule.jurisdiction !== 'National' && !(AU_STATES as readonly string[]).includes(rule.jurisdiction)) say(`unknown jurisdiction "${rule.jurisdiction}"`)
    if (!rule.products.length) say('no products')
    for (const product of rule.products) if (product !== 'all' && !(product in RULE_PRODUCTS)) say(`unknown product "${product}"`)
    if (!rule.source.name || !/^https?:\/\//.test(rule.source.url)) say('needs a named source with a link')
    if (!isDate(rule.checkedOn)) say('checkedOn must be a date like 2026-12-30')
    if (!['search-extract', 'source-page'].includes(rule.checkedBy)) say('checkedBy must be search-extract or source-page')
  }
  return problems
}
