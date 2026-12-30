import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { describeDesign, parseDesign, type Design } from '@/lib/configurator/design'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { LOCATION_COOKIE, parseLocationCookie, startingLocation } from '@/lib/location'
import { can } from '@/lib/rbac'
import { offeredBrands } from '@/lib/pricing/business'
import { accessoriesFor } from '@/lib/pricing/accessories'
import { productForSpec, specNeedsMotor } from '@/lib/pricing/products'
import { prisma } from '@/lib/prisma'
import { PageHeader } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { QUOTE_STEPS, Steps } from '@/components/customer/Steps'
import { DesignSummary } from '@/components/designer/DesignSummary'
import { NotConnected } from '@/components/ui/NotConnected'
import { CompareForm } from './CompareForm'

// Per-account data: always rendered for the signed-in visitor, never cached.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Compare free quotes',
  description: 'Compare prices for your design from every business that services your area.',
}

type PageProps = { searchParams: Promise<{ spec?: string; postcode?: string; suburb?: string }> }

export default async function QuotePage({ searchParams }: PageProps) {
  const { spec: rawSpec, postcode, suburb } = await searchParams
  if (!rawSpec) redirect('/configure')

  let spec: Design
  try {
    spec = parseDesign(JSON.parse(rawSpec))
  } catch {
    redirect('/configure')
  }

  const encoded = JSON.stringify(spec)
  const { product } = productForSpec(spec)
  const session = await getSession()
  const mode = !session ? 'signed-out' : can(session.role, 'quote:request') ? 'customer' : 'business'

  let brands: string[] = []
  let last: { postcode: string; suburb: string | null } | null = null
  let unreachable = false
  try {
    const [offered, previous] = await Promise.all([
      offeredBrands(product),
      session
        ? prisma.quoteComparison.findFirst({
            where: { customerId: session.userId },
            orderBy: { createdAt: 'desc' },
            select: { postcode: true, suburb: true },
          })
        : null,
    ])
    brands = offered
    last = previous
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    unreachable = true
  }
  const accessories = accessoriesFor(product, specNeedsMotor(spec)).map((a) => ({ id: a.id, label: a.label }))

  // The area set in the designer comes first; the last quote is only a fallback.
  const saved = parseLocationCookie((await cookies()).get(LOCATION_COOKIE)?.value)
  const area = startingLocation({ postcode, suburb }, saved, last)
  const carried = new URLSearchParams({ spec: encoded })
  if (area) {
    carried.set('postcode', area.postcode)
    if (area.suburb) carried.set('suburb', area.suburb)
  }
  const designHref = `/configure?${carried}`

  return (
    <Page width="reading">
      <PageHeader
        title="Compare free quotes"
        subtitle="See prices for your design from every approved business in your area."
        back={{ href: designHref, label: 'Back to your design' }}
      />
      <Steps label="Getting a quote" current={1} steps={QUOTE_STEPS.map((name, i) => ({ name, href: i === 0 ? designHref : undefined }))} />

      <div className="flex flex-col gap-5">
        <div>
          <DesignSummary spec={spec} compact />
          <details className="group mt-1">
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center rounded text-sm font-medium text-signal hover:text-signal-hover [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">See all details</span>
              <span className="hidden group-open:inline">Hide details</span>
            </summary>
            <dl className="grid gap-x-8 rounded-lg border border-line bg-rail px-4 py-2 sm:grid-cols-2">
              {describeDesign(spec).map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 text-sm">
                  <dt className="text-zinc-deep">{row.label}</dt>
                  <dd className="text-right text-graphite">{row.value}</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>

        {unreachable ? (
          <NotConnected feature="Instant prices" />
        ) : (
          <CompareForm
            spec={encoded}
            brands={brands}
            accessories={accessories}
            mode={mode}
            defaults={{ postcode: area?.postcode ?? '', suburb: area?.suburb ?? '' }}
            signInHref={`/sign-in?next=${encodeURIComponent(`/quote?${carried}`)}`}
          />
        )}

        <p className="text-sm text-graphite-soft">
          Rather have someone look first?{' '}
          <Link href={`/measure?${carried}`} className="font-medium text-signal hover:text-signal-hover">
            Book a free on-site measure
          </Link>
        </p>
      </div>
    </Page>
  )
}
