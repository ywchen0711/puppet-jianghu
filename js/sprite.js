// Drawing characters from the packed sheets.
// 霹靂 (src 'pili') and original sheets: rows idle_s/e/n, walk_s/e/n, then battle anims facing east.
// 天宇 (src 'tianyu') sheets: one row per anim, facing west.
import { CHARS } from './data_chars.js';
import { img, charUrl } from './assets.js';
import { SIZE } from './data_sizes.js'; // evens out how big each sheet's figure is (tools/sizes.py)

const tintCache = new Map();

export function sheetOf(key) { return CHARS[key] && CHARS[key].sheet; }

const FALLBACK = { attack2: 'attack', m4: 'm3', m3: 'm2', m2: 'm1', m1: 'attack', guard: 'idle', victory: 'idle', run: 'walk' };

// resolve an anim + facing ('s','n','e','w') to {row, frames, fps, flip}
export function resolve(key, anim, dir) {
  const s = sheetOf(key);
  if (!s) return null;
  let a = anim;
  if (s.src === 'tianyu') {
    while (!s.anims[a] && FALLBACK[a]) a = FALLBACK[a];
    const r = s.anims[a] || s.anims.idle;
    return { ...r, flip: dir === 'e' };
  }
  if (a === 'idle' || a === 'walk') {
    const d = dir === 'w' ? 'e' : dir;
    const r = s.anims[`${a}_${d}`] || s.anims[`${a}_s`];
    return { ...r, flip: dir === 'w' };
  }
  while (!s.anims[a] && FALLBACK[a]) a = FALLBACK[a];
  const r = s.anims[a] || s.anims.idle_e;
  return { ...r, flip: dir === 'w' };
}

function tinted(key, tint) {
  const id = key + '|' + tint;
  let c = tintCache.get(id);
  if (c) return c;
  const e = img(charUrl(key));
  if (!e.ready) return null;
  c = document.createElement('canvas');
  c.width = e.im.width; c.height = e.im.height;
  const x = c.getContext('2d');
  x.drawImage(e.im, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = tint;
  x.fillRect(0, 0, c.width, c.height);
  tintCache.set(id, c);
  return c;
}

// frame index for anim time t (seconds)
export function frameAt(r, t, loop) {
  const n = r.frames;
  const f = Math.floor(t * r.fps);
  return loop ? f % n : Math.min(n - 1, f);
}
export function animLen(key, anim) {
  const r = resolve(key, anim, 'e');
  return r ? r.frames / r.fps : 0.5;
}

// the lowest opaque row of each idle/walk frame, so every frame stands on the same ground line
// (generated frames drift 1-3 px up and down, which made people hop as they walked)
const feetCache = new Map();
function feetOf(key, s, im) {
  let m = feetCache.get(key);
  if (m) return m;
  m = {};
  try {
    const c = s.cell, cv = document.createElement('canvas');
    cv.width = im.width; cv.height = im.height;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    for (const [name, a] of Object.entries(s.anims)) {
      if (!/^(idle|walk)/.test(name)) continue;
      const d = x.getImageData(0, a.row * c, a.frames * c, c).data, w = a.frames * c, out = [];
      for (let f = 0; f < a.frames; f++) {
        let foot = -1;
        for (let yy = c - 1; yy >= 0 && foot < 0; yy--) for (let xx = f * c; xx < (f + 1) * c; xx++) if (d[(yy * w + xx) * 4 + 3] > 40) { foot = yy; break; }
        out.push(foot);
      }
      m[a.row] = out;
    }
  } catch (e) { /* tainted canvas: fall back to the sheet's single foot line */ }
  feetCache.set(key, m);
  return m;
}

// draw at ground point (x, y). opts: t, loop, tint, alpha, scale, frame
export function drawChar(ctx, key, anim, dir, x, y, opts = {}) {
  const s = sheetOf(key);
  if (!s) return;
  const r = resolve(key, anim, dir);
  const src = opts.tint ? tinted(key, opts.tint) : img(charUrl(key)).im;
  const e = img(charUrl(key));
  if (!e.ready || !src) return;
  const loop = opts.loop !== undefined ? opts.loop : (anim === 'idle' || anim === 'walk');
  const f = opts.frame !== undefined ? Math.min(opts.frame, r.frames - 1) : frameAt(r, opts.t || 0, loop);
  const c = s.cell, sc = (opts.scale || 1) * (SIZE[key] || 1);
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  // snap to whole screen pixels (not map pixels) so the figure moves in step with the camera
  const k = ctx.getTransform().a || 1;
  ctx.translate(Math.round(x * k) / k, Math.round(y * k) / k);
  if (r.flip) ctx.scale(-1, 1);
  if (sc !== 1) ctx.scale(sc, sc);
  const ff = (anim === 'idle' || anim === 'walk') && feetOf(key, s, e.im)[r.row];
  const foot = ff && ff[f] >= 0 ? ff[f] : s.foot;
  ctx.drawImage(src, f * c, r.row * c, c, c, -c / 2, -foot - 1, c, c);
  ctx.restore();
}

// painted bust portraits (assets/portraits, PixelLab character_to_portrait from the sprite) for dialogue;
// everyone else's dialogue face is cut from their sprite below
export const PAINTED = new Set(['p_suhuanzhen']);
export async function paintedPortrait(canvas, key) {
  const e = img(`assets/portraits/${key}.png`);
  await e.p;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!e.ready) return portrait(canvas, key);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(e.im, 0, 0, canvas.width, canvas.height);
}

// a portrait: the idle frame's head and shoulders, drawn into a canvas element
export async function portrait(canvas, key, opts = {}) {
  const s = sheetOf(key);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!s) return;
  const e = img(charUrl(key));
  await e.p;
  const r = resolve(key, 'idle', s.src === 'tianyu' ? 'w' : 's');
  const c = s.cell;
  // find the figure's bounding box on frame 0
  const tmp = document.createElement('canvas'); tmp.width = c; tmp.height = c;
  const tx = tmp.getContext('2d');
  tx.drawImage(opts.tint ? tinted(key, opts.tint) || e.im : e.im, 0, r.row * c, c, c, 0, 0, c, c);
  const d = tx.getImageData(0, 0, c, c).data;
  let x0 = c, y0 = c, x1 = 0, y1 = 0;
  for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) if (d[(y * c + x) * 4 + 3] > 40) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < x0) return;
  const h = y1 - y0 + 1;
  const crop = opts.full ? h : Math.max(20, Math.round(h * 0.62));
  const w = crop;
  const cx = (x0 + x1) / 2;
  ctx.imageSmoothingEnabled = false;
  const sx = Math.round(cx - w / 2), sy = y0 - 2;
  const k = Math.min(canvas.width / w, canvas.height / (crop + 2));
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height - (opts.full ? 0 : 0));
  if (s.src === 'tianyu' ? false : false) ctx.scale(-1, 1);
  ctx.drawImage(tmp, sx, sy, w, crop + 2, -w * k / 2, -(crop + 2) * k, w * k, (crop + 2) * k);
  ctx.restore();
}
