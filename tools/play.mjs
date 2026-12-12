// Autopilot: plays the prologue and arrival, shooting along the way. node tools/play.mjs
import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
const { ev } = T;
T.page.on('framenavigated', () => console.log('NAVIGATED'));
const pump = async (n = 400) => { let s; for (let i = 0; i < n; i++) { s = await ev(() => window.__dbg.pump()); if (!s.modal && !s.scripting && !s.battle) return s; await T.wait(120); } console.log('pump timeout', s); return s; };
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1500); await T.page.mouse.move(2, 2);
await T.page.mouse.move(5, 5);
await pump();
for (const id of ['kid', 'aunt', 'man']) { await ev((id) => window.__dbg.talk(id), id); await pump(); }
await ev(() => window.__dbg.talk('xianbo'));
let last = '';
for (let i = 0; i < 1200; i++) {
  const s = await ev(() => { const r = window.__dbg.pump(); const b = window.__dbg.game.mode; r.units = b && b.units ? b.units.map((u) => u.name + ':' + u.hp).join(' ') : ''; r.txt = (document.querySelector('.dtext, .ctitle') || {}).textContent; return r; });
  const k = JSON.stringify(s);
  if (k !== last && i % 5 === 0) console.log(k.slice(0, 220));
  last = k;
  if (i === 40) await T.shot('10_battle');
  if (!s.modal && !s.scripting && !s.battle && s.map === 'dukou') break;
  await T.wait(120);
}
await T.shot('11_after');
console.log(await ev(() => JSON.stringify({ map: __dbg.G.s.map, party: __dbg.G.s.party, gold: __dbg.G.s.gold })));
console.log(T.errors.filter((e) => !e.includes('404')).join('\n'));
await T.browser.close();
