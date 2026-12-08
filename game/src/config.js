// ASHFALL vs EMBERLINE — The Cage Cup Final
// Shared constants: pitch geometry, projection, physics, clubs, palette.

export const SCREEN = { w: 1280, h: 720 };

// The court is 64 x 38 metres, ringed by cage walls, with a 9 m goal mouth at each end.
export const FIELD = {
  w: 64,
  h: 38,
  goalHalf: 4.5,
  goalDepth: 1.9,
  goalHeight: 2.35,
  wallHeight: 2.7,
};

// 3/4 isometric projection: back of the court is up-screen, the far wall stands up from y=0.
export const VIEW = {
  cx: 640,
  cy: 430,
  sx: 16.1,
  sy: 9.3,
  zs: 27,
};

export const MATCH = {
  seconds: 180,
  target: 5,
  kickoffDelay: 1.2,
};

export const PHYS = {
  playerR: 0.52,
  ballR: 0.34,
  walk: 7.3,
  sprint: 10.5,
  accel: 46,
  ballFriction: 1.05,
  wallBounce: 0.74,
  pickup: 1.05,
};

export const C = {
  ink: '#050810',
  night: '#0a0d1b',
  sky0: '#05040f',
  sky1: '#150b2c',
  sky2: '#2a1038',
  court: '#11151f',
  courtLine: 'rgba(214, 236, 255, 0.42)',
  cyan: '#2ee6ff',
  cyanDeep: '#0b6f8c',
  cyanSoft: '#9df6ff',
  amber: '#ff8a2b',
  amberDeep: '#8a3c08',
  amberSoft: '#ffd7a0',
  white: '#f2fbff',
  steel: '#7c93a6',
  danger: '#ff3b5c',
  gold: '#ffd166',
};

export const TEAMS = [
  {
    id: 0,
    key: 'ash',
    name: 'ASHFALL',
    city: 'ASHFALL',
    primary: C.cyan,
    deep: C.cyanDeep,
    soft: C.cyanSoft,
    jersey: '#0d5f75',
    jerseyAlt: '#08303d',
    shorts: '#e8fbff',
    skin: '#b98a63',
    hair: '#14232b',
    side: 'left',
  },
  {
    id: 1,
    key: 'emb',
    name: 'EMBERLINE',
    city: 'EMBERLINE',
    primary: C.amber,
    deep: C.amberDeep,
    soft: C.amberSoft,
    jersey: '#e0661a',
    jerseyAlt: '#7a2c06',
    shorts: '#1a1008',
    skin: '#8d5a3b',
    hair: '#ffd166',
    side: 'right',
  },
];

// 3v3: keeper plus two outfielders a side. The player controls ASHFALL's #10.
export const ROSTER = [
  [
    { num: 1, name: 'Vex Harrow', role: 'gk' },
    { num: 10, name: 'Nyx Calder', role: 'out', you: true },
    { num: 7, name: 'Sable Okonkwo', role: 'out' },
  ],
  [
    { num: 1, name: 'Drin Kova', role: 'gk' },
    { num: 9, name: 'Rook Vane', role: 'out' },
    { num: 4, name: 'Ivo Marsh', role: 'out' },
  ],
];

// Kick-off spots in world coordinates (team 0 defends x=0, attacks x=64).
export const SPOTS = [
  { x: 26, y: 19 },
  { x: 46, y: 19 },
];

export const STRINGS = {
  title: 'THE CAGE CUP FINAL',
  firstTo: 'FIRST TO 5  •  3:00',
  golden: 'GOLDEN GOAL — NEXT GOAL WINS',
};

export const CONTROLS = [
  ['WASD', 'MOVE'],
  ['MOUSE', 'AIM'],
  ['HOLD LMB', 'POWER SHOT'],
  ['SPACE', 'PASS'],
  ['SHIFT', 'SPRINT'],
  ['Q / E / R', 'TRICKS'],
  ['TAB', 'STATS'],
  ['P', 'PAUSE'],
];
