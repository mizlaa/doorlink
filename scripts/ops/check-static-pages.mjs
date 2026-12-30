/**
 * Run after `next build`. A page built ahead of time is the same for
 * everyone, so only files with nobody's details in them may be. Anything
 * else in the list means a signed-in page was frozen as "go to sign-in".
 */
import { readFileSync } from 'node:fs'

const MAY_BE_STATIC = [/^\/(apple-icon|icon|robots\.txt|sitemap\.xml|manifest\.webmanifest|favicon\.ico)$/, /^\/icons\//, /^\/_not-found$/]

const { routes } = JSON.parse(readFileSync(`${process.argv[2] ?? '.next'}/prerender-manifest.json`, 'utf8'))
const frozen = Object.keys(routes).filter((route) => !MAY_BE_STATIC.some((ok) => ok.test(route)))
if (frozen.length) {
  console.error(`These pages were built ahead of time and would be the same for everyone:\n  ${frozen.join('\n  ')}`)
  process.exit(1)
}
console.log(`Only shared files are built ahead of time (${Object.keys(routes).length}).`)
