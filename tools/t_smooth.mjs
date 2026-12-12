// walk on the world map: how far the camera moves each frame (should be even) and how long a frame takes to draw
import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1500);
await T.ev(() => { const s = __dbg.G.s; Object.assign(s.flags, { pro: 1, pro_done: 1, dk: 1, ch1: 1 }); });
await T.ev(() => __dbg.go(location.hash.slice(1) || 'world', 'dukou')); await T.wait(1200);
for (let i = 0; i < 200; i++) { const st = await T.ev(() => __dbg.pump()); if (!st.modal && !st.scripting) break; await T.wait(50); }
console.log(await T.ev(() => ({ map: __dbg.G.s.map, x: __dbg.G.s.x, y: __dbg.G.s.y, mode: __dbg.game.mode.constructor.name })));
const r = await T.ev(async () => {
  const g = __dbg.game, ex = g.mode;
  const steps = [], draws = [];
  const d0 = ex.draw.bind(ex);
  ex.draw = (...a) => { const t = performance.now(); d0(...a); draws.push(performance.now() - t); };
  let lastX = ex.p.px;
  ex.held = { e: 1 };
  await new Promise((res) => { let n = 0; const f = () => { steps.push(+(ex.p.px - lastX).toFixed(2)); lastX = ex.p.px; if (++n < 120) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  ex.held = {}; ex.draw = d0;
  draws.sort((a, b) => a - b);
  return { steps: steps.join(' '), drawMedian: draws[draws.length >> 1].toFixed(2), drawMax: draws[draws.length - 1].toFixed(2) };
});
console.log(r);
await T.browser.close();
