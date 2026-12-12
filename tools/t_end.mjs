import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
const { ev } = T;
T.page.on('console', (m) => { if (m.type() === 'error') console.log('[err]', m.text().slice(0, 600)); });
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1200); await T.page.mouse.move(2, 2);
await ev(() => { const d = window.__dbg; d.UI.stack.length = 0; document.getElementById('ui').innerHTML = ''; window.__fast = 8; window.__god = true; Object.assign(d.G.s.flags, { pro_done: 1, dk: 1, ch1: 1, all_bells: 1, final_open: 1, show_wuxiang: 1 }); d.lv(20); d.game.scripting = false; d.go('wuxiang'); });
await T.wait(1500);
const pump = async (n = 3000) => { let s; for (let i = 0; i < n; i++) { s = await ev(() => window.__dbg.pump()); if (!s.modal && !s.scripting && !s.battle) return s; await T.wait(50); } };
await pump();
await ev(() => window.__dbg.talk('boss'));
await T.wait(200);
for (let i = 0; i < 3000; i++) { const s = await ev(() => window.__dbg.pump()); if (i === 300) await T.shot('40_final'); if (!s.modal && !s.scripting && !s.battle) break; await T.wait(50); }
console.log(await ev(() => JSON.stringify(Object.keys(__dbg.G.s.flags))));
await T.shot('41_after');
await T.browser.close();
