import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { parseDeck, playList, playUrl } from '../src/parse.ts'

test('parses front matter, sections, printings and status', () => {
  const d = parseDeck('elves', `---
name: Elves
tagline: Go wide
order: 2
---

## Commander
1 Thranduil, the Elvenking (hob) 167 *have

## Ramp
1 Sol Ring
1 Arcane Signet (trc) 485 *ordered
8 Forest
`)
  assert.equal(d.name, 'Elves')
  assert.equal(d.tagline, 'Go wide')
  assert.equal(d.order, 2)
  assert.deepEqual(d.sections, ['Commander', 'Ramp'])
  assert.equal(d.size, 11)
  assert.equal(d.commanders[0].name, 'Thranduil, the Elvenking')
  assert.deepEqual(d.cards[0], { qty: 1, name: 'Thranduil, the Elvenking', set: 'hob', cn: '167', section: 'Commander', status: 'have' })
  assert.equal(d.cards[1].status, 'need')
  assert.equal(d.cards[1].set, undefined)
  assert.equal(d.cards[2].status, 'ordered')
})

test('accepts Moxfield-style lines and split card names', () => {
  const d = parseDeck('x', '1x Fire // Ice (MH2) 290\n1 Clearwater Pathway // Murkwater Pathway (znr) 260')
  assert.equal(d.cards[0].name, 'Fire // Ice')
  assert.equal(d.cards[0].set, 'mh2')
  assert.equal(d.cards[1].cn, '260')
})

test('falls back to the first card as commander, and to the id as name', () => {
  const d = parseDeck('my-deck', '1 Sol Ring')
  assert.equal(d.name, 'Sol Ring')
  assert.equal(d.commanders[0].name, 'Sol Ring')
  assert.equal(parseDeck('empty', '').name, 'empty')
})

test('every deck in decks/ parses', () => {
  for (const f of readdirSync('decks').filter(f => f.endsWith('.txt'))) {
    const d = parseDeck(f, readFileSync(`decks/${f}`, 'utf8'))
    assert.ok(d.commanders.length > 0, `${f} has a commander`)
    assert.ok(d.size > 0, `${f} has cards`)
    const bad = readFileSync(`decks/${f}`, 'utf8').split('\n').filter(l => /^\d/.test(l.trim()) && !d.cards.some(c => l.includes(c.name)))
    assert.deepEqual(bad, [], `${f} has lines that could not be read`)
  }
})

test('playList marks the commander and keeps it out of the main deck', () => {
  const d = parseDeck('x', '## Commander\n1 Lathril, Blade of the Elves (khc) 1 *have\n## Lands\n8 Forest\n1 Fire // Ice')
  assert.equal(playList(d), 'Commander\n1 Lathril, Blade of the Elves\n\nDeck\n8 Forest\n1 Fire // Ice')
})

test('playUrl carries the whole deck and stays under the 16 KB link limit', () => {
  for (const f of readdirSync('decks').filter(f => f.endsWith('.txt'))) {
    const d = parseDeck(f, readFileSync(`decks/${f}`, 'utf8'))
    assert.equal(new URL(playUrl(d)).searchParams.get('dt'), playList(d))
    assert.ok(playUrl(d).length < 16000, `${f} fits in a link`)
  }
})
