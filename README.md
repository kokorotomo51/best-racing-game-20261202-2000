[![Cinder Coast Rally](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/kokorotomo51/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/kokorotomo51/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Cinder Coast Rally

A complete, original top-down racing game that plays offline in a desktop
browser from its own static files. Six cars race three laps around one of
three coastal circuits; corners reward braking early, the field stays close
all race, and a drift button trades grip for angle through the hairpins.

[Bounty: Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000)

## Play

Open `game/index.html` in desktop Chrome (any static file server works, for
example `python3 -m http.server` inside `game/`). No network request is
made and no library is loaded: every file the game needs sits under `game/`.

- **Pick a track and a car** with the mouse, or the arrow keys, then Enter.
  - Harbor Loop: a hairpin at the east end and a long sweep home.
  - Cinder Climb: S-curves all the way up; brake early.
  - Gullwing Bend: a chicane on the back straight and fast sweepers.
  - Comet S: balanced. Bison GT: grip. Falcon R: top speed, loose corners.
- **Drive** with the arrow keys or WASD. **Space** drifts, **R** puts the car
  back on the racing line, **P** pauses, **M** mutes the procedural engine
  sound. The countdown start locks the field until GO; the finish line is the
  chequered band across the start straight, and the race ends when the
  player completes lap 3.

## How it is built

The source is split into files with one job each under `game/src/`:

- `config.js` — every tuning number: grip, drift, laps, camera.
- `track.js` — control points smoothed into a sampled racing line, with a
  target speed baked into every sample and decorations scattered clear of
  the asphalt.
- `physics.js` — the arcade car model the player and the AI share.
- `opponents.js` — AI drivers that brake for corners and keep the field
  close with a small rubber-band.
- `particles.js` — tyre smoke, dust, sparks and skid marks.
- `audio.js` — procedural WebAudio: engine tone, drift wash, beeps.
- `render.js` — the track, the three car silhouettes, the HUD and the
  menu, countdown and results screens.
- `game.js` — the race state machine: menu, countdown, race, results.
- `input.js` — keyboard and mouse state.
- `shots.js` — screenshot staging and the headless smoke test.
- `main.js` — boot and the fixed-step loop.

Races are deterministic: one seed drives the decorations, the AI quirks and
the race, the simulation steps at a fixed 1/60 s, and `?selftest=1` runs a
headless race and reports a hash of the final state. Two runs of the same
seed produce the same report byte for byte.

## Screenshots

`screenshots/` holds four real renders of the game's own code in a browser,
staged with `?shot=` and the autopilot driving: the race itself (the cover),
the countdown start, a drift through a corner, and the finish standings.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`, the kit's copy unchanged.
Outside the grader, `MAKEFUN_OUTPUT_DIR` stands in for `/output`.
