# Ember Ledger


[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Arkanjak/ember-ledger-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Arkanjak/ember-ledger-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
A roguelike deckbuilder about keeping a lighthouse lit over an ash sea.

You are the Keeper of a floating lighthouse. Climb **9 floors** of haunted
rooms along a branching map — battles, elites, rests, shops, strange events
and treasure — drafting cards into your ledger-deck as you go. On floor 9,
**Vesper, the Drowned Keeper**, waits at the crown. Beat Vesper and the light
holds; fall to 0 HP and the run ends.

## How to play

- **Energy ⚡** refills to 3 each turn. Cards cost the number in their corner
  orb. Click a card to play it; targeted cards then ask you to click a
  glowing enemy. Keys **1–5** select cards, **E** ends the turn, **D** shows
  your deck, **M** shows the map, **Esc** cancels.
- The badge above each enemy is its **intent** — its next move:
  ⚔ attack (plan your Block!), 🛡 defend, ⬆ buff, ⬇ hex, ✦ charging a huge
  hit. Intents cycle through each enemy's pattern every turn.
- **Block 🛡** absorbs damage and resets at the start of your turn.
  🔥 Burn and ☠️ Poison tick every enemy turn. 💔 Vulnerable means +50%
  damage taken; 🪶 Weak means −25% damage dealt. Powers (Strength,
  Dexterity, Regen…) last the whole combat.
- Your **hand** is 5 cards; the draw pile reshuffles your discard when it
  runs out, and Exhaust cards leave the combat. Click the deck, draw or
  discard piles to inspect them.
- Win a battle to draft **1 of 3 cards** (or skip) and take the gold.
  Elites also drop a **relic** (a permanent passive). **Potions** (2 slots)
  are one-shot boosts from the top bar.
- **Rests** heal 30% or upgrade a card to its stronger `+` version.
  **Shops** sell cards, a relic, a potion, and card removal.
  **Events** offer risky choices; **treasure** rooms hold gold and a relic.
- 25 cards, 9 enemy types plus the boss, 8 relics, 4 potions. Every run is
  seeded — the seed is shown in the top bar, and `?seed=XXXX` replays a run.

## Run it locally

The game is plain static files with zero network requests — no build step,
no libraries, no external fonts or images (DOM + CSS + inline SVG + emoji,
WebAudio synth sounds).

- Open `game/index.html` directly in desktop Chrome, **or**
- serve the folder with any static server, e.g. `python3 -m http.server`
  in this directory, then open the printed address + `/game/`.

Screenshot presets render real mid-run states of the same code:
`game/index.html?shot=combat`, `?shot=map`, `?shot=reward`, `?shot=boss`.

## Layout

- `game/index.html` — page shell
- `game/style.css` — all styling (1280×800 combat layout, cards, map)
- `game/src/cards.js` — 25 card, 8 relic and 4 potion definitions
- `game/src/enemies.js` — 9 enemies + boss, intent patterns, encounters
- `game/src/map.js` — branching 9-floor run map generation
- `game/src/combat.js` — turn engine: damage, Block, statuses, intents
- `game/src/render.js` — every screen, overlays, damage floaters
- `game/src/audio.js` — WebAudio synth sound effects with mute
- `game/src/main.js` — run state, rooms, shop/rest/event/reward, input
- `main.ts` — entry point that copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json`

## License

MIT — see `LICENSE`.
