// Music (an original score made with PixelLab, see CREDITS.md) and small synthesized sound effects.
// Tracks play through Web Audio so they loop seamlessly between the loop points in assets/music/loops.json
// (the intro plays once, the ending never); without Web Audio they fall back to a plain looping <audio>.
let ac = null, curName = '', vol = 0.5, muted = localStorage.getItem('pj-mute') === '1';
let mus = null; // { name, src, gain } or { name, el }
let master = null;
const bufs = new Map();
let loops = null;
const loopsP = fetch('assets/music/loops.json').then((r) => r.json()).then((j) => { loops = j; }).catch(() => { loops = {}; });

function ctx() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
  if (ac && ac.state === 'suspended') ac.resume();
  return ac;
}
function wake() { ctx(); if (mus && mus.el && mus.el.paused && !muted) mus.el.play().catch(() => {}); }
window.addEventListener('pointerdown', wake);
window.addEventListener('keydown', wake);

function musicBus(a) {
  if (!master) { master = a.createGain(); master.gain.value = muted ? 0 : vol; master.connect(a.destination); }
  return master;
}
function load(a, name) {
  if (!bufs.has(name)) {
    bufs.set(name, fetch(`assets/music/${name}.mp3`).then((r) => r.arrayBuffer())
      .then((ab) => new Promise((res, rej) => a.decodeAudioData(ab, res, rej))));
    // keep memory down: only the last few decoded tracks stay
    if (bufs.size > 4) bufs.delete(bufs.keys().next().value);
  }
  return bufs.get(name);
}
function fadeOut(m) {
  if (!m) return;
  if (m.el) { const o = m.el; let v = o.volume; const t = setInterval(() => { v -= 0.05; if (v <= 0) { clearInterval(t); o.pause(); } else o.volume = v; }, 40); return; }
  const t = ac.currentTime;
  m.gain.gain.cancelScheduledValues(t); m.gain.gain.setValueAtTime(m.gain.gain.value, t); m.gain.gain.linearRampToValueAtTime(0, t + 0.9);
  try { m.src.stop(t + 1); } catch (e) { /* not started */ }
}

export async function music(name) {
  if (name === curName) return;
  curName = name;
  const old = mus; mus = null;
  if (old && (old.el || ac)) fadeOut(old);
  if (!name) return;
  const a = ctx();
  if (!a) {
    const el = new Audio(`assets/music/${name}.mp3`); el.loop = true; el.volume = muted ? 0 : vol;
    mus = { name, el }; if (!muted) el.play().catch(() => {});
    return;
  }
  await loopsP;
  let buf;
  try { buf = await load(a, name); } catch (e) { return; }
  if (curName !== name) return; // the scene changed while it loaded
  const src = a.createBufferSource(); src.buffer = buf;
  const lp = loops[name];
  if (lp !== null) {
    src.loop = true;
    if (lp) { src.loopStart = lp[0]; src.loopEnd = lp[1]; }
  }
  const gain = a.createGain(); gain.gain.value = 0;
  src.connect(gain); gain.connect(musicBus(a));
  gain.gain.linearRampToValueAtTime(1, a.currentTime + 0.6);
  src.start();
  mus = { name, src, gain };
}
export function setMuted(m) {
  muted = m; localStorage.setItem('pj-mute', m ? '1' : '0');
  if (master) master.gain.value = m ? 0 : vol;
  if (mus && mus.el) { mus.el.volume = m ? 0 : vol; if (!m) mus.el.play().catch(() => {}); }
}
export function isMuted() { return muted; }

function tone(f0, f1, dur, type = 'square', gain = 0.08, delay = 0) {
  const a = ctx(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.12, hp = 800, delay = 0) {
  const a = ctx(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = a.createBufferSource(); s.buffer = b;
  const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = a.createGain(); g.gain.value = gain;
  s.connect(f); f.connect(g); g.connect(a.destination); s.start(t);
}

export function sfx(n) {
  switch (n) {
    case 'hit': noise(0.12, 0.16, 1200); tone(220, 90, 0.1, 'square', 0.05); break;
    case 'hit2': noise(0.22, 0.2, 500); tone(160, 50, 0.25, 'sawtooth', 0.06); break;
    case 'skill': tone(520, 1040, 0.18, 'triangle', 0.07); noise(0.25, 0.06, 2500); break;
    case 'ult': tone(130, 520, 0.5, 'sawtooth', 0.07); tone(260, 1040, 0.5, 'triangle', 0.05, 0.05); noise(0.5, 0.1, 300); break;
    case 'heal': tone(660, 990, 0.3, 'sine', 0.06); tone(880, 1320, 0.3, 'sine', 0.04, 0.1); break;
    case 'down': tone(300, 60, 0.5, 'sawtooth', 0.06); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.25, 'triangle', 0.06, i * 0.12)); break;
    case 'battle': noise(0.4, 0.12, 200); tone(110, 55, 0.6, 'sawtooth', 0.07); break;
    case 'talk': tone(700, 700, 0.03, 'square', 0.025); break;
    case 'open': tone(440, 880, 0.15, 'triangle', 0.06); tone(660, 1320, 0.2, 'triangle', 0.05, 0.1); break;
    case 'bell': [1318, 1760, 2637].forEach((f, i) => tone(f, f * 0.98, 1.2, 'sine', 0.05, i * 0.03)); break;
    case 'step': noise(0.03, 0.02, 3000); break;
  }
}
