'use client'

import { useId, useState } from 'react'
import { cn } from '@/lib/utils'
import type { MotionDrive, MotionSnapshot } from '@/lib/motion/drive'
import type { MotionProfile } from '@/lib/motion/profile'
import { useDriveSnapshot } from './useDrive'
import './remote.css'

/**
 * The handset for a preview: Open, Stop and Close, wired to the simulated
 * drive that moves the 3D model (lib/motion/drive). It says it is a preview
 * wherever it appears, because it is not connected to anyone's motor.
 *
 *  - `full` is the handset with its settings, under the viewer;
 *  - `bar` is the keys and status alone, laid over a full-screen view.
 */
export function RemoteControl({
  drive,
  profile,
  onAddMotor,
  variant = 'full',
  className,
}: {
  drive: MotionDrive
  profile: MotionProfile
  onAddMotor?: () => void
  variant?: 'full' | 'bar'
  className?: string
}) {
  const state = useDriveSnapshot(drive)
  const [showSettings, setShowSettings] = useState(false)
  const settingsId = useId()
  const { noun } = profile
  const partHere =
    profile.partPosition !== null && !state.moving && state.percent === Math.round(profile.partPosition * 100)

  return (
    <section
      className={cn('rc', variant === 'bar' && 'rc-bar', className)}
      data-status={state.status}
      data-power={state.power ? 'on' : 'off'}
      data-blocked={state.beamBlocked ? '' : undefined}
      aria-label={`Preview remote for the ${noun}`}
    >
      <div className="rc-main">
        <div className="rc-readout">
          <p className="rc-status">
            <span className="rc-led" aria-hidden="true" />
            <strong>{statusWord(state, profile)}</strong>
            <span className="rc-percent">{state.percent}% open</span>
          </p>
          <div
            className="rc-track"
            role="progressbar"
            aria-label={`How far open the ${noun} is`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={state.percent}
          >
            <span style={{ transform: `scaleX(${state.percent / 100})` }} />
          </div>
          <p className="rc-message" role="status">
            {state.autoCloseIn !== null
              ? `Closing by itself in ${state.autoCloseIn} s`
              : messageFor(state, profile)}
          </p>
        </div>

        <div className="rc-keys" role="group" aria-label="Remote buttons">
          <Key
            label={profile.openLabel}
            hint={`Open the ${noun}`}
            active={state.status === 'opening'}
            onPress={drive.open}
          >
            <path d="M12 6l8 11H4z" />
          </Key>
          <Key label="Stop" hint={`Stop the ${noun}`} stop onPress={drive.stop}>
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </Key>
          <Key
            label={profile.closeLabel}
            hint={`Close the ${noun}`}
            active={state.status === 'closing'}
            onPress={drive.close}
          >
            <path d="M12 18l8-11H4z" />
          </Key>
        </div>
      </div>

      {variant === 'full' && (
        <>
          <div className="rc-foot">
            <p>
              {profile.handNote ? (
                <>
                  {profile.handNote}{' '}
                  {profile.addMotor && onAddMotor && (
                    <button type="button" className="rc-link" onClick={onAddMotor}>
                      {profile.addMotor.label}
                    </button>
                  )}
                </>
              ) : (
                'Preview only. Not connected to a real motor.'
              )}
            </p>
            <button
              type="button"
              className="rc-link rc-more"
              aria-expanded={showSettings}
              aria-controls={settingsId}
              onClick={() => setShowSettings((v) => !v)}
            >
              {showSettings ? 'Fewer controls' : 'More controls'}
            </button>
          </div>

          <div className="rc-settings" id={settingsId} data-open={showSettings ? '' : undefined}>
            {profile.partLabel && (
              <Row label="Part open">
                <button type="button" className="rc-chip" aria-pressed={partHere} onClick={drive.part}>
                  {profile.partLabel}
                </button>
              </Row>
            )}
            <Row label="Pace">
              <Choice pressed={state.pace === 'quick'} onClick={() => drive.setPace('quick')}>
                Quick
              </Choice>
              <Choice pressed={state.pace === 'real'} onClick={() => drive.setPace('real')}>
                True to life
              </Choice>
            </Row>
            {profile.powered && (
              <>
                <Row label="Close by itself">
                  {[0, 5, 15].map((s) => (
                    <Choice
                      key={s}
                      pressed={state.autoCloseSeconds === s}
                      onClick={() => drive.setAutoClose(s)}
                    >
                      {s === 0 ? 'Off' : `${s} s`}
                    </Choice>
                  ))}
                </Row>
                <Row label="Safety beam">
                  <Choice pressed={state.beamBlocked} onClick={() => drive.setBeamBlocked(!state.beamBlocked)}>
                    {state.beamBlocked ? 'Clear the way' : 'Put something in the way'}
                  </Choice>
                </Row>
                <Row label="Motor power">
                  <button
                    type="button"
                    role="switch"
                    className="rc-switch"
                    aria-checked={state.power}
                    aria-label="Motor power"
                    onClick={() => drive.setPower(!state.power)}
                  >
                    <span />
                  </button>
                </Row>
                <p className="rc-fine">
                  Shows how a drive with a safety beam usually behaves. A real one depends on the motor, its
                  sensors and how it is set up.
                </p>
              </>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function statusWord(state: MotionSnapshot, profile: MotionProfile): string {
  if (!state.power) return 'Power off'
  switch (state.status) {
    case 'opening':
      return profile.openingWord
    case 'closing':
      return profile.closingWord
    case 'open':
      return 'Open'
    case 'closed':
      return 'Closed'
    default:
      return 'Stopped'
  }
}

/** The message line adds to the status rather than repeating it. */
function messageFor(state: MotionSnapshot, profile: MotionProfile): string {
  const plain = ['Ready', 'Open', 'Closed', 'Opening', 'Closing', 'Stopped', 'Power off', 'Power on']
  if (!plain.includes(state.message)) return state.message
  if (!state.power) return 'Switch the power on to use the remote'
  if (state.moving) return 'Press Stop at any time'
  if (state.status === 'closed') return `Press Open to see the ${profile.noun} move`
  if (state.status === 'open') return `Press Close to shut the ${profile.noun}`
  return 'Press Open or Close to carry on'
}

function Key({
  label,
  hint,
  active = false,
  stop = false,
  onPress,
  children,
}: {
  label: string
  hint: string
  active?: boolean
  stop?: boolean
  onPress: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className={cn('rc-key', stop && 'is-stop')}
      data-active={active ? '' : undefined}
      aria-label={hint}
      onClick={onPress}
    >
      <span className="rc-cap">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          {children}
        </svg>
      </span>
      <span className="rc-key-label" aria-hidden="true">
        {label}
      </span>
    </button>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rc-row" role="group" aria-label={label}>
      <span className="rc-row-label" aria-hidden="true">
        {label}
      </span>
      <span className="rc-row-options">{children}</span>
    </div>
  )
}

function Choice({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button type="button" className="rc-chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  )
}
