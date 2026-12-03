// The three circuits: each is a closed loop of control points that the track
// builder smooths into a racing line. The shapes are drawn to be told apart
// at a glance on the minimap: a harbour loop with a hairpin, a climb full of
// S-curves, and a gullwing with a chicane on its back straight.
export const TRACKS = [
  {
    id: 'harbor',
    name: 'Harbor Loop',
    tag: 'Hairpin at the east end, long sweep home',
    halfWidth: 48,
    ground: ['#5c8a49', '#567f45'],
    points: [
      [140, 250], [1010, 130], [1910, 160], [2435, 325],
      [2630, 640], [2435, 955], [1910, 1195], [1010, 1450],
      [320, 1240], [20, 700],
    ],
  },
  {
    id: 'cinder',
    name: 'Cinder Climb',
    tag: 'S-curves all the way up, brake early',
    halfWidth: 44,
    ground: ['#77874d', '#6f7f47'],
    points: [
      [110, 1270], [710, 970], [1310, 1240], [1910, 940],
      [2435, 1195], [2540, 670], [1985, 370], [1310, 550],
      [785, 250], [185, 460],
    ],
  },
  {
    id: 'gullwing',
    name: 'Gullwing Bend',
    tag: 'A chicane on the back straight, fast sweepers',
    halfWidth: 46,
    ground: ['#4f7d5e', '#4a7557'],
    points: [
      [260, 370], [860, 250], [1310, 460], [1760, 265],
      [2285, 445], [2585, 820], [2210, 1345], [1310, 1495],
      [560, 1270], [110, 820],
    ],
  },
];

/** The roster of cars: three silhouettes that drive differently on purpose. */
export const CARS = [
  {
    id: 'comet',
    name: 'Comet S',
    body: 'coupe',
    color: '#2fa8a0',
    accent: '#ffd94d',
    topSpeed: 520,
    accel: 385,
    brake: 620,
    grip: 1.0,
    steer: 2.6,
    width: 17,
    length: 34,
    blurb: 'Balanced: quick everywhere, loose nowhere',
  },
  {
    id: 'bison',
    name: 'Bison GT',
    body: 'hatch',
    color: '#e8912d',
    accent: '#2b2f36',
    topSpeed: 472,
    accel: 425,
    brake: 660,
    grip: 1.28,
    steer: 2.95,
    width: 19,
    length: 32,
    blurb: 'Grip: plants itself in corners, slower on straights',
  },
  {
    id: 'falcon',
    name: 'Falcon R',
    body: 'wing',
    color: '#c93a32',
    accent: '#f5f3ec',
    topSpeed: 582,
    accel: 340,
    brake: 580,
    grip: 0.85,
    steer: 2.3,
    width: 16,
    length: 38,
    blurb: 'Speed: a rocket on straights, a handful in corners',
  },
];

/** The AI field's paint: muted so the player's car always reads first. */
export const AI_PAINTS = [
  { color: '#7a7f8c', accent: '#e8e6df' },
  { color: '#4d6f9e', accent: '#e8e6df' },
  { color: '#8c8c5a', accent: '#2b2f36' },
  { color: '#96689e', accent: '#f5f3ec' },
  { color: '#5e8a6a', accent: '#f5f3ec' },
];
