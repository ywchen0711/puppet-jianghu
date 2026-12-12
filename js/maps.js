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

const DECOR = 'TPBWRGLlDr';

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
  clear(x, y, w, h, base = null) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const c = this.get(i, j);
      if (DECOR.includes(c)) this.set(i, j, base || (c === 'L' ? '=' : (c === 'D' || c === 'r') ? '%' : '.'));
      else if (base) this.set(i, j, base);
    }
    return this;
  }
  o(name, x, y, extra = {}) {
    this.objects.push({ o: name, x, y, ...extra });
    const d = OBJDEF[name] || { w: 1, h: 1 };
    const fw = extra.w || d.w, fh = d.h;
    if (name !== 'bridge' && !d.floor) this.clear(x - Math.floor((fw - 1) / 2), y - fh + 1, fw, fh + 1);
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

// ---------------- world map ----------------
export const PLACES = {
  xipeng: { name: '戲棚村', x: 30, y: 39, icon: 'stage' },
  dukou: { name: '渡口鎮', x: 30, y: 25, icon: 'inn' },
  liuli: { name: '琉璃仙境', x: 10, y: 22, icon: 'pavilion' },
  kuangren: { name: '狂人台', x: 13, y: 36, icon: 'leitai' },
  tianyu: { name: '天宇山', x: 55, y: 16, icon: 'temple' },
  yinjie: { name: '陰界幽谷', x: 54, y: 37, icon: 'cave' },
  moyu: { name: '魔域', x: 11, y: 7, icon: 'demongate' },
  beiwulin: { name: '北武林', x: 30, y: 8, icon: 'citygate' },
  changcheng: { name: '時空長城', x: 52, y: 5, icon: 'fortwall' },
  wuxiang: { name: '無相戲台', x: 22, y: 17, icon: 'pagoda' },
};

function world() {
  const b = new B(66, 46, 7);
  // highland ranges and forests from noise
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const m = b.n(x, y, 7), f = b.n(x + 40, y + 9, 4);
    if (m > 0.72) b.set(x, y, '^');
    else if (f > 0.66) b.set(x, y, b.r() < 0.55 ? 'T' : (b.r() < 0.5 ? 'B' : 'P'));
  }
  // the north-east mountains of 天宇
  b.ellipse(58, 20, 7, 9, '^', 0.8);
  b.ellipse(46, 4, 16, 4, '^', 0.8);
  b.border('^', 2, 2);
  // 魔域: cursed land in the north-west
  b.ellipse(11, 8, 10, 7, '%', 0.6);
  b.scatter('Dr', 0.08, [0, 0, 24, 18], '%');
  // river from the north down to the south-east, crossed by bridges
  b.path([[40, 0], [41, 8], [39, 15], [42, 22], [41, 30], [44, 38], [46, 46]], '~', 2, 2);
  // lake of 琉璃仙境
  b.ellipse(10, 26, 6, 3.5, '~', 0.4);
  // clear and pave around places
  for (const [id, p] of Object.entries(PLACES)) {
    b.clear(p.x - 4, p.y - 4, 9, 7, id === 'moyu' ? '%' : '.');
  }
  // roads (from 渡口鎮), bridges where they cross the river
  const D = PLACES.dukou;
  b.road(D.x, D.y + 1, PLACES.xipeng.x, PLACES.xipeng.y + 1, ',', true);
  b.path([[D.x, D.y + 1], [22, D.y + 1], [22, 23], [PLACES.liuli.x + 4, 23], [PLACES.liuli.x, PLACES.liuli.y + 1]], ',');
  b.path([[22, D.y + 1], [22, 31], [PLACES.kuangren.x, 31], [PLACES.kuangren.x, PLACES.kuangren.y + 1]], ',');
  b.path([[D.x, D.y + 1], [D.x, 13], [PLACES.beiwulin.x, PLACES.beiwulin.y + 1]], ',');
  b.path([[D.x, 13], [16, 13], [PLACES.moyu.x, 13], [PLACES.moyu.x, PLACES.moyu.y + 1]], ',');
  b.path([[D.x, 21], [PLACES.wuxiang.x, 21], [PLACES.wuxiang.x, PLACES.wuxiang.y + 1]], ',');
  // east road across the bridge at y = 26, then north and south
  b.path([[D.x, D.y + 1], [D.x, 26], [49, 26], [49, 18], [PLACES.tianyu.x, 18], [PLACES.tianyu.x, PLACES.tianyu.y + 1]], ',');
  b.path([[49, 26], [49, 33], [PLACES.yinjie.x, 33], [PLACES.yinjie.x, PLACES.yinjie.y + 1]], ',');
  b.path([[49, 18], [49, 9], [PLACES.changcheng.x, 9], [PLACES.changcheng.x, PLACES.changcheng.y + 1]], ',');
  // repaint the river over the roads, then bridge it where the east road crosses (row 26)
  b.path([[40, 0], [41, 8], [39, 15], [42, 22], [41, 30], [44, 38], [46, 46]], '~', 2, 2);
  const wx = []; for (let x = 30; x < 50; x++) if (b.get(x, 26) === '~') wx.push(x);
  if (wx.length) {
    const mid = Math.round((wx[0] + wx[wx.length - 1]) / 2);
    for (let x = wx[0] - 1; x <= wx[wx.length - 1] + 1; x++) b.set(x, 26, ',');
    for (let x = wx[0]; x <= wx[wx.length - 1]; x++) b.set(x, 26, '~');
    b.o('bridge', mid, 26, { w: wx.length + 2 });
  }
  // a stone ring at 渡口鎮 and village bits
  b.rect(D.x - 3, D.y - 1, 7, 3, '=');
  b.o('house2', D.x - 4, D.y - 1, { pass: true, scale: 0.75 });
  b.o('shop', D.x + 4, D.y - 1, { pass: true, scale: 0.75 });
  b.o('boat', 43, 27, { scale: 0.75 });
  for (const [id, p] of Object.entries(PLACES)) {
    b.o(p.icon, p.x, p.y, { place: id, hidden: id === 'wuxiang' });
    b.spot(id, p.x, p.y + 1);
  }
  return b.done({ name: '雙界', music: 'world', world: true });
}

