'use client'

import Link from 'next/link'
import { useState } from 'react'
import { fittingQuestions, roomNeed, ruleProductFor, type SiteRoom } from '@/lib/configurator/checks'
import { familyOf, PRODUCT_TYPES, specColourHex, type DoorSpec } from '@/lib/configurator/options'
import { metres, reviewGroups, STEP_LABELS, type StepId } from '@/lib/configurator/steps'
import { DoorlinkLogo } from '@/components/brand/DoorlinkLogo'
import { locationLabel, type CustomerLocation } from '@/lib/location'

export const STYLE_NOTE = 'Generic Doorlink styles, not a specific manufacturer’s product. Your installer confirms the nearest match at the measure.'

/** The clear space they measured, when the gate as it now opens needs it. */
function roomRow(spec: DoorSpec, room: SiteRoom): { label: string; value: string } | null {
  const need = roomNeed(spec)
  const have = need ? room[need.key] : undefined
  return need && have !== undefined ? { label: 'Clear space', value: `${have} mm measured, ${need.needMm} mm needed` } : null
}

export function ReviewStep({
  spec,
  room,
  location,
  shareUrl,
  onStep,
  onSave,
}: {
  spec: DoorSpec
  room: SiteRoom
  location: CustomerLocation | null
  shareUrl: () => string
  onStep: (step: StepId) => void
  onSave: () => void
}) {
  const [copied, setCopied] = useState<string | null>(null)
  const clear = roomRow(spec, room)
  const type = PRODUCT_TYPES.find((t) => t.id === spec.productType)?.label.toLowerCase() ?? ''
  const product = ruleProductFor(spec.productType)
  const rules = `/rules?product=${product}${location?.state ? `&state=${location.state}` : ''}`

  const copy = async () => {
    const url = shareUrl()
    try {
      await navigator.clipboard.writeText(url)
      setCopied('Link copied.')
    } catch {
      // No clipboard permission: show the link so it can be copied by hand.
      setCopied(url)
    }
  }

  return (
    <>
      <dl className="dz-review">
        {reviewGroups(spec).map((group) => (
          <div key={group.step} className="dz-review-group">
            <div>
              {[...group.rows, ...(group.step === 'size' && clear ? [clear] : [])].map((row) => (
                <div key={row.label} className="dz-review-row">
                  <dt>{row.label}</dt>
                  <dd>
                    {row.label === 'Colour' && <span className="dz-dot" style={{ backgroundColor: specColourHex(spec) }} aria-hidden="true" />}
                    {row.value}
                  </dd>
                </div>
              ))}
            </div>
            <button type="button" className="dz-link" onClick={() => onStep(group.step)}>
              Change<span className="sr-only"> {STEP_LABELS[group.step].toLowerCase()}</span>
            </button>
          </div>
        ))}
      </dl>

      <div className="dz-export">
        <button type="button" className="dz-chip" onClick={() => window.print()}>
          Print or save as PDF
        </button>
        <button type="button" className="dz-chip" onClick={copy}>
          Copy link
        </button>
        <button type="button" className="dz-chip" onClick={onSave}>
          Save
        </button>
      </div>
      <p className="dz-note dz-copied" role="status">
        {copied}
      </p>

      <section className="dz-panel-section">
        <h3 className="dz-row-title">To check on site</h3>
        <p className="dz-note">Your installer looks at these before confirming a price. It helps to know the answers.</p>
        <ul className="dz-asks">
          {fittingQuestions(spec).map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
        <Link className="dz-link dz-rules" href={rules} target="_blank">
          Rules for {product === 'garage-door' ? 'garage doors' : `${type}s`}
          {location?.state ? ` in ${location.state}` : ''}
          <span className="sr-only"> (opens in a new tab)</span>
        </Link>
      </section>
    </>
  )
}

/** The design on paper. Hidden on screen; the only thing that prints. */
export function PrintSheet({ spec, room, location, picture }: { spec: DoorSpec; room: SiteRoom; location: CustomerLocation | null; picture: string | null }) {
  const clear = roomRow(spec, room)
  return (
    <section className="dz-print" aria-hidden="true">
      <header>
        <DoorlinkLogo />
        <span>{location ? locationLabel(location) : ''}</span>
      </header>
      <p className="dz-print-title">{PRODUCT_TYPES.find((t) => t.id === spec.productType)?.label}
        {familyOf(spec.productType) === 'garage' ? ' garage door' : ''}, {metres(spec.widthMm)} × {metres(spec.heightMm)} m</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- a picture of the viewer, already in memory */}
      {picture && <img src={picture} alt="" />}
      <dl>
        {[...reviewGroups(spec).flatMap((group) => group.rows), ...(clear ? [clear] : [])].map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <h2>To check on site</h2>
      <ul>
        {fittingQuestions(spec).map((question) => (
          <li key={question}>{question}</li>
        ))}
      </ul>
      <p>{STYLE_NOTE}</p>
    </section>
  )
}
