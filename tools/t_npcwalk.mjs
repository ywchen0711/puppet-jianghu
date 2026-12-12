// while the hero walks through a town, the townsfolk move smoothly: no one's drawn position jumps more than a step's worth in a frame
import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1500);
await T.ev(() => { Object.assign(__dbg.G.s.flags, { pro: 1, v1: 1, v2: 1, v3: 1, pro_done: 1, dk: 1, ch1: 1, wan_in: 1 }); });
await T.ev(() => __dbg.go('wanxiang')); await T.wait(1200);
for (let i = 0; i < 200; i++) { const st = await T.ev(() => __dbg.pump()); if (!st.modal && !st.scripting) break; await T.wait(50); }
const r = await T.ev(async () => {
  const ex = __dbg.game.mode;
  let worst = 0, who = '', frames = 0, heroCells = 0, heroStill = 0;
  const last = new Map(ex.npcs.map((n) => [n.id, [n.px, n.py]]));
  const sx = ex.p.x;
  ex.held = { n: 1 };
  await new Promise((res) => { const f = () => {
    for (const n of ex.npcs) { const l = last.get(n.id); if (l) { const d = Math.hypot(n.px - l[0], n.py - l[1]); if (d > worst) { worst = d; who = n.id; } } last.set(n.id, [n.px, n.py]); }
    if (frames > 2 && frames < 100 && !ex.p.moving) heroStill++;
    if (++frames < 240) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  ex.held = {};
  return { frames, heroMovedCells: Math.abs(ex.p.y - 50) + Math.abs(ex.p.x - sx), worstJumpPx: worst.toFixed(1), who, heroStandingFramesWhileWalking: heroStill };
});
console.log(r);
await T.browser.close();
