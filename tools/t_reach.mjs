// every spot of every map stands on (or next to) walkable ground reachable from the start / exits
import { launch } from './lib.mjs';
const T = await launch({ w: 400, h: 300 });
const bad = await T.ev(async () => {
  const { MAPS } = await import('/js/maps.js');
  const { TileMap } = await import('/js/tilemap.js');
  const out = [];
  for (const [id, def] of Object.entries(MAPS())) {
    const m = new TileMap(def);
    const seen = new Set(), q = [];
    const push = (x, y) => { const k = x + ',' + y; if (!m.solid(x, y) && !seen.has(k)) { seen.add(k); q.push([x, y]); } };
    for (const e of def.exits) for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) push(x, y);
    push(...(def.spots.start || def.spots.xipeng));
    while (q.length) { const [x, y] = q.pop(); push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
    for (const [n, [x, y]] of Object.entries(def.spots)) {
      const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].some(([a, b]) => seen.has(a + ',' + b));
      if (m.solid(x, y) || !nb) out.push(`${id}.${n} (${x},${y}) solid=${m.solid(x, y)} reachable-neighbour=${nb}`);
    }
  }
  return out;
});
console.log(bad.length ? bad.join('\n') : 'all spots ok');
await T.browser.close();
