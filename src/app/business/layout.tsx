import type { ReactNode } from 'react'
import { BusinessShell } from '@/components/business/BusinessShell'

/**
 * The business area: requests, calendar, jobs, customers, invoices, stock,
 * reports, team and settings. The navigation shows what this person's role
 * can use; each page checks access itself.
 */
export default function BusinessLayout({ children }: { children: ReactNode }) {
  return <BusinessShell>{children}</BusinessShell>
}
