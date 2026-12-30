'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useActionState, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  applyDoorStyle,
  DESIGNER_START_SPEC,
  DOOR_STYLES,
  doorStyleOf,
  familyOf,
  groupsFor,
  isHexColour,
  isMotorised,
  parseSpec,
  PRODUCT_FAMILIES,
  PRODUCT_TYPES,
  specColourHex,
  specColourLabel,
  type DoorSpec,
  type ProductFamily,
  type ProductType,
} from '@/lib/configurator/options'
import { checkDesign, whyNot, type Check, type SiteRoom } from '@/lib/configurator/checks'
import { parseDesign, withRoom, type Design } from '@/lib/configurator/design'
import type { OpenerCandidate } from '@/lib/configurator/openers'
import { isStepId, metres, STEP_GROUPS, STEP_LABELS, stepsFor, switchProduct, type StepId } from '@/lib/configurator/steps'
import { previewFromSpec } from '@/lib/configurator/look-v2'
import { locationLabel, type CustomerLocation } from '@/lib/location'
import type { LocalCompany } from '@/lib/pricing/local'
import { requestFromSpec } from '@/lib/pricing/products'
import type { MotorCandidate } from '@/lib/motors/specs'
import { PREVIEW_NOTE_MAX_WORDS, previewNoteWordCount } from '@/lib/configurator/preview-prompt'
import { DoorGlyph, icons, Stars } from '@/components/designer/glyphs'
import { DoorlinkLogo } from '@/components/brand/DoorlinkLogo'
import { CARD_GROUPS, OptionGlyph, ProductGlyph } from '@/components/designer/productGlyphs'
import { RigBus, type ViewMode } from '@/components/designer/scene/DesignerRig'
import { RemoteControl } from '@/components/remote/RemoteControl'
import { useDrive } from '@/components/remote/useDrive'
import { motionProfile } from '@/lib/motion/profile'
import { Button } from '@/components/ui/Button'
import { Field, Textarea } from '@/components/ui/Field'
import { PhotoPicker } from '@/components/uploads/PhotoPicker'
import { keepValuesOnSubmit } from '@/lib/keep-form-values'
import { MotorShortlist } from './MotorShortlist'
import { trapTab } from '@/lib/focus-trap'
import { PrintSheet, ReviewStep, STYLE_NOTE } from './ReviewStep'
import { SizeStep } from './SizeStep'
import {
  generateDesignImageAction,
  saveConfigurationAction,
  type ConfigurationActionState,
  type PreviewActionState,
} from './actions'
import { localQuotesAction } from './local-actions'
import './designer.css'

// The scene is WebGL and several hundred kB. It can't be server-rendered,
// and nobody who never opens the designer should download it.
const DesignerScene = dynamic(() => import('@/components/designer/scene/DesignerScene').then((m) => m.DesignerScene), {
  ssr: false,
  loading: () => (
    <div className="dz-scene-loading" role="status">
      <span className="dz-scene-loading-dot" /> Loading your home…
    </div>
  ),
})

const STORAGE_KEY = 'doorlink:design'
/** Each product as it was last left, and the clear space they measured. */
const EXTRAS_KEY = 'doorlink:design-extras'

const STEP_ICONS: Record<StepId, ReactNode> = {
  product: icons.home,
  size: icons.ruler,
  style: icons.doorType,
  colour: icons.colour,
  motor: icons.hardware,
  review: icons.quotes,
}

const FAMILY_WORDS: Record<ProductFamily, { noun: string; saveAs: string; start: ProductType }> = {
  garage: { noun: 'door', saveAs: 'My garage door', start: 'sectional' },
  gate: { noun: 'gate', saveAs: 'My gate', start: 'sliding-gate' },
  fence: { noun: 'fence', saveAs: 'My fence', start: 'fence' },
  shutter: { noun: 'shutter', saveAs: 'My shutter', start: 'window-shutter' },
}

const stepTitle = (step: StepId, family: ProductFamily): string =>
  ({
    product: 'What are you designing?',
    size: family === 'fence' ? 'How long and high is it?' : 'How big is the opening?',
    style: 'Choose a style',
    colour: 'Choose a colour',
    motor: family === 'garage' ? 'Choose an opener' : 'How will it open?',
    review: 'Check your design',
  })[step]

/** Names that fit under a swatch. */
const SHORT_LABELS: Record<string, string> = {
  'Slate grey': 'Slate',
  'Deep forest': 'Forest',
  'Oxide red': 'Oxide',
  'Brushed steel': 'Brushed',
  'Matte black': 'Black',
}

type QuotesState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; companies: LocalCompany[]; pricesShown: boolean }
  | { status: 'error'; message: string }

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat('en-AU', { style: 'currency', currency, maximumFractionDigits: 0 }).format(cents / 100)

