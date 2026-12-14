// Battle effects: particles, projectiles, floating numbers. World coordinates (pixels).
// Sprite effects (assets/vfx, made with PixelLab's VFX workbench, see tools/build_vfx.py) are drawn in grey
// and tinted here with each move's colour; the hand-drawn rings and sparks fill in around them.
import { VFX } from './data_vfx.js';
import { img } from './assets.js';

const vfxUrl = (n) => `assets/vfx/${n}.png`;
export const VFX_URLS = Object.keys(VFX).map(vfxUrl);
const tintCache = new Map();
// the strip coloured: multiply keeps the shading, then a little of the grey added back keeps the hot white core
function tintedStrip(name, color) {
  const e = img(vfxUrl(name));
  if (!e.ready) return null;
  if (!color) return e.im;
  const id = name + '|' + color;
  let c = tintCache.get(id);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = e.im.width; c.height = e.im.height;
  const x = c.getContext('2d');
  x.drawImage(e.im, 0, 0);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(e.im, 0, 0);
  x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.3; x.drawImage(e.im, 0, 0);
  tintCache.set(id, c);
  return c;
}
const lighten = (hex) => (/^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#ffffff');

export class FX {
  constructor() { this.list = []; this.shake = 0; }
  add(p) { p.t = 0; this.list.push(p); return p; }
  update(dt) {
    for (const p of this.list) p.t += dt;
    this.list = this.list.filter((p) => p.t < p.life);
    this.shake = Math.max(0, this.shake - dt * 30);
  }
  // a one-shot sprite effect placed with its anchor on (x, y)
  sprite(name, x, y, o = {}) {
    const v = VFX[name];
    if (!v) return null;
    return this.add({ kind: 'vfx', name, x, y, color: o.color ? lighten(o.color) : null, scale: o.scale || 1, flip: o.flip || false, rot: o.rot || 0,
      alpha: o.alpha == null ? 1 : o.alpha, add: o.add || false, delay: o.delay || 0, life: (o.delay || 0) + v.n / v.fps, from: o.from || 0, to: o.to || v.n, loop: o.loop || false, dur: o.dur });
  }
  // a looping sprite carried from one point to another, turned to face where it flies
  fly(name, x0, y0, x1, y1, dur, o = {}) {
    const p = this.sprite(name, x0, y0, o);
    if (!p) return null;
    Object.assign(p, { kind: 'vfx', x0, y0, x1, y1, moveDur: dur, loop: true, rot: Math.atan2(y1 - y0, x1 - x0), life: (o.delay || 0) + dur });
    return p;
  }
  num(x, y, text, color = '#fff', big = false) {
    this.add({ kind: 'num', x, y, text: String(text), color, big, life: 1.1 });
  }
  // spawn the effect for a skill fx type between points
  cast(fx, color, from, tos, opts = {}) {
    const C = color;
    switch (fx) {
      case 'slash':
        for (const t of tos) this.sprite('slash', t.x, t.y - 18, { color: C, flip: t.x < from.x, scale: 1.05 });
        break;
      case 'qi': case 'throw':
        for (const t of tos) {
          if (fx === 'qi') this.fly('qi-orb', from.x, from.y - 20, t.x, t.y - 18, 0.3, { color: C });
          else this.add({ kind: 'shot', x0: from.x, y0: from.y - 20, x1: t.x, y1: t.y - 18, color: C, life: 0.35, spin: true });
          this.sprite('impact', t.x, t.y - 18, { color: C, delay: 0.28, scale: fx === 'qi' ? 0.9 : 0.6 });
        }
        break;
      case 'beam': {
        const t = tos[tos.length - 1] || from;
        const ex = opts.end ? opts.end.x : t.x, ey = (opts.end ? opts.end.y : t.y) - 20;
        this.add({ kind: 'beam', x0: from.x, y0: from.y - 20, x1: ex, y1: ey, color: C, life: 0.45, thin: true });
        this.fly('wave', from.x, from.y - 20, ex, ey, 0.32, { color: C, from: 3, to: 10, scale: 0.9 });
        for (const h of tos) this.sprite('impact', h.x, h.y - 18, { color: C, scale: 0.7, delay: 0.1 + 0.25 * Math.min(1, Math.hypot(h.x - from.x, h.y - from.y) / Math.max(1, Math.hypot(ex - from.x, ey + 20 - from.y))) });
        break;
      }
      case 'burst':
        this.sprite('burst', from.x, from.y - 2, { color: C, scale: 0.75 });
        for (let i = 0; i < 12; i++) this.spark(from.x, from.y - 14, C, 140);
        break;
      case 'rain':
        (opts.area || tos).forEach((t, i) => this.sprite('strike', t.x + (Math.random() - 0.5) * 6, t.y - 2, { color: C, scale: 0.55, delay: Math.random() * 0.3 + (i % 3) * 0.04 }));
        break;
      case 'sound':
        for (let i = 0; i < 3; i++) this.add({ kind: 'ring', x: from.x, y: from.y - 18, color: C, life: 0.7, r0: 6, r1: 80, delay: i * 0.15, thin: true });
        for (const t of tos) this.sprite('impact', t.x, t.y - 18, { color: C, scale: 0.55, delay: 0.25 });
        break;
      case 'clone':
        for (const t of tos) this.add({ kind: 'ghost', x: t.x - 18 * (Math.sign(t.x - from.x) || 1), y: t.y, key: opts.key, face: Math.sign(t.x - from.x) || 1, life: 0.5, color: C });
        for (const t of tos) this.sprite('cross', t.x, t.y - 22, { color: C, delay: 0.1 });
        break;
      case 'aura':
        for (const t of tos.length ? tos : [from]) this.sprite('aura', t.x, t.y + 2, { color: C, add: true, scale: 0.9 });
        break;
      case 'heal':
        for (const t of tos.length ? tos : [from]) {
          this.add({ kind: 'pillar', x: t.x, y: t.y, color: C, life: 0.8 });
          this.sprite('heal', t.x, t.y - 20, { color: C, add: true });
        }
        break;
      default:
        for (const t of tos) this.sprite('impact', t.x, t.y - 18, { color: C, scale: 0.7 });
    }
  }
  hit(x, y, color = '#fff', crit = false) {
    for (let i = 0; i < 6; i++) this.spark(x, y - 18, color, 90);
    if (crit) this.sprite('crit', x, y - 18, { scale: 0.9 });
  }
  // a beaten unit goes up in a puff of stage smoke
  down(x, y) { this.sprite('poof', x, y - 14, { scale: 0.8, delay: 0.35 }); }
  spark(x, y, color, sp) {
    const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.6);
    this.add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, color, life: 0.4 + Math.random() * 0.3 });
  }
  draw(ctx, drawGhost) {
    for (const p of this.list) {
      const t = p.t - (p.delay || 0);
      if (t < 0) continue;
      const life = p.life - (p.delay || 0);
      const k = Math.min(1, t / life);
      ctx.save();
      switch (p.kind) {
        case 'num': {
          const y = p.y - 26 - 22 * Math.min(1, k * 2.2);
          ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
          ctx.font = `bold ${p.big ? 17 : 13}px "GenWan", serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 3; ctx.strokeStyle = '#000';
          ctx.strokeText(p.text, p.x, y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, y);
          break;
        }
        case 'arc': {
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = p.color; ctx.lineWidth = 5 * (1 - k) + 1; ctx.shadowColor = p.color; ctx.shadowBlur = 8;
          ctx.beginPath();
          const s = -Math.PI * 0.8 + k * 0.6, e = s + Math.PI * 1.1 * Math.min(1, k * 3);
          ctx.arc(p.x, p.y, p.r, s * p.dir, e * p.dir, p.dir < 0);
          ctx.stroke();
          break;
        }
        case 'shot': {
          const x = p.x0 + (p.x1 - p.x0) * Math.min(1, k * 1.1), y = p.y0 + (p.y1 - p.y0) * Math.min(1, k * 1.1);
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 12;
          if (p.spin) { ctx.translate(x, y); ctx.rotate(p.t * 20); ctx.fillRect(-5, -2, 10, 4); }
          else { ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
          break;
        }
        case 'beam': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 1 - k * k;
          ctx.strokeStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 14; ctx.lineCap = 'round';
          ctx.lineWidth = (p.thin ? 6 : 12) * (1 - k) + 2;
          ctx.beginPath(); ctx.moveTo(p.x0, p.y0); ctx.lineTo(p.x1, p.y1); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(p.x0, p.y0); ctx.lineTo(p.x1, p.y1); ctx.stroke();
          break;
        }
        case 'ring': {
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = p.color; ctx.lineWidth = p.thin ? 2 : 4 * (1 - k) + 1; ctx.shadowColor = p.color; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r0 + (p.r1 - p.r0) * k, (p.r0 + (p.r1 - p.r0) * k) * 0.6, 0, 0, 7); ctx.stroke();
          break;
        }
        case 'drop': {
          const y = p.y - 80 * (1 - Math.min(1, k * 1.6));
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.shadowColor = p.color; ctx.shadowBlur = 8;
          if (k < 0.62) { ctx.beginPath(); ctx.moveTo(p.x + 6, y - 16); ctx.lineTo(p.x, y); ctx.stroke(); }
          else { ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(p.x, p.y, 10 * k, 5 * k, 0, 0, 7); ctx.stroke(); }
          break;
        }
        case 'spark': {
          const x = p.x + p.vx * t, y = p.y + p.vy * t + 120 * t * t;
          ctx.globalAlpha = 1 - k; ctx.fillStyle = p.color;
          ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
          break;
        }
        case 'pillar': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (1 - k) * 0.7;
          const g = ctx.createLinearGradient(0, p.y - 60, 0, p.y);
          g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, p.color);
          ctx.fillStyle = g;
          ctx.fillRect(p.x - 14, p.y - 60, 28, 60);
          ctx.strokeStyle = p.color; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, 16 + 6 * k, 6 + 2 * k, 0, 0, 7); ctx.stroke();
          break;
        }
        case 'mote': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 1 - k; ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y - 50 * k, 2, 2);
          break;
        }
        case 'vfx': {
          const v = VFX[p.name];
          const strip = tintedStrip(p.name, p.color);
          if (!strip) break;
          const span = p.to - p.from;
          let f = Math.floor(t * v.fps);
          f = p.loop ? p.from + (f % span) : Math.min(p.to - 1, p.from + f);
          let x = p.x, y = p.y;
          if (p.moveDur) { const m = Math.min(1, t / p.moveDur); x = p.x0 + (p.x1 - p.x0) * m; y = p.y0 + (p.y1 - p.y0) * m; }
          if (p.loop && p.moveDur) ctx.globalAlpha = p.alpha * (k > 0.85 ? (1 - k) / 0.15 : 1);
          else ctx.globalAlpha = p.alpha;
          if (p.add) ctx.globalCompositeOperation = 'lighter';
          ctx.translate(Math.round(x), Math.round(y));
          if (p.rot) ctx.rotate(p.rot);
          ctx.scale(p.flip ? -p.scale : p.scale, p.scale);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(strip, f * v.w, 0, v.w, v.h, -v.ax, -v.ay, v.w, v.h);
          break;
        }
        case 'ghost':
          ctx.globalAlpha = 0.6 * (1 - k);
          if (drawGhost) drawGhost(ctx, p);
          break;
      }
      ctx.restore();
    }
  }
}
