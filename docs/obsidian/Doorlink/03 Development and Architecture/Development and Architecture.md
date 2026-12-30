---
project: Doorlink
tags: [doorlink, architecture]
updated: 2026-12-30
---

# Development and architecture

Back to [[Doorlink]]. See also [[Database]] and [[Working with Claude]].

## Built with

| Part | Choice |
| --- | --- |
| App | Next.js 15, React 19, TypeScript |
| Look | Tailwind CSS |
| 3D | three.js with React Three Fiber |
| Database | PostgreSQL through Prisma |
| Sign-in and files | Supabase |
| Payments | Stripe and Stripe Connect |
| Email and texts | Resend and Twilio |
| AI | OpenAI for photo previews, Anthropic for a first check of manuals |
| Tests | Vitest and Playwright |

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/app` | Every page, and the server actions beside it |
| `src/app/configure` | The designer |
| `src/components/three-v2` | The 3D doors, gates, shutters and street |
| `src/components/remote`, `src/lib/motion` | The preview remote and the drive behind it |
| `src/components/ui` | Shared buttons, fields, cards and badges |
| `src/lib/pricing` | Price rules and quotes |
| `src/lib/regulations`, `data/regulations` | The rules register |
| `src/lib/legal`, `src/lib/compliance` | Legal documents and the compliance pack |
| `prisma` | Database schema, migrations and row security |
| `scripts/ops` | Backup, copy and check scripts |

## Rules of the house

- Prices and permissions are decided on the server. The browser is never trusted.
- Every action checks who is asking, even when the button is hidden.
- Dates and times use the business's own time zone.
- Database changes add things. They don't remove or rename in one step.
- No key or password goes in the code, in GitHub or in these notes.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app on your machine |
| `npm test` | Runs the tests |
| `npm run test:db` | Runs the tests that need a database |
| `npm run typecheck` and `npm run lint` | Finds mistakes before they ship |
| `npm run build` | Makes the live version |
| `npm run rules:check` | Lists rules due for another look |
| `npm run notes:build` | Refreshes the generated pages in these notes |

More: [DEVELOPMENT.md](https://github.com/mizlaa/doorlink/blob/main/DEVELOPMENT.md), [docs/API.md](https://github.com/mizlaa/doorlink/blob/main/docs/API.md), [docs/OPERATIONS.md](https://github.com/mizlaa/doorlink/blob/main/docs/OPERATIONS.md).
