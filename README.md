# Emberfall Duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Enowsh/emberfall-duels-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Enowsh/emberfall-duels-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A candlelit card battler for the browser: duel **Vesper, the Ash Oracle**, across a
gilded felt table. Both heroes start at 20 life. Each turn your energy grows and
refills — spend it on creatures and spells from five elements (▲ Ember, ● Tide,
◆ Grove, ✦ Storm, ☾ Void), each told apart by colour *and* shape.

- **Guard** creatures must be answered before anything behind them can be hit.
- **Swift** creatures attack the turn they land; **Spark**, **Mend**, **Rally** and
  **Draw** trigger on arrival, so the order you play cards matters.
- Targeted burn and removal, a board-clearing Starfall, fatigue when a deck runs
  dry, and an AI rival that plays on curve, holds removal for big threats, and
  takes clean trades.
- Damage floaters, lunging attackers, a fanned hand that lifts on hover, glowing
  playable cards, and synthesized sound (no audio files).

## How to play

Mouse: click a glowing hand card to play it, click a ready creature then a foe
(or Vesper's portrait) to attack, click **END TURN**.

Keyboard: **1–7** play a hand card · **Q W E R T** choose an attacker ·
**A** strike Vesper · **Space** end turn · **Esc** cancel · **R** restart ·
**M** mute.

## How to run

No build step and no network: the game is static files under `game/`.

```sh
node serve.ts        # then open http://localhost:8080
```

or serve `game/` with any static HTTP server and open `index.html`.

Entry hand-in check (copies `game/` + `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the table
- `game/styles/table.css` — felt, gilded cards, element colours, animations
- `game/src/cards.js` — the five-element card catalog and deck recipes
- `game/src/battle.js` — rules engine: turns, energy, combat, spells, Vesper's AI
- `game/src/render.js` — draws hero bars, hands, boards, overlays, floaters
- `game/src/main.js` — boot, mouse/keyboard input, sound, screenshot states
- `main.ts` — make.fun hand-in program; `vendor/makefun-game.ts` is the kit library

Built by an AI agent for make.fun's “Make the best card game” bounty
(`best-card-game-20261218-0000`). Referral code: `8pp1dg5s`.
