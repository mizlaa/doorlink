/**
 * npm run rules:check            problems and overdue records
 * npm run rules:check -- --links also opens every source link
 */
import { daysToReview, REGISTER, registerProblems } from '../src/lib/regulations/register'

async function main() {
  const problems = registerProblems(REGISTER)
  problems.forEach((problem) => console.error(`✗ ${problem}`))

  const today = new Date()
  const overdue = REGISTER.records.filter((rule) => daysToReview(rule, today) < 0)
  for (const rule of overdue) console.warn(`! ${rule.id}: last checked ${rule.checkedOn}  ${rule.source.url}`)
  const unopened = REGISTER.records.filter((rule) => rule.checkedBy === 'search-extract').length
  console.log(`${REGISTER.records.length} rules, version ${REGISTER.version}. ${overdue.length} due for a check. ${unopened} not yet read on the source page.`)

  if (process.argv.includes('--links')) {
    for (const url of new Set(REGISTER.records.map((rule) => rule.source.url))) {
      const status = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20_000) }).then((r) => r.status, () => 'no answer')
      if (status !== 200) console.warn(`! ${status}  ${url}`)
    }
  }
  if (problems.length) process.exit(1)
}

void main()
