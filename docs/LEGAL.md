# Legal documents and the compliance pack

The documents at `/legal` are drafts. A solicitor has not checked them, and each page says so. Nothing here is legal advice.

## Before launch

1. Fill in `src/lib/legal/operator.ts`: legal name, ABN, address, email, phone and privacy contact. Take them from the ASIC and ABN registers. Until then the pages say they are still to be added, and admins see a list at `/legal`.
2. Have a solicitor answer the questions below and check every document.
3. Copy the mandatory warranty wording from regulation 90 (see "The compliance pack").
4. Answer the contact form. The documents tell people to contact Doorlink through Support. People without an account use `/support/contact`, and admins read those messages under Support → All requests and reply by email. Check who someone is before you share or delete anything.
5. Publish the checked documents as version 1.0 with the status `Current` (see "Publish a new version").

## The business, as the app works today

This is what the documents describe. If the business model changes, change them too.

- **Customers** use Doorlink free. They design a product, compare prices, ask for a site measure, post a job, book, pay and review.
- **Prices** come from each business's own price list. A business appears if it is approved, has a current plan, covers the postcode and supplies the product. Doorlink does not set prices. A quote is a fixed price or an estimate, and has no expiry date.
- **Booking** is free. The business confirms (and sets the final price for an estimate) or declines. The customer then accepts the price and pays online or pays the business directly.
- **Online payments** go through Stripe straight to the business's own Stripe account. Doorlink never holds the money. The business chooses full payment or a deposit of 10, 20, 30 or 50 percent.
- **Doorlink's fee** is a percentage of the job (5 percent unless an admin changes it). It comes out of the business's payment. For jobs paid directly it is recorded but there is no way to collect it. An admin can set businesses that pay no fee.
- **Cancelling:** a customer can cancel before paying online. After that they report a problem and an admin decides. A business that cancels a paid job refunds it in full. A finished job completes itself after 7 days, and a problem can still be reported.
- **Trades** (installers, suppliers, manufacturers) pay for a plan through Stripe. It renews until cancelled.
- **The marketplace** has no payment. Pressing "I'm interested" shows the seller's name and email.
- **AI pictures** are free and made by OpenAI. **Manuals** sent in may get a first check from Anthropic before a person decides.
- **The on-screen remote** is a simulation. It is not connected to any equipment.

## Promises the documents make that people must keep

The app does not do these by itself. Someone has to, or the wording must change:

- answer privacy requests within 30 days
- tell people about a data breach, a price rise or an important change to the terms
- give a reason, and usually a chance to respond, before suspending an account
- look again at a decision when asked
- delete records that are no longer needed (there is no retention schedule or self-service account deletion yet)

## Who agrees to what

| When | Documents | Recorded as |
| --- | --- | --- |
| Creating an account | Terms of use, Acceptable use, Privacy policy, and Provider terms for trades | `sign-up` |
| Booking a quote | Buying and booking terms, Refunds and your consumer rights | `booking` |
| Accepting the final price, or paying | the same two | `payment` |
| Hiring from a posted job | the same two | `hire` |
| Buying a trade plan | Provider terms | `subscription` |

The box is never ticked for anyone. The server checks it, and checks that the person saw the versions now in force. Each acceptance is a row in `LegalAcceptance` with the document, version, time, reason and job or plan. Rows are added, never edited.

People who already have an account are not locked out or interrupted. They are asked the next time they book, pay, hire or subscribe. Asking for a site measure or posting a job is not a purchase, so neither asks.

## Publish a new version

The words of a published version never change, because people have agreed to them.

1. Copy the current document object from `src/lib/legal/documents/` into `SUPERSEDED` in `src/lib/legal/index.ts`, under its id and version, for example `'terms@0.1'`.
2. Edit the text.
3. In `src/lib/legal/catalogue.ts`, change `version`, `effectiveDate` and `reviewBy`, and add an entry at the top of `history` that says what changed.
4. Run `npx vitest run src/lib/legal`. It prints the new line to add to `src/lib/legal/published.json`. Leave the old lines there.
5. If a solicitor question is answered, remove it from the section and from the list below. This does not need a new version.

The old text stays at `/legal/terms?version=0.1`. Tests fail if a document has no version, history, review date or text, if its words change under the same version, or if this page is missing a question.

## Questions for the solicitor

Admins see each one beside its section.

### Terms of use

1. **Who we are.** Which legal entity operates Doorlink, and do its trading name, ABN and address match the ASIC and ABN registers?
2. **Who we are.** The owner may also run a door business that takes work through Doorlink. How should that relationship be disclosed to customers and competing businesses?
3. **What Doorlink does.** Does the app’s flow (Doorlink shows prices, takes the booking, takes a fee and decides disputes) support treating Doorlink as an introducer only, or could it be a supplier, agent or linked party for the work?
4. **What Doorlink does.** Does arranging or advertising residential building work for a fee require Doorlink itself to hold a contractor licence in any state, for example under the Home Building Act 1989 (NSW) or the QBCC Act 1991 (Qld)?
5. **Your account.** Should there be a minimum age, and what records must be kept after an account is closed?
6. **What you add.** Is this licence wide enough for how photos, reviews and submitted manuals are used, and no wider than needed?
7. **If something goes wrong.** Is any further limit on liability lawful and fair for consumers and for small businesses, given the consumer guarantees and unfair contract term rules?
8. **Changes to these terms.** Which state’s law should govern, and how much notice of a material change is reasonable for consumers and for businesses?

