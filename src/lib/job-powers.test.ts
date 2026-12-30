import { JobStatus } from '@prisma/client'
import { describe, expect, it } from 'vitest'
import { allowedTransitions, canTransition } from './marketplace'

describe('what a technician booked on a job can do', () => {
  it('is starting and finishing the work, nothing else', () => {
    const moves = Object.values(JobStatus).flatMap((from) => allowedTransitions('technician', from, { paid: true }).map((to) => [from, to]))
    expect(moves).toEqual([
      [JobStatus.SCHEDULED, JobStatus.IN_PROGRESS],
      [JobStatus.IN_PROGRESS, JobStatus.BUSINESS_COMPLETED],
    ])
  })
})

describe('cancelling a job the customer has paid for', () => {
  it('takes the owner, because it sends the money back', () => {
    expect(canTransition('worker', JobStatus.SCHEDULED, JobStatus.CANCELLED, { paid: true, mayRefund: false })).toBe(false)
    expect(canTransition('worker', JobStatus.SCHEDULED, JobStatus.CANCELLED, { paid: true, mayRefund: true })).toBe(true)
  })

  it('stays open to a manager while nothing has been paid', () => {
    expect(canTransition('worker', JobStatus.SCHEDULED, JobStatus.CANCELLED, { paid: false, mayRefund: false })).toBe(true)
  })
})
