import type { Metadata } from 'next'
import type { DataSource } from '@prisma/client'
import { PageHeader } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { SourceBadge } from '@/components/ui/SourceBadge'

export const metadata: Metadata = {
  title: 'Data sources',
  description: "How Doorlink labels where every catalogue record comes from, and what each label means.",
  alternates: { canonical: '/data-sources' },
}

const SOURCES: { source: DataSource; description: string }[] = [
  {
    source: 'MANUFACTURER_VERIFIED',
    description: 'From the manufacturer, and checked against their own documents.',
  },
  {
    source: 'ADMIN_VERIFIED',
    description: 'Checked by Doorlink against the original source.',
  },
  {
    source: 'COMMUNITY_SUBMITTED',
    description: 'Sent in by a technician or supplier. Not checked yet.',
  },
  {
    source: 'IMPORTED',
    description: 'Added in bulk. Not checked yet.',
  },
  {
    source: 'DEMO',
    description: 'A made-up example. Not a real brand, model or manual.',
  },
]

export default function DataSourcesPage() {
  return (
    <Page width="reading">
      <PageHeader title="Where our information comes from" subtitle="Every product and manual carries one of these labels, so you know how far to trust it." />
      <ul className="divide-y divide-line rounded-lg border border-line bg-rail px-5 shadow-panel">
        {SOURCES.map((item) => (
          <li key={item.source} className="grid gap-2 py-4 sm:grid-cols-[13rem_1fr] sm:items-baseline">
            <div>
              <SourceBadge source={item.source} />
            </div>
            <p className="text-sm text-graphite-soft">{item.description}</p>
          </li>
        ))}
      </ul>
    </Page>
  )
}
