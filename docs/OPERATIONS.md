# Operating Doorlink: setup, security and checks

This covers the scheduling, invoicing, branding and security features added
in November 2026, and what has to be configured on the host before real
customers use them. Everything below was verified **locally only** (a local
Postgres 16 database and the Next.js dev and production builds in a cloud
container). Nothing was run against staging or production.

## 1. Database changes (needs your approval before production)

Changes are kept in `prisma/migrations`, in order, and each is applied once.

| File | What it does |
| --- | --- |
| `prisma/migrations/0_init` | The whole database as production has it today, including the no-double-booking and money rules |
| Later folders in `prisma/migrations` | One change each. They only add |
| `prisma/rls.sql` | Row level security on every table (no policies), so Supabase's public API returns nothing |

```bash
# A new, empty database:
npm run db:deploy        # all migrations, row security, then the rows the app needs

# A database first made with `prisma db push` (production today), once only.
# Back up first (section 6), and try it on a copy.
npm run db:check         # look first: only LegalAcceptance and ContactMessage should be missing, or nothing
npm run db:constraints
npx prisma migrate resolve --applied 0_init
npm run db:deploy

# Either way, confirm nothing is left to apply ("No difference detected." and
# "All 6 database rules are in place."):
npm run db:check
```

`migrate resolve` runs nothing. It records that the first migration is already
there. Skipping it makes `db:deploy` stop safely with error P3005.

The newer migrations skip tables that `db:push` already made. If `db:deploy`
says P3009 ("found failed migrations"), follow "If it gets stuck" in
`MIGRATION.md`. `scripts/ops/test-upgrade.sh` tests all of this.

The last part of `db:deploy` is `npm run db:reference`. It adds the rows the
app can't do without: the services installers and customers choose from, the
trade plan, the fee rate and the inspection checklists. They are listed in
`src/lib/reference-data.ts`. It only adds what is missing, so it is safe to run
again on the live database and never undoes a change made in Admin. The demo
seed (`db:seed`, never on the live database) uses the same list.

To change the database: edit `prisma/schema.prisma`, run `npm run db:migrate`
on a local database, and commit the new folder. Write new tables with
`IF NOT EXISTS`. `npm run db:push` is still fine for a throwaway local
database, but never use it on production. The older
`prisma/sql/2026-11-operations.sql` is history: `0_init` includes it.

Replit note: the enum `AssetType` is mapped to `asset_type` in the schema. If
a database still has the old name, `prisma db push` will offer to drop data;
rename instead: `ALTER TYPE "AssetType" RENAME TO asset_type;`.

## 2. Settings

Every setting, what it is for and where to get it is in `ENVIRONMENT.md`.
A production build stops, and names what is missing, when a needed one is
not set. Moving to Vercel and Supabase is in `MIGRATION.md`.

## 3. Provider settings

**Stripe (Connect).** In the Stripe dashboard → Developers → Webhooks, add an
endpoint `https://<site>/api/webhooks/stripe-connect` listening to
**events on Connected accounts**: `checkout.session.completed`,
`checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `checkout.session.expired`,
`payment_intent.payment_failed`, plus the account and charge events the
existing job payments already use. Copy its signing secret into
`STRIPE_CONNECT_WEBHOOK_SECRET`. An invoice payment is shown as paid only
when this signed event arrives; returning from Stripe shows "waiting for the
card provider to confirm".

**Resend.** Verify the sending domain (SPF/DKIM). Add a webhook to
`https://<site>/api/webhooks/resend` for `email.delivered`, `email.bounced`
and `email.complained`; put its secret in `RESEND_WEBHOOK_SECRET`. Without
it, invoice emails show as "Sent" (accepted by Resend), never "Delivered".

**Supabase Auth.** Keep Authentication → Providers → Email → **Confirm email**
on. Accounts are matched by email address, so an unproved address must never
get in: the app refuses a login whose address isn't confirmed, but with the
setting off Supabase marks every address as confirmed. After signing up,
people see "Check your email to finish signing up", with a button to send it
again. Signing in too early shows the same thing. `@demo.doorlink`
accounts are always refused in production. URL configuration: set the
Site URL to `https://<site>` (the emailed links start with it) and add
`https://<site>/auth/confirm` to the redirect URLs. Set the "Confirm signup"
email template's link to
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/welcome`
so it works on any phone or computer, and set the "Reset
password" email template's link to
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`.

**Scheduled jobs.** On Vercel these are in `vercel.json` and start by
themselves on the live site once `CRON_SECRET` is set. Replit Deployments has
no built-in cron for autoscale/GCE apps; use Replit's Scheduled Deployments or
any external scheduler to call:

```
GET https://<site>/api/cron/reminders   (hourly)   Authorization: Bearer $CRON_SECRET
GET https://<site>/api/cron/jobs        (daily)    Authorization: Bearer $CRON_SECRET
```

Both are safe to run twice: each reminder is claimed before it is sent.
Reminders go out five at a time. Any not reached in one run stay unclaimed and
go in the next (`leftForNextRun` in the answer).

