// The side content of the enlarged world: 萬象城's quest through 傀儡坊, the masters, and a manual learned and used.
import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
const { ev } = T;
const pump = async (n = 2000) => { let s; for (let i = 0; i < n; i++) { s = await ev(() => window.__dbg.pump()); if (!s.modal && !s.scripting && !s.battle) return s; await T.wait(60); } console.log('pump timeout', s); return s; };
const talk = async (id) => { const ok = await ev((id) => window.__dbg.talk(id), id); if (!ok) console.log('  no npc', id, await ev(() => window.__dbg.npcs())); await T.wait(50); await pump(); };
const go = async (m, sp) => { await ev((m, sp) => { window.__dbg.go(m, sp); }, m, sp); await T.wait(900); await pump(); };
await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1500); await T.page.mouse.move(2, 2);
await pump();
await ev(() => { Object.assign(__dbg.G.s.flags, { pro: 1, v1: 1, v2: 1, v3: 1, pro_done: 1, dk: 1, ch1: 1 }); __dbg.lv(18); window.__god = true; window.__fast = 6; });
await go('wanxiang'); await T.shot('40_wanxiang');
await talk('magist');
await go('kuilei'); await T.shot('41_kuilei');
for (const id of ['kl1', 'kl2', 'kl_mk', 'sy', 'chest_kl_a']) await talk(id);
await go('wanxiang'); await talk('magist'); await talk('mushao'); await talk('yiqi');
await go('shulou'); await T.shot('42_shulou'); await talk('longsu');
await go('yunlu'); await T.shot('43_yunlu'); await talk('fojian'); await talk('yibu');
await go('huoran'); await T.shot('44_huoran'); await talk('jianzi');
const st = await ev(() => ({ flags: ['wx1', 'kl_mk', 'kl_done', 'wx_reward'].map((f) => f + '=' + (__dbg.G.s.flags[f] || 0)).join(' '),
  members: Object.keys(__dbg.G.s.members).join(' '), books: Object.entries(__dbg.G.s.items).filter(([k, n]) => k.startsWith('bk_') && n).map(([k, n]) => k + 'x' + n).join(' ') }));
console.log(st);
// learn a manual through the item menu code path, then fight with it
const learned = await ev(async () => {
  const st = await import('/js/state.js');
  const r1 = st.learnArt('hero', 'qiansi'); const r2 = st.learnArt('hero', 'qiansi');
  st.learnArt('hero', 'fenghou'); st.learnArt('hero', 'wanfo'); const r3 = st.learnArt('hero', 'jiuxiao'); const r4 = st.learnArt('hero', 'jiuxiao', 'wanfo');
  return [r1, r2, r3, r4, st.knownSkills('hero').filter((s) => s.art).map((s) => s.name + ':' + s.fx + ':' + s.mp).join(' ')];
});
console.log('learn', learned);
await ev(() => { window.__god = false; __dbg.G.s.party = ['hero']; });
await ev(() => { const b = window.__dbg.game; b.fight({ enemies: [{ key: 't_wuhu', lv: 3, puppet: true }], canLose: true }); });
await T.wait(1500); await T.shot('45_battle');
await pump();
console.log(T.errors.filter((e) => !e.includes('404')).join('\n') || 'no errors');
await T.browser.close();
