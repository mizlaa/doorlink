import assert from 'node:assert/strict'
import test from 'node:test'
import { assertBuildSettings, buildSettingProblems } from './build-settings.mjs'

const browser = { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', NEXT_PUBLIC_SITE_URL: 'https://doorlink.example' }
const vercel = {
  ...browser,
  VERCEL: '1',
  DATABASE_URL: 'postgresql://u:pw-secret@h:6543/postgres?pgbouncer=true&connection_limit=5',
  DIRECT_URL: 'postgresql://u:pw-secret@h:5432/postgres',
  AUTH_SECRET: 'a',
  SUPABASE_SERVICE_ROLE_KEY: 's',
  SUPABASE_STORAGE_BUCKET: 'b',
}
const live = { ...vercel, VERCEL_ENV: 'production', CRON_SECRET: 'c', DOORLINK_DEMO_MODE: 'false' }

test('a full set of settings goes ahead', () => {
  assert.deepEqual(buildSettingProblems(browser), [])
  assert.deepEqual(buildSettingProblems({ ...vercel, VERCEL_ENV: 'preview' }), [])
  assert.deepEqual(buildSettingProblems(live), [])
})

test('a missing or blank setting stops the build and is named', () => {
  assert.equal(buildSettingProblems({}).length, 3)
  assert.match(buildSettingProblems({ ...browser, NEXT_PUBLIC_SUPABASE_URL: '  ' })[0], /NEXT_PUBLIC_SUPABASE_URL/)
  assert.match(buildSettingProblems({ ...live, CRON_SECRET: '' })[0], /CRON_SECRET/)
  assert.match(buildSettingProblems({ ...vercel, DATABASE_URL: undefined })[0], /DATABASE_URL/)
})

test('the Replit preview and a local test build are let through', () => {
  assert.deepEqual(buildSettingProblems({ DOORLINK_PREVIEW: 'true' }), [])
  assert.deepEqual(buildSettingProblems({ DOORLINK_SETTINGS_CHECK: 'off' }), [])
})

test('the live site needs its public address and demo mode off', () => {
  assert.equal(buildSettingProblems({ ...live, NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' }).length, 1)
  assert.equal(buildSettingProblems({ ...live, NEXT_PUBLIC_SITE_URL: 'https://localhost:3000' }).length, 1)
  assert.equal(buildSettingProblems({ ...live, DOORLINK_DEMO_MODE: undefined }).length, 1)
})

test('a preview may not hold a live Stripe key, the live site may', () => {
  assert.equal(buildSettingProblems({ ...vercel, VERCEL_ENV: 'preview', STRIPE_SECRET_KEY: 'sk_live_abc' }).length, 1)
  assert.deepEqual(buildSettingProblems({ ...vercel, VERCEL_ENV: 'preview', STRIPE_SECRET_KEY: 'sk_test_abc' }), [])
  assert.deepEqual(buildSettingProblems({ ...live, STRIPE_SECRET_KEY: 'sk_live_abc' }), [])
})

test('the pooled address must say it is pooled', () => {
  assert.equal(buildSettingProblems({ ...vercel, DATABASE_URL: 'postgresql://u:p@h:6543/postgres' }).length, 1)
})

test('the message never contains a value', () => {
  assert.throws(
    () => assertBuildSettings({ ...vercel, DATABASE_URL: 'postgresql://u:pw-secret@h:6543/postgres', STRIPE_SECRET_KEY: 'sk_live_abc' }),
    (error) => !error.message.includes('pw-secret') && !error.message.includes('sk_live_abc') && error.message.includes('Build stopped')
  )
})
