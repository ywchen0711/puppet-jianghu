// Tile maps: ASCII layouts rendered with PixelLab Wang tilesets on a dual grid
// (each cell of the layout is a tile corner; the drawn tiles sit between cell centres).
import { TILESETS } from './data_tiles.js';
import { img, ready, tileUrl, objUrl } from './assets.js';

export const T = 32;

// terrain per layout char
const TER = {
  '.': 'grass', ',': 'road', '=': 'stone', '~': 'water', '^': 'high', '%': 'cursed', '_': 'wood', ' ': 'high',
  T: 'grass', P: 'grass', B: 'grass', W: 'grass', R: 'grass', G: 'grass', L: 'stone', D: 'cursed', r: 'cursed', l: 'grass', U: 'grass', M: 'grass',
};
// decor chars -> object
const DECOR = { T: 'pine', P: 'peach', B: 'bamboo', W: 'willow', R: 'boulder', G: 'grave', L: 'lantern', D: 'deadtree', r: 'boulder', l: 'lantern', U: 'plum', M: 'maple' };

// object footprints: w x h cells (anchor = bottom-centre cell), solid, layer
export const OBJDEF = {
  stage: { w: 5, h: 3 }, house: { w: 3, h: 2 }, inn: { w: 4, h: 3 }, temple: { w: 5, h: 3 }, pagoda: { w: 3, h: 2 },
  pine: { w: 1, h: 1 }, peach: { w: 1, h: 1 }, bamboo: { w: 1, h: 1 }, willow: { w: 1, h: 1 }, deadtree: { w: 1, h: 1 },
  cave: { w: 3, h: 2 }, citygate: { w: 5, h: 2, gap: 1 }, demongate: { w: 5, h: 2, gap: 1 }, chest: { w: 1, h: 1 },
  bridge: { w: 4, h: 1, floor: true, walk: true }, boulder: { w: 1, h: 1 }, lantern: { w: 1, h: 1 }, well: { w: 2, h: 1 },
  stall: { w: 2, h: 1 }, stele: { w: 1, h: 1 }, paifang: { w: 5, h: 1, gap: 1 }, rack: { w: 2, h: 1 }, campfire: { w: 1, h: 1 },
  teatable: { w: 2, h: 1 }, fortwall: { w: 5, h: 2 }, grave: { w: 1, h: 1 }, pavilion: { w: 3, h: 2 }, leitai: { w: 4, h: 2 },
  shop: { w: 3, h: 2 }, house2: { w: 3, h: 2 }, teahouse: { w: 4, h: 3 }, smithy: { w: 3, h: 2 }, market: { w: 3, h: 1 },
  crates: { w: 2, h: 1 }, cart: { w: 2, h: 1 }, lion: { w: 1, h: 1 }, banner: { w: 1, h: 1 }, garden: { w: 3, h: 2 },
  flowerpot: { w: 1, h: 1 }, boat: { w: 2, h: 1, floor: true }, wall: { w: 1, h: 1 }, wallv: { w: 1, h: 1 }, wallve: { w: 1, h: 1 }, wallp: { w: 1, h: 1 }, wallw: { w: 1, h: 1 },
  fence: { w: 1, h: 1 }, rampart: { w: 1, h: 1 }, tower: { w: 1, h: 1 },
  plum: { w: 1, h: 1 }, maple: { w: 1, h: 1 }, stonebridge: { w: 3, h: 2, floor: true, walk: true }, palace: { w: 5, h: 3 },
  gate: { w: 3, h: 2, gap: 1 }, drumtower: { w: 3, h: 2, gap: 1 }, rock: { w: 1, h: 1 }, lotus: { w: 2, h: 1, floor: true },
  tavern: { w: 4, h: 2 }, incense: { w: 1, h: 1 }, notice: { w: 1, h: 1 }, farmhouse: { w: 3, h: 2 }, laundry: { w: 2, h: 1 },
  stonetable: { w: 2, h: 1 }, shrine: { w: 1, h: 1 }, moongate: { w: 4, h: 1, gap: 1 }, octpavilion: { w: 3, h: 2 },
};

