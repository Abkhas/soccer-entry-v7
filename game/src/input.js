// Keyboard + mouse input. Edges are collected per frame and cleared by endFrame().
import { FIELD } from './config.js';
import { clamp, unproject } from './util.js';

export function createInput(canvas) {
  const down = new Set();
  const hit = new Set();
  const up = new Set();
  const mouse = { x: 640, y: 420, inside: false };
  const pos = { x: FIELD.w / 2, y: FIELD.h / 2 };

  const prevent = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyP', 'KeyM', 'KeyQ', 'KeyE', 'KeyR']);

  function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / Math.max(1, r.width)) * canvas.width;
    const sy = ((e.clientY - r.top) / Math.max(1, r.height)) * canvas.height;
    mouse.x = sx;
    mouse.y = sy;
    mouse.inside = true;
    const w = unproject(sx, sy);
    pos.x = clamp(w.x, -2.5, FIELD.w + 2.5);
    pos.y = clamp(w.y, -2.5, FIELD.h + 2.5);
  }

  function onKey(e, isDown) {
    if (prevent.has(e.code)) e.preventDefault();
    if (isDown) {
      if (!down.has(e.code)) hit.add(e.code);
      down.add(e.code);
    } else {
      down.delete(e.code);
      up.add(e.code);
    }
  }

  const kd = (e) => onKey(e, true);
  const ku = (e) => onKey(e, false);
  const mm = (e) => toWorld(e);
  const md = (e) => {
    toWorld(e);
    if (e.button === 0) {
      e.preventDefault();
      if (!down.has('Mouse0')) hit.add('Mouse0');
      down.add('Mouse0');
    }
    if (e.button === 2) {
      if (!down.has('Mouse2')) hit.add('Mouse2');
      down.add('Mouse2');
    }
  };
  const mu = (e) => {
    if (e.button === 0) {
      down.delete('Mouse0');
      up.add('Mouse0');
    }
    if (e.button === 2) {
      down.delete('Mouse2');
      up.add('Mouse2');
    }
  };
  const ctx = (e) => e.preventDefault();
  const blur = () => {
    down.clear();
    hit.clear();
    up.clear();
  };

  window.addEventListener('keydown', kd, { passive: false });
  window.addEventListener('keyup', ku, { passive: false });
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousemove', mm);
  canvas.addEventListener('mousedown', md);
  window.addEventListener('mouseup', mu);
  canvas.addEventListener('contextmenu', ctx);
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });

  return {
    keys: down,
    hit,
    up,
    aim: pos,
    mouse,
    isDown: (code) => down.has(code),
    wasHit: (code) => hit.has(code),
    wasUp: (code) => up.has(code),
    anyKey: () => hit.size > 0,
    endFrame() {
      hit.clear();
      up.clear();
    },
  };
}
