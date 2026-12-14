// Atmosphere for the explore view: drifting particles in the air, a colour grade and a vignette,
// all from the place's entry in mapstyle.js. Particles live in map coordinates around the camera,
// so they stay put in the world while the hero walks; ones that drift off screen come back on the far side.
import { STYLE } from './mapstyle.js';

const KIND = {
  petals: { colors: ['#ffc0d0', '#ff9fb8', '#ffe0e8'], size: [3, 4], vx: [8, 22], vy: [10, 22], sway: 10, life: [5, 9] },
  leaves: { colors: ['#9cc060', '#c8b050', '#7aa848'], size: [3, 4], vx: [10, 26], vy: [12, 24], sway: 14, life: [5, 9] },
  maple: { colors: ['#e05828', '#f08a30', '#c83a20', '#f0b040'], size: [3, 5], vx: [14, 30], vy: [14, 26], sway: 16, life: [5, 9] },
  snow: { colors: ['#ffffff', '#e8f0ff'], size: [2, 3], vx: [-6, 6], vy: [14, 28], sway: 8, life: [6, 11] },
  embers: { colors: ['#ff8030', '#ffb040', '#ff5020'], size: [2, 3], vx: [-6, 6], vy: [-26, -12], sway: 6, life: [2, 4], glow: true, flicker: true },
  ash: { colors: ['#9a90a0', '#b0a8b8', '#6a6470'], size: [2, 3], vx: [-4, 8], vy: [6, 14], sway: 10, life: [6, 10] },
  motes: { colors: ['#fff2b0', '#ffe080', '#ffffff'], size: [2, 3], vx: [-4, 4], vy: [-8, -3], sway: 6, life: [3, 6], glow: true, flicker: true },
  fireflies: { colors: ['#e8ff80', '#c8ff60'], size: [2, 3], vx: [-8, 8], vy: [-6, 6], sway: 14, life: [4, 8], glow: true, blink: true },
  wisps: { colors: ['#90a0ff', '#c090ff', '#80e0ff'], size: [3, 4], vx: [-4, 4], vy: [-12, -5], sway: 10, life: [3, 6], glow: true },
  dust: { colors: ['#e8d0a0', '#d8c090'], size: [2, 3], vx: [30, 60], vy: [-2, 3], sway: 3, life: [2, 4] },
  mist: { colors: ['#ffffff'], size: [60, 110], vx: [4, 10], vy: [-1, 1], sway: 0, life: [12, 20], soft: true },
};
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];

export class Ambient {
  constructor(mapId) {
    this.style = STYLE[mapId] || null;
    this.list = [];
    this.ready = false;
  }
  spawn(kind, cam, anywhere) {
    const k = KIND[kind];
    const life = rnd(...k.life);
    return { kind, k, x: cam.x + Math.random() * cam.vw, y: cam.y + Math.random() * cam.vh, vx: rnd(...k.vx), vy: rnd(...k.vy),
      s: Math.round(rnd(...k.size)), c: pick(k.colors), t: anywhere ? Math.random() * life : 0, life, ph: Math.random() * 7 };
  }
  update(dt, cam) {
    if (!this.style || !cam) return;
    if (!this.ready) {
      for (const [kind, n] of this.style.air) for (let i = 0; i < n * 2; i++) this.list.push(this.spawn(kind, cam, true));
      this.ready = true;
    }
    const pad = 40;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      p.t += dt;
      p.x += (p.vx + Math.sin(p.t * 1.7 + p.ph) * p.k.sway) * dt;
      p.y += p.vy * dt;
      // keep each particle within a screen's reach of the camera (wrap around), renew it when its life is out
      if (p.x < cam.x - pad) p.x += cam.vw + pad * 2; else if (p.x > cam.x + cam.vw + pad) p.x -= cam.vw + pad * 2;
      if (p.y < cam.y - pad) p.y += cam.vh + pad * 2; else if (p.y > cam.y + cam.vh + pad) p.y -= cam.vh + pad * 2;
      if (p.t > p.life) this.list[i] = this.spawn(p.kind, cam, false);
    }
  }
  // the particles, in map coordinates (called inside the camera transform)
  drawAir(ctx) {
    if (!this.style) return;
    for (const p of this.list) {
      const f = Math.min(1, p.t / 0.8, (p.life - p.t) / 0.8); // fade in and out
      if (f <= 0) continue;
      let a = f;
      if (p.k.flicker) a *= 0.6 + 0.4 * Math.sin(p.t * 9 + p.ph);
      if (p.k.blink) a *= Math.max(0, Math.sin(p.t * 2.2 + p.ph));
      if (p.k.soft) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s);
        g.addColorStop(0, `rgba(255,255,255,${0.16 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
        continue;
      }
      ctx.globalAlpha = a * 0.9;
      if (p.k.glow) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.c; ctx.globalAlpha = a * 0.25;
        ctx.beginPath(); ctx.arc(p.x + p.s / 2, p.y + p.s / 2, p.s * 1.8, 0, 7); ctx.fill();
        ctx.globalAlpha = a * 0.9;
      }
      ctx.fillStyle = p.c;
      const flat = p.kind === 'petals' || p.kind === 'leaves' || p.kind === 'maple';
      // falling petals and leaves turn over as they drift: their width swings between full and a sliver
      const w = flat ? Math.max(1, Math.round(p.s * Math.abs(Math.cos(p.t * 3 + p.ph)) + 1)) : p.s;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), w, flat ? Math.max(1, p.s - 1) : p.s);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }
  // grade and vignette, in screen coordinates (called after the camera transform is undone)
  drawScreen(ctx, cw, ch) {
    if (!this.style) return;
    const [col, amt] = this.style.grade || [];
    if (col && amt) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = Math.min(1, amt * 3.2);
      ctx.fillStyle = col; ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    }
    const v = this.style.vignette || 0;
    if (v) {
      const r = Math.hypot(cw, ch) / 2;
      const g = ctx.createRadialGradient(cw / 2, ch / 2, r * 0.32, cw / 2, ch / 2, r);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${v})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
    }
  }
}