// ---------------- scenes ----------------
function xipeng() {
  // a small village laid out on a cross: the stage and its square at the head of the road,
  // two lanes of houses either side, kitchen gardens, and a bamboo fence along the south edge
  const b = new B(30, 22, 11);
  b.border('^', 1, 2);
  b.rect(9, 6, 13, 5, '=');                       // square in front of the stage
  b.rect(14, 11, 3, 11, ',');                     // main road to the south gate
  b.rect(4, 12, 23, 1, ',').rect(4, 18, 23, 1, ','); // the two lanes
  b.rect(6, 10, 1, 2, ',').rect(24, 10, 1, 2, ',').rect(6, 17, 1, 1, ',').rect(24, 17, 1, 1, ','); // doorsteps
  b.o('stage', 15, 5);
  b.row('peach', [11, 19], 4).row('lantern', [9, 21], 6);
  b.row('pine', [3, 6, 9, 21, 24, 27], 5);
  b.o('house2', 6, 9).o('house2', 24, 9).o('house2', 6, 16).o('shop', 24, 16);
  b.o('garden', 10, 16).o('garden', 20, 16);
  b.o('well', 11, 14).o('stall', 19, 14).o('crates', 27, 14);
  b.row('lantern', [13, 17], 15).row('flowerpot', [5, 7], 10);
  b.wallH(2, 12, 20, 'fence').wallH(18, 27, 20, 'fence');
  b.row('bamboo', [2, 3], 14).row('bamboo', [27, 28], 10);
  b.spot('stage', 15, 7).spot('start', 15, 17).spot('xianbo', 13, 7).spot('kid', 9, 13).spot('aunt', 6, 11).spot('man', 21, 14);
  b.exit(13, 21, 5, 1, 'world', PLACES.xipeng.x, PLACES.xipeng.y + 1);
  return b.done({ name: '戲棚村', music: 'village', field: 'field' });
}

