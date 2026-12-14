// Grid tactics battle: timeline turns (speed), move then act, facing and flanking, combined attacks (合擊).
import { TileMap, T, drawObj } from './tilemap.js';
import { drawChar, animLen, resolve as resolveAnim } from './sprite.js';
import { FX } from './fx.js';
import { CHARS } from './data_chars.js';
import { statsAt, skillsOf, charName } from './units.js';
import { G, memberStats, knownSkills, ITEMS, giveExp } from './state.js';
import { choose, moveCard, say, toast, wait, banner, esc } from './ui.js';
import { sfx } from './audio.js';

const GW = 13, GH = 9, OX = 4, OY = 2, MW = GW + 8, MH = GH + 4;
export const PUPPET = 'rgba(64,16,104,0.55)';

const BASIC = { id: 'attack', name: '普攻', anim: 'attack', shape: 'single', range: [1, 1], pow: 1.0, stat: 'atk', mp: 0, basic: true };

const FIELDS = {
  field: { base: '.', deco: ['boulder', 'pine', 'peach'], patch: ',' },
  town: { base: '=', deco: ['lantern', 'stall', 'well', 'boulder'], patch: '.' },
  forest: { base: '.', deco: ['pine', 'pine', 'bamboo', 'willow'], patch: ',' },
  cursed: { base: '%', deco: ['deadtree', 'boulder', 'grave'], patch: '%' },
  fortress: { base: '=', deco: ['boulder', 'rack', 'lantern'], patch: ',' },
  cave: { base: '%', deco: ['boulder', 'boulder', 'grave'], patch: '%', dark: 0.35 },
  stage: { base: '_', deco: ['lantern', 'rack'], patch: '=', ring: '=' },
  temple: { base: '=', deco: ['lantern', 'pine', 'stele'], patch: '.' },
};

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296; }

