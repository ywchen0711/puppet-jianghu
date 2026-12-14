// DOM user interface: dialogue, choices, menus, toasts, move cards.
import { portrait, sheetOf, PAINTED, paintedPortrait } from './sprite.js';
import { CHARS } from './data_chars.js';

const root = () => document.getElementById('ui');
export const UI = { stack: [] }; // modal handlers; top gets keys

export function busy() { return UI.stack.length > 0; }

function pushModal(h) { UI.stack.push(h); }
function popModal(h) { const i = UI.stack.lastIndexOf(h); if (i >= 0) UI.stack.splice(i, 1); }

window.addEventListener('keydown', (e) => {
  const h = UI.stack[UI.stack.length - 1];
  if (h) e.uiTook = true; // a modal saw this key: the map must not act on it too (it would re-open the talk that just ended)
  if (h && h.key) { if (h.key(e) !== false) e.preventDefault(); }
});

// a click or tap anywhere advances dialogue (not choices or menus)
window.addEventListener('pointerdown', (e) => {
  const h = UI.stack[UI.stack.length - 1];
  if (h && h.tap) { e.stopPropagation(); e.preventDefault(); h.tap(); }
}, true);

export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

let heroName = () => '阿弦';
export function setHeroName(f) { heroName = f; }
const fill = (t) => String(t).replace(/\{hero\}/g, heroName());

// ---- dialogue ----
// who: a character key (portrait + name) or a plain name; text may contain \n
export function say(who, text, opts = {}) {
  return new Promise((resolve) => {
    const key = who && CHARS[who] ? who : null;
    const name = key ? (who === 'hero' ? heroName() : CHARS[key].name) : (who || '');
    const box = el('div', 'dlg' + (key ? '' : ' noface') + (opts.narr ? ' narr' : ''));
    if (key) {
      const painted = PAINTED.has(key) && !opts.tint;
      const cv = el('canvas', 'face' + (painted ? ' painted' : ''));
      cv.width = painted ? 128 : 96; cv.height = cv.width;
      if (painted) paintedPortrait(cv, key); else portrait(cv, key, { tint: opts.tint });
      box.appendChild(cv);
    }
    const body = el('div', 'dbody');
    if (name) body.appendChild(el('div', 'dname', esc(name) + (opts.title ? `<small>${esc(opts.title)}</small>` : '')));
    const tx = el('div', 'dtext');
    body.appendChild(tx);
    box.appendChild(body);
    box.appendChild(el('div', 'dnext', '▼'));
    root().appendChild(box);
    const full = fill(text);
    let i = 0, done = false;
    const tick = setInterval(() => {
      i += 2;
      tx.textContent = full.slice(0, i);
      if (i >= full.length) { clearInterval(tick); done = true; box.classList.add('done'); }
    }, 24);
    const adv = () => {
      if (!done) { clearInterval(tick); tx.textContent = full; done = true; box.classList.add('done'); return; }
      popModal(h); box.remove(); resolve();
    };
    const h = { key: (e) => { if (!e.repeat && ['Enter', ' ', 'z', 'Z', 'j', 'J', 'Escape'].includes(e.key)) adv(); }, tap: adv };
    pushModal(h);
  });
}
export const narr = (text) => say(null, text, { narr: true });

// ---- choices ----
export function choose(options, opts = {}) {
  return new Promise((resolve) => {
    const box = el('div', 'choice' + (opts.cls ? ' ' + opts.cls : ''));
    if (opts.title) box.appendChild(el('div', 'ctitle', esc(fill(opts.title))));
    let sel = 0;
    const btns = options.map((o, i) => {
      const label = typeof o === 'string' ? o : o.label;
      const b = el('button', 'opt' + (o.disabled ? ' off' : ''), fill(label));
      if (o.sub) b.appendChild(el('small', '', esc(o.sub)));
      b.onclick = (e) => { e.stopPropagation(); if (!o.disabled) finish(i); };
      b.onpointerenter = () => { sel = i; mark(); };
      box.appendChild(b);
      return b;
    });
    const mark = () => btns.forEach((b, i) => b.classList.toggle('sel', i === sel));
    mark();
    const finish = (i) => { popModal(h); box.remove(); resolve(i); };
    const h = {
      key: (e) => {
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { sel = (sel + 1) % btns.length; mark(); }
        else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { sel = (sel + btns.length - 1) % btns.length; mark(); }
        else if (['Enter', ' ', 'z', 'Z', 'j', 'J'].includes(e.key)) { const o = options[sel]; if (!o.disabled) finish(sel); }
        else if ((e.key === 'Escape' || e.key === 'x' || e.key === 'X') && opts.cancel !== undefined) finish(opts.cancel);
      },
    };
    root().appendChild(box);
    btns[0].scrollIntoView({ block: 'nearest' });
    pushModal(h);
  });
}

// ---- panels (menus) ----
// show a panel; content builder gets (panel, close). Resolves on close.
export function panel(build, cls = '') {
  return new Promise((resolve) => {
    const p = el('div', 'panel ' + cls);
    const close = (v) => { popModal(h); p.remove(); resolve(v); };
    const h = { key: (e) => { if (e.key === 'Escape' || e.key === 'x' || e.key === 'X' || e.key === 'Tab') close(); else if (p._key) return p._key(e); } };
    const x = el('button', 'pclose', '✕');
    x.onclick = () => close();
    p.appendChild(x);
    build(p, close);
    root().appendChild(p);
    pushModal(h);
  });
}

// ---- toast, cards, fade ----
export function toast(text, ms = 2200) {
  const t = el('div', 'toast', fill(text));
  root().appendChild(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 500);
}

export function moveCard(name, color = '#fff', who = '') {
  const c = document.getElementById('card');
  c.innerHTML = '';
  const d = el('div', 'mcard');
  d.style.setProperty('--c', color);
  d.innerHTML = `<div class="ink"></div><div class="mname">${esc(name)}</div>${who ? `<div class="mwho">${esc(who)}</div>` : ''}`;
  c.appendChild(d);
  setTimeout(() => d.classList.add('out'), 1100);
  setTimeout(() => d.remove(), 1600);
}

export function banner(text, sub = '', ms = 2400) {
  return new Promise((res) => {
    const c = document.getElementById('card');
    const d = el('div', 'banner', `<div class="bt">${esc(fill(text))}</div>${sub ? `<div class="bs">${esc(fill(sub))}</div>` : ''}`);
    c.appendChild(d);
    setTimeout(() => d.classList.add('out'), ms / fast());
    setTimeout(() => { d.remove(); res(); }, (ms + 600) / fast());
  });
}

export function fade(on, ms = 400) {
  const f = document.getElementById('fade');
  ms /= fast();
  f.style.transitionDuration = ms + 'ms';
  f.classList.toggle('on', on);
  return new Promise((r) => setTimeout(r, ms));
}

export const fast = () => window.__fast || 1; // tests speed the game up
export function wait(ms) { return new Promise((r) => setTimeout(r, ms / fast())); }

export function hud(html) { document.getElementById('hud').innerHTML = html; }

export { esc };
