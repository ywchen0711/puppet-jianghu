// Image loading and caching. Character sheets load on demand; everything else at boot.
const cache = new Map();

export function img(url) {
  let e = cache.get(url);
  if (!e) {
    const im = new Image();
    e = { im, ready: false, p: null };
    e.p = new Promise((res) => {
      im.onload = () => { e.ready = true; res(im); };
      im.onerror = () => { console.warn('missing', url); res(null); };
    });
    im.src = url;
    cache.set(url, e);
  }
  return e;
}

export function load(url) { return img(url).p; }
export function ready(url) { const e = img(url); return e.ready ? e.im : null; }
export function loadAll(urls) { return Promise.all(urls.map(load)); }

export const OBJ = ['stage', 'house', 'inn', 'temple', 'pagoda', 'pine', 'peach', 'bamboo', 'cave', 'citygate', 'demongate',
  'chest', 'bridge', 'boulder', 'lantern', 'well', 'stall', 'willow', 'deadtree', 'stele', 'paifang', 'rack', 'campfire',
  'teatable', 'fortwall', 'grave', 'pavilion', 'leitai',
  'shop', 'house2', 'teahouse', 'smithy', 'market', 'crates', 'cart', 'lion', 'banner', 'garden', 'flowerpot', 'boat',
  'wall', 'wallv', 'wallve', 'wallp', 'wallw',
  'plum', 'maple', 'stonebridge', 'palace', 'gate', 'drumtower', 'rock', 'lotus', 'tavern', 'incense', 'notice', 'farmhouse',
  'laundry', 'stonetable', 'shrine', 'moongate', 'octpavilion', 'fence', 'rampart', 'tower'];
export const objUrl = (n) => `assets/obj/${n}.png`;
export const charUrl = (k) => `assets/chars/${k}.png`;
export const TILESETS_LIST = ['water', 'road', 'stone', 'mountain', 'cursed', 'wood'];
export const tileUrl = (n) => `assets/tiles/${n}.png`;
