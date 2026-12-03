// Arcade car physics: a velocity-vector model with strong lateral grip, so
// cars go where they point, and a handbrake drift that trades grip for angle.
// One step function drives the player and the AI alike, so the field is fair.
import {
  BARRIER_MARGIN, DRIFT_SPEED_KEEP, DRIFT_STEER_BOOST, GRASS_DRAG,
  GRIP_DRIFT, GRIP_NORMAL, KMH_PER_UNIT, SCRAPE_SLOWDOWN,
} from './config.js';
import { nearestSample } from './track.js';

/** A fresh car standing on the grid, pointed down the track. */
export function createCarState(spec, paint, x, y, heading) {
  return {
    spec, paint,
    x, y, heading,
    vx: 0, vy: 0,
    sample: 0,
    dist: 0,
    lateral: 0,
    unwrapped: 0,
    lap: 1,
    lapCrossedHalf: false,
    lapTimes: [],
    lapStart: 0,
    finished: false,
    finishTime: 0,
    offTrack: false,
    scraping: false,
    drifting: false,
    speedKmh: 0,
    steerVisual: 0,
  };
}

/**
 * Advance one car one fixed step. `input` is { throttle, brake, steer, drift }
 * with steer in [-1, 1]. Returns events the race layer turns into particles
 * and sound: { scrape, driftStart }.
 */
export function stepCar(car, input, dt, track, raceTime) {
  const spec = car.spec;
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const rx = -fy;
  const ry = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vr = car.vx * rx + car.vy * ry;

  const wasDrifting = car.drifting;
  car.drifting = input.drift && Math.abs(vf) > 130;

  // Lengthwise: throttle, brake, drag and rolling resistance.
  if (input.throttle > 0 && vf < spec.topSpeed) {
    vf += spec.accel * input.throttle * dt;
  }
  if (input.brake > 0) {
    vf -= spec.brake * input.brake * dt;
    if (vf < -90) vf = -90;
  }
  vf -= vf * 0.28 * dt;
  if (Math.abs(vf) < 4 && input.throttle === 0 && input.brake === 0) {
    // Fully stopped: no sideways creep from a leftover lateral slide.
    vf = 0;
    vr *= 0.5;
  }

  // Steering bites harder at speed, then falls off near the top end.
  const speedNorm = Math.min(Math.abs(vf) / spec.topSpeed, 1);
  const steerAuthority = 0.55 + 0.45 * Math.min(speedNorm * 1.6, 1);
  const steerRate = spec.steer * steerAuthority * (car.drifting ? DRIFT_STEER_BOOST : 1);
  const direction = vf >= 0 ? 1 : -1;
  car.heading += input.steer * steerRate * dt * direction * Math.min(0.35 + speedNorm, 1);
  car.steerVisual += (input.steer - car.steerVisual) * Math.min(1, dt * 10);

  // Lateral grip: the tyres pull the velocity back toward the heading.
  const grip = (car.drifting ? GRIP_DRIFT : GRIP_NORMAL) * spec.grip;
  vr *= Math.exp(-grip * dt);
  if (car.drifting) vf *= DRIFT_SPEED_KEEP;

  car.vx = fx * vf + rx * vr;
  car.vy = fy * vf + ry * vr;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where the car sits against the racing line, and what the ground costs.
  const near = nearestSample(track.samples, car.x, car.y, car.sample);
  const moved = sampleDelta(track, car.sample, near.index);
  car.sample = near.index;
  car.dist = near.dist;
  car.lateral = near.lateral;
  car.unwrapped += moved * (track.length / track.count);
  car.offTrack = near.dist > track.halfWidth;
  if (car.offTrack) {
    const drag = 1 - GRASS_DRAG * dt;
    car.vx *= drag;
    car.vy *= drag;
  }
  car.scraping = false;
  if (near.dist > track.halfWidth + BARRIER_MARGIN) {
    // Pushed back inside the barrier line, sliding along it, speed scrubbed.
    const s = track.samples[near.index];
    const over = near.dist - (track.halfWidth + BARRIER_MARGIN);
    const nx = (car.x - s.x) / near.dist;
    const ny = (car.y - s.y) / near.dist;
    car.x -= nx * over;
    car.y -= ny * over;
    car.vx *= SCRAPE_SLOWDOWN;
    car.vy *= SCRAPE_SLOWDOWN;
    car.scraping = true;
  }

  // Lap counting: crossing the start only counts after the far half, so
  // cutting the start straight cannot manufacture a lap.
  const lapLength = track.length;
  if (!car.lapCrossedHalf && car.unwrapped > lapLength * 0.5) car.lapCrossedHalf = true;
  if (car.lapCrossedHalf && car.unwrapped >= lapLength) {
    car.unwrapped -= lapLength;
    car.lapTimes.push(raceTime - car.lapStart);
    car.lapStart = raceTime;
    car.lap += 1;
    car.lapCrossedHalf = false;
  }

  car.speedKmh = Math.round(Math.hypot(car.vx, car.vy) * KMH_PER_UNIT);
  return { scrape: car.scraping, driftStart: car.drifting && !wasDrifting };
}

/** Signed sample steps between two indices, wrapping the short way. */
function sampleDelta(track, from, to) {
  const count = track.count;
  let d = ((to - from) % count + count) % count;
  if (d > count / 2) d -= count;
  return d;
}

/** Put a car back on the racing line at its current sample, stopped. */
export function resetCarToTrack(car, track) {
  const s = track.samples[car.sample];
  car.x = s.x;
  car.y = s.y;
  car.heading = Math.atan2(s.ty, s.tx);
  car.vx = 0;
  car.vy = 0;
  car.drifting = false;
}
