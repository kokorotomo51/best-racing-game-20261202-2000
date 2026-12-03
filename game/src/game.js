// The race itself: the menu, the countdown start, the laps, the standings
// and the finish. One fixed-step advance per call, so the loop, the
// screenshots and the smoke test all drive the same code.
import {
  CAMERA_ZOOM_MAX, CAMERA_ZOOM_MIN, COUNTDOWN_SECONDS, FINISH_HOLD_SECONDS,
  GRID_LATERAL, RACER_COUNT, START_SPACING, TOTAL_LAPS,
} from './config.js';
import { createAudio, ensureAudio, playCountdown, playFanfare, setMuted, updateEngineSound } from './audio.js';
import { createDriver, driveAI } from './opponents.js';
import { createParticles, laySkid, puffDust, puffSmoke, puffSparks, updateParticles } from './particles.js';
import { createCarState, resetCarToTrack, stepCar } from './physics.js';
import { buildTrack } from './track.js';
import { AI_PAINTS, CARS, TRACKS } from './tracks.js';
import { createRandom } from './random.js';
import { clickedIn, keyPressed, readDriveInput } from './input.js';

/** A fresh game at the menu, no race running yet. */
export function createGame(seed) {
  return {
    seed,
    screen: 'menu',
    selectedTrack: 0,
    selectedCar: 0,
    tracks: TRACKS,
    cars: CARS,
    track: null,
    race: null,
    audio: createAudio(),
    menuTrackRects: [],
    menuCarRects: [],
    menuStartRect: null,
    resultsAgainRect: null,
    resultsSetupRect: null,
    finishHold: 0,
  };
}

/** Line the field up on the grid: player at the back, AI ahead of them. */
export function startRace(game, trackIndex, carIndex, seed) {
  const def = TRACKS[trackIndex];
  const track = buildTrack(def, seed);
  const random = createRandom(seed ^ 0x9a17);
  const spec = CARS[carIndex];
  const cars = [];
  // Grid order: AI cars ahead, the player last, so the race starts as a chase.
  const grid = [];
  for (let i = RACER_COUNT - 1; i >= 1; i--) grid.push({ ai: true, slot: i });
  grid.push({ ai: false, slot: 0 });
  grid.forEach((entry, order) => {
    const back = 30 + order * START_SPACING;
    const sampleIndex = Math.round((track.count - back / (track.length / track.count)) % track.count);
    const s = track.samples[sampleIndex];
    const side = order % 2 === 0 ? 1 : -1;
    const x = s.x + -s.ty * side * GRID_LATERAL;
    const y = s.y + s.tx * side * GRID_LATERAL;
    const heading = Math.atan2(s.ty, s.tx);
    // The AI field shares one balanced spec and differs only in silhouette
    // and paint, so the field stays close and the player's car choice is
    // what makes the difference.
    const bodySrc = CARS[Math.floor(random() * CARS.length)];
    const carSpec = entry.ai
      ? { ...CARS[0], body: bodySrc.body, width: bodySrc.width, length: bodySrc.length }
      : spec;
    const paint = entry.ai
      ? AI_PAINTS[Math.floor(random() * AI_PAINTS.length)]
      : { color: spec.color, accent: spec.accent };
    const car = createCarState(carSpec, paint, x, y, heading);
    car.sample = sampleIndex;
    car.unwrapped = -back;
    car.lapStart = 0;
    car.driver = createDriver(random, order);
    car.isPlayer = !entry.ai;
    car.name = entry.ai ? `Rival ${order}` : spec.name;
    cars.push(car);
  });
  const player = cars.find((c) => c.isPlayer);
  game.track = track;
  game.playerCarName = spec.name;
  game.race = {
    cars,
    player,
    particles: createParticles(),
    random: createRandom((seed ^ 0x31a7) >>> 0),
    time: 0,
    countdown: COUNTDOWN_SECONDS,
    countdownShown: 4,
    position: RACER_COUNT,
    standings: [],
    zoom: CAMERA_ZOOM_MAX,
    finished: false,
  };
  game.screen = 'countdown';
  game.finishHold = 0;
}

/** Standings by finish time, then by distance covered. */
export function computeStandings(race) {
  const done = race.cars.filter((c) => c.finished);
  const running = race.cars.filter((c) => !c.finished);
  done.sort((a, b) => a.finishTime - b.finishTime);
  running.sort((a, b) => progressOf(b) - progressOf(a));
  return [...done, ...running].map((car) => ({
    car,
    name: car.name,
    timeText: car.finished ? formatRaceTime(car.finishTime) : `Lap ${Math.min(car.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`,
  }));
}

function progressOf(car) {
  return (car.lap - 1) * 1e7 + car.unwrapped;
}

function formatRaceTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

/**
 * Advance the game one fixed step. `input` carries the keyboard and mouse;
 * `autopilot` hands the player's car to the AI, which is how screenshots and
 * the smoke test stage a race with no hands on the keys.
 */
