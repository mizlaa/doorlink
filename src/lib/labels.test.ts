import { describe, expect, it } from 'vitest'
import { JobStatus } from '@prisma/client'
import { JOB_STATUS_LABELS, JOB_STATUS_TONE, jobStatus } from './labels'

const ALL = Object.values(JobStatus)

describe('jobStatus', () => {
  it('covers every status for every reader', () => {
    for (const viewer of ['business', 'customer', 'admin'] as const)
      for (const status of ALL) expect(jobStatus(status, viewer).label.length).toBeGreaterThan(0)
  })

  it('is amber only for the side whose turn it is', () => {
    expect(jobStatus('REQUESTED', 'business').tone).toBe('caution')
    expect(jobStatus('REQUESTED', 'customer').tone).toBe('neutral')
    expect(jobStatus('AWAITING_PAYMENT', 'customer').tone).toBe('caution')
    expect(jobStatus('AWAITING_PAYMENT', 'business').tone).toBe('neutral')
    expect(jobStatus('BUSINESS_COMPLETED', 'customer').tone).toBe('caution')
    expect(jobStatus('BUSINESS_COMPLETED', 'business').tone).toBe('neutral')
    // No status asks both sides to act at once.
    for (const status of ALL) {
      const turns = (['business', 'customer'] as const).filter((v) => jobStatus(status, v).tone === 'caution')
      expect(turns.length).toBeLessThan(2)
    }
  })

  it('keeps the neutral words and colours in step with the shared table', () => {
    for (const status of ALL) {
      expect(JOB_STATUS_LABELS[status]).toBe(jobStatus(status, 'admin').label)
      expect(JOB_STATUS_TONE[status]).toBe(jobStatus(status, 'admin').tone)
    }
  })
})
