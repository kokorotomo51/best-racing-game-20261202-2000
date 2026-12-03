// The circuit as the game drives it: control points smoothed into a closed
// Catmull-Rom racing line, sampled densely, with a target speed baked into
// every sample so the AI knows where braking early pays.
import { createRandom } from './random.js';

const SAMPLES_PER_SEGMENT = 32;
const LOOK_WINDOW = 48;

/** Smooth one closed loop of control points into a sampled centerline. */
export function buildTrack(def, seed) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      const t = j / SAMPLES_PER_SEGMENT;
      const t2 = t * t;
      const t3 = t2 * t;
      samples.push({
        x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        tx: 0, ty: 0, dist: 0, curv: 0, target: 0,
      });
    }
  }
  const count = samples.length;
  let length = 0;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const s = samples[i];
    const next = samples[(i + 1) % count];
    const dx = next.x - s.x;
    const dy = next.y - s.y;
    const seg = Math.hypot(dx, dy);
    s.tx = dx / seg;
    s.ty = dy / seg;
    s.dist = length;
    length += seg;
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  }
  // Curvature from the turn of the tangent, then a target speed per sample
  // that the AI brakes toward before the corner, not inside it.
  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    const turn = Math.atan2(
      prev.tx * next.ty - prev.ty * next.tx,
      prev.tx * next.tx + prev.ty * next.ty,
    );
    const span = (samples[(i + 1) % count].dist - prev.dist + length) % length;
    samples[i].curv = Math.abs(turn) / Math.max(span, 1);
  }
  const LAT_A = 520;
  const raw = samples.map((s) => Math.min(560, Math.sqrt(LAT_A / Math.max(s.curv, 0.0004))));
  // Brake early: sweep backward until every sample's target is reachable
  // from the next sample's target under braking, so the AI slows before the
  // corner instead of inside it.
  for (let pass = 0; pass < 40; pass++) {
    let changed = false;
    for (let i = 0; i < count; i++) {
      const next = raw[(i + 1) % count];
      const capped = Math.min(raw[i], next + 26);
      if (capped < raw[i]) {
        raw[i] = capped;
        changed = true;
      }
    }
    if (!changed) break;
  }
  for (let i = 0; i < count; i++) samples[i].target = raw[i];

  return {
    def,
    samples,
    count,
    length,
    halfWidth: def.halfWidth,
    bounds: { minX, minY, maxX, maxY },
    decorations: scatterDecorations(def, samples, seed),
  };
}

/** Trees, rocks and tyre stacks that sit clear of the asphalt. */
function scatterDecorations(def, samples, seed) {
  const random = createRandom(seed ^ 0x51ed);
  const items = [];
  const pad = def.halfWidth + 70;
  const minX = Math.min(...def.points.map((p) => p[0])) - 220;
  const maxX = Math.max(...def.points.map((p) => p[0])) + 220;
  const minY = Math.min(...def.points.map((p) => p[1])) - 220;
  const maxY = Math.max(...def.points.map((p) => p[1])) + 220;
  let tries = 0;
  while (items.length < 150 && tries < 1200) {
    tries++;
    const x = minX + random() * (maxX - minX);
    const y = minY + random() * (maxY - minY);
    const near = nearestSample(samples, x, y, 0);
    if (near.dist < pad) continue;
    const roll = random();
    items.push({
      x, y,
      kind: roll < 0.55 ? 'tree' : roll < 0.8 ? 'rock' : 'bush',
      size: 10 + random() * 16,
      shade: random(),
    });
  }
  // Tyre stacks guard the sharpest corners, on the outside of the turn.
  for (let i = 0; i < samples.length; i += 6) {
    const s = samples[i];
    if (s.curv < 0.012) continue;
    const side = turnSide(samples, i);
    items.push({
      x: s.x + -s.ty * side * (def.halfWidth + 18),
      y: s.y + s.tx * side * (def.halfWidth + 18),
      kind: 'tyres', size: 12, shade: 0,
    });
  }
  return items;
}

/** Which way the track turns here: +1 left, -1 right. */
function turnSide(samples, i) {
  const count = samples.length;
  const prev = samples[(i - 1 + count) % count];
  const next = samples[(i + 1) % count];
  const cross = prev.tx * next.ty - prev.ty * next.tx;
  return cross >= 0 ? 1 : -1;
}

/**
 * The closest centerline sample to a point, searching a window around a hint
 * index (cars move a few samples a step, so the window never loses them).
 * Returns the sample index, the distance, and the signed lateral offset.
 */
export function nearestSample(samples, x, y, hint) {
  const count = samples.length;
  let best = -1;
  let bestD2 = Infinity;
  for (let k = -LOOK_WINDOW; k <= LOOK_WINDOW; k++) {
    const i = (((hint + k) % count) + count) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  // A lost hint (a reset, a first frame) falls back to a full scan.
  if (bestD2 > (LOOK_WINDOW * 8) ** 2) {
    for (let i = 0; i < count; i++) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  }
  const s = samples[best];
  const lateral = (x - s.x) * -s.ty + (y - s.y) * s.tx;
  return { index: best, dist: Math.sqrt(bestD2), lateral };
}

/** Distance along the track between two sample indices, wrapping forward. */
export function forwardDistance(track, from, to) {
  const count = track.count;
  let d = ((to - from) % count + count) % count;
  return d * (track.length / count);
}
