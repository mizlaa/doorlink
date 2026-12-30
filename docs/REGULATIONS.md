# Rules register

The rules shown at `/rules` live in `data/regulations/register.json`. Changing the law in the app means editing that file; no code changes.

It is general guidance. It never says a job complies, and nothing in the app may use it to say so.

## Update a rule

1. Open the source link and read the current text. If it is a paid standard, record only what the publisher shows for free and keep `paidStandard: true`.
2. Edit the record: `summary`, `requirement`, `status`, `source`, `professional`. The `summary` is what people read first: one plain line, no codes. `audience` is `home` if a homeowner needs it, or `business`. The home list hides business rules; the business list shows both.
3. Set `checkedOn` to today and `checkedBy` to `source-page` if you read the page itself, or `search-extract` if you only saw an extract.
4. Raise `version`, set the top `checkedOn`, and add an entry at the top of `changes` saying what changed.
5. Run `npm run rules:check`, then `npm test`. CI refuses a register with missing sources, dates or duplicate ids.

A rule that has been repealed is removed, with the reason in `changes`. Git keeps the old text.

## Keep it current

- Every record is due for a check every 90 days (`reviewEveryDays`). `npm run rules:check` lists what is overdue; add `-- --links` to test every link.
- Never add a rule without a source you can link to. If the position is unclear, say so in `requirement`.

## Where the first version came from

The 178 records in version 2026.12.1 were read from search extracts of official pages on 30 December 2026, then checked by a second reviewer who corrected 73 of them. The build environment could not open the pages, so every record still says `search-extract`. Reading each source page, and changing those to `source-page`, is the first job for whoever owns this register.

Version 2026.12.2 has 176. It settled two garage door wind records that disagreed (region B is Western Australia's rule only), removed two repeats, and added the summaries. The summaries were written from the records, not from the sources, so check them too when you open each page.

## Known gaps

- No state has a clear published rule on replacing a garage door like for like.
- Licence classes that name garage doors, shutters or gate motors were not found for most states.
- Shutter planning rules were found only for NSW lane doors and Victorian heritage overlays.
- Force limits, obstruction reversal and beam clauses in the AS/NZS 60335.2 motor standards are in paid text.
- Pool barrier records are missing for SA, TAS, ACT and NT.
