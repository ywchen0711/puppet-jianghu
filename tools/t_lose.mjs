import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
const { ev } = T;
T.page.on('framenavigated', () => console.log('NAVIGATED'));
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1500); await T.page.mouse.move(2, 2);
await ev(() => { const d = window.__dbg; d.UI.stack.length = 0; document.getElementById('ui').innerHTML = ''; d.game.scripting = false; window._r = null; d.game.fight({ enemies: [{ key: 't_biao', lv: 20 }] }).then((r) => window._r = r); });
for (let i = 0; i < 300; i++) {
  const s = await ev(() => { const d = window.__dbg; const b = d.game.mode; if (b && b.units) b.auto = true; if (b && b.pick && b.pick.self) b.pick.resolve('auto'); const h = d.UI.stack[d.UI.stack.length - 1]; const txt = (document.querySelector('.ctitle') || {}).textContent; return { m: d.UI.stack.length, txt, r: window._r, hp: b && b.units ? b.units.map((u) => u.hp).join(',') : '' }; });
  if (s.txt) { console.log('choice shown', s); await T.shot('20_lose'); await ev(() => { const d = window.__dbg; console.log('btns', [...document.querySelectorAll('.opt')].map(b=>b.className).join('|')); d.pump(); }); await T.wait(1000); console.log(await ev(() => !!window.__dbg.G.s)); break; }
  await T.wait(150);
}
console.log(T.errors.filter((e) => !e.includes('404')).join('\n'));
await T.browser.close();
