// after recruiting, nobody in the company is still standing on any map (roaming puppet foes excepted)
import { launch } from './lib.mjs';
const T = await launch({ w: 400, h: 300 });
await T.page.click('.tbtn'); await T.wait(400); await T.page.click('.namebox button'); await T.wait(1200);
const bad = await T.ev(async () => {
  const { MAPS } = await import('/js/maps.js');
  const { G } = await import('/js/state.js');
  const story = await import('/js/story.js');
  Object.assign(G.s.flags, { pro: 1, pro_done: 1, ch1: 1, su1: 1, kl_done: 1 });
  const out = [];
  // pretend everyone who can stand on a map has joined
  for (const id of Object.keys(MAPS())) for (const n of story.npcs({}, id)) if (!n.foe && /^[pt]_/.test(n.key)) G.s.members[n.key] = G.s.members[n.key] || { lv: 1, exp: 0, arts: [] };
  for (const id of Object.keys(MAPS())) for (const n of story.npcs({}, id)) if (!n.foe && G.s.members[n.key]) out.push(id + ':' + n.id);
  return out;
});
console.log(bad.length ? 'still on maps: ' + bad.join(' ') : 'no joined character left on any map');
await T.browser.close();
