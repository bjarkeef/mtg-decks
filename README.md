<div align="center">

# ✦ Deck Archive

**A showcase for my Magic: The Gathering Commander decks.**
Live card art, rules text, prices and deck analytics, straight from Scryfall.

[**Open the live site →**](https://bjarkeef.github.io/mtg-decks/)

![Deck Archive home page](docs/screenshots/home.png)

[![Deploy](https://github.com/bjarkeef/mtg-decks/actions/workflows/deploy.yml/badge.svg)](https://github.com/bjarkeef/mtg-decks/actions/workflows/deploy.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Zero dependencies](https://img.shields.io/badge/runtime_dependencies-0-3fb27f)

</div>

## Why

My decks used to live in a tracker that stored every card image itself, so it hit a storage ceiling after a few decks. Deck Archive turns that around: **a deck is just a small text file**, and every image, price and line of rules text is fetched live from the [Scryfall API](https://scryfall.com/docs/api). Adding the 50th deck costs the same as adding the 3rd.

## Features

- **Deck gallery** with the commander's art, colour identity, value and collection progress for every deck
- **Deck pages** themed in the commander's colours, with an animated hero, mana curve, type breakdown and colour pip split
- **Holographic card tiles** that tilt and catch the light under your cursor
- **Card viewer** with full rules text, printing, prices, double-faced card flipping and keyboard navigation (← →)
- **Group and filter** by your own deck sections, card type or mana value, with full-text search across rules text
- **Collection mode** that greys out what you still need, plus a one-click shopping list
- **Prices in DKK or EUR** (Cardmarket trend prices via Scryfall)
- **Fast on repeat visits.** Card data is cached locally for three days, and requests are batched 75 cards at a time
- **Responsive and accessible**, honouring `prefers-reduced-motion`, with page transitions via the View Transitions API

<table>
  <tr>
    <td><img src="docs/screenshots/deck-hero.png" alt="Deck page hero with commander and stats"></td>
    <td><img src="docs/screenshots/card-viewer.png" alt="Card viewer dialog"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/deck-cards.png" alt="Card grid grouped by section"></td>
    <td><img src="docs/screenshots/list-view.png" alt="List view with mana costs and prices"></td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/mobile.png" alt="Mobile layout" width="300"></p>

## Adding a deck

Drop a `.txt` file in [`decks/`](decks) and push. The site rebuilds itself in about a minute.

```text
---
name: Thranduil, the Elvenking
tagline: The Woodland Realm goes wide.
order: 1
---

## Commander
1 Thranduil, the Elvenking (hob) 167 *have

## Ramp
1 Sol Ring
1 Arcane Signet (trc) 485 *ordered
8 Forest
```

| Syntax | Meaning |
| --- | --- |
| `## Heading` | Starts a section. A section called **Commander** sets the commander and the deck's colours. |
| `(set) 123` | Optional. Picks a specific printing; without it Scryfall's default art is used. |
| `*have` / `*ordered` | Optional. Tracks your collection. Unmarked cards count as still needed. |

Lists exported from Moxfield or Archidekt in the `1 Card Name (SET) 123` format paste straight in.

## How it works

```
decks/*.txt ──▶ Vite bundles them at build time (import.meta.glob)
                     │
                     ▼
          Browser parses each list ──▶ Scryfall /cards/collection (75 per request)
                     │                          │
                     ▼                          ▼
             Renders the deck  ◀──────  localStorage cache (3 days)
```

There's no backend and no database. GitHub Actions builds the site and deploys it to GitHub Pages, and a second workflow renders the screenshots in this README with Playwright whenever the app or a deck changes.

## Running locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check and build to dist/
```

## Tech

[TypeScript](https://www.typescriptlang.org/) and [Vite](https://vite.dev/), with no UI framework and no runtime dependencies. Hand-written CSS covers the 3D tilt, holo sheen, staggered reveals and view transitions. Card data comes from the [Scryfall API](https://scryfall.com/docs/api). It's hosted on GitHub Pages.

## Credits

Card images, data and prices are provided by [Scryfall](https://scryfall.com). Deck Archive is unofficial Fan Content permitted under the [Wizards of the Coast Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). It is not approved or endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

The code is released under the [MIT License](LICENSE).
