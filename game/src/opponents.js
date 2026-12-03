// The AI field: each driver steers at a point ahead on the racing line, brakes
// toward the target speed the track baked into each sample, and carries a
// slow-wandering lateral offset so no two drivers take the same line. A small
// rubber-band keeps the field close for the whole race.
import { RUBBER_MAX, RUBBER_MIN, RUBBER_PER_UNIT } from './config.js';

/** A driver personality: skill, racing-line offset drift and aggression. */
export function createDriver(random, index) {
  return {
    skill: 0.94 + random() * 0.05,
    offsetPhase: random() * Math.PI * 2,
    offsetAmp: 10 + random() * 16,
    offsetSpeed: 0.22 + random() * 0.18,
    index,
  };
}

/**
 * Drive one AI car for one fixed step. Returns the same input shape the
 * player uses, so the AI and the player share one physics step.
 */
export function driveAI(car, driver, track, raceTime, playerUnwrapped) {
  const count = track.count;
  const speed = Math.hypot(car.vx, car.vy);
  const lookSamples = Math.round(6 + speed * 0.02);
  const aimIndex = (car.sample + lookSamples) % count;
  const aim = track.samples[aimIndex];

  // The offset wanders slowly, so the driver moves around the track.
  const offset = Math.sin(raceTime * driver.offsetSpeed + driver.offsetPhase) * driver.offsetAmp;
  const targetX = aim.x + -aim.ty * offset;
  const targetY = aim.y + aim.tx * offset;
  const wantHeading = Math.atan2(targetY - car.y, targetX - car.x);
  let diff = wantHeading - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake toward the corner's target speed, with the field kept close.
  const gap = playerUnwrapped - car.unwrapped;
  const rubber = Math.max(RUBBER_MIN, Math.min(RUBBER_MAX, 1 + gap * RUBBER_PER_UNIT));
  const targetSpeed = Math.min(aim.target, car.spec.topSpeed) * driver.skill * rubber;
  const throttle = speed < targetSpeed ? 1 : 0;
  const brake = speed > targetSpeed + 26 ? 1 : 0;

  return { throttle, brake, steer, drift: false };
}

/** The same line-following driver, used to stage screenshots hands-free. */
export function driveAutopilot(car, track, raceTime) {
  return driveAI(car, car.driver, track, raceTime, car.unwrapped);
}
