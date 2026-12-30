import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LEGAL_CATALOGUE, legalMeta } from './catalogue'
import { ACCEPTANCE_FIELD, VERSIONS_FIELD, documentsFor, readAcceptance, recordAcceptance, versionStamp } from './acceptance'
import { allSolicitorQuestions, legalDocument, SUPERSEDED } from './index'
import { missingOperatorDetails, OPERATOR } from './operator'
import published from './published.json'
import type { LegalDocument } from './types'

const ISO = /^\d{4}-\d{2}-\d{2}$/
const textOf = (doc: LegalDocument) =>
  [doc.summary, ...doc.sections.flatMap((s) => [s.heading, ...s.body.flatMap((b) => (typeof b === 'string' ? [b] : 'list' in b ? b.list : []))])]
const hashOf = (doc: LegalDocument) =>
  createHash('sha256')
    // Solicitor notes are for admins, so changing one is not a new version.
    .update(JSON.stringify([doc.summary, doc.sections.map(({ id, heading, body }) => [id, heading, body])]))
    .digest('hex')
    .slice(0, 16)

describe.each(LEGAL_CATALOGUE)('$title', (meta) => {
  const doc = legalDocument(meta.id)!.document

  it('has a version, dates and a history that leads with the version in force', () => {
    expect(meta.version).toMatch(/^\d+\.\d+$/)
    expect(meta.effectiveDate).toMatch(ISO)
    expect(meta.reviewBy).toMatch(ISO)
    expect(meta.reviewBy > meta.effectiveDate).toBe(true)
    expect(meta.history[0]).toMatchObject({ version: meta.version, date: meta.effectiveDate })
    for (const entry of meta.history) {
      expect(entry.date).toMatch(ISO)
      expect(entry.summary.trim()).not.toBe('')
    }
    const dates = meta.history.map((entry) => entry.date)
    expect([...dates].sort().reverse()).toEqual(dates)
  })

  it('has no blank section and no repeated section id', () => {
    expect(doc.id).toBe(meta.id)
    expect(doc.sections.length).toBeGreaterThan(2)
    expect(new Set(doc.sections.map((s) => s.id)).size).toBe(doc.sections.length)
    for (const section of doc.sections) expect(section.body.length, section.id).toBeGreaterThan(0)
    for (const line of textOf(doc)) expect(line.trim()).not.toBe('')
    for (const section of doc.sections)
      for (const question of section.solicitor ?? []) expect(question.trim().length).toBeGreaterThan(20)
  })

  it('does not try to take away consumer rights', () => {
    const text = textOf(doc).join('\n')
    expect(text).not.toMatch(/no refunds?\b|at your own risk|as is\b|to the (maximum|fullest) extent|sole discretion|we accept no (liability|responsibility)|without notice|non-refundable/i)
    expect(text).not.toContain('—')
  })

  it('keeps every earlier version readable', () => {
    for (const entry of meta.history) expect(legalDocument(meta.id, entry.version), `${meta.id}@${entry.version}`).not.toBeNull()
  })

  it('has not been edited without a new version number', () => {
    const key = `${meta.id}@${meta.version}`
    expect(
      (published as Record<string, string>)[key],
      `The text of ${key} changed. If it has been published, give it a new version (docs/LEGAL.md). Hash: "${key}": "${hashOf(doc)}"`
    ).toBe(hashOf(doc))
  })
})

it('keeps replaced versions exactly as they were published', () => {
  for (const [key, doc] of Object.entries(SUPERSEDED)) expect((published as Record<string, string>)[key]).toBe(hashOf(doc))
})

it('does not show a version that never existed', () => {
  expect(legalDocument('terms', '99.0')).toBeNull()
})

it('lists the operator details still missing instead of making them up', () => {
  expect(missingOperatorDetails({ ...OPERATOR, legalName: ' ', abn: null })).toEqual(expect.arrayContaining(['Legal name', 'ABN']))
  expect(
    missingOperatorDetails({ legalName: 'a', abn: 'b', address: 'c', email: 'd', phone: 'e', privacyContact: 'f' })
  ).toEqual([])
})

it('docs/LEGAL.md carries every solicitor question', () => {
  const guide = readFileSync('docs/LEGAL.md', 'utf8')
  for (const { question } of allSolicitorQuestions()) expect(guide).toContain(question)
})

describe('accepting', () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData()
    for (const [key, value] of Object.entries(fields)) data.set(key, value)
    return data
  }

  it('asks trades for the provider terms and customers not', () => {
    expect(documentsFor('sign-up', 'CUSTOMER')).not.toContain('providers')
    for (const role of ['TECHNICIAN', 'SUPPLIER', 'MANUFACTURER']) expect(documentsFor('sign-up', role)).toContain('providers')
  })

  it('asks a pack buyer for the terms that say what the pack is', () => {
    expect(documentsFor('compliance-pack')).toEqual(['providers', 'refunds'])
  })

  it('refuses an unticked box', () => {
    const result = readAcceptance(form({ [VERSIONS_FIELD]: versionStamp(documentsFor('booking')) }), 'booking')
    expect(result.ok).toBe(false)
  })

  it('refuses versions other than the ones in force', () => {
    expect(readAcceptance(form({ [ACCEPTANCE_FIELD]: 'on', [VERSIONS_FIELD]: 'booking@0.0,refunds@0.0' }), 'booking').ok).toBe(false)
    expect(readAcceptance(form({ [ACCEPTANCE_FIELD]: 'on' }), 'booking').ok).toBe(false)
  })

  it('refuses a trade sign-up that only showed the customer terms', () => {
    const shown = versionStamp(documentsFor('sign-up', 'CUSTOMER'))
    expect(readAcceptance(form({ [ACCEPTANCE_FIELD]: 'on', [VERSIONS_FIELD]: shown }), 'sign-up', 'TECHNICIAN').ok).toBe(false)
  })

  it('records each document with the version accepted and what it was for', async () => {
    const documents = documentsFor('payment')
    const result = readAcceptance(form({ [ACCEPTANCE_FIELD]: 'on', [VERSIONS_FIELD]: versionStamp(documents) }), 'payment')
    if (!result.ok) throw new Error(result.error)
    let written: unknown
    const tx = { legalAcceptance: { createMany: async (args: { data: unknown }) => (written = args.data) } }
    await recordAcceptance(tx as never, 'user-1', result.accepted, 'job-1')
    expect(written).toEqual(
      documents.map((document) => ({ document, version: legalMeta(document).version, context: 'payment', userId: 'user-1', contextRef: 'job-1' }))
    )
  })
})