function dukou() {
  // a river port: one street runs east to the bridge and the boats, the main street runs south through the
  // gateway; shops face the street, the inn faces the square, homes and gardens sit behind the market
  const b = new B(38, 26, 23);
  b.border('^', 1, 1);
  b.path([[33, 0], [34, 8], [33, 16], [34, 26]], '~', 4, 1);
  b.rect(2, 11, 30, 2, ',');                      // the east-west street, out to the bridge
  b.rect(13, 10, 11, 7, '=');                     // the square
  b.rect(17, 17, 3, 9, ',');                      // main street south
  b.rect(7, 13, 2, 11, ',').rect(3, 20, 10, 1, ','); // lane to the homes
  b.wallH(3, 29, 4);                              // the town wall behind the shops
  b.row('pine', [5, 11, 17, 23, 29], 2);
  // north side of the street
  b.o('shop', 5, 9).o('house2', 9, 9).o('smithy', 13, 9).o('inn', 18, 9).o('teahouse', 24, 9).o('crates', 28, 9);
  // market and homes, south-west
  b.o('market', 5, 14).o('market', 11, 14);
  b.o('house2', 5, 19).o('house2', 11, 19).o('garden', 5, 23).o('garden', 11, 23).o('cart', 14, 18);
  // the square
  b.o('well', 14, 15).row('lantern', [13, 23], 10).row('flowerpot', [13, 23], 16);
  // the 擂台, south-east
  b.o('leitai', 26, 17).row('banner', [24, 29], 17).o('rack', 27, 20);
  // main street and gateway
  b.o('paifang', 18, 21).row('lantern', [16, 20], 18).row('pine', [15, 21], 23);
  // riverside
  b.col('willow', 30, [6, 16, 20, 24]).o('bridge', 33, 12, { w: 6 }).o('boat', 33, 7).o('boat', 32, 18);
  b.spot('start', 18, 18).spot('inn', 19, 10).spot('shop', 5, 15).spot('shop2', 11, 15).spot('leitai', 26, 18).spot('pier', 30, 13)
    .spot('zsm', 21, 14).spot('qjx', 16, 12).spot('board', 3, 12).spot('kid', 18, 19).spot('ztb', 22, 10).spot('shendie', 29, 22)
    .spot('yhx', 14, 21).spot('qsy', 8, 21).spot('taiyang', 23, 19).spot('zsmf', 18, 20);
  b.exit(15, 25, 7, 1, 'world', PLACES.dukou.x, PLACES.dukou.y + 1);
  b.exit(36, 11, 2, 3, 'world', PLACES.dukou.x + 3, PLACES.dukou.y + 1);
  return b.done({ name: '渡口鎮', music: 'town', field: 'town' });
}

function liuli() {
  const b = new B(30, 22, 31);
  b.border('^', 1, 2).scatter('PPBT', 0.08);
  b.ellipse(8, 10, 5.5, 4, '~', 0.3);
  b.path([[15, 21], [15, 12], [19, 12], [19, 9]], ',', 1);
  b.clear(15, 3, 9, 7);
  b.o('pavilion', 19, 7).o('willow', 13, 5);
  b.o('peach', 7, 16).o('peach', 24, 14).o('bamboo', 26, 5).o('stele', 12, 15).o('house', 24, 19);
  b.spot('su', 19, 9).spot('feng', 9, 16).spot('tan', 22, 12).spot('start', 15, 19).spot('xu', 21, 19).spot('ty', 17, 9);
  b.exit(13, 21, 5, 1, 'world', PLACES.liuli.x, PLACES.liuli.y + 1);
  return b.done({ name: '琉璃仙境', music: 'liuli', field: 'forest' });
}

function kuangren() {
  const b = new B(28, 20, 41);
  b.fill('.').border('^', 2, 3).scatter('R', 0.05).scatter('T', 0.04);
  b.ellipse(14, 9, 7, 4.5, ',', 0.4);
  b.o('leitai', 14, 9).o('stele', 9, 13).o('lantern', 18, 13);
  b.road(14, 13, 14, 19, ',', true);
  b.spot('hb', 14, 11).spot('start', 14, 17).spot('ljbh', 20, 14).spot('lsk', 7, 10);
  b.exit(12, 19, 5, 1, 'world', PLACES.kuangren.x, PLACES.kuangren.y + 1);
  return b.done({ name: '狂人台', music: 'kuangren', field: 'field' });
}

