// ManaBox interop. ManaBox (https://manabox.app) has no public API, but it
// imports and exports plain files:
//
//   - Decks import and export as text in the MTG Arena format:
//       Commander
//       1 Thranduil, the Elvenking (HOB) 167
//
//       Deck
//       1 Sol Ring (TRC) 499
//   - The collection exports as a CSV with one row per printing, including
//     "Name", "Quantity" and "Binder Type" (binder, deck or list) columns.
//
// Everything here is pure so it runs in the browser (export button) and in
// Node (scripts/manabox.ts, which does the imports), and is unit tested.

import type { Deck } from './parse.ts'

// ── Export: deck → ManaBox text ─────────────────────────────────────────────

export function toManabox(deck: Deck): string {
  const line = (c: Deck['cards'][number]) =>
    `${c.qty} ${c.name}${c.set && c.cn ? ` (${c.set.toUpperCase()}) ${c.cn}` : ''}`
  const rest = deck.cards.filter(c => !deck.commanders.includes(c))
  return ['Commander', ...deck.commanders.map(line), '', 'Deck', ...rest.map(line)].join('\n') + '\n'
}

// ── Import: ManaBox deck text → deck file ───────────────────────────────────

export interface ImportOptions {
  name?: string
  tagline?: string
  commander?: string
}

export interface ImportResult {
  text: string
  name: string
  cards: number
  skipped: string[]
  warnings: string[]
}

const IMPORT_LINE = /^(\d+)x?\s+(.+?)(?:\s+\(([a-z0-9]+)\)(?:\s+([^\s*[]+))?)?\s*$/i
const IGNORED_SECTIONS = /^(sideboard|maybeboard|maybe|considering|tokens?)$/i
const HEADING = /^(?:#+|\/\/)?\s*([a-z][\w '&/-]*?)\s*:?\s*$/i

export function fromManabox(input: string, opts: ImportOptions = {}): ImportResult {
  const sections = new Map<string, string[]>()
  const skipped: string[] = []
  const warnings: string[] = []
  let section = 'Deck'
  let cards = 0
  for (const raw of input.replace(/^﻿/, '').split(/\r?\n/)) {
    // Drop foil/etched markers (*F*, *E*) and Moxfield-style tags ([Ramp], ^Tag^).
    const l = raw.replace(/\s+\*[A-Z]+\*/gi, '').replace(/\s+\[[^\]]*\]/g, '').replace(/\s+\^[^^]*\^/g, '').trim()
    if (!l) continue
    const m = l.match(IMPORT_LINE)
    if (m) {
      if (IGNORED_SECTIONS.test(section)) { skipped.push(l); continue }
      const [, qty, name, set, cn] = m
      const out = `${qty} ${name.trim()}${set && cn ? ` (${set.toLowerCase()}) ${cn}` : ''}`
      if (!sections.has(section)) sections.set(section, [])
      sections.get(section)!.push(out)
      cards += Number(qty)
      continue
    }
    const h = l.match(HEADING)
    if (h) { section = normaliseSection(h[1]); continue }
    warnings.push(`Could not read: ${raw.trim()}`)
  }

  if (!sections.has('Commander') && opts.commander) {
    const wanted = normName(opts.commander)
    for (const [s, lines] of sections) {
      const i = lines.findIndex(x => normName(x.replace(/^\d+\s+/, '').replace(/\s+\([a-z0-9]+\)\s+\S+$/, '')) === wanted)
      if (i >= 0) { sections.set('Commander', lines.splice(i, 1)); if (!lines.length) sections.delete(s); break }
    }
    if (!sections.has('Commander')) warnings.push(`Commander "${opts.commander}" is not in the list`)
  }
  if (!sections.has('Commander')) warnings.push('No Commander section, so the first card will be used as the commander')

  const ordered = [...sections].sort(([a], [b]) => Number(b === 'Commander') - Number(a === 'Commander'))
  const commanderLine = sections.get('Commander')?.[0] ?? ordered[0]?.[1][0] ?? ''
  const name = opts.name || commanderLine.replace(/^\d+\s+/, '').replace(/\s+\([a-z0-9]+\)\s+\S+$/, '') || 'New deck'
  const front = ['---', `name: ${name}`, ...(opts.tagline ? [`tagline: ${opts.tagline}`] : []), '---']
  const body = ordered.map(([s, lines]) => [`## ${s}`, ...lines].join('\n'))
  return { text: [front.join('\n'), ...body].join('\n\n') + '\n', name, cards, skipped, warnings }
}

function normaliseSection(s: string): string {
  const t = s.trim()
  if (/^commanders?$/i.test(t)) return 'Commander'
  if (/^(deck|main|mainboard|main deck)$/i.test(t)) return 'Deck'
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export const kebab = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .split(/\s*\/\/\s*/)[0].replace(/[',.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// ── Collection: ManaBox CSV → *have marks ───────────────────────────────────

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], field = '', quoted = false
  const s = text.replace(/^﻿/, '')
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(field); field = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some(f => f !== '')) rows.push(row)
      row = []
    } else field += ch
  }
  row.push(field)
  if (row.some(f => f !== '')) rows.push(row)
  return rows
}

