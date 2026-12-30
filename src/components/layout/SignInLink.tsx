'use client'

import type { ComponentProps } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { NavigationLink as Link } from '@/components/ui/NavigationLink'
import { signInPath } from '@/lib/safe-next'

/** Sign in, then come back to this same page: a design or a search is still there afterwards. */
export function SignInLink(props: Omit<ComponentProps<typeof Link>, 'href'>) {
  const pathname = usePathname()
  const search = useSearchParams().toString()
  return <Link href={signInPath(search ? `${pathname}?${search}` : pathname)} {...props} />
}
