import { describe, expect, it } from 'vitest'
import type { MotorCandidate } from '@/lib/motors/specs'
import { checkDesign, fittingQuestions, readMm, roomNeed, ruleProductFor, whyNot } from './checks'
import { applyDoorStyle, DESIGNER_START_SPEC, PRODUCT_TYPES, SIZE_LIMITS, specForType, type ProductType } from './options'

const make = (type: ProductType) => specForType(DESIGNER_START_SPEC, type)
const TYPES = PRODUCT_TYPES.map((type) => type.id as ProductType)

const motor = (over: Partial<MotorCandidate>): MotorCandidate => ({
  id: 'm', slug: 'm', manufacturer: 'Nice', manufacturerSlug: 'nice', modelCode: 'M1', name: 'M1', operator: 'sliding', maxGateKg: 400, ...over,
})

describe('readMm', () => {
  const read = (raw: string) => readMm(raw, SIZE_LIMITS.widthMm, 'width')
  it('accepts millimetres however they are written', () => {
    expect(read('4800')).toEqual({ ok: true, mm: 4800 })
    expect(read(' 4,800 mm ')).toEqual({ ok: true, mm: 4800 })
    expect(read('1800')).toEqual({ ok: true, mm: 1800 })
    expect(read('6000')).toEqual({ ok: true, mm: 6000 })
  })
  it('offers the size meant when metres or centimetres are typed', () => {
    expect(read('4.8')).toMatchObject({ ok: false, suggestMm: 4800 })
    expect(read('240')).toMatchObject({ ok: false, suggestMm: 2400 })
  })
  it('explains the range and never guesses outside it', () => {
    for (const raw of ['1799', '6001', '50']) {
      const result = read(raw)
      expect(result).toMatchObject({ ok: false, error: expect.stringContaining('1800 to 6000 mm') })
      expect(result).not.toHaveProperty('suggestMm')
    }
    expect(read('')).toMatchObject({ ok: false })
    expect(read('wide')).toMatchObject({ ok: false })
  })
  it('lets measured clear space be zero', () => {
    expect(readMm('0', { min: 0, max: 50000 }, 'space')).toEqual({ ok: true, mm: 0 })
    expect(readMm('3', { min: 0, max: 50000 }, 'space')).toMatchObject({ suggestMm: 3000 })
  })
})

describe('room to open', () => {
  it('stops a sliding gate with less run-back than its own width', () => {
    const gate = make('sliding-gate')
    expect(checkDesign(gate, { 'slide-right': 3999 })).toMatchObject([{ level: 'stop', step: 'size' }])
    expect(checkDesign(gate, { 'slide-right': 4000 })).toEqual([])
    expect(checkDesign(gate, {})).toEqual([])
  })
  it('does not hold the other side’s measurement against a gate turned around', () => {
    expect(checkDesign({ ...make('sliding-gate'), slideDirection: 'left' }, { 'slide-right': 100 })).toEqual([])
  })
  it('offers two leaves when one is too long to swing, and the fix clears it', () => {
    const gate = { ...make('swing-gate'), leaves: '1' }
    const room = { 'swing-in': 2000 }
    const [check] = checkDesign(gate, room)
    expect(check.fix?.set).toEqual({ leaves: '2' })
    expect(checkDesign({ ...gate, ...check.fix?.set }, room)).toEqual([])
    expect(checkDesign(gate, { 'swing-in': 1000 })[0].fix).toBeUndefined()
  })
  it('blocks picking a single leaf that would not fit, and says why', () => {
    expect(whyNot(make('swing-gate'), 'leaves', '1', { 'swing-in': 2000 })).toMatch(/3\.6 m.*2\.0 m/)
    expect(whyNot(make('swing-gate'), 'leaves', '1', {})).toBeNull()
  })
  it('asks for no opening room where nothing swings or slides past', () => {
    expect(roomNeed(make('fence'))).toBeNull()
    expect(roomNeed(make('window-shutter'))).toBeNull()
    expect(roomNeed(DESIGNER_START_SPEC)).toBeNull()
  })
})

describe('option clashes', () => {
  it('won’t put windows in a glass door', () => {
    const glass = applyDoorStyle(DESIGNER_START_SPEC, 'full-view')
    expect(checkDesign(glass)).toEqual([])
    const [check] = checkDesign({ ...glass, windows: 'top-row' })
    expect(check).toMatchObject({ level: 'stop', fix: { set: { windows: 'none' } } })
    expect(whyNot(glass, 'windows', 'top-row')).toBeTruthy()
    expect(whyNot(DESIGNER_START_SPEC, 'windows', 'top-row')).toBeNull()
  })
  it('finds nothing wrong with any product as it starts', () => {
    for (const type of TYPES) expect(checkDesign(make(type)), type).toEqual([])
  })
})

describe('motors', () => {
  const gate = make('sliding-gate')
  it('asks, never stops, when nothing in the catalogue is rated for it', () => {
    expect(checkDesign({ ...gate, material: 'solid-steel', widthMm: 8000 }, {}, [motor({})])).toMatchObject([{ id: 'motor', level: 'ask' }])
  })
  it('suggests any brand when only the chosen one has no match', () => {
    const [check] = checkDesign({ ...gate, motorBrand: 'bft' }, {}, [motor({})])
    expect(check).toMatchObject({ level: 'ask', fix: { set: { motorBrand: 'any' } } })
  })
  it('stays quiet with a match, no catalogue, or no motor', () => {
    expect(checkDesign(gate, {}, [motor({})])).toEqual([])
    expect(checkDesign(gate, {}, [])).toEqual([])
    expect(checkDesign({ ...gate, operation: 'manual' }, {}, [motor({ maxGateKg: 1 })])).toEqual([])
  })
})

describe('fitting questions', () => {
  it('asks something about every product, always as a question', () => {
    for (const type of TYPES) {
      const questions = fittingQuestions(make(type))
      expect(questions.length, type).toBeGreaterThan(2)
      for (const question of questions) expect(question).toContain('?')
    }
  })
  it('asks about power only when there is a motor', () => {
    const gate = make('sliding-gate')
    expect(fittingQuestions(gate).join()).toMatch(/power/i)
    expect(fittingQuestions({ ...gate, operation: 'manual' }).join()).not.toMatch(/power/i)
  })
})

it('names every product the way the rules register does', () => {
  expect(TYPES.map(ruleProductFor)).toEqual([
    'garage-door', 'garage-door', 'garage-door', 'sliding-gate', 'swing-gate', 'pedestrian-gate', 'fence', 'window-shutter', 'roller-shutter',
  ])
})