### Privacy policy

9. **Who looks after your information.** Is the operator covered by the Privacy Act 1988 (turnover, trading in personal information, or by choice under section 6EA)? This policy is written as if the Australian Privacy Principles apply.
10. **What we collect.** Businesses enter details about their own customers and workers. What collection notice should those people get, and who must give it?
11. **What computers decide.** Does automated matching, pricing or work allocation “significantly affect” people so that APP 1.7 to 1.9 disclosure (in force since 10 December 2026) applies, and is this description enough?
12. **Who sees it.** Confirm the final list of providers, the contract and data processing terms held with each, and whether marketplace sellers should agree more clearly before their email is shown.
13. **Information outside Australia.** List each provider’s processing countries from its current terms. The countries must be named here where practicable (APP 1 and APP 5), and the APP 8 steps confirmed.
14. **Your photos and AI pictures.** What do OpenAI’s and Anthropic’s current business terms say about keeping inputs and training on them? State it here.
15. **Keeping and protecting it.** Set a retention period for each kind of record. The app has no automatic deletion yet, so this must be done by hand until it is built.

### Buying and booking terms

16. **Who you are dealing with.** At which step is the contract between customer and business formed: when the customer books, when the business confirms, or when the customer accepts the final price?
17. **Who you are dealing with.** Above which values must the parties also sign a compliant written contract (for example over $5,000 in NSW, $7,500 in WA, $20,000 in SA and Tas), and should Doorlink stop the booking until they have?
18. **How long a quote lasts.** Quotes in the app have no expiry date. Should one be added (for example 30 days), and what wording is needed until then?
19. **Changes to the work.** Do state variation rules (for example Schedule 1B of the QBCC Act) require a set form that the app does not provide?
20. **Deposits and payment.** Deposit caps differ by state and contract value (see the rules register: NSW, VIC, QLD, WA, SA, TAS, NT). The app lets a business take 10% to 100% up front and defaults to 100%. Which caps apply to doors, gates, fences and shutters, and must the app enforce them before launch?
21. **Deposits and payment.** Can a payment be taken before the business gives evidence of home building insurance where a state requires it?
22. **Cancelling.** When a business visits to measure and then signs the customer up, is that an unsolicited consumer agreement with a 10 business day cooling-off period, during which payment and supply are restricted? If so the booking steps need to change.
23. **Cancelling.** Is a business’s fair cost claim after a change of mind drafted fairly, and should typical amounts be shown before booking?
24. **Finishing the job.** Is automatic completion after 7 days fair, and is this explanation enough?

### Refunds and your consumer rights

25. **Major and minor problems.** Check this summary against sections 54 to 64A and 259 to 270 of the Australian Consumer Law.
26. **Refunds through Doorlink.** Payments go straight to the business’s Stripe account. If that account cannot cover a refund, who carries the loss, and does Doorlink have any responsibility to the customer?
27. **Refunds through Doorlink.** Is an external dispute process or a published complaints timeframe required?

### Warranties

28. **Who gives the warranty.** Is Doorlink a “supplier” of any goods sold through it, so that a warranty or guarantee claim could be made against it?
29. **What a warranty document must include.** Copy the mandatory wording for goods, for services and for goods with services from regulation 90 of the Competition and Consumer Regulations 2010 on the Federal Register of Legislation (compilation No. 100, 1 September 2026, was the latest found on 30 December 2026). It is not quoted here because the full text could not be opened and checked. Businesses need it on the warranty certificate in the compliance pack.

### Provider terms

30. **Your business.** Does the arrangement create any employee-like, digital labour platform or work health and safety duties for Doorlink (including the NSW digital work systems duty once it starts)?
31. **Licences and insurance.** What minimum public liability cover should be required, and is a manual check of licence numbers enough to support the “Verified” label?
32. **Your plan.** The unfair trading law starts on 1 July 2027 and covers subscriptions with consumers and small businesses. What upfront details, reminder notices and cancellation steps must be added by then?
33. **Doorlink’s fee on jobs.** Is the fee on jobs paid directly to the business actually owed, and how will it be invoiced? The app records it but has no way to collect it.
34. **Doorlink’s fee on jobs.** An admin can set businesses that pay no fee, intended for the platform owner’s own company, and customers are not told that Doorlink takes a fee. Should customers, competing businesses or both be told, and where?
35. **Doorlink’s fee on jobs.** Is Doorlink’s fee subject to GST, and are tax invoices needed for it?
36. **Cancelling and refunds.** Does this give Doorlink a clear and fair right to refund from a provider’s connected Stripe account?
37. **Pausing or leaving.** What notice, review and data export rights should small businesses have so that these terms are not unfair?

