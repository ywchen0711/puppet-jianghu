// Map art lint: checks every map against the rules in docs/ART_SPEC.md and writes a review sheet.
//  - overlap: two solid objects whose footprints share a cell
//  - terrain: an object standing on water or highland (boats, bridges, lotus excepted)
//  - scale: an object type drawn much bigger or smaller than its footprint says (ratio of drawn width to footprint)
//  - empty: a screen-sized stretch of open ground with nothing on it (no object, no terrain change)
// node tools/t_mapart.mjs [mapId ...]   ->  prints findings, writes shots/review_<id>.png (map with empty screens boxed)
import { launch } from './lib.mjs';
import fs from 'fs';
const ids = process.argv.slice(2);
const T = await launch({ w: 800, h: 600 });
const out = await T.ev(async (ids) => {
  const { MAPS } = await import('/js/maps.js');
  const tm = await import('/js/tilemap.js');
  const as = await import('/js/assets.js');
  await tm.preloadTiles();
  const M = MAPS(), res = { maps: {}, scale: [] };
  const OK_ON_WATER = new Set(['boat', 'bridge', 'stonebridge', 'lotus']);
  // trees grow on the forested highland edge and boundary walls run along cliffs: both are fine there
  const OK_ON_HIGH = new Set(['pine', 'peach', 'bamboo', 'willow', 'plum', 'maple', 'deadtree', 'wall', 'wallp', 'wallw', 'wallv', 'wallve', 'rampart', 'tower']);
  const STACKS = new Set(['rampart|tower', 'tower|rampart']); // a watchtower stands on the rampart
  const SCREEN_W = 20, SCREEN_H = 12;
  // scale: drawn width over footprint width, per object type
  const seen = new Set();
  for (const def of Object.values(M)) for (const o of def.objects || []) seen.add(o.o);
  for (const n of seen) {
    const e = as.img(as.objUrl(n)); await e.p;
    const d = tm.OBJDEF[n]; if (!e.ready || !d) continue;
    res.scale.push({ o: n, img: [e.im.width, e.im.height], foot: [d.w, d.h], ratio: +(e.im.width / (d.w * 32)).toFixed(2) });
  }
  for (const id of (ids.length ? ids : Object.keys(M))) {
    const def = M[id];
    const map = new tm.TileMap(def);
    const f = { overlap: [], terrain: [], empty: [] };
    const owner = new Map();
    for (const o of map.objects) {
      if (o.hidden) continue;
      const d = tm.OBJDEF[o.o] || { w: 1, h: 1 };
      if (d.floor || d.walk || o.pass) continue;
      const w = o.w || d.w, h = o.h || d.h, x0 = o.x - Math.floor((w - 1) / 2);
      for (let y = o.y - h + 1; y <= o.y; y++) for (let x = x0; x < x0 + w; x++) {
        const k = x + ',' + y, prev = owner.get(k);
        if (prev && prev !== o && !(prev.decor && o.decor) && !STACKS.has(prev.o + '|' + o.o)) f.overlap.push(`${prev.o}@${prev.x},${prev.y} / ${o.o}@${o.x},${o.y}`);
        owner.set(k, o);
        const t = map.terAt(x, y);
        if ((t === 'water' || (t === 'high' && !OK_ON_HIGH.has(o.o))) && !OK_ON_WATER.has(o.o) && !o.decor) f.terrain.push(`${o.o}@${o.x},${o.y} on ${t}`);
      }
    }
    f.overlap = [...new Set(f.overlap)];
    f.terrain = [...new Set(f.terrain)];
    // empty screens: slide a screen-sized window over the map in half-screen steps
    for (let sy = 0; sy + SCREEN_H <= map.h; sy += SCREEN_H / 2) for (let sx = 0; sx + SCREEN_W <= map.w; sx += SCREEN_W / 2) {
      let open = 0, things = 0;
      const kinds = new Set();
      for (let y = sy; y < sy + SCREEN_H; y++) for (let x = sx; x < sx + SCREEN_W; x++) {
        const t = map.terAt(x, y); kinds.add(t);
        if (!map.solid(x, y)) open++;
        if (owner.has(x + ',' + y)) things++;
      }
      // mostly walkable, one kind of ground, and almost nothing standing on it
      if (open > SCREEN_W * SCREEN_H * 0.8 && kinds.size <= 1 && things < 3) f.empty.push([sx, sy]);
    }
    // review sheet: the map with every empty screen outlined
    const g = map.render();
    const names = [...new Set(map.objects.map((o) => o.o))];
    await Promise.all(names.map((n) => as.img(as.objUrl(n)).p));
    const c = document.createElement('canvas'); c.width = g.width; c.height = g.height;
    const x = c.getContext('2d'); x.drawImage(g, 0, 0);
    for (const o of [...map.objects].filter((o) => !o.hidden).sort((a, b) => a.y - b.y)) tm.drawObj(x, o);
    x.lineWidth = 6; x.strokeStyle = 'rgba(255,40,40,0.9)';
    for (const [ex, ey] of f.empty) x.strokeRect(ex * 32 + 6, ey * 32 + 6, SCREEN_W * 32 - 12, SCREEN_H * 32 - 12);
    f.png = c.toDataURL('image/png');
    res.maps[id] = f;
  }
  return res;
}, ids);
fs.mkdirSync('shots', { recursive: true });
let problems = 0;
for (const [id, f] of Object.entries(out.maps)) {
  fs.writeFileSync(`shots/review_${id}.png`, Buffer.from(f.png.split(',')[1], 'base64'));
  const n = f.overlap.length + f.terrain.length + f.empty.length;
  problems += f.overlap.length + f.terrain.length;
  console.log(`${id.padEnd(11)} overlap ${f.overlap.length}  terrain ${f.terrain.length}  empty screens ${f.empty.length}`);
  for (const s of f.overlap.slice(0, 6)) console.log('   overlap', s);
  for (const s of f.terrain.slice(0, 6)) console.log('   terrain', s);
}
const TREES = new Set(['pine', 'peach', 'bamboo', 'willow', 'plum', 'maple', 'deadtree']); // canopies are meant to spread past their trunk cell
const odd = out.scale.filter((s) => !TREES.has(s.o) && (s.ratio > 1.9 || s.ratio < 0.75)).sort((a, b) => b.ratio - a.ratio);
console.log('\nscale outliers (drawn width / footprint width; 0.75..1.9 is normal):');
for (const s of odd) console.log(`   ${s.o.padEnd(12)} ${s.ratio}  img ${s.img.join('x')}  footprint ${s.foot.join('x')}`);
if (T.errors.length) console.log(T.errors.filter((e) => !e.includes('404')).join('\n'));
await T.browser.close();
process.exitCode = problems ? 1 : 0;
