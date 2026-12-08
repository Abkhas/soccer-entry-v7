// Match simulation for ASHFALL vs EMBERLINE.
// World units are metres: x runs 0..64 (ASHFALL attacks +x), y runs 0..38.
import { FIELD, MATCH, PHYS, ROSTER, TEAMS } from './config.js';
import { clamp, dist, norm, TAU, project } from './util.js';
import { createRandom } from './random.js';
import { updateAI } from './ai.js';

const GOAL_X = [0, FIELD.w];
const ATTACK_X = [FIELD.w, 0];
const HALF_GOAL = FIELD.goalHalf;
const GRAVITY = 14;

export function teamPlayers(state, team) {
  return state.players.filter((p) => p.team === team);
}

export function keeperOf(state, team) {
  return state.players.find((p) => p.team === team && p.role === 'gk');
}

function mkPlayer(team, spec, x, y) {
  return {
    team,
    num: spec.num,
    name: spec.name,
    role: spec.role,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: team === 0 ? 0 : Math.PI,
    stamina: 100,
    stun: 0,
    kickCd: 0,
    tackleCd: 0,
    trickCd: { rainbow: 0, nutmeg: 0, stepover: 0 },
    boost: 0,
    runPhase: (team * 2.1 + spec.num * 0.7) % TAU,
    pose: 'idle',
    poseT: 0,
    poseDir: 0,
    celebrate: 0,
    ai: { mx: 0, my: 0, sprint: false },
    intentShoot: 0,
  };
}

export function createState(opts = {}) {
  const state = {
    seed: opts.seed ?? 7,
    rand: createRandom(opts.seed ?? 7),
    players: [],
    ball: {
      x: FIELD.w / 2,
      y: FIELD.h / 2,
      z: PHYS.ballR,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      owner: null,
      cooldown: 0,
      trail: [],
      lastTouch: null,
      shot: null,
      dead: false,
    },
    score: [0, 0],
    clock: MATCH.seconds,
    phase: 'kickoff',
    phaseT: MATCH.kickoffDelay,
    kickoffTeam: 0,
    golden: false,
    controlled: 1,
    lockControl: false,
    players: [],
    time: 0,
    aiT: 0,
    charge: 0,
    charging: false,
    possession: [0, 0],
    stats: {
      shots: [0, 0],
      onTarget: [0, 0],
      saves: [0, 0],
      tricks: 0,
      fouls: [0, 0],
      passes: [0, 0],
      blocks: 0,
    },
    shotMap: [],
    scorers: [],
    popups: [],
    particles: [],
    flash: 0,
    crowd: 0.4,
    shake: 0,
    banner: { text: '', sub: '', life: 0, max: 1, color: '#fff' },
    ui: { stats: false, paused: false, muted: false, title: true, sim: false },
    freeKick: null,
    goal: null,
    events: [],
    scene: opts.scene || 'match',
  };

  for (let team = 0; team < 2; team++) {
    for (const spec of ROSTER[team]) {
      const dir = team === 0 ? 1 : -1;
      const x = spec.role === 'gk' ? (team === 0 ? 3.6 : FIELD.w - 3.6) : FIELD.w / 2 - dir * 11;
      const y = spec.role === 'gk' ? FIELD.h / 2 : spec.num === 10 || spec.num === 9 ? 14.5 : 23.5;
      state.players.push(mkPlayer(team, spec, x, y));
    }
  }
  state.controlled = state.players.findIndex((p) => p.team === 0 && p.role === 'out' && p.num === 10);
  resetPositions(state, 0);
  return state;
}

export function resetPositions(state, kickoffTeam) {
  const kicking = kickoffTeam;
  for (const p of state.players) {
    p.vx = p.vy = 0;
    p.stun = 0;
    p.kickCd = 0;
    p.tackleCd = 0;
    p.pose = 'idle';
    p.poseT = 0;
    p.boost = 0;
    const attackDir = p.team === 0 ? 1 : -1;
    if (p.role === 'gk') {
      p.x = p.team === 0 ? 3.2 : FIELD.w - 3.2;
      p.y = FIELD.h / 2;
      p.facing = p.team === 0 ? 0 : Math.PI;
    } else if (p.team === kicking) {
      const taker = p.num === (p.team === 0 ? 10 : 9);
      p.x = FIELD.w / 2 - attackDir * (taker ? 1.0 : 8.5);
      p.y = taker ? FIELD.h / 2 : FIELD.h / 2 + 7;
      p.facing = attackDir > 0 ? 0 : Math.PI;
    } else {
      p.x = FIELD.w / 2 + attackDir * 8.0 + (p.num === 7 || p.num === 4 ? 0 : 2.5);
      p.y = FIELD.h / 2 + (p.role === 'out' ? (p.num % 2 ? -5 : 5) : 0);
      p.facing = attackDir > 0 ? 0 : Math.PI;
    }
  }
  const b = state.ball;
  b.x = FIELD.w / 2;
  b.y = FIELD.h / 2;
  b.z = PHYS.ballR;
  b.vx = b.vy = b.vz = 0;
  b.owner = null;
  b.cooldown = 0;
  b.trail = [];
  b.lastTouch = null;
  b.shot = null;
  b.dead = false;
  b.spin = 0;
}

