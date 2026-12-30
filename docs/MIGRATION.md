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

## The short way: start clean

**This is the way to use.** On 31 December 2026 the owner confirmed the live
site holds only test data, so there is nothing to copy. The new site gets a
new, empty database, and the old site is left exactly as it is.

If a real customer, booking or payment turns up on the old site first, stop
and use the full way: every step below, including the copy.

1. Do **step 0** (merge the work).
2. Make a **new** Supabase project in Sydney (`ap-southeast-2`) called
   `doorlink`, on Pro. In it, make a private bucket called
   `doorlink-documents` with a 25 MB limit, then do **part B of step 1**
   straight away. There is no need to wait for switch day or to check the old
   project's region: the old site keeps using the old project.
3. Fill the empty database. In the Replit Shell, or a GitHub Codespace, on the
   latest `main` (`npm install` first). Pulling the code into Replit is fine.
   Publishing it there is not.

   Run this first line by itself. Then paste the new project's Session pooler
   address (Supabase → Connect, port 5432) and press Enter. Nothing shows:

   ```bash
   read -rs NEW_DB
   ```

   Then:

   ```bash
   export DATABASE_URL="$NEW_DB" DIRECT_URL="$NEW_DB"
   npm run db:deploy        # tables, rules, row security, services and plans
   npm run manuals:import   # brands, models, motors and manuals
   npm run db:check         # must say "No difference detected." and "All 6 database rules are in place."
   unset NEW_DB DATABASE_URL DIRECT_URL
   ```

   Never run `npm run db:seed` here: it adds demo accounts.
4. Do **step 2** (Vercel), with these changes: use the new project for
   Production, make new values for `AUTH_SECRET` and `MFA_ENCRYPTION_KEY`
   instead of copying them, and add the Resend keys now. Skip Preview for now,
   or make `doorlink-staging` for it later.
5. **Skip step 3.** There is nothing to copy.
6. Try the site on its Vercel address. Until your domain points there, set the
   Production `NEXT_PUBLIC_SITE_URL` and Supabase's Site URL and redirect
   address to the Vercel address, so emailed links work. Redeploy after any
   change to the settings.
7. Register your own account, then make it the admin (**step 4**). Set up your
   business again.
8. When you are happy, add your domain in Vercel, change those three addresses
   to it, add the live Stripe and Twilio keys and the webhooks
   (`OPERATIONS.md` section 3), redeploy, and promote. Then work through
   "Check the new site", leaving out the lines about old jobs and invoices.

Going back is simple too: point the domain at Replit again. Replit can be
turned off once you say so.

## Step 0. Merge this work

Everything below needs the new code on `main`. The old code there has no
region, schedules, database history or settings check, so a build from it would
put the wrong app on Vercel.

1. In GitHub, open the pull request for this work into `main`.
2. Wait for the four checks (`verify`, `build`, `database`, `dependencies`) to
   turn green, then press Merge. Nothing goes live: Replit only changes when
   you publish it there. Don't, until you have read "If this code is published
   on Replit before the move" below.

## Step 1. Supabase

> **Replit is still using the live project, with the old code.** The old code
> can't handle "Confirm email" being on: new customers would be sent on as if
> signed in, and never told to check their email. So on the live project do
> only part A now. Part B waits for switch day. On the staging project do
> everything now.

### A. The live project, now

