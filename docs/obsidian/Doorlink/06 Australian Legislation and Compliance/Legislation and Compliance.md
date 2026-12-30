---
project: Doorlink
tags: [doorlink, rules]
updated: 2026-12-30
---

# Legislation and compliance

Back to [[Doorlink]]. People see this at `/rules`. The data is [data/regulations/register.json](https://github.com/mizlaa/doorlink/blob/main/data/regulations/register.json).

> [!warning] A guide, not advice
> All records were read from search extracts of official pages on 30 December 2026, then checked by a second reviewer. The pages could not be opened from the build environment. Read each source before relying on it.

The page has a home view and a business view. Each rule has a plain summary, with the detail behind "Read more". The register is version 2026.12.2 and holds 176 records.

## By place

- [[Rules National]]
- [[Rules ACT]], [[Rules NSW]], [[Rules NT]], [[Rules QLD]], [[Rules SA]], [[Rules TAS]], [[Rules VIC]], [[Rules WA]]

## Dates to watch

| Date | What changes |
| --- | --- |
| 31 March 2027 | New Victorian deposit limits are due |
| 1 May 2027 | NCC 2025 starts in NSW, QLD, SA (building volumes) and TAS |
| 1 July 2027 | New unfair trading and extra-charge rules start, covering subscriptions |
| 1 September 2027 | NSW Workers Compensation Regulation 2016 is due to be repealed |
| 29 November 2027 | 2024 editions fully replace the older garage, gate and shutter motor standards |

## Paid standards

The full text of Australian Standards such as AS/NZS 60335.2.95, 60335.2.103 and AS/NZS 4505 has to be bought. Nobody on this project has read them. Records use only the published description.

- [ ] Decide which standards to buy. Start with 60335.2.95 (garage door drives) and 60335.2.103 (gate drives).

## Known gaps

- Replacing a garage door like for like: no clear published rule in any state.
- Licence classes that name garage doors, shutters or gate motors: not found for most states.
- Shutters in planning rules: only NSW lane doors and Victorian heritage areas.
- Pool barrier records for SA, TAS, ACT and NT.
- Councils: only a few examples. Always ask the local council.

## Check first

- [ ] Wind rating for garage doors: open NCC 2022 Housing Provisions clause 2.2.4(q). The register says regions C and D, with region B as WA's own rule

## Keep it current

Each rule is due for a check every 90 days. The steps are in [docs/REGULATIONS.md](https://github.com/mizlaa/doorlink/blob/main/docs/REGULATIONS.md).

- [ ] Open every source and change `checkedBy` to `source-page`
- [ ] Next full check: by 30 March 2027
