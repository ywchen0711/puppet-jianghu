// Real keyboard: talk to an NPC, press Enter through the lines, make sure the talk ends and does not restart.
import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
const { ev } = T;
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1500); await T.page.mouse.move(2, 2);
for (let i = 0; i < 30 && await ev(() => window.__dbg.UI.stack.length); i++) { await T.page.keyboard.press('Enter'); await T.wait(150); }
console.log('intro done, modal', await ev(() => window.__dbg.UI.stack.length));
// stand next to the man and face him
await ev(() => { const d = window.__dbg, n = d.npc('man'); const ex = d.game.explore; ex.p.x = n.x - 1; ex.p.y = n.y; ex.p.px = ex.p.x * 32 + 16; ex.p.py = ex.p.y * 32 + 16; ex.p.dir = 'e'; n.wander = 0; });
await T.wait(300);
await T.page.keyboard.press('Enter'); await T.wait(300);
let n = 0;
for (; n < 40 && await ev(() => window.__dbg.UI.stack.length || window.__dbg.game.scripting); n++) { await T.page.keyboard.press('Enter'); await T.wait(200); }
await T.wait(500);
console.log('presses', n, 'after: modal', await ev(() => window.__dbg.UI.stack.length), 'scripting', await ev(() => window.__dbg.game.scripting));
await T.shot('82_talk');
// mouse: click the woman, then click on the map until the talk ends
const at = await ev(() => { const d = window.__dbg, n = d.npc('aunt'), c = d.game.explore.cam, k = Math.min(2, devicePixelRatio || 1); n.wander = 0; return [((n.x * 32 + 16) - c.x) * c.sc / k, ((n.y * 32 + 8) - c.y) * c.sc / k]; });
await T.page.mouse.click(at[0], at[1]);
let m = 0;
for (; m < 60 && await ev(() => window.__dbg.UI.stack.length || window.__dbg.game.scripting || window.__dbg.game.explore.path); m++) { await T.wait(250); if (await ev(() => window.__dbg.UI.stack.length)) await T.page.mouse.click(300, 200); }
console.log('clicks', m, 'after: modal', await ev(() => window.__dbg.UI.stack.length), 'talked', await ev(() => !!window.__dbg.G.s.flags.v2 || JSON.stringify(window.__dbg.G.s.flags)));
await T.page.mouse.move(2, 2);
await T.browser.close();
