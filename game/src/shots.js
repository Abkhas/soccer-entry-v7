// Deterministic staged scenes used by the screenshot harness (?shot=cover|press|proof|fulltime).
import { FIELD } from './config.js';

const P = (team, num) => ({ team, num });

function find(state, team, num) {
  return state.players.find((p) => p.team === team && p.num === num);
}

function place(state, team, num, x, y, facing, pose = 'idle', poseT = 0) {
  const p = find(state, team, num);
  if (!p) return p;
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.facing = facing;
  p.pose = pose;
  p.poseT = poseT;
  p.celebrate = 0;
  p.stun = 0;
  p.kickCd = 0;
  p.boost = 0;
  p.stamina = pose === 'run' ? 74 : 88;
  return p;
}

function base(state) {
  state.ui.title = false;
  state.ui.paused = false;
  state.ui.stats = false;
  state.ui.sim = true;
  state.events.length = 0;
  state.banner = { text: '', sub: '', life: 0, max: 1, color: '#fff' };
  state.popups = [];
  state.particles = [];
  state.goal = null;
  state.freeKick = null;
  state.charging = false;
  state.charge = 0;
  state.flash = 0;
  state.shake = 0;
  state.golden = false;
  state.time = 9.4;
  state.crowd = 0.6;
  const b = state.ball;
  b.owner = null;
  b.cooldown = 0;
  b.dead = false;
  b.trail = [];
  b.shot = null;
  b.vx = 0;
  b.vy = 0;
  b.vz = 0;
  b.spin = 0.6;
  b.z = 0.34;
  for (const p of state.players) {
    p.trickCd = { rainbow: 0, nutmeg: 0, stepover: 0 };
    p.ai = { mx: 0, my: 0, sprint: false };
    p.runPhase = p.num * 0.9;
  }
}

const SCORERS = [
  { team: 1, num: 9, name: 'Rook Vane', clock: 177, label: '2:57' },
  { team: 0, num: 10, name: 'Nyx Calder', clock: 171, label: '2:51' },
  { team: 0, num: 10, name: 'Nyx Calder', clock: 164, label: '2:44' },
  { team: 1, num: 9, name: 'Rook Vane', clock: 158, label: '2:38' },
  { team: 0, num: 7, name: 'Sable Okonkwo', clock: 153, label: '2:33' },
  { team: 1, num: 4, name: 'Ivo Marsh', clock: 104, label: '1:44' },
  { team: 0, num: 10, name: 'Nyx Calder', clock: 69, label: '1:09' },
  { team: 1, num: 9, name: 'Rook Vane', clock: 21, label: '0:21' },
  { team: 0, num: 7, name: 'Sable Okonkwo', clock: 4, label: 'GG', golden: true },
];

// Shot map entries: u across the goal mouth, v up from the ground.
const SHOTS_A = [
  [0.14, 0.22, 0], [0.28, 0.58, 0], [0.36, 0.81, 1], [0.48, 0.34, 0],
  [0.55, 0.68, 1], [0.62, 0.12, 0], [0.68, 0.44, 0], [0.74, 0.77, 1],
  [0.82, 0.28, 0], [0.86, 0.63, 1], [0.92, 0.48, 0],
];
const SHOTS_E = [
  [0.1, 0.52, 0], [0.2, 0.79, 1], [0.3, 0.31, 0], [0.42, 0.66, 0],
  [0.5, 0.18, 0], [0.58, 0.72, 1], [0.7, 0.4, 1], [0.8, 0.86, 1],
  [0.88, 0.24, 0],
];

function shotMap() {
  const out = [];
  for (const [u, v, g] of SHOTS_A) out.push({ team: 0, u, v, goal: !!g });
  for (const [u, v, g] of SHOTS_E) out.push({ team: 1, u, v, goal: !!g });
  return out;
}

function standardCast(state) {
  place(state, 0, 1, 3.1, 19.0, 0, 'idle');
  place(state, 0, 10, 57.8, 20.4, 0.1, 'run');
  place(state, 0, 7, 53.0, 26.4, -0.4, 'run');
  place(state, 1, 1, 60.9, 19.2, Math.PI, 'idle');
  place(state, 1, 9, 55.6, 17.2, Math.PI * 0.8, 'run');
  place(state, 1, 4, 49.2, 22.4, Math.PI, 'run');
  const b = state.ball;
  b.x = 58.7;
  b.y = 19.8;
  b.z = 0.34;
  b.lastTouch = find(state, 0, 10);
  state.controlled = state.players.indexOf(find(state, 0, 10));
}