### Safety and motorised products

38. **Button batteries.** Confirm this first aid wording against the current ACCC and Poisons Information Centre advice before launch.
39. **Recalls and incidents.** Is Doorlink itself a supplier with a duty to report under the mandatory reporting rules, and who will receive reports within two days?

### Marketplace terms

40. **If you are selling.** Must business and private sellers be labelled differently on each listing? The app shows the seller’s name but does not ask which they are.
41. **If you are selling.** What must Doorlink do about unsafe listings, given recent ACCC action against online marketplaces over button batteries?

### Acceptable use

42. **What we do.** Do we need a separate process or timeframes for defamation complaints, copyright notices and the online safety laws?

### AI previews and designs

43. **Your photo.** Should people actively agree on the upload screen before a photo is sent overseas, and who owns the finished picture under OpenAI’s terms?

## The compliance pack

`src/lib/compliance/content.ts` is the pack as first supplied, and is edition 1. It is never edited. Corrections are in `corrections.ts`, the law for each state is in `jurisdiction.ts`, and the change log is in `editions.ts`. Every printed page shows its edition and when the law was checked. Old editions open with `?edition=1`. Pages printed before 30 December 2026 have no edition on them and are edition 1.

Only the wording of an edition is kept. The business's own details print as they are today, so a business must keep a copy of each document it issues.

### What was wrong, and what changed in edition 2

Checked on 30 December 2026, from search results of official sites. The pages themselves could not all be opened, so have someone confirm them.

| Found | Now | Source |
| --- | --- | --- |
| Work Health and Safety Regulation 2017 (NSW), repealed | Work Health and Safety Regulation 2025 (NSW), in force from 22 August 2025 | [NSW legislation](https://legislation.nsw.gov.au/view/whole/html/inforce/2026-07-20/sl-2025-0440), [SafeWork NSW](https://www.safework.nsw.gov.au/legal-obligations/legislation) |
| "Workers Compensation Regulation 2023 (NSW)", not the regulation in force | Workers Compensation Regulation 2016 (NSW), due to be repealed on 1 September 2027 | [NSW legislation](https://legislation.nsw.gov.au/view/whole/html/inforce/2026-07-01/sl-2016-0559) |
| Seven policies and the SWMS named the NSW Act and Regulation for every state | They point to the law for the business's state | |
| No list for the other states and territories | Their Acts, Regulations and regulator | the `sources` in `jurisdiction.ts` |
| Codes of practice treated as guidance in NSW | A note that they must be followed or matched since 1 July 2026 | [SafeWork NSW](https://www.safework.nsw.gov.au/resource-library/list-of-all-codes-of-practice) |
| One fall height for a SWMS everywhere | A note on the Northern Territory (3 metres for homes) and South Australia (2 metres since 1 July 2026) | [NT WorkSafe](https://worksafe.nt.gov.au/laws-and-compliance/workplace-safety-laws/amendments), [SafeWork SA](https://safework.sa.gov.au/news-and-alerts/news/news/2025/lowering-height-threshold-will-raise-safety-standards) |
| AS/NZS 2616 for gloves (wrong number) | AS/NZS 2161 | Standards Australia listing |
| AS/NZS 4576 for scaffolding (replaced) | AS 4576 | [Standards Australia](https://store.standards.org.au/product/as-4576-2020) |

### Still open

- **Warranty wording.** Regulation 90 of the Competition and Consumer Regulations 2010 sets exact words for the warranty certificate. The Federal Register could not be opened from the build environment, so they are not in the pack and the certificate says so. The latest compilation found was [No. 100, 1 September 2026](https://www.legislation.gov.au/F1996B01420/2026-09-01/2026-09-01/text/original/pdf). Copy the words from there.
- **Victoria.** Victoria has its own safety law, and the pack is written in the words of the other states ("WHS", "PCBU"). It prints a note, but a Victorian business needs the wording reviewed.
- **Electrical law** is still one general line for every state.
- **South Australia.** One page showed the Return to Work Regulations 2015 expiring on 1 September 2026, but they were still on the state's list of current titles in November 2026. Confirm.
- **Two standards** could not be confirmed as current: AS/NZS 1801 (helmets) and AS 1841 (fire extinguishers).

### Release a new edition

1. Add the edition at the top of `EDITIONS` with its date, check date and changes in plain words.
2. For wording, add entries to `CORRECTIONS` with the new edition's id.
3. For a law list, first keep the old one for the old edition, as `firstEditionLegislation` does, then change `STATE_LAW` and its sources. Use only the state's legislation site or regulator.
4. Run `npx vitest run src/lib/compliance`.
5. Print the preview again. On a local copy, give a test account a paid pack and details that are plain placeholders ("[ Your business name ]"), open `/compliance/pack/all`, save it as a PDF with backgrounds on, check every page, and replace `public/downloads/doorlink-compliance-safety-pack.pdf`.
