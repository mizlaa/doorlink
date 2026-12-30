import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Role } from '@prisma/client'
import { Notice, PageHeader, Pill } from '@/components/business/ui'
import { PrintButton } from '@/components/ui/PrintButton'
import { getSession } from '@/lib/auth'
import { isLegalDocumentId, legalHref, legalMeta } from '@/lib/legal/catalogue'
import { legalDate } from '@/lib/legal/date'
import { legalDocument } from '@/lib/legal'
import { OPERATOR, OPERATOR_LABELS, type OperatorDetails } from '@/lib/legal/operator'
import type { LegalBlock } from '@/lib/legal/types'

type Props = { params: Promise<{ doc: string }>; searchParams: Promise<{ version?: string | string[] }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { doc } = await params
  if (!isLegalDocumentId(doc)) return { title: 'Not found' }
  const meta = legalMeta(doc)
  return { title: meta.title, description: meta.description, alternates: { canonical: legalHref(doc) } }
}

function OperatorBlock() {
  const rows = Object.keys(OPERATOR_LABELS) as Array<keyof OperatorDetails>
  const known = rows.filter((key) => OPERATOR[key])
  return (
    <>
      {known.length > 0 && (
        <dl className="grid gap-x-6 gap-y-1 rounded-lg border border-line bg-paper p-4 text-sm sm:grid-cols-[10rem_1fr]">
          {known.map((key) => (
            <div key={key} className="contents">
              <dt className="text-zinc-deep">{OPERATOR_LABELS[key]}</dt>
              <dd className="text-graphite">{OPERATOR[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {known.length < rows.length && (
        <p className="rounded-lg border border-caution/30 bg-caution-tint px-4 py-3 text-sm text-graphite">
          Still to be added before launch:{' '}
          {rows
            .filter((key) => !OPERATOR[key])
            .map((key) => (key === 'abn' ? 'ABN' : OPERATOR_LABELS[key].toLowerCase()))
            .join(', ')}
          . Until then, contact us through{' '}
          <Link href="/support/contact" className="font-medium text-signal underline underline-offset-2">
            our contact form
          </Link>
          .
        </p>
      )}
    </>
  )
}

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === 'string') return <p>{block}</p>
  if ('operator' in block) return <OperatorBlock />
  // Steps carry their own numbers, so the text reads the same when copied or printed.
  const steps = block.list.every((item, i) => item.startsWith(`${i + 1}. `))
  const List = steps ? 'ol' : 'ul'
  return (
    <List className={`flex flex-col gap-2 pl-5 ${steps ? 'list-decimal' : 'list-disc'} marker:text-zinc-deep`}>
      {block.list.map((item) => (
        <li key={item} className="pl-1">
          {steps ? item.replace(/^\d+\. /, '') : item}
        </li>
      ))}
    </List>
  )
}

export default async function LegalDocumentPage({ params, searchParams }: Props) {
  const { doc } = await params
  if (!isLegalDocumentId(doc)) notFound()
  const { version } = await searchParams
  const view = legalDocument(doc, Array.isArray(version) ? version[0] : version)
  if (!view) notFound()
  const { meta, document } = view
  const isAdmin = (await getSession())?.role === Role.ADMIN
  const shown = meta.history.find((entry) => entry.version === view.version)

  return (
    <article className="mx-auto max-w-3xl px-4 py-8 sm:py-12 print:max-w-none print:p-0">
      <div className="print:hidden">
        <Link href="/legal" className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
          ← All terms and policies
        </Link>
      </div>
      <PageHeader
        title={meta.title}
        subtitle={
          view.current
            ? `Version ${view.version}, from ${legalDate(meta.effectiveDate)}. Next review by ${legalDate(meta.reviewBy)}.`
            : `Version ${view.version}, from ${shown ? legalDate(shown.date) : 'an earlier date'}.`
        }
        action={
          <div className="print:hidden">
            <PrintButton />
          </div>
        }
      />

      <div className="mb-6 flex flex-col gap-3">
        {!view.current && (
          <Notice tone="warn">
            This is an earlier version, kept for people who agreed to it.{' '}
            <Link href={legalHref(doc)} className="font-medium text-signal underline underline-offset-2">
              Read the current version
            </Link>
          </Notice>
        )}
        {view.current && meta.status !== 'Current' && (
          <Notice tone="warn">
            <strong>{meta.status}.</strong> A solicitor has not checked this wording yet, so it may change.
          </Notice>
        )}
        <p className="text-lg leading-relaxed text-graphite">{document.summary}</p>
      </div>

      <nav aria-label="On this page" className="mb-8 rounded-lg border border-line bg-rail p-4 print:hidden">
        <h2 className="text-sm font-semibold text-graphite">On this page</h2>
        <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">
          {document.sections.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`} className="inline-flex min-h-11 items-center text-sm font-medium text-signal hover:text-signal-hover">
                {section.heading}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-col gap-8">
        {document.sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <h2 className="text-lg font-semibold text-graphite print:break-after-avoid">{section.heading}</h2>
            <div className="mt-2 flex flex-col gap-3 leading-relaxed text-graphite-soft">
              {section.body.map((block, i) => (
                <Block key={i} block={block} />
              ))}
            </div>
            {isAdmin && section.solicitor && (
              <aside className="mt-4 rounded-lg border border-caution/30 bg-caution-tint p-4 text-sm text-graphite">
                <Pill tone="amber">Ask the solicitor</Pill>
                <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
                  {section.solicitor.map((question) => (
                    <li key={question}>{question}</li>
                  ))}
                </ul>
              </aside>
            )}
          </section>
        ))}
      </div>

      <section className="mt-10 border-t border-line pt-6" aria-labelledby="history">
        <h2 id="history" className="text-lg font-semibold text-graphite">
          Change history
        </h2>
        <ul className="mt-3 flex flex-col gap-3">
          {meta.history.map((entry) => (
            <li key={entry.version} className="text-sm text-graphite-soft">
              <Link href={entry.version === meta.version ? legalHref(doc) : `${legalHref(doc)}?version=${entry.version}`} className="font-medium text-signal hover:text-signal-hover">
                Version {entry.version}
              </Link>
              , {legalDate(entry.date)}. {entry.summary}
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
