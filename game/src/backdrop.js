// Static arena art, painted once into an offscreen canvas.
import { FIELD, SCREEN, TEAMS, C } from './config.js';
import { project, clamp, roundRect, text, ellipse, depthScale } from './util.js';
import { createRandom } from './random.js';

let cached = null;

export function getBackdrop() {
  if (!cached) cached = build();
  return cached;
}

function build() {
  const cv = document.createElement('canvas');
  cv.width = SCREEN.w;
  cv.height = SCREEN.h;
  const ctx = cv.getContext('2d');
  const rnd = createRandom(99);
  sky(ctx, rnd);
  city(ctx, rnd);
  crowd(ctx, rnd);
  towers(ctx);
  backCage(ctx);
  court(ctx, rnd);
  lightPools(ctx);
  goals(ctx);
  endWalls(ctx);
  sign(ctx);
  vignette(ctx);
  return cv;
}

function sky(ctx, rnd) {
  const g = ctx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, '#04030c');
  g.addColorStop(0.45, '#0a0718');
  g.addColorStop(0.8, '#1b0d2c');
  g.addColorStop(1, '#301438');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SCREEN.w, 330);
  for (let i = 0; i < 110; i++) {
    const x = rnd() * SCREEN.w;
    const y = rnd() * 250;
    const a = 0.12 + rnd() * 0.5;
    ctx.fillStyle = `rgba(210,235,255,${a})`;
    ctx.fillRect(x, y, rnd() < 0.15 ? 1.8 : 1.1, 1.1);
  }
  // hazy moon behind the smoke
  const mg = ctx.createRadialGradient(1020, 96, 8, 1020, 96, 90);
  mg.addColorStop(0, 'rgba(255,180,120,0.22)');
  mg.addColorStop(0.5, 'rgba(255,120,80,0.07)');
  mg.addColorStop(1, 'rgba(255,120,80,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(900, 0, 250, 210);
  ctx.fillStyle = 'rgba(255,224,190,0.75)';
  ctx.beginPath();
  ctx.arc(1020, 96, 26, 0, Math.PI * 2);
  ctx.fill();
}

function city(ctx, rnd) {
  // two depth layers of rooftops, drawn before the fence
  for (let layer = 0; layer < 2; layer++) {
    const base = 250 + layer * 8;
    const alpha = layer === 0 ? 0.85 : 1;
    ctx.fillStyle = layer === 0 ? `rgba(9,11,24,${alpha})` : `rgba(5,7,16,${alpha})`;
    let x = -20;
    while (x < SCREEN.w + 20) {
      const w = 36 + rnd() * 90;
      const h = 40 + rnd() * (layer === 0 ? 130 : 100);
      ctx.fillRect(x, base - h, w, h + 40);
      if (layer === 1) {
        // lit windows
        for (let wy = base - h + 8; wy < base - 6; wy += 9) {
          for (let wx = x + 5; wx < x + w - 5; wx += 8) {
            if (rnd() < 0.18) {
              ctx.fillStyle = rnd() < 0.6 ? 'rgba(80,220,255,0.5)' : 'rgba(255,160,80,0.5)';
              ctx.fillRect(wx, wy, 2, 2);
            }
          }
        }
        if (rnd() < 0.35) {
          ctx.fillStyle = 'rgba(255,70,90,0.6)';
          ctx.fillRect(x + w * 0.3, base - h - 4, 2, 2);
        }
      }
      x += w + 6 + rnd() * 16;
    }
  }
  // distant haze
  const hz = ctx.createLinearGradient(0, 150, 0, 290);
  hz.addColorStop(0, 'rgba(60,20,80,0)');
  hz.addColorStop(1, 'rgba(70,26,90,0.35)');
  ctx.fillStyle = hz;
  ctx.fillRect(0, 150, SCREEN.w, 140);
}

