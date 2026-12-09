// Card data comes live from Scryfall (https://scryfall.com/docs/api), cached in
// localStorage for a few days so repeat visits are instant and gentle on the API.
import type { DeckCard } from './decks'

export interface Face {
  name: string
  mana_cost: string
  type_line: string
  oracle_text: string
  power?: string
  toughness?: string
  loyalty?: string
  img?: string
  large?: string
  art?: string
}

export interface Card {
  name: string
  cmc: number
  type_line: string
  mana_cost: string
  color_identity: string[]
  rarity: string
  set_name: string
  set: string
  cn: string
  uri: string
  eur?: number
  eur_foil?: number
  usd?: number
  cardmarket?: string
  faces: Face[]
  flips: boolean // true when the back face has its own image (transform / modal DFC)
}

const VERSION = 'v1'
const TTL = 3 * 24 * 3600 * 1000
const mem = new Map<string, Card>()
const pending = new Map<string, Promise<Card | null>>()

export const keyOf = (c: Pick<DeckCard, 'name' | 'set' | 'cn'>) =>
  c.set && c.cn ? `${c.set}/${c.cn}`.toLowerCase() : `n:${c.name.toLowerCase()}`

function readCache(k: string): Card | undefined {
  if (mem.has(k)) return mem.get(k)
  try {
    const raw = localStorage.getItem(`sf:${VERSION}:${k}`)
    if (!raw) return
    const { t, c } = JSON.parse(raw)
    if (Date.now() - t > TTL) return
    mem.set(k, c)
    return c
  } catch { return }
}

function writeCache(k: string, c: Card) {
  mem.set(k, c)
  try { localStorage.setItem(`sf:${VERSION}:${k}`, JSON.stringify({ t: Date.now(), c })) }
  catch { /* storage full: memory cache still works */ }
}

const num = (s: unknown) => (typeof s === 'string' && s ? Number(s) : undefined)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function slim(r: any): Card {
  const faces: Face[] = (r.card_faces?.length ? r.card_faces : [r]).map((f: any) => {
    const iu = f.image_uris || r.image_uris || {}
    return {
      name: f.name, mana_cost: f.mana_cost || '', type_line: f.type_line || '', oracle_text: f.oracle_text || '',
      power: f.power, toughness: f.toughness, loyalty: f.loyalty,
      img: iu.normal, large: iu.large || iu.normal, art: iu.art_crop,
    }
  })
  return {
    name: r.name, cmc: r.cmc ?? 0, type_line: r.type_line || '', mana_cost: r.mana_cost ?? faces[0].mana_cost,
    color_identity: r.color_identity || [], rarity: r.rarity, set_name: r.set_name, set: r.set, cn: r.collector_number,
    uri: r.scryfall_uri, eur: num(r.prices?.eur), eur_foil: num(r.prices?.eur_foil), usd: num(r.prices?.usd),
    cardmarket: r.purchase_uris?.cardmarket,
    faces, flips: !!r.card_faces?.[1]?.image_uris,
  }
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let queue: Promise<unknown> = Promise.resolve()

async function postCollection(identifiers: object[]) {
  // Serialize requests and keep well under Scryfall's 10 req/s guideline.
  const run = queue.then(async () => {
    const res = await fetch('https://api.scryfall.com/cards/collection', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifiers }),
    })
    await sleep(120)
    if (!res.ok) throw new Error(`Scryfall ${res.status}`)
    return res.json()
  })
  queue = run.catch(() => {})
  return run
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

async function fetchBatch(items: DeckCard[]) {
  const ids = items.map(c => (c.set && c.cn ? { set: c.set, collector_number: c.cn } : { name: c.name }))
  const json = await postCollection(ids)
  const found: any[] = json.data || []
  const retry: DeckCard[] = []
  for (const c of items) {
    const hit = found.find(r => c.set && c.cn
      ? r.set === c.set && r.collector_number === c.cn
      : norm(r.name) === norm(c.name) || norm(r.name.split(' // ')[0]) === norm(c.name.split(' // ')[0]))
    if (hit) writeCache(keyOf(c), slim(hit))
    else if (c.set) retry.push({ ...c, set: undefined, cn: undefined })
  }
  // Printing not found? Fall back to the default printing by name.
  if (retry.length) {
    const j2 = await postCollection(retry.map(c => ({ name: c.name })))
    for (const c of retry) {
      const hit = (j2.data || []).find((r: any) => norm(r.name.split(' // ')[0]) === norm(c.name.split(' // ')[0]))
      if (hit) {
        const orig = items.find(i => i.name === c.name)!
        writeCache(keyOf(orig), slim(hit))
      }
    }
  }
}

/** Load many cards; calls onProgress as batches land. Resolves when all are done. */
export async function loadCards(cards: DeckCard[], onProgress?: () => void) {
  const missing: DeckCard[] = []
  const seen = new Set<string>()
  for (const c of cards) {
    const k = keyOf(c)
    if (seen.has(k) || readCache(k)) continue
    seen.add(k)
    missing.push(c)
  }
  for (let i = 0; i < missing.length; i += 75) {
    const batch = missing.slice(i, i + 75)
    const p = fetchBatch(batch).catch(e => console.warn(e))
    batch.forEach(c => pending.set(keyOf(c), p.then(() => readCache(keyOf(c)) ?? null)))
    await p
    onProgress?.()
  }
}

export const getCard = (c: Pick<DeckCard, 'name' | 'set' | 'cn'>) => readCache(keyOf(c))

/** Mana cost / oracle text with Scryfall's symbol SVGs. */
export function symbols(text: string, cls = 'ms') {
  return text.replace(/\{([^}]+)\}/g, (_, s: string) => {
    const file = s.replace(/\//g, '').toUpperCase()
    return `<img class="${cls}" src="https://svgs.scryfall.io/card-symbols/${encodeURIComponent(file)}.svg" alt="{${s}}" loading="lazy">`
  })
}
