# Golden Goal Arena

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/aqilghaly2-cmd/golden-goal-arena/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/aqilghaly2-cmd/golden-goal-arena/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 7-a-side football game in real 3D that plays offline in a desktop
browser — built for the [make.fun Best Soccer Game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

**Golden Goal Arena 3D — PES-style presentation, PS1 soul.** Pick your club from
ten of the most famous teams in world football — Real Madrid, FC Barcelona,
Manchester United, Liverpool, Manchester City, Bayern Munich, Paris
Saint-Germain, Juventus, Chelsea and AC Milan, each in its iconic kit — and play
a low-poly 3D match under a broadcast side camera, a TV scorebug and live English
commentary. Gradient-shaded striped pitch with full markings, netted goals, a
textured ball that rolls and spins, articulated 3D footballers, and tiered
stands filled with hundreds of individual little supporters who bounce, wave
and erupt on every goal — with a living synthesized crowd roar to match.
Under the retro look sits a full match engine: fouls with yellow and red cards,
offsides flagged by the linesman, throw-ins, corners, goal kicks, substitutions
from the bench — and a full-time screen with the result and match stats.
The pitch is realistic turf with subtle mowing bands and wear patches, the
ball is a real football's size against the players, and LED-style sponsor
boards with fictional brands ring the ground, cycling mid-match.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server) — no build step, no network, no files outside `game/`. The only library
is three.js, vendored minified in `game/vendor/`; every texture is generated in
code at runtime.

| Input | Action |
|---|---|
| WASD / Arrow keys | Move your player (ringed) |
| J | Ground pass |
| K | Through pass |
| Hold L, release | Charge a shot — the longer the hold, the harder it flies |
| I | Tackle (mind the referee — mistimed tackles draw cards) |
| SHIFT | Sprint (drains the stamina gauge) |
| Q | Switch your active player |
| B | Substitution menu — swap a starter for a bench player (max 3) |

## What is in the game

- **A complete match:** kick-off, two halves on a match clock, half-time and
  full-time screens, and a stats table (shots, possession, corners, offsides,
  fouls, cards, substitutions).
- **A living rulebook:** fouls roll severity-based yellow/red cards; a second
  yellow means red, the player walks to the tunnel and his team plays a man
  down. Offsides are checked and flagged, and balls out of play restart as
  throw-ins, corners or goal kicks.
- **A bench that matters:** three substitutes per side; the CPU manager freshens
  his team late in the match, and tired legs show in the sprint gauge.
- **A commentator:** a live English commentary feed narrates chances, fouls,
  cards, offsides, goals and substitutions as they happen, over a living crowd
  soundscape that murmurs, gasps, groans and roars with the match.
- **Feel:** travelling passes, charged shots, a diving keeper, tackles that
  spill the ball loose, a GOAL banner with confetti while the crowd bounces —
  and every sound (whistle, kick thump, crowd bed, goal cheer) synthesised live
  with WebAudio.
- **Original code:** the engine, models, stadium and sounds are all our own work;
  the famous clubs appear by name with their iconic kit colours and simple
  generic initial badges drawn in code — no official crests or assets.

## Source layout

Each file does one job, named for it:

```
game/
  index.html        the page: HUD, overlays (menu / subs / full-time), wiring
  vendor/
    three.min.js    three.js r128, vendored minified (not our source)
  src/
    main.js         renderer, broadcast camera, game loop
    pitch.js        striped pitch, lines, netted goals, stands, crowd, confetti
    teams.js        the ten famous clubs: kit colours, patterns, badges, select
    players.js      articulated 3D footballers, referee, flag linesman
    ball.js         pentagon-textured ball, roll / spin / gravity physics
    ai.js           formation sliding, pressing, carrier decisions
    match.js        match engine: possession, clock, halves, events, cards,
                    substitutions, stats
    events.js       offside check, out-of-bounds rulings, card decisions
    hud.js          scorebug, banners, commentary feed, subs panel, stats table
    commentary.js   randomised English commentary lines per event
    audio.js        synthesised sound effects (WebAudio, no audio files)
```

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` via `buildDossier` from
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
