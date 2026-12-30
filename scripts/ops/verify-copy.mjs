/**
 * Proves a database copy is complete: the same tables, columns, rules,
 * indexes and counters, and in every table the same number of rows with the
 * same contents. Reads both databases and changes neither.
 *
 *   SOURCE_DATABASE_URL and TARGET_DATABASE_URL as for copy-database.sh, then
 *   node scripts/ops/verify-copy.mjs
 *
 * Exits 0 when everything matches, 1 when something differs, 2 when it could
 * not check. Prints table names and counts only, never a row or an address.
 */
import { query, writeServiceFile } from './pg-connection.mjs'

// Both sides must write dates, numbers and files as text the same way.
const SAME_TEXT = "SET LOCAL TimeZone = 'UTC'; SET LOCAL DateStyle = 'ISO, YMD'; SET LOCAL IntervalStyle = 'postgres'; SET LOCAL extra_float_digits = 1; SET LOCAL bytea_output = 'hex'; SET LOCAL search_path = public, pg_catalog; SET LOCAL statement_timeout = 0;"

const PUBLIC = "'public'::regnamespace"
/** Each gives one line per thing that must exist, identically, on both sides. */
const SHAPE = {
  Columns: `SELECT c.relname || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || CASE WHEN a.attnotnull THEN ' required' ELSE '' END || coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), '') FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum WHERE c.relnamespace = ${PUBLIC} AND c.relkind IN ('r', 'p') AND a.attnum > 0 AND NOT a.attisdropped`,
  // 'n' (not null) is a named rule from Postgres 18 on; the columns above already cover it.
  Rules: `SELECT conrelid::regclass || ' ' || conname || ' ' || pg_get_constraintdef(oid) FROM pg_constraint WHERE connamespace = ${PUBLIC} AND conrelid <> 0 AND contype <> 'n'`,
  Indexes: `SELECT indexdef FROM pg_indexes WHERE schemaname = 'public'`,
  'Lists of choices': `SELECT t.typname || ' ' || string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid WHERE t.typnamespace = ${PUBLIC} GROUP BY t.typname`,
  Counters: `SELECT sequencename || ' ' || coalesce(last_value::text, 'unused') FROM pg_sequences WHERE schemaname = 'public'`,
  Triggers: `SELECT pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = ${PUBLIC} AND NOT t.tgisinternal`,
}
const TABLES = `SELECT quote_ident(relname) FROM pg_class WHERE relnamespace = ${PUBLIC} AND relkind IN ('r', 'p') ORDER BY relname COLLATE "C"`

/** Row count and a fingerprint of every row's contents, whatever order they are stored in. */
const contents = (table) =>
  `SELECT count(*) || ' ' || coalesce(md5(string_agg(h, '' ORDER BY h COLLATE "C")), 'empty') FROM (SELECT md5(t::text) AS h FROM public.${table} t) rows;`

const lines = (text) => (text ? text.split('\n') : [])

function compare(label, source, target) {
  const there = new Set(target)
  const here = new Set(source)
  const missing = source.filter((line) => !there.has(line))
  const extra = target.filter((line) => !here.has(line))
  console.log(`${missing.length + extra.length ? 'DIFFERENT' : 'same     '}  ${label} (${source.length})`)
  for (const line of missing.slice(0, 10)) console.log(`             only in source: ${line.slice(0, 160)}`)
  for (const line of extra.slice(0, 10)) console.log(`             only in target: ${line.slice(0, 160)}`)
  return missing.length + extra.length
}

function main() {
  const { file, remove } = writeServiceFile({ source: 'SOURCE_DATABASE_URL', target: 'TARGET_DATABASE_URL' })
  try {
    let problems = 0
    const ask = (service, sql) => lines(query(file, service, `${SAME_TEXT}\n${sql}`))

    for (const [label, sql] of Object.entries(SHAPE)) {
      const sorted = `SELECT line FROM (${sql}) x(line) ORDER BY line COLLATE "C";`
      problems += compare(label, ask('source', sorted), ask('target', sorted))
    }

    const tables = ask('source', `${TABLES};`)
    if (!tables.length) throw new Error('The source has no tables, so there is nothing to compare.')
    problems += compare('Tables', tables, ask('target', `${TABLES};`))

    const inTarget = new Set(ask('target', `${TABLES};`))
    const shared = tables.filter((table) => inTarget.has(table))
    const sql = shared.map(contents).join('\n')
    const [before, after] = [ask('source', sql), ask('target', sql)]
    let rows = 0
    let wrong = 0
    shared.forEach((table, i) => {
      const [count, print] = before[i].split(' ')
      const [copied, copiedPrint] = after[i].split(' ')
      rows += Number(count)
      if (count === copied && print === copiedPrint) return
      wrong++
      console.log(`DIFFERENT  ${table}: ${count === copied ? `${count} rows in both, but the contents differ` : `${count} rows in the source, ${copied} in the target`}`)
    })
    problems += wrong
    console.log(`${wrong ? 'DIFFERENT' : 'same     '}  Contents of ${shared.length - wrong} of ${shared.length} tables (${rows} rows in the source)`)

    const open = ask('target', `SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity;`)[0]
    if (open !== '0') {
      problems++
      console.log(`OPEN       ${open} tables in the target have no row security. Run: npm run db:rls`)
    } else console.log('same       Row security is on for every table in the target')

    console.log(problems ? `\nNot a match: ${problems} ${problems === 1 ? 'problem' : 'problems'}. Do not switch over.` : '\nThe copy matches.')
    process.exitCode = problems ? 1 : 0
  } finally {
    remove()
  }
}

try {
  main()
} catch (error) {
  console.error(`verify-copy: ${error.message}`)
  process.exitCode = 2
}
