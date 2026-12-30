# Settings Doorlink reads

Every setting the code looks for, what it is for and where it comes from.
This file never holds a value. Put values in the host's own settings page
(Vercel: Project → Settings → Environment Variables; Replit: Secrets), never
in the code, an email or a chat.

**Live** is the public site. **Preview** is the practice copy Vercel makes for
each change. They must not share a database or keys: see `MIGRATION.md`.

A name that starts with `NEXT_PUBLIC_` is built into the pages and anyone can
see it. Never put a secret in one. Changing one needs a new build.

## Needed

The build stops and lists the names if one of these is missing (the first
three on any host, the rest on Vercel). The check is in
`scripts/ops/build-settings.mjs`.

| Name | What it is for | Where to get it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sign-in and files | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sign-in | Same page, the public ("anon" or "publishable") key |
| `NEXT_PUBLIC_SITE_URL` | Links in emails, texts and payments | The site's own address, starting with `https://`, with no slash at the end |
| `DATABASE_URL` | The database, as the app uses it | Supabase → Connect → Transaction pooler (port 6543). Add `?pgbouncer=true&connection_limit=5` to the end |
| `DIRECT_URL` | The database, for changes to its tables | Supabase → Connect → Session pooler (port 5432) |
| `SUPABASE_SERVICE_ROLE_KEY` | Storing and opening files, undoing a failed sign-up | Supabase → Project Settings → API, the secret key. It can do anything: keep it private |
| `SUPABASE_STORAGE_BUCKET` | Which file store to use | The name of your private bucket, normally `doorlink-documents` |
| `AUTH_SECRET` | Two-step sign-in, invoice links, rate limits | Copy it from the old site exactly. For a new site: `openssl rand -hex 32` |
| `CRON_SECRET` | Lets only the scheduler run reminders and job tidy-up. Live only | `openssl rand -hex 32` |
| `DOORLINK_DEMO_MODE` | Shows the demo banner unless it is `false` | Set `false` on the live site |

## Needed for a feature

Leave these blank and the feature says it is not connected. Nothing pretends
to work. Admin → Integrations lists what is missing and tests each one.

| Name | What it is for | Where to get it |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | Plans, deposits, card payments | Stripe → Developers → API keys. A live key on the live site, a test key everywhere else (a Vercel preview refuses a live one) |
| `STRIPE_WEBHOOK_SECRET` | Trusting Stripe's messages about plans | Stripe → Webhooks, the `/api/webhooks/stripe` address |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | Trusting Stripe's messages about job and invoice payments | Stripe → Webhooks, the `/api/webhooks/stripe-connect` address, for connected accounts |
| `RESEND_API_KEY` | Sending email | Resend → API keys |
| `EMAIL_FROM` | Who email comes from, such as `Doorlink <alerts@yourdomain.com.au>` | An address on a domain verified in Resend |
| `RESEND_WEBHOOK_SECRET` | Showing an invoice email as delivered or bounced | Resend → Webhooks |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Reminder texts | Twilio console, front page |
| `TWILIO_FROM` | Who texts come from | A Twilio +61 number or Messaging Service SID |
| `ANTHROPIC_API_KEY` | First check of a manual someone sends in | Anthropic Console → API keys |
| `OPENAI_API_KEY` | Photo preview of a design | OpenAI → API keys |

## Optional

| Name | What it does | When to set it |
| --- | --- | --- |
| `MFA_ENCRYPTION_KEY` | Locks the two-step sign-in secrets. `AUTH_SECRET` is used without it | If the old site has one, copy it exactly. Changing or adding it later locks people out of two-step sign-in |
| `TRUSTED_PROXY_HOPS` | How many of the host's own proxies add to the visitor's address, so nobody can fake theirs to dodge rate limits | Leave blank on Vercel, which replaces the address itself. On Replit see `OPERATIONS.md` section 5 |
| `MFA_REQUIRE_ADMIN` | `true` makes admins use two-step sign-in outside the live site too | Testing. The live site always requires it |
| `NEXT_PUBLIC_FEATURE_3D_V2` | `1` turns on the newer 3D pages | When you decide to show them |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Nothing yet. Phone notifications are not built | Leave blank |

## Development, tests and scripts only

Never set these on the live site.

| Name | What it does |
| --- | --- |
| `DOORLINK_PREVIEW` | `true` makes the Replit design preview build. `npm run preview` sets it |
| `DOORLINK_SETTINGS_CHECK` | `off` skips the build's settings check, to try a build on your own machine |
| `DOORLINK_RATE_LIMITS` | `off` turns rate limits off. Ignored in production |
| `DOORLINK_EMAIL_OUTBOX` | `1` writes emails to `.outbox/` instead of sending. Ignored in production |
| `DOORLINK_DB_TESTS` | `1` runs the database tests. `npm run test:db` sets it |
| `SOURCE_DATABASE_URL`, `TARGET_DATABASE_URL` | The two databases for `scripts/ops/copy-database.sh` and `verify-copy.mjs` |
| `FILL_FROM_DATABASE` | `1` makes `scripts/ops/test-copy.sh` start from your local data |
| `MANUALS_VERIFY_DELAY_MS`, `MANUALS_VERIFY_LIMIT`, `MANUALS_VERIFY_TIMEOUT_MS` | Pace of `npm run manuals:verify` |
| `MANUALS_HARVEST_DELAY_MS`, `MANUALS_HARVEST_FOLLOW_BUDGET`, `MANUALS_HARVEST_TIMEOUT_MS` | Pace of `npm run manuals:harvest` |

## Set by the host

`NODE_ENV`, `PORT`, `HOSTNAME`, `VERCEL`, `VERCEL_ENV` and
`VERCEL_GIT_COMMIT_SHA` are filled in for you. Don't add them yourself.