1. Open the existing project → Project Settings → General and read its region.
   - **`ap-southeast-2` (Sydney):** keep it and upgrade it to Pro. Logins and
     files stay where they are. Check Table Editor → `public` is empty.
   - **Anywhere else:** a region can't be changed. Make a new Sydney project.
     Logins and files must then move too
     ([Supabase's guide](https://supabase.com/docs/guides/troubleshooting/migrating-auth-users-between-projects)).
     Stop here and ask for help with that part: the scripts below copy the
     database only, not logins or files.
2. In the same place, note the **Postgres version**. It decides which tools the
   way back needs (see "Going back").
3. Storage: the bucket (normally `doorlink-documents`) must exist and be
   **private**. Set its file size limit to 25 MB.
4. Make a second project, `doorlink-staging`, also in Sydney, for previews. In
   it, make a private bucket with the same name and the same limit, then do
   all of part B there.

### B. Sign-in settings

Do these on `doorlink-staging` now, and on the live project on switch day
(step 5).

| | Staging | Live |
| --- | --- | --- |
| "The site's address" below | The preview's fixed address, from step 2 item 6 | `https://<your domain>` |

1. Authentication → Providers → Email: **Confirm email must be on.** Accounts
   are matched by email address, so this is what stops someone signing up with
   another person's address.
2. Authentication → URL Configuration:
   - **Site URL:** the site's address, with `https://` and no slash at the end.
     The emailed links start with it. A new project's Site URL usually points
     at `http://localhost:3000`, and those links open nothing.
   - **Redirect URLs:** add `<the site's address>/auth/confirm`.
3. Authentication → Email Templates. Set the links to:
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/welcome`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
4. Authentication → SMTP: use Resend. Supabase's built-in sender allows only a
   couple of emails an hour, and may only write to people in your Supabase team.
5. Project Settings → API: turn the **Data API off**. Doorlink doesn't use it.

## Step 2. Vercel

Do step 0 first. The region, build and schedules are already in `vercel.json`.

1. Add New → Project → choose `mizlaa/doorlink`. On that same page, open
   Environment Variables and add the **Production** settings from
   `ENVIRONMENT.md`, using this table:

   | | Production | Preview |
   | --- | --- | --- |
   | Supabase and database | The live project | `doorlink-staging` |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your domain>` | The preview's fixed address (item 6) |
   | Stripe | Leave blank until switch day | Test keys |
   | Resend, Twilio | Leave blank until switch day | Always blank |
   | OpenAI, Anthropic | Real keys | Blank |
   | `AUTH_SECRET`, `MFA_ENCRYPTION_KEY` | **Copied exactly from Replit** | New ones |
   | `CRON_SECRET` | New | Not needed |
   | `DOORLINK_DEMO_MODE` | `false` | `true` |

   Leaving Resend and Twilio blank matters: Vercel starts the hourly
   reminders as soon as there is a live build, and customers must not hear
   from both sites.
2. Press **Deploy**. This is safe: no domain is attached, so customers still
   go to Replit. The rest of the settings pages appear once the project exists.
   Pages that need the database won't work until its tables are copied.
3. Settings → Environments → Production: production branch `main`, and turn
   **off** "Auto-assign custom production domains". A change merged to `main`
   is then built and waits. It goes live only when you press **Promote to
   Production**.
4. Your team's Settings → Billing → Spend Management: set a low limit (say
   US$20) and turn on the alerts.
5. Settings → Deployment Protection: keep previews private.
6. Set up the preview:
   - Settings → Environment Variables: add the **Preview** column of the table.
     For `NEXT_PUBLIC_SITE_URL` put your Vercel address for now.
   - In GitHub, make a branch called `try-out` from `main`. Vercel builds a
     preview of it. If it doesn't, change anything small on that branch.
   - Open that preview in Vercel and copy the address with `git-try-out` in
     it. That one stays the same each time the branch changes. The other one
     doesn't.
   - Put it in the Preview `NEXT_PUBLIC_SITE_URL`, then press Redeploy: the
     address is fixed when the site is built. Use the same address in part B of
     step 1 for staging.
7. GitHub → repository Settings → Branches → `main`: require the CI checks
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
Then use the Docker way in "Going back", which has its own tools.

Next, bring the copy up to date with this version of the code:

```bash
export DATABASE_URL="$TARGET_DATABASE_URL" DIRECT_URL="$TARGET_DATABASE_URL"
npm run db:constraints
npx prisma migrate resolve --applied 0_init   # once only: "these tables already exist"
npm run db:deploy                             # adds anything newer, row security, and any missing services or plans
npm run db:check                              # must say "No difference detected." and "All 6 database rules are in place."
unset SOURCE_DATABASE_URL TARGET_DATABASE_URL DATABASE_URL DIRECT_URL
```

Run `verify-copy.mjs` **before** this part. Afterwards the copy is meant to
differ, as it has newer tables.

If `migrate resolve` says it is already applied, that's fine: carry on.

**Practise the way back too.** Run the Docker commands in "Going back", with
staging as the source and a new empty Replit database as the target. An outage
is a bad time to do it first. Delete that Replit database afterwards: it holds
customers' details.

Then open the `try-out` preview and try it out. Logins are not copied to staging, so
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
2. **Stop the Replit deployment**, so nothing new is written there. Then do
   part B of step 1 on the live Supabase project: nobody is using the old code
   now. If you go back to Replit's old code later, turn "Confirm email" back to
   how it was first.
3. Do step 3 again, this time with the **live** Supabase project as the target.
   `verify-copy.mjs` must say "The copy matches." If it doesn't, start Replit
   again and stop here.
4. Do step 4.
5. Vercel: add the live Stripe, Resend and Twilio keys to Production.
   Stripe and Resend: add the new webhooks (`OPERATIONS.md` section 3) and put
   their secrets in too. Then redeploy, so the settings take effect.
6. Work through "Before your domain moves" below, on the Vercel address.
   Don't register, reset a password or pay there: those emails, links and
   payment updates already use your real domain, which still points at Replit.
7. Press **Promote to Production**. Vercel → Settings → Domains: add your
   domain and copy the DNS records it shows to your domain's settings. Leave
   the email records (MX, SPF, DKIM) alone.
8. When your own domain opens the new site, work through "After your domain
   moves" there.

## Check the new site

### Before your domain moves

On the Vercel address:

- [ ] `https://<the Vercel address>/api/health` shows `{"ok":true}`
- [ ] Sign in with a real account, then sign out
- [ ] Admin opens and asks for the two-step code
- [ ] A job opens and shows its old photos
- [ ] An old invoice opens as a PDF

If any of these fail, start Replit again and stop here.

### After your domain moves

On your own domain:

- [ ] Every check above passes again
- [ ] Register a new account. The confirmation email arrives and its link works
- [ ] Reset a password from the emailed link
- [ ] Admin → Integrations passes for each service
- [ ] A design, a quote and a measure request go through
- [ ] A new phone photo uploads to a job
- [ ] An invoice link you sent before still opens, and so does a new one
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

   Replit's shell has Postgres 16 tools, and they can't read a newer database,
   which Supabase probably is. So run this one on a computer with
   [Docker](https://www.docker.com/products/docker-desktop/) and the code, or
   in a GitHub Codespace. Set the two addresses the same way as in step 3, then:

   ```bash
   docker build -t doorlink-copy -f scripts/ops/copy.Dockerfile .
   docker run --rm -e SOURCE_DATABASE_URL -e TARGET_DATABASE_URL doorlink-copy
   ```

   It makes the copy, then checks it. It must end with "The copy matches." If
   Supabase is newer than Postgres 17, first change the number in that file.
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
   `DATABASE_URL` and `DIRECT_URL` run these, in this order:

   ```bash
   npm run db:check                              # look first: see below
   npm run db:constraints                        # before the next line: `migrate resolve` marks these as done without adding them
   npx prisma migrate resolve --applied 0_init   # once only
   npm run db:deploy
   npm run db:check                              # must say "No difference detected." and "All 6 database rules are in place."
   ```

   The first `db:check` normally lists `LegalAcceptance` and `ContactMessage`
   as missing: those are the new tables. If it lists anything else, stop and
   ask for help. "No difference detected" means they are there already, perhaps
   from `db:push`. Carry on: the steps skip what exists, and still turn on row
   security.

Step 4 also applies from that moment.

### If it gets stuck

Error **P3009**, "found failed migrations", means an earlier try stopped
halfway, and nothing newer will be added until you clear it. Each migration
here is undone when it fails, and skips what is already there, so tell Prisma
to try again, using the name in the error message:

```bash
npx prisma migrate resolve --rolled-back 20270101000000_legal_acceptance
npm run db:deploy
npm run db:check
```

Never run `db:push` on a live database: it keeps no history, so the next
update can't tell what is there.

## What has been tested, and what hasn't

Tested on a local Postgres 16: building a database from the migrations,
marking an older one as up to date (both end up identical), the same for one
made by `db:push` and for one left stuck (`scripts/ops/test-upgrade.sh`), the
way back from Postgres 17 to 16 with the Docker commands, the copy and its
check including failures and tampering (`scripts/ops/test-copy.sh`), and the
app's database tests.

Not tested, because no account is connected: anything on Vercel, Supabase's
pooler, Replit's production database, moving logins or files, and the real
size of the data, which decides how long the copy takes.
