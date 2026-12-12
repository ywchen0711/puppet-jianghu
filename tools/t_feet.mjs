// every idle/walk frame drawn by drawChar puts the figure's lowest pixel on the same ground line
import { launch } from './lib.mjs';
const T = await launch({ w: 400, h: 300 });
await T.wait(800);
const res = await T.ev(async () => {
  const { drawChar } = await import('/js/sprite.js');
  const { CHARS } = await import('/js/data_chars.js');
  const { img, charUrl } = await import('/js/assets.js');
  const out = [];
  for (const key of Object.keys(CHARS)) {
    const e = img(charUrl(key)); await e.p;
    const ys = new Set();
    for (const anim of ['idle', 'walk']) for (const dir of ['s', 'e', 'n', 'w']) for (let f = 0; f < 8; f++) {
      const cv = document.createElement('canvas'); cv.width = 200; cv.height = 200;
      const ctx = cv.getContext('2d'); ctx.scale(2, 2);
      drawChar(ctx, key, anim, dir, 50.3, 80.6, { frame: f });
      const d = ctx.getImageData(0, 0, 200, 200).data;
      let b = -1; for (let y = 199; y >= 0 && b < 0; y--) for (let x = 0; x < 200; x++) if (d[(y * 200 + x) * 4 + 3] > 100) { b = y; break; }
      if (b >= 0) ys.add(b);
    }
    const a = [...ys]; out.push([key, Math.max(...a) - Math.min(...a)]);
  }
  return out;
});
const bad = res.filter(([, s]) => s > 2);
console.log('characters', res.length, 'max spread (screen px)', Math.max(...res.map((r) => r[1])), bad.length ? 'over 2px: ' + bad.map((b) => b.join(':')).join(' ') : '');
await T.browser.close();
