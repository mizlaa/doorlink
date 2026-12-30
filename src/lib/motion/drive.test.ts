import { describe, expect, it, vi } from 'vitest'
import { MotionDrive, QUICK_SECONDS, REVERSE_PAUSE } from './drive'
import { leafPosition } from './leaves'

const run = (drive: MotionDrive, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) drive.tick(1 / 60)
}

describe('MotionDrive', () => {
  it('opens fully and closes fully, reporting each stage', () => {
    const d = new MotionDrive()
    expect(d.getSnapshot()).toMatchObject({ status: 'closed', percent: 0, moving: false })
    d.open()
    expect(d.getSnapshot().status).toBe('opening')
    run(d, 1)
    expect(d.position).toBeGreaterThan(0)
    expect(d.position).toBeLessThan(1)
    run(d, QUICK_SECONDS * 2)
    expect(d.getSnapshot()).toMatchObject({ status: 'open', percent: 100, moving: false, message: 'Open' })
    d.close()
    expect(d.getSnapshot().status).toBe('closing')
    run(d, QUICK_SECONDS * 2)
    expect(d.getSnapshot()).toMatchObject({ status: 'closed', percent: 0, message: 'Closed' })
  })

  it('never moves backwards or past the end during a run', () => {
    const d = new MotionDrive()
    d.open()
    let before = 0
    for (let i = 0; i < 900; i++) {
      d.tick(1 / 60)
      expect(d.position).toBeGreaterThanOrEqual(before)
      expect(d.position).toBeLessThanOrEqual(1)
      before = d.position
    }
    expect(d.position).toBe(1)
  })

  it('takes roughly its stated time at a true-to-life pace', () => {
    const d = new MotionDrive({ realSeconds: 20 })
    d.setPace('real')
    d.open()
    run(d, 18)
    expect(d.getSnapshot().status).toBe('opening')
    run(d, 6)
    expect(d.getSnapshot().status).toBe('open')
  })

  it('stops part way and holds there', () => {
    const d = new MotionDrive()
    d.open()
    run(d, 2)
    d.stop()
    run(d, 1)
    const held = d.position
    expect(d.getSnapshot()).toMatchObject({ status: 'stopped', moving: false })
    run(d, 3)
    expect(d.position).toBe(held)
    d.open()
    run(d, 10)
    expect(d.position).toBe(1)
  })

  it('stops and settles before reversing when told to go the other way', () => {
    const d = new MotionDrive()
    d.open()
    run(d, 2)
    d.close()
    expect(d.getSnapshot()).toMatchObject({ reversing: true, message: 'Stopping, then closing' })
    let rested = 0
    let previous = d.position
    for (let i = 0; i < 120; i++) {
      d.tick(1 / 60)
      if (d.position === previous) rested += 1 / 60
      previous = d.position
    }
    expect(rested).toBeGreaterThan(REVERSE_PAUSE * 0.8)
    expect(d.getSnapshot().status).toBe('closing')
    run(d, 10)
    expect(d.position).toBe(0)
  })

  it('ignores a repeat of the command already running', () => {
    const d = new MotionDrive()
    d.open()
    run(d, 1.5)
    const at = d.position
    d.open()
    expect(d.getSnapshot().reversing).toBe(false)
    d.tick(1 / 60)
    expect(d.position).toBeGreaterThan(at)
  })

  it('lets Stop cancel a pending reversal', () => {
    const d = new MotionDrive()
    d.open()
    run(d, 2)
    d.close()
    d.stop()
    run(d, 3)
    expect(d.getSnapshot()).toMatchObject({ status: 'stopped', reversing: false })
  })

  it('opens again when something breaks the beam while closing', () => {
    const d = new MotionDrive({}, 1)
    d.close()
    run(d, 1.5)
    d.setBeamBlocked(true)
    const at = d.position
    run(d, 0.5)
    expect(at - d.position).toBeLessThan(0.08)
    run(d, 10)
    expect(d.getSnapshot()).toMatchObject({ status: 'open', beamBlocked: true })
    d.close()
    run(d, 3)
    expect(d.position).toBe(1)
    d.setBeamBlocked(false)
    d.close()
    run(d, 10)
    expect(d.position).toBe(0)
  })

  it('does not start a queued close into a beam that was broken while it settled', () => {
    const d = new MotionDrive()
    d.open()
    run(d, 2)
    d.close()
    d.tick(0.05)
    d.setBeamBlocked(true)
    run(d, 10)
    expect(d.getSnapshot().status).toBe('open')
  })

  it('carries on opening when the beam is broken', () => {
    const d = new MotionDrive()
    d.open()
    run(d, 1)
    d.setBeamBlocked(true)
    run(d, 10)
    expect(d.position).toBe(1)
  })

  it('closes by itself once the time is up, and waits for a clear beam', () => {
    const d = new MotionDrive()
    d.setAutoClose(5)
    expect(d.getSnapshot().autoCloseIn).toBeNull()
    d.open()
    run(d, 7)
    expect(d.getSnapshot().autoCloseIn).not.toBeNull()
    d.setBeamBlocked(true)
    run(d, 20)
    expect(d.position).toBe(1)
    d.setBeamBlocked(false)
    expect(d.getSnapshot().autoCloseIn).toBe(5)
    run(d, 14)
    expect(d.getSnapshot().status).toBe('closed')
  })

  it('does not close by itself after Stop is pressed', () => {
    const d = new MotionDrive({}, 1)
    d.setAutoClose(5)
    expect(d.getSnapshot().autoCloseIn).toBe(5)
    d.stop()
    run(d, 20)
    expect(d.position).toBe(1)
  })

  it('stops when the power goes off and refuses commands until it is back', () => {
    const d = new MotionDrive()
    d.open()
    run(d, 2)
    d.setPower(false)
    run(d, 1)
    const at = d.position
    d.open()
    run(d, 3)
    expect(d.position).toBe(at)
    expect(d.getSnapshot().message).toMatch(/Power is off/)
    d.setPower(true)
    d.open()
    run(d, 10)
    expect(d.position).toBe(1)
  })

  it('goes to part open from either side', () => {
    const d = new MotionDrive({ partPosition: 0.25 })
    d.part()
    run(d, 8)
    expect(d.position).toBe(0.25)
    d.open()
    run(d, 8)
    d.part()
    run(d, 8)
    expect(d.getSnapshot()).toMatchObject({ status: 'stopped', percent: 25, message: 'Part open' })
  })

  it('turns timed closing off for a hand-operated design', () => {
    const d = new MotionDrive({}, 1)
    d.setAutoClose(5)
    d.configure({ powered: false })
    run(d, 20)
    expect(d.position).toBe(1)
  })

  it('tells listeners only when something they can see changes', () => {
    const d = new MotionDrive()
    const seen = vi.fn()
    d.subscribe(seen)
    d.tick(1)
    expect(seen).not.toHaveBeenCalled()
    d.open()
    run(d, 10)
    expect(seen.mock.calls.length).toBeLessThan(110)
  })
})

describe('leafPosition', () => {
  it('starts both shut, ends both open, and lets the first leaf lead', () => {
    expect([leafPosition(0, 'first'), leafPosition(0, 'second')]).toEqual([0, 0])
    expect([leafPosition(1, 'first'), leafPosition(1, 'second')]).toEqual([1, 1])
    expect(leafPosition(0.08, 'first')).toBeGreaterThan(0)
    expect(leafPosition(0.08, 'second')).toBe(0)
  })
})
