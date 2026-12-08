// Broadcast HUD, title card, stats tab, goal banner and full-time card.
import { MATCH, TEAMS, C, SCREEN, STRINGS } from './config.js';
import { clamp, formatClock, roundRect, text, TAU, ellipse } from './util.js';

const FONT = '"Arial Narrow", "Segoe UI", Arial, sans-serif';
const MONO = '"Courier New", monospace';

export function drawHud(ctx, state) {
  scoreboard(ctx, state);
  playerCard(ctx, state);
  trickChips(ctx, state);
  controlsHint(ctx, state);
  freeKickTag(ctx, state);
}

function panel(ctx, x, y, w, h, r = 8, a = 0.86) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(9,15,26,${a})`);
  g.addColorStop(1, `rgba(4,8,15,${a})`);
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,220,250,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function scoreboard(ctx, state) {
  const x = 300;
  const y = 14;
  const w = 680;
  const h = 112;
  ctx.save();
  panel(ctx, x, y, w, h, 10, 0.9);
  // top light
  const tg = ctx.createLinearGradient(x, 0, x + w, 0);
  tg.addColorStop(0, 'rgba(46,230,255,0)');
  tg.addColorStop(0.18, TEAMS[0].primary);
  tg.addColorStop(0.5, 'rgba(230,250,255,0.9)');
  tg.addColorStop(0.82, TEAMS[1].primary);
  tg.addColorStop(1, 'rgba(255,138,43,0)');
  ctx.fillStyle = tg;
  ctx.fillRect(x + 14, y + 1, w - 28, 1.5);

  text(ctx, 'THE CAGE CUP FINAL', 640, y + 20, 9, 'rgba(190,225,245,0.7)', { align: 'center', weight: 800, track: 4 });

  // teams
  for (const side of [0, 1]) {
    const t = TEAMS[side];
    const left = side === 0;
    const bx = left ? x + 26 : x + w - 26;
    const al = left ? 'left' : 'right';
    text(ctx, t.name, bx, y + 38, 17, t.primary, { align: al, weight: 900, track: 2.2 });
    ctx.save();
    ctx.font = `900 78px ${FONT}`;
    ctx.textAlign = al;
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = t.primary;
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f4fdff';
    ctx.fillText(String(state.score[side]), bx, y + 100);
    ctx.restore();
    // goal pips
    for (let i = 0; i < MATCH.target; i++) {
      const px = left ? bx + 4 + i * 13 : bx - 4 - i * 13;
      ctx.fillStyle = i < state.score[side] ? t.primary : 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(px, y + 107, 2.6, 0, TAU);
      ctx.fill();
    }
  }
  // dividers
  ctx.strokeStyle = 'rgba(160,220,250,0.18)';
  ctx.beginPath();
  ctx.moveTo(x + 205, y + 24);
  ctx.lineTo(x + 205, y + h - 12);
  ctx.moveTo(x + w - 205, y + 24);
  ctx.lineTo(x + w - 205, y + h - 12);
  ctx.stroke();

  // clock
  text(ctx, formatClock(state.clock), 640, y + 68, 40, '#ffffff', { align: 'center', weight: 700, mono: true });
  const label = state.golden ? 'GOLDEN GOAL' : state.phase === 'freeKick' ? 'FREE KICK' : STRINGS.firstTo;
  text(ctx, label, 640, y + 90, 9, state.golden ? C.gold : 'rgba(190,225,245,0.7)', { align: 'center', weight: 800, track: 2.4 });
  if (state.phase === 'goal' && state.goal) {
    ctx.globalAlpha = 0.9;
    text(ctx, '+ GOAL', 640, y + 104, 10, TEAMS[state.goal.team].primary, { align: 'center', weight: 900, track: 2 });
  }
  ctx.restore();
}

function playerCard(ctx, state) {
  const p = state.players[state.controlled];
  if (!p) return;
  const t = TEAMS[p.team];
  const x = 24;
  const y = 628;
  const w = 300;
  const h = 68;
  ctx.save();
  panel(ctx, x, y, w, h, 8, 0.82);
  ctx.fillStyle = t.primary;
  ctx.fillRect(x + 1, y + 12, 3, h - 24);
  text(ctx, `${p.name.toUpperCase()}`, x + 16, y + 24, 13, '#f2fbff', { weight: 900, track: 1.2 });
  text(ctx, `#${p.num}  ${p.role === 'gk' ? 'KEEPER' : 'OUTFIELD'}`, x + w - 14, y + 24, 9, t.primary, { align: 'right', weight: 800, track: 1.6 });
  text(ctx, 'STAMINA', x + 16, y + 40, 8, 'rgba(190,225,245,0.65)', { weight: 800, track: 1.8 });
  const bw = 196;
  const by = y + 46;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x + 16, by, bw, 7, 3.5);
  ctx.fill();
  const st = p.stamina / 100;
  const sg = ctx.createLinearGradient(x + 16, 0, x + 16 + bw, 0);
  sg.addColorStop(0, st < 0.3 ? '#ff3b5c' : '#2ee6ff');
  sg.addColorStop(1, st < 0.3 ? '#ff8a2b' : '#9df6ff');
  ctx.fillStyle = sg;
  roundRect(ctx, x + 16, by, Math.max(2, bw * st), 7, 3.5);
  ctx.fill();
  text(ctx, 'SHIFT', x + 224, y + 54, 8, 'rgba(255,255,255,0.5)', { weight: 800, track: 1.4 });
  text(ctx, 'SPRINT', x + 260, y + 54, 8, 'rgba(255,255,255,0.35)', { weight: 700, track: 1.2 });
  if (state.freeKick && state.freeKick.taker === p) {
    text(ctx, 'YOUR FREE KICK', x + 16, y + 64, 8, '#ffd166', { weight: 900, track: 1.6 });
  }
  ctx.restore();
}

