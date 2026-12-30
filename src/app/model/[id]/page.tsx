import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { CompatibilityConfidence } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { signInPath } from '@/lib/safe-next'
import { getSession } from '@/lib/auth'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { isConnected } from '@/lib/integrations'
import { toJsonLd } from '@/lib/json-ld'
import { formatMoney } from '@/lib/money'
import { Badge } from '@/components/ui/Badge'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { SpecList } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader, PrimaryLink, SecondaryLink } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { NotConnected } from '@/components/ui/NotConnected'
import { DOCUMENT_KIND_LABELS } from '@/lib/labels'
import { AddToCartButton } from '@/app/cart/AddToCartButton'
import { SPEC_NOTE_LABEL, SPEC_SOURCE_LABEL } from '@/lib/motors/specs'
import { InterestedButton } from '@/components/marketplace/InterestedButton'

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

const CONFIDENCE_TONE: Record<CompatibilityConfidence, 'good' | 'signal' | 'caution'> = {
  CONFIRMED: 'good',
  LIKELY: 'signal',
  UNCONFIRMED: 'caution',
}

const CONFIDENCE_LABEL: Record<CompatibilityConfidence, string> = {
  CONFIRMED: 'Confirmed',
  LIKELY: 'Likely',
  UNCONFIRMED: 'Unconfirmed',
}

async function getModel(id: string) {
  return prisma.model.findUnique({
    where: { id },
    include: {
      manufacturer: { select: { id: true, name: true } },
      category: { select: { id: true, name: true } },
      productLine: { select: { id: true, name: true } },
      specs: { orderBy: { sortOrder: 'asc' } },
      documents: { orderBy: { createdAt: 'desc' } },
      listings: {
        where: { status: 'ACTIVE' },
        orderBy: { priceCents: 'asc' },
        include: { organization: { select: { name: true } }, seller: { select: { name: true } } },
      },
      compatibleFrom: {
        include: {
          toModel: { select: { id: true, name: true, modelCode: true, category: { select: { name: true } } } },
        },
      },
      compatibleTo: {
        include: {
          fromModel: {
            select: { id: true, name: true, modelCode: true, category: { select: { name: true } } },
          },
        },
      },
    },
  })
}

type PageProps = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  try {
    const model = await getModel(id)
    if (!model) return { title: 'Model not found' }
    return {
      title: `${model.name} · ${model.manufacturer.name}`,
      description:
        model.summary ??
        `${model.name} (${model.modelCode}) by ${model.manufacturer.name}: specifications, documents, and compatible parts.`,
      alternates: { canonical: `/model/${model.id}` },
    }
  } catch {
    return { title: 'Model' }
  }
}

