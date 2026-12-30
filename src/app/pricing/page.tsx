import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { formatMoney } from '@/lib/money'
import { calculateSplit, formatCommissionRate } from '@/lib/commission'
import { commissionBpsForBusiness } from '@/lib/commission-settings'
import {
  businessKeyFor,
  encodeBusinessKey,
  pricingSession,
  ruleOwnerWhere,
  toRuleTerms,
} from '@/lib/pricing/business'
import { sizeRangeLabel } from '@/lib/pricing/describe'
import { gstAnswered, waitingPrices } from '@/lib/pricing/gst'
import { gstBreakdown } from '@/lib/pricing/engine'
import { INSTALLATION_LABELS, motorLabel, PRICED_PRODUCTS, styleLabel } from '@/lib/pricing/products'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ConfirmButton } from '@/components/ui/ConfirmButton'
import { Card, Empty, Notice, PageHeader } from '@/components/business/ui'
import { canManageBusiness, ensureBusinessProfile } from '@/lib/business/profile'
import { AddPrice } from './AddPrice'
import { GstQuestion } from './GstQuestion'
import { deleteRuleAction, toggleRuleAction } from './actions'
import { TradeSubscriptionPaywall } from '@/components/subscription/TradeSubscriptionPaywall'

// Per-account data: always rendered for the signed-in visitor, never cached.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Your prices' }

type PageProps = { searchParams: Promise<{ saved?: string; overlap?: string; details?: string }> }

export default async function PricingPage({ searchParams }: PageProps) {
  const params = await searchParams
  // The layout has already gated; this re-derives the business from the
  // session so the query can only ever return this business's rules.
  const session = await pricingSession(await getSession())
  if (!session) return <TradeSubscriptionPaywall />
  const key = businessKeyFor(session)
  const profile = await ensureBusinessProfile(key)
  const registered = profile.gstRegistered
  const [rules, feeBps, answered, waiting, owner] = await Promise.all([
    prisma.pricingRule.findMany({
      where: ruleOwnerWhere(key),
      orderBy: [{ product: 'asc' }, { productBrand: 'asc' }, { minWidthMm: 'asc' }, { minHeightMm: 'asc' }],
    }),
    commissionBpsForBusiness(encodeBusinessKey(key)),
    gstAnswered(profile),
    registered ? 0 : waitingPrices(key, profile.id),
    canManageBusiness(session, key),
  ])
  const feeExample = calculateSplit(500_000, feeBps)

  const byProduct = PRICED_PRODUCTS.map((product) => ({
    product,
    rules: rules.filter((rule) => rule.product === product.id),
  })).filter((group) => group.rules.length > 0)

  const fee =
    feeBps > 0
      ? `Doorlink’s fee is ${formatCommissionRate(feeBps)}, from your side. On a $5,000 job you get ${formatMoney(feeExample.workerPayoutCents)}.`
      : 'No Doorlink fee on your bookings.'

  return (
    <>
      <PageHeader
        title="Prices"
        subtitle="Customers whose door or gate fits one of your prices get an instant quote."
      />
      <div className="mb-5 flex flex-col gap-3 empty:hidden">
        {params.details && <Notice tone="ok">Business details saved.</Notice>}
        {params.saved && <Notice tone="ok">Price saved.</Notice>}
        {params.overlap && (
          <Notice tone="error">Not switched on. It overlaps your price for {params.overlap}.</Notice>
        )}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
        {/* First on a phone, beside the list on a wider screen. */}
        <Card className="flex scroll-mt-6 flex-col gap-6 lg:sticky lg:top-6 lg:order-2">
          {(!answered || waiting > 0) && <GstQuestion waiting={waiting} answered={answered} canAnswer={owner} />}
          {answered && <AddPrice startOpen={rules.length === 0} gstRegistered={registered} />}
        </Card>

        <section aria-label="Your prices" className="min-w-0 lg:order-1">
          {byProduct.length === 0 ? (
            <Empty title="No prices yet">
              Add your first one: a product, the sizes it covers and what you charge.
            </Empty>
          ) : (
            <div className="flex flex-col gap-8">
              {byProduct.map(({ product, rules: productRules }) => (
                <div key={product.id}>
                  <h3 className="mb-2 text-micro font-semibold uppercase tracking-wide text-zinc-deep">
                    {product.label}
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {productRules.map((rule) => {
                      const terms = toRuleTerms(rule)
                      const breakdown = gstBreakdown(rule.priceCents, rule.gst)
                      const style = styleLabel(rule.productStyle)
                      return (
                        <li
                          key={rule.id}
                          className={`rounded-lg border border-line bg-rail p-4 shadow-panel ${rule.active ? '' : 'border-dashed'}`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-medium text-graphite">
                                {[rule.productBrand ?? 'No brand named', rule.productModel, style]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              <p className="mt-0.5 font-code text-sm text-graphite-soft">
                                {sizeRangeLabel(terms)}
                              </p>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                <Badge>
                                  {rule.motorIncluded
                                    ? `Motor${rule.motorBrand ? `: ${motorLabel(rule.product, rule.motorBrand)}` : ' included'}`
                                    : 'No motor'}
                                </Badge>
                                <Badge>{INSTALLATION_LABELS[rule.installation]}</Badge>
                                {rule.priceType === 'ESTIMATE' && <Badge tone="caution">Estimate</Badge>}
                                {rule.material && <Badge>{rule.material.replace('-', ' ')}</Badge>}
                                {rule.motorAddOnCents !== null && (
                                  <Badge>Motor add-on {formatMoney(rule.motorAddOnCents)}</Badge>
                                )}
                                {!rule.active && <Badge tone="caution">Off</Badge>}
                                {rule.active && !registered && rule.gst === 'EXCLUSIVE' && (
                                  <Badge tone="caution">Waiting: saved as plus GST</Badge>
                                )}
                              </div>
                            </div>
                            <div className="sm:text-right">
                              <p className="text-lg font-semibold text-graphite">
                                {formatMoney(rule.priceCents)}
                                {registered && (
                                  <span className="ml-1 text-sm font-normal text-zinc-deep">
                                    {rule.gst === 'EXCLUSIVE' ? '+ GST' : 'inc GST'}
                                  </span>
                                )}
                              </p>
                              <p className="text-micro text-zinc-deep">
                                {!registered
                                  ? 'Full price'
                                  : rule.gst === 'EXCLUSIVE'
                                  ? `${formatMoney(breakdown.totalIncGstCents)} inc GST`
                                  : `${formatMoney(breakdown.subtotalExGstCents)} ex GST`}
                                {rule.installation === 'SEPARATE' && rule.installPriceCents
                                  ? ` · install ${formatMoney(rule.installPriceCents)}`
                                  : ''}
                              </p>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-line pt-2">
                            <Link
                              href={`/pricing/${rule.id}`}
                              className="inline-flex h-11 items-center rounded px-4 text-sm font-medium text-signal hover:bg-signal-tint"
                            >
                              Edit
                            </Link>
                            <form action={toggleRuleAction}>
                              <input type="hidden" name="id" value={rule.id} />
                              <Button type="submit" variant="ghost">
                                {rule.active ? 'Switch off' : 'Switch on'}
                              </Button>
                            </form>
                            <form action={deleteRuleAction}>
                              <input type="hidden" name="id" value={rule.id} />
                              <ConfirmButton question="Delete this price?" />
                            </form>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
          <p className="mt-6 text-sm text-graphite-soft">{fee}</p>
        </section>
      </div>
    </>
  )
}
