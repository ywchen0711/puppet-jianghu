// Map layouts. Built with a small builder (terrain ops + objects) instead of hand-typed ASCII.
// Terrain chars: . grass  , road  = stone  ~ water  ^ highland  % cursed  _ wood
// Decor chars (block): T pine  P peach  B bamboo  W willow  R boulder  G grave  L lantern(stone)  l lantern(grass)  D dead tree  r boulder(cursed)

import { OBJDEF } from './tilemap.js';

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296; }
function noise2(seed) {
  const r = rng(seed), g = [];
  for (let i = 0; i < 64 * 64; i++) g.push(r());
  const at = (x, y) => g[((y & 63) * 64 + (x & 63))];
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y, sc) => {
    x /= sc; y /= sc;
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0);
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

const DECOR = 'TPBWRGLlDrUM';
const WALLS = new Set(['wall', 'wallp', 'wallw', 'wallv', 'wallve', 'fence', 'rampart']);
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i); // U plum, M maple

class B {
  constructor(w, h, seed = 1) { this.w = w; this.h = h; this.g = Array.from({ length: h }, () => Array(w).fill('.')); this.objects = []; this.r = rng(seed); this.n = noise2(seed); this.spots = {}; this.exits = []; }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, c) { if (this.in(x, y)) this.g[y][x] = c; return this; }
  get(x, y) { return this.in(x, y) ? this.g[y][x] : '^'; }
  fill(c) { for (const row of this.g) row.fill(c); return this; }
  rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); return this; }
  ellipse(cx, cy, rx, ry, c, jag = 0) {
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1 + (jag ? (this.n(x, y, 3) - 0.5) * jag : 0)) this.set(x, y, c);
    }
    return this;
  }
  // a path through points, painted `wd` wide
  path(pts, c, wd = 1, wobble = 0) {
    for (let i = 0; i < pts.length - 1; i++) {
      let [x0, y0] = pts[i]; const [x1, y1] = pts[i + 1];
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        let x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        if (wobble) { x += (this.n(x * 3, y * 3, 6) - 0.5) * wobble; }
        for (let a = 0; a < wd; a++) for (let b = 0; b < wd; b++) this.set(Math.round(x) + a - Math.floor(wd / 2), Math.round(y) + b - Math.floor(wd / 2), c);
      }
    }
    return this;
  }
  // L-shaped road: horizontal first then vertical
  road(x0, y0, x1, y1, c = ',', vertFirst = false) {
    if (vertFirst) return this.path([[x0, y0], [x0, y1], [x1, y1]], c);
    return this.path([[x0, y0], [x1, y0], [x1, y1]], c);
  }
  border(c = '^', t = 1, jag = 0) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const d = Math.min(x, y, this.w - 1 - x, this.h - 1 - y);
      const extra = jag ? Math.floor(this.n(x, y, 2.5) * jag) : 0;
      if (d < t + extra) this.set(x, y, c);
    }
    return this;
  }
  // scatter decor chars on cells currently `on`
  scatter(chars, density, area = null, on = '.', scale = 0) {
    const [ax, ay, aw, ah] = area || [0, 0, this.w, this.h];
    for (let y = ay; y < ay + ah; y++) for (let x = ax; x < ax + aw; x++) {
      if (this.get(x, y) !== on) continue;
      const p = scale ? this.n(x + 100, y + 50, scale) * density * 2 : density;
      if (this.r() < p) this.set(x, y, chars[Math.floor(this.r() * chars.length)]);
    }
    return this;
  }
  clear(x, y, w, h, base = null) { return this._clear(x, y, w, h, base); }
  _clear(x, y, w, h, base = null) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const c = this.get(i, j);
      if (DECOR.includes(c)) this.set(i, j, base || (c === 'L' ? '=' : (c === 'D' || c === 'r') ? '%' : '.'));
      else if (base) this.set(i, j, base);
    }
    return this;
  }
  o(name, x, y, extra = {}) {
    const d = OBJDEF[name] || { w: 1, h: 1 };
    // a gateway set into a wall replaces the wall pieces it stands on (they would show through it)
    if (d.gap) {
      const w = extra.w || d.w, x0 = x - Math.floor((w - 1) / 2);
      this.objects = this.objects.filter((q) => !(WALLS.has(q.o) && q.x >= x0 && q.x < x0 + w && q.y <= y && q.y > y - d.h));
    }
    this.objects.push({ o: name, x, y, ...extra });
    const fw = extra.w || d.w, fh = d.h;
    if (name !== 'bridge' && !d.floor) this._clear(x - Math.floor((fw - 1) / 2), y - fh + 1, fw, fh + 1);
    return this;
  }
  // the same object at several x on one row, or several y on one column
  row(name, xs, y, extra) { for (const x of xs) this.o(name, x, y, extra); return this; }
  col(name, x, ys, extra) { for (const y of ys) this.o(name, x, y, extra); return this; }
  // a straight wall: east-west runs show their face; north-south runs show the roof cap and end in a face
  wallH(x0, x1, y, kind = 'wall') {
    for (let x = x0; x <= x1; x++) {
      const i = x - x0, end = x === x0 || x === x1;
      // plaster walls get a post every four tiles and a lattice window between posts
      this.o(kind === 'wall' && !end ? (i % 4 === 0 ? 'wallp' : i % 4 === 2 && x1 - x0 > 5 ? 'wallw' : 'wall') : kind, x, y);
    }
    return this;
  }
  wallV(x, y0, y1) { for (let y = y0; y < y1; y++) this.o('wallv', x, y); return this.o('wallve', x, y1); }
  spot(name, x, y) { this.spots[name] = [x, y]; return this; }
  exit(x, y, w, h, to, tx, ty, dir = 's') { this.exits.push({ x, y, w, h, to, tx, ty, dir }); return this; }
  done(extra) { return { w: this.w, h: this.h, rows: this.g.map((r) => r.join('')), objects: this.objects, spots: this.spots, exits: this.exits, ...extra }; }
}

