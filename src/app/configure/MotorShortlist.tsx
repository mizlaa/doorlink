import Link from 'next/link'
import type { MotorCandidate } from '@/lib/motors/specs'
import { recommendMotors } from '@/lib/motors/specs'
import { estimateFor, requirementFor, roughKg } from '@/lib/configurator/estimate'
import type { OpenerCandidate } from '@/lib/configurator/openers'
import { familyOf, optionLabel, type DoorSpec } from '@/lib/configurator/options'

type Row = { id: string; name: string; detail: string; caveat?: string }

/**
 * The motors whose published ratings cover the design, best fit first.
 *
 * It states the estimate it matched against, so the customer and the
 * installer can see *why* a motor is on the list — and why a heavier
 * material or a longer leaf takes one off it. A garage door's weight isn't
 * estimated, so its openers are listed with their rating, not matched to it.
 */
export function MotorShortlist({ spec, motors, openers }: { spec: DoorSpec; motors: MotorCandidate[]; openers: OpenerCandidate[] }) {
  const family = familyOf(spec.productType)
  const facts: string[] = []
  let rows: Row[] = []
  let note = 'Estimated weight, matched to published ratings. Your installer confirms on site.'

  if (family === 'garage') {
    if (spec.opener === 'none') return null
    rows = openers
      .filter((opener) => opener.drive === spec.opener)
      .slice(0, 5)
      .map((opener) => ({ id: opener.id, name: opener.name, detail: `Rated for doors up to ${opener.maxDoorKg} kg` }))
    note = 'Your installer checks the rating against your door’s weight.'
    if (rows.length === 0)
      return (
        <div className="dz-box">
          <h3>Matching openers</h3>
          <p className="dz-note">
            We don’t have {optionLabel('opener', spec.opener).toLowerCase()} ratings in our catalogue yet. Your installer will suggest an opener to suit the
            door’s weight.
          </p>
        </div>
      )
  } else {
    const requirement = requirementFor(spec)
    const estimate = estimateFor(spec)
    if (!requirement || !estimate || motors.length === 0)
      return (
        <div className="dz-box">
          <h3>Matching motors</h3>
          <p className="dz-note">Your installer will suggest a motor to suit the size and weight.</p>
        </div>
      )
    if (family === 'shutter') {
      facts.push(`Curtain ${roughKg(estimate.totalKg)}`, `needs ${Math.ceil(estimate.torqueNm ?? 0)} Nm or more`)
    } else {
      facts.push(`Gate ${roughKg(estimate.totalKg)}`)
      if (spec.productType === 'swing-gate' && spec.leaves === '2') facts.push(`each leaf ${estimate.leafLengthM.toFixed(1)} m, ${roughKg(estimate.leafKg)}`)
    }
    const brand = spec.motorBrand === 'any' ? undefined : spec.motorBrand
    rows = recommendMotors(requirement, motors, { brand, limit: 5 }).map((match) => ({
      id: match.motor.id,
      name: `${match.motor.manufacturer} ${match.motor.modelCode}`,
      detail: `Rated ${match.rating}${match.motor.supply ? ` · ${match.motor.supply}` : ''}`,
      caveat: match.caveat?.replace(' — ', '. ').replace('confirm', 'Confirm'),
    }))
  }

  return (
    <div className="dz-box">
      <h3>{family === 'garage' ? 'Matching openers' : 'Matching motors'}</h3>
      {facts.length > 0 && <p className="dz-note">{facts.join(' · ')}</p>}
      {rows.length === 0 ? (
        <p className="dz-note">None in our catalogue for this mix.</p>
      ) : (
        <ul className="dz-motors">
          {rows.map((row) => (
            <li key={row.id}>
              {/* A new tab, so looking up a motor never costs them the design. */}
              <Link href={`/model/${row.id}`} target="_blank">
                <span>
                  <b>{row.name}</b>
                  <small>{row.detail}</small>
                  {row.caveat && <small className="dz-caution">{row.caveat}</small>}
                </span>
                <span className="sr-only">Opens in a new tab</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="dz-note">{note}</p>
    </div>
  )
}
