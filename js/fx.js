// Battle effects: particles, projectiles, floating numbers. World coordinates (pixels).
export class FX {
  constructor() { this.list = []; this.shake = 0; }
  add(p) { p.t = 0; this.list.push(p); return p; }
  update(dt) {
    for (const p of this.list) p.t += dt;
    this.list = this.list.filter((p) => p.t < p.life);
    this.shake = Math.max(0, this.shake - dt * 30);
  }
  num(x, y, text, color = '#fff', big = false) {
    this.add({ kind: 'num', x, y, text: String(text), color, big, life: 1.1 });
  }
  // spawn the effect for a skill fx type between points
  cast(fx, color, from, tos, opts = {}) {
    const C = color;
    switch (fx) {
      case 'slash':
        for (const t of tos) this.add({ kind: 'arc', x: t.x, y: t.y - 16, color: C, life: 0.35, r: 22, dir: Math.sign(t.x - from.x) || 1 });
        break;
      case 'qi': case 'throw':
        for (const t of tos) this.add({ kind: 'shot', x0: from.x, y0: from.y - 20, x1: t.x, y1: t.y - 18, color: C, life: 0.35, spin: fx === 'throw' });
        for (const t of tos) this.add({ kind: 'ring', x: t.x, y: t.y - 16, color: C, life: 0.45, r0: 4, r1: 26, delay: 0.3 });
        break;
      case 'beam': {
        const t = tos[tos.length - 1] || from;
        this.add({ kind: 'beam', x0: from.x, y0: from.y - 20, x1: opts.end ? opts.end.x : t.x, y1: (opts.end ? opts.end.y : t.y) - 20, color: C, life: 0.5 });
        break;
      }
      case 'burst':
        this.add({ kind: 'ring', x: from.x, y: from.y - 14, color: C, life: 0.55, r0: 8, r1: 60 });
        this.add({ kind: 'ring', x: from.x, y: from.y - 14, color: '#fff', life: 0.4, r0: 4, r1: 40 });
        for (let i = 0; i < 18; i++) this.spark(from.x, from.y - 14, C, 140);
        break;
      case 'rain':
        for (const t of opts.area || tos) for (let i = 0; i < 4; i++) {
          this.add({ kind: 'drop', x: t.x + (Math.random() - 0.5) * 28, y: t.y - 8 + (Math.random() - 0.5) * 20, color: C, life: 0.5, delay: Math.random() * 0.35 });
        }
        break;
      case 'sound':
        for (let i = 0; i < 3; i++) this.add({ kind: 'ring', x: from.x, y: from.y - 18, color: C, life: 0.7, r0: 6, r1: 80, delay: i * 0.15, thin: true });
        break;
      case 'clone':
        for (const t of tos) this.add({ kind: 'ghost', x: t.x - 18 * (Math.sign(t.x - from.x) || 1), y: t.y, key: opts.key, face: Math.sign(t.x - from.x) || 1, life: 0.5, color: C });
        for (const t of tos) this.add({ kind: 'arc', x: t.x, y: t.y - 16, color: C, life: 0.3, r: 18, dir: 1, delay: 0.2 });
        break;
      case 'aura': case 'heal':
        for (const t of tos.length ? tos : [from]) {
          this.add({ kind: 'pillar', x: t.x, y: t.y, color: C, life: 0.8 });
          for (let i = 0; i < 8; i++) this.add({ kind: 'mote', x: t.x + (Math.random() - 0.5) * 26, y: t.y - Math.random() * 10, color: C, life: 0.9, delay: Math.random() * 0.3 });
        }
        break;
      default:
        for (const t of tos) this.add({ kind: 'ring', x: t.x, y: t.y - 16, color: C, life: 0.35, r0: 4, r1: 20 });
    }
  }
  hit(x, y, color = '#fff') {
    for (let i = 0; i < 6; i++) this.spark(x, y - 18, color, 90);
  }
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
          ctx.lineWidth = 12 * (1 - k) + 2;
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
        case 'ghost':
          ctx.globalAlpha = 0.6 * (1 - k);
          if (drawGhost) drawGhost(ctx, p);
          break;
      }
      ctx.restore();
    }
  }
}