// The same builder at S x scale: a layout written in coarse cells, each S x S real cells.
// Used for the wild places, which keep their old shapes at four times the area.
class BS extends B {
  constructor(w, h, seed = 1, S = 2) { super(w * S, h * S, seed); this.S = S; }
  rect(x, y, w, h, c) { const S = this.S; return super.rect(x * S, y * S, w * S, h * S, c); }
  ellipse(cx, cy, rx, ry, c, jag = 0) { const S = this.S; return super.ellipse(cx * S, cy * S, rx * S, ry * S, c, jag); }
  path(pts, c, wd = 1, wobble = 0) { const S = this.S; return super.path(pts.map(([x, y]) => [x * S, y * S]), c, wd * S, wobble * S); }
  road(x0, y0, x1, y1, c = ',', vertFirst = false) { return this.path(vertFirst ? [[x0, y0], [x0, y1], [x1, y1]] : [[x0, y0], [x1, y0], [x1, y1]], c); }
  border(c = '^', t = 1, jag = 0) { return super.border(c, t * this.S, jag * this.S); }
  scatter(chars, density, area = null, on = '.', scale = 0) { const S = this.S; return super.scatter(chars, density, area && area.map((v) => v * S), on, scale * S); }
  clear(x, y, w, h, base = null) { const S = this.S; return this._clear(x * S, y * S, w * S, h * S, base); }
  o(name, x, y, extra = {}) { const S = this.S; return super.o(name, x * S, y * S + S - 1, extra); }
  spot(name, x, y) { const S = this.S; return super.spot(name, x * S, y * S + S - 1); }
  exit(x, y, w, h, to, tx, ty, dir) { const S = this.S; return super.exit(x * S, y * S, w * S, h * S, to, tx, ty, dir); }
  // fine detail in real cells
  raw() { const b = this; return { o: (n, x, y, e) => (B.prototype.o.call(b, n, x, y, e), this.raw()), spot: (n, x, y) => (B.prototype.spot.call(b, n, x, y), this.raw()) }; }
}

// ---------------- world map ----------------
export const PLACES = {
  xipeng: { name: '戲棚村', x: 60, y: 78, icon: 'stage' },
  dukou: { name: '渡口鎮', x: 60, y: 50, icon: 'inn' },
  liuli: { name: '琉璃仙境', x: 20, y: 44, icon: 'pavilion' },
  kuangren: { name: '狂人台', x: 26, y: 72, icon: 'leitai' },
  tianyu: { name: '天宇山', x: 110, y: 32, icon: 'temple' },
  yinjie: { name: '陰界幽谷', x: 108, y: 74, icon: 'cave' },
  moyu: { name: '魔域', x: 22, y: 14, icon: 'demongate' },
  beiwulin: { name: '北武林', x: 60, y: 16, icon: 'citygate' },
  changcheng: { name: '時空長城', x: 104, y: 10, icon: 'fortwall' },
  wuxiang: { name: '無相戲台', x: 44, y: 34, icon: 'pagoda' },
  wanxiang: { name: '萬象城', x: 104, y: 56, icon: 'drumtower' },
  huoran: { name: '豁然之境', x: 44, y: 84, icon: 'octpavilion' },
  shulou: { name: '疏樓西風', x: 72, y: 30, icon: 'gate' },
  yunlu: { name: '雲渡山', x: 122, y: 66, icon: 'temple' },
  kuilei: { name: '傀儡坊', x: 96, y: 86, icon: 'cave' },
};

const RIVER = [[80, 0], [82, 16], [78, 30], [84, 44], [82, 60], [88, 76], [92, 92]];
function world() {
  const b = new B(132, 92, 7);
  // highland ranges and forests from noise
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const m = b.n(x, y, 14), f = b.n(x + 80, y + 18, 8), k = b.n(x + 31, y + 57, 5);
    if (m > 0.72) b.set(x, y, '^');
    else if (f > 0.63) b.set(x, y, k > 0.8 ? 'M' : b.r() < 0.6 ? 'T' : (b.r() < 0.5 ? 'B' : (b.r() < 0.6 ? 'P' : 'U')));
  }
  b.scatter('TTTPUR', 0.018);                   // lone trees and rocks on the plains
  b.ellipse(116, 40, 14, 18, '^', 0.8);         // the mountains of 天宇
  b.ellipse(92, 8, 32, 8, '^', 0.8);
  b.ellipse(124, 62, 8, 8, '^', 0.6);           // 雲渡山
  b.border('^', 3, 3);
  b.ellipse(22, 16, 20, 14, '%', 0.6);          // 魔域
  b.scatter('Dr', 0.08, [0, 0, 48, 36], '%');
  b.path(RIVER, '~', 3, 3);
  b.ellipse(20, 52, 12, 7, '~', 0.4);           // the lake of 琉璃仙境
  b.ellipse(104, 64, 5, 2.5, '~', 0.3);         // 萬象城's pond
  for (const [id, p] of Object.entries(PLACES)) b.clear(p.x - 6, p.y - 6, 13, 10, id === 'moyu' ? '%' : '.');
  b.rect(98, 50, 13, 11, '.');                  // 萬象城's outskirts
  const R = (pts) => b.path(pts, ',', 2);
  R([[60, 52], [60, 80]]);                                   // 渡口鎮 - 戲棚村
  R([[60, 52], [44, 52], [44, 46], [28, 46], [20, 46]]);       // - 琉璃仙境
  R([[44, 52], [44, 62], [26, 62], [26, 74]]);                 // - 狂人台
  R([[44, 62], [44, 86]]);                                   // - 豁然之境
  R([[60, 52], [60, 18]]);                                   // - 北武林
  R([[60, 26], [22, 26], [22, 16]]);                         // - 魔域
  R([[60, 42], [44, 42], [44, 36]]);                         // - 無相戲台
  R([[60, 32], [72, 32]]);                                   // - 疏樓西風
  R([[60, 52], [98, 52], [98, 36], [110, 36], [110, 34]]);   // east over the river - 天宇山
  R([[98, 52], [98, 58], [104, 58]]);                        // - 萬象城
  R([[98, 58], [98, 68], [108, 68], [108, 76]]);             // - 陰界幽谷
  R([[108, 68], [122, 68]]);                                 // - 雲渡山
  R([[98, 68], [98, 88], [96, 88]]);                         // - 傀儡坊
  R([[98, 36], [98, 20], [104, 20], [104, 12]]);             // - 時空長城
  // the river over the roads, then one bridge where the east road crosses
  b.path(RIVER, '~', 3, 3);
  const wx = []; for (let x = 62; x < 98; x++) if (b.get(x, 52) === '~') wx.push(x);
  if (wx.length) {
    const mid = Math.round((wx[0] + wx[wx.length - 1]) / 2);
    for (let x = wx[0] - 1; x <= wx[wx.length - 1] + 1; x++) b.set(x, 52, ',');
    for (const x of wx) b.set(x, 52, '~');
    b.o('bridge', mid, 52, { w: wx.length + 2 });
  }
  // small towns drawn into the land: 渡口鎮 with its square and houses, a farm by 戲棚村, the walls of 萬象城
  const D = PLACES.dukou;
  b.rect(D.x - 5, D.y - 1, 11, 4, '=');
  b.o('house2', D.x - 6, D.y - 2, { pass: true, scale: 0.75 }).o('shop', D.x + 6, D.y - 2, { pass: true, scale: 0.75 });
  b.o('tavern', D.x - 6, D.y + 3, { pass: true, scale: 0.75 }).o('boat', 86, 46, { scale: 0.75 });
  b.o('farmhouse', 66, 76, { pass: true, scale: 0.8 }).o('garden', 66, 80, { pass: true, scale: 0.8 }).o('garden', 54, 80, { pass: true, scale: 0.8 });
  const W = PLACES.wanxiang;
  b.rect(W.x - 5, W.y + 1, 11, 3, '=');
  b.o('shop', W.x - 5, W.y, { pass: true, scale: 0.75 }).o('teahouse', W.x + 5, W.y, { pass: true, scale: 0.75 });
  b.o('house2', W.x - 4, W.y - 3, { pass: true, scale: 0.7 }).o('house2', W.x + 4, W.y - 3, { pass: true, scale: 0.7 });
  b.o('pagoda', 114, 58, { pass: true, scale: 0.8 }).o('lotus', 103, 64).o('lotus', 106, 65);
  b.o('shrine', 62, 64).o('shrine', 98, 46).o('notice', 59, 55);
  for (const [id, p] of Object.entries(PLACES)) {
    b.o(p.icon, p.x, p.y, { place: id, hidden: id === 'wuxiang', pass: false });
    b.spot(id, p.x, p.y + 1);
  }
  return b.done({ name: '雙界', music: 'world', world: true });
}

