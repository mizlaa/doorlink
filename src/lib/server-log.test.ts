import { describe, expect, it } from 'vitest'
import { scrub, serverErrorLine } from './server-log'

const line = (error: unknown) => serverErrorLine(error, { method: 'POST' }, { routePath: '/jobs/[id]', routeType: 'action' }, new Date('2026-12-30T00:00:00Z'))

describe('serverErrorLine', () => {
  it('says what failed and where, on one line', () => {
    const error = Object.assign(new Error('Sign-in required'), { digest: '123' })
    const json = JSON.stringify(line(error))
    expect(json).not.toContain('\n')
    expect(JSON.parse(json)).toMatchObject({ level: 'error', event: 'server_error', time: '2026-12-30T00:00:00.000Z', digest: '123', name: 'Error', message: 'Sign-in required', route: '/jobs/[id]', kind: 'action', method: 'POST' })
  })

  it('keeps a database error’s code but never its text, which can quote the row', () => {
    const error = Object.assign(new Error('Unique constraint failed: Sam Lee 12 Kent St'), { name: 'PrismaClientKnownRequestError', code: 'P2002' })
    const out = line(error)
    expect(out.code).toBe('P2002')
    expect(out.message).toBeUndefined()
    expect(JSON.stringify(out)).not.toContain('Kent')
  })

  it('leaves the message out of the stack, even when it runs over several lines', () => {
    const error = new Error('Bad\nsam@example.com\n0412 345 678')
    const out = JSON.stringify(line(error))
    expect(out).not.toContain('sam@example.com')
    expect(out).not.toContain('0412')
  })

  it('copes with something thrown that is not an error', () => {
    expect(line('boom')).toMatchObject({ name: 'Error', event: 'server_error' })
    expect(line(null)).toMatchObject({ name: 'Error' })
  })
})

describe('scrub', () => {
  it.each([
    ['No account for sam.lee+door@example.com.au', 'sam'],
    ['Could not text +61 412 345 678', '412'],
    ['fetch https://x.supabase.co/object/private?token=abc failed', 'token'],
    ['connect postgresql://user:secret@host:5432/db', 'secret'],
    ['Invalid name "Sam Lee"', 'Lee'],
    ['Job cmf3k2v9a0001 not found', 'cmf3k2'],
  ])('takes personal details out of %s', (message, leaked) => {
    expect(scrub(message)).not.toContain(leaked)
  })
})