export function startKickoff(state, team) {
  state.kickoffTeam = team;
  state.phase = 'kickoff';
  state.phaseT = MATCH.kickoffDelay;
  state.freeKick = null;
  state.charging = false;
  state.charge = 0;
  resetPositions(state, team);
  state.controlled = state.players.findIndex((p) => p.team === 0 && p.role === 'out' && p.num === 10);
  state.banner = { text: 'KICK OFF', sub: `${TEAMS[team].name} BALL`, life: 1.1, max: 1.1, color: TEAMS[team].primary };
}

export function beginPlay(state) {
  state.phase = state.golden ? 'golden' : 'play';
  const taker = state.players.find((p) => p.team === state.kickoffTeam && p.role === 'out' && (p.num === 10 || p.num === 9));
  const b = state.ball;
  b.x = FIELD.w / 2;
  b.y = FIELD.h / 2;
  b.z = PHYS.ballR;
  b.owner = taker || null;
  b.cooldown = 0.1;
  b.lastTouch = taker || null;
  if (taker) {
    taker.x = FIELD.w / 2 - (taker.team === 0 ? 0.85 : -0.85);
    taker.y = FIELD.h / 2;
  }
}

export function newMatch(state) {
  state.score = [0, 0];
  state.clock = MATCH.seconds;
  state.golden = false;
  state.stats = { shots: [0, 0], onTarget: [0, 0], saves: [0, 0], tricks: 0, fouls: [0, 0], passes: [0, 0], blocks: 0 };
  state.shotMap = [];
  state.scorers = [];
  state.popups = [];
  state.particles = [];
  state.flash = 0;
  state.ui.stats = false;
  state.ui.title = false;
  state.ui.paused = false;
  state.goal = null;
  state.freeKick = null;
  state.rand = createRandom(state.seed);
  state.controlled = state.players.findIndex((p) => p.team === 0 && p.role === 'out' && p.num === 10);
  startKickoff(state, 0);
  state.banner = { text: 'KICK OFF', sub: 'ASHFALL vs EMBERLINE', life: 1.8, max: 1.8, color: '#f2fbff' };
}

function popup(state, textStr, sub, x, y, z, color, size = 44, life = 1.5) {
  state.popups.push({ text: textStr, sub, x, y, z, color, size, life, max: life });
  if (state.popups.length > 6) state.popups.shift();
}

export function burst(state, x, y, z, n, color, power = 6) {
  const r = state.rand;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU;
    const s = r() * power;
    state.particles.push({
      x,
      y,
      z: z + r() * 0.4,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.7,
      vz: 1.5 + r() * power * 0.7,
      life: 0.4 + r() * 0.6,
      max: 1,
      color,
      size: 1.4 + r() * 2.4,
    });
  }
  if (state.particles.length > 260) state.particles.splice(0, state.particles.length - 260);
}

function announce(state, textStr, sub, color, life = 1.9) {
  state.banner = { text: textStr, sub, life, max: life, color };
}

export function recordGoal(state, team, scorer, x, y) {
  const b = state.ball;
  b.dead = true;
  b.owner = null;
  state.score[team]++;
  const minute = state.clock;
  state.goal = {
    team,
    scorer: scorer ? scorer.name : 'OWN GOAL',
    num: scorer ? scorer.num : 0,
    clock: state.clock,
    golden: state.golden,
  };
  state.scorers.push({
    team,
    name: scorer ? scorer.name : 'OWN GOAL',
    num: scorer ? scorer.num : 0,
    clock: Math.max(0, state.clock),
    golden: state.golden,
    label: state.golden ? 'GG' : clockLabel(Math.max(0, state.clock)),
  });
  if (b.shot) b.shot.goal = true;
  state.phase = 'goal';
  state.phaseT = 2.5;
  state.flash = 1;
  state.crowd = 1;
  state.shake = 12;
  const tp = TEAMS[team];
  popup(state, 'GOAL!', scorer ? `${scorer.name.toUpperCase()}  #${scorer.num}` : `${tp.name} SCORES`, 32, 19, 2.2, tp.primary, 84, 2.3);
  burst(state, b.x, b.y, b.z, 46, tp.primary, 11);
  burst(state, b.x, b.y, b.z, 20, '#ffffff', 8);
  state.events.push({ type: 'goal', team });
  for (const p of state.players) {
    if (p.team === team) p.celebrate = 2.5;
  }
  if (scorer) scorer.pose = 'celebrate';
  state.goal.x = x;
  state.goal.y = y;
}

