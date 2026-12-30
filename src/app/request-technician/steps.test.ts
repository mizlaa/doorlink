import { describe, expect, it } from 'vitest'
import { JOB_STEPS, stepOfField } from './steps'

describe('stepOfField', () => {
  it('opens the step the refused answer is on', () => {
    expect(JOB_STEPS[stepOfField('message')]).toBe('The job')
    expect(JOB_STEPS[stepOfField('budgetMax')]).toBe('Where and when')
    expect(JOB_STEPS[stepOfField('email')]).toBe('Your details')
    expect(stepOfField('unknown')).toBe(2)
  })
})
