// Free exploration: grid movement with smooth steps, NPCs, triggers, click-to-walk.
import { TileMap, T, drawObj, OBJDEF } from './tilemap.js';
import { drawChar } from './sprite.js';
import { G } from './state.js';
import { busy } from './ui.js';
import { sfx } from './audio.js';
import { Ambient } from './ambient.js';

const DIRV = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] };

export class Explore {
  constructor(id, def, game) {
    this.id = id; this.def = def; this.game = game;
    this.amb = new Ambient(id);
    this.map = new TileMap(def);
    this.map.render();
    this.time = 0;
    this.npcs = [];
    this.held = {};
    this.path = null;
    const s0 = G.s || { x: 0, y: 0, dir: 's' };
    this.p = { x: s0.x, y: s0.y, px: s0.x * T + T / 2, py: s0.y * T + T - 4, dir: s0.dir || 's', moving: false, t: 0 };
  }
  setNpcs(list) {
    // keep people off trees and walls: move each to the nearest open cell
    const taken = new Set();
    for (const n of list) if (n._kept) taken.add(n.x + ',' + n.y);
    for (const n of list) {
      if (n.obj || n._kept) continue;
      let best = null;
      for (let r = 0; r < 6 && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = n.x + dx, y = n.y + dy;
        if (!this.map.solid(x, y) && !taken.has(x + ',' + y) && !(x === this.p.x && y === this.p.y)) { best = [x, y]; break; }
      }
      if (best) { n.x = best[0]; n.y = best[1]; }
      taken.add(n.x + ',' + n.y);
    }
    this.npcs = list.map((n) => n._kept ? n : ({ dir: 's', ...n, px: n.x * T + T / 2, py: n.y * T + T - 4, t: Math.random() * 3, hx: n.x, hy: n.y }));
  }
  npcAt(x, y) { return this.npcs.find((n) => !n.gone && n.x === x && n.y === y); }
  solid(x, y, self) {
    if (this.map.solid(x, y)) return true;
    const n = this.npcAt(x, y);
    if (n && n !== self && !n.ghost) return true;
    if (self && self !== this.p && this.p.x === x && this.p.y === y) return true;
    return false;
  }
  // ---- input ----
  key(e, down) {
    const k = e.key;
    const dir = { ArrowUp: 'n', ArrowDown: 's', ArrowLeft: 'w', ArrowRight: 'e', w: 'n', s: 's', a: 'w', d: 'e', W: 'n', S: 's', A: 'w', D: 'e' }[k];
    if (dir) { this.held[dir] = down ? performance.now() : 0; if (down) this.path = null; return true; }
    if (k === 'Shift') { this.run = down; return true; }
    if (down && ['Enter', ' ', 'z', 'Z', 'j', 'J', 'e', 'E'].includes(k)) { this.act(); return true; }
    return false;
  }
  pointer(type, wx, wy) {
    if (type !== 'down' || busy() || this.game.scripting) return;
    const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
    const n = this.npcs.find((n) => !n.gone && (n.x === tx && (n.y === ty || n.y === ty + 1)));
    if (n) { this.path = this.route(n.x, n.y, true); this.pathNpc = n; if (this.path && this.path.length === 0) this.talk(n); return; }
    this.pathNpc = null;
    this.path = this.route(tx, ty, false);
    if (this.path && this.path.length === 0) this.act();
  }
  // BFS to (tx,ty), or next to it when adj
  route(tx, ty, adj) {
    const W = this.map.w, H = this.map.h;
    const start = this.p.x + ',' + this.p.y;
    const prev = new Map([[start, null]]);
    let q = [[this.p.x, this.p.y]];
    let found = null;
    let n = 0;
    while (q.length && n++ < 6000) {
      const nq = [];
      for (const [x, y] of q) {
        if (adj ? (Math.abs(x - tx) + Math.abs(y - ty) === 1) : (x === tx && y === ty)) { found = [x, y]; break; }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(k) || this.solid(nx, ny)) continue;
          prev.set(k, x + ',' + y);
          nq.push([nx, ny]);
        }
      }
      if (found) break;
      q = nq;
    }
    if (!found) return null;
    const out = [];
    let k = found.join(',');
    while (k !== start) { out.unshift(k.split(',').map(Number)); k = prev.get(k); }
    return out;
  }
  async act() {
    if (busy() || this.game.scripting || this.p.moving) return;
    const [dx, dy] = DIRV[this.p.dir];
    const fx = this.p.x + dx, fy = this.p.y + dy;
    const n = this.npcAt(fx, fy);
    if (n) return this.talk(n);
    // a building's door: the cell in front of an object with a place
    const o = this.map.objects.find((o) => o.door && o.x === fx && o.y === fy);
    if (o) return this.game.door(o);
  }
  async talk(n) {
    // one encounter at a time: a bump and a chasing foe can both fire in the same frame,
    // and a second call while the first is running would start a second fight right after it
    if (this.game.scripting) return;
    this.path = null;
    if (n.x !== this.p.x) this.p.dir = n.x > this.p.x ? 'e' : 'w'; else this.p.dir = n.y > this.p.y ? 's' : 'n';
    if (!n.fixed) n.dir = this.p.x > n.x ? 'e' : this.p.x < n.x ? 'w' : (this.p.y < n.y ? 'n' : 's');
    await this.game.talk(n);
  }
  // ---- update ----
  update(dt) {
    this.time += dt;
    this.amb.update(dt, this.cam);
    const p = this.p;
    // distance walked this frame; what is left after reaching a cell carries into the next cell,
    // so walking over many cells moves the same amount every frame (no hitch at each cell)
    const sp = (this.run ? 7.5 : 4.6) * T;
    let left = 0;
    const advance = (dist) => {
      const tx = p.x * T + T / 2, ty = p.y * T + T - 4;
      const dx = tx - p.px, dy = ty - p.py, d = Math.hypot(dx, dy);
      if (d <= dist) { p.px = tx; p.py = ty; p.moving = false; left = dist - d; this.arrive(); }
      else { p.px += dx / d * dist; p.py += dy / d * dist; }
    };
    if (p.moving) { advance(sp * dt); p.t += dt; }
    const canMove = !busy() && !this.game.scripting && this.game.mode === this;
    if (!p.moving && canMove) {
      let dir = null;
      let best = 0;
      for (const d in this.held) if (this.held[d] > best) { best = this.held[d]; dir = d; }
      if (dir) this.path = null;
      if (!dir && this.path && this.path.length) {
        const [nx, ny] = this.path[0];
        dir = nx > p.x ? 'e' : nx < p.x ? 'w' : ny > p.y ? 's' : 'n';
      }
      if (dir) {
        p.dir = dir;
        const [dx, dy] = DIRV[dir];
        if (!this.solid(p.x + dx, p.y + dy)) {
          p.x += dx; p.y += dy; p.moving = true;
          if (this.path) this.path.shift();
          if (left > 0) advance(left);
        } else {
          this.path = null;
          // bump into a roaming foe
          const n = this.npcAt(p.x + dx, p.y + dy);
          if (n && n.foe) this.talk(n);
        }
      } else if (this.path && this.path.length === 0) {
        this.path = null;
        if (this.pathNpc) { const n = this.pathNpc; this.pathNpc = null; this.talk(n); }
      }
      if (!p.moving) p.t = 0;
    }
    if (!p.moving && !canMove) p.t = 0;
    // NPC wandering and chasing foes
    for (const n of this.npcs) {
      n.t += dt;
      if (n.gone) continue;
      if (n.moving) {
        const tx = n.x * T + T / 2, ty = n.y * T + T - 4;
        const dx = tx - n.px, dy = ty - n.py, d = Math.hypot(dx, dy), sp = (n.foe ? 2.6 : 1.6) * T;
        if (d <= sp * dt) { n.px = tx; n.py = ty; n.moving = false; } else { n.px += dx / d * sp * dt; n.py += dy / d * sp * dt; }
        continue;
      }
      if (busy() || this.game.scripting || this.game.mode !== this) continue;
      if (n.foe && Math.abs(n.x - p.x) + Math.abs(n.y - p.y) <= 1 && !p.moving) { this.talk(n); continue; }
      if ((n.wander || n.foe) && n.t > (n.next || 0)) {
        n.next = n.t + 0.8 + Math.random() * 2.2;
        let dirs = ['n', 's', 'e', 'w'];
        if (n.foe && Math.abs(n.x - p.x) + Math.abs(n.y - p.y) < 7) {
          dirs = [p.x > n.x ? 'e' : 'w', p.y > n.y ? 's' : 'n'];
          n.next = n.t + 0.35;
        }
        const d = dirs[Math.floor(Math.random() * dirs.length)];
        const [dx, dy] = DIRV[d];
        const nx = n.x + dx, ny = n.y + dy;
        const r = n.wander || 4;
        if (!this.solid(nx, ny, n) && (n.foe || (Math.abs(nx - n.hx) <= r && Math.abs(ny - n.hy) <= r))) { n.x = nx; n.y = ny; n.moving = true; n.dir = d; }
      }
    }
  }
  arrive() {
    const p = this.p;
    G.s.x = p.x; G.s.y = p.y; G.s.dir = p.dir;
    if (this.id === 'world' || (p.x + p.y) % 2 === 0) sfx('step');
    for (const e of this.def.exits || []) {
      if (p.x >= e.x && p.x < e.x + e.w && p.y >= e.y && p.y < e.y + e.h) { this.path = null; this.held = {}; this.game.goto(e.to, e.tx, e.ty, e.dir || p.dir); return; }
    }
    this.game.step(this, p.x, p.y);
  }
  // ---- drawing ----
  camera(cw, ch) {
    const sc = Math.max(1, Math.min(cw / 640, ch / 368));
    const vw = cw / sc, vh = ch / sc;
    let x = this.p.px - vw / 2, y = this.p.py - 16 - vh / 2;
    const mw = this.map.w * T, mh = this.map.h * T;
    x = mw < vw ? (mw - vw) / 2 : Math.max(0, Math.min(mw - vw, x));
    y = mh < vh ? (mh - vh) / 2 : Math.max(0, Math.min(mh - vh, y));
    return { sc, x, y, vw, vh };
  }
  draw(ctx, cw, ch) {
    const cam = this.camera(cw, ch);
    this.cam = cam;
    ctx.fillStyle = '#10130f'; ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.scale(cam.sc, cam.sc);
    ctx.translate(-Math.round(cam.x * cam.sc) / cam.sc, -Math.round(cam.y * cam.sc) / cam.sc);
    ctx.drawImage(this.map.canvas, 0, 0);
    const list = [];
    for (const o of this.map.objects) {
      if (o.hidden && !(G.s && G.s.flags['show_' + o.place])) continue;
      if (OBJDEF[o.o] && OBJDEF[o.o].floor) { drawObj(ctx, o); continue; } // lies on the ground, under everyone
      if (o.cond && !o.cond()) continue;
      list.push({ y: (o.y + 1) * T - 2, o });
    }
    for (const n of this.npcs) if (!n.gone) list.push({ y: n.py, n });
    if (G.s) list.push({ y: this.p.py + 0.1, p: this.p });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.o) { drawObj(ctx, it.o); continue; }
      const c = it.n || it.p;
      if (it.n && it.n.obj) { drawObj(ctx, { o: it.n.obj, x: it.n.x, y: it.n.y }); continue; }
      const key = it.p ? 'hero' : c.key;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(c.px, c.py - 1, 10, 4, 0, 0, 7); ctx.fill();
      const walking = it.p ? (c.moving || (this.path && this.path.length)) : c.moving;
      drawChar(ctx, key, walking ? 'walk' : 'idle', c.dir, c.px, c.py, { t: it.p ? this.time : c.t, tint: c.tint, scale: c.scale });
      if (it.n && it.n.mark) {
        const bob = Math.sin(this.time * 4) * 2;
        ctx.fillStyle = it.n.mark === '!' ? '#ffd45a' : '#9fd3ff';
        ctx.font = 'bold 14px "GenWan", serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = '#000';
        ctx.strokeText(it.n.mark, c.px, c.py - 50 + bob); ctx.fillText(it.n.mark, c.px, c.py - 50 + bob);
      }
    }
    this.amb.drawAir(ctx);
    // place names on the world map
    if (this.def.world) {
      ctx.font = 'bold 13px "GenWan", serif'; ctx.textAlign = 'center';
      for (const o of this.map.objects) if (o.place && (!o.hidden || (G.s && G.s.flags['show_' + o.place]))) {
        const nm = this.game.placeName(o.place);
        const x = o.x * T + T / 2, y = (o.y + 1) * T + 14;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(nm, x, y);
        ctx.fillStyle = '#ffe9b0'; ctx.fillText(nm, x, y);
      }
    }
    if (this.def.dark) { ctx.fillStyle = `rgba(12,0,24,${this.def.dark})`; ctx.fillRect(cam.x, cam.y, cam.vw, cam.vh); }
    ctx.restore();
    this.amb.drawScreen(ctx, cw, ch);
  }
}
