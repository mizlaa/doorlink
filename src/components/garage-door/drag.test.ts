import { describe, expect, it } from 'vitest'
import { MotionDrive } from '@/lib/motion/drive'
import { dragPosition, settleAfterDrag } from './drag'

describe('dragging the hero door', () => {
  it('follows the finger and never leaves the opening', () => {
    expect(dragPosition(0, 100, 400)).toBeCloseTo(0.25)
    expect(dragPosition(1, -100, 400)).toBeCloseTo(0.75)
    expect(dragPosition(0, 900, 400)).toBe(1)
    expect(dragPosition(0, -50, 400)).toBe(0)
  })

  it('carries on the way it was moved, or goes back after a small nudge', () => {
    expect(settleAfterDrag(0, 0.3)).toBe('open')
    expect(settleAfterDrag(0, 0.1)).toBe('close')
    expect(settleAfterDrag(1, 0.7)).toBe('close')
    expect(settleAfterDrag(1, 0.9)).toBe('open')
  })

  it('hands back to the drive, which finishes the run and still obeys Stop', () => {
    const drive = new MotionDrive()
    drive.jumpTo(0.4)
    drive.open()
    drive.tick(0.5)
    drive.stop()
    drive.tick(1)
    expect(drive.status).toBe('stopped')
    expect(drive.position).toBeGreaterThan(0.4)
    drive.close()
    drive.tick(10)
    expect(drive.status).toBe('closed')
  })
})