function trickChips(ctx, state) {
  const p = state.players[state.controlled];
  if (!p) return;
  const chips = [
    ['Q', 'RAINBOW', p.trickCd?.rainbow ?? 0, 5.2],
    ['E', 'NUTMEG', p.trickCd?.nutmeg ?? 0, 3.4],
    ['R', 'STEP-OVER', p.trickCd?.stepover ?? 0, 2.5],
  ];
  const w = 104;
  const h = 60;
  const x0 = SCREEN.w - 24 - (w * 3 + 12 * 2);
  const y = 632;
  ctx.save();
  chips.forEach(([key, name, cd, max], i) => {
    const x = x0 + i * (w + 12);
    panel(ctx, x, y, w, h, 7, 0.82);
    const ready = cd <= 0.001;
    ctx.fillStyle = ready ? 'rgba(46,230,255,0.14)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 6, y + 6, 20, 20, 4);
    ctx.fill();
    ctx.strokeStyle = ready ? 'rgba(46,230,255,0.6)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, key, x + 16, y + 21, 12, ready ? '#bff7ff' : 'rgba(255,255,255,0.4)', { align: 'center', weight: 900 });
    text(ctx, name, x + 32, y + 20, 9, ready ? '#e8fbff' : 'rgba(220,235,245,0.45)', { weight: 900, track: 0.6 });
    text(ctx, ready ? 'READY' : 'COOLDOWN', x + 9, y + 42, 7, ready ? 'rgba(140,250,255,0.85)' : 'rgba(255,255,255,0.35)', { weight: 800, track: 1.2 });
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x + 8, y + h - 10, w - 16, 3);
    if (!ready) {
      ctx.fillStyle = TEAMS[0].primary;
      ctx.fillRect(x + 8, y + h - 10, (w - 16) * (1 - cd / max), 3);
    } else {
      ctx.fillStyle = TEAMS[0].primary;
      ctx.fillRect(x + 8, y + h - 10, w - 16, 3);
    }
  });
  ctx.restore();
}

function controlsHint(ctx, state) {
  ctx.save();
  ctx.globalAlpha = 0.72;
  text(ctx, 'WASD MOVE   •   MOUSE AIM   •   HOLD LMB POWER SHOT   •   SPACE PASS   •   TAB STATS   •   P PAUSE', 640, 710, 9, '#cfefff', { align: 'center', weight: 700, track: 1.2 });
  ctx.restore();
  if (state.ui.muted) text(ctx, 'MUTED', 24, 712, 8, 'rgba(255,255,255,0.4)', { weight: 800, track: 2 });
}