function buildField(kind, seed) {
  const f = FIELDS[kind] || FIELDS.field;
  const r = rng(seed);
  const rows = [];
  for (let y = 0; y < MH; y++) {
    let s = '';
    for (let x = 0; x < MW; x++) {
      const inGrid = x >= OX && x < OX + GW && y >= OY && y < OY + GH;
      let c = f.base;
      if (f.ring && !inGrid) c = f.ring;
      if (!inGrid && kind !== 'stage' && kind !== 'fortress' && kind !== 'town' && (x < 2 || x >= MW - 2 || y < 1 || y >= MH - 1)) c = kind === 'cursed' || kind === 'cave' ? '%' : '^';
      s += c;
    }
    rows.push(s);
  }
  // a patch of the secondary terrain through the middle
  if (f.patch !== f.base) {
    const py = OY + 2 + Math.floor(r() * (GH - 4));
    for (let x = OX + 3; x < OX + GW - 3; x++) for (let y = py; y < py + 2; y++) rows[y] = rows[y].slice(0, x) + f.patch + rows[y].slice(x + 1);
  }
  const objects = [];
  const used = new Set();
  // obstacles inside the grid, away from the spawn columns
  const n = 4 + Math.floor(r() * 4);
  for (let i = 0; i < n * 3 && objects.length < n; i++) {
    const gx = 3 + Math.floor(r() * (GW - 6)), gy = Math.floor(r() * GH);
    const k = gx + ',' + gy;
    if (used.has(k)) continue;
    const o = f.deco[Math.floor(r() * f.deco.length)];
    if (o === 'stall' || o === 'well' || o === 'rack') { if (used.has(gx + 1 + ',' + gy)) continue; used.add(gx + 1 + ',' + gy); }
    used.add(k);
    objects.push({ o, x: gx + OX, y: gy + OY, w: (o === 'stall' || o === 'well' || o === 'rack') ? 2 : 1, h: 1 });
  }
  // scenery outside the grid
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(r() * MW), y = Math.floor(r() * MH);
    if (x >= OX - 1 && x <= OX + GW && y >= OY - 1 && y <= OY + GH) continue;
    objects.push({ o: f.deco[Math.floor(r() * f.deco.length)], x, y, w: 1, h: 1, pass: true });
  }
  return new TileMap({ rows, objects });
}

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export class Battle {
  constructor(opts, done) {
    this.opts = opts;
    this.done = done;
    this.map = buildField(opts.field || 'field', opts.seed || (Date.now() & 0xffff));
    this.map.render();
    this.fx = new FX();
    this.units = [];
    this.time = 0;
    this.hl = null; // highlighted cells: Map key -> color
    this.area = null;
    this.cursor = null;
    this.pick = null; // pending cell pick {cells:Set, resolve, areaOf}
    this.log = [];
    this.auto = false;
    const allies = opts.allies || G.s.party.slice(0, 6);
    allies.forEach((k, i) => {
      const m = G.s.members[k];
      const st = memberStats(k);
      const u = this.addUnit({ key: k, side: 'ally', lv: m.lv, st, hp: Math.max(1, Math.min(st.hp, m.hp)), mp: Math.min(st.mp, m.mp), skills: knownSkills(k) });
      const pos = (opts.allyPos && opts.allyPos[i]) || [1 + (i % 2), [4, 2, 6, 3, 5, 1, 7][Math.floor(i / 1)] ?? i];
      u.x = pos[0]; u.y = pos[1];
    });
    (opts.guests || []).forEach((g, i) => {
      const st = statsAt(g.key, g.lv);
      const u = this.addUnit({ key: g.key, side: 'ally', lv: g.lv, st, hp: st.hp, mp: st.mp, skills: skillsOf(g.key), guest: true });
      u.x = 2; u.y = [8, 0, 7][i] ?? i;
    });
    (opts.enemies || []).forEach((e, i) => {
      const st = statsAt(e.key, e.lv);
      if (e.boss) { st.hp = Math.round(st.hp * (e.boss === 2 ? 3.2 : 2.3)); st.atk = Math.round(st.atk * 1.1); st.int = Math.round(st.int * 1.1); st.def = Math.round(st.def * 1.1); }
      if (e.hpMul) st.hp = Math.round(st.hp * e.hpMul);
      if (e.weak) { st.atk = Math.round(st.atk * e.weak); st.int = Math.round(st.int * e.weak); st.spd = Math.max(6, st.spd - 3); }
      const u = this.addUnit({ key: e.key, side: 'enemy', lv: e.lv, st, hp: st.hp, mp: st.mp, skills: skillsOf(e.key), tint: e.puppet ? PUPPET : null, boss: !!e.boss, name: e.name || ((e.puppet ? '黑弦傀儡・' : '') + charName(e.key)) });
      const pos = e.pos || [GW - 2 - (i % 2), [4, 2, 6, 3, 5, 1, 7, 0, 8][Math.floor(i)] ?? i];
      u.x = pos[0]; u.y = pos[1];
    });
    for (const u of this.units) if (u.side === 'enemy' && G.s) G.s.flags['met_' + u.key] = 1;
    for (const u of this.units) { this.fixSpawn(u); u.px = this.cx(u.x); u.py = this.cy(u.y); u.face = u.side === 'ally' ? 1 : -1; u.ct = Math.random() * 30; }
  }
  addUnit(o) {
    const u = { name: o.name || (o.key === 'hero' ? G.s.heroName : charName(o.key)), alive: true, ct: 0, buff: 0, guard: 0, stun: 0, cds: {}, anim: 'idle', animT: 0, ...o };
    this.units.push(u);
    return u;
  }
  addGuest(key, lv) {
    const st = statsAt(key, lv);
    const u = this.addUnit({ key, side: 'ally', lv, st, hp: st.hp, mp: st.mp, skills: skillsOf(key), guest: true });
    u.x = 0; u.y = 4; this.fixSpawn(u);
    u.px = this.cx(u.x); u.py = this.cy(u.y); u.face = 1; u.ct = 100;
    this.fx.cast('burst', '#ffffff', { x: u.px, y: u.py }, []);
    return u;
  }
  fixSpawn(u) {
    const taken = (x, y) => this.units.some((o) => o !== u && o.x === x && o.y === y);
    let tries = 0;
    while ((this.blocked(u.x, u.y) || taken(u.x, u.y)) && tries++ < 60) {
      u.y = (u.y + 1) % GH;
      if (tries % GH === 0) u.x += u.side === 'ally' ? 1 : -1;
    }
  }
  cx(gx) { return (gx + OX) * T + T / 2; }
  cy(gy) { return (gy + OY) * T + T - 6; }
  inGrid(x, y) { return x >= 0 && y >= 0 && x < GW && y < GH; }
  blocked(x, y) { return !this.inGrid(x, y) || this.map.solid(x + OX, y + OY); }
  unitAt(x, y) { return this.units.find((u) => u.alive && u.x === x && u.y === y); }
  alive(side) { return this.units.filter((u) => u.alive && u.side === side); }

  // ---------- main loop ----------
  async run() {
    sfx('battle');
    if (this.opts.intro) await this.opts.intro(this);
    for (;;) {
      const r = this.result();
      if (r) return this.finish(r);
      const u = this.nextActor();
      this.cur = u;
      if (u.buff > 0) u.buff--;
      u.guard = 0;
      for (const k in u.cds) if (u.cds[k] > 0) u.cds[k]--;
      u.mp = Math.min(u.st.mp, u.mp + 3);
      if (u.stun > 0) {
        u.stun--;
        this.fx.num(u.px, u.py - 10, '封穴', '#c8a0ff');
        await wait(500);
        u.ct -= 70;
        continue;
      }
      if (this.opts.onTurn) await this.opts.onTurn(this, u);
      if (this.result()) continue;
      if (u.side === 'ally' && !this.auto) await this.playerTurn(u);
      else await this.aiTurn(u);
      u.ct -= 100;
      this.cur = null;
      await wait(120);
    }
  }
  nextActor() {
    for (;;) {
      const ready = this.units.filter((u) => u.alive && u.ct >= 100);
      if (ready.length) { ready.sort((a, b) => b.ct - a.ct); return ready[0]; }
      for (const u of this.units) if (u.alive) u.ct += u.st.spd;
    }
  }
  order(n = 8) {
    const sim = this.units.filter((u) => u.alive).map((u) => ({ u, ct: u.ct }));
    const out = [];
    let guard = 0;
    while (out.length < n && guard++ < 500) {
      const ready = sim.filter((s) => s.ct >= 100).sort((a, b) => b.ct - a.ct);
      if (ready.length) { out.push(ready[0].u); ready[0].ct -= 100; continue; }
      for (const s of sim) s.ct += s.u.st.spd;
    }
    return out;
  }
  result() {
    if (this.forced) return this.forced;
    const boss = this.units.find((u) => u.boss && u.side === 'enemy');
    if (this.opts.winOnBoss && boss && !boss.alive) return 'win';
    if (!this.alive('enemy').length) return 'win';
    if (!this.alive('ally').length) return 'lose';
    if (!this.opts.allies && this.units.find((u) => u.key === 'hero' && !u.alive)) return 'lose';
    return null;
  }
  async finish(r) {
    await wait(500);
    if (r === 'win') {
      sfx('win');
      const allies = this.units.filter((u) => u.side === 'ally' && !u.guest);
      for (const u of this.units.filter((u) => u.side === 'ally')) { u.anim = 'victory'; u.animT = 0; }
      const lvs = this.units.filter((u) => u.side === 'enemy');
      let exp = Math.round(lvs.reduce((a, u) => a + u.lv * (u.boss ? 30 : 10) + 6, 0) * (this.opts.expMul || 1));
      const gold = Math.round(lvs.reduce((a, u) => a + u.lv * (u.boss ? 20 : 5) + 4, 0) * (this.opts.goldMul ?? 1));
      if (!this.opts.allies) {
        for (const u of allies) { const m = G.s.members[u.key]; if (m) { m.hp = u.alive ? u.hp : 1; m.mp = u.mp; } }
        const pk = allies.map((u) => u.key);
        const ups = giveExp(pk, exp);
        const rest = Object.keys(G.s.members).filter((k) => !pk.includes(k));
        giveExp(rest, Math.round(exp * 0.5));
        G.s.gold += gold;
        G.s.wins++;
        let msg = `勝利！　得經驗 ${exp}　銀兩 ${gold}`;
        if (this.opts.loot) for (const [k, n] of Object.entries(this.opts.loot)) { G.s.items[k] = (G.s.items[k] || 0) + n; msg += `　${ITEMS[k].name}×${n}`; }
        await banner('勝', msg, 1600);
        for (const up of ups) toast(`${up.key === 'hero' ? G.s.heroName : charName(up.key)} 升到第 ${up.lv} 重`);
      } else await banner('勝', '', 1200);
    } else if (r === 'lose') {
      if (!this.opts.allies) for (const u of this.units.filter((u) => u.side === 'ally' && !u.guest)) { const m = G.s.members[u.key]; if (m) { m.hp = Math.max(1, u.hp); m.mp = u.mp; } }
      await banner('敗', this.opts.canLose ? '' : '勝敗乃兵家常事', 1400);
    }
    return r;
  }

  // ---------- player turn ----------
  reach(u) {
    const res = new Map([[u.x + ',' + u.y, [[u.x, u.y]]]]);
    let front = [[u.x, u.y, [[u.x, u.y]]]];
    for (let s = 0; s < u.st.mov; s++) {
      const nf = [];
      for (const [x, y, p] of front) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
        if (res.has(k) || this.blocked(nx, ny)) continue;
        const o = this.unitAt(nx, ny);
        if (o && o.side !== u.side) continue;
        const np = [...p, [nx, ny]];
        res.set(k, np);
        nf.push([nx, ny, np]);
      }
      front = nf;
    }
    for (const k of [...res.keys()]) { const [x, y] = k.split(',').map(Number); const o = this.unitAt(x, y); if (o && o !== u) res.delete(k); }
    return res;
  }
  async playerTurn(u) {
    const ox = u.x, oy = u.y;
    for (;;) {
      const reach = this.reach(u);
      const cell = await this.pickCell([...reach.keys()], { color: 'rgba(80,160,255,0.35)', self: u, hint: '選擇移動位置（點自己＝原地）' });
      if (cell === 'auto') { this.auto = true; return this.aiTurn(u); }
      if (cell && (cell[0] !== u.x || cell[1] !== u.y)) await this.walk(u, reach.get(cell.join(',')));
      for (;;) {
        const opts = [
          { label: '攻擊', sub: `${CHARS[u.key].attack || '普攻'}` },
          { label: '武學', disabled: !u.skills.length },
          { label: '道具', disabled: !Object.values(G.s.items).some((n) => n > 0) },
          { label: '待機', sub: '守勢：所受傷害減三成' },
          { label: '重新移動' },
        ];
        const c = await choose(opts, { cls: 'bmenu', title: u.name, cancel: 4 });
        if (c === 0) { if (await this.useSkill(u, BASIC)) return; }
        else if (c === 1) {
          const sk = u.skills;
          const i = await choose([...sk.map((s) => ({
            label: `${s.name}${s.ult ? '〔絕〕' : ''}　<b class="mp">${s.mp}</b>`, sub: s.desc + (u.cds[s.id] ? `（冷卻 ${u.cds[s.id]}）` : ''),
            disabled: u.mp < s.mp || u.cds[s.id] > 0,
          })), { label: '返回' }], { cls: 'bmenu wide', title: `內力 ${u.mp}/${u.st.mp}`, cancel: sk.length });
          if (i < sk.length && await this.useSkill(u, sk[i])) return;
        } else if (c === 2) { if (await this.useItem(u)) return; }
        else if (c === 3) { u.guard = 1; this.faceNearest(u); this.fx.num(u.px, u.py, '守', '#9cf'); u.ct += 20; return; }
        else if (c === 4) { u.x = ox; u.y = oy; u.px = this.cx(ox); u.py = this.cy(oy); break; }
      }
    }
  }
  faceNearest(u) {
    const foes = this.alive(u.side === 'ally' ? 'enemy' : 'ally');
    if (!foes.length) return;
    foes.sort((a, b) => dist(u, a) - dist(u, b));
    if (foes[0].x !== u.x) u.face = Math.sign(foes[0].x - u.x);
  }
  async useItem(u) {
    const keys = Object.keys(G.s.items).filter((k) => G.s.items[k] > 0 && ITEMS[k].use && !ITEMS[k].use.lv && !ITEMS[k].use.art);
    const i = await choose([...keys.map((k) => ({ label: `${ITEMS[k].name} ×${G.s.items[k]}`, sub: ITEMS[k].desc })), { label: '返回' }], { cls: 'bmenu wide', cancel: keys.length });
    if (i >= keys.length) return false;
    const it = ITEMS[keys[i]];
    const cells = this.units.filter((o) => o.side === 'ally' && dist(o, u) <= 1 && (it.use.revive ? !o.alive : o.alive)).map((o) => o.x + ',' + o.y);
    if (!cells.length) { toast('身旁沒有可用的對象'); return false; }
    const cell = await this.pickCell(cells, { color: 'rgba(120,255,160,0.35)', hint: '選擇對象（自己或相鄰同伴）' });
    if (!cell) return false;
    const t = this.units.find((o) => o.side === 'ally' && o.x === cell[0] && o.y === cell[1] && (it.use.revive ? !o.alive : o.alive));
    if (!t) return false;
    G.s.items[keys[i]]--;
    if (it.use.revive) { t.alive = true; t.hp = Math.round(t.st.hp * it.use.revive); t.anim = 'idle'; t.dead = 0; }
    if (it.use.hp) { const h = Math.min(t.st.hp - t.hp, it.use.hp); t.hp += h; this.fx.num(t.px, t.py, '+' + h, '#7f7'); }
    if (it.use.mp) { const h = Math.min(t.st.mp - t.mp, it.use.mp); t.mp += h; this.fx.num(t.px, t.py - 12, '+' + h, '#7cf'); }
    if (it.use.cure) t.stun = 0;
    this.fx.cast('heal', '#8f8', t, [t]);
    sfx('heal');
    await wait(500);
    return true;
  }

  // the cells a skill can be aimed at, and the area each covers
  targets(u, s, x = u.x, y = u.y) {
    const out = new Map();
    const add = (tx, ty, area) => out.set(tx + ',' + ty, area.filter(([a, b]) => this.inGrid(a, b)));
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    switch (s.shape) {
      case 'single':
        for (let tx = 0; tx < GW; tx++) for (let ty = 0; ty < GH; ty++) {
          const d = Math.abs(tx - x) + Math.abs(ty - y);
          if (d >= s.range[0] && d <= s.range[1]) add(tx, ty, [[tx, ty]]);
        }
        break;
      case 'sweep':
        for (const [dx, dy] of dirs) add(x + dx, y + dy, [[x + dx, y + dy], [x + dx + dy, y + dy + dx], [x + dx - dy, y + dy - dx]]);
        break;
      case 'line':
        for (const [dx, dy] of dirs) { const a = []; for (let i = 1; i <= s.len; i++) a.push([x + dx * i, y + dy * i]); add(x + dx, y + dy, a); }
        break;
      case 'around': { const a = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) a.push([x + dx, y + dy]); add(x, y, a); break; }
      case 'diamond': { const a = []; for (let dx = -s.r; dx <= s.r; dx++) for (let dy = -s.r; dy <= s.r; dy++) { const d = Math.abs(dx) + Math.abs(dy); if (d && d <= s.r) a.push([x + dx, y + dy]); } add(x, y, a); break; }
      case 'square':
        for (let tx = 0; tx < GW; tx++) for (let ty = 0; ty < GH; ty++) {
          const d = Math.abs(tx - x) + Math.abs(ty - y);
          if (d >= s.range[0] && d <= s.range[1]) { const a = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) a.push([tx + dx, ty + dy]); add(tx, ty, a); }
        }
        break;
      case 'heal':
        for (let tx = 0; tx < GW; tx++) for (let ty = 0; ty < GH; ty++) {
          const d = Math.abs(tx - x) + Math.abs(ty - y);
          if (d <= s.range[1]) { const a = []; for (let dx = -s.r; dx <= s.r; dx++) for (let dy = -s.r; dy <= s.r; dy++) if (Math.abs(dx) + Math.abs(dy) <= s.r) a.push([tx + dx, ty + dy]); add(tx, ty, a); }
        }
        break;
      case 'multi': {
        const foes = this.alive(u.side === 'ally' ? 'enemy' : 'ally').filter((o) => Math.abs(o.x - x) + Math.abs(o.y - y) <= s.range[1]);
        foes.sort((a, b) => (a.hp - b.hp));
        add(x, y, foes.slice(0, s.n).map((o) => [o.x, o.y]));
        break;
      }
      case 'self': add(x, y, [[x, y]]); break;
    }
    return out;
  }
  affected(u, s, area) {
    const friendly = s.shape === 'heal' || s.shape === 'self';
    return area.map(([a, b]) => this.unitAt(a, b)).filter((o) => o && (friendly ? o.side === u.side : o.side !== u.side));
  }
  async useSkill(u, s) {
    const tg = this.targets(u, s);
    const cell = await this.pickCell([...tg.keys()], {
      color: s.shape === 'heal' || s.shape === 'self' ? 'rgba(120,255,160,0.3)' : 'rgba(255,90,70,0.32)',
      areaOf: (k) => tg.get(k), user: u, skill: s, hint: `${s.name}：${s.desc || '近身攻擊一人'}`,
    });
    if (!cell) return false;
    const area = tg.get(cell.join(','));
    const hits = this.affected(u, s, area);
    if (!hits.length && s.shape !== 'self' && s.shape !== 'heal') { toast('範圍內沒有敵人'); return false; }
    await this.execute(u, s, cell, area);
    return true;
  }

  // pick a cell among `cells` (keys "x,y"); resolves [x,y] or null
  pickCell(cells, o = {}) {
    return new Promise((res) => {
      this.pick = { cells: new Set(cells), ...o, resolve: (v) => { this.pick = null; this.hint = ''; res(v); } };
      this.hint = o.hint || '';
      const c = this.cur || o.self;
      if (c) this.cursor = [c.x, c.y];
    });
  }

  // ---------- actions ----------
  async walk(u, path) {
    if (!path || path.length < 2) return;
    u.anim = 'walk';
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i];
      if (x !== u.x) u.face = Math.sign(x - u.x);
      const sx = u.px, sy = u.py, tx = this.cx(x), ty = this.cy(y);
      const t0 = performance.now();
      await new Promise((r) => {
        const step = () => {
          const k = Math.min(1, (performance.now() - t0) / (130 / (window.__fast || 1)));
          u.px = sx + (tx - sx) * k; u.py = sy + (ty - sy) * k;
          if (k < 1) requestAnimationFrame(step); else r();
        };
        step();
      });
      u.x = x; u.y = y;
    }
    u.anim = 'idle';
  }
  async play(u, anim) {
    u.anim = anim; u.animT = 0;
    const len = Math.max(0.35, animLen(u.key, anim));
    return len;
  }
  dmgCalc(u, t, s) {
    const stat = u.st[s.stat || 'atk'] * (u.buff > 0 ? 1.3 : 1);
    let d = stat * s.pow * 2.1 * (52 / (52 + t.st.def * (t.buff > 0 ? 1.3 : 1)));
    let tag = '';
    // flanking: attacked from behind or the side
    if (u.x !== t.x && Math.sign(u.x - t.x) !== t.face) { d *= 1.4; tag = '背擊'; }
    else if (u.x === t.x) { d *= 1.15; tag = '側擊'; }
    if (t.guard) d *= 0.7;
    return { d, tag };
  }
  async execute(u, s, cell, area, isFollow = false) {
    const center = { x: this.cx(cell[0]), y: this.cy(cell[1]) };
    if (cell[0] !== u.x) u.face = Math.sign(cell[0] - u.x);
    else if (s.shape !== 'self') {
      const h = this.affected(u, s, area)[0];
      if (h && h.x !== u.x) u.face = Math.sign(h.x - u.x);
    }
    u.mp -= s.mp || 0;
    if (s.cd) u.cds[s.id] = s.cd;
    if (!s.basic && !isFollow) {
      moveCard(s.name, s.color, u.name);
      sfx(s.ult ? 'ult' : 'skill');
    }
    const len = await this.play(u, s.basic ? (Math.random() < 0.5 || !resolveAnim(u.key, 'attack2', 'e') ? 'attack' : 'attack2') : s.anim);
    // close moves step in toward the target and back (a puppeteer's lunge); ranged moves rock back a little
    {
      const h0 = this.affected(u, s, area)[0];
      const tx = h0 ? h0.px : center.x, ty = h0 ? h0.py : center.y;
      const d = Math.hypot(tx - u.px, ty - u.py) || 1;
      const close = s.shape !== 'self' && s.shape !== 'heal' && d <= T * 1.5;
      const far = s.shape !== 'self' && s.shape !== 'heal' && !close;
      if (close || far) { const m = close ? 12 : -4; u.lunge = { t: 0, dur: len * 0.9, dx: (tx - u.px) / d * m, dy: (ty - u.py) / d * m * 0.6 }; }
      if (s.shape === 'self' || s.ult) this.fx.sprite('impact', u.px, u.py - 20, { color: s.color, scale: 0.5, add: true });
    }
    await wait(len * 1000 * 0.5);
    const hits = this.affected(u, s, area);
    const from = { x: u.px, y: u.py };
    const tos = hits.map((h) => ({ x: h.px, y: h.py }));
    const areaPts = area.map(([a, b]) => ({ x: this.cx(a), y: this.cy(b) }));
    if (s.basic) this.fx.cast('slash', '#fff', from, tos);
    else this.fx.cast(s.fx === 'aura' && s.shape === 'heal' ? 'heal' : s.fx, s.color, from, tos.length ? tos : [center], { area: areaPts, key: u.key, end: areaPts[areaPts.length - 1] });
    if (s.ult) this.fx.shake = 8;
    await wait(s.fx === 'qi' || s.fx === 'throw' ? 300 : 120);
    if (s.shape === 'self') {
      u.buff = 3;
      const h = Math.round(u.st.hp * 0.12);
      u.hp = Math.min(u.st.hp, u.hp + h);
      this.fx.num(u.px, u.py, '攻防提升', s.color);
      sfx('heal');
    } else if (s.shape === 'heal') {
      for (const h of hits) {
        const v = Math.round(u.st.int * s.pow * 2.2);
        const got = Math.min(h.st.hp - h.hp, v);
        h.hp += got;
        this.fx.num(h.px, h.py, '+' + got, '#7f7');
      }
      sfx('heal');
    } else {
      sfx(s.basic ? 'hit' : 'hit2');
      for (const h of hits) await this.damage(u, h, s, isFollow);
      if (hits.length) { this.stop = s.ult ? 0.12 : 0.06; await wait(s.ult ? 120 : 60); }
    }
    await wait(Math.max(150, len * 1000 * 0.5));
    u.anim = 'idle';
    // 合擊: allies next to a single target may join in
    if (!isFollow && hits.length === 1 && s.shape !== 'heal' && s.shape !== 'self' && hits[0].alive) {
      const t = hits[0];
      const mates = this.units.filter((o) => o.alive && o !== u && o.side === u.side && !o.stun && dist(o, t) === 1);
      for (const m of mates) {
        if (!t.alive || Math.random() > 0.4) continue;
        moveCard('合擊', '#ffd45a', m.name);
        await this.execute(m, { ...BASIC, pow: 0.6 }, [t.x, t.y], [[t.x, t.y]], true);
      }
    }
  }
  async damage(u, t, s, isFollow) {
    let { d, tag } = this.dmgCalc(u, t, s);
    let crit = Math.random() < 0.08;
    if (crit) d *= 1.5;
    d = Math.max(1, Math.round(d * (0.92 + Math.random() * 0.16)));
    if (window.__god) d = t.side === 'ally' ? 1 : d * 5; // tests
    t.hp = Math.max(0, t.hp - d);
    this.fx.hit(t.px, t.py, s.color || '#fff', crit);
    // the struck puppet flashes white and is knocked back a step's worth, then settles
    t.flash = crit ? 0.16 : 0.1;
    { const dx = Math.sign(t.px - u.px) || t.face * -1; t.knock = { t: 0, dur: 0.28, dx: dx * (crit || s.ult ? 7 : 4) }; }
    if (crit || s.ult) this.fx.shake = Math.max(this.fx.shake, crit ? 5 : 8);
    this.fx.num(t.px, t.py, d, crit ? '#ffd040' : (t.side === 'ally' ? '#ff8080' : '#fff'), crit || s.ult);
    if (tag) this.fx.num(t.px, t.py - 16, tag, '#ffb060');
    if (s.stun && Math.random() < s.stun && t.hp > 0 && !t.boss) { t.stun = 1; this.fx.num(t.px, t.py - 30, '封穴', '#c8a0ff'); }
    if (s.push && t.hp > 0) {
      const dx = Math.sign(t.x - u.x), dy = dx ? 0 : Math.sign(t.y - u.y);
      const nx = t.x + dx, ny = t.y + dy;
      if (!this.blocked(nx, ny) && !this.unitAt(nx, ny)) { t.x = nx; t.y = ny; t.px = this.cx(nx); t.py = this.cy(ny); }
    }
    if (t.hp <= 0) {
      t.alive = false; t.anim = 'death'; t.animT = 0; t.dead = 0.001;
      this.fx.down(t.px, t.py);
      sfx('down');
      if (this.opts.onDown) await this.opts.onDown(this, t);
    } else { t.anim = 'hurt'; t.animT = 0; setTimeout(() => { if (t.alive && t.anim === 'hurt') t.anim = 'idle'; }, 450); }
  }

  // ---------- AI ----------
  async aiTurn(u) {
    await wait(220);
    const reach = this.reach(u);
    const foes = this.alive(u.side === 'ally' ? 'enemy' : 'ally');
    const friends = this.alive(u.side);
    let best = null;
    const skills = [BASIC, ...u.skills.filter((s) => u.mp >= s.mp && !(u.cds[s.id] > 0))];
    for (const [k] of reach) {
      const [x, y] = k.split(',').map(Number);
      for (const s of skills) {
        if (s.shape === 'self') {
          if (u.buff > 0 || u.hp > u.st.hp * 0.75) continue;
          const sc = 30 + (1 - u.hp / u.st.hp) * 40;
          if (!best || sc > best.sc) best = { sc, x, y, s, cell: [x, y], area: [[x, y]] };
          continue;
        }
        const tg = this.targets({ ...u, x, y }, s, x, y);
        for (const [ck, area] of tg) {
          let sc = 0;
          if (s.shape === 'heal') {
            for (const [a, b] of area) { const o = (a === u.x && b === u.y) ? u : this.unitAt(a, b); const oo = (a === x && b === y) ? u : o; if (oo && oo.side === u.side && oo.alive) { const miss = oo.st.hp - oo.hp; if (miss > oo.st.hp * 0.3) sc += miss * 0.6; } }
          } else {
            for (const [a, b] of area) {
              const o = this.unitAt(a, b);
              if (!o || o === u) continue;
              if (o.side === u.side) { sc -= 5; continue; }
              const fake = { ...u, x, y };
              const { d } = this.dmgCalc(fake, o, s);
              sc += Math.min(d, o.hp) + (d >= o.hp ? 40 : 0) + (o.key === 'hero' ? 8 : 0);
            }
          }
          if (sc <= 0) continue;
          sc -= (s.mp || 0) * 0.15;
          sc += Math.random() * 3;
          if (!best || sc > best.sc) best = { sc, x, y, s, cell: ck.split(',').map(Number), area };
        }
      }
    }
    if (best) {
      if (best.x !== u.x || best.y !== u.y) await this.walk(u, reach.get(best.x + ',' + best.y));
      // re-aim from the new place
      if (best.s.shape === 'multi') best.area = this.targets(u, best.s).get(u.x + ',' + u.y) || best.area;
      await this.execute(u, best.s, best.cell, best.area);
      return;
    }
    // move towards the nearest foe
    if (!foes.length) return;
    let bk = null, bd = 1e9;
    for (const [k, p] of reach) {
      const [x, y] = k.split(',').map(Number);
      const d = Math.min(...foes.map((f) => Math.abs(f.x - x) + Math.abs(f.y - y))) + p.length * 0.01;
      if (d < bd) { bd = d; bk = k; }
    }
    if (bk) await this.walk(u, reach.get(bk));
    this.faceNearest(u);
  }

  // ---------- input ----------
  pointer(type, wx, wy) {
    const gx = Math.floor(wx / T) - OX, gy = Math.floor(wy / T) - OY;
    if (type === 'move') { if (this.inGrid(gx, gy)) this.cursor = [gx, gy]; return; }
    if (type === 'down') {
      if (this.ui && this.ui.auto && wx >= this.ui.auto.x && wx <= this.ui.auto.x + this.ui.auto.w && wy >= this.ui.auto.y && wy <= this.ui.auto.y + this.ui.auto.h) { this.toggleAuto(); return; }
      if (!this.pick) return;
      const k = gx + ',' + gy;
      this.cursor = [gx, gy];
      if (this.pick.cells.has(k)) this.pick.resolve([gx, gy]);
    }
  }
  toggleAuto() {
    this.auto = !this.auto;
    toast(this.auto ? '自動戰鬥：開' : '自動戰鬥：關');
    if (this.auto && this.pick && this.pick.self) this.pick.resolve('auto');
  }
  key(e) {
    if (e.key === 'a' && e.shiftKey || e.key === 'A') { this.toggleAuto(); return true; }
    if (!this.pick) return false;
    const c = this.cursor || [0, 0];
    const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }[e.key];
    if (mv) { this.cursor = [Math.max(0, Math.min(GW - 1, c[0] + mv[0])), Math.max(0, Math.min(GH - 1, c[1] + mv[1]))]; return true; }
    if (['Enter', ' ', 'z', 'Z', 'j', 'J'].includes(e.key)) { if (this.pick.cells.has(c.join(','))) this.pick.resolve(c); return true; }
    if (['Escape', 'x', 'X'].includes(e.key)) { if (!this.pick.self) this.pick.resolve(null); return true; }
    return false;
  }

  // ---------- drawing ----------
  update(dt) {
    this.time += dt;
    // hit-stop: everyone holds their pose for a beat when a blow lands
    if (this.stop > 0) { this.stop -= dt; this.fx.update(dt * 0.25); return; }
    this.fx.update(dt);
    for (const u of this.units) {
      u.animT += dt; if (u.dead) u.dead += dt;
      if (u.flash > 0) u.flash -= dt;
      for (const k of ['lunge', 'knock']) { const m = u[k]; if (m && (m.t += dt) >= m.dur) u[k] = null; }
    }
  }
  camera(cw, ch) {
    const vw = (GW + 2) * T, vh = (GH + 2.6) * T;
    const sc = Math.min(cw / vw, ch / vh);
    const cx = (OX + GW / 2) * T, cy = (OY + GH / 2) * T + 4;
    return { sc, x: cx - cw / sc / 2, y: cy - ch / sc / 2 };
  }
  draw(ctx, cw, ch) {
    const cam = this.camera(cw, ch);
    this.cam = cam;
    ctx.fillStyle = '#0b0d10'; ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.scale(cam.sc, cam.sc);
    const sh = this.fx.shake;
    ctx.translate(-cam.x + (sh ? (Math.random() - 0.5) * sh : 0), -cam.y + (sh ? (Math.random() - 0.5) * sh : 0));
    ctx.drawImage(this.map.canvas, 0, 0);
    // grid
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1;
    for (let x = 0; x <= GW; x++) { ctx.beginPath(); ctx.moveTo((x + OX) * T + 0.5, OY * T); ctx.lineTo((x + OX) * T + 0.5, (OY + GH) * T); ctx.stroke(); }
    for (let y = 0; y <= GH; y++) { ctx.beginPath(); ctx.moveTo(OX * T, (y + OY) * T + 0.5); ctx.lineTo((OX + GW) * T, (y + OY) * T + 0.5); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,240,200,0.35)'; ctx.lineWidth = 2;
    ctx.strokeRect(OX * T, OY * T, GW * T, GH * T);
    // highlights
    if (this.pick) {
      ctx.fillStyle = this.pick.color;
      for (const k of this.pick.cells) { const [x, y] = k.split(',').map(Number); ctx.fillRect((x + OX) * T + 1, (y + OY) * T + 1, T - 2, T - 2); }
      const c = this.cursor;
      if (c && this.pick.areaOf && this.pick.cells.has(c.join(','))) {
        ctx.fillStyle = 'rgba(255,220,80,0.45)';
        for (const [x, y] of this.pick.areaOf(c.join(','))) ctx.fillRect((x + OX) * T + 1, (y + OY) * T + 1, T - 2, T - 2);
      }
      if (c) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        const p = (Math.sin(this.time * 8) + 1) * 1.5;
        ctx.strokeRect((c[0] + OX) * T + 2 - p, (c[1] + OY) * T + 2 - p, T - 4 + 2 * p, T - 4 + 2 * p);
      }
    }
    if (this.cur) {
      ctx.fillStyle = this.cur.side === 'ally' ? 'rgba(120,200,255,0.5)' : 'rgba(255,100,90,0.5)';
      ctx.beginPath(); ctx.ellipse(this.cur.px, this.cur.py - 2, 14, 6, 0, 0, 7); ctx.fill();
    }
    // sprites, y-sorted with objects
    const list = [];
    for (const o of this.map.objects) list.push({ y: (o.y + 1) * T - 1, o });
    for (const u of this.units) if (u.alive || (u.dead && u.dead < 1.6)) list.push({ y: u.py, u });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.o) { drawObj(ctx, it.o); continue; }
      const u = it.u;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(u.px, u.py - 1, 11, 4, 0, 0, 7); ctx.fill();
      const dir = u.face > 0 ? 'e' : 'w';
      const alpha = u.dead ? Math.max(0, 1 - (u.dead - 0.8) / 0.8) : 1;
      let ox = 0, oy = 0;
      if (u.lunge) { const k = Math.sin(Math.PI * Math.min(1, u.lunge.t / u.lunge.dur)); ox += u.lunge.dx * k; oy += u.lunge.dy * k; }
      if (u.knock) { const k = 1 - u.knock.t / u.knock.dur; ox += u.knock.dx * k * k; }
      drawChar(ctx, u.key, u.anim, dir, u.px + ox, u.py + oy, { t: u.animT + (u.anim === 'idle' ? (u.x * 0.13) : 0), tint: u.flash > 0 ? 'rgba(255,255,255,0.85)' : u.tint, alpha, scale: u.boss ? 1.15 : 1, loop: u.anim === 'idle' || u.anim === 'walk' || u.anim === 'victory' });
      if (u.alive) {
        const w = 26, x = u.px - w / 2, y = u.py + 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 1, y - 1, w + 2, 5);
        ctx.fillStyle = u.side === 'ally' ? '#5fd36a' : (u.boss ? '#ff9b2e' : '#e0473c');
        ctx.fillRect(x, y, w * u.hp / u.st.hp, 3);
        if (u.stun) { ctx.fillStyle = '#c8a0ff'; ctx.fillRect(x, y - 4, 4, 2); }
        if (u.buff) { ctx.fillStyle = '#ffd45a'; ctx.fillRect(x + w - 4, y - 4, 4, 2); }
      }
    }
    this.fx.draw(ctx, (c, p) => drawChar(c, p.key, 'attack', p.face > 0 ? 'e' : 'w', p.x, p.y, { t: 0.2, tint: p.color + '88' }));
    if (FIELDS[this.opts.field] && FIELDS[this.opts.field].dark) { ctx.fillStyle = `rgba(10,0,20,${FIELDS[this.opts.field].dark})`; ctx.fillRect(cam.x, cam.y, cw / cam.sc, ch / cam.sc); }
    ctx.restore();
    this.drawHud(ctx, cw, ch, cam);
  }
  drawHud(ctx, cw, ch, cam) {
    const s = Math.max(1, Math.min(cw / 640, ch / 360));
    ctx.save();
    ctx.scale(s, s);
    const W = cw / s, H = ch / s;
    // turn order
    const ord = this.order(9);
    ctx.fillStyle = 'rgba(10,8,6,0.7)';
    ctx.fillRect(W / 2 - ord.length * 17, 4, ord.length * 34, 40);
    ord.forEach((u, i) => {
      const x = W / 2 - ord.length * 17 + i * 34 + 17;
      ctx.fillStyle = u.side === 'ally' ? 'rgba(80,150,255,0.35)' : 'rgba(255,80,60,0.35)';
      ctx.fillRect(x - 15, 6, 30, 36);
      ctx.save(); ctx.beginPath(); ctx.rect(x - 15, 6, 30, 36); ctx.clip();
      drawChar(ctx, u.key, 'idle', u.side === 'ally' ? 'e' : 'w', x, 58, { frame: 0, tint: u.tint, scale: 0.9 });
      ctx.restore();
      if (i === 0) { ctx.strokeStyle = '#ffd45a'; ctx.lineWidth = 2; ctx.strokeRect(x - 15, 6, 30, 36); }
    });
    // info: the hovered unit or the current one
    const c = this.cursor && this.unitAt(this.cursor[0], this.cursor[1]);
    const show = c || this.cur;
    if (show) this.infoBox(ctx, show, 8, H - 62);
    if (this.hint) {
      ctx.font = '13px "GenWan", serif'; ctx.textAlign = 'center';
      const tw = ctx.measureText(this.hint).width + 20;
      ctx.fillStyle = 'rgba(10,8,6,0.75)'; ctx.fillRect(W / 2 - tw / 2, 48, tw, 22);
      ctx.fillStyle = '#f3e6c8'; ctx.fillText(this.hint, W / 2, 64);
    }
    // damage preview
    if (this.pick && this.pick.skill && this.cursor && this.pick.cells.has(this.cursor.join(','))) {
      const s2 = this.pick.skill, u = this.pick.user;
      const hits = this.affected(u, s2, this.pick.areaOf(this.cursor.join(',')));
      ctx.font = '12px "GenWan", serif'; ctx.textAlign = 'left';
      let y = H - 70;
      for (const h of hits.slice(0, 4)) {
        let txt;
        if (s2.shape === 'heal') txt = `${h.name}  +${Math.round(u.st.int * s2.pow * 2.2)}`;
        else if (s2.shape === 'self') txt = '攻防提升三回合';
        else { const { d, tag } = this.dmgCalc(u, h, s2); txt = `${h.name}  約 ${Math.round(d)}${tag ? '（' + tag + '）' : ''}${d >= h.hp ? '　可擊倒' : ''}`; }
        const tw = ctx.measureText(txt).width + 12;
        ctx.fillStyle = 'rgba(10,8,6,0.75)'; ctx.fillRect(W - tw - 8, y - 14, tw, 18);
        ctx.fillStyle = '#ffd45a'; ctx.fillText(txt, W - tw - 2, y);
        y -= 20;
      }
    }
    // auto button
    const ab = { x: W - 58, y: W < 560 ? 70 : 6, w: 52, h: 22 }; // below the order strip on narrow screens
    ctx.fillStyle = this.auto ? 'rgba(200,140,40,0.9)' : 'rgba(10,8,6,0.7)';
    ctx.fillRect(ab.x, ab.y, ab.w, ab.h);
    ctx.fillStyle = '#f3e6c8'; ctx.font = '12px "GenWan", serif'; ctx.textAlign = 'center';
    ctx.fillText(this.auto ? '自動中' : '自動', ab.x + ab.w / 2, ab.y + 15);
    // store in world coords for clicks
    this.ui = { auto: { x: cam.x + ab.x * s / cam.sc, y: cam.y + ab.y * s / cam.sc, w: ab.w * s / cam.sc, h: ab.h * s / cam.sc } };
    ctx.restore();
  }
  infoBox(ctx, u, x, y) {
    ctx.fillStyle = 'rgba(10,8,6,0.78)'; ctx.fillRect(x, y, 200, 54);
    ctx.strokeStyle = u.side === 'ally' ? '#5b8fd6' : '#c0483c'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, 199, 53);
    ctx.fillStyle = '#f3e6c8'; ctx.font = 'bold 13px "GenWan", serif'; ctx.textAlign = 'left';
    ctx.fillText(`${u.name}`, x + 8, y + 17);
    ctx.font = '11px "GenWan", serif'; ctx.fillStyle = '#bba';
    ctx.fillText(`第${u.lv}重  攻${u.st.atk} 內${u.st.int} 防${u.st.def} 速${u.st.spd} 移${u.st.mov}`, x + 8, y + 31);
    const bar = (yy, v, m, c) => { ctx.fillStyle = '#222'; ctx.fillRect(x + 8, yy, 130, 6); ctx.fillStyle = c; ctx.fillRect(x + 8, yy, 130 * Math.max(0, v) / m, 6); ctx.fillStyle = '#ddd'; ctx.fillText(`${Math.round(v)}/${m}`, x + 144, yy + 6); };
    bar(y + 37, u.hp, u.st.hp, '#5fd36a');
    bar(y + 46, u.mp, u.st.mp, '#4aa3ff');
  }
}
