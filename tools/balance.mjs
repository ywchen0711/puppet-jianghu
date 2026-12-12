// Auto-play representative fights at the levels a player would likely have; prints win/lose and HP left.
// node tools/balance.mjs
import { launch } from './lib.mjs';
const T = await launch({ w: 960, h: 540 });
const { ev } = T;
await T.page.mouse.move(2, 2);
await ev(() => { const d = window.__dbg; window.__fast = 25; });
const ONLY = process.argv[2];
const CASES = [
  // party keys, level, enemies, label
  [['hero', 'p_qinjiaxian'], 1, [['t_wuhu', 1, { puppet: true, hpMul: 0.5, weak: 0.55 }], ['t_busichong', 1, { puppet: true, hpMul: 0.45, weak: 0.55 }]], 'prologue (hero only)'],
  [['hero', 'p_qinjiaxian'], 2, [['t_wuhu', 2, { puppet: true, weak: 0.6, hpMul: 0.8 }], ['t_busichong', 1, { puppet: true, weak: 0.6, hpMul: 0.7 }], ['t_yueyinfeng', 1, { puppet: true, hpMul: 0.6, weak: 0.6 }]], 'dukou arrival'],
  [['hero', 'p_qinjiaxian', 't_yihaohan2'], 3, [['t_wuhu', 3, { puppet: true }], ['t_busichong', 2, { puppet: true }]], 'world puppets lv3'],
  [['hero', 'p_qinjiaxian', 't_yihaohan2', 'p_fengcailing'], 7, [['p_heibailangjun', 7, { boss: 1, hpMul: 0.75, weak: 0.85 }], ['t_yuzhongxiao', 5, { puppet: true, weak: 0.85 }], ['t_yueyinfeng', 5, { puppet: true, weak: 0.85 }]], '黑白郎君 lv7 party'],
  [['hero', 'p_qinjiaxian', 't_yihaohan2', 'p_fengcailing', 't_liangjuanshu', 't_shangguancanxin'], 11, [['t_heianmingzun', 13, { boss: 1 }], ['t_wufangjun', 11], ['t_banyemingdao', 11], ['t_zhibuquan', 10, { puppet: true }]], '黑暗冥尊 lv11'],
  [['hero', 'p_suhuanzhen', 't_liangjuanshu', 'p_fengcailing', 'p_yiyeshu', 't_shangguancanxin'], 19, [['t_shanchuanzhifu', 23, { boss: 2 }], ['t_wuziran', 19]], '山川之父 lv19'],
  [['hero', 'p_suhuanzhen', 't_liangjuanshu', 'p_fengcailing', 'p_yiyeshu', 'p_yexiaochai'], 23, [['duanxian', 27, { boss: 2, hpMul: 1.15 }], ['p_heibailangjun', 21, { puppet: true }], ['t_mokong', 21, { puppet: true }]], '斷弦人 lv23'],
];
for (const [party, lv, enemies, label] of CASES) {
  if (ONLY && !label.includes(ONLY)) continue;
  for (let rep = 0; rep < 3; rep++) {
    const r = await ev(async (party, lv, enemies) => {
      const d = window.__dbg; const G = d.G;
      d.UI.stack.length = 0; document.getElementById('ui').innerHTML = '';
      if (!G.s) { const st = await import('./js/state.js'); st.newGame('阿弦'); }
      const st = await import('./js/state.js');
      G.s.members = {}; G.s.party = [];
      for (const k of party) st.addMember(k, lv);
      if (!d.game.explore) await d.game.enter();
      const p = d.game.fight({ enemies: enemies.map(([key, lv, o]) => ({ key, lv, ...o })), canLose: true });
      const tick = setInterval(() => { const b = d.game.mode; if (b && b.units) { b.auto = true; if (b.pick && b.pick.self) b.pick.resolve('auto'); } const h = d.UI.stack[d.UI.stack.length - 1]; if (h && h.key) h.key({ key: 'Enter' }); }, 50);
      const res = await p; clearInterval(tick);
      const hp = Object.entries(G.s.members).map(([k, m]) => Math.round(100 * m.hp / st.memberStats(k).hp));
      return res + ' hp% ' + hp.join(',');
    }, party, lv, enemies);
    console.log(label.padEnd(24), r);
  }
}
console.log(T.errors.filter((e) => !e.includes('404')).join('\n'));
await T.browser.close();