export function Designer({
  signedIn,
  role,
  motors = [],
  openers = [],
  initialSpec,
  savedDesign = null,
  initialLocation,
  previewAvailable,
}: {
  signedIn: boolean
  role: string | null
  motors?: MotorCandidate[]
  openers?: OpenerCandidate[]
  initialSpec?: Design
  /** The design in My designs this one was opened from. */
  savedDesign?: { id: string; name: string } | null
  initialLocation: CustomerLocation | null
  previewAvailable: boolean
}) {
  const [spec, setSpec] = useState<DoorSpec>(initialSpec ?? DESIGNER_START_SPEC)
  const [mode, setMode] = useState<ViewMode>('3d')
  const [expanded, setExpanded] = useState(false)
  const [stepChoice, setStep] = useState<StepId>('product')
  const [room, setRoom] = useState<SiteRoom>(initialSpec?.room ?? {})
  const [saved, setSaved] = useState(savedDesign)
  const [sheet, setSheet] = useState<null | 'menu' | 'location' | 'save'>(null)
  const [location, setLocation] = useState<CustomerLocation | null>(initialLocation)
  const [quotes, setQuotes] = useState<QuotesState>({ status: initialLocation ? 'loading' : 'idle' })
  const rigBus = useMemo(() => new RigBus(), [])
  const restored = useRef(false)
  const seen = useRef<Partial<Record<ProductType, DoorSpec>>>({})
  const controls = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const viewer = useRef<HTMLDivElement>(null)

  // The form holds whatever is typed; everything drawn, priced or sent uses
  // the same clamped spec the server would store.
  const effective = useMemo(() => parseSpec(spec), [spec])
  const preview = useMemo(() => previewFromSpec(effective), [effective])
  // The tapped card or swatch commits at once; the WebGL update follows.
  const scenePreview = useDeferredValue(preview)
  const family = familyOf(effective.productType)
  const words = FAMILY_WORDS[family]
  const steps = useMemo(() => stepsFor(effective.productType), [effective.productType])
  // A product without the current step (a fence has no motor) goes to the review.
  const step = steps.includes(stepChoice) ? stepChoice : 'review'
  const stepAt = steps.indexOf(step)
  const checks = useMemo(() => checkDesign(effective, room, motors), [effective, room, motors])
  const stop = checks.find((check) => check.level === 'stop')
  const groups = useMemo(() => groupsFor(effective.productType), [effective.productType])
  const motion = useMemo(() => motionProfile(effective), [effective])
  const drive = useDrive(motion)
  const addMotor = motion?.addMotor
  const specJson = useMemo(() => JSON.stringify(effective), [effective])
  // What is saved, shared and sent: the design and the clear space they measured for it.
  const designJson = useMemo(() => JSON.stringify(withRoom(effective, room)), [effective, room])

  // A design in progress survives a refresh, a sign-in round trip and the
  // back button. The address bar holds the latest edit (see below), so it
  // wins over both the design the page was first given and a remembered one.
  useEffect(() => {
    if (restored.current) return
    restored.current = true
    const params = new URLSearchParams(window.location.search)
    const wanted = params.get('step')
    if (isStepId(wanted)) setStep(wanted)
    try {
      const extras = JSON.parse(window.sessionStorage.getItem(EXTRAS_KEY) ?? '{}')
      seen.current = Object.fromEntries(Object.entries(extras.seen ?? {}).map(([type, value]) => [type, parseSpec(value)]))
      // The space belongs to the design it was measured for, not to another one opened from a link.
      const opened = params.get('spec')
      const same = opened ? opened === window.sessionStorage.getItem(STORAGE_KEY) : !initialSpec
      if (same) setRoom(Object.fromEntries(Object.entries(extras.room ?? {}).filter((entry): entry is [string, number] => typeof entry[1] === 'number')))
    } catch {
      // Private mode, or old values that no longer parse: start fresh.
    }
    try {
      const url = params.get('spec')
      const stored = url ?? (initialSpec ? null : window.sessionStorage.getItem(STORAGE_KEY))
      if (stored) {
        const { room: measured, ...design } = parseDesign(JSON.parse(stored))
        setSpec(design)
        if (measured) setRoom((current) => ({ ...current, ...measured }))
      }
    } catch {
      // As above.
    }
  }, [initialSpec])
  const first = useRef(designJson)
  useEffect(() => {
    if (!restored.current) return
    try {
      window.sessionStorage.setItem(STORAGE_KEY, designJson)
      window.sessionStorage.setItem(EXTRAS_KEY, JSON.stringify({ seen: seen.current, room }))
    } catch {
      // Nothing to do: the design still lives in memory.
    }
    // Keep the address in step, so leaving for a quote and coming back lands
    // on this design and step. Waits a moment: browsers limit how often.
    if (designJson === first.current && step === 'product' && !window.location.search) return
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search)
      params.delete('product')
      params.set('spec', designJson)
      params.set('step', step)
      if (saved) params.set('saved', saved.id)
      else params.delete('saved')
      window.history.replaceState(null, '', `${window.location.pathname}?${params}`)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [designJson, step, room, saved])

  const set = useCallback(<K extends keyof DoorSpec>(key: K, value: DoorSpec[K]) => {
    setSpec((current) => ({ ...current, [key]: value }))
  }, [])
  const setType = useCallback((productType: ProductType) => {
    // Re-adding puts it last, so the most recent of a family is the one they come back to.
    const { [effective.productType]: _old, ...others } = seen.current
    seen.current = { ...others, [effective.productType]: effective }
    setSpec(switchProduct(effective, productType, seen.current))
    drive.jumpTo(0)
  }, [drive, effective])

  const goTo = (next: StepId) => {
    // A size that doesn't fit has to be sorted out first; leaving the field shows why.
    const bad = controls.current?.querySelector<HTMLInputElement>('[data-bad]')
    if (bad) {
      bad.blur()
      return
    }
    setStep(next)
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      const top = controls.current?.getBoundingClientRect().top ?? 0
      // Only when the new step starts off screen: the picture stays in view otherwise.
      if (top < 0 || top > window.innerHeight * 0.75) controls.current?.scrollIntoView({ block: 'start' })
    })
  }

  // A still of the closed design for the printed sheet. The canvas can only
  // be read in the frame it was drawn, and not while it is off screen.
  const [picture, setPicture] = useState<string | null>(null)
  const pictured = useRef('')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      requestAnimationFrame(() => {
        const still = drive.getSnapshot().percent === 0 ? stillOf(viewer.current?.querySelector('canvas')) : null
        // An old picture of a different design is worse than none.
        setPicture((current) => still ?? (pictured.current === specJson ? current : null))
        if (still) pictured.current = specJson
      })
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [specJson, step, drive])

  const sheetBox = useRef<HTMLDivElement>(null)

  // The expanded viewer is the same canvas laid over the screen, so the
  // design and the camera carry straight across. The page behind is locked.
  useEffect(() => {
    if (!expanded && !sheet) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      trapTab(event, sheet ? sheetBox.current : viewer.current)
      if (event.key !== 'Escape') return
      if (sheet) setSheet(null)
      else setExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [expanded, sheet])

  // A sheet takes the keyboard while it is open and gives it back when it closes.
  useEffect(() => {
    if (!sheet) return
    const from = document.activeElement
    sheetBox.current?.focus()
    return () => {
      if (from instanceof HTMLElement) from.focus({ preventScroll: true })
    }
  }, [sheet])

  // ---- Local quotes: only what a price depends on triggers a new lookup.
  const pricingKey = useMemo(
    () => JSON.stringify(requestFromSpec(effective, { brand: null, installRequired: true })),
    [effective]
  )
  const latest = useRef(0)
  const specRef = useRef(specJson)
  specRef.current = specJson
  useEffect(() => {
    if (!location) {
      setQuotes({ status: 'idle' })
      return
    }
    const ticket = ++latest.current
    setQuotes((current) => (current.status === 'ready' ? current : { status: 'loading' }))
    const timer = window.setTimeout(async () => {
      try {
        const result = await localQuotesAction({ spec: specRef.current, postcode: location.postcode, suburb: location.suburb ?? '' })
        if (ticket !== latest.current) return
        setQuotes(
          result.ok
            ? { status: 'ready', companies: result.companies, pricesShown: result.pricesShown }
            : { status: 'error', message: result.error }
        )
      } catch {
        if (ticket === latest.current) setQuotes({ status: 'error', message: 'Local companies can’t be loaded right now.' })
      }
    }, 450)
    return () => window.clearTimeout(timer)
  }, [pricingKey, location])

  const query = useMemo(() => {
    const params = new URLSearchParams({ spec: designJson })
    if (location) {
      params.set('postcode', location.postcode)
      if (location.suburb) params.set('suburb', location.suburb)
    }
    return params.toString()
  }, [designJson, location])

  const style = doorStyleOf(effective)
    const colourGroup = groups.find((g) => g.id === 'colour')
  const customPicker = useRef<HTMLInputElement>(null)

  const pickCustom = (hex: string) => {
    if (!isHexColour(hex)) return
    setSpec((current) => ({ ...current, colour: 'custom', customColour: hex.toUpperCase() }))
  }

  const swatch = (id: string, label: string, hex: string | undefined) => (
    <button key={id} type="button" className="dz-swatch" aria-pressed={effective.colour === id} onClick={() => set('colour', id)}>
      <span className={`dz-swatch-dot${id === 'walnut' ? ' is-wood' : ''}`} style={{ backgroundColor: hex }} />
      {label}
    </button>
  )

  const customSwatch = (
    <button
      key="custom"
      type="button"
      className="dz-swatch"
      aria-pressed={effective.colour === 'custom'}
      onClick={() => {
        if (effective.colour !== 'custom') set('colour', 'custom')
        customPicker.current?.click()
      }}
    >
      <span
        className="dz-swatch-dot is-custom"
        data-picked={effective.colour === 'custom' ? '' : undefined}
        style={{ ['--dz-picked' as string]: specColourHex(effective) }}
      />
      Custom
      <input
        ref={customPicker}
        type="color"
        tabIndex={-1}
        aria-label="Pick a custom colour"
        value={isHexColour(effective.customColour) ? effective.customColour.toLowerCase() : '#2c3033'}
        onChange={(event) => pickCustom(event.target.value)}
      />
    </button>
  )

  /** The line under a group: why something is ruled out, or what the current choice means. */
  const optionNote = (id: string, value: string) => {
    const group = groups.find((g) => g.id === id)
    const reason = group?.values.map((v) => whyNot(effective, id as keyof DoorSpec, v.id, room)).find(Boolean)
    const text = reason ?? group?.values.find((v) => v.id === value)?.description ?? group?.help
    return text ? <p className="dz-note dz-option-note">{text}</p> : null
  }

  const optionRows = (ids: string[]) =>
    ids.map((id) => {
      const group = groups.find((g) => g.id === id)
      if (!group) return null
      const key = id as keyof DoorSpec
      const value = String(effective[key])
      const choose = (option: string) => (whyNot(effective, key, option, room) ? undefined : () => set(key, option as never))
      const pictures = CARD_GROUPS.has(id) || id === 'windows'
      return (
        <section key={id} className="dz-panel-section">
          <div className="dz-row-head">
            <h3 className="dz-row-title">
              {group.label}
              {(pictures || id === 'hardware') && <strong>{group.values.find((v) => v.id === value)?.label}</strong>}
            </h3>
          </div>
          {/* Choices that change what the product looks like get picture cards, like the garage door styles. */}
          {pictures ? (
            <div className="dz-cards" data-count={id === 'windows' ? group.values.length : Math.min(4, group.values.length)} role="group" aria-label={group.label}>
              {group.values.map((option) => (
                <button key={option.id} type="button" className="dz-card" aria-pressed={value === option.id} disabled={!choose(option.id)} onClick={choose(option.id)}>
                  {id === 'windows' ? (
                    <DoorGlyph profile={effective.panelProfile === 'carriage' ? 'carriage' : 'flush'} windows={option.id} />
                  ) : (
                    OptionGlyph({ group: id, value: option.id, type: effective.productType })
                  )}
                  {option.label
                    .replace(/^Opens to the (.)/, (_m, first: string) => first.toUpperCase())
                    .replace('Side stack, ', 'Stack ')
                    .replace('Wide top row', 'Wide row')}
                </button>
              ))}
            </div>
          ) : id === 'hardware' ? (
            <div className="dz-swatches">
              {group.values.map((option) => (
                <button key={option.id} type="button" className="dz-swatch" aria-pressed={value === option.id} onClick={choose(option.id)}>
                  <span className="dz-swatch-dot" style={{ backgroundColor: option.hex }} />
                  {SHORT_LABELS[option.label] ?? option.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="dz-chips" role="group" aria-label={group.label}>
              {group.values.map((option) => (
                <button key={option.id} type="button" className="dz-chip" aria-pressed={value === option.id} disabled={!choose(option.id)} onClick={choose(option.id)}>
                  {option.label}
                </button>
              ))}
            </div>
          )}
          {optionNote(id, value)}
        </section>
      )
    })

  const familyTypes = PRODUCT_TYPES.filter((type) =>
    PRODUCT_FAMILIES.find((candidate) => candidate.id === family)?.types.includes(type.id as ProductType)
  )

  const checkCard = (check: Check) => (
    <div key={check.id} className="dz-check" data-level={check.level} role={check.level === 'stop' ? 'alert' : 'status'}>
      <p>{check.text}</p>
      {check.fix ? (
        <button type="button" className="dz-link" onClick={() => setSpec((current) => ({ ...current, ...check.fix?.set }))}>
          {check.fix.label}
        </button>
      ) : (
        check.step !== step && (
          <button type="button" className="dz-link" onClick={() => goTo(check.step)}>
            Change {STEP_LABELS[check.step].toLowerCase()}
          </button>
        )
      )}
    </div>
  )

  /** Back to the gate or door they had, or the usual one to start with. */
  const lastTypeIn = (id: ProductFamily): ProductType => {
    const types = PRODUCT_FAMILIES.find((candidate) => candidate.id === id)!.types
    return (Object.keys(seen.current) as ProductType[]).reverse().find((type) => types.includes(type)) ?? FAMILY_WORDS[id].start
  }

  let panel: ReactNode
  if (step === 'product') {
    panel = (
      <>
        <div className="dz-cards" role="group" aria-label="Product">
          {PRODUCT_FAMILIES.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              className="dz-card"
              aria-pressed={family === candidate.id}
              onClick={() => {
                if (family !== candidate.id) setType(lastTypeIn(candidate.id))
              }}
            >
              {candidate.id === 'garage' ? <DoorGlyph profile="raised" windows="none" /> : <ProductGlyph type={FAMILY_WORDS[candidate.id].start} />}
              {candidate.label}
            </button>
          ))}
        </div>
        {familyTypes.length > 1 && (
          <section className="dz-panel-section">
            <div className="dz-row-head">
              <h3 className="dz-row-title">Type of {words.noun}</h3>
            </div>
            <div className="dz-cards" data-count={Math.min(4, familyTypes.length)} role="group" aria-label={`Type of ${words.noun}`}>
              {familyTypes.map((type) => (
                <button key={type.id} type="button" className="dz-card" aria-pressed={effective.productType === type.id} onClick={() => setType(type.id as ProductType)}>
                  {family === 'garage' ? (
                    <DoorGlyph profile={type.id === 'roller' ? 'ribbed' : type.id === 'tilt' ? 'flush' : 'raised'} windows="none" tone="light" />
                  ) : (
                    <ProductGlyph type={type.id} infill={effective.infill} />
                  )}
                  {type.label.replace(' gate', '').replace(' shutter', '')}
                </button>
              ))}
            </div>
          </section>
        )}
        <p className="dz-note dz-option-note">{familyTypes.find((type) => type.id === effective.productType)?.description}</p>
      </>
    )
  } else if (step === 'size') {
    panel = (
      <SizeStep
        key={effective.productType}
        spec={effective}
        room={room}
        notice={checks.filter((check) => check.id === 'room').map(checkCard)}
        onSize={(size) => setSpec((current) => ({ ...current, ...size }))}
        onRoom={(key, mm) =>
          setRoom(({ [key]: _old, ...rest }) => (mm === null ? rest : { ...rest, [key]: mm }))
        }
      />
    )
  } else if (step === 'style') {
    const ids = STEP_GROUPS[family].style
    const glass = effective.productType === 'sectional' && effective.panelProfile === 'full-view'
    panel =
      effective.productType === 'sectional' ? (
        <>
          <div className="dz-cards" role="group" aria-label="Door style">
            {DOOR_STYLES.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                className="dz-card"
                aria-pressed={style === candidate.id}
                onClick={() => setSpec((current) => applyDoorStyle(current, candidate.id))}
              >
                <DoorGlyph
                  profile={candidate.set.panelProfile}
                  windows={candidate.set.windows}
                  tone={candidate.id === 'traditional' || candidate.id === 'carriage' ? 'light' : 'dark'}
                />
                {candidate.label}
              </button>
            ))}
          </div>
          <p className="dz-note dz-option-note">{DOOR_STYLES.find((candidate) => candidate.id === style)?.description}</p>
          {/* A glass door has no separate windows to choose. */}
          {optionRows(glass ? ['panelCount'] : ['windows', 'panelCount'])}
          <details className="dz-more">
            <summary>Handles, hardware and insulation</summary>
            {optionRows(['handles', 'hardware', 'insulation'])}
          </details>
        </>
      ) : (
        optionRows(ids)
      )
  } else if (step === 'colour') {
    panel = (
      <>
        <section className="dz-panel-section">
          <div className="dz-row-head">
            <h3 className="dz-row-title">
              Colour<strong>{specColourLabel(effective)}</strong>
            </h3>
          </div>
          <div className="dz-swatches">
            {colourGroup?.values.filter((v) => v.id !== 'custom').map((option) => swatch(option.id, SHORT_LABELS[option.label] ?? option.label, option.hex))}
            {customSwatch}
          </div>
          <p className="dz-note dz-option-note">Colours on screen are a guide. Ask to see a sample.</p>
        </section>
        {effective.colour === 'walnut' ? <p className="dz-note">Walnut is a timber-look finish.</p> : optionRows(['finish'])}
      </>
    )
  } else if (step === 'motor') {
    // Motor style and brand only mean something once there is a motor.
    const ids = STEP_GROUPS[family].motor.filter((id) => family === 'garage' || isMotorised(effective) || (id !== 'swingMotor' && id !== 'motorBrand'))
    panel = (
      <>
        {optionRows(ids)}
        {(family === 'garage' || isMotorised(effective)) && <MotorShortlist spec={effective} motors={motors} openers={openers} />}
      </>
    )
  } else {
    panel = (
      <ReviewStep
        spec={effective}
        room={room}
        location={location}
        shareUrl={() => `${window.location.origin}/configure?spec=${encodeURIComponent(designJson)}`}
        onStep={goTo}
        onSave={() => setSheet('save')}
      />
    )
  }

  const sizeLabel = `${metres(effective.widthMm)} × ${metres(effective.heightMm)} m`

  return (
    <div className="dz" data-family={family}>
      <header className="dz-header">
        <div className="dz-header-bar">
          <Link href="/" className="dz-logo" aria-label="Doorlink home">
            <DoorlinkLogo tone="onDark" />
          </Link>
          <nav className="dz-header-nav" aria-label="Designer">
            <Link href="/configure" aria-current="page">
              Design
            </Link>
            <Link href="/saved">My designs</Link>
            <Link href="/quotes">Quotes</Link>
            <Link href={signedIn ? '/portal' : '/sign-in?next=/portal'}>{signedIn ? 'My bookings' : 'Sign in'}</Link>
          </nav>
          <button type="button" className="dz-icon-button" aria-label="Open menu" onClick={() => setSheet('menu')}>
            {icons.menu}
          </button>
        </div>
      </header>

      <h1 className="sr-only">Design your {PRODUCT_FAMILIES.find((candidate) => candidate.id === family)?.label.toLowerCase()}</h1>

      <div className="dz-main">
        <div className={`dz-stage${expanded ? ' is-expanded' : ''}`}>
          <div ref={viewer} className="dz-viewer" role={expanded ? 'dialog' : undefined} aria-label={expanded ? 'Your design, full screen' : undefined}>
            <DesignerScene preview={scenePreview} drive={drive} mode={mode} rigBus={rigBus} />

            <div className="dz-mode" role="group" aria-label="View">
              <button type="button" aria-pressed={mode === '2d'} onClick={() => setMode('2d')}>
                2D
              </button>
              <button type="button" aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>
                3D
              </button>
            </div>

            {expanded ? (
              <>
                <div className="dz-expanded-bar">
                  <button type="button" className="dz-pill-button" onClick={() => setExpanded(false)}>
                    {icons.close} Done
                  </button>
                  <button type="button" className="dz-pill-button" onClick={() => rigBus.send('reset')}>
                    {icons.reset} Reset view
                  </button>
                </div>
                {motion && (
                  <div className="dz-expanded-tools">
                    <RemoteControl drive={drive} profile={motion} variant="bar" />
                  </div>
                )}
              </>
            ) : (
              <button type="button" className="dz-viewer-chip" onClick={() => goTo('size')} aria-label={`Size ${sizeLabel}. Change size`}>
                {icons.ruler}
                {sizeLabel}
              </button>
            )}

            <button
              type="button"
              className="dz-expand"
              aria-label={expanded ? 'Exit full screen' : 'View full screen'}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? icons.collapse : icons.expand}
            </button>
          </div>
          {motion && !expanded && (
            <RemoteControl
              className="dz-remote"
              drive={drive}
              profile={motion}
              onAddMotor={addMotor ? () => set(addMotor.key, addMotor.value as never) : undefined}
            />
          )}
        </div>

        <div className="dz-controls" ref={controls}>
          <nav aria-label="Design steps">
            <ol className="dz-tabs">
              {steps.map((id, index) => (
                <li key={id}>
                  <button type="button" aria-current={id === step ? 'step' : undefined} className="dz-tab" data-done={index < stepAt ? '' : undefined} onClick={() => goTo(id)}>
                    {STEP_ICONS[id]}
                    {STEP_LABELS[id]}
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <div className="dz-panel">
            <div className="dz-step-head">
              <h2 ref={heading} tabIndex={-1}>
                {stepTitle(step, family)}
              </h2>
              <span>
                {stepAt + 1} of {steps.length}
              </span>
            </div>
            {/* The size step shows a lack of room beside the field that caused it. */}
            {checks.filter((check) => step === 'review' || (check.step === step && check.id !== 'room')).map(checkCard)}
            {panel}
            <div className="dz-step-nav">
              {stepAt > 0 && (
                <button type="button" className="dz-secondary" onClick={() => goTo(steps[stepAt - 1])}>
                  Back
                </button>
              )}
              {stepAt < steps.length - 1 && (
                <button type="button" className="dz-secondary is-next" onClick={() => goTo(steps[stepAt + 1])}>
                  Next: {STEP_LABELS[steps[stepAt + 1]].toLowerCase()}
                </button>
              )}
            </div>
          </div>

          <section className="dz-quotes" aria-labelledby="dz-quotes-title">
            <div className="dz-quotes-head">
              <div>
                <h2 className="dz-quotes-title" id="dz-quotes-title">
                  Prices near you
                </h2>
                <p className="dz-quotes-sub">From local companies. No obligation.</p>
              </div>
              <div className="dz-place">
                {location && (
                  <span className="dz-place-name">
                    {icons.pin}
                    {locationLabel(location)}
                  </span>
                )}
                <button type="button" className="dz-place-change" onClick={() => setSheet('location')}>
                  {location ? 'Change' : 'Set your suburb'}
                </button>
              </div>
            </div>

            {quotes.status === 'idle' && (
              <p className="dz-empty">
                <b>Where is the {words.noun} going?</b>
                Add your suburb or postcode to see the companies that work in your area.
              </p>
            )}
            {quotes.status === 'loading' && (
              <ul className="dz-company-list" aria-busy="true" aria-label="Loading local companies">
                <li className="dz-skeleton" />
                <li className="dz-skeleton" />
              </ul>
            )}
            {quotes.status === 'error' && <p className="dz-empty">{quotes.message}</p>}
            {quotes.status === 'ready' && quotes.companies.length === 0 && (
              <p className="dz-empty">
                <b>No local companies available yet</b>
                {location ? `Nobody has registered to cover ${locationLabel(location)} so far. ` : ''}You can still save your design and look again later.
              </p>
            )}
            {quotes.status === 'ready' && quotes.companies.length > 0 && (
              <>
                <ul className="dz-company-list">
                  {quotes.companies.map((company) => (
                    <li key={company.key}>
                      <Link href={company.profileHref} className="dz-company">
                        <span className="dz-company-logo">
                          {company.logoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- a company's own uploaded logo
                            <img src={company.logoUrl} alt="" loading="lazy" />
                          ) : (
                            initials(company.name)
                          )}
                        </span>
                        <span style={{ minWidth: 0 }}>
                          <span className="dz-company-name">
                            <span>{company.name}</span>
                            {company.verified && <span className="dz-badge">VERIFIED</span>}
                          </span>
                          <span className="dz-company-rating">
                            {company.ratingAvg !== null && company.ratingCount > 0 ? (
                              <>
                                <Stars value={company.ratingAvg} />
                                <span>
                                  {company.ratingAvg.toFixed(1)} ({company.ratingCount})
                                </span>
                              </>
                            ) : (
                              <span>No reviews yet</span>
                            )}
                          </span>
                          {(company.verified || company.jobsCompleted > 0 || company.leadTimeDays) && (
                            <span className="dz-company-meta">
                              {company.verified && <span>{icons.shield} Licence &amp; insurance checked</span>}
                              {company.jobsCompleted > 0 && (
                                <span>
                                  {company.jobsCompleted} job{company.jobsCompleted === 1 ? '' : 's'} on Doorlink
                                </span>
                              )}
                              {company.leadTimeDays ? <span>About {company.leadTimeDays} days</span> : null}
                            </span>
                          )}
                        </span>
                        <span className="dz-company-price">
                          {company.price ? (
                            <>
                              <b>
                                {company.price.fromCents === company.price.toCents
                                  ? money(company.price.fromCents, company.price.currency)
                                  : `${money(company.price.fromCents, company.price.currency)} – ${money(company.price.toCents, company.price.currency)}`}
                              </b>
                              <small>
                                {company.price.estimate ? 'Estimate, ' : ''}
                                {company.price.installed ? 'installed' : 'supply only'}
                                {company.price.gst ? ', inc GST' : ''}
                              </small>
                            </>
                          ) : (
                            <small>{company.noPrice === 'withheld' ? 'Prices shown to customers' : 'Price on request'}</small>
                          )}
                        </span>
                        {icons.chevron}
                      </Link>
                    </li>
                  ))}
                </ul>
                {quotes.pricesShown && quotes.companies.some((c) => c.price) && (
                  <p className="dz-note" style={{ marginTop: 10 }}>
                    Prices are each company’s own for this design, in AUD.
                  </p>
                )}
              </>
            )}
          </section>

          <div className="dz-action">
            {stop ? (
              <button type="button" className="dz-measure" onClick={() => goTo(stop.step)}>
                Fix the {STEP_LABELS[stop.step].toLowerCase()} to get prices
              </button>
            ) : (
              <Link href={`/quote?${query}`} className="dz-measure">
                Get prices
                <span className="dz-measure-arrow">{icons.arrow}</span>
              </Link>
            )}
            <Link href={`/measure?${query}`} className="dz-secondary">
              {icons.calendar}
              Book a free measure
            </Link>
            <ul className="dz-trust">
              <li>{icons.check} Free</li>
              <li>{icons.check} No obligation</li>
              <li>{icons.check} Design included</li>
            </ul>
          </div>

          <div className="dz-extras">
            <div className="dz-extras-links">
              <button type="button" className="dz-link" onClick={() => setSheet('save')}>
                Save design
              </button>
              <Link className="dz-link" href={`/request-technician?${query}`}>
                Post as a job
              </Link>
            </div>

            {previewAvailable && <AiPhoto signedIn={signedIn} specJson={specJson} />}

            <p className="dz-fine">
              {STYLE_NOTE}
            </p>
          </div>
        </div>
      </div>

      <nav className="dz-nav" aria-label="Primary">
        <ul>
          <li>
            <Link href="/configure" aria-current="page" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              {icons.doorType}
              Design
            </Link>
          </li>
          <li>
            <Link href={signedIn ? '/saved#designs' : '/sign-in?next=/saved'}>
              {icons.designs}
              My designs
            </Link>
          </li>
          <li>
            <Link href={signedIn ? '/saved#manuals' : '/sign-in?next=/saved'}>
              {icons.heart}
              Saved
            </Link>
          </li>
          <li>
            <Link href={signedIn ? '/quotes' : '/sign-in?next=/quotes'}>
              {icons.quotes}
              Quotes
            </Link>
          </li>
          <li>
            <button type="button" onClick={() => setSheet('menu')} aria-haspopup="dialog">
              {icons.more}
              More
            </button>
          </li>
        </ul>
      </nav>

      {sheet && (
        <>
          <div className="dz-sheet-backdrop" onClick={() => setSheet(null)} />
          <div className="dz-sheet" ref={sheetBox} role="dialog" aria-modal="true" aria-label={SHEET_TITLES[sheet]} tabIndex={-1}>
            <div className="dz-sheet-head">
              <h2 className="dz-sheet-title">{SHEET_TITLES[sheet]}</h2>
              <button type="button" className="dz-icon-button" aria-label="Close" onClick={() => setSheet(null)}>
                {icons.close}
              </button>
            </div>

            {sheet === 'location' && (
              <LocationSheet
                location={location}
                onApply={(next) => {
                  setLocation(next)
                  setSheet(null)
                }}
              />
            )}

            {sheet === 'save' && <SaveSheet signedIn={signedIn} specJson={designJson} defaultName={words.saveAs} saved={saved} onSaved={setSaved} />}

            {sheet === 'menu' && (
              <>
                <h3 style={{ marginTop: 0 }}>What are you designing?</h3>
                <ul className="dz-menu-list">
                  {[
                    { label: 'Garage door, panel', type: 'sectional' as ProductType },
                    { label: 'Garage door, roller', type: 'roller' as ProductType },
                    { label: 'Garage door, tilt', type: 'tilt' as ProductType },
                    { label: 'Gate', type: 'sliding-gate' as ProductType },
                    { label: 'Fence', type: 'fence' as ProductType },
                    { label: 'Window or shop shutter', type: 'window-shutter' as ProductType },
                  ].map((item) => {
                    const current =
                      familyOf(item.type) === 'garage' ? effective.productType === item.type : familyOf(item.type) === family
                    return (
                      <li key={item.type}>
                        <button
                          type="button"
                          aria-pressed={current}
                          onClick={() => {
                            if (!current) setType(item.type)
                            setStep('product')
                            setSheet(null)
                          }}
                        >
                          {item.label}
                          {current ? icons.check : icons.chevron}
                        </button>
                      </li>
                    )
                  })}
                </ul>

                <h3>Your Doorlink</h3>
                <ul className="dz-menu-list">
                  {(signedIn
                    ? [
                        { href: '/saved', label: 'My designs' },
                        { href: '/quotes', label: 'My quotes' },
                        { href: '/portal', label: 'Appointments, invoices and receipts' },
                        { href: '/jobs', label: 'Jobs' },
                        { href: '/messages', label: 'Messages' },
                        ...(role === 'TECHNICIAN' || role === 'SUPPLIER' ? [{ href: '/business', label: 'My business' }] : []),
                        { href: '/account', label: 'Account' },
                      ]
                    : [
                        { href: `/sign-in?next=${encodeURIComponent('/configure')}`, label: 'Sign in' },
                        { href: '/register', label: 'Create a free account' },
                        { href: '/register?role=TECHNICIAN', label: 'Register your company' },
                      ]
                  ).map((item) => (
                    <li key={item.href}>
                      <Link href={item.href}>
                        {item.label}
                        {icons.chevron}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link href="/">
                      Doorlink home
                      {icons.chevron}
                    </Link>
                  </li>
                </ul>
              </>
            )}
          </div>
        </>
      )}

      <PrintSheet spec={effective} room={room} location={location} picture={picture} />
    </div>
  )
}

const SHEET_TITLES = { menu: 'Menu', location: 'Your location', save: 'Save this design' } as const

function initials(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? 'D').slice(0, 2)).toUpperCase()
}

/** The viewer as a small picture, or null when there is nothing on it to read. */
function stillOf(canvas: HTMLCanvasElement | null | undefined): string | null {
  if (!canvas?.width) return null
  try {
    const small = document.createElement('canvas')
    small.width = 900
    small.height = Math.round((900 * canvas.height) / canvas.width)
    const context = small.getContext('2d')
    if (!context) return null
    context.drawImage(canvas, 0, 0, small.width, small.height)
    // A cleared WebGL buffer reads back as transparent.
    if (context.getImageData(small.width / 2, small.height / 2, 1, 1).data[3] === 0) return null
    return small.toDataURL('image/jpeg', 0.85)
  } catch {
    return null
  }
}

function LocationSheet({ location, onApply }: { location: CustomerLocation | null; onApply: (location: CustomerLocation) => void }) {
  const [suburb, setSuburb] = useState(location?.suburb ?? '')
  const [postcode, setPostcode] = useState(location?.postcode ?? '')
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        // The same reader the server uses, so what shows here is what is looked up.
        const { readLocation } = await import('@/lib/location')
        const next = readLocation({ suburb, postcode })
        if (!next) {
          setError('Enter a 4-digit Australian postcode.')
          return
        }
        onApply(next)
      }}
    >
      <div className="dz-field-row" style={{ gridTemplateColumns: '1.6fr 1fr' }}>
        <label className="dz-field">
          <span>Suburb</span>
          <input className="dz-input" autoComplete="address-level2" value={suburb} onChange={(event) => setSuburb(event.target.value)} placeholder="e.g. Paddington" />
        </label>
        <label className="dz-field">
          <span>Postcode</span>
          <input
            className="dz-input"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={4}
            required
            value={postcode}
            onChange={(event) => {
              setPostcode(event.target.value.replace(/\D/g, ''))
              setError(null)
            }}
            placeholder="4064"
          />
        </label>
      </div>
      {error && (
        <p className="dz-error" role="alert">
          {error}
        </p>
      )}
      <p className="dz-note" style={{ marginTop: 10 }}>
        Used to show companies that work in your area. Australia only.
      </p>
      <button type="submit" className="dz-primary">
        Show local companies
      </button>
    </form>
  )
}

