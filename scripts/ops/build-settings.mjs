/**
 * What a production build needs before it is worth making. next.config.mjs
 * asks this at the start of `next build`, so a missing setting stops the
 * build with a plain message instead of going live as a broken site.
 *
 * Only names are ever returned, never values.
 */

const missing = (env, name) => !env[name]?.trim()

/** Built into the browser files, so they can't be added after the build. */
const ALWAYS = {
  NEXT_PUBLIC_SUPABASE_URL: 'sign-in and files',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'sign-in',
  NEXT_PUBLIC_SITE_URL: 'links in emails and payments',
}

/** Read while the site runs. Checked where the host shows them to the build. */
const ON_VERCEL = {
  DATABASE_URL: 'the database',
  DIRECT_URL: 'database changes',
  AUTH_SECRET: 'two-step sign-in and invoice links',
  SUPABASE_SERVICE_ROLE_KEY: 'files and new accounts',
  SUPABASE_STORAGE_BUCKET: 'files',
}

/** Everything wrong with these settings, in words. Empty means go ahead. */
export function buildSettingProblems(env) {
  // The Replit preview is a production build of an unfinished site.
  if (env.DOORLINK_PREVIEW === 'true' || env.DOORLINK_SETTINGS_CHECK === 'off') return []

  const live = env.VERCEL_ENV === 'production'
  const needed = { ...ALWAYS, ...(env.VERCEL ? ON_VERCEL : {}), ...(live ? { CRON_SECRET: 'reminders and job tidy-up' } : {}) }
  const problems = Object.entries(needed)
    .filter(([name]) => missing(env, name))
    .map(([name, use]) => `${name} is not set (needed for ${use}).`)

  if (live) {
    if (!missing(env, 'NEXT_PUBLIC_SITE_URL') && !/^https:\/\/(?!localhost)/.test(env.NEXT_PUBLIC_SITE_URL))
      problems.push('NEXT_PUBLIC_SITE_URL must be the public address, starting with https://.')
    if (env.DOORLINK_DEMO_MODE !== 'false') problems.push('DOORLINK_DEMO_MODE must be "false" on the live site.')
  } else if (env.VERCEL && /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY ?? '')) {
    problems.push('STRIPE_SECRET_KEY is a live key. Previews must use a test key, or they could charge real cards.')
  }
  // Supabase's shared pool mixes up Prisma's prepared statements without this.
  if (/:6543\//.test(env.DATABASE_URL ?? '') && !/[?&]pgbouncer=true/.test(env.DATABASE_URL))
    problems.push('DATABASE_URL uses port 6543, so it must end with ?pgbouncer=true&connection_limit=5.')
  return problems
}

export function assertBuildSettings(env) {
  const problems = buildSettingProblems(env)
  if (!problems.length) return
  throw new Error(
    `Build stopped: some settings need fixing first.\n${problems.map((problem) => `  - ${problem}`).join('\n')}\nChange them in the host's environment settings, then build again. docs/ENVIRONMENT.md says where each one comes from.\nBuilding only to test on your own machine? Add DOORLINK_SETTINGS_CHECK=off.`
  )
}
