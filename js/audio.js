// Music (CC tracks, see CREDITS.md) and small synthesized sound effects.
let ac = null, cur = null, curName = '', vol = 0.5, muted = localStorage.getItem('pj-mute') === '1';

function ctx() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
  if (ac && ac.state === 'suspended') ac.resume();
  return ac;
}
window.addEventListener('pointerdown', () => { ctx(); if (cur && cur.paused && !muted) cur.play().catch(() => {}); }, { once: false });
window.addEventListener('keydown', () => { ctx(); if (cur && cur.paused && !muted) cur.play().catch(() => {}); });

export function music(name) {
  if (name === curName) return;
  curName = name;
  const old = cur;
  if (old) { const o = old; let v = o.volume; const t = setInterval(() => { v -= 0.05; if (v <= 0) { clearInterval(t); o.pause(); } else o.volume = v; }, 40); }
  if (!name) { cur = null; return; }
  cur = new Audio(`assets/music/${name}.mp3`);
  cur.loop = true;
  cur.volume = muted ? 0 : vol;
  if (!muted) cur.play().catch(() => {});
}
export function setMuted(m) { muted = m; localStorage.setItem('pj-mute', m ? '1' : '0'); if (cur) { cur.volume = m ? 0 : vol; if (!m) cur.play().catch(() => {}); } }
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
