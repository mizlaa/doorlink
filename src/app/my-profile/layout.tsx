import type { ReactNode } from 'react'
import { BusinessShell } from '@/components/business/BusinessShell'

export default function Layout({ children }: { children: ReactNode }) {
  return <BusinessShell own>{children}</BusinessShell>
}
