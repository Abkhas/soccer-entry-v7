// Entry point: canvas boot, fixed-step loop, input mapping and the screenshot hook.
import { SCREEN } from './config.js';
import { createState, newMatch, step, advanceVisual } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot, SHOT_NAMES } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = SCREEN.w;
canvas.height = SCREEN.h;
const ctx = canvas.getContext('2d', { alpha: false });

function fit() {
  const scale = Math.min(window.innerWidth / SCREEN.w, window.innerHeight / SCREEN.h);
  canvas.style.width = `${Math.floor(SCREEN.w * scale)}px`;
  canvas.style.height = `${Math.floor(SCREEN.h * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

const state = createState({ seed: 7 });
const input = createInput(canvas);
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const shot = SHOT_NAMES.includes(shotParam) ? shotParam : null;

if (shot) {
  stageShot(state, shot);
  render(ctx, state);
  document.fonts?.ready.then(() => {
    stageShot(state, shot);
    render(ctx, state);
    window.__ready = true;
  });
  window.__game = {
    state,
    shot,
    render: () => render(ctx, state),
    stage: (name) => {
      stageShot(state, name);
      render(ctx, state);
    },
    capture: (quality = 0.9) => canvas.toDataURL('image/jpeg', quality),
  };
  window.__ready = true;

  if (params.get('capture') === '1') {
    const grab = async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      stageShot(state, shot);
      render(ctx, state);
      const data = canvas.toDataURL('image/jpeg', 0.92);
      await fetch(`/capture?name=${shot}`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: data });
      window.__captured = true;
    };
    grab().catch((err) => { window.__captureError = String(err); });
  }
} else {
  // Debug handle: the live match state, same shape the staged shots use.
  window.__game = { state };
  let last = performance.now();
  let acc = 0;
  const fixed = 1 / 60;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;

    // Global keys.
    if (input.wasHit('KeyM')) {
      audio.unlock();
      state.ui.muted = !state.ui.muted;
      audio.setMuted(state.ui.muted);
    }
    if (input.wasHit('Tab')) {
      if (!state.ui.title) {
        state.ui.stats = !state.ui.stats;
        audio.play({ type: 'ui' });
      }
    }
    if (input.wasHit('KeyP') && !state.ui.title && state.phase !== 'fulltime') {
      state.ui.paused = !state.ui.paused;
    }
    if (input.wasHit('Escape') && state.ui.stats) state.ui.stats = false;
    if (input.wasHit('Enter')) {
      audio.unlock();
      if (state.ui.title || state.phase === 'fulltime') {
        newMatch(state);
        audio.play({ type: 'whistle' });
      }
    }
    if (input.hit.size > 0 || input.up.size > 0) audio.unlock();

    if (state.ui.title) {
      advanceVisual(state, dt);
      acc = 0;
    } else if (!state.ui.paused) {
      const p = state.players[state.controlled];
      const hasBall = !!(p && state.ball.owner === p);
      const aim = { x: input.aim.x, y: input.aim.y };
      let steps = 0;
      while (acc >= fixed && steps < 4) {
        const frameInput = {
          up: input.isDown('KeyW') || input.isDown('ArrowUp'),
          down: input.isDown('KeyS') || input.isDown('ArrowDown'),
          left: input.isDown('KeyA') || input.isDown('ArrowLeft'),
          right: input.isDown('KeyD') || input.isDown('ArrowRight'),
          sprint: input.isDown('ShiftLeft') || input.isDown('ShiftRight'),
          pressedShoot: steps === 0 && input.wasHit('Mouse0'),
          releasedShoot: steps === 0 && input.wasUp('Mouse0'),
          pressedPass: steps === 0 && input.wasHit('Space'),
          pressedTrick: steps === 0 && input.wasHit('KeyQ') ? 'rainbow' : steps === 0 && input.wasHit('KeyE') ? 'nutmeg' : steps === 0 && input.wasHit('KeyR') ? 'stepover' : null,
          hasBall,
          aim,
        };
        step(state, frameInput, fixed);
        acc -= fixed;
        steps++;
      }
      if (steps === 4) acc = 0;
      audio.update(state);
    } else {
      state.events.length = 0;
      acc = 0;
    }

    render(ctx, state);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
