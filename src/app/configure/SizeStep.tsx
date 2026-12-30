'use client'

import { useId, useState, type ReactNode } from 'react'
import { familyOf, sizeLimitsFor, type DoorSpec } from '@/lib/configurator/options'
import { readMm, roomNeed, type SiteRoom } from '@/lib/configurator/checks'
import { sizePresets } from '@/lib/configurator/steps'

/**
 * The size step. A size that fits is drawn as it is typed; one that doesn't
 * says why and leaves the last good size on the picture.
 */
export function SizeStep({
  spec,
  room,
  notice,
  onSize,
  onRoom,
}: {
  spec: DoorSpec
  room: SiteRoom
  /** Shown under the clear space field when there isn't enough of it. */
  notice: ReactNode
  onSize: (size: { widthMm?: number; heightMm?: number }) => void
  onRoom: (key: string, mm: number | null) => void
}) {
  const limits = sizeLimitsFor(spec.productType)
  const need = roomNeed(spec)
  const widthName = familyOf(spec.productType) === 'fence' ? 'length' : 'width'
  return (
    <>
      <div className="dz-chips" role="group" aria-label="Common sizes">
        {sizePresets(spec.productType).map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="dz-chip"
            aria-pressed={spec.widthMm === preset.widthMm && spec.heightMm === preset.heightMm}
            onClick={() => onSize({ widthMm: preset.widthMm, heightMm: preset.heightMm })}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="dz-sizes">
        <MmField name={widthName} label={widthName === 'length' ? 'Length (mm)' : 'Width (mm)'} value={spec.widthMm} range={limits.widthMm} onValue={(widthMm) => widthMm !== null && onSize({ widthMm })} />
        <MmField name="height" label="Height (mm)" value={spec.heightMm} range={limits.heightMm} onValue={(heightMm) => heightMm !== null && onSize({ heightMm })} />
      </div>
      <p className="dz-note">A rough size is fine. Your installer measures before anything is made.</p>
      {need && (
        <div className="dz-box dz-room">
          <h3>Room to open</h3>
          <p className="dz-note">{need.help}</p>
          <MmField key={need.key} name="clear space" label={`${need.label}, if you know it`} value={room[need.key] ?? null} range={{ min: 0, max: 50000 }} onValue={(mm) => onRoom(need.key, mm)} />
          {notice}
        </div>
      )}
    </>
  )
}

function MmField({
  name,
  label,
  value,
  range,
  onValue,
}: {
  name: string
  label: string
  value: number | null
  /** With a step, a slider is offered too. */
  range: { min: number; max: number; step?: number }
  onValue: (mm: number | null) => void
}) {
  const id = useId()
  // Null while the field simply shows the design's own value.
  const [draft, setDraft] = useState<string | null>(null)
  const [left, setLeft] = useState(false)
  const optional = range.step === undefined
  const read = (raw: string) => (optional && !raw.trim() ? null : readMm(raw, range, name))
  const reading = draft === null ? null : read(draft)
  // A preset or the slider changed the size: it replaces whatever was half typed.
  const [shown, setShown] = useState(value)
  if (shown !== value) {
    setShown(value)
    if (draft !== null && !(reading?.ok && reading.mm === value) && !(value === null && reading === null)) setDraft(null)
  }
  // Half a number isn't a mistake yet, so wait until they leave the field.
  const problem = left && reading && !reading.ok ? reading : null
  const settle = (mm: number) => {
    setDraft(null)
    onValue(mm)
  }
  return (
    <div className="dz-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="dz-input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={draft ?? (value === null ? '' : String(value))}
        aria-invalid={problem ? true : undefined}
        data-bad={reading && !reading.ok ? '' : undefined}
        aria-describedby={`${id}-help`}
        onFocus={() => setLeft(false)}
        onChange={(event) => {
          const raw = event.target.value
          setDraft(raw)
          const next = read(raw)
          if (next === null) onValue(null)
          else if (next.ok) onValue(next.mm)
        }}
        onBlur={() => {
          setLeft(true)
          if (!reading || reading.ok) setDraft(null)
        }}
      />
      {range.step !== undefined && (
        <input
          className="dz-range"
          type="range"
          aria-label={`${label}, slider`}
          min={range.min}
          max={range.max}
          step={range.step}
          value={value ?? range.min}
          onChange={(event) => settle(Number(event.target.value))}
        />
      )}
      <div id={`${id}-help`}>
        {problem ? (
          <p className="dz-error" role="alert">
            {problem.error}{' '}
            {problem.suggestMm !== undefined ? (
              <button type="button" className="dz-link" onClick={() => settle(problem.suggestMm!)}>
                Use {problem.suggestMm} mm
              </button>
            ) : (
              value !== null && (
                <button type="button" className="dz-link" onClick={() => setDraft(null)}>
                  Keep {value} mm
                </button>
              )
            )}
          </p>
        ) : (
          range.step !== undefined && (
            <p className="dz-note">
              {range.min} to {range.max} mm
            </p>
          )
        )}
      </div>
    </div>
  )
}