// objects that cast no baked shadow: thin wall pieces (their own base reads as ground), flat or tall-thin props
const NO_SHADOW = new Set(['wall', 'wallp', 'wallw', 'wallv', 'wallve', 'fence', 'rampart', 'tower', 'banner', 'lotus', 'garden']);
const TREES = new Set(['pine', 'peach', 'bamboo', 'willow', 'plum', 'maple', 'deadtree']);

// how each terrain is drawn: [tileset, role] where role is the corner letter for that terrain
const DRAW = {
  grass: ['water', 'u'], water: ['water', 'l'], road: ['road', 'l'], stone: ['stone', 'l'], cursed: ['cursed', 'l'],
  high: ['mountain', 'u'], wood: ['wood', 'l'],
};
// the terrain each set pairs with (its other side)
const PARTNER = { water: 'grass', road: 'grass', stone: 'grass', cursed: 'grass', mountain: 'grass', wood: 'stone' };
const ORDER = ['water', 'road', 'stone', 'cursed', 'wood', 'high'];

export class TileMap {
  constructor(def) {
    this.def = def;
    this.rows = def.rows.map((r) => r.padEnd(def.rows[0].length, '^'));
    this.h = this.rows.length;
    this.w = this.rows[0].length;
    this.ter = [];
    this.block = new Uint8Array(this.w * this.h);
    this.walkOverride = new Uint8Array(this.w * this.h);
    this.objects = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const ch = this.rows[y][x];
      const t = TER[ch] || 'grass';
      this.ter.push(t);
      if (DECOR[ch]) this.objects.push({ o: DECOR[ch], x, y, decor: true, seed: (x * 7 + y * 13) % 5 });
    }
    for (const o of def.objects || []) this.objects.push({ ...o });
    for (const o of this.objects) this.stamp(o);
    for (let i = 0; i < this.ter.length; i++) {
      if (this.ter[i] === 'water' || this.ter[i] === 'high') this.block[i] |= 1;
    }
    this.canvas = null;
  }
  stamp(o) {
    const d = OBJDEF[o.o] || { w: 1, h: 1 };
    const w = o.w || d.w, h = o.h || d.h;
    const x0 = o.x - Math.floor((w - 1) / 2);
    for (let yy = o.y - h + 1; yy <= o.y; yy++) for (let xx = x0; xx < x0 + w; xx++) {
      if (!this.inside(xx, yy)) continue;
      if (d.walk) { this.walkOverride[yy * this.w + xx] = 1; continue; }
      if (o.pass) continue;
      if (d.gap && yy === o.y && xx === o.x) continue; // gateways: the middle cell of the bottom row is open
      if (d.gap && yy === o.y - 1 && xx === o.x && h > 1) continue;
      this.block[yy * this.w + xx] |= 2;
    }
  }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  terAt(x, y) {
    x = Math.max(0, Math.min(this.w - 1, x)); y = Math.max(0, Math.min(this.h - 1, y));
    return this.ter[y * this.w + x];
  }
  solid(x, y) {
    if (!this.inside(x, y)) return true;
    const i = y * this.w + x;
    if (this.walkOverride[i]) return false;
    return this.block[i] !== 0;
  }
  // build the static ground layer
  render() {
    const c = document.createElement('canvas');
    c.width = this.w * T; c.height = this.h * T;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (let j = -1; j < this.h; j++) for (let i = -1; i < this.w; i++) {
      const cs = [this.terAt(i, j), this.terAt(i + 1, j), this.terAt(i, j + 1), this.terAt(i + 1, j + 1)];
      const px = i * T + T / 2, py = j * T + T / 2;
      const kinds = new Set(cs);
      if (kinds.size === 1) { this.blit(ctx, cs[0], 'full', px, py, i, j); continue; }
      // a base, then each terrain over it
      const base = kinds.has('grass') ? 'grass' : (kinds.has('stone') ? 'stone' : cs[0]);
      this.blit(ctx, base, 'full', px, py, i, j);
      for (const k of ORDER) {
        if (!kinds.has(k) || k === base) continue;
        this.blit(ctx, k, cs, px, py, i, j);
      }
    }
    this.groundObjects(ctx);
    this.canvas = c;
    return c;
  }
  // baked under every standing object: a soft contact shadow (light from the upper left, so it leans right),
  // and under buildings a patch of trodden earth so they sit in the ground instead of on it
  groundObjects(ctx) {
    for (const o of this.objects) {
      if (o.hidden) continue;
      const d = OBJDEF[o.o] || { w: 1, h: 1 };
      if (d.floor || d.walk || NO_SHADOW.has(o.o)) continue;
      const s = o.scale || 1;
      const w = (o.w || d.w);
      const half = !o.w && d.w % 2 === 0 ? T / 2 : 0;
      const x = o.x * T + T / 2 + half + 3, y = (o.y + 1) * T - 5 + (o.dy || 0);
      const tree = TREES.has(o.o);
      const big = w >= 3 && !tree;
      const rx = (tree ? 15 : big ? w * T * 0.5 : Math.max(9, w * T * 0.42)) * s;
      const ry = (tree ? 5 : big ? 9 : 5) * s;
      if (big && this.terAt(o.x, o.y + 1) === 'grass') {
        ctx.fillStyle = 'rgba(70,52,30,0.22)';
        ctx.beginPath(); ctx.ellipse(x - 3, y + 4, rx * 1.12, ry + 7, 0, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath(); ctx.ellipse(x + 2, y + 1, rx * 0.65, ry * 0.6, 0, 0, 7); ctx.fill();
    }
  }
  blit(ctx, ter, corners, px, py, i, j) {
    const [set, role] = DRAW[ter];
    const ts = TILESETS[set];
    const im = ready(tileUrl(set));
    if (!im) return;
    let key;
    const other = role === 'u' ? 'l' : 'u';
    if (corners === 'full') key = role.repeat(4);
    else {
      key = corners.map((t, q) => {
        if (t === ter) return role;
        if (set === 'mountain') {
          // a corner below a highland corner is the cliff face
          const cx = i + (q % 2), cy = j + (q >> 1);
          if (this.terAt(cx, cy - 1) === 'high') return 't';
        }
        return other;
      }).join('');
    }
    let opts = ts.map[key];
    if (!opts && set === 'mountain') opts = ts.map[key.replace(/t/g, 'l')];
    if (!opts) return;
    const [sx, sy] = opts[(Math.abs(i * 31 + j * 17)) % opts.length];
    ctx.drawImage(im, sx, sy, T, T, px, py, T, T);
  }
}

export function preloadTiles() {
  return Promise.all(Object.keys(TILESETS).map((s) => img(tileUrl(s)).p));
}

// draw an object at its anchor cell (bottom-centre); returns nothing
export function drawObj(ctx, o, ox = 0, oy = 0) {
  const im = ready(objUrl(o.o));
  if (!im) return;
  const d = OBJDEF[o.o];
  // even-width footprints span x .. x+1 around the anchor, so their centre is half a cell to the right
  const half = d && !o.w && d.w % 2 === 0 ? T / 2 : 0;
  const x = o.x * T + T / 2 + half + ox, y = (o.y + 1) * T + oy;
  const s = o.scale || 1;
  const w = im.width * s, h = im.height * s;
  const yoff = (d && d.floor && o.o === 'bridge') ? (h / 2 - T / 2) : (d && d.walk && d.h > 1 ? h / 2 - d.h * T / 2 : 0);
  ctx.drawImage(im, Math.round(x - w / 2), Math.round(y - h + yoff + (o.dy || 0)), w, h);
}
