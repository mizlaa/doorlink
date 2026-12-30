# Moving Doorlink off Replit

A step by step for the owner. Nothing here has been done yet: the code is
ready, but no account has been connected and no live data has been touched.
Replit stays the live site until you say to switch.

Buttons in these services get renamed now and then. If a name here doesn't
match, look for the closest one.

## What you end up with

```
   Visitors → your domain → Vercel (runs the app, Sydney)
                               ├── Supabase (database, sign-in, files, Sydney)
                               ├── Stripe, Resend, Twilio, OpenAI, Anthropic (as now)
   GitHub (the code) ──────────┘
     every change gets a private preview; you press Promote to go live
```

| | Today | After |
| --- | --- | --- |
| Runs the app | Replit | Vercel Pro, Sydney (`syd1`) |
| Database | Replit Postgres | Supabase Pro, Sydney (`ap-southeast-2`) |
| Sign-in and files | Supabase | Supabase, the same project if it is in Sydney |
| Reminders and job tidy-up | Not scheduled | Vercel, from `vercel.json` |
| Code | GitHub | GitHub, no change |

## What it costs

Published prices as at December 2026, in US dollars. They came from search
results, not a checkout page, so **confirm each one before you pay**. GST may
be added.

| | A month |
| --- | --- |
| Vercel Pro, one person (includes US$20 of use) | $20 |
| Supabase Pro | $25 |
| **Total** | **$45, about A$69** |
| Second Supabase project for previews (recommended) | about $10 |

Vercel charges for use past the included amount. Set a spending limit on the
first day (step 2). Vercel's free plan is for non-commercial use only, so it
can't be used for Doorlink. Stripe, Resend, Twilio, OpenAI and Anthropic keep
charging as they do now. For a few weeks you will pay for Replit as well.

## What I need from you

- [ ] **Vercel** account on Pro, with a card, connected to GitHub `mizlaa/doorlink`
- [ ] **Supabase** owner access, on Pro, with a card
- [ ] **Replit** access to the production database, Secrets and Deployments
- [ ] **Your domain's** login (wherever you bought it)
- [ ] For the features you use: **Resend**, **Stripe**, **Twilio**, **OpenAI**, **Anthropic**

Type every key into the service's own settings page. Never send one in a chat
or email.

## Step 1. Supabase

