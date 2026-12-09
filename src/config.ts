import raw from '../site.config.json'
import type { Card } from './scryfall'

export type Currency = 'EUR' | 'USD' | 'DKK'

export const site = {
  title: raw.title || 'Deck Archive',
  eyebrow: raw.eyebrow ?? '',
  intro: raw.intro ?? '',
  currencies: (raw.currencies?.length ? raw.currencies : ['EUR', 'USD']) as Currency[],
  repo: __REPO__,
  branch: __BRANCH__,
}

// Scryfall has euro (Cardmarket) and dollar (TCGplayer) prices. Danish kroner
// are pegged to the euro, so a fixed rate is accurate to within a couple of percent.
const EUR_DKK = 7.46

export function price(c: Card | undefined, cur: Currency, foil = false): number | undefined {
  if (!c) return
  if (cur === 'USD') return foil ? undefined : c.usd
  const eur = foil ? c.eur_foil : c.eur
  return eur == null ? undefined : cur === 'DKK' ? eur * EUR_DKK : eur
}

export function money(v: number, cur: Currency) {
  if (cur === 'DKK') return `${Math.round(v).toLocaleString('da-DK')} kr`
  const sym = cur === 'USD' ? '$' : '€'
  return sym + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export const editUrl = (deckId: string) =>
  site.repo ? `https://github.com/${site.repo}/edit/${site.branch}/decks/${encodeURIComponent(deckId)}.txt` : ''
export const newDeckUrl = () =>
  site.repo ? `https://github.com/${site.repo}/new/${site.branch}/decks?filename=my-deck.txt` : ''