export default async function ModelProfilePage({ params }: PageProps) {
  const { id } = await params
  const session = await getSession()

  let model: Awaited<ReturnType<typeof getModel>>
  try {
    model = await getModel(id)
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error

    // The catalogue database itself isn't reachable — an honest "not
    // connected" state, not a crash and not a fake product page. A real
    // query bug isn't caught here — it's rethrown to Next.js's own error
    // handling instead of being disguised as "not connected".
    return (
      <Page>
        <NotConnected feature="Product details" />
      </Page>
    )
  }

  if (!model) notFound()

  // Where a rating came from is shown as a sentence under the list, not
  // as a row: a long URL in a two-column spec grid is unreadable.
  const specSource = model.specs.find((spec) => spec.label === SPEC_SOURCE_LABEL)?.value
  const specNote = model.specs.find((spec) => spec.label === SPEC_NOTE_LABEL)?.value
  const ratings = model.specs.filter(
    (spec) => spec.label !== SPEC_SOURCE_LABEL && spec.label !== SPEC_NOTE_LABEL
  )

  const compatible = [
    ...model.compatibleFrom.map((link) => ({
      id: link.id,
      kind: link.kind,
      confidence: link.confidence,
      note: link.note,
      related: link.toModel,
    })),
    ...model.compatibleTo.map((link) => ({
      id: link.id,
      kind: link.kind,
      confidence: link.confidence,
      note: link.note,
      related: link.fromModel,
    })),
  ]

  const storageConnected = isConnected('storage')

  // Mirrors what the page already shows visibly (including the DataSource
  // badge) — nothing here is asserted to a crawler that a person looking
  // at the page couldn't already see for themselves.
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: model.name,
    sku: model.modelCode,
    brand: { '@type': 'Brand', name: model.manufacturer.name },
    category: model.category.name,
    ...(model.summary ? { description: model.summary } : {}),
    ...(model.listings.length > 0
      ? {
          offers: model.listings.map((listing) => ({
            '@type': 'Offer',
            price: (listing.priceCents / 100).toFixed(2),
            priceCurrency: listing.currency,
            availability: 'https://schema.org/InStock',
          })),
        }
      : {}),
  }

  return (
    <Page>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(productJsonLd) }} />
      <PageHeader
        title={model.name}
        subtitle={
          <>
            <span className="font-code">{model.modelCode}</span> · {model.manufacturer.name} · {model.category.name}
            {model.productLine ? ` · ${model.productLine.name}` : ''}
          </>
        }
        back={{ href: '/find', label: 'Find your product' }}
      />
      <SourceBadge source={model.dataSource} />

      {model.summary && <p className="mt-4 max-w-prose text-graphite-soft">{model.summary}</p>}

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="flex flex-col gap-10 lg:col-span-2">
          <section aria-labelledby="specs-heading">
            <h2
              id="specs-heading"
              className="mb-3 text-base font-semibold text-graphite"
            >
              Specifications
            </h2>
            {ratings.length > 0 ? (
              <>
                <div className="rounded-lg border border-line bg-rail p-5 shadow-panel">
                <SpecList
                  items={ratings.map((spec) => ({
                    label: spec.label,
                    value: spec.value,
                    unit: spec.unit ?? undefined,
                  }))}
                />
                </div>
                {specSource && (
                  <p className="mt-3 text-sm text-zinc-deep">
                    Ratings from{' '}
                    <a
                      href={specSource}
                      className="text-signal underline"
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {hostOf(specSource)}
                    </a>
                    {specNote ? `. ${specNote}` : '.'} Slope, wind and hinge condition all change what a motor
                    can move, so confirm against the manual.
                  </p>
                )}
              </>
            ) : (
              <EmptyState title="No specifications yet" />
            )}
          </section>

          <section aria-labelledby="documents-heading">
            <h2
              id="documents-heading"
              className="mb-3 text-base font-semibold text-graphite"
            >
              Documents
            </h2>
            {model.documents.length === 0 ? (
              <EmptyState title="No manuals for this one yet" />
            ) : !storageConnected ? (
              <div className="rounded-lg border border-line bg-rail p-5 shadow-panel">
                <p className="font-medium text-graphite">
                  {model.documents.length === 1 ? 'This manual isn’t ready to download yet' : 'These manuals aren’t ready to download yet'}
                </p>
                <ul className="mt-2 text-sm text-graphite-soft">
                  {model.documents.map((doc) => (
                    <li key={doc.id}>
                      {doc.title} · {DOCUMENT_KIND_LABELS[doc.kind].toLowerCase()}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-3">
                  <SecondaryLink href="/support">Ask support</SecondaryLink>
                </div>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {model.documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between rounded-lg border border-line bg-rail px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-graphite">{doc.title}</p>
                      <p className="text-sm text-zinc-deep">
                        {DOCUMENT_KIND_LABELS[doc.kind]} · v{doc.version}
                      </p>
                    </div>
                    <SourceBadge source={doc.dataSource} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="compatible-heading">
            <h2
              id="compatible-heading"
              className="mb-3 text-base font-semibold text-graphite"
            >
              Compatible parts
            </h2>
            {compatible.length === 0 ? (
              <EmptyState
                title="No matching parts listed yet"
              />
            ) : (
              <ul className="flex flex-col gap-2">
                {compatible.map((link) => (
                  <li
                    key={link.id}
                    className="flex items-center justify-between gap-4 rounded-lg border border-line bg-rail px-4 py-3"
                  >
                    <div>
                      <Link
                        href={`/model/${link.related.id}`}
                        className="text-sm font-medium text-graphite hover:text-signal"
                      >
                        {link.related.name}
                      </Link>
                      <p className="text-sm text-zinc-deep">
                        {link.related.category.name} · {link.kind.replace(/_/g, ' ').toLowerCase()}
                      </p>
                    </div>
                    <Badge tone={CONFIDENCE_TONE[link.confidence]}>{CONFIDENCE_LABEL[link.confidence]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside aria-labelledby="listings-heading">
          <h2
            id="listings-heading"
            className="mb-3 text-base font-semibold text-graphite"
          >
            Available from
          </h2>
          {model.listings.length === 0 ? (
            <EmptyState
              title="Not for sale right now"
              description="No member is selling this one at the moment."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {model.listings.map((listing) => (
                <li key={listing.id} className="rounded-lg border border-line bg-rail p-4 shadow-panel">
                  <p className="text-sm font-medium text-graphite">
                    {listing.organization?.name ?? listing.seller?.name ?? 'a Doorlink member'}
                  </p>
                  <p className="mt-1 text-lg font-semibold text-graphite">
                    {formatMoney(listing.priceCents, listing.currency)}
                  </p>
                  <p className="mt-1 text-sm text-zinc-deep">
                    {listing.condition.charAt(0) + listing.condition.slice(1).toLowerCase()} · {listing.stockQty} in stock
                  </p>
                  <div className="mt-2">
                    <SourceBadge source={listing.dataSource} />
                  </div>
                  <div className="mt-3 flex flex-col gap-2">
                    {session ? (
                      <>
                        <AddToCartButton listingId={listing.id} />
                        <InterestedButton listingId={listing.id} />
                      </>
                    ) : (
                      <PrimaryLink href={signInPath(`/model/${model.id}`)}>Sign in to buy</PrimaryLink>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </Page>
  )
}
