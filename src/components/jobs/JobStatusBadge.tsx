import type { JobStatus } from '@prisma/client'
import { Badge } from '@/components/ui/Badge'
import { jobStatus, type JobStatusViewer } from '@/lib/labels'

/** A job's status for whoever is reading: the one way a status is drawn on every screen. */
export function JobStatusBadge({
  status,
  viewer,
  className,
}: {
  status: JobStatus
  viewer: JobStatusViewer
  className?: string
}) {
  const { label, tone } = jobStatus(status, viewer)
  return (
    <Badge tone={tone} className={className}>
      {label}
    </Badge>
  )
}
