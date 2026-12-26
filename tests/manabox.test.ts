import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { parseDeck } from '../src/parse.ts'
import { fromManabox, kebab, markOwned, parseCsv, readCollection, toManabox } from '../src/manabox.ts'

const DECK = `---
name: Elves
---

## Commander
1 Thranduil, the Elvenking (hob) 167 *have

## Ramp
1 Sol Ring
1 Arcane Signet (trc) 485 *ordered
8 Forest
1 Fire // Ice (mh2) 290
`

test('exports a deck in MTG Arena format with the commander first', () => {
  assert.equal(toManabox(parseDeck('elves', DECK)), `Commander
1 Thranduil, the Elvenking (HOB) 167

Deck
1 Sol Ring
1 Arcane Signet (TRC) 485
8 Forest
1 Fire // Ice (MH2) 290
`)
})

test('an exported deck imports back to the same cards', () => {
  for (const f of readdirSync('decks').filter(f => f.endsWith('.txt'))) {
    const deck = parseDeck(f, readFileSync(`decks/${f}`, 'utf8'))
    const back = parseDeck(f, fromManabox(toManabox(deck)).text)
    const key = (d: typeof deck) => d.cards.map(c => `${c.qty} ${c.name} ${c.set} ${c.cn}`).sort()
    assert.deepEqual(key(back), key(deck), f)
    assert.deepEqual(back.commanders.map(c => c.name), deck.commanders.map(c => c.name), f)
    assert.equal(back.name, deck.commanders[0].name)
  }
})

test('imports a ManaBox deck export with sections, foils and a sideboard', () => {
  const r = fromManabox(`Commander
1 Phenax, God of Deception (BNG) 152 *F*

Deck
1 Sol Ring (C21) 263
1x Fire // Ice (MH2) 290
3 Island

Sideboard
1 Counterspell (MH2) 267
`, { tagline: 'Mill them out' })
  assert.equal(r.text, `---
name: Phenax, God of Deception
tagline: Mill them out
---

## Commander
1 Phenax, God of Deception (bng) 152

## Deck
1 Sol Ring (c21) 263
1 Fire // Ice (mh2) 290
3 Island
`)
  assert.equal(r.cards, 6)
  assert.deepEqual(r.skipped, ['1 Counterspell (MH2) 267'])
  assert.deepEqual(r.warnings, [])
})

test('import without sections can pick the commander by name', () => {
  const r = fromManabox('1 Sol Ring\n1 Thranduil, the Elvenking (HOB) 167\n', { commander: 'thranduil, the elvenking', name: 'Elves' })
  const d = parseDeck('x', r.text)
  assert.equal(d.name, 'Elves')
  assert.equal(d.commanders[0].name, 'Thranduil, the Elvenking')
  assert.deepEqual(d.sections, ['Commander', 'Deck'])
  assert.deepEqual(fromManabox('1 Sol Ring').warnings, ['No Commander section, so the first card will be used as the commander'])
})

test('kebab-cases deck ids', () => {
  assert.equal(kebab('Thranduil, the Elvenking'), 'thranduil-the-elvenking')
  assert.equal(kebab('Séance // Board'), 'seance')
})

test('parses quoted CSV fields', () => {
  assert.deepEqual(parseCsv('a,b\r\n"Thranduil, the Elvenking","say ""hi"""\n\n'), [['a', 'b'], ['Thranduil, the Elvenking', 'say "hi"']])
})

const CSV = `Binder Name,Binder Type,Name,Set code,Set name,Collector number,Foil,Rarity,Quantity,ManaBox ID,Scryfall ID,Purchase price,Misprint,Altered,Condition,Language,Purchase price currency
Trade binder,binder,Sol Ring,C21,Commander 2021,263,normal,uncommon,1,1,abc,1.2,false,false,near_mint,en,EUR
Elves,deck,Forest,FDN,Foundations,276,normal,common,10,2,def,0.1,false,false,near_mint,en,EUR
Wants,list,Arcane Signet,TRC,Tales of Middle-earth Commander,485,normal,common,1,3,ghi,0.5,false,false,near_mint,en,EUR
Trade binder,binder,Fire // Ice,MH2,Modern Horizons 2,290,foil,uncommon,1,4,jkl,2,false,false,near_mint,en,EUR
`

test('reads a ManaBox collection CSV, skipping wishlists', () => {
  const c = readCollection(CSV)
  assert.equal(c.rows, 4)
  assert.equal(c.skippedLists, 1)
  assert.equal(c.owned.get('sol ring'), 1)
  assert.equal(c.owned.get('forest'), 10)
  assert.equal(c.owned.get('fire'), 1)
  assert.equal(c.owned.has('arcane signet'), false)
  assert.equal(readCollection(CSV, { includeLists: true }).owned.get('arcane signet'), 1)
  assert.throws(() => readCollection('foo,bar\n1,2'), /no "Name" column/)
})

test('marks owned cards as collected and leaves the rest of the file alone', () => {
  const { text, marked } = markOwned(DECK, readCollection(CSV))
  assert.deepEqual(marked, ['Sol Ring', 'Forest', 'Fire // Ice'])
  assert.equal(text, DECK
    .replace('1 Sol Ring\n', '1 Sol Ring *have\n')
    .replace('8 Forest\n', '8 Forest *have\n')
    .replace('1 Fire // Ice (mh2) 290\n', '1 Fire // Ice (mh2) 290 *have\n'))
})

test('needs enough copies, and upgrades *ordered once owned', () => {
  const few = readCollection('Name,Quantity\nForest,3\nArcane Signet,1\n')
  const { text, marked } = markOwned(DECK, few)
  assert.deepEqual(marked, ['Arcane Signet'])
  assert.match(text, /^1 Arcane Signet \(trc\) 485 \*have$/m)
  assert.match(text, /^8 Forest$/m)
})
