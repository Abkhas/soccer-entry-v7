// Headless Chrome capture: serves the repo, opens each staged shot, saves the JPEG
// the page POSTs back from canvas.toDataURL. No browser automation deps.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'screenshots');
const PORT = 8791;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = [
  ['cover', '01-cover.jpg'],
  ['press', '02-press.jpg'],
  ['proof', '03-proof.jpg'],
  ['fulltime', '04-fulltime.jpg'],
];

fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const pending = new Map();
let server;

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (req.method === 'POST' && url.pathname === '/capture') {
    const name = url.searchParams.get('name');
    const body = await readBody(req);
    const b64 = body.replace(/^data:image\/jpeg;base64,/, '');
    const entry = SHOTS.find(([s]) => s === name);
    if (!entry) { res.writeHead(400); res.end('unknown shot'); return; }
    const file = path.join(OUT, entry[1]);
    fs.writeFileSync(file, Buffer.from(b64, 'base64'));
    const size = fs.statSync(file).size;
    console.log(`captured ${entry[1]} ${(size / 1024).toFixed(1)} KiB`);
    const wait = pending.get(name);
    if (wait) wait(size);
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok');
    return;
  }
  const rel = decodeURIComponent(url.pathname === '/' ? '/game/index.html' : url.pathname);
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

function launch(shot) {
  return new Promise((resolve, reject) => {
    const profile = path.join(ROOT, 'tools', `.chrome-${shot}`);
    const chrome = spawn(CHROME, [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-sandbox',
      '--force-device-scale-factor=1',
      '--window-size=1280,720',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      `http://127.0.0.1:${PORT}/game/index.html?shot=${shot}&capture=1`,
    ]);
    let log = '';
    chrome.stderr.on('data', (d) => { log += d.toString(); });
    const timer = setTimeout(() => reject(new Error(`timeout on ${shot}\n${log.slice(-3000)}`)), 30000);
    chrome.on('error', reject);
    resolve({
      kill: () => { clearTimeout(timer); chrome.kill(); },
      log: () => log,
    });
  });
}

function waitFor(shot) {
  return new Promise((resolve) => pending.set(shot, resolve));
}

try {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`serving ${ROOT} on ${PORT}`);
  for (const [shot, file] of SHOTS) {
    const target = path.join(OUT, file);
    fs.rmSync(target, { force: true });
    const got = waitFor(shot);
    const proc = await launch(shot);
    try {
      await Promise.race([
        got,
        new Promise((_, reject) => setTimeout(() => reject(new Error(`no capture for ${shot}\n${proc.log().slice(-3000)}`)), 30000)),
      ]);
    } finally {
      proc.kill();
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  console.log('done');
} catch (err) {
  console.error(err.message || err);
  process.exitCode = 1;
} finally {
  server.close();
  fs.rmSync(path.join(ROOT, 'tools', '.chrome-cover'), { recursive: true, force: true });
}
