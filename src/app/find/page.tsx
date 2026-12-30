import type { Metadata } from 'next'
import { FinderCascade } from '@/components/finder/FinderCascade'
import { PageHeader } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { Panel, PanelBody } from '@/components/ui/Panel'

export const metadata: Metadata = {
  title: 'Find your part',
  description: 'Work through category, manufacturer, and model to identify your garage door, motor, or lock.',
  alternates: { canonical: '/find' },
}

export default function FindPage() {
  return (
    <Page width="reading">
      <PageHeader title="Find your product" subtitle="Pick the type, then the make and model." />
      <Panel>
        <PanelBody>
          <FinderCascade />
        </PanelBody>
      </Panel>
    </Page>
  )
}