// ---------------- scenes ----------------
function xipeng() {
  // a farming village: a tight core of homes on two lanes below the puppet stage, ringed by
  // kitchen gardens, a stream with willows on the west, a lotus pond and pavilion on the east, and forest
  const b = new B(60, 44, 11);
  b.border('^', 2, 3);
  b.scatter('TTB', 0.16, [0, 0, 60, 6]).scatter('BTU', 0.14, [0, 0, 8, 44]).scatter('TTM', 0.12, [54, 0, 6, 44]);
  b.rect(12, 39, 41, 2, '.');                                     // open ground for the garden fences
  b.path([[9, 0], [10, 14], [8, 26], [10, 44]], '~', 2, 1);       // the stream
  b.rect(22, 10, 17, 6, '=');                                     // the square
  b.rect(29, 16, 3, 28, ',');                                     // main road south
  b.rect(13, 21, 37, 2, ',').rect(13, 29, 37, 2, ',');            // two lanes
  b.ellipse(50, 12, 5, 3, '~', 0.3);                              // lotus pond
  b.o('stage', 30, 9).row('peach', [25, 35], 8).row('lantern', [22, 38], 10).row('banner', [23, 37], 15);
  b.o('lotus', 49, 12).o('lotus', 52, 13).o('octpavilion', 43, 14).o('stonetable', 46, 17).row('plum', [41, 47, 53], 8).o('rock', 55, 15);
  b.col('willow', 12, [6, 12, 18, 25, 33, 40]).col('bamboo', 6, [8, 30]).row('plum', [15, 20], 12).o('shrine', 16, 14).o('incense', 18, 15);
  // the homes, doors on the lanes
  b.o('farmhouse', 15, 20).o('house2', 19, 20).o('house2', 23, 20).o('house2', 37, 20).o('shop', 41, 20).o('tavern', 46, 20);
  b.o('house2', 15, 28).o('farmhouse', 19, 28).o('house2', 23, 28).o('farmhouse', 37, 28).o('house2', 41, 28).o('house2', 45, 28);
  b.row('flowerpot', [17, 21, 39], 20).o('laundry', 26, 20).o('stall', 34, 20).o('crates', 49, 28).o('cart', 26, 27);
  b.o('well', 34, 25).o('notice', 27, 24).row('lantern', [28, 32], 18).row('lantern', [28, 32], 26).row('peach', [13, 49], 24);
  // kitchen gardens behind fences, south
  for (const x of [15, 19, 23, 37, 41, 45, 49]) { b.o('garden', x, 35); b.o('garden', x, 39); }
  b.wallH(13, 26, 32, 'fence').wallH(34, 51, 32, 'fence').wallH(13, 27, 40, 'fence').wallH(33, 51, 40, 'fence');
  b.row('maple', [53, 55], 36).row('bamboo', [53, 55], 40);
  b.spot('stage', 30, 12).spot('dx', 30, 11).spot('start', 30, 34).spot('xianbo', 27, 12).spot('kid', 24, 25).spot('aunt', 19, 23)
    .spot('man', 41, 23);
  b.exit(27, 43, 7, 1, 'world', PLACES.xipeng.x, PLACES.xipeng.y + 1);
  return b.done({ name: '戲棚村', music: 'village', field: 'field' });
}