const initialSave: ConfigurationActionState = {}

function SaveSheet({
  signedIn,
  specJson,
  defaultName,
  saved,
  onSaved,
}: {
  signedIn: boolean
  specJson: string
  defaultName: string
  /** The saved design being edited, if this is one. */
  saved: { id: string; name: string } | null
  onSaved: (saved: { id: string; name: string }) => void
}) {
  const [state, formAction, pending] = useActionState(saveConfigurationAction, initialSave)
  useEffect(() => {
    if (state.saved) onSaved({ id: state.saved.id, name: state.saved.name })
  }, [state, onSaved])
  if (!signedIn) {
    return (
      <>
        <p className="dz-note">Sign in with a free account to keep this design and come back to it on any device.</p>
        <Link className="dz-primary" href={`/sign-in?next=${encodeURIComponent(`/configure?spec=${encodeURIComponent(specJson)}`)}`}>
          Sign in to save
        </Link>
      </>
    )
  }
  if (state.saved?.spec === specJson) {
    return (
      <>
        <p className="dz-ok" role="status">
          Saved as {state.saved.name}.
        </p>
        <Link className="dz-primary" href="/saved">
          See my designs
        </Link>
      </>
    )
  }
  return (
    <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)}>
      <input type="hidden" name="spec" value={specJson} />
      {saved && <input type="hidden" name="savedId" value={saved.id} />}
      <label className="dz-field">
        <span>Name</span>
        <input className="dz-input" name="name" maxLength={120} required defaultValue={saved?.name ?? defaultName} />
      </label>
      {state.error && (
        <p className="dz-error" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" className="dz-primary" name="how" value={saved ? 'update' : 'new'} disabled={pending}>
        {pending ? 'Saving…' : saved ? 'Update this design' : 'Save design'}
      </button>
      {saved && (
        <button type="submit" className="dz-secondary" name="how" value="new" disabled={pending} style={{ marginTop: 10, width: '100%' }}>
          Save as new
        </button>
      )}
    </form>
  )
}

