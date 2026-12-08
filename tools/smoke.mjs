// Live-play smoke test over Chrome DevTools Protocol: no browser automation deps.
// Starts a match, moves, charges/shoots, opens stats, and fails on any page exception.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const PORT = 8792;
const PORT_DEBUG = 9333;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PROFILE = path.join(ROOT, 'tools', '.chrome-smoke');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const file = path.join(ROOT, rel === '/' ? '/game/index.html' : rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let chrome;
let ws;
let nextId = 1;
const waiting = new Map();
const exceptions = [];

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const out = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text);
  return out.result?.value;
}

async function key(type, code, keyName, vk) {
  await send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}

async function tap(code, keyName, vk) {
  await key('rawKeyDown', code, keyName, vk);
  await key('keyUp', code, keyName, vk);
  await sleep(80);
}

async function snapshot(label) {
  const s = await evaluate(`(() => {
    const g = window.__game; if (!g) return null;
    const st = g.state, p = st.players[st.controlled];
    return {
      phase: st.phase, title: st.ui.title, stats: st.ui.stats, clock: +st.clock.toFixed(2),
      score: st.score.slice(), shots: st.stats.shots.slice(), charging: st.charging,
      px: +p.x.toFixed(1), py: +p.y.toFixed(1), stamina: Math.round(p.stamina),
      owner: st.ball.owner ? st.ball.owner.num : null, ballTrail: st.ball.trail.length,
    };
  })()`);
  console.log(label, JSON.stringify(s));
  return s;
}

try {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  fs.rmSync(PROFILE, { recursive: true, force: true });
  chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--mute-audio', '--no-sandbox', '--force-device-scale-factor=1',
    `--window-size=1280,720`, `--remote-debugging-port=${PORT_DEBUG}`,
    `--user-data-dir=${PROFILE}`, `http://127.0.0.1:${PORT}/game/index.html`,
  ]);
  let log = '';
  chrome.stderr.on('data', (d) => { log += d.toString(); });

  let target;
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT_DEBUG}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && t.url.includes('/game/index.html'));
      if (target) break;
    } catch { /* chrome still starting */ }
    await sleep(250);
  }
  if (!target) throw new Error(`no page target\n${log.slice(-2000)}`);

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = (e) => reject(new Error(`ws error ${e.message || ''}`));
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && waiting.has(msg.id)) {
      const w = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) w.reject(new Error(msg.error.message));
      else w.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      exceptions.push(d.exception?.description || d.text);
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      exceptions.push(msg.params.entry.text);
    }
  };
  await send('Runtime.enable');
  await send('Log.enable');
  await sleep(1200);

  const boot = await snapshot('boot');
  if (!boot || !boot.title) throw new Error('title state missing');

  await tap('Enter', 'Enter', 13);
  await sleep(1600);
  const started = await snapshot('started');
  if (started.title || started.phase === 'title') throw new Error('Enter did not start the match');

  const before = started.px;
  await key('rawKeyDown', 'KeyD', 'd', 68);
  await key('rawKeyDown', 'KeyW', 'w', 87);
  await sleep(900);
  await key('keyUp', 'KeyD', 'd', 68);
  await key('keyUp', 'KeyW', 'w', 87);
  await sleep(200);
  const moved = await snapshot('moved');
  if (Math.abs(moved.px - before) < 0.5) throw new Error(`player did not move (${before} -> ${moved.px})`);

  // Move the pointer to the goal mouth and hold the button to charge, then release.
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1130, y: 430 });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 1130, y: 430, button: 'left', clickCount: 1 });
  await sleep(900);
  const charging = await snapshot('charging');
  if (!charging.charging) throw new Error('shot did not charge');
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1130, y: 430, button: 'left', clickCount: 1 });
  await sleep(900);
  const shot = await snapshot('shot');
  if (shot.shots[0] + shot.shots[1] === 0) throw new Error('no shot recorded');

  await tap('Tab', 'Tab', 9);
  await sleep(150);
  const stats = await snapshot('stats');
  if (!stats.stats) throw new Error('Tab did not open stats');
  await tap('Tab', 'Tab', 9);
  await sleep(2500);
  const late = await snapshot('late');
  if (late.clock >= started.clock) throw new Error('match clock did not run down');

  if (exceptions.length) throw new Error(`page errors:\n${exceptions.join('\n')}`);
  console.log('SMOKE OK');
} catch (err) {
  console.error('SMOKE FAIL:', err.message);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch { /* already closed */ }
  chrome?.kill();
  server.close();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch { /* Chrome may still hold the profile */ }
}