export function advanceGame(game, input, dt, autopilot = false) {
  const race = game.race;
  if (game.screen === 'menu') {
    updateMenu(game, input);
    return;
  }
  if (game.screen === 'paused') {
    if (keyPressed(input, 'KeyP') || keyPressed(input, 'Escape')) game.screen = 'race';
    return;
  }
  if (game.screen === 'finished') {
    game.finishHold += dt;
    if (keyPressed(input, 'Enter') || (game.resultsAgainRect && clickedIn(input, ...game.resultsAgainRect))) {
      startRace(game, game.selectedTrack, game.selectedCar, game.seed);
    } else if (game.resultsSetupRect && clickedIn(input, ...game.resultsSetupRect)) {
      game.screen = 'menu';
      game.race = null;
      game.track = null;
    }
    return;
  }
  if (game.screen === 'countdown') {
    race.countdown -= dt;
    const shown = Math.max(0, Math.ceil(race.countdown));
    if (shown < race.countdownShown && shown > 0) {
      race.countdownShown = shown;
      playCountdown(game.audio, shown);
    }
    if (race.countdown <= 0.2 && race.countdownShown > 0) {
      race.countdownShown = 0;
      playCountdown(game.audio, 0);
    }
    if (race.countdown <= 0) {
      game.screen = 'race';
      race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
    }
    return;
  }

  // Racing.
  race.time += dt;
  if (keyPressed(input, 'KeyP') || keyPressed(input, 'Escape')) {
    game.screen = 'paused';
    return;
  }
  if (keyPressed(input, 'KeyM')) setMuted(game.audio, !game.audio.muted);
  if (keyPressed(input, 'KeyR')) resetCarToTrack(race.player, game.track);

  const drive = autopilot
    ? driveAI(race.player, race.player.driver, game.track, race.time, race.player.unwrapped)
    : readDriveInput(input);
  const prev = new Map();
  for (const car of race.cars) {
    prev.set(car, { x: car.x, y: car.y });
    const carInput = car.isPlayer
      ? drive
      : driveAI(car, car.driver, game.track, race.time, race.player.unwrapped);
    const events = stepCar(car, carInput, dt, game.track, race.time);
    if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
    }
    // Particles from how the car moved this step, on the race's own seed.
    const from = prev.get(car);
    if (car.drifting) {
      puffSmoke(race.particles, car.x, car.y, -car.vx * 0.2, -car.vy * 0.2, race.random);
      laySkid(race.particles, from.x, from.y, car.x, car.y);
    }
    if (car.offTrack && Math.hypot(car.vx, car.vy) > 120) {
      puffDust(race.particles, car.x, car.y, 0, 0, race.random);
    }
    if (events.scrape) {
      const s = game.track.samples[car.sample];
      puffSparks(race.particles, car.x, car.y, (car.x - s.x) / Math.max(car.dist, 1), (car.y - s.y) / Math.max(car.dist, 1), race.random);
    }
  }
  updateParticles(race.particles, dt);
  race.standings = computeStandings(race);
  race.position = race.standings.findIndex((e) => e.car === race.player) + 1;
  const speedNorm = Math.min(Math.hypot(race.player.vx, race.player.vy) / race.player.spec.topSpeed, 1);
  race.zoom = CAMERA_ZOOM_MAX - (CAMERA_ZOOM_MAX - CAMERA_ZOOM_MIN) * speedNorm;
  updateEngineSound(game.audio, speedNorm, race.player.drifting);

  if (race.player.finished && !race.finished) {
    race.finished = true;
    game.finishHold = 0;
    playFanfare(game.audio);
  }
  if (race.finished) {
    game.finishHold += dt;
    if (game.finishHold > FINISH_HOLD_SECONDS) game.screen = 'finished';
  }
}

function updateMenu(game, input) {
  if (keyPressed(input, 'ArrowUp')) game.selectedTrack = (game.selectedTrack + TRACKS.length - 1) % TRACKS.length;
  if (keyPressed(input, 'ArrowDown')) game.selectedTrack = (game.selectedTrack + 1) % TRACKS.length;
  if (keyPressed(input, 'ArrowLeft')) game.selectedCar = (game.selectedCar + CARS.length - 1) % CARS.length;
  if (keyPressed(input, 'ArrowRight')) game.selectedCar = (game.selectedCar + 1) % CARS.length;
  game.menuTrackRects.forEach((rect, i) => {
    if (clickedIn(input, ...rect)) game.selectedTrack = i;
  });
  game.menuCarRects.forEach((rect, i) => {
    if (clickedIn(input, ...rect)) game.selectedCar = i;
  });
  if (keyPressed(input, 'Enter') || (game.menuStartRect && clickedIn(input, ...game.menuStartRect))) {
    ensureAudio(game.audio);
    startRace(game, game.selectedTrack, game.selectedCar, game.seed);
  }
}