function freeKickTag(ctx, state) {
  const fk = state.freeKick;
  if (!fk || state.phase !== 'freeKick' || state.ui.stats) return;
  const t = TEAMS[fk.team];
  const w = 240;
  const x = 640 - w / 2;
  const y = 608;
  ctx.save();
  panel(ctx, x, y, w, 26, 5, 0.9);
  ctx.strokeStyle = t.primary;
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, 26, 5);
  ctx.stroke();
  text(ctx, 'FREE KICK', x + 14, y + 17, 10, t.primary, { weight: 900, track: 2 });
  text(ctx, `${t.name}  •  DIRECT`, x + w - 14, y + 17, 8, '#dff6ff', { align: 'right', weight: 800, track: 1.4 });
  ctx.restore();
}

export function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b || b.life <= 0 || state.phase === 'goal' || state.phase === 'fulltime') return;
  const t = 1 - clamp(b.life / b.max, 0, 1);
  const a = b.life > 0.25 ? 1 : clamp(b.life / 0.25, 0, 1);
  const w = 420;
  const x = 640 - w / 2;
  const y = 224;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(4,9,18,0.78)';
  ctx.fillRect(x, y, w, 46);
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.moveTo(x, y + 46);
  ctx.lineTo(x + w, y + 46);
  ctx.stroke();
  ctx.globalAlpha = a * 0.7;
  ctx.fillStyle = b.color;
  ctx.fillRect(x + w / 2 - 22, y, 44, 1.4);
  ctx.globalAlpha = a;
  text(ctx, b.text, 640, y + 27, 20, b.color, { align: 'center', weight: 900, track: 3.4 });
  if (b.sub) text(ctx, b.sub, 640, y + 40, 8, 'rgba(230,248,255,0.8)', { align: 'center', weight: 800, track: 1.8 });
  ctx.restore();
}

