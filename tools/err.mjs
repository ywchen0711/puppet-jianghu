import { launch } from './lib.mjs';
const T = await launch({ w: 1280, h: 720 });
await T.wait(2000);
console.log(T.errors.join('\n'));
await T.shot('00');
await T.browser.close();
