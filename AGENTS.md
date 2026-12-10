# Working on this repo

Deck Archive is a static site. **All data lives in `decks/*.txt`**, one file per deck. There is no database or API to update: to change a deck, edit its file and commit. Pushing to `main` tests, builds and deploys the site.

## Deck file format

```text
---
name: Thranduil, the Elvenking        # display name (required)
tagline: One sentence about the deck  # optional
order: 1                              # optional, sorts the home page
---

## Commander
1 Thranduil, the Elvenking (hob) 167 *have

## Ramp
1 Sol Ring (trc) 499
1 Arcane Signet (trc) 485 *ordered
8 Forest
```

- A line is `<qty> <exact card name> [(<set code>) <collector number>] [*have|*ordered]`.
- `## Heading` lines are the deck's sections. Use the player's own section names. A section named `Commander` holds the commander(s).
- No status mark means the card is still needed. `*ordered` means bought but not arrived. `*have` means it's in the collection.
- Use exact English card names as Scryfall spells them, including `//` for split and double-faced cards (`Fire // Ice`).
- The file name (without `.txt`) is the deck's URL id, so use lowercase kebab-case (`the-walls.txt`) and don't rename files without reason.

## Common requests

| Request | What to do |
| --- | --- |
| "Mark Sol Ring as collected in Phenax" | In `decks/phenax.txt`, add `*have` to the Sol Ring line (replace `*ordered` if present). |
| "I ordered these cards: …" | Add `*ordered` to each line that has no mark. |
| "Add this deck" plus a pasted list | Create `decks/<commander-kebab>.txt` with front matter. Keep a Moxfield or Archidekt export's `(SET) 123` printings. If the list has no sections, group cards into sensible ones (Commander, Ramp, Card draw, Interaction, Lands …). |
| "Swap X for Y" | Replace the line in the same section. Keep the deck at its size (100 for Commander). |
| "Here's my ManaBox collection CSV" | Save it in `manabox/` (git-ignored, never commit it) and run `npm run manabox -- collection manabox/<file>.csv`. Report what was marked and any cards shared between decks. |
| "Add this ManaBox deck" plus a file or pasted list | Save it in `manabox/` and run `npm run manabox -- import manabox/<file>.txt` (add `--commander "Name"` if it has no Commander section, `--tagline "…"` if given). Then rename the `## Deck` section into sensible ones if asked. |
| "Give me X for ManaBox" | `npm run manabox -- export <deck-id>` prints it. The deck page's Copy → For ManaBox does the same. |
| "What do I still need for X?" | Lines without `*have`. The deck page's Copy → Shopping list does the same. |

After editing, run `npm test`. It checks that every line in every deck parses. Commit with a short message such as `Phenax: mark Sol Ring as collected`.

## Code map

- `src/parse.ts` is the deck parser. It's pure and covered by `tests/parse.test.ts`.
- `src/scryfall.ts` fetches card data in batches of 75 from `api.scryfall.com/cards/collection` and caches it in localStorage for three days.
- `src/manabox.ts` converts decks to and from ManaBox's text format (MTG Arena style: `Commander` / `Deck` headings, `1 Name (SET) 123`) and reads its collection CSV (`Name`, `Quantity`, `Binder Type` columns). `scripts/manabox.ts` is the CLI. Imports are local-only on purpose: the site must not get an import UI.
- `src/main.ts` has the hash router and the home, deck, viewer and about views, plus an unlinked `#/banner` page used for the social preview image.
- `src/style.css` holds all styling. Motion respects `prefers-reduced-motion`.
- `site.config.json` sets the title, intro and currencies.
- `.github/workflows/deploy.yml` tests, builds and deploys to GitHub Pages. `screenshots.yml` then opens the live site in Playwright, fails if anything is broken, and refreshes `docs/screenshots/`.

There are no runtime dependencies, so don't add a UI framework.
