# Changelog

## Unreleased

### Features
- ManaBox sync: a Copy menu on every deck page with a "For ManaBox" option (it also works on phones now), `npm run manabox -- import` to turn a ManaBox deck export into a deck file, and `npm run manabox -- collection` to mark every card in your ManaBox collection as collected

## v1.0.0 (2026-12-09)

The first release.

### Features
- Deck gallery with commander art, colour identity, value and collection progress per deck, plus collection totals
- Deck pages themed in the commander's colours: animated hero, mana curve, type breakdown and colour pie
- Card grid and list views, grouped by your own sections, card type or mana value, with full-text search
- Card viewer with rules text, printing, prices, double-faced card flipping and keyboard navigation
- Collection mode (`*have` / `*ordered`) with a one-click shopping list
- Prices in EUR, USD or DKK via Scryfall
- "Edit deck" links that open the deck file in GitHub's editor
- `AGENTS.md`, so AI assistants can update decks ("mark Sol Ring as collected")

### Under the hood
- Decks are plain text files in `decks/`. Card data comes live from the Scryfall API, batched and cached for three days
- TypeScript and Vite, with no runtime dependencies
- GitHub Actions tests, builds and deploys to GitHub Pages
- After every deploy, a live check opens the site in Chromium, fails on errors, and refreshes the README screenshots and the social preview image
