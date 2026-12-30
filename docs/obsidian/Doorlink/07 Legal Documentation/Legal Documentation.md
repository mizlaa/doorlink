---
project: Doorlink
tags: [doorlink, legal]
updated: 2026-12-30
---

# Legal documentation

Back to [[Doorlink]]. People see this at `/legal`.

> [!warning] Drafts
> No solicitor has checked these documents. Each page says so.

## Documents

| Document | Page |
| --- | --- |
| Terms of use | `/legal/terms` |
| Privacy policy | `/legal/privacy` |
| Buying and booking terms | `/legal/booking` |
| Refunds and your consumer rights | `/legal/refunds` |
| Warranties | `/legal/warranties` |
| Provider terms | `/legal/providers` |
| Safety and motorised products | `/legal/safety` |
| Marketplace terms | `/legal/marketplace` |
| Acceptable use | `/legal/acceptable-use` |
| AI previews and designs | `/legal/ai-previews` |

Each has a version, a start date, a review date and a history. The words of a published version never change, because people have agreed to them. The server records who agreed to which version, and when.

Provider terms are at version 0.2, which adds that a measure visit is free. Version 0.1 is kept word for word.

Anyone can send a privacy request, complaint or safety report at `/support/contact`, without an account.

## Before launch

- [ ] Fill in the operator's legal name, ABN, address, email and phone in [src/lib/legal/operator.ts](https://github.com/mizlaa/doorlink/blob/main/src/lib/legal/operator.ts)
- [ ] Have a solicitor answer the questions in [docs/LEGAL.md](https://github.com/mizlaa/doorlink/blob/main/docs/LEGAL.md)
- [ ] Copy the mandatory warranty wording (regulation 90) from the Federal Register of Legislation
- [ ] Publish the checked versions as 1.0

## Questions that could change the app

1. **Deposits.** Several states cap them. The app lets a business ask for 10% to 100%.
2. **Cooling-off.** A sale made after a home measure may carry a 10 business day cooling-off period.
3. **Fees.** Customers are now told that Doorlink may get a fee from the business, without the rate. Is that enough, and should they know some businesses pay none?
4. **Direct payments.** The fee on them is recorded, but there is no way to collect it.
5. **Privacy.** There is no set time for keeping records, and people can't delete their own account yet.

## The compliance pack

Edition 2 corrects a repealed NSW regulation and two wrong standard numbers, and gives each state its own list of laws. Edition 1 can still be opened. Victoria's wording still needs a review. Details are in [docs/LEGAL.md](https://github.com/mizlaa/doorlink/blob/main/docs/LEGAL.md).
