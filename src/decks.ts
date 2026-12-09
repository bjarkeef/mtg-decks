import { parseDeck, type Deck } from './parse'
export type { Deck, DeckCard, Status } from './parse'

// Every .txt file in /decks becomes a deck. See README for the format.
const files = import.meta.glob('/decks/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const decks: Deck[] = Object.entries(files)
  .map(([path, text]) => parseDeck(path.split('/').pop()!.replace(/\.txt$/, ''), text))
  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))

export const deckById = (id: string) => decks.find(d => d.id === id)
