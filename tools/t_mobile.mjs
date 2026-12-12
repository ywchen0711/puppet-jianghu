import { launch } from './lib.mjs';
for (const [w, h, n] of [[844, 390, 'land'], [390, 844, 'port']]) {
  const T = await launch({ w, h });
  const { ev } = T;
  await T.shot('50_' + n + '_title');
  await T.page.click('.tbtn'); await T.wait(300); await T.page.click('.namebox button'); await T.wait(1500); await T.page.mouse.move(2, 2);
  await T.shot('51_' + n + '_dialog');
  await ev(() => { const d = window.__dbg; d.UI.stack.length = 0; document.getElementById('ui').innerHTML = ''; d.game.scripting = false; window.__fast = 4;
    d.game.fight({ enemies: [{ key: 't_wuhu', lv: 2, puppet: true }, { key: 't_busichong', lv: 2, puppet: true }], canLose: true }); });
  await T.wait(1800); await T.shot('52_' + n + '_battle');
  await T.browser.close();
}
