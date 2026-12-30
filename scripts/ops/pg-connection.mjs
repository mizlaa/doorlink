/**
 * Lets the copy scripts reach a database without its password ever being
 * typed, printed or visible in the list of running programs: each address is
 * read from the environment and written to a private connection file that
 * psql and pg_dump understand (https://www.postgresql.org/docs/current/libpq-pgservice.html).
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Settings in the address that Postgres's own tools know. The rest
// (schema, pgbouncer, connection_limit…) belong to Prisma and are dropped.
const KEEP = new Set(['sslmode', 'sslrootcert', 'channel_binding', 'options', 'connect_timeout'])

/** The connection file section for one address. Never puts the address in an error. */
export function serviceSection(name, address, variable) {
  if (!address?.trim()) throw new Error(`${variable} is not set.`)
  let url
  try {
    url = new URL(address.trim())
  } catch {
    throw new Error(`${variable} is not a full database address. It should start with postgresql://.`)
  }
  if (!/^postgres(ql)?:$/.test(url.protocol)) throw new Error(`${variable} should start with postgresql://.`)
  if (url.port === '6543') throw new Error(`${variable} uses port 6543, which can't copy a database. Use the session pooler or direct address, on port 5432.`)
  const values = {
    host: decodeURIComponent(url.hostname).replace(/^\[|\]$/g, ''),
    port: url.port || '5432',
    dbname: decodeURIComponent(url.pathname.slice(1)) || 'postgres',
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  }
  for (const [key, value] of url.searchParams) if (KEEP.has(key)) values[key] = value
  const lines = Object.entries(values).filter(([, value]) => value !== '')
  if (lines.some(([, value]) => /[\r\n]/.test(value))) throw new Error(`${variable} contains a line break.`)
  return `[${name}]\n${lines.map(([key, value]) => `${key}=${value}`).join('\n')}\n`
}

/** Writes a private connection file for { name: environmentVariable } and returns its path and a clean-up. */
export function writeServiceFile(services, env = process.env) {
  const text = Object.entries(services)
    .map(([name, variable]) => serviceSection(name, env[variable], variable))
    .join('\n')
  const directory = mkdtempSync(join(tmpdir(), 'doorlink-copy-'))
  const file = join(directory, 'connections')
  writeFileSync(file, text, { mode: 0o600 })
  return { file, directory, remove: () => rmSync(directory, { recursive: true, force: true }) }
}

/** Runs SQL and returns its text output. Reads only when `readOnly`. */
export function query(file, service, sql, { readOnly = true } = {}) {
  const guard = readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\n' : ''
  const run = spawnSync('psql', ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-', `service=${service}`], {
    input: `${guard}${sql}`,
    env: { ...process.env, PGSERVICEFILE: file },
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
  if (run.error) throw new Error(run.error.code === 'ENOENT' ? 'psql is not installed on this machine.' : `psql could not run (${run.error.code}).`)
  if (run.status !== 0) throw new Error(`The ${service} database refused a question:\n${run.stderr.trim()}`)
  return run.stdout.trim()
}

// `node pg-connection.mjs source=SOURCE_DATABASE_URL …` prints the folder it made, for the shell script.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { directory } = writeServiceFile(Object.fromEntries(process.argv.slice(2).map((pair) => pair.split('='))))
    console.log(directory)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
