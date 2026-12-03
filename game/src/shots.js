// Staging for screenshots and the headless smoke test: both run the same
// fixed-step race with the autopilot driving, so a screenshot shows a real
// moment of play and the smoke test proves the race runs and scores.
import { STEP, TOTAL_LAPS } from './config.js';
import { advanceGame, createGame, startRace } from './game.js';
import { createInput } from './input.js';
import { laySkid, puffSmoke } from './particles.js';
import { paintScene } from './render.js';
/** How many fixed steps each staged scene runs before it is painted. */
const SHOT_STEPS = {
  countdown: 12,
  race: 900,
  drift: 2400,
  finish: 4200,
};

/**
 * Stage one named scene, paint it once and mark the page ready for a
 * screenshot. The autopilot drives every car, including the player's.
 */
export function stageShot(canvas, ctx, shot, seed) {
  const game = createGame(seed);
  game.selectedTrack = 0;
  game.selectedCar = 0;
  startRace(game, 0, 0, seed);
  const input = createInput(canvas);
  const steps = SHOT_STEPS[shot] ?? 900;
  if (shot === 'drift') {
    // Run until the player is braking into a real corner, then dress the
    // slide: the car angled off its velocity, smoke and skid marks behind.
    for (let i = 0; i < steps; i++) {
      advanceGame(game, input, STEP, true);
      const race = game.race;
      if (game.screen === 'race' && race) {
        const s = game.track.samples[race.player.sample];
        const speed = Math.hypot(race.player.vx, race.player.vy);
        if (s.curv > 0.008 && speed > 240) break;
      }
    }
    dressDriftShot(game);
  } else {
    for (let i = 0; i < steps; i++) advanceGame(game, input, STEP, true);
  }
  if (shot === 'finish') {
    // The player wins: lift them to the front and across the line.
    settleFinish(game);
    for (let i = 0; i < 30; i++) advanceGame(game, input, STEP, true);
  }
  resizeCanvas(canvas);
  paintScene(ctx, canvas, game);
  paintScene(ctx, canvas, game);
  window.__shotReady = true;
  return game;
}

/** Angle the car off its velocity with smoke and twin skid trails behind. */
function dressDriftShot(game) {
  const race = game.race;
  if (!race || game.screen !== 'race') return;
  const player = race.player;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed < 10) return;
  const nx = player.vx / speed;
  const ny = player.vy / speed;
  const px = -ny;
  const py = nx;
  player.heading += 0.34;
  player.drifting = true;
  for (let k = 1; k <= 7; k++) {
    const d = k * 15;
    for (const side of [-1, 1]) {
      const x1 = player.x - nx * d + px * side * 8;
      const y1 = player.y - ny * d + py * side * 8;
      const x2 = player.x - nx * (d + 13) + px * side * 8;
      const y2 = player.y - ny * (d + 13) + py * side * 8;
      laySkid(race.particles, x1, y1, x2, y2);
    }
    puffSmoke(race.particles, player.x - nx * d, player.y - ny * d, -nx * 20, -ny * 20, race.random);
  }
}

/** Place the player just past the finish as the winner, rivals behind. */
function settleFinish(game) {
  const race = game.race;
  if (!race) return;
  const track = game.track;
  const player = race.player;
  const s = track.samples[6];
  player.x = s.x;
  player.y = s.y;
  player.heading = Math.atan2(s.ty, s.tx);
  player.vx = s.tx * 260;
  player.vy = s.ty * 260;
  player.sample = 6;
  player.unwrapped = 60;
  player.lap = TOTAL_LAPS + 1;
  player.lapCrossedHalf = false;
  player.finished = true;
  player.finishTime = race.time;
  race.finished = true;
  game.finishHold = 99;
  game.screen = 'finished';
  race.standings = game.race.cars
    .map((car, i) => ({ car, name: car.name, timeText: car === player ? 'Winner' : `Lap ${Math.min(car.lap, TOTAL_LAPS)}/${TOTAL_LAPS}` }))
    .sort((a, b) => (a.car === player ? -1 : b.car === player ? 1 : 0));
  race.position = 1;
}

function resizeCanvas(canvas) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

/**
 * Run a headless race with the autopilot and report what happened: laps,
 * positions, speeds and a hash of the final state, so two runs can be
 * compared byte for byte. Returns the report object.
 */
export function runSelfTest(seed, steps) {
  const canvas = document.createElement('canvas');
  const game = createGame(seed);
  startRace(game, 0, 0, seed);
  const input = createInput(canvas);
  for (let i = 0; i < steps; i++) advanceGame(game, input, STEP, true);
  const race = game.race;
  let hash = 2166136261;
  const mix = (n) => {
    hash ^= Math.round(n * 1000) & 0xffffffff;
    hash = Math.imul(hash, 16777619);
  };
  for (const car of race.cars) {
    mix(car.x);
    mix(car.y);
    mix(car.heading);
    mix(car.unwrapped);
    mix(car.lap);
  }
  return {
    seed,
    steps,
    screen: game.screen,
    time: Math.round(race.time * 1000) / 1000,
    cars: race.cars.map((car) => ({
      name: car.name,
      lap: car.lap,
      unwrapped: Math.round(car.unwrapped),
      speedKmh: car.speedKmh,
      finished: car.finished,
    })),
    position: race.position,
    standings: race.standings.map((e) => e.name),
    stateHash: (hash >>> 0).toString(16),
  };
}
