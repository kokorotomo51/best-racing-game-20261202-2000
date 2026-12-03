// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between menu, countdown,
// race, paused and finished.
//
// ?seed=N fixes the race. ?shot=countdown|race|drift|finish (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?selftest=1&steps=N runs a headless
// race and reports it as JSON in the page for a determinism check.
import { MAX_FRAME, STEP } from './config.js';
import { advanceGame, createGame } from './game.js';
import { createInput, endFrameInput } from './input.js';
import { paintScene } from './render.js';
import { runSelfTest, stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const selftest = params.get('selftest') === '1';
const selftestSteps = Number.parseInt(params.get('steps') ?? '3600', 10);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

if (selftest) {
  const report = runSelfTest(seed, Number.isInteger(selftestSteps) ? selftestSteps : 3600);
  const pre = document.createElement('pre');
  pre.id = 'selftest-result';
  pre.textContent = JSON.stringify(report, null, 1);
  document.body.appendChild(pre);
  console.log('SELFTEST ' + JSON.stringify(report));
  window.__shotReady = true;
} else if (shot) {
  resizeCanvas();
  stageShot(canvas, ctx, shot, seed);
  if (status) status.textContent = `Screenshot staged: ${shot}.`;
} else {
  const game = createGame(seed);
  const input = createInput(canvas);
  let last = performance.now();
  let acc = 0;
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  // Hiding the tab mid-race pauses instead of letting the field drive on
  // while nobody watches.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === 'race') game.screen = 'paused';
  });

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    acc += elapsed;
    let guard = 0;
    while (acc >= STEP && guard < 20) {
      advanceGame(game, input, STEP, false);
      acc -= STEP;
      guard++;
    }
    if (guard >= 20) acc = 0;
    resizeCanvas();
    paintScene(ctx, canvas, game);
    if (status && game.race) {
      status.textContent = `Lap ${Math.min(game.race.player.lap, 3)} of 3, position ${game.race.position} of ${game.race.cars.length}.`;
    }
    endFrameInput(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
