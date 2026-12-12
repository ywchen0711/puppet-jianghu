// Map layouts. Built with a small builder (terrain ops + objects) instead of hand-typed ASCII.
// Terrain chars: . grass  , road  = stone  ~ water  ^ highland  % cursed  _ wood
// Decor chars (block): T pine  P peach  B bamboo  W willow  R boulder  G grave  L lantern(stone)  l lantern(grass)  D dead tree  r boulder(cursed)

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
    const fw = { stage: 5, house: 3, inn: 4, temple: 5, pagoda: 3, cave: 3, citygate: 5, demongate: 5, bridge: 4, well: 2, stall: 2, paifang: 5, rack: 2, teatable: 2, fortwall: 5, pavilion: 3, leitai: 4 }[name] || 1;
    const fh = { stage: 3, house: 2, inn: 3, temple: 3, pagoda: 2, cave: 2, citygate: 2, demongate: 2, fortwall: 2, pavilion: 2, leitai: 2 }[name] || 1;
    if (name !== 'bridge') this.clear(x - Math.floor((fw - 1) / 2), y - fh + 1, fw, fh + 1);
    return this;
  }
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
  b.o('house', D.x - 4, D.y - 2, { pass: true, scale: 0.8 });
  b.o('house', D.x + 5, D.y - 1, { pass: true, scale: 0.8 });
  for (const [id, p] of Object.entries(PLACES)) {
    b.o(p.icon, p.x, p.y, { place: id, hidden: id === 'wuxiang' });
    b.spot(id, p.x, p.y + 1);
  }
  return b.done({ name: '雙界', music: 'road1', world: true });
}

// ---------------- scenes ----------------
function xipeng() {
  const b = new B(30, 22, 11);
  b.border('^', 1, 2).scatter('TPB', 0.06);
  b.rect(9, 6, 13, 5, '=').road(15, 11, 15, 21, ',', true).rect(14, 11, 3, 1, ',');
  b.o('stage', 15, 5).o('house', 5, 8).o('house', 25, 8).o('house', 6, 15).o('house', 24, 15);
  b.o('well', 11, 13).o('lantern', 9, 6, { pass: false }).o('lantern', 21, 6).o('peach', 19, 14).o('peach', 3, 12).o('stall', 20, 12);
  b.clear(13, 17, 5, 5).set(14, 21, ',').set(16, 21, ',');
  b.spot('stage', 15, 7).spot('start', 15, 16).spot('xianbo', 13, 7).spot('kid', 8, 12).spot('aunt', 22, 11).spot('man', 18, 17);
  b.exit(13, 21, 5, 1, 'world', PLACES.xipeng.x, PLACES.xipeng.y + 1);
  return b.done({ name: '戲棚村', music: 'mountain', field: 'field' });
}

function dukou() {
  const b = new B(38, 26, 23);
  b.border('^', 1, 1).scatter('TWP', 0.04);
  b.path([[33, 0], [34, 8], [33, 16], [34, 26]], '~', 4, 1);
  b.rect(8, 9, 22, 8, '=');
  b.road(18, 17, 18, 25, ',', true).road(4, 13, 8, 13).road(29, 12, 31, 12);
  b.o('inn', 12, 8).o('house', 24, 7).o('house', 5, 19).o('house', 28, 21).o('house', 9, 22);
  b.o('stall', 10, 15).o('stall', 15, 15).o('well', 21, 13).o('leitai', 25, 15).o('paifang', 18, 21);
  b.o('lantern', 8, 9).o('lantern', 29, 9).o('willow', 31, 5).o('willow', 31, 19).o('bridge', 33, 12, { w: 6 });
  b.clear(15, 18, 7, 8, null);
  b.spot('start', 18, 18).spot('inn', 12, 9).spot('shop', 10, 16).spot('shop2', 15, 16).spot('leitai', 25, 16).spot('pier', 30, 12)
    .spot('zsm', 21, 15).spot('qjx', 16, 12).spot('board', 6, 13);
  b.exit(15, 25, 7, 1, 'world', PLACES.dukou.x, PLACES.dukou.y + 1);
  b.exit(36, 11, 2, 3, 'world', PLACES.dukou.x + 3, PLACES.dukou.y + 1);
  return b.done({ name: '渡口鎮', music: 'market', field: 'town' });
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
  return b.done({ name: '琉璃仙境', music: 'canal', field: 'forest' });
}

function kuangren() {
  const b = new B(28, 20, 41);
  b.fill('.').border('^', 2, 3).scatter('R', 0.05).scatter('T', 0.04);
  b.ellipse(14, 9, 7, 4.5, ',', 0.4);
  b.o('leitai', 14, 9).o('stele', 9, 13).o('lantern', 18, 13);
  b.road(14, 13, 14, 19, ',', true);
  b.spot('hb', 14, 11).spot('start', 14, 17).spot('ljbh', 20, 14).spot('lsk', 7, 10);
  b.exit(12, 19, 5, 1, 'world', PLACES.kuangren.x, PLACES.kuangren.y + 1);
  return b.done({ name: '狂人台', music: 'frontier', field: 'field' });
}

