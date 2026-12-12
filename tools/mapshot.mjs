// Render whole maps (ground + objects + NPC spots) to shots/map_<id>.png for layout review.
import { launch } from './lib.mjs';
const ids = process.argv.slice(2);
const T = await launch({ w: 800, h: 600 });
const out = await T.ev(async (ids) => {
  const { MAPS } = await import('/js/maps.js');
  const tm = await import('/js/tilemap.js');
  const as = await import('/js/assets.js');
  await tm.preloadTiles();
  const M = MAPS(), res = {};
  for (const id of (ids.length ? ids : Object.keys(M))) {
    const def = M[id];
    const map = new tm.TileMap(def);
    const names = [...new Set(map.objects.map((o) => o.o))];
    await Promise.all(names.map((n) => as.img(as.objUrl(n)).p.catch(() => 0)));
    const g = map.render();
    const c = document.createElement('canvas'); c.width = g.width; c.height = g.height;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(g, 0, 0);
    for (const o of [...map.objects].filter((o) => !o.hidden).sort((a, b) => a.y - b.y)) tm.drawObj(x, o);
    x.font = '11px sans-serif';
    for (const [k, [sx, sy]] of Object.entries(def.spots || {})) { x.fillStyle = 'rgba(255,0,0,.8)'; x.fillRect(sx * 32 + 12, sy * 32 + 12, 8, 8); x.fillStyle = '#fff'; x.fillText(k, sx * 32 + 2, sy * 32 + 10); }
    for (const e of def.exits || []) { x.strokeStyle = '#0ff'; x.strokeRect(e.x * 32, e.y * 32, e.w * 32, e.h * 32); }
    res[id] = c.toDataURL('image/png');
  }
  return res;
}, ids);
import fs from 'fs';
for (const [id, d] of Object.entries(out)) fs.writeFileSync(`shots/map_${id}.png`, Buffer.from(d.split(',')[1], 'base64'));
console.log(Object.keys(out).join(' '), T.errors.join('\n'));
await T.browser.close();
