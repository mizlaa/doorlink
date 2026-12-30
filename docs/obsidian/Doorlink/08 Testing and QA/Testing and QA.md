---
project: Doorlink
tags: [doorlink, testing]
updated: 2026-12-30
---

# Testing and QA

Back to [[Doorlink]].

## Results on @@DATE@@

@@RESULTS@@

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
