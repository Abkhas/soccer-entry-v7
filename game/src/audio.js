// Tiny synthesized audio: no external assets, unlocked on the first user gesture.
let ac = null;
let master = null;
let crowdGain = null;
let muted = false;

function ensure() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = 0.55;
  master.connect(ac.destination);

  // Crowd bed: filtered noise loop.
  const len = ac.sampleRate * 2;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    last = last * 0.86 + w * 0.14;
    data[i] = last * 0.7;
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 140;
  crowdGain = ac.createGain();
  crowdGain.gain.value = 0.05;
  src.connect(lp).connect(hp).connect(crowdGain).connect(master);
  src.start();
  return ac;
}

function tone({ freq = 440, to = null, dur = 0.12, type = 'sine', gain = 0.2, delay = 0 }) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur = 0.2, gain = 0.2, freq = 1200, q = 0.8, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ac.createBufferSource();
  s.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.value = gain;
  s.connect(f).connect(g).connect(master);
  s.start(t);
}

function roar() {
  if (!ac) return;
  noise(1.6, 0.22, 700, 0.5);
  noise(1.1, 0.14, 1600, 0.6, 0.05);
  tone({ freq: 180, to: 90, dur: 0.5, type: 'sawtooth', gain: 0.06 });
}

export function createAudio() {
  return {
    unlock() {
      ensure();
    },
    setMuted(v) {
      muted = v;
      if (master) master.gain.value = v ? 0 : 0.55;
      if (crowdGain && v) crowdGain.gain.value = 0;
      else if (crowdGain) crowdGain.gain.value = 0.05;
    },
    get muted() {
      return muted;
    },
    update(state) {
      if (!ac || !crowdGain) return;
      const target = muted ? 0 : 0.035 + state.crowd * 0.075;
      crowdGain.gain.setTargetAtTime(target, ac.currentTime, 0.25);
      for (const e of state.events) this.play(e);
      state.events.length = 0;
    },
    play(e) {
      if (!ac || muted) return;
      switch (e.type) {
        case 'kick':
          tone({ freq: 190, to: 60, dur: 0.11, type: 'triangle', gain: 0.3 + 0.25 * (e.power || 0.5) });
          noise(0.06, 0.12, 2400, 1.2);
          break;
        case 'pass':
          tone({ freq: 330, to: 150, dur: 0.08, type: 'triangle', gain: 0.16 });
          break;
        case 'bounce':
          tone({ freq: 240, to: 110, dur: 0.07, type: 'sine', gain: 0.1 });
          break;
        case 'wall':
          tone({ freq: 520, to: 260, dur: 0.18, type: 'square', gain: 0.05 });
          noise(0.16, 0.1, 3200, 2.2);
          break;
        case 'save':
          noise(0.12, 0.2, 1500, 1);
          tone({ freq: 150, to: 70, dur: 0.12, type: 'triangle', gain: 0.2 });
          break;
        case 'tackle':
          noise(0.2, 0.18, 600, 0.7);
          tone({ freq: 110, to: 55, dur: 0.16, type: 'square', gain: 0.08 });
          break;
        case 'trick':
          tone({ freq: 660, to: 990, dur: 0.1, type: 'sine', gain: 0.12 });
          tone({ freq: 990, to: 1320, dur: 0.1, type: 'sine', gain: 0.08, delay: 0.06 });
          break;
        case 'goal':
          roar();
          tone({ freq: 523, dur: 0.28, type: 'triangle', gain: 0.12 });
          tone({ freq: 659, dur: 0.3, type: 'triangle', gain: 0.11, delay: 0.1 });
          tone({ freq: 784, dur: 0.5, type: 'triangle', gain: 0.1, delay: 0.2 });
          break;
        case 'whistle':
          tone({ freq: 2100, to: 2400, dur: 0.24, type: 'sine', gain: 0.06 });
          tone({ freq: 2150, to: 2450, dur: 0.24, type: 'sine', gain: 0.05, delay: 0.02 });
          break;
        case 'fulltime':
          roar();
          for (let i = 0; i < 3; i++) {
            tone({ freq: 2200, to: 2500, dur: 0.18, type: 'sine', gain: 0.05, delay: i * 0.16 });
          }
          break;
        case 'ui':
          tone({ freq: 520, to: 720, dur: 0.06, type: 'square', gain: 0.05 });
          break;
      }
    },
  };
}
