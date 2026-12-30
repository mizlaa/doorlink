/**
 * The simulated motor behind every "press the remote" preview.
 *
 * This is the control logic of a garage door, gate or shutter drive with
 * nothing attached to it: commands go in, a position comes out, and the 3D
 * scene draws that position. It never talks to real equipment.
 *
 * The rules a real control board follows are the point of having it:
 *  - one movement at a time: a command against the current direction stops the
 *    motor, waits for it to settle, then reverses;
 *  - Stop always wins, from any state;
 *  - something in the beam while closing stops the drive and opens it again,
 *    and it will not close until the beam is clear;
 *  - timed closing waits for a clear beam and restarts its count.
 *
 * No React and no three.js here, so it can be tested on its own.
 */

export type MotionStatus = 'closed' | 'opening' | 'open' | 'closing' | 'stopped'

export interface MotionSettings {
  /** Seconds for a full run at a true-to-life pace. */
  realSeconds: number
  /** Whether the design has a motor. Without one, commands move it by hand. */
  powered: boolean
  /** Resting place for "part open" (0–1), or null when the product has none. */
  partPosition: number | null
}

export interface MotionSnapshot {
  status: MotionStatus
  /** 0 closed – 100 open. */
  percent: number
  moving: boolean
  /** Waiting to reverse after a command against the current movement. */
  reversing: boolean
  power: boolean
  beamBlocked: boolean
  /** 0 = off. */
  autoCloseSeconds: number
  /** Whole seconds until timed closing starts, or null when not counting. */
  autoCloseIn: number | null
  pace: Pace
  /** What just happened, in plain words. */
  message: string
}

export type Pace = 'quick' | 'real'
type Command = 'open' | 'close' | 'part'

/** A full run at the quick preview pace. */
export const QUICK_SECONDS = 4.5
/** The pause before a drive changes direction. */
export const REVERSE_PAUSE = 0.4
const EPSILON = 1e-4
/** Longest step taken at once, so a background tab doesn't jump the door. */
const MAX_STEP = 0.1

const DEFAULTS: MotionSettings = { realSeconds: 14, powered: true, partPosition: null }

export class MotionDrive {
  /** 0 = closed, 1 = fully open. Read every frame by the scene. */
  position = 0

  private settings: MotionSettings
  private velocity = 0
  private target: number | null = null
  private halting = false
  private queued: Command | null = null
  private settle = 0
  private power = true
  private beamBlocked = false
  private autoCloseSeconds = 0
  private countdown: number | null = null
  private pace: Pace = 'quick'
  private message = 'Ready'
  private listeners = new Set<() => void>()
  private cached: MotionSnapshot
  private raf = 0
  private last = 0

  constructor(settings: Partial<MotionSettings> = {}, position = 0) {
    this.settings = { ...DEFAULTS, ...settings }
    this.position = position
    this.cached = this.build()
  }