function dukou() {
  // a walled river port. The main street runs from the drum tower to the south gateway, the long street
  // runs east out of the wall to the docks and the bridge. Four quarters: inn and teahouse (NW), the
  // magistrate's walled mansion (NE), market and homes (SW), the 擂台 and the forge (SE).
  const b = new B(76, 52, 23);
  b.border('^', 2, 2).scatter('TTW', 0.1, [0, 0, 76, 6]).scatter('TTW', 0.1, [0, 0, 7, 52]).scatter('TTW', 0.08, [0, 46, 62, 6]);
  b.path([[69, 0], [70, 16], [68, 32], [70, 52]], '~', 6, 1);     // the river
  b.rect(30, 4, 3, 48, ',');                                      // main street
  b.rect(8, 24, 68, 2, ',');                                      // long street to the bridge
  b.rect(24, 18, 15, 13, '=');                                    // square at the crossing
  b.rect(62, 10, 3, 32, '=');                                     // the stone quay
  b.rect(9, 15, 21, 2, ',').rect(9, 37, 21, 2, ',');              // west lanes
  b.rect(40, 30, 15, 9, '=');                                     // the 擂台 yard
  // town wall with gaps for the streets
  b.wallH(7, 61, 6).col('wallv', 7, range(7, 45)).wallH(7, 28, 45).wallH(34, 61, 45);
  b.col('wallv', 61, range(7, 23)).o('wallve', 61, 23).col('wallv', 61, range(26, 45));
  b.o('drumtower', 31, 12).o('paifang', 31, 45).row('lion', [28, 34], 46);
  // NW: inn and teahouse on the long street, homes on the lane behind
  b.o('inn', 13, 22).o('teahouse', 20, 22).o('notice', 26, 22).row('lantern', [10, 16, 24], 23);
  b.o('house2', 11, 14).o('house2', 15, 14).o('farmhouse', 20, 14).o('house2', 25, 14).o('laundry', 29, 13).row('flowerpot', [13, 23], 14);
  b.row('plum', [10, 27], 9).o('well', 22, 10);
  // NE: the magistrate's mansion behind its own wall
  b.wallH(37, 57, 21).o('gate', 47, 21).col('wallv', 37, range(7, 21)).col('wallv', 57, range(7, 21));
  b.rect(46, 16, 3, 5, '=');
  b.o('palace', 47, 15).row('lion', [45, 49], 22).row('rock', [40, 54], 12).row('maple', [40, 54], 18).o('stonetable', 41, 15).row('plum', [43, 51], 10);
  // SW: market on the long street, homes behind
  b.o('market', 12, 28).o('market', 17, 28).o('market', 22, 28).o('crates', 26, 28).o('cart', 9, 31);
  b.o('house2', 11, 36).o('farmhouse', 16, 36).o('house2', 21, 36).o('house2', 26, 36).o('laundry', 13, 33);
  b.o('garden', 11, 43).o('garden', 16, 43).o('garden', 21, 43).o('well', 24, 41).row('peach', [9, 28], 33);
  // SE: the 擂台, the forge, a wine shop
  b.o('leitai', 47, 35).row('banner', [42, 52], 35).o('rack', 44, 38).o('rack', 50, 38).o('smithy', 37, 29).o('shop', 57, 29).o('tavern', 56, 42);
  b.row('willow', [36, 58], 34).o('crates', 37, 33).row('lantern', [41, 53], 30);
  b.rect(35, 43, 18, 1, ',').o('house2', 38, 42).o('farmhouse', 43, 42).o('house2', 48, 42).o('laundry', 51, 41).o('plum', 53, 42);
  // the square and the main street
  b.o('incense', 31, 21).row('flowerpot', [24, 38], 18).row('flowerpot', [24, 38], 30).row('lantern', [29, 33], 32).row('lantern', [29, 33], 40);
  // docks, boats, the bridge
  b.o('bridge', 69, 24, { w: 8 }).o('boat', 67, 15).o('boat', 67, 31).o('boat', 68, 38).o('crates', 63, 12).o('crates', 63, 37);
  b.col('willow', 59, [9, 20, 29, 36]).col('willow', 74, [6, 14, 34, 44]).col('lantern', 64, [18, 30]);
  b.spot('start', 31, 40).spot('inn', 13, 23).spot('shop', 12, 29).spot('shop2', 17, 29).spot('leitai', 47, 37).spot('pier', 63, 22)
    .spot('zsm', 35, 27).spot('qjx', 27, 24).spot('board', 26, 23).spot('kid', 31, 34).spot('ztb', 20, 23).spot('shendie', 63, 33)
    .spot('yhx', 47, 23).spot('qsy', 16, 38).spot('taiyang', 42, 38).spot('zsmf', 31, 42).spot('arrive', 31, 43);
  b.exit(28, 51, 7, 1, 'world', PLACES.dukou.x, PLACES.dukou.y + 1);
  b.exit(74, 23, 2, 4, 'world', PLACES.dukou.x + 6, PLACES.dukou.y + 2);
  return b.done({ name: '渡口鎮', music: 'town', field: 'town' });
}

