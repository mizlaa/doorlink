---
project: Doorlink
tags: [doorlink, roadmap]
updated: 2026-12-30
---

# Development roadmap

Back to [[Doorlink]].

## Needs the owner

- [ ] Approve hosting and connect the accounts in [[GitHub and Deployment]]
- [x] Compare Replit with GitHub: no unsaved changes, and the code checked matches
- [ ] Give the operator's details and see a solicitor. See [[Legal Documentation]]
- [ ] Make the GitHub repository private

## Before launch

- [ ] Move with the short way in [docs/MIGRATION.md](https://github.com/mizlaa/doorlink/blob/main/docs/MIGRATION.md): a clean database, no copying
- [ ] Test real payments, emails and texts
- [ ] Decide what to do about deposit limits
- [ ] Approve genuine businesses that are still pending, or they can't quote
- [ ] Ask businesses to answer the GST question. Until they do, their "plus GST" prices are hidden
- [ ] Load real garage door openers with their published ratings
- [ ] Read every rule on its source page. See [[Legislation and Compliance]]

## After launch

- [ ] Match accounts by Supabase user ID, not only by email
- [ ] Let people delete their own account, and set how long records are kept
- [ ] Turn the content security policy from report-only to enforced
- [ ] Error tracking and an uptime check on `/api/health`
- [ ] Clean up uploads that were started and never finished
- [ ] Remove Replit's files 14 days after the switch
- [ ] Pick the number of door sections from the door height for new designs
- [ ] Update a visit in the calendar when work starts
- [ ] Remove old 3D code that nothing uses

## Ideas, not promises

- Phone notifications
- Photos on posted jobs
- Working with real gate and garage controllers. This needs a real hardware partner. Until then the remote stays a simulation.