export function drawGoalBanner(ctx, state) {
  const g = state.goal;
  if (!g) return;
  const t = 1 - clamp(state.phaseT / 2.5, 0, 1);
  const pop = 0.9 + 0.1 * clamp(t * 6, 0, 1) + (1 - clamp(t * 6, 0, 1)) * 0.22;
  const tp = TEAMS[g.team];
  ctx.save();
  const grd = ctx.createLinearGradient(0, 276, 0, 444);
  grd.addColorStop(0, 'rgba(3,7,14,0)');
  grd.addColorStop(0.22, 'rgba(3,7,14,0.8)');
  grd.addColorStop(0.78, 'rgba(3,7,14,0.8)');
  grd.addColorStop(1, 'rgba(3,7,14,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 276, SCREEN.w, 168);
  ctx.translate(640, 352);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.font = `900 100px ${FONT}`;
  ctx.letterSpacing = '10px';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(3,7,12,0.9)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = tp.primary;
  ctx.shadowBlur = 28;
  ctx.fillText('GOAL!', 0, 0);
  ctx.shadowBlur = 0;
  ctx.letterSpacing = '0px';
  ctx.font = `900 15px ${FONT}`;
  ctx.fillStyle = tp.primary;
  ctx.fillText(`${tp.name}  •  ${g.golden ? 'GOLDEN GOAL' : formatClock(g.clock + 0.001)}`, 0, 30);
  ctx.font = `900 26px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${g.scorer.toUpperCase()}  #${g.num}`, 0, 58);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.save();
  const top = ctx.createLinearGradient(0, 0, 0, 300);
  top.addColorStop(0, 'rgba(3,6,12,0.78)');
  top.addColorStop(1, 'rgba(3,6,12,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, SCREEN.w, 300);
  const bot = ctx.createLinearGradient(0, 420, 0, 720);
  bot.addColorStop(0, 'rgba(3,6,12,0)');
  bot.addColorStop(1, 'rgba(3,6,12,0.86)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, 420, SCREEN.w, 300);

  ctx.save();
  ctx.globalAlpha = 0.08;
  text(ctx, '3v3', 640, 430, 300, '#dff9ff', { align: 'center', weight: 900, track: 10 });
  ctx.restore();

  text(ctx, 'THE CAGE CUP FINAL', 640, 168, 20, '#dff6ff', { align: 'center', weight: 900, track: 8 });
  ctx.strokeStyle = 'rgba(160,230,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(430, 184);
  ctx.lineTo(850, 184);
  ctx.stroke();

  neonTitle(ctx, 'ASHFALL', 260, TEAMS[0].primary, TEAMS[0].soft);
  text(ctx, 'VS', 640, 344, 26, '#ffffff', { align: 'center', weight: 900, track: 6 });
  neonTitle(ctx, 'EMBERLINE', 424, TEAMS[1].primary, TEAMS[1].soft);

  text(ctx, '3v3 STREET CAGE   •   FIRST TO 5   •   3:00   •   GOLDEN GOAL', 640, 486, 13, '#cfe9f5', { align: 'center', weight: 800, track: 2.4 });
  text(ctx, 'ASHFALL', 448, 518, 11, TEAMS[0].primary, { align: 'right', weight: 900, track: 2 });
  text(ctx, 'v', 640, 518, 11, 'rgba(255,255,255,0.6)', { align: 'center', weight: 700 });
  text(ctx, 'EMBERLINE', 832, 518, 11, TEAMS[1].primary, { align: 'left', weight: 900, track: 2 });

  const pulse = 0.65 + Math.sin(state.time * 4) * 0.2;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = 'rgba(4,10,18,0.8)';
  roundRect(ctx, 640 - 150, 552, 300, 44, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,240,255,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, 'PRESS ENTER TO PLAY', 640, 580, 16, '#eaffff', { align: 'center', weight: 900, track: 3 });
  text(ctx, 'WASD MOVE   MOUSE AIM   HOLD LMB SHOOT   SPACE PASS   SHIFT SPRINT   Q/E/R TRICKS   TAB STATS', 640, 632, 10, 'rgba(205,235,248,0.75)', { align: 'center', weight: 700, track: 1.4 });
  text(ctx, 'M — MUTE      P — PAUSE', 640, 652, 9, 'rgba(205,235,248,0.45)', { align: 'center', weight: 700, track: 1.6 });
  ctx.restore();
}

function neonTitle(ctx, str, y, color, soft) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 78px ${FONT}`;
  ctx.letterSpacing = '12px';
  const g = ctx.createLinearGradient(0, y - 56, 0, y + 6);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, soft);
  g.addColorStop(1, color);
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(3,7,14,0.85)';
  ctx.strokeText(str, 640, y);
  ctx.fillStyle = g;
  ctx.shadowColor = color;
  ctx.shadowBlur = 26;
  ctx.fillText(str, 640, y);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(640 - ctx.measureText(str).width / 2, y + 10);
  ctx.lineTo(640 + ctx.measureText(str).width / 2, y + 10);
  ctx.stroke();
  ctx.restore();
}

export function drawStats(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,7,13,0.82)';
  ctx.fillRect(0, 0, SCREEN.w, SCREEN.h);
  const x = 196;
  const y = 108;
  const w = 888;
  const h = 504;
  panel(ctx, x, y, w, h, 10, 0.97);
  ctx.strokeStyle = 'rgba(150,230,255,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 8);
  ctx.stroke();

  text(ctx, 'MATCH STATS', x + 28, y + 32, 11, 'rgba(180,225,245,0.8)', { weight: 900, track: 4 });
  text(ctx, 'TAB TO CLOSE', x + w - 28, y + 32, 9, 'rgba(180,225,245,0.55)', { align: 'right', weight: 800, track: 2 });

  // headline score
  ctx.textAlign = 'center';
  ctx.font = `900 74px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = TEAMS[0].primary;
  ctx.shadowBlur = 14;
  ctx.fillText(String(state.score[0]), 560, y + 82);
  ctx.shadowColor = TEAMS[1].primary;
  ctx.fillText(String(state.score[1]), 720, y + 82);
  ctx.shadowBlur = 0;
  text(ctx, '—', 640, y + 74, 40, 'rgba(220,240,250,0.5)', { align: 'center', weight: 300 });
  text(ctx, `${TEAMS[0].name}`, 460, y + 100, 11, TEAMS[0].primary, { align: 'right', weight: 900, track: 2 });
  text(ctx, `${TEAMS[1].name}`, 820, y + 100, 11, TEAMS[1].primary, { align: 'left', weight: 900, track: 2 });
  text(ctx, formatClock(state.clock), 640, y + 124, 13, '#dff6ff', { align: 'center', weight: 800, mono: true, track: 1 });

  // left: goal timeline
  const gx = x + 28;
  const gy = y + 168;
  text(ctx, 'GOALS', gx, gy, 10, 'rgba(180,225,245,0.75)', { weight: 900, track: 3 });
  const goals = state.scorers.slice().sort((a, b) => b.clock - a.clock);
  goals.forEach((g, i) => {
    const yy = gy + 22 + i * 24;
    const t = TEAMS[g.team];
    ctx.fillStyle = t.primary;
    ctx.fillRect(gx, yy - 10, 2.4, 15);
    text(ctx, g.label, gx + 10, yy, 10, 'rgba(210,240,250,0.7)', { weight: 700, mono: true });
    text(ctx, g.name.toUpperCase(), gx + 52, yy, 11, '#f0fbff', { weight: 900, track: 0.8 });
    text(ctx, `#${g.num}`, gx + 244, yy, 9, t.primary, { align: 'right', weight: 800 });
  });
  if (!goals.length) text(ctx, 'NO GOALS YET', gx + 10, gy + 26, 10, 'rgba(255,255,255,0.35)', { weight: 800, track: 2 });

  // middle: stat bars
  const sx = x + 318;
  const sw = 230;
  const sy0 = gy + 4;
  const rows = [
    ['SHOTS', state.stats.shots[0], state.stats.shots[1]],
    ['ON TARGET', state.stats.onTarget[0], state.stats.onTarget[1]],
    ['SAVES', state.stats.saves[0], state.stats.saves[1]],
    ['FOULS', state.stats.fouls[0], state.stats.fouls[1]],
    ['TRICKS', Math.round(state.stats.tricks / 2), Math.ceil(state.stats.tricks / 2)],
    ['POSSESSION', Math.round(poss(state, 0)), Math.round(poss(state, 1))],
  ];
  rows.forEach(([label, a, b], i) => {
    const yy = sy0 + 20 + i * 46;
    text(ctx, String(a), sx, yy, 15, '#ffffff', { weight: 900, align: 'left' });
    text(ctx, String(label), sx + sw / 2, yy, 9, 'rgba(190,225,240,0.65)', { align: 'center', weight: 800, track: 2 });
    text(ctx, String(b), sx + sw, yy, 15, '#ffffff', { weight: 900, align: 'right' });
    const total = Math.max(1, a + b);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(sx, yy + 6, sw, 4);
    ctx.fillStyle = TEAMS[0].primary;
    ctx.fillRect(sx, yy + 6, (sw * a) / total, 4);
    ctx.fillStyle = TEAMS[1].primary;
    ctx.fillRect(sx + (sw * a) / total, yy + 6, (sw * b) / total, 4);
  });

  // right: shot map
  const mx = x + 590;
  const my = gy + 4;
  shotMap(ctx, state, mx, my, 270, 176);

  // footer
  text(ctx, `${TEAMS[0].name} ${state.stats.shots[0]} SHOTS  •  ${state.stats.onTarget[0]} ON TARGET  •  ${state.stats.tricks} TRICKS`, x + 28, y + h - 24, 9, 'rgba(190,230,245,0.6)', { weight: 800, track: 1.4 });
  text(ctx, `CAGE CUP FINAL  •  FIRST TO 5  •  3v3`, x + w - 28, y + h - 24, 9, 'rgba(190,230,245,0.5)', { align: 'right', weight: 800, track: 1.4 });
  ctx.restore();
}

function poss(state, team) {
  const t = state.possession[0] + state.possession[1];
  if (t <= 0) return team === 0 ? 50 : 50;
  return (state.possession[team] / t) * 100;
}

function shotMap(ctx, state, x, y, w, h) {
  text(ctx, 'SHOT MAP', x, y + 12, 10, 'rgba(180,225,245,0.75)', { weight: 900, track: 3 });
  const fy = y + 26;
  const fh = 96;
  ctx.fillStyle = 'rgba(6,12,22,0.85)';
  ctx.fillRect(x, fy, w, fh);
  ctx.strokeStyle = 'rgba(170,230,250,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, fy, w, fh);
  // net
  ctx.strokeStyle = 'rgba(180,235,255,0.10)';
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(x + (w * i) / 8, fy);
    ctx.lineTo(x + (w * i) / 8, fy + fh);
    ctx.stroke();
  }
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(x, fy + (fh * i) / 5);
    ctx.lineTo(x + w, fy + (fh * i) / 5);
    ctx.stroke();
  }
  // frame
  ctx.strokeStyle = 'rgba(230,250,255,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 2, fy - 2, w + 4, fh + 4);
  // points
  for (const s of state.shotMap) {
    const px = x + s.u * w;
    const py = fy + (1 - s.v) * fh;
    const col = TEAMS[s.team].primary;
    ctx.fillStyle = col;
    ctx.globalAlpha = s.goal ? 1 : 0.7;
    ctx.beginPath();
    ctx.arc(clamp(px, x + 3, x + w - 3), clamp(py, fy + 3, fy + fh - 3), s.goal ? 4.4 : 3, 0, TAU);
    ctx.fill();
    if (s.goal) {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(clamp(px, x + 3, x + w - 3), clamp(py, fy + 3, fy + fh - 3), 7, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(clamp(px, x + 3, x + w - 3), clamp(py, fy + 3, fy + fh - 3), 1.4, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  text(ctx, 'GOAL FRAME  •  9 m', x + w / 2, fy + fh + 14, 8, 'rgba(200,235,250,0.5)', { align: 'center', weight: 700, track: 1.4 });
  // legend: one team per row, explanation underneath
  for (const side of [0, 1]) {
    const t = TEAMS[side];
    const ly = fy + fh + 30 + side * 16;
    ctx.fillStyle = t.primary;
    ctx.beginPath();
    ctx.arc(x + 5, ly - 3, 3.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + 22, ly - 3, 3.2, 0, TAU);
    ctx.stroke();
    text(ctx, `${t.name} ${state.stats.shots[side]}`, x + 30, ly, 8, 'rgba(225,245,255,0.8)', { weight: 800, track: 1 });
  }
  text(ctx, 'RING = GOAL   •   DOT = ATTEMPT', x + w / 2, fy + fh + 64, 7, 'rgba(200,235,250,0.4)', { align: 'center', weight: 700, track: 1 });
}

export function drawFulltime(ctx, state) {
  const win = state.score[0] === state.score[1] ? -1 : state.score[0] > state.score[1] ? 0 : 1;
  ctx.save();
  ctx.fillStyle = 'rgba(3,6,12,0.92)';
  ctx.fillRect(0, 0, SCREEN.w, SCREEN.h);
  const g = ctx.createRadialGradient(640, 330, 40, 640, 360, 680);
  g.addColorStop(0, 'rgba(24,60,84,0.4)');
  g.addColorStop(1, 'rgba(3,6,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SCREEN.w, SCREEN.h);

  text(ctx, 'THE CAGE CUP FINAL', 640, 96, 13, 'rgba(190,228,245,0.75)', { align: 'center', weight: 900, track: 6 });
  text(ctx, 'FULL TIME', 640, 136, 26, '#ffffff', { align: 'center', weight: 900, track: 8 });
  const golden = state.scorers.some((s) => s.golden);
  text(ctx, golden ? 'GOLDEN GOAL — NEXT GOAL WINS' : '3v3 STREET CAGE', 640, 158, 9, golden ? C.gold : 'rgba(190,228,245,0.6)', { align: 'center', weight: 800, track: 3 });

  const big = 188;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 ${big}px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(2,5,10,0.9)';
  const scoreY = 348;
  for (const [x, val, col] of [[452, state.score[0], TEAMS[0].primary], [828, state.score[1], TEAMS[1].primary]]) {
    ctx.strokeText(String(val), x, scoreY);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = col;
    ctx.shadowBlur = 34;
    ctx.fillText(String(val), x, scoreY);
    ctx.shadowBlur = 0;
  }
  ctx.font = `300 ${big * 0.62}px ${FONT}`;
  ctx.fillStyle = 'rgba(220,240,250,0.55)';
  ctx.fillText('—', 640, scoreY - 8);

  text(ctx, TEAMS[0].name, 452, scoreY + 40, 22, TEAMS[0].primary, { align: 'center', weight: 900, track: 4 });
  text(ctx, TEAMS[1].name, 828, scoreY + 40, 22, TEAMS[1].primary, { align: 'center', weight: 900, track: 4 });
  if (win >= 0) {
    text(ctx, `${TEAMS[win].name} WIN THE CAGE CUP`, 640, scoreY + 88, 17, C.gold, { align: 'center', weight: 900, track: 4, shadow: 14, shadowColor: 'rgba(255,209,102,0.7)' });
  }

  const last = state.scorers[state.scorers.length - 1];
  if (last && last.golden) {
    text(ctx, `GOLDEN GOAL — ${last.name.toUpperCase()} #${last.num}  •  0:04`, 640, scoreY + 116, 13, '#ffe3a3', { align: 'center', weight: 800, track: 1.6 });
  } else {
    text(ctx, `${TEAMS[0].name} ${state.stats.shots[0]} SHOTS  •  ${state.stats.tricks} TRICKS  •  ${TEAMS[1].name} ${state.stats.shots[1]} SHOTS`, 640, scoreY + 116, 11, 'rgba(200,232,248,0.65)', { align: 'center', weight: 800, track: 1.4 });
  }

  // scorers two columns, mirrored so times never sit under names
  const left = state.scorers.filter((s) => s.team === 0);
  const right = state.scorers.filter((s) => s.team === 1);
  const sy = 508;
  text(ctx, 'ASHFALL GOALS', 470, sy, 9, TEAMS[0].primary, { align: 'right', weight: 900, track: 2.4 });
  text(ctx, 'EMBERLINE GOALS', 810, sy, 9, TEAMS[1].primary, { align: 'left', weight: 900, track: 2.4 });
  left.forEach((s, i) => {
    const y = sy + 20 + i * 19;
    text(ctx, s.golden ? 'GG' : s.label, 332, y, 9, 'rgba(200,235,250,0.55)', { align: 'right', weight: 700, mono: true });
    text(ctx, `${s.name.toUpperCase()}  #${s.num}`, 470, y, 10, '#f0fbff', { align: 'right', weight: 900, track: 0.6 });
  });
  right.forEach((s, i) => {
    const y = sy + 20 + i * 19;
    text(ctx, s.golden ? 'GG' : s.label, 810, y, 9, 'rgba(200,235,250,0.55)', { weight: 700, mono: true });
    text(ctx, `${s.name.toUpperCase()}  #${s.num}`, 850, y, 10, '#f0fbff', { weight: 900, track: 0.6 });
  });

  text(ctx, 'ENTER — REMATCH', 640, 690, 15, '#eaffff', { align: 'center', weight: 900, track: 3 });
  ctx.restore();
}

export function drawPause(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,7,13,0.55)';
  ctx.fillRect(0, 0, SCREEN.w, SCREEN.h);
  panel(ctx, 470, 292, 340, 120, 10, 0.94);
  text(ctx, 'PAUSED', 640, 342, 30, '#ffffff', { align: 'center', weight: 900, track: 8 });
  text(ctx, 'P — RESUME    •    M — MUTE', 640, 374, 10, 'rgba(200,235,250,0.7)', { align: 'center', weight: 800, track: 2 });
  ctx.restore();
}