function liuli() {
  // 素還真's retreat: a walled garden court with the residence behind a moon gate, a lotus lake with a
  // pavilion on the shore, stone paths through a peach grove, bamboo against the hills
  const b = new B(60, 44, 31);
  b.border('^', 2, 4).scatter('BT', 0.16, [0, 0, 60, 6]).scatter('PPU', 0.06, [30, 26, 28, 16]).scatter('PB', 0.08, [2, 30, 24, 12]);
  b.ellipse(16, 18, 11, 7, '~', 0.3);                             // the lake
  b.rect(29, 24, 3, 20, '=').rect(18, 28, 14, 2, '=').rect(29, 14, 3, 10, '=');  // stone paths
  b.rect(42, 9, 3, 8, '=').rect(34, 11, 20, 2, '=');              // paths in the court
  b.wallH(32, 55, 4).col('wallv', 32, range(5, 17)).col('wallv', 55, range(5, 17)).wallH(32, 40, 17).wallH(46, 55, 17).o('moongate', 43, 17);
  b.rect(42, 18, 3, 8, '=').rect(32, 24, 13, 2, '=');
  b.o('teahouse', 43, 8).o('pavilion', 37, 9).o('pavilion', 50, 9).row('plum', [35, 52], 15).row('rock', [40, 47], 14).o('stonetable', 44, 13);
  b.row('lantern', [39, 48], 6).row('flowerpot', [36, 51], 6);
  for (const [x, y] of [[10, 15], [14, 20], [19, 16], [22, 21], [11, 22], [7, 18]]) b.o('lotus', x, y);
  b.o('octpavilion', 27, 13).o('stonebridge', 27, 20).row('willow', [6, 25], 11).row('willow', [9, 23], 25).o('rock', 26, 23);
  b.o('stele', 22, 29).o('incense', 26, 31).col('peach', 34, [30, 36]).col('peach', 26, [34, 39]).row('bamboo', [50, 52, 54], 22);
  b.spot('su', 43, 10).spot('feng', 20, 31).spot('tan', 47, 22).spot('start', 30, 39).spot('xu', 38, 27).spot('ty', 41, 10).spot('jjsh', 12, 30);
  b.exit(27, 43, 7, 1, 'world', PLACES.liuli.x, PLACES.liuli.y + 1);
  return b.done({ name: '琉璃仙境', music: 'liuli', field: 'forest' });
}

function kuangren() {
  const b = new BS(28, 20, 41);
  b.fill('.').border('^', 2, 3).scatter('R', 0.05).scatter('T', 0.04);
  b.ellipse(14, 9, 7, 4.5, ',', 0.4);
  b.o('leitai', 14, 9).o('stele', 9, 13).o('lantern', 18, 13);
  b.road(14, 13, 14, 19, ',', true);
  b.spot('hb', 14, 11).spot('start', 14, 17).spot('ljbh', 20, 14).spot('lsk', 7, 10);
  b.exit(12, 19, 5, 1, 'world', PLACES.kuangren.x, PLACES.kuangren.y + 1);
  return b.done({ name: '狂人台', music: 'kuangren', field: 'field' });
}

function tianyu() {
  // 紅雲居 on the mountain: a walled temple court (main hall on the axis, side halls, pagodas, a garden
  // in each corner) and below the gate a stone stair through pines, a meditation grove and a camp
  const b = new B(64, 48, 53);
  b.border('^', 2, 4).scatter('TTB', 0.2, [0, 0, 64, 4]).scatter('TTBM', 0.14, [0, 28, 12, 20]).scatter('TTM', 0.14, [53, 28, 11, 20]);
  b.rect(29, 12, 7, 14, '=').rect(15, 17, 35, 3, '=');            // the axis and the cross path
  b.rect(31, 27, 3, 21, '=');                                     // the stair down the mountain
  b.wallH(12, 52, 4).col('wallv', 12, range(5, 26)).col('wallv', 52, range(5, 26));
  b.wallH(12, 30, 26).wallH(34, 52, 26).o('gate', 32, 26).row('lion', [29, 35], 27);
  b.o('palace', 32, 11).o('temple', 20, 15).o('temple', 44, 15).o('pagoda', 17, 24).o('pagoda', 47, 24);
  b.o('incense', 32, 20).row('lantern', [28, 36], 12).row('lantern', [28, 36], 24).row('stele', [24, 40], 21).row('flowerpot', [29, 35], 17);
  b.row('plum', [15, 22, 42, 49], 7).row('rock', [25, 39], 8).row('maple', [16, 48], 20).o('stonetable', 22, 24).o('stonetable', 41, 24);
  b.col('banner', 29, [30, 35, 40]).col('banner', 35, [30, 35, 40]).col('pine', 26, [29, 33, 37, 41]).col('pine', 38, [29, 33, 37, 41]);
  b.ellipse(17, 40, 4, 2.5, '~', 0.3).o('lotus', 16, 40).o('octpavilion', 18, 35).row('bamboo', [12, 22], 37).o('rock', 21, 41);
  b.o('campfire', 47, 35).row('crates', [50], 33).o('rack', 44, 39).row('banner', [51], 38);
  b.spot('ljs', 32, 16).spot('zf', 36, 14).spot('jhl', 26, 18).spot('wgt', 38, 20).spot('sgcx', 30, 30).spot('start', 32, 42).spot('fire', 46, 36)
    .spot('ytl', 16, 33).spot('dfgx', 52, 37).spot('qbrl', 48, 39).spot('qdh', 22, 20).spot('mh', 42, 18).spot('tianh', 50, 31);
  b.exit(30, 47, 5, 1, 'world', PLACES.tianyu.x, PLACES.tianyu.y + 1);
  return b.done({ name: '天宇山・紅雲居', music: 'tianyu', field: 'temple' });
}

function yinjie() {
  const b = new BS(34, 26, 67);
  b.fill('^');
  b.path([[17, 25], [17, 20], [8, 18], [6, 11], [12, 6], [22, 5], [27, 10], [26, 16], [17, 14]], '%', 4, 2);
  b.ellipse(17, 12, 4, 3, '%');
  b.scatter('rGD', 0.08, null, '%');
  b.clear(15, 20, 5, 6).clear(14, 10, 7, 5);
  b.o('grave', 9, 15).o('grave', 7, 12).o('cave', 17, 10).o('campfire', 22, 6);
  b.spot('start', 17, 23).spot('f1', 9, 17).spot('f2', 8, 9).spot('f3', 17, 6).spot('f4', 26, 11).spot('boss', 17, 12).spot('lwx', 19, 21).spot('ytl', 25, 15).spot('chest', 5, 11);
  b.exit(15, 25, 5, 1, 'world', PLACES.yinjie.x, PLACES.yinjie.y + 1);
  return b.done({ name: '陰界幽谷', music: 'yinjie', field: 'cave', dark: 0.25 });
}

