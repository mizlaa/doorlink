---
project: Doorlink
tags: [doorlink, testing]
updated: 2026-12-30
---

# Testing and QA

Back to [[Doorlink]].

## Results on 30 December 2026

All of this ran on a clean copy of the branch, except the signed-in page checks, which ran on the development server.

| Check | Result |
| --- | --- |
| Automated tests | 1,665 passed |
| Database tests | 51 passed |
| Production build | Works |
| Types and lint | No errors |
| Database from empty, by upgrade, and after a stuck release | All three work |
| Database copy, with a table by table comparison | Works between local databases |
| Known security holes in live packages | None found by `npm audit` |
| Pages as a visitor, on the production build, phone size | 107 opened, no errors |
| Pages as customer, technician, supplier, manufacturer and admin, phone size | 107 to 125 each, no errors |
| Preview remote on the production build | All 8 products that open: opens, stops, holds, reverses and closes |

The one page never opened with real content is a bought compliance pack, because buying needs Stripe.

These checks ran by hand. They have not run on GitHub yet: CI starts on a pull request, or on a push to `main`.

## What was not tested

- Real payments, emails, texts and AI calls. No keys were connected.
- Vercel, Supabase and Replit themselves. No accounts were connected.
- Real phones. Checks used Chromium at phone and desktop sizes, with software 3D.

## Before every release

- [ ] CI is green
- [ ] Sign up as a customer and as a business
- [ ] Design one product from each family and use the remote
- [ ] Get prices, book, confirm, accept, visit, invoice, review
- [ ] Try it on a real iPhone and a real Android phone
- [ ] `npm run rules:check` shows nothing overdue

## Before the first launch

- [ ] One card payment in Stripe test mode, then a refund
- [ ] Buy the compliance pack in Stripe test mode
- [ ] One email and one text to yourself
- [ ] Upload a 10 MB manual with Supabase connected
- [ ] Practise the database copy and see "The copy matches."
