[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Lhj1-552/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Lhj1-552/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberwood — Survive the Hollow Night

An original 2D canvas survival game, built for the [make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200).

You are Ash, a wanderer stranded in a pine hollow with nothing but an axe. Chop wood, gather stone, pick berries, and raise a campfire and a shelter before dark — because when night falls, the wolves come. Eat to keep your hunger up, rest by your shelter to mend, cook berry stew at the fire, and live to see three dawns.

## How to play

- **WASD / arrow keys** — move
- **Mouse** — aim the axe; **click / Space** — swing it at wolves
- **E** — gather / chop the nearest tree, rock or berry bush
- **Q** — eat a berry (or a stew, if you have one)
- **1** — build a campfire (5 wood + 3 stone): light that wolves fear
- **2** — build a shelter (8 wood + 4 stone): rest beside it at night to heal
- **3** — light a torch (2 wood): a circle of light to walk by
- **4** — cook berry stew at a campfire (3 berries): the heartiest meal
- **R** — restart · **M** — mute

Survive all 3 nights to win. If your health reaches zero — to teeth or to hunger — the hollow keeps you.

## What is in the game

- A 2600×1800 hand-drawn hollow: pines, oaks, rocks, berry bushes, a pond, flowers, drifting rain
- A full day/night cycle with dusk, stars, a moon, and a shrinking circle of firelight after dark
- Gathering that leads to crafting that answers a danger: the campfire's light holds wolves back, the shelter mends you, stew feeds you through the night
- Wolves with day wandering and night hunting, campfire fear, knockback, and howls
- Hunger that drains and starves you, health, resting, floating pickups, particles, and WebAudio sound effects (chop, pickup, craft, howl, dawn) — all synthesised, no audio files
- Deterministic: `?seed=N` fixes the hollow; `?shot=start|play|night|end&seed=1` stages a screenshot scene through the real rules

## Layout

- `game/index.html` — the page; `game/styles.css` — page styling
- `game/src/config.js` — tuning numbers and palette
- `game/src/rng.js` — seeded random generator
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/world.js` — rules and state: resources, wolves, crafting, hunger, day/night
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — canvas drawing, firelight, HUD
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot and the fixed-step game loop
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — local static server: `node serve.ts`, then open http://localhost:8080
- `screenshots/` — four real renders of the game's own code

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Everything runs offline from static files: no network request, no storage, no backend.