function moyu() {
  const b = new BS(32, 24, 79);
  b.fill('%').border('^', 1, 3).scatter('Dr', 0.06, null, '%');
  b.path([[16, 23], [16, 16], [10, 12], [16, 7]], '%', 3);
  b.clear(13, 4, 7, 20, '%');
  b.o('demongate', 16, 5).o('grave', 10, 15).o('grave', 22, 15).o('deadtree', 6, 8).o('deadtree', 25, 9);
  // the approach to the gate: old steles and braziers line the way, so the open ground leads somewhere
  const r = b.raw();
  for (const y of [16, 22, 28, 34]) r.o('stele', 28, y).o('stele', 37, y);
  for (const y of [19, 31]) r.o('campfire', 28, y).o('campfire', 37, y);
  b.spot('start', 16, 21).spot('f1', 16, 17).spot('f2', 12, 12).spot('boss', 16, 8).spot('yys', 20, 19).spot('yxc', 11, 20);
  b.exit(14, 23, 5, 1, 'world', PLACES.moyu.x, PLACES.moyu.y + 1);
  return b.done({ name: '魔域・鬼王之境', music: 'moyu', field: 'cursed', dark: 0.12 });
}

function beiwulin() {
  // a palace city: the rampart and gate, a processional way lined with banners to 至尊殿, walled
  // courts left and right (an armoury and barracks, a garden), willows and the road outside
  const b = new B(64, 48, 97);
  b.border('^', 2, 3).scatter('TTW', 0.1, [0, 37, 64, 11]);
  b.rect(7, 7, 51, 29, '=');                                      // the palace ground
  b.rect(31, 37, 3, 11, ',');                                     // the road in
  b.wallH(6, 58, 6).col('wallv', 6, range(7, 36)).col('wallv', 58, range(7, 36));
  b.wallH(6, 29, 36, 'rampart').wallH(35, 58, 36, 'rampart').row('tower', [6, 58, 20, 44], 36).o('citygate', 32, 36);
  b.o('palace', 32, 13).row('lion', [28, 36], 15).row('lantern', [25, 39], 10).o('incense', 32, 19).o('drumtower', 32, 29);
  b.col('banner', 29, [18, 22, 26, 33]).col('banner', 35, [18, 22, 26, 33]);
  // west court: armoury and barracks
  b.wallH(7, 22, 18).col('wallv', 22, range(7, 18)).o('smithy', 11, 14).o('house2', 17, 14).row('rack', [10, 14, 18], 17).o('crates', 9, 10);
  b.o('house2', 11, 26).o('house2', 16, 26).o('house2', 21, 26).row('rack', [10, 18], 31).o('banner', 24, 31);
  // east court: a garden behind a moon gate
  b.wallH(42, 57, 18).col('wallv', 42, range(7, 18)).o('moongate', 49, 18);
  b.ellipse(50, 11, 4, 2, '~', 0.2).o('lotus', 50, 11).o('octpavilion', 46, 15).row('plum', [44, 55], 9).row('rock', [54], 15).o('stonetable', 53, 16);
  b.o('house2', 44, 26).o('house2', 49, 26).o('shop', 54, 26).row('maple', [42, 56], 31).row('flowerpot', [46, 52], 31);
  b.row('willow', [10, 18, 26, 38, 46, 54], 42);
  b.spot('start', 32, 42).spot('f1', 32, 25).spot('boss', 32, 16).spot('lsk', 27, 42).spot('qlr', 37, 42).spot('ty', 26, 30)
    .spot('btf', 26, 22).spot('wh', 40, 29).spot('djwz', 14, 20);
  b.exit(30, 47, 5, 1, 'world', PLACES.beiwulin.x, PLACES.beiwulin.y + 1);
  return b.done({ name: '北武林・至尊殿', music: 'beiwulin', field: 'fortress' });
}

function changcheng() {
  const b = new BS(34, 26, 113);
  b.fill('=').border('^', 1, 2);
  b.scatter('R', 0.02, null, '=');
  b.o('fortwall', 7, 17).o('fortwall', 27, 17).o('fortwall', 7, 9).o('fortwall', 27, 9).o('demongate', 17, 4).o('rack', 12, 13).o('rack', 22, 13).o('lantern', 14, 19).o('lantern', 20, 19);
  b.clear(14, 5, 7, 21, '=');
  b.spot('start', 17, 23).spot('f1', 17, 18).spot('f2', 17, 12).spot('boss', 17, 7).spot('boss2', 17, 5);
  b.exit(15, 25, 5, 1, 'world', PLACES.changcheng.x, PLACES.changcheng.y + 1);
  return b.done({ name: '時空長城', music: 'changcheng', field: 'fortress' });
}

function wuxiang() {
  const b = new BS(26, 22, 131);
  b.fill('%').border('^', 1, 3).scatter('Dr', 0.05, null, '%');
  b.rect(7, 4, 13, 9, '=');
  b.path([[13, 13], [13, 21]], '=', 1);
  b.o('stage', 13, 6).o('lantern', 7, 12, { pass: false }).o('lantern', 19, 12);
  b.spot('start', 13, 19).spot('boss', 13, 9).spot('f1', 13, 15);
  b.exit(11, 21, 5, 1, 'world', PLACES.wuxiang.x, PLACES.wuxiang.y + 1);
  return b.done({ name: '無相戲台', music: 'final', field: 'stage', dark: 0.15 });
}