function clockLabel(sec) {
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function doShot(state, p, power, aim) {
  const b = state.ball;
  if (!p || b.owner !== p || p.stun > 0) return;
  const dx = aim.x - b.x;
  const dy = aim.y - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const spread = 0.018 + 0.07 * power;
  const a = Math.atan2(dy, dx) + (state.rand() - 0.5) * spread * 2;
  const speed = 20 + 15 * power + (p.boost > 0 ? 1.2 : 0);
  const goalDist = Math.abs(ATTACK_X[p.team] - b.x);
  const lift = power * clamp(goalDist * 0.2, 0.7, 4.0);
  b.owner = null;
  b.cooldown = 0.16;
  b.vx = Math.cos(a) * speed;
  b.vy = Math.sin(a) * speed;
  b.vz = 0.5 + lift;
  b.spin = (state.rand() - 0.5) * 9;
  b.lastTouch = p;
  b.shot = { team: p.team, power };
  p.kickCd = 0.45;
  p.pose = 'kick';
  p.poseT = 0.34;
  state.stats.shots[p.team]++;
  const goalX = ATTACK_X[p.team];
  if ((goalX - b.x) * b.vx > 0) {
    const t = (goalX - b.x) / b.vx;
    const yAt = b.y + b.vy * t;
    const zAt = b.z + b.vz * t - 0.5 * GRAVITY * t * t;
    const on = Math.abs(yAt - FIELD.h / 2) < HALF_GOAL && zAt < FIELD.goalHeight && zAt > -0.2;
    if (on) state.stats.onTarget[p.team]++;
    b.shot.u = (yAt - (FIELD.h / 2 - HALF_GOAL)) / (HALF_GOAL * 2);
    b.shot.v = clamp(zAt / FIELD.goalHeight, 0, 1);
    b.shot.onTarget = on;
    if (Math.abs(yAt - FIELD.h / 2) < HALF_GOAL * 1.5) {
      state.shotMap.push({ team: p.team, u: clamp(b.shot.u, -0.1, 1.1), v: b.shot.v, goal: false, saved: false, on });
      if (state.shotMap.length > 60) state.shotMap.shift();
    }
  }
  state.events.push({ type: 'kick', power });
  burst(state, b.x, b.y, b.z, 4 + Math.round(power * 8), TEAMS[p.team].soft, 3);
}

export function doPass(state, p) {
  const b = state.ball;
  if (!p || b.owner !== p) return;
  const mates = state.players.filter((q) => q.team === p.team && q.role === 'out' && q !== p);
  let best = null;
  let bestScore = -1e9;
  const forward = p.team === 0 ? 1 : -1;
  for (const m of mates) {
    const d = dist(p.x, p.y, m.x, m.y);
    let score = forward * (m.x - p.x) * 0.55 - d * 0.22;
    for (const o of state.players) {
      if (o.team === p.team) continue;
      const seg = distToSegment(o.x, o.y, p.x, p.y, m.x, m.y);
      if (seg < 1.4) score -= 14;
    }
    if (m.y < 3 || m.y > FIELD.h - 3) score -= 6;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (!best) return;
  const d = dist(p.x, p.y, best.x, best.y);
  const lead = 0.22;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const dir = norm(tx - b.x, ty - b.y);
  const speed = clamp(d * 1.25, 11, 24);
  b.owner = null;
  b.vx = dir.x * speed;
  b.vy = dir.y * speed;
  b.vz = d > 18 ? 2.6 : 0.5;
  b.spin = -dir.y * 2;
  b.cooldown = 0.12;
  b.lastTouch = p;
  b.shot = null;
  p.kickCd = 0.3;
  p.pose = 'kick';
  p.poseT = 0.22;
  state.stats.passes[p.team]++;
  state.events.push({ type: 'pass' });
}

export function applyTrick(state, p, kind) {
  const b = state.ball;
  if (!p || b.owner !== p || p.stun > 0) return false;
  if (p.trickCd[kind] > 0) return false;
  const cost = kind === 'rainbow' ? 24 : kind === 'nutmeg' ? 15 : 11;
  if (p.stamina < cost) return false;
  p.stamina -= cost;
  const f = p.facing;
  const fx = Math.cos(f);
  const fy = Math.sin(f);
  let victim = null;
  for (const o of state.players) {
    if (o.team === p.team) continue;
    const dx = o.x - p.x;
    const dy = o.y - p.y;
    const ahead = dx * fx + dy * fy;
    const side = Math.abs(dx * -fy + dy * fx);
    if (ahead > 0 && ahead < 4.2 && side < 2.6) {
      if (!victim || Math.hypot(dx, dy) < dist(victim.x, victim.y, p.x, p.y)) victim = o;
    }
  }
  if (kind === 'rainbow') {
    p.trickCd.rainbow = 5.2;
    b.owner = null;
    b.vx = fx * 8.8;
    b.vy = fy * 8.8;
    b.vz = 7.8;
    b.spin = 6;
    b.cooldown = 0.1;
    p.pose = 'rainbow';
    p.poseT = 0.75;
    popup(state, 'RAINBOW FLICK', 'OVER THE TOP', p.x, p.y, 1.9, TEAMS[p.team].primary, 42, 1.5);
  } else if (kind === 'nutmeg') {
    p.trickCd.nutmeg = 3.4;
    b.owner = null;
    b.vx = fx * 16.5;
    b.vy = fy * 16.5;
    b.vz = 0.7;
    b.cooldown = 0.1;
    p.boost = 0.55;
    p.pose = 'nutmeg';
    p.poseT = 0.42;
    popup(state, 'NUTMEG!', 'THROUGH THE LEGS', p.x, p.y, 1.6, TEAMS[p.team].primary, 46, 1.5);
  } else {
    p.trickCd.stepover = 2.5;
    const side = state.rand() > 0.5 ? 1 : -1;
    p.vx += -fy * side * 9.5;
    p.vy += fx * side * 9.5;
    p.boost = 0.4;
    p.pose = 'stepover';
    p.poseT = 0.5;
    popup(state, 'STEP-OVER', 'WRONG-FOOTED', p.x, p.y, 1.5, TEAMS[p.team].primary, 38, 1.35);
  }
  if (victim) {
    victim.stun = Math.max(victim.stun, kind === 'rainbow' ? 0.9 : 0.65);
    victim.pose = 'stumble';
    victim.poseT = 0.9;
    burst(state, victim.x, victim.y, 1.0, 8, TEAMS[p.team].soft, 3);
  }
  state.stats.tricks++;
  state.events.push({ type: 'trick', kind });
  burst(state, b.x, b.y, b.z, 14, TEAMS[p.team].primary, 5);
  return true;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function tryTackle(state, p, risky = false) {
  if (!p || p.tackleCd > 0 || p.stun > 0) return;
  p.tackleCd = risky ? 0.95 : 1.15;
  p.pose = 'tackle';
  p.poseT = 0.3;
  const b = state.ball;
  const carrier = b.owner && b.owner.team !== p.team ? b.owner : null;
  if (!carrier || dist(p.x, p.y, carrier.x, carrier.y) > 1.75) return;
  const foulChance = risky ? 0.34 : 0.13;
  if (state.rand() < foulChance) {
    commitFoul(state, p, carrier);
    return;
  }
  if (state.rand() < 0.68) {
    b.owner = p;
    b.lastTouch = p;
    b.cooldown = 0.15;
    carrier.stun = 0.28;
    carrier.pose = 'stumble';
    carrier.poseT = 0.35;
    p.kickCd = 0.12;
    state.events.push({ type: 'tackle' });
    burst(state, carrier.x, carrier.y, 0.5, 8, TEAMS[p.team].primary, 3.4);
    popup(state, 'CLEAN TACKLE', '', p.x, p.y, 1.2, TEAMS[p.team].primary, 26, 0.85);
  }
}

function commitFoul(state, offender, victim) {
  state.stats.fouls[offender.team]++;
  victim.stun = 0.85;
  victim.pose = 'stumble';
  victim.poseT = 1.0;
  offender.pose = 'tackle';
  state.events.push({ type: 'whistle' });
  state.shake = 6;
  burst(state, victim.x, victim.y, 0.6, 12, '#ffffff', 3.5);
  beginFreeKick(state, victim.team, victim.x, victim.y);
}

export function beginFreeKick(state, team, x, y) {
  const goal = { x: ATTACK_X[team], y: FIELD.h / 2 };
  x = clamp(x, 8, FIELD.w - 8);
  y = clamp(y, 4, FIELD.h - 4);
  const dir = norm(goal.x - x, goal.y - y);
  const perp = { x: -dir.y, y: dir.x };
  const taker = state.players
    .filter((p) => p.team === team && p.role === 'out')
    .sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
  const defTeam = 1 - team;
  const defs = state.players.filter((p) => p.team === defTeam && p.role === 'out');
  // Defensive wall, 3.4 m from the ball, two abreast.
  defs.forEach((p, i) => {
    p.x = x + dir.x * 3.4 + perp.x * (i === 0 ? -1.05 : 1.05);
    p.y = y + dir.y * 3.4 + perp.y * (i === 0 ? -1.05 : 1.05);
    p.vx = p.vy = 0;
    p.facing = Math.atan2(-dir.y, -dir.x);
    p.pose = 'wall';
    p.poseT = 0;
  });
  const mates = state.players.filter((p) => p.team === team && p.role === 'out' && p !== taker);
  mates.forEach((p, i) => {
    p.x = x + perp.x * (i % 2 ? -8 : 8) + dir.x * 2.2;
    p.y = clamp(y + perp.y * (i % 2 ? -8 : 8) + dir.y * 2.2, 2.5, FIELD.h - 2.5);
    p.vx = p.vy = 0;
  });
  const gk = keeperOf(state, defTeam);
  if (gk) {
    gk.x = defTeam === 0 ? 2.1 : FIELD.w - 2.1;
    gk.y = clamp(19 + (y - 19) * 0.45, 19 - HALF_GOAL + 0.8, 19 + HALF_GOAL - 0.8);
    gk.facing = defTeam === 0 ? 0 : Math.PI;
  }
  taker.x = x - dir.x * 0.95;
  taker.y = y - dir.y * 0.95;
  taker.vx = taker.vy = 0;
  taker.facing = Math.atan2(dir.y, dir.x);
  taker.stamina = Math.max(taker.stamina, 35);
  const b = state.ball;
  b.x = x;
  b.y = y;
  b.z = PHYS.ballR;
  b.vx = b.vy = b.vz = 0;
  b.owner = taker;
  b.lastTouch = taker;
  b.cooldown = 0;
  b.dead = false;
  b.shot = null;
  b.trail = [];
  state.freeKick = { team, x, y, timer: 5.5, taken: false, taker, dir };
  state.phase = 'freeKick';
  state.charging = false;
  state.charge = 0;
  if (!state.lockControl) {
    if (team === 0) state.controlled = state.players.indexOf(taker);
    else state.controlled = state.players.findIndex((p) => p.team === 0 && p.role === 'out' && p.num === 10);
  }
  announce(state, 'FREE KICK', `${TEAMS[team].name}  •  DIRECT`, TEAMS[team].primary, 1.6);
}

function handleControlled(state, input, dt) {
  const p = state.players[state.controlled];
  if (!p || p.role === 'gk') return;
  const b = state.ball;
  const owns = b.owner === p;
  let ix = 0;
  let iy = 0;
  if (input.up) iy -= 1;
  if (input.down) iy += 1;
  if (input.left) ix -= 1;
  if (input.right) ix += 1;
  const len = Math.hypot(ix, iy);
  if (len > 0) {
    ix /= len;
    iy /= len;
  }
  const sprint = input.sprint && p.stamina > 2 && len > 0;
  p.ai = { mx: ix, my: iy, sprint };

  if (input.pressedShoot && input.hasBall) {
    state.charging = true;
    state.charge = 0;
  }
  if (state.charging) {
    if (owns) state.charge = clamp(state.charge + dt / 0.85, 0, 1);
    else {
      state.charging = false;
      state.charge = 0;
    }
  }
  if (input.releasedShoot) {
    if (owns && p.kickCd <= 0) {
      const power = clamp(state.charge, 0.18, 1);
      const aim = input.aim || { x: ATTACK_X[p.team], y: FIELD.h / 2 };
      if (state.freeKick && state.freeKick.taker === p) state.freeKick.taken = true;
      doShot(state, p, power, aim);
      state.charging = false;
      state.charge = 0;
    } else if (b.owner !== p) {
      tryTackle(state, p, true);
    }
  }
  if (input.pressedPass && owns && p.kickCd <= 0) {
    if (state.freeKick && state.freeKick.taker === p) state.freeKick.taken = true;
    doPass(state, p);
  }
  if (input.pressedTrick && owns) {
    if (input.pressedTrick === 'rainbow') applyTrick(state, p, 'rainbow');
    if (input.pressedTrick === 'nutmeg') applyTrick(state, p, 'nutmeg');
    if (input.pressedTrick === 'stepover') applyTrick(state, p, 'stepover');
  }
  if (input.aim) p.aim = input.aim;
  return p;
}

function movePlayers(state, dt) {
  for (const p of state.players) {
    p.stun = Math.max(0, p.stun - dt);
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.boost = Math.max(0, p.boost - dt);
    p.poseT = Math.max(0, p.poseT - dt);
    p.celebrate = Math.max(0, p.celebrate - dt);
    for (const k of Object.keys(p.trickCd)) p.trickCd[k] = Math.max(0, p.trickCd[k] - dt);
    if (p.stun > 0) {
      p.vx *= 1 - Math.min(1, dt * 7);
      p.vy *= 1 - Math.min(1, dt * 7);
    } else {
      const intent = p.ai || { mx: 0, my: 0 };
      let speed = intent.sprint && p.stamina > 1 ? PHYS.sprint : PHYS.walk;
      if (p.boost > 0) speed *= 1.22;
      if (p.role === 'gk') speed *= 0.94;
      const tvx = (intent.mx || 0) * speed;
      const tvy = (intent.my || 0) * speed;
      const acc = PHYS.accel * dt;
      const dvx = tvx - p.vx;
      const dvy = tvy - p.vy;
      const dl = Math.hypot(dvx, dvy);
      if (dl > acc) {
        p.vx += (dvx / dl) * acc;
        p.vy += (dvy / dl) * acc;
      } else {
        p.vx = tvx;
        p.vy = tvy;
      }
      if (intent.sprint && (Math.abs(p.vx) + Math.abs(p.vy)) > 3) p.stamina = Math.max(0, p.stamina - 18 * dt);
    }
    if (!p.ai || (!p.ai.sprint && p.stun <= 0)) p.stamina = Math.min(100, p.stamina + 11 * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const pad = p.role === 'gk' ? 0.55 : 0.7;
    p.x = clamp(p.x, pad, FIELD.w - pad);
    p.y = clamp(p.y, pad, FIELD.h - pad);
    p.runPhase += (Math.hypot(p.vx, p.vy) * 0.9 + 0.6) * dt;
    const speedNow = Math.hypot(p.vx, p.vy);
    if (speedNow > 0.6 && p.poseT <= 0 && p.stun <= 0) p.pose = 'run';
    else if (p.poseT <= 0 && p.stun <= 0 && p.pose !== 'wall') p.pose = 'idle';
    let face = p.facing;
    if (p.role === 'gk') {
      const b = state.ball;
      face = Math.atan2(b.y - p.y, b.x - p.x);
    } else if (state.ball.owner === p) {
      const aim = p.aim || { x: ATTACK_X[p.team], y: FIELD.h / 2 };
      face = Math.atan2(aim.y - p.y, aim.x - p.x);
    } else if (speedNow > 0.7) {
      face = Math.atan2(p.vy, p.vx);
    }
    let da = face - p.facing;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    p.facing += clamp(da, -8 * dt, 8 * dt);
  }
  // soft separation
  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i];
      const b = state.players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = a.role === 'gk' || b.role === 'gk' ? 0.9 : 1.02;
      if (d > 0.001 && d < min) {
        const push = (min - d) * 0.5;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function moveBall(state, dt) {
  const b = state.ball;
  b.cooldown = Math.max(0, b.cooldown - dt);
  b.spin *= 1 - Math.min(1, dt * 0.9);
  if (b.owner) {
    const p = b.owner;
    const f = p.facing;
    const fx = Math.cos(f);
    const fy = Math.sin(f);
    const speed = Math.hypot(p.vx, p.vy);
    const ahead = 0.72 + clamp(speed * 0.03, 0, 0.22);
    b.x = p.x + fx * ahead;
    b.y = p.y + fy * ahead;
    b.z = PHYS.ballR + 0.05 + Math.abs(Math.sin(state.time * 9 + p.runPhase)) * 0.09 * clamp(speed / 6, 0.2, 1);
    b.vx = p.vx;
    b.vy = p.vy;
    b.x = clamp(b.x, 0.3, FIELD.w - 0.3);
    b.y = clamp(b.y, 0.3, FIELD.h - 0.3);
    addTrail(state, b);
    return;
  }
  if (b.dead) return;
  b.prevX = b.x;
  b.prevY = b.y;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.vz -= GRAVITY * dt;
  if (b.z <= PHYS.ballR) {
    b.z = PHYS.ballR;
    if (b.vz < -1.2) {
      b.vz = -b.vz * 0.55;
      state.events.push({ type: 'bounce' });
    } else b.vz = 0;
    const fr = Math.max(0, 1 - PHYS.ballFriction * dt);
    b.vx *= fr;
    b.vy *= fr;
  }
  if (b.z > PHYS.ballR + 0.05) {
    const fr = Math.max(0, 1 - 0.12 * dt);
    b.vx *= fr;
    b.vy *= fr;
  }

  const R = PHYS.ballR * 0.8;
  const inMouth = Math.abs(b.y - FIELD.h / 2) < HALF_GOAL - 0.06;
  // Goal lines / end walls.
  if (b.x < R) {
    if (inMouth && b.z < FIELD.goalHeight) {
      recordGoal(state, 1, b.lastTouch && b.lastTouch.team === 1 ? b.lastTouch : lastTouchOf(state, 1), b.x, b.y);
      b.x = -0.9;
      b.vx = 0;
      b.vy = 0;
      return;
    }
    b.x = R;
    b.vx = Math.abs(b.vx) * PHYS.wallBounce;
    if (Math.abs(b.vx) > 6) {
      state.events.push({ type: 'wall', power: Math.abs(b.vx) });
      burst(state, 0.4, b.y, b.z, 10, C_WALL, 4);
      state.shake = Math.max(state.shake, 4);
    }
    b.spin *= -0.5;
  }
  if (b.x > FIELD.w - R) {
    if (inMouth && b.z < FIELD.goalHeight) {
      recordGoal(state, 0, b.lastTouch && b.lastTouch.team === 0 ? b.lastTouch : lastTouchOf(state, 0), b.x, b.y);
      b.x = FIELD.w + 0.9;
      b.vx = 0;
      b.vy = 0;
      return;
    }
    b.x = FIELD.w - R;
    b.vx = -Math.abs(b.vx) * PHYS.wallBounce;
    if (Math.abs(b.vx) > 6) {
      state.events.push({ type: 'wall', power: Math.abs(b.vx) });
      burst(state, FIELD.w - 0.4, b.y, b.z, 10, C_WALL, 4);
      state.shake = Math.max(state.shake, 4);
    }
    b.spin *= -0.5;
  }
  if (b.y < R) {
    b.y = R;
    b.vy = Math.abs(b.vy) * PHYS.wallBounce;
    if (Math.abs(b.vy) > 6) {
      state.events.push({ type: 'wall', power: Math.abs(b.vy) });
      burst(state, b.x, 0.4, b.z, 10, C_WALL, 4);
      state.shake = Math.max(state.shake, 4);
    }
    b.spin *= -0.5;
  }
  if (b.y > FIELD.h - R) {
    b.y = FIELD.h - R;
    b.vy = -Math.abs(b.vy) * PHYS.wallBounce;
    if (Math.abs(b.vy) > 6) {
      state.events.push({ type: 'wall', power: Math.abs(b.vy) });
      burst(state, b.x, FIELD.h - 0.4, b.z, 10, C_WALL, 4);
      state.shake = Math.max(state.shake, 4);
    }
    b.spin *= -0.5;
  }
  addTrail(state, b);
}

const C_WALL = '#7fe9ff';

function lastTouchOf(state, team) {
  const p = state.players.find((q) => q.team === team && q.role === 'out');
  return p || null;
}

function addTrail(state, b) {
  const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.vz);
  if (speed > 5 && !b.owner) {
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    if (b.trail.length > 16) b.trail.shift();
  } else if (b.trail.length) {
    b.trail.shift();
  }
}

function tryPickup(state) {
  const b = state.ball;
  if (b.owner || b.cooldown > 0 || b.dead || b.z > 1.3) return;
  if (state.phase !== 'play' && state.phase !== 'golden' && state.phase !== 'freeKick') return;
  let best = null;
  let bestD = 1e9;
  for (const p of state.players) {
    if (p.stun > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const reach = p.role === 'gk' ? 1.45 : PHYS.pickup;
    if (d < reach && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    b.owner = best;
    b.lastTouch = best;
    b.cooldown = 0.1;
    b.shot = null;
    best.pose = 'idle';
    best.poseT = 0.1;
  }
}

function keeperLogic(state, dt) {
  const b = state.ball;
  for (const team of [0, 1]) {
    const gk = keeperOf(state, team);
    if (!gk || state.phase === 'goal') continue;
    const line = team === 0 ? 2.0 : FIELD.w - 2.0;
    const speed = Math.hypot(b.vx, b.vy);
    const incoming = b.owner ? b.owner.team !== team && Math.abs(b.owner.x - line) < 22 : speed > 9 && (team === 0 ? b.vx < -3 : b.vx > 3);
    let ty = clamp(b.y, FIELD.h / 2 - HALF_GOAL + 0.7, FIELD.h / 2 + HALF_GOAL - 0.7);
    let tx = line;
    if (incoming) {
      const t = Math.max(0.05, Math.abs(line - b.x) / Math.max(6, Math.abs(b.vx)));
      ty = clamp(b.y + b.vy * t, FIELD.h / 2 - HALF_GOAL - 0.7, FIELD.h / 2 + HALF_GOAL + 0.7);
      const d = Math.abs(b.x - line);
      tx = team === 0 ? clamp(b.x - 1.2, 1.3, 4.2) : clamp(b.x + 1.2, FIELD.w - 4.2, FIELD.w - 1.3);
      if (speed > 13 && team === 0 && b.vx < -8) gk.pose = 'dive';
      if (speed > 13 && team === 1 && b.vx > 8) gk.pose = 'dive';
      if (gk.pose === 'dive') {
        gk.poseT = 0.35;
        gk.poseDir = Math.sign(ty - gk.y) || 1;
      }
    } else if (b.owner && b.owner.team !== team && Math.abs(b.owner.x - line) < 12) {
      tx = team === 0 ? 3.4 : FIELD.w - 3.4;
      ty = clamp(b.owner.y, 16, 22);
    }
    const dx = tx - gk.x;
    const dy = ty - gk.y;
    const dl = Math.hypot(dx, dy);
    if (dl > 0.05) {
      const sp = Math.min(9.6 * dt, dl);
      gk.x += (dx / dl) * sp;
      gk.y += (dy / dl) * sp;
      gk.vx = (dx / dl) * 4;
      gk.vy = (dy / dl) * 4;
    } else {
      gk.vx *= 0.8;
      gk.vy *= 0.8;
    }
    gk.x = clamp(gk.x, team === 0 ? 1.15 : FIELD.w - 4.6, team === 0 ? 4.6 : FIELD.w - 1.15);
    gk.y = clamp(gk.y, 13.4, 24.6);

    // Save: parry or hold.
    if (!b.owner && !b.dead && b.z < 2.15 && b.cooldown <= 0) {
      const toward = team === 0 ? b.vx < -4 : b.vx > 4;
      if (toward && dist(gk.x, gk.y, b.x, b.y) < 1.75) {
        const chance = b.z > 1.7 ? 0.38 : 0.62;
        if (state.rand() < chance) {
          const out = team === 0 ? 1 : -1;
          b.cooldown = 0.2;
          b.vx = out * (5 + state.rand() * 5);
          b.vy = (state.rand() - 0.5) * 9;
          b.vz = 1.2 + state.rand() * 1.6;
          b.owner = null;
          b.shot = null;
          b.lastTouch = gk;
          gk.pose = 'dive';
          gk.poseT = 0.5;
          gk.poseDir = Math.sign(b.y - gk.y) || 1;
          state.stats.saves[team]++;
          state.crowd = Math.max(state.crowd, 0.85);
          popup(state, 'SAVED!', `${gk.name.toUpperCase()}  #${gk.num}`, gk.x, gk.y, 2.0, TEAMS[team].primary, 38, 1.1);
          burst(state, b.x, b.y, b.z, 16, TEAMS[team].soft, 5);
          state.events.push({ type: 'save' });
          if (b.shotMap) b.shotMap.saved = true;
        }
      }
    }
  }
}

function ballBodyBlocks(state) {
  const b = state.ball;
  if (b.owner || b.dead) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 9 || b.z > 2.0) return;
  for (const p of state.players) {
    if (p === b.lastTouch && b.cooldown > 0) continue;
    if (p.role === 'gk') continue;
    if (dist(p.x, p.y, b.x, b.y) < 0.62) {
      const isWall = state.phase === 'freeKick' && p.team !== (b.shot ? b.shot.team : -1);
      b.vx *= -0.35;
      b.vy = (state.rand() - 0.5) * 7;
      b.vz = Math.max(1.0, b.vz * 0.4);
      b.cooldown = 0.25;
      p.pose = 'block';
      p.poseT = 0.35;
      state.stats.blocks++;
      burst(state, b.x, b.y, b.z, 8, isWall ? '#ffffff' : TEAMS[p.team].primary, 4);
      if (isWall) {
        popup(state, 'WALL BLOCK!', '', b.x, b.y, 2.1, '#ffffff', 30, 0.9);
        state.events.push({ type: 'wall', power: 8 });
      }
      return;
    }
  }
}

function updateFx(state, dt) {
  state.time += dt;
  state.flash = Math.max(0, state.flash - dt * 1.8);
  state.shake = Math.max(0, state.shake - dt * 26);
  const targetCrowd = state.phase === 'goal' ? 1 : 0.42;
  state.crowd += (targetCrowd - state.crowd) * Math.min(1, dt * 2.2);
  if (state.banner.life > 0) state.banner.life -= dt;
  for (const p of state.popups) {
    p.life -= dt;
    p.z += dt * 0.55;
  }
  state.popups = state.popups.filter((p) => p.life > 0);
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    pt.vz -= 16 * dt;
    if (pt.z < 0.05) {
      pt.z = 0.05;
      pt.vz *= -0.35;
      pt.vx *= 0.7;
      pt.vy *= 0.7;
    }
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

export function advanceVisual(state, dt) {
  updateFx(state, dt);
}

function updateControl(state) {
  if (state.lockControl) return;
  const b = state.ball;
  if (b.owner && b.owner.team === 0) {
    state.controlled = state.players.indexOf(b.owner);
    return;
  }
  const outs = state.players.filter((p) => p.team === 0 && p.role === 'out');
  let best = null;
  let bd = 1e9;
  for (const p of outs) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (best) state.controlled = state.players.indexOf(best);
}

export function step(state, input, dt) {
  updateFx(state, dt);
  if (state.ui.paused || state.phase === 'fulltime') {
    for (const p of state.players) {
      p.runPhase += dt * 0.8;
      p.celebrate = Math.max(0, p.celebrate - dt);
    }
    return;
  }
  if (state.phase === 'kickoff') {
    state.phaseT -= dt;
    if (state.phaseT <= 0) beginPlay(state);
    return;
  }

  state.aiT -= dt;
  if (state.aiT <= 0) {
    state.aiT = 0.12;
    updateAI(state);
  }

  if (state.phase === 'play' || state.phase === 'golden') {
    if (state.phase === 'play') {
      state.clock = Math.max(0, state.clock - dt);
      if (state.clock <= 0) {
        if (state.score[0] === state.score[1]) {
          state.golden = true;
          state.phase = 'golden';
          announce(state, 'GOLDEN GOAL', 'NEXT GOAL WINS', '#ffd166', 2.4);
          state.events.push({ type: 'whistle' });
        } else {
          finishMatch(state);
          return;
        }
      }
    }
    updateControl(state);
  }

  handleControlled(state, input, dt);
  if (state.phase === 'freeKick') {
    const fk = state.freeKick;
    if (fk) {
      fk.timer -= dt;
      const taker = fk.taker;
      if (state.ball.owner && state.ball.owner !== taker && !fk.taken) fk.taken = true;
      if (!fk.taken && state.ball.owner === taker) {
        if (taker.team === 0 && state.controlled === state.players.indexOf(taker)) {
          // player takes it; wait
        } else if (fk.timer < 3.4) {
          const goal = { x: ATTACK_X[taker.team], y: FIELD.h / 2 };
          const aim = { x: goal.x, y: goal.y + (state.rand() - 0.5) * 5.6 };
          doShot(state, taker, 0.5 + state.rand() * 0.45, aim);
          fk.taken = true;
        }
      }
      const carrier = state.ball.owner;
      if (fk.taken && (!carrier || carrier.team !== fk.team)) state.phase = state.golden ? 'golden' : 'play';
      if (fk.timer <= 0) state.phase = state.golden ? 'golden' : 'play';
    }
  }

  movePlayers(state, dt);
  moveBall(state, dt);
  if (state.phase !== 'goal') {
    keeperLogic(state, dt);
    ballBodyBlocks(state);
    tryPickup(state);
  }

  // AI actions that were planned this tick.
  for (const p of state.players) {
    if (state.players[state.controlled] === p) continue;
    if (p.stun > 0) continue;
    const b = state.ball;
    if (b.owner === p && p.kickCd <= 0) {
      if (p.ai.shoot) {
        const aim = p.ai.aim || { x: ATTACK_X[p.team], y: FIELD.h / 2 };
        if (state.freeKick && state.freeKick.taker === p) state.freeKick.taken = true;
        doShot(state, p, p.ai.shoot, aim);
        p.ai.shoot = 0;
      } else if (p.ai.pass) {
        doPass(state, p);
        p.ai.pass = false;
      } else if (p.ai.trick) {
        applyTrick(state, p, p.ai.trick);
        p.ai.trick = null;
      }
    }
    if (p.ai.tackle && b.owner && b.owner.team !== p.team) {
      tryTackle(state, p, false);
    }
  }

  if (state.phase === 'goal') {
    state.phaseT -= dt;
    if (state.phaseT <= 0) {
      state.goal = state.goal;
      if (state.score[0] >= MATCH.target || state.score[1] >= MATCH.target || state.golden) {
        finishMatch(state);
      } else {
        const conceded = state.goal ? state.goal.team : 1;
        startKickoff(state, 1 - conceded);
      }
    }
  }
  if (state.phase === 'play') {
    const b = state.ball;
    if (b.owner) state.possession[b.owner.team] += dt;
  }
}

export function finishMatch(state) {
  state.phase = 'fulltime';
  state.clock = 0;
  state.ui.title = false;
  state.charging = false;
  state.banner = { text: '', sub: '', life: 0, max: 1, color: '#fff' };
  state.events.push({ type: 'fulltime' });
  announce(state, 'FULL TIME', '', '#f2fbff', 1.6);
}

export function matchWinner(state) {
  if (state.score[0] === state.score[1]) return -1;
  return state.score[0] > state.score[1] ? 0 : 1;
}
