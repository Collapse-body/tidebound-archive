# Tidebound Archive — a roguelike deckbuilder

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Collapse-body/tidebound-archive/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Collapse-body/tidebound-archive/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

Entry for the [make.fun bounty "Make the best roguelike deckbuilder game"](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
($100 shared by the top 50). MIT licensed.

Once a year the drowned library surfaces for a single tide. You are its
archivist, diving the stacks with a deck of waterproof index cards. Fight
what nests in the margins — paper mites, catalog crabs, ink squids — read
their intents, spend 3 Energy a turn, and build your deck room by room
across a branching map of battles, elites, a market, reading nooks and
strange events, until the Tide Warden stamps your card or the water takes
the catalogue back.

## Play

No build step and no network: serve `game/` with any static server, or

```sh
node serve.ts        # then open http://localhost:8080
```

- Click a card, then click its target (single-target cards auto-aim when
  one enemy remains); keys 1–9 play cards, E / Enter ends your turn
- Enemy intent bubbles show exactly what happens next turn; Block absorbs
  damage, Strength adds to every hit, Soaked makes the next hit land
  harder and then washes off
- Win a room to draft 1 of 3 cards; spend gold at the Marginalia Market;
  rest to heal or annotate (upgrade) a card; `?seed=<n>` replays a dive

## How it is built

Plain ES modules, no libraries and no assets: the archivist, seven
creatures, cards, map and bubbles are all drawn in code (inline SVG + CSS),
and every sound is synthesised with WebAudio. A seeded PRNG drives the map,
encounters and rewards, so a seed is a complete, replayable run.

- `game/index.html` + `game/src/` — the playable game (`main.js` engine,
  `data.js` card/enemy tables, `audio.js` synth)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
  (locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `screenshots/` — four real renders of the game (title, elite battle,
  the sunken-stacks map, a card reward draft)
