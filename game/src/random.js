// A small seeded generator (mulberry32): every shuffle, decoration and AI
// quirk in the game comes from one seed, so the same seed replays the same
// race exactly.
export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max] from the seeded stream. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** A float in [min, max) from the seeded stream. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** A deterministic pick from an array, driven by the seeded stream. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** Hash a short string into a 32-bit seed, so a name can seed a race. */
export function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