1. Open the existing project → Project Settings → General and read its region.
   - **`ap-southeast-2` (Sydney):** keep it and upgrade it to Pro. Logins and
     files stay where they are. Check Table Editor → `public` is empty.
   - **Anywhere else:** a region can't be changed. Make a new Sydney project.
     Logins and files must then move too
     ([Supabase's guide](https://supabase.com/docs/guides/troubleshooting/migrating-auth-users-between-projects)).
     Stop here and ask for help with that part: the scripts below copy the
     database only, not logins or files.
2. Authentication → Providers → Email: **Confirm email must be on.** Accounts
   are matched by email address, so this is what stops someone signing up with
   another person's address.
3. Authentication → URL Configuration: add `https://<your site>/auth/confirm`
   to the redirect addresses.
4. Authentication → Email Templates. Set the links to:
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/welcome`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
5. Authentication → SMTP: use Resend. Supabase's built-in sender allows only a
   couple of emails an hour.
6. Storage: the bucket (normally `doorlink-documents`) must exist and be
   **private**. Set its file size limit to 25 MB.
7. Project Settings → API: turn the **Data API off**. Doorlink doesn't use it.
8. Make a second project, `doorlink-staging`, also in Sydney, for previews.

## Step 2. Vercel

1. Add New → Project → choose `mizlaa/doorlink`. **Don't press Deploy yet.**
   The region, build and schedules are already in `vercel.json`.
2. Add the settings from `ENVIRONMENT.md`, twice:

   | | Production | Preview |
   | --- | --- | --- |
   | Supabase and database | The live project | `doorlink-staging` |
   | Stripe | Leave blank until switch day | Test keys |
   | Resend, Twilio | Leave blank until switch day | Always blank |
   | OpenAI, Anthropic | Real keys | Blank |
   | `AUTH_SECRET`, `MFA_ENCRYPTION_KEY` | **Copied exactly from Replit** | New ones |
   | `CRON_SECRET` | New | Not needed |
   | `DOORLINK_DEMO_MODE` | `false` | `true` |

   Leaving Resend and Twilio blank matters: Vercel starts the hourly
   reminders as soon as there is a live build, and customers must not hear
   from both sites.
3. Settings → Environments → Production: production branch `main`, and turn
   **off** "Auto-assign custom production domains". A change merged to `main`
   is then built and waits. It goes live only when you press **Promote to
   Production**.
4. Settings → Billing → Spend Management: set a low limit (say US$20) and
   turn on the alerts.
5. Settings → Deployment Protection: keep previews private.
6. GitHub → repository Settings → Branches → `main`: require the CI checks
   `verify`, `build`, `database` and `dependencies`.

If a setting is missing, the build stops and names it.

## Step 3. Practise the copy

Do this on `doorlink-staging`, not the live project. It only reads from
Replit, so the live site keeps running.

The practice copy holds real customers' details. Leave Resend, Twilio and live
Stripe keys out of Preview, and empty the staging project afterwards.

In the Replit Shell, on the latest code (`npm install` first):

```bash
read -rs SOURCE_DATABASE_URL; export SOURCE_DATABASE_URL
# Paste Replit's PRODUCTION address (Database → Production → Settings), press Enter. Nothing shows.
read -rs TARGET_DATABASE_URL; export TARGET_DATABASE_URL
# Paste the staging Session pooler address (Supabase → Connect, port 5432), press Enter.

scripts/ops/copy-database.sh
node scripts/ops/verify-copy.mjs
```

- `copy-database.sh` never writes to the source, refuses a target that already
  has tables, and undoes everything if any part fails. It turns on row
  security in the same step, so the public key can't read the copy.
- `verify-copy.mjs` compares every table's rows and contents, and the rules,
  indexes and counters. It must end with **"The copy matches."** While the
  live site is in use a few tables may differ, because people are using it.
  On switch day they must all match.

If Replit's shell has an older `pg_dump` than the database, the script says so.

Next, bring the copy up to date with this version of the code:

```bash
export DATABASE_URL="$TARGET_DATABASE_URL" DIRECT_URL="$TARGET_DATABASE_URL"
npm run db:constraints
npx prisma migrate resolve --applied 0_init   # once only: "these tables already exist"
npm run db:deploy                             # adds anything newer, row security, and any missing services or plans
npm run db:check                              # must say "No difference detected."
unset SOURCE_DATABASE_URL TARGET_DATABASE_URL DATABASE_URL DIRECT_URL
```

Run `verify-copy.mjs` **before** this part. Afterwards the copy is meant to
differ, as it has newer tables.

If `migrate resolve` says it is already applied, that's fine: carry on.

Then open a preview and try it out. Logins are not copied to staging, so
register with an email address that isn't in the copy. When you have finished,
delete the staging project and make a fresh one, then build its empty database
with `npm run db:deploy`.

## Step 4. Make sure you can get in

- Every `@demo.doorlink` account is refused on the live site, including the
  demo admin. If yours is the only admin account, nobody could open Admin.
- In Supabase's SQL Editor, on the live project after the copy, check:

  ```sql
  SELECT email, role FROM "User" WHERE role = 'ADMIN' OR email ILIKE '%@demo.doorlink';
  ```

- Your own address must be there as `ADMIN`. If not, register normally, then:

  ```sql
  UPDATE "User" SET role = 'ADMIN' WHERE email = 'your address here';
  ```

- Never run `npm run db:seed` on the live database. It adds the demo accounts.

## Step 5. Switch day

Pick a quiet hour, such as early Sunday. Allow two hours. The day before, set
your domain's DNS "TTL" to 5 minutes.

1. Tell anyone using the site it will be closed for a while.
2. **Stop the Replit deployment**, so nothing new is written there.
3. Do step 3 again, this time with the **live** Supabase project as the target.
   `verify-copy.mjs` must say "The copy matches." If it doesn't, start Replit
   again and stop here.
4. Do step 4.
5. Vercel: add the live Stripe, Resend and Twilio keys to Production.
   Stripe and Resend: add the new webhooks (`OPERATIONS.md` section 3) and put
   their secrets in too. Then redeploy, so the settings take effect.
6. Work through "Check the new site" on the Vercel address.
7. Press **Promote to Production**. Vercel → Settings → Domains: add your
   domain and copy the DNS records it shows to your domain's settings. Leave
   the email records (MX, SPF, DKIM) alone.
8. Go through the checks again on your own domain.

## Check the new site

- [ ] `https://<site>/api/health` shows `{"ok":true}`
- [ ] Sign in with a real account, sign out, and reset a password
- [ ] Register a new account. The confirmation email arrives and its link works
- [ ] Admin opens, asks for the two-step code, and Integrations passes for each service
- [ ] A design, a quote and a measure request go through
- [ ] A job opens and shows its old photos. A new phone photo uploads
- [ ] An old invoice opens as a PDF, and an invoice link you sent before still opens
- [ ] Pay a small real invoice by card, see it marked paid, then refund it
- [ ] Vercel → Cron Jobs shows both schedules, and a run says 200

Set up an uptime monitor on `/api/health` that emails you.

## Going back

**Before the domain moves:** start the Replit deployment again. Nothing there
was changed.

**After the domain moves, if something is badly wrong:**

1. Decide quickly. Every order on the new site is one Replit doesn't have.
2. If only the latest change is at fault, use Vercel → Deployments → the
   previous one → **Instant Rollback**. You stay on the new site.
3. To go right back: in Vercel, pause the project, so nothing new is written.
4. If nothing worth keeping was added since the switch, start Replit and point
   the domain back.
5. If there is new data to keep, make a new **empty** Replit database and run
   the same two scripts the other way round (Supabase as source, the empty
   database as target). Point Replit's `DATABASE_URL` and `DIRECT_URL` at it,
   start Replit, then move the domain. Don't copy over the old one: the script
   refuses, and it is your safety net. Replit must run this same version of
   the code, as the copy has the newer tables.
6. Point Stripe's and Resend's webhooks back.

## When Replit can be turned off

Not before **all** of these:

- [ ] 14 days on the new site with no serious problem
- [ ] A Supabase backup restored once, as a test, into a spare project
- [ ] A last dump of the Replit database kept somewhere private
- [ ] You have said so

Files people uploaded are not part of Supabase's database backups. Keep a
separate copy of the storage bucket.

After that, one tidy-up change can remove the Replit files: `.replit`,
`.replitignore`, `replit.md`, `main.py`, `pyproject.toml`, `uv.lock`,
`tsconfig.preview.json`, `scripts/dev/preview.*` and the preview parts of
`next.config.mjs`. Change `.github/scripts/check-import-integrity.sh` in the
same go, because it insists on `.replit`.

## From then on

| To | Do |
| --- | --- |
| Try a change | Open a pull request. Vercel adds a private preview link |
| Put it live | Merge once CI is green. If it changes the database, run `npm run db:deploy` first with the live `DIRECT_URL`. Then press Promote |
| Change the database | Edit `prisma/schema.prisma`, run `npm run db:migrate` locally, commit the new folder in `prisma/migrations`. Only add things, so the old version keeps working until you promote |
| Undo a change | Instant Rollback in Vercel. It doesn't undo database changes, which is why they only add |

No database change ever runs by itself, and nothing in GitHub deploys the site.

## If this code is published on Replit before the move

Two things are new, and would catch you out:

1. **The build stops** if `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SITE_URL` is missing from
   the deployment's Secrets. The old version keeps running.
2. **The Replit production database needs the newer tables first**, or
   signed-in pages will fail. Back it up, then with its address as
   `DATABASE_URL` and `DIRECT_URL` run the `migrate resolve`, `db:deploy` and
   `db:check` lines from step 3.

Step 4 also applies from that moment.

## What has been tested, and what hasn't

Tested on a local Postgres 16: building a database from the migrations,
marking an older one as up to date (both end up identical), the copy and its
check including failures and tampering (`scripts/ops/test-copy.sh`), and the
app's database tests.

Not tested, because no account is connected: anything on Vercel, Supabase's
pooler, Replit's production database, moving logins or files, and the real
size of the data, which decides how long the copy takes.
