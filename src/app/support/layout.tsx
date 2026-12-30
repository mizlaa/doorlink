import type { ReactNode } from 'react'
import { Page } from '@/components/customer/Page'

/** Open to everyone: the help topics need no account. Each page under here guards what does. */
export default function SupportLayout({ children }: { children: ReactNode }) {
  return <Page width="reading">{children}</Page>
}