export const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const frontFace = (s: string) => normName(s.split(/\s*\/\/\s*/)[0])

export interface Collection {
  /** Copies owned, keyed by normalised card name and by front face name. */
  owned: Map<string, number>
  rows: number
  skippedLists: number
}

/** Reads a ManaBox collection CSV. Rows in wishlists ("list" binders) are not
 *  counted unless includeLists is set, since they're cards you want, not own. */
export function readCollection(csv: string, { includeLists = false } = {}): Collection {
  const [header = [], ...rows] = parseCsv(csv)
  const col = (...names: string[]) => header.findIndex(h => names.includes(normName(h)))
  const iName = col('name', 'card name')
  const iQty = col('quantity', 'count', 'qty')
  const iType = col('binder type')
  if (iName < 0) throw new Error('The CSV has no "Name" column. Is it a ManaBox collection export?')
  const owned = new Map<string, number>()
  let skippedLists = 0
  for (const r of rows) {
    if (!includeLists && iType >= 0 && normName(r[iType] ?? '') === 'list') { skippedLists++; continue }
    const name = r[iName]?.trim()
    if (!name) continue
    const qty = iQty >= 0 ? Number(r[iQty]) || 0 : 1
    const keys = new Set([normName(name), frontFace(name)])
    for (const k of keys) owned.set(k, (owned.get(k) ?? 0) + qty)
  }
  return { owned, rows: rows.length, skippedLists }
}

export const ownedCount = (c: Collection, name: string) =>
  c.owned.get(normName(name)) ?? c.owned.get(frontFace(name)) ?? 0

const CARD_LINE = /^(\s*)(\d+)(x?\s+.+?)(\s+\*(?:have|ordered|need))?\s*$/i
const DECK_LINE = /^(\d+)x?\s+(.+?)(?:\s+\(([a-z0-9]+)\)\s+(\S+))?(?:\s+\*(have|ordered|need))?\s*$/i

export interface MarkResult {
  text: string
  marked: string[]
}

/** Adds *have to every line in a deck file whose card is in the collection.
 *  Only ever adds marks: cards already marked *have stay that way. */
export function markOwned(deckText: string, collection: Collection): MarkResult {
  const marked: string[] = []
  const fm = deckText.match(/^---\s*\n[\s\S]*?\n---\s*\n?/)
  const head = fm ? fm[0] : ''
  const lines = deckText.slice(head.length).split('\n').map(raw => {
    const m = raw.trim().match(DECK_LINE)
    if (!m || m[5]?.toLowerCase() === 'have') return raw
    if (ownedCount(collection, m[2]) < Number(m[1])) return raw
    const c = raw.match(CARD_LINE)
    if (!c) return raw
    marked.push(m[2])
    return `${c[1]}${c[2]}${c[3]} *have`
  })
  return { text: head + lines.join('\n'), marked }
}