**SMS (Twilio).** Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and
`TWILIO_FROM`. Each text asks Twilio to report its status to
`https://<site>/api/webhooks/twilio` (signed with the auth token and
verified), so there is no dashboard webhook to add. A visit records
"SMS sent" only when Twilio accepts the message, and "delivered" or
"failed" only when Twilio reports it. A trial account texts verified numbers
only.

**Push notifications.** Not built. The VAPID variables have no effect yet.

**Checking each one.** Admin → Integrations lists every service, the
variable names still missing (never their values), the callback URLs to
register, and a "Check connection" button that makes one read-only call
(nothing is sent, charged or written). Each check is recorded in the audit
log as `integration.check`.

## 4. Two-step sign-in and account recovery

- Any account can turn it on at **Account → Sign-in security**. Admin
  accounts must (in production the admin area redirects them there).
- Once on, the account counts as signed out everywhere until a code is
  entered; the code is remembered in that browser for 12 hours.
- Lost phone: use one of the ten recovery codes (each works once; the
  owner is notified and told how many remain).
- Lost phone **and** codes: another admin opens **Admin → Users**, checks
  the person's identity outside Doorlink, and uses **Reset two-step** with a
  written reason (recorded in the audit log, the person is notified).
- The only admin is locked out: whoever has database access runs
  `npm run mfa:reset -- person@example.com "how identity was confirmed"`.
- Password reset (Supabase sign-in): **Sign in → Forgot your password?**.
  Rate limited, and it gives the same answer whether or not the account
  exists.

## 5. Hosting and edge protection

**Watching it.** `/api/health` answers 200 when the app and database both
work and 503 when they don't: point an uptime monitor at it. Each server error
adds one line of JSON to the host's log (`"event":"server_error"`) with the
route, the error's kind and the code shown to the visitor, and no personal
details. Next also prints its own, longer version of the same error, which can
include the error's full text, so keep log access to people you trust.

**Browser rules.** Pages send `Content-Security-Policy-Report-Only`: the
browser console notes anything unexpected and blocks nothing. After a week on
the live site with a clean console (try the designer, uploads and card
payments), rename the header in `next.config.mjs` to enforce it.

**On Vercel** leave `TRUSTED_PROXY_HOPS` blank. Vercel replaces
`X-Forwarded-For` itself, so it can't be forged. Putting another proxy such as
Cloudflare in front changes that: review it first.

**On Replit (today).** Doorlink runs as a Replit Deployment (`deploymentTarget = "gce"`,
`npm run build` then `npm run start`) with Replit Postgres. Replit
terminates TLS and proxies requests; it does not offer a configurable WAF.
What the app does itself:

- Database-backed rate limits on sign-in (per network and per account),
  registration, password reset, two-step codes, public forms, quote
  comparison, measure requests, invoice links and invoice sending.
- Security headers: `X-Frame-Options: DENY`, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`, and HSTS in production.
- `TRUSTED_PROXY_HOPS`: send a request to the deployed site and log the
  `X-Forwarded-For` header. If Replit's proxy *appends* the client address,
  set this to the number of proxy entries after it (usually `1`). Until it
  is set the first entry is used, which a determined attacker can forge to
  dodge per-network limits (per-account limits still apply).
- If you need bot protection or a WAF, put Cloudflare (or similar) in front
  of the custom domain.

## 6. Backups

`scripts/ops/backup-restore-check.sh` dumps the database, restores it into
a scratch database on the same server, compares every table's row count,
checks the no-double-booking constraint survived, and drops the scratch
copy. Run it before applying section 1 and on a schedule. Local result
(11 Nov 2026): 109 tables restored, every count matched, constraint present.

`scripts/ops/copy-database.sh` and `scripts/ops/verify-copy.mjs` copy the
database to another server and prove the copy (steps in `MIGRATION.md`).

## 7. Checks you can rerun

CI runs the types, lint, tests, a production build with made-up settings, the
database tests on a fresh Postgres and `npm audit` for every pull request to
`main`. It never deploys.

| Command | What it proves | Where it ran |
| --- | --- | --- |
| `npm test` | 1,182 unit tests (GST maths, time zones incl. Sydney daylight saving, calendar layout, TOTP RFC vectors, logo builder, webhook signatures…) | Local |
| `npm run test:db` | Two companies + two customers on a real database: isolation, concurrent bookings, double issue, duplicate payments, repeated card notifications, failed then retried email | Local Postgres |
| `npm run lint`, `npx tsc --noEmit`, `npm run build` | Lint (0 errors), types, production build | Local |
| `npm audit --omit=dev` | 0 known vulnerabilities in the live site (30 Dec 2026). The full `npm audit` still lists `tar`, used only by the phone app build tool, fixed only in that tool's next major version (Capacitor 9) | Local |
| `scripts/ops/test-copy.sh` | The copy and check scripts, including failures and tampering, between two throwaway databases | Local Postgres |
| `scripts/ops/backup-restore-check.sh` | Restore works | Local |
