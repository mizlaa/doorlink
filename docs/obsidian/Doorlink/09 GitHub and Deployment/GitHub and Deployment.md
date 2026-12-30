---
project: Doorlink
tags: [doorlink, deployment]
updated: 2026-12-30
---

# GitHub and deployment

Back to [[Doorlink]].

## Today

- GitHub holds the code. `main` is the released version.
- Replit runs the live site.
- The new work is on `claude/wizardly-ride-givtrj`.

> [!danger] Don't publish the new version on Replit without its steps
> It needs three settings and a database step first, or signed-in pages will fail. See [docs/MIGRATION.md](https://github.com/mizlaa/doorlink/blob/main/docs/MIGRATION.md).

## The plan

| Part | From | To |
| --- | --- | --- |
| App | Replit | Vercel Pro, Sydney |
| Database | Replit Postgres | Supabase Pro, Sydney |
| Sign-in and files | Supabase | Supabase |
| Timed jobs | None set up | Vercel |

Cost: about US$45 a month plus usage, and about US$10 more for a practice database. These are published prices seen in December 2026. Confirm them before paying.

**Why these two:** the app runs on them without a rewrite, both have Sydney servers, GitHub previews are built in, and it is two bills to manage.

The live site holds only test data, so the new one starts with a clean database. Brands, models and manuals are loaded from the code.

## Safety

- Nothing goes live by itself. A person presses Promote.
- Previews use a separate database and test keys.
- The copy script never writes to the old database, and a second script compares every table.
- Going back means pointing the domain at Replit again. Replit stays until the owner says so.

## What the owner needs to connect

- [ ] Vercel account on Pro, connected to `mizlaa/doorlink`
- [ ] Supabase owner access on Pro, and the current project's region
- [ ] Replit: production database, Secrets and Deployments
- [ ] The domain's login
- [ ] Stripe, Resend, Twilio, OpenAI and Anthropic, for the features in use

Settings are listed by name, never by value, in [docs/ENVIRONMENT.md](https://github.com/mizlaa/doorlink/blob/main/docs/ENVIRONMENT.md).

## GitHub housekeeping

- [ ] Make the repository private. It is public, and holds a freelancer brief and a quote with prices
- [ ] Remove two unrelated barbershop branches, once you are sure they are saved elsewhere
- [ ] Get permission for three makers' manuals stored in the repository, or link to the makers' copies
- [ ] Protect `main` so CI must pass first
