// quick look: title, new game, prologue map
import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
await T.shot('01_title');
await T.page.click('.tbtn');
await T.wait(500);
await T.page.click('.namebox button');
await T.wait(2500);
await T.shot('02_prologue');
for (let i = 0; i < 12; i++) { await T.key('Enter'); await T.wait(250); }
await T.wait(500);
await T.shot('03_xipeng');
console.log(T.errors.join('\n'));
await T.browser.close();
