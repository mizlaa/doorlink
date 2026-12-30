import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { findDocument } from '@/lib/compliance/catalogue'
import { contentFor } from '@/lib/compliance/content'
import { findEdition } from '@/lib/compliance/editions'
import { EarlierEditionNote } from '../EarlierEditionNote'
import { packGate } from '../guard'
import { GateNotice } from '../GateNotice'
import { DocumentView } from '../DocumentView'
import { PrintButton } from '@/components/ui/PrintButton'
import { redirectToSignIn } from '@/lib/sign-in-redirect'
import '../compliance-print.css'

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params
  const doc = findDocument(code.toUpperCase())
  return { title: doc ? `${doc.code}: ${doc.title}` : 'Document' }
}

export default async function ComplianceDocumentPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<{ edition?: string | string[] }>
}) {
  const { code } = await params
  const meta = findDocument(code.toUpperCase())
  if (!meta) notFound()

  const edition = findEdition((await searchParams).edition)
  if (!edition) notFound()
  const content = contentFor(meta.code, edition.id)
  if (!content) notFound()

  const gate = await packGate()
  if (gate.state === 'signed-out') return redirectToSignIn()
  if (gate.state !== 'ok') return <GateNotice gate={gate} />

  return (
    <div className="py-6">
      <div className="cp-hide-print mx-auto mb-5 flex max-w-shell flex-wrap items-center justify-between gap-3 px-4">
        <Link href="/compliance/pack" className="text-sm font-medium text-signal hover:text-signal-hover">
          <span aria-hidden="true">← </span>All documents
        </Link>
        <PrintButton />
      </div>

      <EarlierEditionNote edition={edition} currentHref={`/compliance/pack/${meta.code}`} />
      <DocumentView meta={meta} content={content} profile={gate.profile} edition={edition} />
    </div>
  )
}