const initialPreviewState: PreviewActionState = {}

/** A free AI image of the design, shown only when an image provider is connected. */
function AiPhoto({ signedIn, specJson }: { signedIn: boolean; specJson: string }) {
  const [state, action, pending] = useActionState(generateDesignImageAction, initialPreviewState)
  const [note, setNote] = useState('')
  const noteWords = previewNoteWordCount(note)
  return (
    <section className="dz-light" aria-labelledby="ai-heading">
      <h2 id="ai-heading" className="flex items-center gap-2 text-sm font-semibold text-graphite">
        AI photo of your design <span className="rounded-full bg-good/15 px-2 py-0.5 text-micro font-semibold text-good">Free</span>
      </h2>
      {state.imageDataUrl && (
        <figure className="mt-3 max-w-full overflow-hidden rounded-md border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element -- generated image */}
          <img src={state.imageDataUrl} alt="AI-generated image of your design" className="block h-auto w-full max-w-full" />
          <figcaption className="border-t border-line bg-rail px-3 py-2 text-micro text-zinc-deep">
            AI-generated from your choices. Indicative only, not a manufacturer’s product photo.
          </figcaption>
        </figure>
      )}
      {!signedIn ? (
        <p className="mt-2 text-sm text-graphite-soft">
          <Link href="/sign-in?next=/configure" className="font-medium text-signal hover:text-signal-hover">
            Sign in
          </Link>{' '}
          to generate a free, realistic image of your design, on a photo of your home if you like.
        </p>
      ) : (
        <form action={action} onSubmit={keepValuesOnSubmit(action)} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="spec" value={specJson} />
          <Field label="Photo of your home (optional)" htmlFor="preview-photo" hint="Add one to see the design in place.">
            <PhotoPicker id="preview-photo" name="photo" max={1} sending={pending} />
          </Field>
          <Field label="Notes (optional)" htmlFor="preview-note" hint={`${noteWords} / ${PREVIEW_NOTE_MAX_WORDS} words.`}>
            <Textarea id="preview-note" name="note" value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} placeholder="For example: keep the brick piers." />
          </Field>
          {state.error && (
            <p role="alert" className="text-sm text-bad">
              {state.error}
            </p>
          )}
          <Button type="submit" variant="secondary" disabled={pending || noteWords > PREVIEW_NOTE_MAX_WORDS}>
            {pending ? 'Generating… (up to a minute)' : state.imageDataUrl ? 'Regenerate, free' : 'Generate free AI image'}
          </Button>
        </form>
      )}
    </section>
  )
}
