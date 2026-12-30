---
project: Doorlink
tags: [doorlink, architecture]
updated: 2026-12-30
---

# Database

Back to [[Development and Architecture]]. The full schema is [prisma/schema.prisma](https://github.com/mizlaa/doorlink/blob/main/prisma/schema.prisma).

| Area | Main tables |
| --- | --- |
| People and teams | User, Organization, BusinessMember, BusinessProfile, TechnicianProfile |
| Catalogue | Manufacturer, Category, Model, ModelSpec, Document |
| Designs and prices | DoorConfiguration, PricingRule, AutomatedQuote, QuoteComparison |
| Work | ServiceRequest, Lead, Quote, Job, Appointment, JobUpdate |
| Money | Invoice, InvoiceLine, InvoicePayment, Transaction, Subscription |
| Customers | BusinessCustomer, Property |
| Trust | WorkerReview, Dispute, Report, LegalAcceptance, ContactMessage, AuditLog |
| Safety | Inspection, ComplianceProfile, CompliancePackPurchase |
| Security | MfaCredential, RateLimit, ApiKey |

## Changing it

1. Edit the schema and make a migration with `npx prisma migrate dev`.
2. The migration must turn on row security for any new table, and use `IF NOT EXISTS`.
3. CI applies every migration to an empty database and checks it matches the schema.
4. On release, `npm run db:deploy` applies what is new.

> [!warning] The live database today
> It was made without migration history. Before the first release it must be told the starting point is already there. The exact command is in [docs/MIGRATION.md](https://github.com/mizlaa/doorlink/blob/main/docs/MIGRATION.md).