function tianyu() {
  const b = new B(32, 24, 53);
  b.border('^', 1, 3).scatter('TTB', 0.1);
  b.rect(10, 6, 13, 6, '=').road(16, 12, 16, 23, '=', true);
  b.o('temple', 16, 5).o('pagoda', 6, 9).o('pagoda', 26, 9).o('stele', 12, 13).o('stele', 20, 13).o('lantern', 10, 7).o('lantern', 22, 7).o('campfire', 24, 16);
  b.clear(13, 12, 7, 12);
  b.spot('ljs', 16, 8).spot('zf', 18, 7).spot('jhl', 13, 9).spot('wgt', 19, 10).spot('sgcx', 13, 15).spot('start', 16, 21).spot('fire', 23, 17).spot('ytl', 8, 16).spot('dfgx', 26, 18);
  b.exit(14, 23, 5, 1, 'world', PLACES.tianyu.x, PLACES.tianyu.y + 1);
  return b.done({ name: '天宇山・紅雲居', music: 'mountain', field: 'temple' });
}

function yinjie() {
  const b = new B(34, 26, 67);
  b.fill('^');
  b.path([[17, 25], [17, 20], [8, 18], [6, 11], [12, 6], [22, 5], [27, 10], [26, 16], [17, 14]], '%', 4, 2);
  b.ellipse(17, 12, 4, 3, '%');
  b.scatter('rGD', 0.08, null, '%');
  b.clear(15, 20, 5, 6).clear(14, 10, 7, 5);
  b.o('grave', 9, 15).o('grave', 7, 12).o('cave', 17, 10).o('campfire', 22, 6);
  b.spot('start', 17, 23).spot('f1', 9, 17).spot('f2', 8, 9).spot('f3', 17, 6).spot('f4', 26, 11).spot('boss', 17, 12).spot('lwx', 21, 21).spot('ytl', 25, 15).spot('chest', 5, 11);
  b.exit(15, 25, 5, 1, 'world', PLACES.yinjie.x, PLACES.yinjie.y + 1);
  return b.done({ name: '陰界幽谷', music: 'road3', field: 'cave', dark: 0.25 });
}

function moyu() {
  const b = new B(32, 24, 79);
  b.fill('%').border('^', 1, 3).scatter('Dr', 0.06, null, '%');
  b.path([[16, 23], [16, 16], [10, 12], [16, 7]], '%', 3);
  b.clear(13, 4, 7, 20, '%');
  b.o('demongate', 16, 5).o('grave', 10, 15).o('grave', 22, 15).o('deadtree', 6, 8).o('deadtree', 25, 9);
  b.spot('start', 16, 21).spot('f1', 16, 17).spot('f2', 12, 12).spot('boss', 16, 8).spot('yys', 20, 19).spot('yxc', 11, 20);
  b.exit(14, 23, 5, 1, 'world', PLACES.moyu.x, PLACES.moyu.y + 1);
  return b.done({ name: '魔域・鬼王之境', music: 'fortress', field: 'cursed', dark: 0.12 });
}

function beiwulin() {
  const b = new B(32, 24, 97);
  b.border('^', 1, 2).scatter('TW', 0.05);
  b.rect(6, 4, 21, 15, '=').road(16, 19, 16, 23, ',', true);
  b.o('citygate', 16, 19).o('temple', 16, 6).o('house', 9, 9).o('house', 23, 9).o('rack', 10, 14).o('rack', 22, 14).o('lantern', 7, 5).o('lantern', 25, 5).o('stele', 16, 12);
  b.spot('start', 16, 21).spot('f1', 16, 15).spot('boss', 16, 8).spot('lsk', 12, 21).spot('qlr', 21, 21).spot('ty', 12, 16);
  b.exit(14, 23, 5, 1, 'world', PLACES.beiwulin.x, PLACES.beiwulin.y + 1);
  return b.done({ name: '北武林・至尊殿', music: 'capital', field: 'fortress' });
}

function changcheng() {
  const b = new B(34, 26, 113);
  b.fill('=').border('^', 1, 2);
  b.scatter('R', 0.02, null, '=');
  b.o('fortwall', 7, 17).o('fortwall', 27, 17).o('fortwall', 7, 9).o('fortwall', 27, 9).o('demongate', 17, 4).o('rack', 12, 13).o('rack', 22, 13).o('lantern', 14, 19).o('lantern', 20, 19);
  b.clear(14, 5, 7, 21, '=');
  b.spot('start', 17, 23).spot('f1', 17, 18).spot('f2', 17, 12).spot('boss', 17, 7).spot('boss2', 17, 5);
  b.exit(15, 25, 5, 1, 'world', PLACES.changcheng.x, PLACES.changcheng.y + 1);
  return b.done({ name: '時空長城', music: 'fortress', field: 'fortress' });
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
