<div align="center">

# ✦ Deck Archive

**A showcase for Magic: The Gathering Commander decks.**
Decks are plain text files. Card art, rules text, prices and analytics load live from Scryfall.

[**See my decks →**](https://bjarkeef.github.io/mtg-decks/) &nbsp;·&nbsp; [**Make your own in 2 minutes**](#make-your-own)

![Deck Archive home page](docs/screenshots/home.png)

[![Deploy](https://github.com/bjarkeef/mtg-decks/actions/workflows/deploy.yml/badge.svg)](https://github.com/bjarkeef/mtg-decks/actions/workflows/deploy.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Zero dependencies](https://img.shields.io/badge/runtime_dependencies-0-3fb27f)

</div>

## Why

Most deck trackers either lock your lists inside someone else's site or store every card image themselves and hit a storage ceiling. Deck Archive does neither. **A deck is a small text file in your own repo**, and every image, price and line of rules text is fetched live from the [Scryfall API](https://scryfall.com/docs/api). There's no backend, no database and no account. Your 50th deck costs the same as your 3rd.

## Make your own

1. Click **Use this template** (or fork) to copy the repo to your account.
2. Delete my decks in [`decks/`](decks) and add yours (format below). A Moxfield or Archidekt export pastes straight in.
3. In your repo, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
4. Optionally, change the title and currencies in [`site.config.json`](site.config.json).
5. After the first deploy, upload `docs/social-preview.png` under **Settings → General → Social preview** for a nice link preview.

Every push rebuilds the site at `https://<your-username>.github.io/<repo-name>/`.

## Features

- **Deck gallery** with the commander's art, colour identity, value and collection progress for every deck
- **Deck pages** themed in the commander's colours, with an animated hero, mana curve, type breakdown and colour pie
- **Collection totals** on the home page: total value, cards owned and what's left to buy
- **Holographic card tiles** that tilt and catch the light under your cursor
- **Card viewer** with full rules text, printing, prices, double-faced card flipping and keyboard navigation (← →)
- **Group and filter** by your own deck sections, card type or mana value, with full-text search across rules text
- **Collection mode** that greys out what you still need, plus a one-click shopping list
- **Prices in EUR, USD or DKK.** Cardmarket and TCGplayer prices via Scryfall, with currencies set in `site.config.json`
- **ManaBox sync.** Copy any deck into the [ManaBox](https://manabox.app) app, import ManaBox decks as files, and mark everything in your ManaBox collection as collected
- **Edit in one click.** Each deck page links straight to its file in GitHub's editor
- **AI-ready.** [`AGENTS.md`](AGENTS.md) teaches coding assistants the deck format, so "mark X as collected" just works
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

## Deck format

Each `.txt` file in [`decks/`](decks) is one deck. Add, edit or delete files and push, and the site rebuilds itself in about a minute.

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

Lists exported from Moxfield or Archidekt in the `1 Card Name (SET) 123` format paste straight in. To mark a card as collected, add `*have` to its line.

## Updating your decks

Pick whichever is easiest:

- **Paste a list.** Export from Moxfield or Archidekt, paste it into a new file in `decks/`, and commit.
- **Click Edit deck.** Every deck page has a button that opens its file in GitHub's editor. Add `*have` to a line and commit.
- **Ask your AI assistant.** The repo includes an [`AGENTS.md`](AGENTS.md) that teaches coding assistants (Claude, Copilot, Cursor and others) the deck format. Then you can just say:

  > *"Mark Sol Ring and Rhystic Study as collected in my Phenax deck."*
  > *"Here's my new Moxfield export, add it as a deck."*
  > *"I just ordered everything I'm missing for Thranduil."*
  > *"Here's my ManaBox collection CSV, mark everything I own."*

  It edits the right lines, runs the tests and commits. The site updates itself a minute later.

## ManaBox

[ManaBox](https://manabox.app) is a popular app for scanning and tracking your cards. It has no public API, but it imports and exports plain files, so the two stay in sync without an account or a server.

| Direction | How |
| --- | --- |
| **Deck → ManaBox** | On any deck page, choose **Copy → For ManaBox**, then import it in ManaBox as text. The list uses the MTG Arena format with your printings, commander first. |
| **ManaBox deck → site** | Export the deck from ManaBox as text, then run `npm run manabox -- import deck.txt`. It writes `decks/<commander>.txt`. |
| **ManaBox collection → site** | Export your collection from ManaBox as CSV, then run `npm run manabox -- collection collection.csv`. Every deck card you own gets `*have`. |

The imports run locally rather than on the site, so only you can change your decks. Put your exports in a `manabox/` folder in the repo: it's git-ignored, so your collection stays private.

```bash
npm run manabox -- collection manabox/collection.csv --dry-run   # preview, writes nothing
npm run manabox -- collection manabox/collection.csv             # mark owned cards *have
pbpaste | npm run manabox -- import - --tagline "Walls that mill"  # import from the clipboard
npm run manabox -- import manabox/deck.txt --commander "Phenax, God of Deception" --id phenax-v2
npm run manabox -- export phenax                                 # print a deck for ManaBox
```

- **Collection sync only adds marks.** A card is marked when you own at least as many copies as the line needs, in any printing. Cards in ManaBox wishlists (list binders) don't count, unless you pass `--include-lists`. It also lists cards used in more decks than you have copies of.
- **Deck import** keeps the `(SET) 123` printings, drops foil markers, and leaves out the sideboard and maybeboard. If the list has no Commander section, pass `--commander "Name"`. It won't overwrite an existing deck unless you pass `--force`.
- Or hand the file to your AI assistant: *"Here's my ManaBox collection export, mark what I own."*

## Configuration

[`site.config.json`](site.config.json):

| Key | Default | |
| --- | --- | --- |
| `title` | `Deck Archive` | Site name in the header and home page |
| `eyebrow` | `Commander collection` | Small line above the title |
| `intro` | `Pick a deck to explore it.` | Text under the title |
| `currencies` | `["EUR", "USD"]` | Currencies the price toggle cycles through, first is the default. Any of `EUR`, `USD`, `DKK` |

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

There's no backend and no database. GitHub Actions tests, builds and deploys the site to GitHub Pages. A second workflow then opens the live site in a real browser, fails if decks, images or prices are broken, and refreshes the screenshots in this README and the repo's [social preview image](docs/social-preview.png).

## Running locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # parser and ManaBox tests, and checks every deck in decks/
npm run build    # type-check and build to dist/
```

```
decks/            your decks, one .txt per deck
site.config.json  title, intro and currencies
src/parse.ts      deck file parser (pure, unit tested)
src/scryfall.ts   batched Scryfall client with a localStorage cache
src/manabox.ts    ManaBox import and export (pure, unit tested)
scripts/manabox.ts  the npm run manabox command
src/main.ts       router and views
src/style.css     all styling and animation
AGENTS.md         deck format and common edits, for AI assistants
```

## Tech

[TypeScript](https://www.typescriptlang.org/) and [Vite](https://vite.dev/), with no UI framework and no runtime dependencies. Hand-written CSS covers the 3D tilt, holo sheen, staggered reveals and view transitions. Card data comes from the [Scryfall API](https://scryfall.com/docs/api). It's hosted on GitHub Pages.

## Credits

Card images, data and prices are provided by [Scryfall](https://scryfall.com). Deck Archive is unofficial Fan Content permitted under the [Wizards of the Coast Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). It is not approved or endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.

The code is released under the [MIT License](LICENSE).
