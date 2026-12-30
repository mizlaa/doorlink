# Doorlink on Replit

Next.js 15, **npm**, Prisma 5, PostgreSQL. Not pnpm, not Express, not Drizzle.

## Connect (do not use GitHub Import)

Replit **Import from GitHub** auto-starts Agent “Port imported Vercel app” when
`package.json` depends on **`next`**. That cannot be fixed without removing
Next.js. Doorlink must keep `next`.

**Use a Blank Repl and attach the existing repo** — see **Setting up a fresh
Repl** in `WORKFLOW.md`. Never use `replit.com/import` or Import from Vercel.

## Run (after connect)

```bash
npm install
npm run db:deploy
npm run db:seed
npm run dev
```

The workspace Run button uses `npm run preview` (build, then production
server on port 5000), so client demonstrations do not compile each page
on its first visit. After editing, restart **Start application** to rebuild
the preview. For hot-reload development, use `npm run dev` instead.
The optimized preview has a separate `.next-preview` build directory and a
lifetime lock. Do not run another preview outside the managed workflow.
Normal `npm run build` uses `.next` and cannot overwrite live preview assets.

An older workspace whose tables came from `db:push` stops with error P3005 or
P3009. See "If this code is published on Replit before the move" in
`docs/MIGRATION.md`.

Secrets: `DATABASE_URL` and `DIRECT_URL` (same Postgres URL on Replit).

## Design branch

Use **`replit-ui-improvements`**, not `main`. Push before you stop.
