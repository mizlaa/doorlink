# Doorlink

Australians design a garage door, gate, fence or shutter, compare prices from
local businesses, and get it booked, fitted and paid for. Businesses run their
work in the same app. Next.js 15 (App Router), Prisma and Postgres, Supabase
sign-in and files, Stripe, three.js.

GitHub `main` is the one source of truth. The old Replit site stays up,
unchanged, until the owner says otherwise. The move is in `docs/MIGRATION.md`.

## Ground rules

- Change what was asked and keep everything else working. Never rebuild.
- Work on a `claude/*` branch. The owner decides on merges and on going live.
- Never publish on Replit, touch a live database, or run `db:push` or
  `db:seed` against one, without the owner's clear yes.
- Never ask for a key in chat or commit one. Settings are listed by name in
  `docs/ENVIRONMENT.md`.
- This project shares nothing with LOTPILOT, Developer.io or any property app.
- Say what was tested and what wasn't.

## Product rules

- The designer uses the Doorlink logo and blue. Invoices and calendars use the
  business's own logo, with its watermark on every invoice page.
- Issued invoices never change.
- The on-screen remote is a simulation, and must say so.
- Don't bring back the tagline "A better garage starts at home" or the curved
  backdrop.
- Screen wording is short, plain and friendly.

## Law and legal text

- Never invent a law, standard, fine or council rule. Every entry in
  `data/regulations/register.json` has an official source and a checked date.
  See `docs/REGULATIONS.md`.
- Never say a job or product complies. Never claim to have read a paid standard.
- Published wording in `src/lib/legal` is never edited: add a new version.
  See `docs/LEGAL.md`. Compliance pack edition 1 is never edited either.

## Commands

| To | Run |
| --- | --- |
| Install | `npm ci` |
| Start | `npm run dev` (needs Postgres and `.env`, see `.env.example`) |
| Check before pushing | `npm run typecheck`, `npm run lint`, `npm test`, `npm run rules:check` |
| Test with a database | `npm run test:db` |
| Fill a local database | `npm run db:deploy`, then `npm run db:seed` for demo accounts |
| Load brands and manuals | `npm run manuals:import` |
| Change the database | Edit the schema, then `npm run db:migrate`. Only add things |

Don't commit changes to `next-env.d.ts`.

## Where things are

- `src/app` screens, `src/lib` rules and logic, `src/components/three-v2` 3D
- `src/lib/motion` the one drive behind every moving product
- `docs/OPERATIONS.md` running the site
- `docs/obsidian/Doorlink` the owner's project notes: update them when facts change