function crowd(ctx, rnd) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(96, 150, 1090, 112);
  ctx.clip();
  ctx.fillStyle = 'rgba(3,5,12,0.55)';
  ctx.fillRect(96, 150, 1090, 112);
  for (let i = 0; i < 170; i++) {
    const x = 100 + rnd() * 1080;
    const y = 208 + rnd() * 46;
    const s = 0.6 + rnd() * 0.9;
    ctx.fillStyle = `rgba(6,8,16,${0.7 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 5 * s, y + 3 * s, 10 * s, 14 * s);
    if (rnd() < 0.08) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(46,230,255,0.55)' : 'rgba(255,138,43,0.55)';
      ctx.beginPath();
      ctx.arc(x + 5, y + 9, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function towers(ctx) {
  for (const side of [0, 1]) {
    const x = side === 0 ? 62 : SCREEN.w - 62;
    const dir = side === 0 ? 1 : -1;
    ctx.save();
    ctx.strokeStyle = 'rgba(110,135,160,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 14, 300);
    ctx.lineTo(x - 6, 64);
    ctx.moveTo(x + 16, 300);
    ctx.lineTo(x + 8, 64);
    ctx.stroke();
    // cross bracing
    ctx.strokeStyle = 'rgba(110,135,160,0.25)';
    ctx.lineWidth = 1;
    for (let y = 80; y < 300; y += 26) {
      ctx.beginPath();
      ctx.moveTo(x - 6 + (y - 64) * 0.08, y);
      ctx.lineTo(x + 14 - (y - 64) * 0.06, y + 26);
      ctx.stroke();
    }
    // lamp bank
    ctx.fillStyle = '#101826';
    roundRect(ctx, x - 34 + dir * 22, 48, 62, 26, 4);
    ctx.fill();
    const lx = x - 34 + dir * 22;
    const g = ctx.createRadialGradient(lx + 31, 61, 4, lx + 31, 61, 110);
    g.addColorStop(0, 'rgba(220,250,255,0.5)');
    g.addColorStop(0.3, 'rgba(120,230,255,0.12)');
    g.addColorStop(1, 'rgba(120,230,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 90, 0, 240, 210);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#eaffff';
      ctx.shadowColor = 'rgba(160,245,255,0.95)';
      ctx.shadowBlur = 14;
      ctx.fillRect(lx + 6 + i * 14, 54, 9, 9);
    }
    ctx.restore();
  }
}

function backCage(ctx) {
  const x0 = project(-2, 0).x;
  const x1 = project(FIELD.w + 2, 0).x;
  const baseY = project(0, 0).y;
  const topY = baseY - 126;
  ctx.save();
  // fence body
  const g = ctx.createLinearGradient(0, topY, 0, baseY);
  g.addColorStop(0, 'rgba(8,14,26,0.78)');
  g.addColorStop(1, 'rgba(5,8,16,0.6)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, topY, x1 - x0, 126);
  // chain-link mesh
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, topY, x1 - x0, 126);
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,215,245,0.09)';
  ctx.lineWidth = 1;
  const step = 11;
  for (let i = -140; i < x1 - x0 + 140; i += step) {
    ctx.beginPath();
    ctx.moveTo(x0 + i, baseY);
    ctx.lineTo(x0 + i + 130, topY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 + i, topY);
    ctx.lineTo(x0 + i + 130, baseY);
    ctx.stroke();
  }
  ctx.restore();
  // posts
  for (let wx = 0; wx <= FIELD.w + 2; wx += 8) {
    const px = project(clamp(wx, -2, FIELD.w + 2), 0).x;
    ctx.fillStyle = '#131c2a';
    ctx.fillRect(px - 3, topY, 6, 126);
    ctx.fillStyle = 'rgba(120,200,230,0.35)';
    ctx.fillRect(px - 3, topY, 1, 126);
  }
  // rails
  ctx.fillStyle = 'rgba(12,20,32,0.95)';
  ctx.fillRect(x0, topY - 5, x1 - x0, 6);
  ctx.fillRect(x0, topY + 44, x1 - x0, 3);
  const rail = ctx.createLinearGradient(x0, 0, x1, 0);
  rail.addColorStop(0, C.cyan);
  rail.addColorStop(0.45, '#7ef0ff');
  rail.addColorStop(0.55, '#ffd2a0');
  rail.addColorStop(1, C.amber);
  ctx.strokeStyle = rail;
  ctx.lineWidth = 2.4;
  ctx.shadowColor = 'rgba(120,235,255,0.7)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(x0, topY - 5);
  ctx.lineTo(x1, topY - 5);
  ctx.stroke();
  ctx.restore();
}

function court(ctx, rnd) {
  const a = project(0, 0);
  const b = project(FIELD.w, FIELD.h);
  const x0 = a.x;
  const y0 = a.y;
  const w = b.x - a.x;
  const h = b.y - a.y;
  // base
  const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
  g.addColorStop(0, '#151a25');
  g.addColorStop(0.5, '#10151f');
  g.addColorStop(1, '#0b0f18');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h);
  // asphalt grain
  for (let i = 0; i < 2600; i++) {
    const x = x0 + rnd() * w;
    const y = y0 + rnd() * h;
    const a2 = rnd() * 0.05;
    ctx.fillStyle = rnd() < 0.5 ? `rgba(200,230,255,${a2})` : `rgba(0,0,0,${a2 * 1.6})`;
    ctx.fillRect(x, y, 1 + rnd() * 1.6, 1 + rnd() * 1.3);
  }
  // team-end tint
  const tl = ctx.createLinearGradient(x0, 0, x0 + w * 0.4, 0);
  tl.addColorStop(0, 'rgba(46,230,255,0.10)');
  tl.addColorStop(1, 'rgba(46,230,255,0)');
  ctx.fillStyle = tl;
  ctx.fillRect(x0, y0, w * 0.4, h);
  const tr = ctx.createLinearGradient(x0 + w, 0, x0 + w * 0.6, 0);
  tr.addColorStop(0, 'rgba(255,138,43,0.10)');
  tr.addColorStop(1, 'rgba(255,138,43,0)');
  ctx.fillStyle = tr;
  ctx.fillRect(x0 + w * 0.6, y0, w * 0.4, h);

  // scuffs
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 40; i++) {
    const x = x0 + rnd() * w;
    const y = y0 + 20 + rnd() * (h - 40);
    ctx.lineWidth = 0.6 + rnd() * 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 4 + rnd() * 22, rnd() * 6, rnd() * 6 + 1.2);
    ctx.stroke();
  }

  // markings
  ctx.strokeStyle = 'rgba(214,238,255,0.38)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(214,238,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(project(FIELD.w / 2, 0).x, y0);
  ctx.lineTo(project(FIELD.w / 2, FIELD.h).x, y0 + h);
  ctx.stroke();
  // centre circle + spot
  const c = project(FIELD.w / 2, FIELD.h / 2);
  ctx.strokeStyle = 'rgba(214,238,255,0.42)';
  ctx.lineWidth = 1.6;
  ellipse(ctx, c.x, c.y, 6 * 16.1, 6 * 9.3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(230,248,255,0.6)';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // goal areas + penalty spots + arcs
  for (const side of [0, 1]) {
    const gx = side === 0 ? 0 : FIELD.w;
    const bx = side === 0 ? 7 : FIELD.w - 7;
    const p1 = project(gx, FIELD.h / 2 - 8.5);
    const p2 = project(bx, FIELD.h / 2 + 8.5);
    ctx.strokeStyle = 'rgba(214,238,255,0.34)';
    ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
    const spot = project(side === 0 ? 6 : FIELD.w - 6, FIELD.h / 2);
    ctx.fillStyle = 'rgba(230,248,255,0.55)';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(214,238,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, 5.2 * 16.1, 5.2 * 9.3, 0, side === 0 ? -1.1 : Math.PI - 1.1, side === 0 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
  }
  // corner arcs
  ctx.strokeStyle = 'rgba(214,238,255,0.3)';
  for (const [cx, cy, a0] of [[0, 0, 0], [FIELD.w, 0, Math.PI / 2], [FIELD.w, FIELD.h, Math.PI], [0, FIELD.h, -Math.PI / 2]]) {
    const p = project(cx, cy);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 16, 9, 0, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }

  // painted halves + cage logo
  ctx.save();
  ctx.globalAlpha = 0.075;
  text(ctx, 'ASHFALL', project(11, 19).x, project(0, 19).y + 14, 58, '#9df6ff', { weight: 900, track: 14, align: 'center' });
  text(ctx, 'EMBERLINE', project(53, 19).x, project(0, 19).y + 14, 52, '#ffd7a0', { weight: 900, track: 10, align: 'center' });
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#bff4ff';
  ctx.lineWidth = 2;
  clockLogo(ctx, c.x, c.y, 52);
  text(ctx, 'CAGE CUP', c.x, c.y + 5, 21, '#d6f8ff', { weight: 900, track: 5, align: 'center' });
  ctx.globalAlpha = 0.12;
  text(ctx, 'FINAL', c.x, c.y + 23, 10, '#d6f8ff', { weight: 700, track: 7, align: 'center' });
  ctx.restore();
}

function clockLogo(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const l = i % 3 === 0 ? 9 : 5;
    ctx.moveTo(x + Math.cos(a) * (r - l), y + Math.sin(a) * (r - l) * 0.72);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 22, y - 16);
  ctx.moveTo(x, y);
  ctx.lineTo(x - 6, y - 30);
  ctx.stroke();
}

function lightPools(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, col] of [[360, 460, 'rgba(120,230,255,0.10)'], [920, 460, 'rgba(255,170,90,0.10)']]) {
    const g = ctx.createRadialGradient(x, y, 10, x, y, 340);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 340, y - 340, 680, 680);
  }
  ctx.restore();
}

function goals(ctx) {
  for (const side of [0, 1]) {
    const team = TEAMS[side];
    const gx = side === 0 ? 0 : FIELD.w;
    const depth = side === 0 ? -FIELD.goalDepth : FIELD.goalDepth;
    const frontTop = project(gx, FIELD.h / 2 - 4.5, FIELD.goalHeight);
    const frontBot = project(gx, FIELD.h / 2 + 4.5, 0);
    const backX = project(gx + depth, 0).x;
    const backTop = project(gx + depth, FIELD.h / 2 - 4.5, FIELD.goalHeight);
    const backBot = project(gx + depth, FIELD.h / 2 + 4.5, 0);
    const x0 = Math.min(project(gx + depth, 0).x, project(gx, 0).x);
    const w = Math.abs(project(gx + depth, 0).x - project(gx, 0).x);
    ctx.save();
    // goal floor + back net panel
    ctx.fillStyle = 'rgba(5,8,14,0.9)';
    ctx.fillRect(x0, frontTop.y, w, frontBot.y - frontTop.y);
    ctx.beginPath();
    ctx.moveTo(backTop.x, backTop.y);
    ctx.lineTo(project(gx + depth, FIELD.h / 2 + 4.5, FIELD.goalHeight).x, frontTop.y);
    ctx.lineTo(backBot.x, backBot.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(8,12,20,0.75)';
    ctx.fill();
    // net mesh on back plane
    ctx.strokeStyle = 'rgba(220,245,255,0.17)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 12; i++) {
      const yy = frontTop.y + ((frontBot.y - frontTop.y) * i) / 12;
      ctx.beginPath();
      ctx.moveTo(backTop.x, yy);
      ctx.lineTo(backTop.x, yy - 6);
      ctx.stroke();
    }
    const nx = project(gx, 0).x;
    const netTop = project(gx, FIELD.h / 2 - 4.5, FIELD.goalHeight);
    // side panels fan
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      const yy = netTop.y + (frontBot.y - netTop.y) * t;
      ctx.beginPath();
      ctx.moveTo(backTop.x, backTop.y + (backBot.y - backTop.y) * t);
      ctx.lineTo(nx, yy);
      ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      ctx.beginPath();
      ctx.moveTo(backTop.x + (nx - backTop.x) * t, backTop.y);
      ctx.lineTo(backTop.x + (nx - backTop.x) * t, frontBot.y);
      ctx.stroke();
    }
    // posts
    ctx.strokeStyle = team.primary;
    ctx.shadowColor = team.primary;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(nx, frontBot.y);
    ctx.lineTo(nx, netTop.y);
    ctx.lineTo(backTop.x, backTop.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(nx, frontBot.y - (frontBot.y - netTop.y));
    ctx.lineTo(backTop.x, backBot.y - (frontBot.y - netTop.y));
    ctx.stroke();
    // crossbar
    ctx.beginPath();
    ctx.moveTo(nx, netTop.y);
    ctx.lineTo(backTop.x, backTop.y);
    ctx.stroke();
    // base line glow
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(nx, frontBot.y);
    ctx.lineTo(backBot.x, backBot.y);
    ctx.stroke();
    ctx.restore();
  }
}

function endWalls(ctx) {
  for (const side of [0, 1]) {
    const team = TEAMS[side];
    const x = side === 0 ? 0 : FIELD.w;
    const inner = side === 0 ? 0.7 : FIELD.w - 0.7;
    const segs = [
      [0, FIELD.h / 2 - 4.5],
      [FIELD.h / 2 + 4.5, FIELD.h],
    ];
    for (const [ya, yb] of segs) {
      const p1 = project(x, ya);
      const p2 = project(inner, yb);
      const top1 = project(x, ya, 1.5);
      const top2 = project(inner, yb, 1.5);
      ctx.save();
      const g = ctx.createLinearGradient(0, top1.y, 0, p2.y);
      g.addColorStop(0, 'rgba(18,26,38,0.98)');
      g.addColorStop(1, 'rgba(7,10,18,0.98)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(top2.x, top2.y);
      ctx.lineTo(top1.x, top1.y);
      ctx.closePath();
      ctx.fill();
      // hazard chevrons
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(top2.x, top2.y);
      ctx.lineTo(top1.x, top1.y);
      ctx.closePath();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 5;
      for (let i = -60; i < 200; i += 16) {
        ctx.beginPath();
        ctx.moveTo(p1.x + i, p2.y);
        ctx.lineTo(p1.x + i + 40, top1.y);
        ctx.stroke();
      }
      ctx.restore();
      // neon top
      ctx.strokeStyle = team.primary;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = team.primary;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(top1.x, top1.y);
      ctx.lineTo(top2.x, top2.y);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function sign(ctx) {
  const cx = 640;
  const y = 141;
  ctx.save();
  const g = ctx.createLinearGradient(cx - 290, 0, cx + 290, 0);
  g.addColorStop(0, 'rgba(6,12,22,0.92)');
  g.addColorStop(0.5, 'rgba(10,18,28,0.92)');
  g.addColorStop(1, 'rgba(6,12,22,0.92)');
  ctx.fillStyle = g;
  roundRect(ctx, cx - 290, y, 580, 36, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,230,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const tg = ctx.createLinearGradient(cx - 260, 0, cx + 260, 0);
  tg.addColorStop(0, C.cyan);
  tg.addColorStop(0.5, '#ffffff');
  tg.addColorStop(1, C.amber);
  ctx.font = '900 17px "Arial Narrow", "Segoe UI", Arial, sans-serif';
  ctx.letterSpacing = '7px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = tg;
  ctx.shadowColor = 'rgba(120,230,255,0.55)';
  ctx.shadowBlur = 14;
  ctx.fillText('THE CAGE CUP FINAL', cx, y + 19);
  ctx.restore();
}

function vignette(ctx) {
  const g = ctx.createRadialGradient(640, 380, 240, 640, 380, 760);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.7, 'rgba(0,0,0,0.18)');
  g.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SCREEN.w, SCREEN.h);
}

export function drawFrontWall(ctx) {
  const base = project(0, FIELD.h).y;
  const top = base - 30;
  const x0 = project(0, FIELD.h).x;
  const x1 = project(FIELD.w, FIELD.h).x;
  ctx.save();
  // wire mesh above the barrier, very faint so it never hides play
  ctx.strokeStyle = 'rgba(160,220,245,0.06)';
  ctx.lineWidth = 1;
  for (let x = x0; x < x1; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + 26, top - 40);
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, top, 0, base);
  g.addColorStop(0, '#1a2532');
  g.addColorStop(1, '#070b12');
  ctx.fillStyle = g;
  ctx.fillRect(x0, top, x1 - x0, base - top + 4);
  ctx.strokeStyle = 'rgba(140,225,255,0.14)';
  ctx.lineWidth = 1;
  for (let x = x0; x < x1; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, base);
    ctx.stroke();
  }
  const rail = ctx.createLinearGradient(x0, 0, x1, 0);
  rail.addColorStop(0, C.cyan);
  rail.addColorStop(0.5, '#8ef4ff');
  rail.addColorStop(1, C.amber);
  ctx.strokeStyle = rail;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = 'rgba(130,235,255,0.7)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(x0, top);
  ctx.lineTo(x1, top);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.4;
  text(ctx, 'C A G E   C U P   F I N A L', 640, top + 20, 10, '#bfefff', { weight: 700, align: 'center', track: 3 });
  ctx.restore();
}
