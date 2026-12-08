// World renderer: shadows, players, ball, FX and the near-side cage wall.
import { FIELD, SCREEN, TEAMS, C, PHYS } from './config.js';
import { clamp, project, depthScale, ellipse, roundRect, text, TAU, mix } from './util.js';
import { getBackdrop, drawFrontWall } from './backdrop.js';
import { drawHud, drawTitle, drawStats, drawFulltime, drawBanner, drawPause, drawGoalBanner } from './hud.js';

export function render(ctx, state) {
  const shake = state.shake;
  const sx = shake ? Math.sin(state.time * 83) * shake * 0.35 : 0;
  const sy = shake ? Math.cos(state.time * 71) * shake * 0.28 : 0;

  ctx.clearRect(0, 0, SCREEN.w, SCREEN.h);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.drawImage(getBackdrop(), 0, 0);

  drawShadows(ctx, state);
  drawTrail(ctx, state);
  drawEntities(ctx, state);
  drawParticles(ctx, state);
  drawAim(ctx, state);
  drawPopups(ctx, state);
  drawFrontWall(ctx);
  ctx.restore();

  if (state.flash > 0) {
    const g = ctx.createRadialGradient(640, 380, 60, 640, 380, 700);
    g.addColorStop(0, `rgba(200,250,255,${0.22 * state.flash})`);
    g.addColorStop(1, `rgba(120,220,255,0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SCREEN.w, SCREEN.h);
  }

  if (!state.ui.title && !state.ui.stats && state.phase !== 'fulltime') {
    drawHud(ctx, state);
    drawBanner(ctx, state);
  }
  if (state.phase === 'goal' && state.goal) drawGoalBanner(ctx, state);
  if (state.ui.title) drawTitle(ctx, state);
  if (state.ui.stats) drawStats(ctx, state);
  if (state.phase === 'fulltime') drawFulltime(ctx, state);
  if (state.ui.paused) drawPause(ctx, state);
}

function drawShadows(ctx, state) {
  for (const p of state.players) {
    const b = project(p.x, p.y);
    const s = depthScale(p.y);
    const lift = p.celebrate > 0 ? Math.abs(Math.sin(p.celebrate * 9)) * 3 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ellipse(ctx, b.x, b.y + 1, 12 * s, 4.6 * s);
    ctx.fill();
    if (lift > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ellipse(ctx, b.x, b.y + 1, (12 + lift * 2) * s, (4.6 + lift) * s);
      ctx.fill();
    }
  }
  const b = state.ball;
  const sh = project(b.x, b.y);
  const k = clamp(1 - (b.z - PHYS.ballR) / 4, 0.25, 1);
  ctx.fillStyle = `rgba(0,0,0,${0.3 * k})`;
  ellipse(ctx, sh.x, sh.y + 1, 5.6 * k + 1, 2.4 * k + 0.4);
  ctx.fill();
}

function drawTrail(ctx, state) {
  const tr = state.ball.trail;
  if (tr.length < 2) return;
  const col = state.ball.lastTouch ? TEAMS[state.ball.lastTouch.team].primary : '#ffffff';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < tr.length; i++) {
    const q = tr[i];
    const p = project(q.x, q.y, q.z);
    const t = (i + 1) / tr.length;
    ctx.globalAlpha = 0.05 + t * 0.3;
    ctx.fillStyle = i > tr.length - 4 ? '#ffffff' : col;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.4 + t * 4.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawEntities(ctx, state) {
  const items = state.players.map((p) => ({ y: p.y, kind: 'p', p }));
  items.push({ y: state.ball.y, kind: 'b' });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (it.kind === 'p') drawPlayer(ctx, it.p, state);
    else drawBall(ctx, state);
  }
}

function drawPlayer(ctx, p, state) {
  const t = TEAMS[p.team];
  const base = project(p.x, p.y);
  const s = depthScale(p.y);
  const isGK = p.role === 'gk';
  const controlled = state.players[state.controlled] === p;
  const jersey = isGK ? t.jerseyAlt : t.jersey;
  const shorts = isGK ? '#0b1018' : t.shorts;
  const skin = t.skin;
  const pose = p.poseT > 0 ? p.pose : p.stun > 0 ? 'stumble' : p.pose;
  const dir = Math.cos(p.facing) >= 0 ? 1 : -1;
  const run = pose === 'run' || Math.hypot(p.vx, p.vy) > 2.5;
  const stride = run ? Math.sin(p.runPhase * 1.9) : 0;

  if (controlled) {
    const ring = mix(TEAMS[0].primary, '#ffffff', 0.25);
    ctx.save();
    ctx.strokeStyle = ring;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.75 + Math.sin(state.time * 5) * 0.15;
    ellipse(ctx, base.x, base.y + 2, 17 * s, 7 * s);
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.moveTo(base.x - 6, base.y - 79 * s);
    ctx.lineTo(base.x + 6, base.y - 79 * s);
    ctx.lineTo(base.x, base.y - 71 * s);
    ctx.closePath();
    ctx.fill();
    if (p.name && !state.charging) {
      ctx.globalAlpha = 1;
      text(ctx, p.name.toUpperCase(), base.x, base.y - 86 * s, 10, '#eaffff', { align: 'center', weight: 800, track: 1.6, shadow: 6, shadowColor: 'rgba(0,0,0,0.9)' });
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(base.x, base.y);
  if (p.celebrate > 0) ctx.translate(0, -Math.abs(Math.sin(p.celebrate * 8)) * 5 * s);
  if (p.pose === 'dive' && p.poseT > 0) {
    const d = p.poseDir || 1;
    ctx.translate(0, -19 * s);
    ctx.rotate(d * 1.2);
    ctx.translate(0, 19 * s);
  } else if (pose === 'stumble') {
    ctx.rotate(-dir * 0.28);
  } else if (pose === 'tackle') {
    ctx.rotate(dir * 0.22);
    ctx.translate(0, 4 * s);
  } else if (pose === 'nutmeg') {
    ctx.translate(0, 3 * s);
  }
  ctx.scale(s, s);

  const H = 58;
  const hipY = -24;
  const chestY = -43;
  const headY = -52;
  const headR = 7.4;

  // legs
  const amp = pose === 'run' ? 9 : 0;
  let lf = { x: -4.6 + stride * amp * 0.7, y: -Math.max(0, stride) * 4 };
  let rf = { x: 4.6 - stride * amp * 0.7, y: -Math.max(0, -stride) * 4 };
  if (pose === 'kick') {
    rf = { x: 15, y: -11 };
    lf = { x: -3, y: 0 };
  } else if (pose === 'tackle') {
    rf = { x: 15, y: -2 };
    lf = { x: -6, y: -1 };
  } else if (pose === 'rainbow') {
    rf = { x: 9, y: -44 };
    lf = { x: -4, y: 0 };
  } else if (pose === 'wall') {
    lf = { x: -5, y: 0 };
    rf = { x: 5, y: 0 };
  } else if (pose === 'nutmeg') {
    lf = { x: -8, y: 0 };
    rf = { x: 8, y: 0 };
  } else if (pose === 'stepover') {
    lf = { x: 1, y: 0 };
    rf = { x: -2, y: -3 };
  }
  if (isGK && pose === 'dive') {
    lf = { x: -4, y: 0 };
    rf = { x: 4, y: 0 };
  }

  // back leg first
  leg(ctx, -2, hipY, lf, shorts, isGK ? '#0d1520' : t.deep, skin, 7);
  leg(ctx, 2, hipY, rf, shorts, isGK ? '#0d1520' : t.deep, skin, 7);

  // torso
  const grad = ctx.createLinearGradient(-10, chestY, 10, hipY);
  grad.addColorStop(0, mix(jersey, '#ffffff', 0.16));
  grad.addColorStop(1, jersey);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-10.5, chestY + 1);
  ctx.quadraticCurveTo(-12, -30, -7.5, hipY + 2);
  ctx.lineTo(7.5, hipY + 2);
  ctx.quadraticCurveTo(12, -30, 10.5, chestY + 1);
  ctx.closePath();
  ctx.fill();
  // shoulder yoke + trim
  ctx.strokeStyle = t.primary;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, chestY + 4);
  ctx.lineTo(10, chestY + 4);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = t.primary;
  ctx.fillRect(-1.1, chestY + 4, 2.2, 18);
  ctx.globalAlpha = 1;
  // number
  text(ctx, String(p.num), 0, -32, 9, isGK ? t.primary : '#ffffff', { align: 'center', weight: 900 });

  // shorts
  ctx.fillStyle = shorts;
  ctx.beginPath();
  ctx.moveTo(-8, hipY + 1);
  ctx.lineTo(8, hipY + 1);
  ctx.lineTo(7.5, hipY + 8);
  ctx.lineTo(1, hipY + 8);
  ctx.lineTo(0, hipY + 5);
  ctx.lineTo(-1, hipY + 8);
  ctx.lineTo(-7.5, hipY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = t.primary;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-7.8, hipY + 1);
  ctx.lineTo(7.8, hipY + 1);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // arms
  const swing = run ? stride * 5 : 0;
  let la = { x: -11, y: -27 + swing };
  let ra = { x: 11, y: -27 - swing };
  if (pose === 'celebrate') {
    la = { x: -13, y: -58 };
    ra = { x: 13, y: -58 };
  } else if (isGK && pose === 'dive') {
    la = { x: -6, y: -63 };
    ra = { x: 6, y: -63 };
  } else if (pose === 'wall') {
    la = { x: -4, y: -38 };
    ra = { x: 4, y: -38 };
  } else if (pose === 'block') {
    la = { x: -7, y: -60 };
    ra = { x: 7, y: -60 };
  } else if (pose === 'kick') {
    la = { x: -15, y: -40 };
    ra = { x: 12, y: -35 };
  } else if (pose === 'tackle') {
    la = { x: -14, y: -35 };
    ra = { x: 10, y: -20 };
  } else if (pose === 'rainbow') {
    la = { x: -14, y: -52 };
    ra = { x: 8, y: -30 };
  }
  arm(ctx, -8.5, chestY + 5, la, jersey, skin, 5.2, isGK);
  arm(ctx, 8.5, chestY + 5, ra, jersey, skin, 5.2, isGK);

  // head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(dir * 1.6, headY, headR, 0, TAU);
  ctx.fill();
  // hair
  ctx.fillStyle = t.hair;
  ctx.beginPath();
  ctx.arc(dir * 1.6, headY - 1.6, headR - 0.4, Math.PI * 0.92, Math.PI * 2.02);
  ctx.fill();
  // neon headband
  ctx.strokeStyle = t.primary;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(dir * 1.6, headY, headR - 1.2, Math.PI * 0.05, Math.PI * 0.95);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // eye glint
  ctx.fillStyle = 'rgba(10,12,18,0.85)';
  ctx.fillRect(dir * 1.6 + dir * 3.2, headY + 0.4, 1.6, 1.6);

  ctx.restore();
}

function leg(ctx, hx, hy, foot, shortCol, sockCol, skin, w) {
  const kneeX = (hx + foot.x) / 2 + 2.2;
  const kneeY = (hy + foot.y) / 2 - 1.2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = shortCol;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(kneeX, kneeY);
  ctx.stroke();
  ctx.strokeStyle = sockCol;
  ctx.lineWidth = w - 1.6;
  ctx.beginPath();
  ctx.moveTo(kneeX, kneeY);
  ctx.lineTo(foot.x, foot.y - 1.4);
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo((kneeX + foot.x) / 2 + 1, (kneeY + foot.y) / 2);
  ctx.lineTo(foot.x, foot.y - 1.8);
  ctx.stroke();
  ctx.fillStyle = '#f2f8ff';
  ctx.beginPath();
  ctx.ellipse(foot.x + 1, foot.y - 0.6, 4.2, 2.3, 0, 0, TAU);
  ctx.fill();
}

function arm(ctx, sx, sy, hand, sleeve, skin, w, glove) {
  const ex = (sx + hand.x) / 2 + (sx < 0 ? -1.6 : 1.6);
  const ey = (sy + hand.y) / 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = sleeve;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = w - 1.6;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();
  ctx.fillStyle = glove ? '#e8f6ff' : skin;
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, glove ? 3.4 : 2.3, 0, TAU);
  ctx.fill();
  if (glove) {
    ctx.strokeStyle = '#ff8a2b';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  const p = project(b.x, b.y, b.z);
  const s = depthScale(b.y);
  const r = 5.6 * s;
  ctx.save();
  const g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.4, 0.5, p.x, p.y, r * 1.5);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#dff6ff');
  g.addColorStop(1, '#7fb8c8');
  ctx.shadowColor = 'rgba(180,245,255,0.8)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  // seams
  const rot = state.time * 1.6 + b.spin;
  ctx.strokeStyle = 'rgba(16,30,40,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 0.92, r * 0.5, rot, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 0.5, r * 0.9, -rot * 0.7, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(12,22,30,0.55)';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(rot) * r * 0.4, p.y + Math.sin(rot) * r * 0.35, 1.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of state.particles) {
    const p = project(pt.x, pt.y, pt.z);
    const a = clamp(pt.life / pt.max, 0, 1);
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = pt.color;
    ctx.shadowColor = pt.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(p.x - pt.size / 2, p.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.restore();
}

function drawAim(ctx, state) {
  const p = state.players[state.controlled];
  const b = state.ball;
  if (!p || b.owner !== p || p.role === 'gk') return;
  const aim = p.aim || { x: p.team === 0 ? FIELD.w : 0, y: FIELD.h / 2 };
  const a = project(b.x, b.y, b.z);
  const ground = project(aim.x, aim.y, 0);
  const isFK = state.freeKick && state.freeKick.taker === p;
  const col = TEAMS[p.team].primary;
  ctx.save();
  ctx.strokeStyle = isFK ? '#ffffff' : col;
  ctx.globalAlpha = isFK ? 0.85 : 0.55;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  if (isFK) {
    const lift = project(aim.x, aim.y, 2.6);
    const cx = (a.x + ground.x) / 2;
    const cy = Math.min(a.y, lift.y) - 34;
    ctx.quadraticCurveTo(cx, cy, ground.x, ground.y);
  } else {
    ctx.lineTo(ground.x, ground.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // reticle
  const g2 = project(aim.x, aim.y, 0.9);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = isFK ? '#ffffff' : col;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(g2.x, g2.y, 7 + Math.sin(state.time * 6) * 1.4, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(g2.x - 12, g2.y);
  ctx.lineTo(g2.x - 4, g2.y);
  ctx.moveTo(g2.x + 4, g2.y);
  ctx.lineTo(g2.x + 12, g2.y);
  ctx.moveTo(g2.x, g2.y - 11);
  ctx.lineTo(g2.x, g2.y - 4);
  ctx.stroke();
  ctx.restore();

  if (state.charging) {
    const head = project(p.x, p.y, 2.1);
    const w = 74;
    const x = head.x - w / 2;
    const y = head.y - 12;
    ctx.save();
    ctx.fillStyle = 'rgba(3,8,14,0.82)';
    roundRect(ctx, x - 4, y - 4, w + 8, 17, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#7ef4ff');
    g.addColorStop(0.55, '#ffffff');
    g.addColorStop(1, '#ff8a2b');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w * state.charge, 9);
    ctx.globalAlpha = 0.9;
    text(ctx, `POWER ${Math.round(state.charge * 100)}%`, head.x, y - 10, 9, '#eaffff', { align: 'center', weight: 800, track: 1.2 });
    ctx.restore();
  }
}

function drawPopups(ctx, state) {
  for (const p of state.popups) {
    const t = clamp(p.life / p.max, 0, 1);
    const pos = project(p.x, p.y, p.z);
    const pop = 1 + (1 - t) * 0.08;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(pop, pop);
    ctx.globalAlpha = Math.min(1, t * 3.4);
    ctx.textAlign = 'center';
    const size = p.size || 42;
    ctx.font = `900 ${size}px "Arial Narrow", "Segoe UI", Arial, sans-serif`;
    ctx.letterSpacing = `${Math.round(size * 0.06)}px`;
    ctx.lineWidth = Math.max(3, size * 0.11);
    ctx.strokeStyle = 'rgba(3,7,12,0.9)';
    ctx.lineJoin = 'round';
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 18;
    ctx.fillText(p.text, 0, 0);
    ctx.shadowBlur = 0;
    if (p.sub) {
      ctx.font = `800 ${Math.max(10, size * 0.28)}px "Arial Narrow", "Segoe UI", Arial, sans-serif`;
      ctx.fillStyle = p.color;
      ctx.fillText(p.sub, 0, size * 0.32);
    }
    ctx.restore();
  }
}