function tianyu() {
  // a walled temple court: the hall at the top, a pagoda either side, a gate with stone lions,
  // and a straight stone path down the mountain lined with banners and pines
  const b = new B(32, 24, 53);
  b.border('^', 1, 3);
  b.rect(7, 5, 19, 8, '=');                       // the court
  b.rect(15, 13, 3, 11, '=');                     // the path
  b.o('temple', 16, 5);
  b.wallH(6, 26, 2).col('wallv', 6, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).col('wallv', 26, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  b.wallH(6, 14, 13).wallH(18, 26, 13).row('lion', [14, 18], 14);
  b.o('pagoda', 9, 8).o('pagoda', 23, 8).row('lantern', [12, 20], 6).row('stele', [9, 23], 11).row('flowerpot', [14, 18], 11);
  b.col('banner', 13, [16, 19]).col('banner', 19, [16, 19]);
  b.col('pine', 10, [15, 18, 21]).col('pine', 22, [15, 18, 21]).o('campfire', 24, 16);
  b.spot('ljs', 16, 8).spot('zf', 18, 7).spot('jhl', 13, 9).spot('wgt', 19, 10).spot('sgcx', 14, 16).spot('start', 16, 21).spot('fire', 23, 17)
    .spot('ytl', 8, 16).spot('dfgx', 26, 18).spot('qbrl', 24, 19).spot('qdh', 11, 10).spot('mh', 21, 9).spot('tianh', 25, 15);
  b.exit(14, 23, 5, 1, 'world', PLACES.tianyu.x, PLACES.tianyu.y + 1);
  return b.done({ name: '天宇山・紅雲居', music: 'tianyu', field: 'temple' });
}

function yinjie() {
  const b = new B(34, 26, 67);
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
  const b = new B(32, 24, 79);
  b.fill('%').border('^', 1, 3).scatter('Dr', 0.06, null, '%');
  b.path([[16, 23], [16, 16], [10, 12], [16, 7]], '%', 3);
  b.clear(13, 4, 7, 20, '%');
  b.o('demongate', 16, 5).o('grave', 10, 15).o('grave', 22, 15).o('deadtree', 6, 8).o('deadtree', 25, 9);
  b.spot('start', 16, 21).spot('f1', 16, 17).spot('f2', 12, 12).spot('boss', 16, 8).spot('yys', 20, 19).spot('yxc', 11, 20);
  b.exit(14, 23, 5, 1, 'world', PLACES.moyu.x, PLACES.moyu.y + 1);
  return b.done({ name: '魔域・鬼王之境', music: 'moyu', field: 'cursed', dark: 0.12 });
}

function beiwulin() {
  // a palace city: a rampart with the gate, a processional way lined with banners up to 至尊殿,
  // side halls and an armoury left and right, all inside palace walls
  const b = new B(32, 24, 97);
  b.border('^', 1, 2);
  b.rect(4, 4, 25, 14, '=');                      // the palace ground
  b.rect(15, 19, 3, 5, ',');                      // road in
  b.wallH(3, 29, 3);
  b.col('wallv', 3, [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]).col('wallv', 29, [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
  b.wallH(3, 13, 18, 'rampart').wallH(19, 29, 18, 'rampart').row('tower', [3, 29], 18).o('citygate', 16, 18);
  b.o('temple', 16, 6).row('lion', [13, 19], 7).row('lantern', [11, 21], 5);
  b.o('house2', 8, 9).o('house2', 24, 9).o('smithy', 8, 14).o('house2', 24, 14);
  b.col('banner', 13, [10, 13, 16]).col('banner', 19, [10, 13, 16]);
  b.o('rack', 9, 16).o('rack', 22, 16).row('flowerpot', [5, 27], 5);
  b.row('willow', [5, 9, 23, 27], 21);
  b.spot('start', 16, 21).spot('f1', 16, 15).spot('boss', 16, 8).spot('lsk', 12, 21).spot('qlr', 21, 21).spot('ty', 12, 16)
    .spot('btf', 12, 13).spot('wh', 22, 15).spot('djwz', 8, 16);
  b.exit(14, 23, 5, 1, 'world', PLACES.beiwulin.x, PLACES.beiwulin.y + 1);
  return b.done({ name: '北武林・至尊殿', music: 'beiwulin', field: 'fortress' });
}

function changcheng() {
  const b = new B(34, 26, 113);
  b.fill('=').border('^', 1, 2);
  b.scatter('R', 0.02, null, '=');
  b.o('fortwall', 7, 17).o('fortwall', 27, 17).o('fortwall', 7, 9).o('fortwall', 27, 9).o('demongate', 17, 4).o('rack', 12, 13).o('rack', 22, 13).o('lantern', 14, 19).o('lantern', 20, 19);
  b.clear(14, 5, 7, 21, '=');
  b.spot('start', 17, 23).spot('f1', 17, 18).spot('f2', 17, 12).spot('boss', 17, 7).spot('boss2', 17, 5);
  b.exit(15, 25, 5, 1, 'world', PLACES.changcheng.x, PLACES.changcheng.y + 1);
  return b.done({ name: '時空長城', music: 'changcheng', field: 'fortress' });
}

function wuxiang() {
  const b = new B(26, 22, 131);
  b.fill('%').border('^', 1, 3).scatter('Dr', 0.05, null, '%');
  b.rect(7, 4, 13, 9, '=');
  b.path([[13, 13], [13, 21]], '=', 1);
  b.o('stage', 13, 6).o('lantern', 7, 12, { pass: false }).o('lantern', 19, 12);
  b.spot('start', 13, 19).spot('boss', 13, 9).spot('f1', 13, 15);
  b.exit(11, 21, 5, 1, 'world', PLACES.wuxiang.x, PLACES.wuxiang.y + 1);
  return b.done({ name: '無相戲台', music: 'final', field: 'stage', dark: 0.15 });
}

let cache = null;
export function MAPS() {
  if (!cache) cache = { world: world(), xipeng: xipeng(), dukou: dukou(), liuli: liuli(), kuangren: kuangren(), tianyu: tianyu(), yinjie: yinjie(), moyu: moyu(), beiwulin: beiwulin(), changcheng: changcheng(), wuxiang: wuxiang() };
  return cache;
}