export function stageShot(state, which) {
  base(state);
  if (which === 'cover') {
    state.score = [3, 2];
    state.clock = 152.4;
    state.phase = 'freeKick';
    state.phaseT = 0;
    state.golden = false;

    const nyx = place(state, 0, 10, 47.4, 22.6, Math.atan2(16.2 - 22.6, 64.4 - 47.4), 'idle');
    nyx.aim = { x: 64.4, y: 16.2 };
    nyx.stamina = 82;
    place(state, 0, 7, 40.6, 14.2, 0.5, 'run');
    place(state, 0, 1, 3.3, 19.0, 0, 'idle');

    const w1 = place(state, 1, 9, 55.5, 18.4, Math.PI, 'wall');
    w1.stun = 0;
    place(state, 1, 4, 55.5, 21.4, Math.PI, 'wall');
    place(state, 1, 1, 61.3, 19.6, Math.PI, 'idle');

    const b = state.ball;
    b.x = 47.4 + Math.cos(nyx.facing) * 0.8;
    b.y = 22.6 + Math.sin(nyx.facing) * 0.8;
    b.z = 0.34;
    b.owner = nyx;
    b.lastTouch = nyx;
    b.trail = [];
    state.controlled = state.players.indexOf(nyx);
    state.freeKick = { team: 0, x: b.x, y: b.y, timer: 5.5, taken: false, taker: nyx, dir: 0 };
    state.charging = true;
    state.charge = 0.66;
    state.crowd = 0.72;
    state.particles.push(
      { x: 63.6, y: 16.2, z: 1.2, vx: 0, vy: 0, vz: 0, life: 0.8, max: 0.8, color: '#2ee6ff', size: 2 },
      { x: 63.2, y: 17.2, z: 0.8, vx: 0, vy: 0, vz: 0, life: 0.6, max: 0.6, color: '#ffffff', size: 1.6 },
    );
    return;
  }

  if (which === 'press') {
    state.score = [3, 2];
    state.clock = 148.4;
    state.phase = 'play';
    state.golden = false;

    const nyx = place(state, 0, 10, 52.0, 22.6, -0.05, 'nutmeg', 0.4);
    nyx.stamina = 68;
    nyx.aim = { x: 64, y: 18.5 };
    place(state, 0, 7, 58.9, 27.0, -0.15, 'run');
    place(state, 0, 1, 3.4, 19.0, 0, 'idle');

    const rook = place(state, 1, 9, 51.4, 24.3, Math.PI, 'stumble');
    rook.stun = 0.7;
    rook.poseT = 0;
    place(state, 1, 4, 56.0, 18.0, Math.PI * 0.85, 'run');
    place(state, 1, 1, 60.6, 19.6, Math.PI, 'idle');

    const b = state.ball;
    b.x = 53.7;
    b.y = 22.1;
    b.z = 0.55;
    b.owner = null;
    b.cooldown = 0;
    b.vx = 7.5;
    b.vy = -1.4;
    b.vz = 0;
    b.spin = 2.4;
    b.lastTouch = nyx;
    b.trail = [];
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      b.trail.push({ x: 49.4 + t * 4.1 + Math.sin(t * 3.1) * 0.8, y: 24.9 - t * 2.8, z: 0.34 + t * 0.18 });
    }
    state.controlled = state.players.indexOf(nyx);
    state.crowd = 0.66;
    state.popups.push(
      { text: 'NUTMEG!', sub: 'NYX #10  •  THROUGH THE GAP', x: 53.0, y: 19.4, z: 4.0, color: '#2ee6ff', size: 34, life: 1.4, max: 1.4 },
    );
    for (let i = 0; i < 9; i++) {
      state.particles.push({
        x: 52.6 + Math.sin(i * 2.1) * 0.5,
        y: 23.6 + Math.cos(i * 1.7) * 0.5,
        z: 0.3 + (i % 3) * 0.35,
        vx: 0, vy: 0, vz: 0,
        life: 0.7, max: 0.7,
        color: i % 2 ? '#2ee6ff' : '#ffffff',
        size: 2.2,
      });
    }
    return;
  }

  if (which === 'proof') {
    state.score = [4, 4];
    state.clock = 20.8;
    state.phase = 'play';
    state.stats = {
      shots: [11, 9],
      onTarget: [8, 7],
      saves: [3, 4],
      tricks: 6,
      fouls: [3, 2],
      passes: [61, 54],
      blocks: 4,
    };
    state.possession = [29.7, 25.3];
    state.scorers = SCORERS.slice(0, 8).map((s) => ({ ...s }));
    state.shotMap = shotMap();
    state.ui.stats = true;
    standardCast(state);
    state.time = 11.2;
    return;
  }

  if (which === 'fulltime') {
    state.score = [5, 4];
    state.clock = 0;
    state.phase = 'fulltime';
    state.golden = true;
    state.stats = {
      shots: [12, 9],
      onTarget: [9, 7],
      saves: [3, 4],
      tricks: 6,
      fouls: [3, 2],
      passes: [68, 57],
      blocks: 4,
    };
    state.possession = [30.1, 25.0];
    state.scorers = SCORERS.map((s) => ({ ...s }));
    state.shotMap = shotMap();
    state.shotMap.push({ team: 0, u: 0.46, v: 0.36, goal: true });
    standardCast(state);
    state.ball.x = 63.4;
    state.ball.y = 18.9;
    state.time = 14.0;
    return;
  }
}

export const SHOT_NAMES = ['cover', 'press', 'proof', 'fulltime'];
