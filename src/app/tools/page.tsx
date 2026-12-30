import type { Metadata } from 'next'
import { PageHeader } from '@/components/business/ui'
import { Page } from '@/components/customer/Page'
import { TaskTile } from '@/components/ui/TaskTile'
import { CalculatorIcon, ComplianceIcon, DoorIcon, HelpIcon, IdentifyIcon, ManualIcon } from '@/components/ui/TaskIcons'

export const metadata: Metadata = {
  title: 'Tools',
  description: 'Spring calculator, door designer, door identifier and compliance pack for door and gate work.',
  alternates: { canonical: '/tools' },
}

// One place for the tools, so each new one is an entry here instead of
// another item in the header.
const TOOLS = [
  { href: '/tools/spring-calculator', title: 'Spring calculator', hint: 'Size a spring', icon: <CalculatorIcon /> },
  { href: '/configure', title: 'Design yours', hint: 'See it on a house', icon: <DoorIcon /> },
  { href: '/find', title: 'Find your product', hint: 'Match a make and model', icon: <IdentifyIcon /> },
  { href: '/compliance', title: 'Compliance pack', hint: 'Safety documents', icon: <ComplianceIcon /> },
  { href: '/rules', title: 'Rules and approvals', hint: 'What to check in your state', icon: <ManualIcon /> },
  { href: '/find/unknown', title: 'Not sure?', hint: 'Two quick questions', icon: <HelpIcon /> },
]

export default function ToolsPage() {
  return (
    <Page>
      <PageHeader title="Tools" subtitle="Quick jobs for doors, gates, fences and shutters." />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <li key={tool.href}>
            <TaskTile href={tool.href} icon={tool.icon} title={tool.title} hint={tool.hint} />
          </li>
        ))}
      </ul>
    </Page>
  )
}