function wanxiang() {
  // 萬象城, a canal city. The main street runs from the south gate over the canal, through the drum tower,
  // to the magistrate's hall. Two cross streets; the canal is lined with willows, boats and shops.
  // NW: academy and bookshop. NE: a merchant's walled garden. South: homes (W) and the martial school (E).
  const b = new B(84, 60, 211);
  b.border('^', 2, 2).scatter('TTWM', 0.12, [0, 0, 84, 5]).scatter('TTW', 0.12, [0, 0, 6, 60]).scatter('TTW', 0.12, [78, 0, 6, 60]).scatter('TTWU', 0.1, [0, 54, 84, 6]);
  b.rect(40, 6, 3, 54, ',');                                       // main street
  b.rect(7, 19, 70, 2, ',').rect(7, 37, 70, 2, ',');              // cross streets
  b.rect(7, 25, 70, 2, '=').rect(7, 29, 70, 2, '=');              // canal walks
  b.rect(7, 27, 70, 2, '~');                                      // the canal
  b.rect(33, 7, 17, 12, '=');                                     // the plaza before the hall
  b.wallH(6, 77, 5).col('wallv', 6, range(6, 53)).col('wallv', 77, range(6, 53)).wallH(6, 38, 53).wallH(44, 77, 53);
  b.o('paifang', 41, 53).row('lion', [37, 45], 54);
  // bridges over the canal
  for (const x of [18, 41, 64]) { b.rect(x - 1, 25, 3, 6, x === 41 ? ',' : '='); b.rect(x - 1, 27, 3, 2, '~'); b.o('stonebridge', x, 28); }
  // the hall, the plaza, the drum tower
  b.o('palace', 41, 11).row('lion', [37, 45], 13).row('lantern', [34, 48], 8).row('banner', [35, 47], 17).o('incense', 41, 16);
  b.o('drumtower', 41, 23);
  // NW: academy and bookshop
  b.o('shop', 11, 17).o('teahouse', 17, 17).o('house2', 23, 17).o('house2', 28, 17).o('notice', 32, 17);
  b.o('octpavilion', 14, 10).o('stonetable', 20, 11).row('plum', [9, 26, 31], 9).o('rock', 24, 10).o('well', 29, 11);
  // NE: the merchant's garden
  b.wallH(52, 76, 7).col('wallv', 52, range(8, 18)).wallH(52, 62, 18).wallH(66, 76, 18).o('gate', 64, 18).row('lion', [61, 67], 19);
  b.ellipse(70, 12, 4, 2.5, '~', 0.2).o('lotus', 70, 12).o('pavilion', 58, 13).row('maple', [55, 75], 10).o('rock', 64, 11).o('stonetable', 59, 16);
  // north bank of the canal: shops facing the walk
  b.o('market', 11, 24).o('market', 25, 24).o('tavern', 31, 24).o('shop', 50, 24).o('market', 56, 24).o('house2', 70, 24).o('crates', 47, 24);
  // south bank: market street, facing the south cross street
  b.o('tavern', 12, 35).o('market', 18, 35).o('market', 23, 35).o('shop', 28, 35).o('teahouse', 34, 35);
  b.o('smithy', 48, 35).o('market', 54, 35).o('shop', 59, 35).o('house2', 65, 35).o('crates', 70, 35).o('cart', 73, 33);
  b.col('willow', 9, [26]).row('willow', [13, 23, 30, 36, 46, 52, 58, 69, 74], 26).row('willow', [11, 27, 34, 50, 56, 72], 31);
  b.o('boat', 29, 28).o('boat', 53, 27).o('boat', 70, 28).row('lantern', [38, 44], 30).row('lantern', [38, 44], 24);
  // SW: homes in lanes
  b.rect(8, 45, 31, 1, ',').rect(8, 51, 31, 1, ',');
  for (const x of [10, 15, 20, 25, 30, 35]) b.o(x % 10 === 0 ? 'house2' : 'farmhouse', x, 44);
  for (const x of [10, 15, 20, 25]) b.o('house2', x, 50);
  b.o('laundry', 30, 49).o('well', 34, 49).row('peach', [12, 22, 32], 41).o('shrine', 37, 41);
  // SE: the martial school
  b.rect(48, 41, 26, 10, '=');
  b.o('leitai', 61, 46).row('banner', [55, 67], 46).row('rack', [50, 70], 49).o('house2', 51, 44).o('teahouse', 71, 44).row('lantern', [48, 73], 41).row('flowerpot', [56, 66], 50);
  b.spot('start', 41, 50).spot('hall', 41, 14).spot('book', 11, 18).spot('mushao', 23, 18).spot('yiqi', 12, 36).spot('magist', 43, 15)
    .spot('arts', 61, 48).spot('boatman', 41, 31).spot('c1', 20, 21).spot('c2', 60, 20).spot('c3', 30, 38).spot('c4', 66, 38)
    .spot('c5', 15, 46).spot('c6', 41, 44).spot('c7', 25, 30).spot('c8', 60, 26).spot('guard1', 38, 50).spot('guard2', 44, 50)
    .spot('inn', 34, 36).spot('shopw', 28, 36);
  b.exit(38, 59, 7, 1, 'world', PLACES.wanxiang.x, PLACES.wanxiang.y + 1);
  return b.done({ name: '萬象城', music: 'town', field: 'town' });
}

function shulou() {
  // 疏樓西風, 龍宿's estate: an outer court behind the gate, a moon gate into the inner garden, the hall
  // on the axis with a lotus pond and pavilion on one side and a plum-and-rock garden on the other
  const b = new B(56, 44, 223);
  b.border('^', 2, 3).scatter('MMT', 0.14, [0, 0, 56, 4]).scatter('MTU', 0.12, [0, 0, 7, 44]).scatter('MTU', 0.12, [49, 0, 7, 44]);
  b.rect(27, 35, 3, 9, ',');                                       // approach
  b.rect(9, 22, 39, 11, '=');                                      // the outer court
  b.rect(27, 13, 3, 9, '=').rect(12, 16, 33, 2, '=');              // inner paths
  b.wallH(8, 48, 4).col('wallv', 8, range(5, 34)).col('wallv', 48, range(5, 34)).wallH(8, 26, 34).wallH(30, 48, 34).o('gate', 28, 34);
  b.wallH(9, 25, 20).wallH(31, 47, 20).o('moongate', 28, 20);
  b.row('lion', [25, 31], 35).row('maple', [22, 34], 39).row('maple', [18, 38], 42).row('lantern', [25, 31], 37);
  b.o('palace', 28, 11).row('lantern', [24, 32], 12).row('flowerpot', [25, 31], 15).o('incense', 28, 18);
  b.ellipse(15, 10, 5, 3, '~', 0.2).o('lotus', 14, 10).o('lotus', 17, 11).o('octpavilion', 19, 15).o('stonebridge', 15, 15).row('willow', [10, 21], 7);
  b.row('plum', [36, 40, 44], 9).row('rock', [38, 43], 13).o('stonetable', 41, 15).o('pavilion', 44, 18);
  b.o('house2', 14, 26).o('house2', 42, 26).row('banner', [20, 36], 25).row('flowerpot', [18, 38], 30).o('teahouse', 14, 32).o('shop', 42, 32);
  b.spot('start', 28, 40).spot('longsu', 28, 14).spot('steward', 28, 24).spot('c1', 22, 28).spot('c2', 35, 28);
  b.exit(26, 43, 5, 1, 'world', PLACES.shulou.x, PLACES.shulou.y + 1);
  return b.done({ name: '疏樓西風', music: 'liuli', field: 'temple' });
}

