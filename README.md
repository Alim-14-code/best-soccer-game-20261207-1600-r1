# Lantern League

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Alim-14-code/best-soccer-game-20261207-1600-r1/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Alim-14-code/best-soccer-game-20261207-1600-r1/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A five-a-side soccer game that runs in a desktop browser from static files, with no
network request. The Amber Foxes (orange) take on the Teal Herons (teal) under the
lanterns: a striped pitch, two goals with nets, a crowd in the stands that bounces when
a goal goes in, and a full match with a scoreboard, a clock and a final whistle.

## How to play

Open `game/index.html` from any static server (for example `node serve.ts`, then
http://localhost:8080) and play in desktop Chrome.

- **Move** — WASD or arrow keys
- **Sprint** — hold Shift (drains stamina; the gold ring around your player shows it)
- **Pass** — click anywhere to pass toward that spot, or tap Space to pass to the most
  open teammate
- **Shoot** — hold Space to charge the shot, release to fire; aim up or down with the
  mouse
- **Switch player** — Tab or Q (control passes to the teammate nearest the ball)
- **Pause** — P or Esc
- **Start / play again** — Enter, Space or click

## The match

A match lasts about two and a half minutes of real time, shown on the clock as 90
minutes. Your captain wears the gold ring; when your team wins the ball, control
passes to the player who has it. Teammates hold formation, make supporting runs and
call for the ball; opponents press the carrier, track back, and their goalkeeper
guards the line and parries hard shots. Passing, pressing, shooting and stamina all
matter: sprint everywhere and your players run out of legs.

Goals trigger a celebration banner and a crowd roar (synthesised with WebAudio —
no audio files). At full time the whistle blows three times and the panel shows the
final score with your shots, passes and tackles.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning, teams, colours
- `game/src/random.js` — seeded random (repeatable matches)
- `game/src/input.js` — keyboard and mouse
- `game/src/physics.js` — ball and player movement, bounces, goal lines
- `game/src/ai.js` — formations, pressing, support runs, keeper, carrier decisions
- `game/src/world.js` — the match: possession, goals, clock, stamina, phases
- `game/src/sound.js` — synthesised kicks, whistles and crowd noise
- `game/src/render.js` — canvas drawing: stands, pitch, players, ball, scoreboard
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|play|goal|end`)
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json`
- `screenshots/` — renders of this game in a browser (first by name is the cover)

## Build the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This entry was built for the make.fun competition
`best-soccer-game-20261207-1600`.
