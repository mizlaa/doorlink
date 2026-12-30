import type { ReactNode } from 'react'
import { BusinessTop } from '@/components/business/BusinessShell'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <BusinessTop />
      {children}
    </>
  )
}