function yunlu() {
  // 雲渡山: a Buddhist temple high on the mountain. A long stair climbs from the forest past a shrine,
  // through the gate into a court with the hall, two pagodas, a lotus pool and the monks' quarters
  const b = new B(56, 48, 227);
  b.border('^', 2, 5).scatter('TTB', 0.18, [0, 26, 56, 22]).ellipse(8, 30, 6, 5, '^', 0.5).ellipse(48, 32, 6, 6, '^', 0.5);
  b.rect(27, 24, 3, 24, '=');                                      // the stair
  b.rect(10, 6, 37, 16, '=');                                      // the court
  b.wallH(9, 47, 5).col('wallv', 9, range(6, 22)).col('wallv', 47, range(6, 22)).wallH(9, 25, 22).wallH(31, 47, 22).o('gate', 28, 22);
  b.o('temple', 28, 10).o('pagoda', 15, 13).o('pagoda', 41, 13).o('incense', 28, 15).row('lantern', [24, 32], 12).row('stele', [20, 36], 17);
  b.ellipse(16, 19, 3, 1.5, '~', 0.1).o('lotus', 16, 19).ellipse(40, 19, 3, 1.5, '~', 0.1).o('lotus', 40, 19);
  b.o('house2', 14, 8).o('house2', 42, 8).row('plum', [20, 36], 8).row('flowerpot', [25, 31], 19);
  b.col('banner', 26, [28, 34, 40]).col('banner', 30, [28, 34, 40]).o('shrine', 24, 37).o('incense', 32, 37).row('pine', [22, 34], 31).row('pine', [22, 34], 43);
  b.spot('start', 28, 44).spot('fojian', 28, 17).spot('yibu', 19, 18).spot('monk1', 33, 19).spot('monk2', 25, 30).spot('c1', 37, 15);
  b.exit(26, 47, 5, 1, 'world', PLACES.yunlu.x, PLACES.yunlu.y + 1);
  return b.done({ name: '雲渡山', music: 'tianyu', field: 'temple' });
}

function huoran() {
  // 豁然之境: a clearing in deep bamboo where 劍子仙跡 keeps a hut, a chess table and a pavilion by a stream
  const b = new B(52, 40, 229);
  b.border('^', 2, 3).scatter('BBBT', 0.32);
  b.path([[8, 0], [12, 12], [18, 18], [16, 40]], '~', 2, 1);       // the stream
  b.ellipse(30, 17, 12, 8, '.', 0.4).clear(18, 9, 25, 17, '.');    // the clearing
  b.path([[26, 40], [26, 30], [30, 25], [30, 21]], ',', 2, 0.6);    // the trail
  b.rect(18, 23, 9, 2, ',');
  b.o('farmhouse', 30, 13).o('octpavilion', 22, 17).o('stonetable', 34, 18).row('plum', [25, 39], 11).o('rock', 40, 16).o('laundry', 37, 13);
  b.o('stonebridge', 16, 24).o('garden', 37, 22).row('maple', [20, 41], 21).o('shrine', 29, 29);
  b.spot('start', 26, 37).spot('jianzi', 34, 20).spot('c1', 22, 20);
  b.exit(24, 39, 5, 1, 'world', PLACES.huoran.x, PLACES.huoran.y + 1);
  return b.done({ name: '豁然之境', music: 'liuli', field: 'forest' });
}

function kuilei() {
  // 傀儡坊: an abandoned puppet workshop sunk in cursed ground. A path winds between rubble and dead trees
  // to the workshop halls; 木魁 guards the yard, 絲影 waits in the back hall
  const b = new BS(30, 24, 233);
  b.fill('^');
  b.path([[15, 23], [15, 18], [8, 16], [6, 10], [10, 7], [15, 9], [21, 7], [24, 12], [20, 16], [15, 15]], '%', 4, 1.5);
  b.ellipse(15, 12, 4, 3, '%').rect(9, 2, 13, 6, '%').rect(10, 3, 11, 4, '_');  // the yard and the back hall
  b.ellipse(23, 15, 3, 2, '%');
  b.scatter('Dr', 0.06, null, '%');
  b.clear(13, 8, 5, 16, '%').clear(10, 3, 11, 4, '_');
  b.o('grave', 7, 17).o('deadtree', 5, 9).o('deadtree', 23, 8).o('crates', 17, 13).o('cart', 12, 12);
  const r = b.raw();
  r.o('house2', 23, 5).o('smithy', 38, 5).o('rack', 25, 13).o('rack', 36, 13).o('lantern', 26, 8).o('lantern', 35, 8).o('wallv', 19, 4).o('wallv', 42, 4);
  b.spot('start', 15, 21).spot('f1', 15, 17).spot('f2', 7, 12).spot('boss', 15, 11).spot('boss2', 15, 5).spot('chest', 23, 15);
  b.exit(13, 23, 5, 1, 'world', PLACES.kuilei.x, PLACES.kuilei.y + 1);
  return b.done({ name: '傀儡坊', music: 'yinjie', field: 'cursed', dark: 0.2 });
}

let cache = null;
export function MAPS() {
  if (!cache) cache = { world: world(), xipeng: xipeng(), dukou: dukou(), liuli: liuli(), kuangren: kuangren(), tianyu: tianyu(), yinjie: yinjie(), moyu: moyu(), beiwulin: beiwulin(), changcheng: changcheng(), wuxiang: wuxiang(), wanxiang: wanxiang(), shulou: shulou(), yunlu: yunlu(), huoran: huoran(), kuilei: kuilei() };
  return cache;
}
