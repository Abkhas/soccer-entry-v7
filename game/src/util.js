// Small math + projection helpers shared by simulation and renderer.
import { FIELD, VIEW } from './config.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const TAU = Math.PI * 2;

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function approach(v, target, step) {
  if (v < target) return Math.min(v + step, target);
  return Math.max(v - step, target);
}

export function norm(x, y) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds - 0.0001));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// World -> screen. z is metres above the asphalt.
export function project(x, y, z = 0) {
  return {
    x: VIEW.cx + (x - FIELD.w / 2) * VIEW.sx,
    y: VIEW.cy + (y - FIELD.h / 2) * VIEW.sy - z * VIEW.zs,
  };
}

// Screen -> world on the asphalt plane (ignores height, good enough for aiming).
export function unproject(sx, sy) {
  return {
    x: FIELD.w / 2 + (sx - VIEW.cx) / VIEW.sx,
    y: FIELD.h / 2 + (sy - VIEW.cy) / VIEW.sy,
  };
}

// Players and props grow slightly as they come toward the near touchline.
export function depthScale(y) {
  return 0.8 + 0.28 * clamp(y / FIELD.h, 0, 1);
}

export function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function text(ctx, str, x, y, size, color, opts = {}) {
  ctx.save();
  ctx.font = `${opts.weight || 700} ${size}px ${opts.mono ? '"Courier New", monospace' : '"Arial Narrow", "Segoe UI", Arial, sans-serif'}`;
  if (opts.track) ctx.letterSpacing = `${opts.track}px`;
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.base || 'alphabetic';
  if (opts.shadow) {
    ctx.shadowColor = opts.shadowColor || color;
    ctx.shadowBlur = opts.shadow;
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ar = pa >> 16, ag = (pa >> 8) & 255, ab = pa & 255;
  const br = pb >> 16, bg = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(lerp(ar, br, t)), g = Math.round(lerp(ag, bg, t)), bl = Math.round(lerp(ab, bb, t));
  return `rgb(${r},${g},${bl})`;
}
