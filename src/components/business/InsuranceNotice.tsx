import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { badgeIsCurrent } from '@/lib/technician'
import { Notice } from './ui'

/** Tells a verified installer their badge is hidden because the insurance on file has run out. */
export async function InsuranceNotice({ userId }: { userId: string }) {
  const profile = await prisma.technicianProfile.findUnique({
    where: { userId },
    select: { verified: true, insuranceExpiresAt: true },
  })
  if (!profile?.verified || badgeIsCurrent(profile)) return null
  const expired = profile.insuranceExpiresAt!.toLocaleDateString('en-AU', { timeZone: 'UTC', dateStyle: 'long' })
  return (
    <div className="mb-6">
      <Notice tone="warn">
        <p className="font-semibold">Your insurance ran out on {expired}</p>
        <p className="mt-1">
          Customers can’t see your Verified badge until you add your new policy and Doorlink checks it.
        </p>
        <Link
          href="/my-profile#insurance"
          className="inline-flex min-h-11 items-center font-medium text-signal hover:text-signal-hover"
        >
          Update your insurance
        </Link>
      </Notice>
    </div>
  )
}
