import type { Metadata } from 'next'
import Link from 'next/link'
import { Role } from '@prisma/client'
import { Card, Notice, PageHeader } from '@/components/business/ui'
import { getSession } from '@/lib/auth'
import { LEGAL_CATALOGUE, legalHref } from '@/lib/legal/catalogue'
import { allSolicitorQuestions } from '@/lib/legal'
import { missingOperatorDetails } from '@/lib/legal/operator'
import { legalDate } from '@/lib/legal/date'

export const metadata: Metadata = {
  title: 'Terms, privacy and your rights',
  description: 'Doorlink’s terms, privacy policy, consumer rights and safety information.',
  alternates: { canonical: '/legal' },
}

export default async function LegalIndexPage() {
  const isAdmin = (await getSession())?.role === Role.ADMIN
  const missing = missingOperatorDetails()
  const questions = isAdmin ? allSolicitorQuestions() : []

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <PageHeader title="Terms, privacy and your rights" subtitle="Plain-language versions of how Doorlink works, and what to do if something goes wrong." />

      {isAdmin && (
        <div className="mb-6 flex flex-col gap-3">
          {missing.length > 0 && (
            <Notice tone="warn">
              <strong>To be supplied before launch:</strong> {missing.join(', ')}. Add them in <code>src/lib/legal/operator.ts</code>.
            </Notice>
          )}
          {questions.length > 0 && (
            <Notice tone="warn">
              <strong>{questions.length} questions for a solicitor.</strong> They are beside each section when you open a document. Only admins see
              them.
            </Notice>
          )}
        </div>
      )}

      <Card className="overflow-hidden !p-0">
        <ul className="divide-y divide-line">
          {LEGAL_CATALOGUE.map((doc) => (
            <li key={doc.id}>
              <Link href={legalHref(doc.id)} className="group flex items-center justify-between gap-4 px-4 py-4 hover:bg-paper sm:px-5">
                <span className="min-w-0">
                  <span className="block font-medium text-graphite group-hover:text-signal">{doc.title}</span>
                  <span className="mt-0.5 block text-sm text-graphite-soft">{doc.description}</span>
                  <span className="mt-1 block text-micro text-zinc-deep">
                    Version {doc.version}, {legalDate(doc.effectiveDate)}
                  </span>
                </span>
                <span aria-hidden="true" className="text-signal">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
