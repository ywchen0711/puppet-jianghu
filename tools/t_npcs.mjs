// every NPC every map places (with early and late story flags) stands on open ground the player can reach
import { launch } from './lib.mjs';
const T = await launch({ w: 400, h: 300 });
await T.page.click('.tbtn'); await T.wait(400); await T.page.click('.namebox button'); await T.wait(1200);
const bad = await T.ev(async () => {
  const { MAPS } = await import('/js/maps.js');
  const { TileMap } = await import('/js/tilemap.js');
  const { G } = await import('/js/state.js');
  const story = await import('/js/story.js');
  const out = [];
  for (const flags of [{ pro: 1, pro_done: 1, ch1: 1 }, { pro: 1, pro_done: 1, ch1: 1, wx1: 1, kl_mk: 1, su1: 1, hb_done: 1, ty_done: 1, cleared: 1, all_bells: 1 }]) {
    Object.assign(G.s.flags, flags);
    for (const [id, def] of Object.entries(MAPS())) {
      const m = new TileMap(def);
      const seen = new Set(), q = [];
      const push = (x, y) => { const k = x + ',' + y; if (!m.solid(x, y) && !seen.has(k)) { seen.add(k); q.push([x, y]); } };
      push(...(def.spots.start || def.spots.xipeng));
      while (q.length) { const [x, y] = q.pop(); push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
      let L = [];
      try { L = story.npcs({}, id); } catch (e) { out.push(id + ' npcs() threw ' + e.message); continue; }
      const at = new Map();
      for (const n of L) {
        const k = n.x + ',' + n.y;
        if (at.has(k)) out.push(`${id}: ${n.id} on top of ${at.get(k)} at ${k}`);
        at.set(k, n.id);
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => seen.has((n.x + a) + ',' + (n.y + b)));
        if (m.solid(n.x, n.y) || !nb) out.push(`${id}: ${n.id} (${n.key}) at ${k} solid=${m.solid(n.x, n.y)} reachable=${nb}`);
      }
    }
  }
  return out;
});
console.log(bad.length ? [...new Set(bad)].join('\n') : 'all npcs ok');
console.log(T.errors.filter((e) => !e.includes('404')).join('\n'));
await T.browser.close();
