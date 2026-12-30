import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TICKET_LIFETIME_MS, issueUploadTicket, readUploadTicket } from './upload-ticket'

const details = { userId: 'user_1', key: 'manual-submissions/direct-abc.pdf', filename: 'manual.pdf' }

describe('manual upload tickets', () => {
  beforeEach(() => vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role-test'))
  afterEach(() => vi.unstubAllEnvs())

  it('gives back what was issued, to the person it was issued to', () => {
    expect(readUploadTicket(issueUploadTicket(details), 'user_1')).toMatchObject(details)
  })

  it('is no use to anyone else, or after it runs out', () => {
    const ticket = issueUploadTicket(details, 1000)
    expect(readUploadTicket(ticket, 'user_2', 1000)).toBeNull()
    expect(readUploadTicket(ticket, 'user_1', 1000 + TICKET_LIFETIME_MS)).toBeNull()
  })

  it('refuses a ticket rewritten to point at another file', () => {
    const [payload, mac] = issueUploadTicket(details).split('.')
    const changed = JSON.parse(Buffer.from(payload, 'base64url').toString())
    changed.key = 'manual-submissions/someone-elses.pdf'
    const forged = Buffer.from(JSON.stringify(changed)).toString('base64url')
    expect(readUploadTicket(`${forged}.${mac}`, 'user_1')).toBeNull()
    for (const junk of ['', '.', 'a.b', 'a.b.c', payload]) expect(readUploadTicket(junk, 'user_1')).toBeNull()
  })
})
