/**
 * npm run notes:build
 *
 * Writes the parts of the Obsidian notes that come from data: the product
 * catalogue and the rules for each state. Everything else in
 * docs/obsidian/Doorlink is written by hand and is never touched.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { AU_STATES } from '../src/lib/australia'
import { OPTION_GROUPS, PRODUCT_TYPES } from '../src/lib/configurator/options'
import { REGISTER, RULE_PRODUCTS, RULE_TOPICS, type RuleTopic } from '../src/lib/regulations/register'

const ROOT = join(__dirname, '../docs/obsidian/Doorlink')
const cell = (text: string) => text.replace(/\|/g, '/').replace(/\s+/g, ' ').trim()
const save = (folder: string, name: string, body: string) => {
  mkdirSync(join(ROOT, folder), { recursive: true })
  writeFileSync(join(ROOT, folder, `${name}.md`), `${body.trim()}\n`)
}
const head = (tag: string) => `---\nproject: Doorlink\ntags: [doorlink, ${tag}]\nupdated: ${REGISTER.checkedOn}\n---\n`
const generated = '> [!info] Made from the app\n> Run `npm run notes:build` to refresh this page. Edits here are lost.\n'

const options = PRODUCT_TYPES.map((type) => {
  const groups = OPTION_GROUPS.filter((group) => !group.only || (group.only as string[]).includes(type.id))
  const rows = groups.map((group) => {
    const values = group.values.filter((value) => !value.only || (value.only as string[]).includes(type.id))
    return `| ${group.label} | ${values.map((value) => cell(value.label)).join(', ')} |`
  })
  return `## ${type.label}\n\n${type.description}\n\n| Choice | Options |\n| --- | --- |\n${rows.join('\n')}`
})
save('02 Product Catalogue', 'Products and options', `${head('catalogue')}\n# Products and options\n\n${generated}\nBack to [[Product Catalogue]]. The designer reads the same list, in \`src/lib/configurator/options.ts\`. These are generic Doorlink styles, not one manufacturer's range.\n\n${options.join('\n\n')}`)

for (const place of ['National', ...AU_STATES]) {
  const rules = REGISTER.records.filter((rule) => rule.jurisdiction === place)
  const topics = (Object.keys(RULE_TOPICS) as RuleTopic[]).filter((topic) => rules.some((rule) => rule.topic === topic))
  const body = topics.map((topic) => {
    const items = rules
      .filter((rule) => rule.topic === topic)
      .map((rule) => {
        const products = rule.products.map((product) => (product === 'all' ? 'Everything' : RULE_PRODUCTS[product])).join(', ')
        return `### ${rule.title}\n\n${rule.requirement}\n\n- **Comes from:** ${rule.instrument}\n- **Applies to:** ${products}\n- **Status:** ${rule.status}\n- **Who signs it off:** ${rule.professional}\n- **Source:** [${rule.source.name}](${rule.source.url})${rule.paidStandard ? '\n- **Paid standard:** the full text has not been read' : ''}\n- **Checked:** ${rule.checkedOn}${rule.checkedBy === 'search-extract' ? ', from a search extract' : ''}`
      })
    return `## ${RULE_TOPICS[topic]}\n\n${items.join('\n\n')}`
  })
  save('06 Australian Legislation and Compliance', `Rules ${place}`, `${head('rules')}\n# Rules: ${place === 'National' ? 'all of Australia' : place}\n\n${generated}\nBack to [[Legislation and Compliance]]. ${rules.length} rules, register version ${REGISTER.version}.\n\n> [!warning] A guide, not advice\n> Open the source and check with the council, certifier or regulator before acting.\n\n${body.join('\n\n')}`)
}
console.log(`Notes written to ${ROOT}`)
