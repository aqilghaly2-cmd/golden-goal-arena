# Golden Goal Arena

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/aqilghaly2-cmd/golden-goal-arena/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/aqilghaly2-cmd/golden-goal-arena/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 7-a-side football game that plays offline in a desktop browser — built
for the [make.fun Best Soccer Game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

**Golden Arrows vs Harbour Blues, under the lights.** Pass, press, sprint and shoot
your way through a full 90-minute match (played in 3 real minutes): a striped pitch
with full markings, two netted goals, a living crowd that erupts on every goal,
confetti, a GOAL banner, and a full-time screen with the result and match stats.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server) — no build step, no network, no files outside `game/`.

| Input | Action |
|---|---|
| WASD / Arrows | Move your player (ringed, named) |
| Mouse | Aim passes and shots |
| Z or Click | Ground pass to a teammate |
| Hold X, release | Charge a shot — the higher the power, the harder and higher it flies |
| SHIFT | Sprint (drains the stamina gauge) |
| C | Shoulder press / tackle to win the ball |
| M | Mute · P pause · Enter kick off / rematch |

The nearest Arrow takes over automatically when the ball changes hands. Teammates
hold formation, make runs in behind and offer passing lanes; the Blues press, pass
and shoot, and sharpen as the clock runs. Goalkeepers hold their line and rush
close shots.

## What is in the game

- **A complete match:** kick-off countdown, 90-minute clock, goals with
  celebrations, restarts, and a full-time whistle with shots, possession and scorers.
- **Feel:** travelling ground passes, rising shots with a height axis and motion
  trail, tackles that knock the ball loose, sprinting on a stamina gauge.
- **Polish:** an animated crowd of 1,200 that bounces, waves and erupts on goals,
  confetti, a GOAL banner, ad boards, floodlight glow — and every sound
  (kick thump, whistle, crowd swell, UI clicks) synthesised live with WebAudio.
- **Original:** our own teams, players, kits, stadium and sounds — nothing copied
  from any commercial game.

## Source layout

Each file does one job, named for it:

```
game/
  index.html        the page: canvas + module entry
  src/
    main.js         boot + game loop + human input
    pitch.js        pitch markings, stadium, crowd, goals, confetti
    teams.js        squads, kits, formations
    players.js      player movement, stamina, tackling, drawing
    ball.js         ball physics, rising shots, motion trail
    controls.js     keyboard + mouse
    ai.js           team AI: formation, pressing, carrier decisions, GK
    match.js        clock, score, kick-offs, goals, restarts, stats
    hud.js          scoreboard, stamina/power meters, banners, menus
    audio.js        synthesised sound effects (WebAudio, no audio files)
    shots.js        deterministic ?shot= staging for screenshots
```

Screenshot states are staged deterministically: `?shot=play` (mid-match attack),
`?shot=goal` (celebration), `?shot=menu` (title screen), `?shot=end` (full-time).
Add `&seed=1` for the fixed crowd seed. `?autoplay=1` lets the AI run both teams.

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` via `buildDossier` from
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
