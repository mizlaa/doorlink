import type { Metadata } from 'next'
import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import { prisma } from '@/lib/prisma'
import { isDatabaseUnreachable } from '@/lib/db-errors'
import { parseDesign } from '@/lib/configurator/design'
import { describeSpec } from '@/lib/configurator/options'
import { formatFileSize } from '@/lib/manuals'
import { NotConnected } from '@/components/ui/NotConnected'
import { PageHeader } from '@/components/business/ui'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { DesignControls } from './DesignControls'
import { DOCUMENT_KIND_LABELS, DOCUMENT_ORIGIN_LABELS, DOCUMENT_ORIGIN_TONE } from '@/lib/labels'

export const metadata: Metadata = { title: 'Saved' }

export default async function SavedPage() {
  const session = await getSession()
  if (!session) return redirectToSignIn()

  let configurations
  let manuals
  try {
    ;[configurations, manuals] = await Promise.all([
      prisma.doorConfiguration.findMany({
        where: { userId: session.userId },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.savedManual.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: 'desc' },
        include: {
          document: {
            include: {
              manufacturer: { select: { name: true } },
              model: { select: { modelCode: true } },
            },
          },
        },
      }),
    ])
  } catch (error) {
    if (!isDatabaseUnreachable(error)) throw error
    return (
      <div className="mx-auto max-w-shell px-4 py-10">
        <NotConnected feature="Your saved items" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <PageHeader title="Saved" subtitle="Designs and manuals you’ve kept." />

      <section id="designs" className="mb-10 scroll-mt-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-graphite">
            Your designs ({configurations.length})
          </h2>
          <Link href="/configure" className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
            Design another →
          </Link>
        </div>

        {configurations.length === 0 ? (
          <EmptyState
            title="No designs yet"
            description="Design a door, gate, fence or shutter and save it. Then get prices for it."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {configurations.map((configuration) => {
              const spec = parseDesign(configuration.spec)
              const rows = describeSpec(spec)
              return (
                <li key={configuration.id} className="rounded-lg border border-line bg-rail shadow-panel p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <p className="font-medium text-graphite">{configuration.name}</p>
                    <span className="text-micro text-zinc-deep">
                      {configuration.updatedAt.toLocaleDateString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium' })}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-graphite-soft">
                    {rows
                      .slice(0, 5)
                      .map((row) => row.value)
                      .join(' · ')}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 text-sm">
                    <Link
                      href={`/configure?saved=${configuration.id}&spec=${encodeURIComponent(JSON.stringify(spec))}`}
                      className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
                    >
                      Edit design
                    </Link>
                    <Link
                      href={`/quote?spec=${encodeURIComponent(JSON.stringify(spec))}`}
                      className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
                    >
                      Get prices
                    </Link>
                    <DesignControls id={configuration.id} name={configuration.name} />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section id="manuals" className="scroll-mt-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-graphite">
            Manuals ({manuals.length})
          </h2>
          <Link href="/manuals" className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
            Find a manual →
          </Link>
        </div>

        {manuals.length === 0 ? (
          <EmptyState
            title="No saved manuals"
            description="Save a manual from its page and it’s here when you need it."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {manuals.map((saved) => (
              <li key={saved.id}>
                <Link
                  href={`/manuals/${saved.document.slug}`}
                  className="block rounded-lg border border-line bg-rail shadow-panel p-4 transition-colors hover:border-signal"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-graphite">{saved.document.title}</p>
                      <p className="mt-0.5 text-micro text-zinc-deep">
                        {[
                          saved.document.manufacturer?.name,
                          saved.document.model?.modelCode,
                          formatFileSize(saved.document.fileSizeBytes),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="neutral">{DOCUMENT_KIND_LABELS[saved.document.kind]}</Badge>
                      <Badge tone={DOCUMENT_ORIGIN_TONE[saved.document.origin]}>
                        {DOCUMENT_ORIGIN_LABELS[saved.document.origin]}
                      </Badge>
                    </div>
                  </div>
                  {saved.note && <p className="mt-2 text-sm text-graphite-soft">{saved.note}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
