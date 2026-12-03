// Tuning constants for Cinder Coast Rally: one place for every number that
// shapes how the cars feel, how long a race lasts and how the camera frames it.
export const STEP = 1 / 60;
export const MAX_FRAME = 0.25;
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 6;
export const VIEW_HEIGHT = 640;
export const KMH_PER_UNIT = 0.42;
export const START_SPACING = 46;
export const GRID_LATERAL = 30;
export const COUNTDOWN_SECONDS = 3.2;
export const FINISH_HOLD_SECONDS = 1.4;

// Grip and slide: lateral velocity decays this fast each second, so a car
// points where it goes unless the driver is drifting.
export const GRIP_NORMAL = 9.0;
export const GRIP_DRIFT = 2.4;
export const DRIFT_STEER_BOOST = 1.65;
export const DRIFT_SPEED_KEEP = 0.985;

// Off the asphalt the car drags hard; past the barrier line it is pushed back
// with a scrape instead of being allowed to cut the course.
export const GRASS_DRAG = 2.4;
export const BARRIER_MARGIN = 26;
export const SCRAPE_SLOWDOWN = 0.55;

// The field stays close: an AI car's target speed bends a little toward the
// player's progress, never more than a few percent either way.
export const RUBBER_MIN = 0.92;
export const RUBBER_MAX = 1.08;
export const RUBBER_PER_UNIT = 0.0002;

// How far ahead of a car the camera looks, as a share of its velocity.
export const CAMERA_LOOKAHEAD = 0.35;
export const CAMERA_ZOOM_MIN = 0.9;
export const CAMERA_ZOOM_MAX = 1.0;

export const COLORS = {
  grassLight: '#5d8a4a',
  grassDark: '#527a41',
  sand: '#c9b183',
  asphalt: '#3c3f45',
  asphaltEdge: '#e8e6df',
  curbRed: '#c93a32',
  curbWhite: '#f2efe8',
  startWhite: '#f5f3ec',
  startBlack: '#22242a',
  hudPanel: 'rgba(12, 14, 20, 0.72)',
  hudText: '#f5f3ec',
  hudAccent: '#ffc53d',
};
