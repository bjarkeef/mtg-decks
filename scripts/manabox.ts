// ManaBox import and export for the repo owner. Run with `npm run manabox -- <command>`.
//
//   collection <export.csv> [--include-lists] [--dry-run]
//       Marks every card you own in ManaBox as *have, in every deck.
//   import <deck.txt | -> [--name "…"] [--commander "…"] [--tagline "…"] [--id slug] [--force]
//       Turns a ManaBox (or MTG Arena format) deck export into decks/<id>.txt.
//       Pass - to read the list from stdin, e.g. `pbpaste | npm run manabox -- import -`.
//   export <deck-id>
//       Prints a deck in the format ManaBox imports, same as the site's button.
//
// These run locally on purpose: imports write to the repo, so only people who
// can push to it can use them. The site itself stays read-only.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseDeck } from '../src/parse.ts'
import { fromManabox, kebab, markOwned, ownedCount, readCollection, toManabox } from '../src/manabox.ts'

const DECKS = 'decks'
const [cmd, ...rest] = process.argv.slice(2)
const flags = new Map<string, string | true>()
const args: string[] = []
for (let i = 0; i < rest.length; i++) {
  const a = rest[i]
  if (a.startsWith('--')) {
    const next = rest[i + 1]
    if (next !== undefined && !next.startsWith('--') && !['--include-lists', '--dry-run', '--force'].includes(a)) { flags.set(a.slice(2), next); i++ }
    else flags.set(a.slice(2), true)
  } else args.push(a)
}
const flag = (k: string) => (typeof flags.get(k) === 'string' ? (flags.get(k) as string) : undefined)

function fail(msg: string): never {
  console.error(msg)
  process.exit(1)
}

const read = (path: string) => (path === '-' ? readFileSync(0, 'utf8') : readFileSync(path, 'utf8'))

const deckFiles = () => readdirSync(DECKS).filter(f => f.endsWith('.txt')).sort()

function collection() {
  const [path] = args
  if (!path) fail('Usage: npm run manabox -- collection <ManaBox export.csv> [--include-lists] [--dry-run]')
  const col = readCollection(read(path), { includeLists: flags.has('include-lists') })
  const dry = flags.has('dry-run')
  console.log(`Read ${col.rows} rows from ${path}${col.skippedLists ? ` (skipped ${col.skippedLists} wishlist rows)` : ''}.\n`)

  let total = 0
  const needed = new Map<string, { qty: number, decks: string[] }>()
  for (const f of deckFiles()) {
    const file = join(DECKS, f)
    const text = readFileSync(file, 'utf8')
    const { text: next, marked } = markOwned(text, col)
    for (const c of parseDeck(f, next).cards) {
      if (c.status !== 'have') continue
      const n = needed.get(c.name) ?? { qty: 0, decks: [] }
      n.qty += c.qty; n.decks.push(f.replace(/\.txt$/, ''))
      needed.set(c.name, n)
    }
    if (!marked.length) { console.log(`${f}: nothing new`); continue }
    total += marked.length
    console.log(`${f}: ${marked.length} newly collected`)
    for (const m of marked) console.log(`  + ${m}`)
    if (!dry) writeFileSync(file, next)
  }

  const short = [...needed].filter(([name, n]) => n.decks.length > 1 && ownedCount(col, name) && ownedCount(col, name) < n.qty)
  if (short.length) {
    console.log('\nUsed in more decks than you have copies (each deck was marked, so you may need to share):')
    for (const [name, n] of short) console.log(`  ${name}: own ${ownedCount(col, name)}, used ${n.qty} times in ${n.decks.join(', ')}`)
  }
  const cards = `${total} card${total === 1 ? '' : 's'}`
  console.log(dry ? `\n${cards} would be marked as collected. Nothing was written (dry run).` : `\n${cards} marked as collected.`)
}

function importDeck() {
  const [path] = args
  if (!path) fail('Usage: npm run manabox -- import <deck.txt | -> [--name "…"] [--commander "…"] [--tagline "…"] [--id slug] [--force]')
  const res = fromManabox(read(path), { name: flag('name'), commander: flag('commander'), tagline: flag('tagline') })
  if (!res.cards) fail('No cards found. Is this a ManaBox deck export?')
  const id = flag('id') ?? kebab(res.name)
  const file = join(DECKS, `${id}.txt`)
  if (existsSync(file) && !flags.has('force')) fail(`${file} already exists. Pass --force to overwrite it, or --id to pick another name.`)
  writeFileSync(file, res.text)
  console.log(`Wrote ${file}: "${res.name}", ${res.cards} cards.`)
  if (res.skipped.length) console.log(`Left out ${res.skipped.length} sideboard/maybeboard lines.`)
  for (const w of res.warnings) console.log(`Note: ${w}`)
  if (res.cards !== 100) console.log(`Note: a Commander deck has 100 cards, this one has ${res.cards}.`)
}

function exportDeck() {
  const [id] = args
  if (!id) fail(`Usage: npm run manabox -- export <deck-id>\nDecks: ${deckFiles().map(f => f.replace(/\.txt$/, '')).join(', ')}`)
  const file = join(DECKS, `${id.replace(/\.txt$/, '')}.txt`)
  if (!existsSync(file)) fail(`No deck at ${file}`)
  process.stdout.write(toManabox(parseDeck(id, readFileSync(file, 'utf8'))))
}

if (cmd === 'collection') collection()
else if (cmd === 'import') importDeck()
else if (cmd === 'export') exportDeck()
else fail('Usage: npm run manabox -- <collection | import | export> …\nSee the "ManaBox" section of the README.')
