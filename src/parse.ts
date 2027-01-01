// Deck files live in /decks/*.txt. Every file there becomes a deck automatically.
//
// Format:
//   ---
//   name: Deck name
//   tagline: One line about the deck (optional)
//   order: 1            (optional, sorts the home page)
//   ---
//   ## Section name
//   1 Card Name (set) 123 *have
//
// "(set) 123" picks a printing and is optional. "*have" or "*ordered" marks
// ownership; cards without a mark count as still needed.

export type Status = 'have' | 'ordered' | 'need'

export interface DeckCard {
  qty: number
  name: string
  set?: string
  cn?: string
  section: string
  status: Status
}

export interface Deck {
  id: string
  name: string
  tagline: string
  order: number
  sections: string[]
  cards: DeckCard[]
  commanders: DeckCard[]
  size: number
}

const LINE = /^(\d+)x?\s+(.+?)(?:\s+\(([a-z0-9]+)\)\s+(\S+))?(?:\s+\*(have|ordered|need))?\s*$/i

export function parseDeck(id: string, text: string): Deck {
  const meta: Record<string, string> = {}
  let body = text
  const fm = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/)
  if (fm) {
    for (const l of fm[1].split('\n')) {
      const m = l.match(/^\s*([\w-]+)\s*:\s*(.*)$/)
      if (m) meta[m[1].toLowerCase()] = m[2].trim()
    }
    body = text.slice(fm[0].length)
  }
  const cards: DeckCard[] = []
  const sections: string[] = []
  let section = 'Main'
  for (const raw of body.split('\n')) {
    const l = raw.trim()
    if (!l || l.startsWith('//')) continue
    const h = l.match(/^#+\s*(.+)$/)
    if (h) { section = h[1].trim(); continue }
    const m = l.match(LINE)
    if (!m) continue
    if (!sections.includes(section)) sections.push(section)
    cards.push({
      qty: parseInt(m[1], 10),
      name: m[2].trim(),
      set: m[3]?.toLowerCase(),
      cn: m[4],
      section,
      status: (m[5]?.toLowerCase() as Status) || 'need',
    })
  }
  let commanders = cards.filter(c => /^commanders?$/i.test(c.section))
  if (!commanders.length && meta.commander) commanders = cards.filter(c => c.name === meta.commander)
  if (!commanders.length && cards.length) commanders = [cards[0]]
  return {
    id,
    name: meta.name || commanders[0]?.name || id,
    tagline: meta.tagline || '',
    order: meta.order ? Number(meta.order) : 999,
    sections,
    cards,
    commanders,
    size: cards.reduce((a, c) => a + c.qty, 0),
  }
}


// The deck as text with the commander marked, the way Arena, Moxfield and Moxgate import it.
export function playList(d: Deck): string {
  const lines = (cards: DeckCard[]) => cards.map(c => `${c.qty} ${c.name}`)
  return ['Commander', ...lines(d.commanders), '', 'Deck', ...lines(d.cards.filter(c => !d.commanders.includes(c)))].join('\n')
}

// Opens the deck in a Commander game against Moxgate's AI.
// Link format: https://www.moxgate.com/developer/challenge-link/
export function playUrl(d: Deck): string {
  return `https://www.moxgate.com/play?v=1&f=commander&go=1&src=deck-archive&dt=${encodeURIComponent(playList(d))}`
}
