import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import test from 'node:test'
import { serviceSection, writeServiceFile } from './pg-connection.mjs'

test('reads an address, including a password with symbols, and drops Prisma’s own settings', () => {
  const section = serviceSection('source', 'postgresql://post%40gres:p%23a%2Fs%3D@db.example.com/door?schema=public&pgbouncer=true&sslmode=require', 'X')
  assert.equal(section, '[source]\nhost=db.example.com\nport=5432\ndbname=door\nuser=post@gres\npassword=p#a/s=\nsslmode=require\n')
})

test('refuses a missing, mistyped or pooled address without repeating it', () => {
  for (const [address, reason] of [
    [undefined, /not set/],
    ['', /not set/],
    ['secret-host/db', /postgresql:/],
    ['https://u:secret@h/db', /postgresql:/],
    ['postgresql://u:secret@h:6543/db', /6543/],
    ['postgresql://u:secret%0Ahost=evil@h/db', /line break/],
  ])
    assert.throws(() => serviceSection('source', address, 'SOURCE_DATABASE_URL'), (error) => reason.test(error.message) && !error.message.includes('secret') && error.message.includes('SOURCE_DATABASE_URL'))
})

test('the connection file is private and can be removed', () => {
  const made = writeServiceFile({ source: 'A' }, { A: 'postgresql://u:p@h/db' })
  assert.equal(statSync(made.file).mode & 0o777, 0o600)
  assert.match(readFileSync(made.file, 'utf8'), /^\[source\]/)
  made.remove()
  assert.equal(existsSync(made.directory), false)
})