  // ------------------------------------------------------------ store

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    this.wake()
    return () => {
      this.listeners.delete(listener)
      if (this.listeners.size === 0) this.sleep()
    }
  }

  getSnapshot = (): MotionSnapshot => this.cached

  get status(): MotionStatus {
    if (this.target !== null && !this.halting) return this.target > this.position ? 'opening' : 'closing'
    if (this.velocity !== 0) return this.velocity > 0 ? 'opening' : 'closing'
    if (this.position <= EPSILON) return 'closed'
    if (this.position >= 1 - EPSILON) return 'open'
    return 'stopped'
  }

  // --------------------------------------------------------- commands

  open = () => this.command('open')
  close = () => this.command('close')
  part = () => this.settings.partPosition !== null && this.command('part')

  stop = () => {
    const wasMoving = this.isMoving() || this.queued !== null
    this.queued = null
    this.settle = 0
    this.countdown = null
    if (this.isMoving()) this.halting = true
    this.say(wasMoving ? 'Stopped' : 'Already stopped')
  }

  setPower = (on: boolean) => {
    if (on === this.power) return
    this.power = on
    if (!on) {
      this.queued = null
      this.settle = 0
      this.countdown = null
      if (this.isMoving()) this.halting = true
    }
    this.say(on ? 'Power on' : 'Power off')
  }

  /** Something standing in (or clear of) the opening. */
  setBeamBlocked = (blocked: boolean) => {
    if (blocked === this.beamBlocked) return
    this.beamBlocked = blocked
    if (blocked && this.settings.powered && (this.status === 'closing' || this.queued === 'close')) {
      this.queued = 'open'
      this.settle = REVERSE_PAUSE
      this.halting = this.isMoving()
      if (!this.halting) this.target = null
      this.say('Beam blocked: stopping, then opening')
      return
    }
    if (blocked) this.countdown = null
    else this.armAutoClose()
    this.say(blocked ? 'Beam blocked: it won’t close' : 'Beam clear')
  }

  setAutoClose = (seconds: number) => {
    this.autoCloseSeconds = Math.max(0, Math.round(seconds))
    this.countdown = null
    this.armAutoClose()
    this.say(
      this.autoCloseSeconds ? `Closes by itself after ${this.autoCloseSeconds} seconds` : 'Timed closing off'
    )
  }

  setPace = (pace: Pace) => {
    this.pace = pace
    this.emit()
  }

  /** A different product or motor. The position is kept unless told otherwise. */
  configure = (settings: Partial<MotionSettings>) => {
    this.settings = { ...this.settings, ...settings }
    if (!this.settings.powered) {
      this.autoCloseSeconds = 0
      this.countdown = null
      this.power = true
    }
    this.emit()
  }

  /** Put it somewhere at once, with no movement (a new design, a drag). */
  jumpTo = (position: number) => {
    this.position = Math.min(1, Math.max(0, position))
    this.velocity = 0
    this.target = null
    this.halting = false
    this.queued = null
    this.settle = 0
    this.countdown = null
    this.say('Ready')
  }

  // ------------------------------------------------------------- time

  /** Move on by dt seconds. Called by the drive's own clock, and by tests. */
  tick = (dt: number) => {
    for (let left = dt; left > 0; left -= MAX_STEP) this.step(Math.min(left, MAX_STEP))
    this.emit()
  }

  private step(dt: number) {
    if (this.countdown !== null) {
      this.countdown -= dt
      if (this.countdown <= 0) {
        this.countdown = null
        this.command('close', 'Closing by itself')
      }
    }

    // Settled after stopping: start the queued movement the other way.
    if (!this.isMoving() && this.queued) {
      this.settle -= dt
      if (this.settle <= 0) {
        const next = this.queued
        this.queued = null
        this.begin(next)
      }
      return
    }
    if (!this.isMoving()) return

    const seconds =
      this.pace === 'quick' ? Math.min(QUICK_SECONDS, this.settings.realSeconds) : this.settings.realSeconds
    const top = 1 / seconds
    // Soft start and soft stop take a fixed share of the run.
    const ramp = top / Math.min(1.2, seconds * 0.14)

    if (this.halting) {
      const slowed = Math.max(0, Math.abs(this.velocity) - ramp * 3 * dt)
      this.velocity = Math.sign(this.velocity) * slowed
      this.position = Math.min(1, Math.max(0, this.position + this.velocity * dt))
      if (slowed === 0 || this.position === 0 || this.position === 1) {
        this.velocity = 0
        this.target = null
        this.halting = false
      }
      return
    }

    const target = this.target as number
    const left = Math.abs(target - this.position)
    const direction = Math.sign(target - this.position)
    const braking = Math.sqrt(2 * ramp * left)
    const speed = Math.max(top * 0.06, Math.min(top, Math.abs(this.velocity) + ramp * dt, braking))
    this.velocity = direction * speed
    if (speed * dt >= left - EPSILON) {
      this.position = target
      this.velocity = 0
      this.target = null
      this.say(target === 0 ? 'Closed' : target === 1 ? 'Open' : 'Part open')
      if (target > 0) this.armAutoClose()
      return
    }
    this.position += this.velocity * dt
  }

  // --------------------------------------------------------- internals

  private isMoving() {
    return this.target !== null || this.velocity !== 0
  }

  private targetFor(command: Command): number {
    return command === 'open' ? 1 : command === 'close' ? 0 : (this.settings.partPosition ?? 1)
  }

  private command(command: Command, message?: string) {
    if (this.settings.powered && !this.power) return this.say('Power is off. Switch it on first.')
    const target = this.targetFor(command)
    const towards = Math.sign(target - this.position)
    if (towards < 0 && this.beamBlocked && this.settings.powered) {
      return this.say('Beam blocked: clear it before closing')
    }
    this.countdown = null
    if (this.isMoving()) {
      const heading = Math.sign(this.velocity || (this.target as number) - this.position)
      if (!this.halting && heading === towards && this.queued === null) {
        this.target = target
        return this.say(message ?? (towards > 0 ? 'Opening' : 'Closing'))
      }
      this.queued = command
      this.settle = REVERSE_PAUSE
      this.halting = true
      return this.say(towards > 0 ? 'Stopping, then opening' : 'Stopping, then closing')
    }
    this.queued = null
    if (Math.abs(target - this.position) <= EPSILON) {
      if (target > 0) this.armAutoClose()
      return this.say(target === 0 ? 'Already closed' : target === 1 ? 'Already open' : 'Already part open')
    }
    this.begin(command, message)
  }

  private begin(command: Command, message?: string) {
    const target = this.targetFor(command)
    if (Math.abs(target - this.position) <= EPSILON) return
    if (target < this.position && this.beamBlocked && this.settings.powered)
      return this.say('Beam blocked: clear it before closing')
    this.target = target
    this.halting = false
    this.say(message ?? (target > this.position ? 'Opening' : 'Closing'))
  }

  private armAutoClose() {
    if (!this.autoCloseSeconds || !this.settings.powered || !this.power || this.beamBlocked) return
    if (this.isMoving() || this.queued || this.position <= EPSILON) return
    this.countdown = this.autoCloseSeconds
  }

  private say(message: string) {
    this.message = message
    this.emit()
  }

  private build(): MotionSnapshot {
    const status = this.status
    const raw = this.position * 100
    return {
      status,
      // Never show 0 or 100 while it is still a crack open or short of the top.
      percent: raw <= 0.01 ? 0 : raw >= 99.99 ? 100 : Math.min(99, Math.max(1, Math.round(raw))),
      moving: this.isMoving(),
      reversing: this.queued !== null,
      power: this.power,
      beamBlocked: this.beamBlocked,
      autoCloseSeconds: this.autoCloseSeconds,
      autoCloseIn: this.countdown === null ? null : Math.max(1, Math.ceil(this.countdown)),
      pace: this.pace,
      message: this.message,
    }
  }

  private emit() {
    this.flush()
    this.wake()
  }

  private flush() {
    const next = this.build()
    const before = this.cached
    if (!(Object.keys(next) as Array<keyof MotionSnapshot>).some((key) => next[key] !== before[key])) return
    this.cached = next
    this.listeners.forEach((listener) => listener())
  }

  private get active() {
    return this.isMoving() || this.queued !== null || this.countdown !== null
  }

  /** The clock runs only while something is moving, settling or counting. */
  private wake() {
    if (this.raf || !this.active || this.listeners.size === 0 || typeof requestAnimationFrame === 'undefined')
      return
    this.last = 0
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    const dt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 1 / 60
    this.last = now
    for (let left = dt; left > 0; left -= MAX_STEP) this.step(Math.min(left, MAX_STEP))
    this.flush()
    this.raf = this.active && this.listeners.size ? requestAnimationFrame(this.frame) : 0
  }

  private sleep() {
    if (this.raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.raf)
    this.raf = 0
  }
}
