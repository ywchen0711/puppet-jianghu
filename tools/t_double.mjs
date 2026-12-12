// bumping into a roaming foe on the world map starts exactly one fight (a bump and the foe's own reach used to fire in the same frame)
import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1500);
await T.ev(() => { Object.assign(__dbg.G.s.flags, { pro: 1, v1: 1, v2: 1, v3: 1, pro_done: 1, dk: 1, ch1: 1 }); });
await T.ev(() => { const g = __dbg.game; g.fight = async () => { g._fights = (g._fights || 0) + 1; await new Promise((r) => setTimeout(r, 300)); return 'win'; }; });
await T.ev(() => __dbg.game.goto('world', 60, 41, 's')); await T.wait(1200);
for (let i = 0; i < 200; i++) { const st = await T.ev(() => __dbg.pump()); if (!st.modal && !st.scripting) break; await T.wait(50); }
const out = [];
for (let trial = 0; trial < 12; trial++) {
  const r = await T.ev(async (trial) => {
    const g = __dbg.game, ex = g.explore;
    const foes = ex.npcs.filter((n) => n.foe && !n.gone);
    const n = foes[trial % foes.length];
    // stand the hero just west of the foe, facing it, and walk into it
    const T = 32;
    ex.p.x = n.x - 1; ex.p.y = n.y; ex.p.px = ex.p.x * T + T / 2; ex.p.py = ex.p.y * T + T - 4; ex.p.moving = false;
    n.moving = false; n.px = n.x * T + T / 2; n.py = n.y * T + T - 4; n.next = trial % 2 ? 0 : 1e9;
    g._fights = 0;
    ex.held = { e: 1 };
    await new Promise((res) => setTimeout(res, 120));
    ex.held = {};
    for (let k = 0; k < 60 && g.scripting; k++) { __dbg.pump(); await new Promise((r) => setTimeout(r, 100)); }
    await new Promise((res) => setTimeout(res, 200));
    return g._fights + (g.scripting ? '!' : '');
  }, trial);
  out.push(r);
}
console.log('fights per bump:', out.join(' '), out.every((x) => x === '1') ? 'OK' : 'DOUBLE');
await T.browser.close();
