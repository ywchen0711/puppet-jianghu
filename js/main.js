// Boot, main loop, mode switching, menus.
import { G, newGame, save, load, slotInfo, memberStats, knownSkills, ITEMS, BELLS, healAll, avgLevel, giveExp, learnArt } from './state.js';
import { ARTS, MAX_ARTS } from './arts.js';
import { MAPS, PLACES } from './maps.js';
import { Explore } from './explore.js';
import { Battle } from './battle.js';
import { preloadTiles, T } from './tilemap.js';
import { loadAll, OBJ, objUrl, charUrl, img } from './assets.js';
import { VFX_URLS } from './fx.js';
import { CHARS } from './data_chars.js';
import { skillsOf, expNeed, charName, statsAt } from './units.js';
import { UI, say, choose, panel, toast, fade, el, esc, hud, setHeroName, wait, banner, busy } from './ui.js';
import { music, setMuted, isMuted, sfx } from './audio.js';
import * as story from './story.js';
import { portrait, drawChar } from './sprite.js';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let cw = 0, ch = 0;
function resize() {
  const d = Math.min(2, window.devicePixelRatio || 1);
  cw = Math.floor(innerWidth * d); ch = Math.floor(innerHeight * d);
  cv.width = cw; cv.height = ch;
  cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
  ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', resize);
resize();

export const game = {
  mode: null, scripting: false, explore: null, battle: null,
  placeName: (id) => PLACES[id] ? PLACES[id].name : id,

  async goto(id, x, y, dir) {
    if (this.scripting && !this._inScript) { /* allowed from scripts */ }
    await fade(true, 300);
    G.s.map = id; G.s.x = x; G.s.y = y; if (dir) G.s.dir = dir;
    await this.enter();
    await fade(false, 300);
    await this.script(() => story.onEnter(this, id));
  },
  async enter() {
    const def = MAPS()[G.s.map];
    // saves from before the maps were enlarged (v1) keep the map but not the position
    if ((G.s.v || 1) < 2) {
      const st = G.s.map === 'world' ? (MAPS().world.spots[G.s.lastPlace] || MAPS().world.spots.dukou) : def.spots.start;
      G.s.x = st[0]; G.s.y = st[1]; G.s.v = 2;
    }
    let ex = new Explore(G.s.map, def, this);
    if (ex.map.solid(G.s.x, G.s.y)) { const st = def.spots.start || def.spots.dukou; G.s.x = st[0]; G.s.y = st[1]; ex = new Explore(G.s.map, def, this); }
    // world-map buildings: entrance on the cell below each place
    this.explore = ex;
    this.refresh();
    this.mode = ex;
    music(story.musicFor(G.s.map) || def.music);
    this.hud();
    await preloadNpcs(ex.npcs);
  },
  refresh() {
    const ex = this.explore;
    if (!ex) return;
    const keep = new Map(ex.npcs.map((n) => [n.id, n]));
    const list = story.npcs(this, G.s.map).map((n) => {
      const o = keep.get(n.id);
      // someone already on the map keeps where they are, mid-step included, and their animation clock
      return o && !n.reset ? { ...n, x: o.x, y: o.y, dir: o.dir, px: o.px, py: o.py, moving: o.moving, t: o.t, next: o.next, hx: o.hx, hy: o.hy, _kept: true } : n;
    });
    ex.setNpcs(list);
    preloadNpcs(ex.npcs);
    this.hud();
  },
  async script(fn) {
    if (this.scripting) return fn();
    this.scripting = true;
    try { await fn(); } catch (e) { console.error('script error: ' + ((e && e.stack) || e)); }
    this.scripting = false;
    this.refresh();
  },
  async talk(n) {
    if (!n.talk) return;
    sfx('talk');
    await this.script(() => n.talk(this, n));
  },
  step(ex, x, y) {
    if (G.s.map === 'world') {
      for (const [id, p] of Object.entries(PLACES)) {
        if (x === p.x && y === p.y + 1) {
          if (id === 'wuxiang' && !G.s.flags.show_wuxiang) continue;
          const can = story.canEnter(this, id);
          if (can !== true) { this.script(() => say(null, can)); return; }
          const m = MAPS()[id];
          const st = m.spots.start;
          this.goto(id, st[0], st[1], 'n');
          return;
        }
      }
      // wandering black-string puppets
      return;
    }
    // only a step that sets off something becomes a script; an ordinary step must not pause the walk for a frame
    const ev = story.onStep(this, G.s.map, x, y);
    if (ev) this.script(ev);
  },
  door() {},

  async fight(opts) {
    const keys = [...(opts.allies || G.s.party), ...opts.enemies.map((e) => e.key)];
    await Promise.all(keys.map((k) => img(charUrl(k)).p));
    await fade(true, 250);
    const prev = this.mode;
    const b = new Battle({ field: MAPS()[G.s.map].field || 'field', ...opts }, null);
    this.battle = b;
    this.mode = b;
    hud('');
    music(opts.music || (opts.enemies.some((e) => e.boss) ? (opts.final ? 'final' : 'boss') : 'battle'));
    await fade(false, 250);
    let r = await b.run();
    while (r === 'lose' && !opts.canLose) {
      const c = await choose(['再戰一次（隊伍回復）', '回到標題'], { title: '戰敗……' });
      if (c === 1) { location.reload(); return 'lose'; }
      healAll();
      const nb = new Battle({ field: MAPS()[G.s.map].field || 'field', ...opts }, null);
      this.battle = nb; this.mode = nb;
      r = await nb.run();
    }
    await fade(true, 250);
    this.battle = null;
    this.mode = prev;
    music(story.musicFor(G.s.map) || MAPS()[G.s.map].music);
    this.hud();
    await fade(false, 250);
    return r;
  },

  hud() {
    if (!G.s) return;
    const m = MAPS()[G.s.map];
    hud(`<div class="hbox"><b>${esc(m.name)}</b><span>銀 ${G.s.gold}</span><span>鈴 ${G.s.bells.length}/6</span></div><button class="hmenu" id="menuBtn">☰ 選單</button>`);
    document.getElementById('menuBtn').onclick = () => openMenu();
  },
};

async function preloadNpcs(list) {
  await Promise.all(list.filter((n) => n.key).map((n) => img(charUrl(n.key)).p));
}

// ---------------- input ----------------
const held = new Set();
addEventListener('keydown', (e) => {
  if (UI.stack.length || e.uiTook) return;
  if (game.mode && game.mode instanceof Battle) { if (game.mode.key(e)) e.preventDefault(); return; }
  if (!G.s || !game.explore || game.mode !== game.explore) return;
  if ((e.key === 'Escape' || e.key === 'm' || e.key === 'M' || e.key === 'Tab') && !game.scripting) { e.preventDefault(); openMenu(); return; }
  if (game.explore.key(e, true)) e.preventDefault();
});
addEventListener('keyup', (e) => { if (game.explore) game.explore.key(e, false); });
addEventListener('blur', () => { if (game.explore) game.explore.held = {}; });

function toWorld(ev) {
  const d = Math.min(2, window.devicePixelRatio || 1);
  const cam = game.mode && game.mode.cam;
  if (!cam) return null;
  const sx = ev.clientX * d, sy = ev.clientY * d;
  return [cam.x + sx / cam.sc, cam.y + sy / cam.sc];
}
cv.addEventListener('pointerdown', (ev) => { const w = toWorld(ev); if (w && game.mode && game.mode.pointer) game.mode.pointer('down', w[0], w[1]); });
cv.addEventListener('pointermove', (ev) => { const w = toWorld(ev); if (w && game.mode && game.mode.pointer) game.mode.pointer('move', w[0], w[1]); });

// ---------------- loop ----------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G.s) G.s.playTime += dt;
  ctx.imageSmoothingEnabled = false;
  if (game.mode) { game.mode.update(dt); game.mode.draw(ctx, cw, ch); }
  else if (titleBg) titleBg(dt);
  requestAnimationFrame(frame);
}

// ---------------- menus ----------------
async function openMenu() {
  if (busy() || game.scripting) return;
  const c = await choose(['隊伍', '物品', '江湖誌', '存檔', '讀檔', isMuted() ? '開啟音樂' : '關閉音樂', '說明', '返回'], { cls: 'mainmenu', title: `${G.s.heroName}・第${G.s.members.hero.lv}重`, cancel: 7 });
  if (c === 0) await partyMenu();
  else if (c === 1) await itemMenu();
  else if (c === 2) await journal();
  else if (c === 3) await slotMenu(true);
  else if (c === 4) await slotMenu(false);
  else if (c === 5) setMuted(!isMuted());
  else if (c === 6) await help();
  if (c !== 7 && c !== 4) return openMenu();
}

function statusHtml(k) {
  const m = G.s.members[k];
  const st = memberStats(k);
  const c = CHARS[k];
  const sk = skillsOf(k);
  return `<div class="st-name">${esc(k === 'hero' ? G.s.heroName : c.name)}<small>${esc(c.title || '')}</small></div>
  <div class="st-sub">${esc(c.world)}・${esc(c.faction || '')}　品級 ${st.rank}　第 ${m.lv} 重（${m.exp}/${expNeed(m.lv)}）</div>
  <div class="st-grid"><span>氣血 ${m.hp}/${st.hp}</span><span>內力 ${m.mp}/${st.mp}</span><span>外功 ${st.atk}</span><span>內功 ${st.int}</span><span>防禦 ${st.def}</span><span>身法 ${st.spd}</span><span>移動 ${st.mov}</span></div>
  <div class="st-sk">${sk.map((s) => `<div class="${s.learn <= m.lv ? '' : 'locked'}"><b style="color:${s.color}">${esc(s.name)}</b>${s.ult ? '〔絕〕' : ''}　<small>${esc(s.desc)}・內力${s.mp}${s.learn > m.lv ? `・第${s.learn}重習得` : ''}</small></div>`).join('')}
  ${knownSkills(k).filter((s) => s.art).map((s) => `<div><b style="color:${s.color}">${esc(s.name)}</b>〔秘笈〕　<small>${esc(s.desc)}・內力${s.mp}</small></div>`).join('')}</div>
  ${c.look ? `<div class="st-look">${esc(c.look)}</div>` : ''}`;
}

async function partyMenu() {
  await panel((p, close) => {
    p.appendChild(el('h2', '', '隊伍　<small>出戰至多六人・點人物看詳情</small>'));
    const wrap = el('div', 'party');
    const detail = el('div', 'pdetail');
    const draw = () => {
      wrap.innerHTML = '';
      const keys = Object.keys(G.s.members).sort((a, b) => (G.s.party.includes(b) - G.s.party.includes(a)) || (G.s.party.indexOf(a) - G.s.party.indexOf(b)));
      for (const k of keys) {
        const m = G.s.members[k], st = memberStats(k);
        const inP = G.s.party.includes(k);
        const card = el('div', 'pcard' + (inP ? ' in' : ''));
        const cvs = el('canvas'); cvs.width = 56; cvs.height = 56;
        portrait(cvs, k);
        card.appendChild(cvs);
        card.appendChild(el('div', 'pinfo', `<b>${esc(k === 'hero' ? G.s.heroName : CHARS[k].name)}</b><small>第${m.lv}重　${inP ? '出戰' : '候補'}</small><div class="bar"><i style="width:${100 * m.hp / st.hp}%"></i></div>`));
        card.onclick = () => {
          detail.innerHTML = statusHtml(k);
          if (k !== 'hero') {
            const b = el('button', 'btn', inP ? '改為候補' : '加入出戰');
            b.onclick = () => {
              if (inP) G.s.party.splice(G.s.party.indexOf(k), 1);
              else if (G.s.party.length < 6) G.s.party.push(k); else { toast('出戰已滿六人'); return; }
              draw(); detail.innerHTML = ''; game.hud();
            };
            detail.appendChild(b);
          }
        };
        wrap.appendChild(card);
      }
    };
    draw();
    p.appendChild(wrap);
    p.appendChild(detail);
  }, 'wide');
}

// read a manual: pick who learns it, and what to forget when they already know MAX_ARTS
async function teachArt(itemKey) {
  const id = ITEMS[itemKey].use.art, a = ARTS[id];
  const keys = Object.keys(G.s.members);
  const nm = (m) => (m === 'hero' ? G.s.heroName : CHARS[m].name);
  const i = await choose([...keys.map((m) => {
    const arts = (G.s.members[m].arts || []);
    return { label: nm(m), sub: arts.includes(id) ? '已習得' : `秘笈 ${arts.length}/${MAX_ARTS}${arts.length ? '：' + arts.map((x) => ARTS[x].name).join('、') : ''}`, disabled: arts.includes(id) };
  }), { label: '取消' }], { title: `誰來研讀《${a.name}》？`, cancel: keys.length, cls: 'wide' });
  if (i >= keys.length) return false;
  let r = learnArt(keys[i], id);
  if (r === 'full') {
    const arts = G.s.members[keys[i]].arts;
    const j = await choose([...arts.map((x) => ({ label: `忘掉《${ARTS[x].name}》` })), { label: '算了' }], { title: `${nm(keys[i])}已習 ${MAX_ARTS} 門秘笈，要捨棄哪一門？`, cancel: arts.length });
    if (j >= arts.length) return false;
    r = learnArt(keys[i], id, arts[j]);
  }
  if (r !== 'ok') return false;
  G.s.items[itemKey]--;
  sfx('ult');
  toast(`${nm(keys[i])}習得《${a.name}》`);
  return true;
}

async function itemMenu() {
  await panel((p) => {
    p.appendChild(el('h2', '', '物品'));
    const list = el('div', 'items');
    const draw = () => {
      list.innerHTML = '';
      const ks = Object.keys(G.s.items).filter((k) => G.s.items[k] > 0);
      if (!ks.length) list.appendChild(el('div', 'empty', '行囊空空。'));
      for (const k of ks) {
        const it = ITEMS[k];
        const row = el('div', 'irow', `<b>${esc(it.name)}</b> ×${G.s.items[k]}<small>${esc(it.desc)}</small>`);
        row.onclick = async () => {
          if (it.use.art) { if (await teachArt(k)) draw(); return; }
          const keys = Object.keys(G.s.members);
          const i = await choose([...keys.map((m) => {
            const st = memberStats(m); const mm = G.s.members[m];
            return { label: `${m === 'hero' ? G.s.heroName : CHARS[m].name}`, sub: `第${mm.lv}重　氣血 ${mm.hp}/${st.hp}　內力 ${mm.mp}/${st.mp}` };
          }), { label: '取消' }], { title: `對誰使用${it.name}？`, cancel: keys.length, cls: 'wide' });
          if (i >= keys.length) return;
          const m = G.s.members[keys[i]], st = memberStats(keys[i]);
          if (it.use.hp) m.hp = Math.min(st.hp, m.hp + it.use.hp);
          if (it.use.mp) m.mp = Math.min(st.mp, m.mp + it.use.mp);
          if (it.use.revive) m.hp = Math.max(m.hp, Math.round(st.hp * it.use.revive));
          if (it.use.lv) { giveExp([keys[i]], expNeed(m.lv) - m.exp); }
          G.s.items[k]--;
          sfx('heal');
          draw();
        };
        list.appendChild(row);
      }
    };
    draw();
    p.appendChild(list);
  });
}

async function journal() {
  await panel((p) => {
    p.appendChild(el('h2', '', '江湖誌'));
    p.appendChild(el('div', 'bells', BELLS.map((b) => `<span class="${G.s.bells.includes(b.id) ? 'got' : ''}">🔔 ${b.name}</span>`).join('')));
    p.appendChild(el('div', 'quest', story.objectives(game).map((q) => `<div>・${esc(q)}</div>`).join('')));
    const roster = Object.keys(CHARS).filter((k) => !CHARS[k].original);
    const met = roster.filter((k) => G.s.flags['met_' + k] || G.s.members[k]);
    p.appendChild(el('div', 'stats', `同伴 ${Object.keys(G.s.members).length} 人　勝場 ${G.s.wins}　遊歷 ${Math.floor(G.s.playTime / 60)} 分鐘`));
    p.appendChild(el('h3', '', `江湖人物誌　${met.length}／${roster.length}　<small>交談或交手過的人物會亮起</small>`));
    const grid = el('div', 'dex');
    for (const k of roster) {
      const seen = met.includes(k);
      const c = el('div', 'dexc' + (seen ? '' : ' unseen') + (G.s.members[k] ? ' mine' : ''));
      const cv = el('canvas'); cv.width = 40; cv.height = 40;
      portrait(cv, k, seen ? {} : { tint: 'rgba(0,0,0,1)' });
      c.appendChild(cv);
      c.appendChild(el('span', '', seen ? esc(CHARS[k].name) : '？？？'));
      c.title = seen ? `${CHARS[k].name}・${CHARS[k].title}（${CHARS[k].world}）` : '';
      grid.appendChild(c);
    }
    p.appendChild(grid);
  }, 'wide');
}

async function slotMenu(saving) {
  const info = [1, 2, 3].map((n) => slotInfo(n));
  const opts = info.map((s, i) => ({
    label: `第 ${i + 1} 格　${s ? `${s.heroName}・${MAPS()[s.map].name}・鈴 ${s.bells.length}` : '（空）'}`,
    sub: s ? new Date(s.savedAt).toLocaleString() : '', disabled: !saving && !s,
  }));
  const c = await choose([...opts, '返回'], { title: saving ? '存檔' : '讀檔', cancel: 3, cls: 'wide' });
  if (c === 3) return;
  if (saving) { save(c + 1); toast('已存檔'); }
  else { load(c + 1); setHeroName(() => G.s.heroName); await game.enter(); toast('讀檔完成'); }
}

async function help() {
  await panel((p) => {
    p.innerHTML += `<h2>說明</h2><div class="help">
    <p><b>探索</b>：方向鍵／WASD 走動（Shift 快跑），空白鍵／Enter／Z 與人交談。也可以直接點地面走過去、點人物交談。Esc／M 開選單。</p>
    <p><b>戰鬥</b>：依上方「時序」輪流行動。先點藍色格子移動（點自己＝原地），再選攻擊、武學、道具或待機。從敵人背後出手傷害多四成，側面多一成半。打單一敵人時，站在他身旁的同伴有機會「合擊」。右上「自動」可交給電腦。</p>
    <p><b>武學</b>：每位人物的招式來自劇中（天宇部分招式為自擬）。招式隨等級（重）習得，最後一招是絕招，有冷卻。</p>
    <p><b>招募</b>：江湖人物頭上有「！」的可以交談；有的要你付錢、有的要先過招才肯同行。</p>
    <p class="fine">非官方同人作品。霹靂布袋戲人物屬霹靂國際多媒體（黃強華・黃文擇）；天宇布袋戲人物屬天宇布袋戲（黃文耀）。像素圖以 PixelLab 依文字描述繪製，劇情為同人創作。</p></div>`;
  });
}
game.openMenu = openMenu;

// ---------------- title ----------------
let titleBg = null;
async function title() {
  music('title');
  hud('');
  const t = el('div', 'title');
  t.innerHTML = `<div class="tt"><div class="t1">掌中江湖</div><div class="t2">雙界戲緣</div><div class="t3">霹靂 × 天宇　布袋戲同人武俠 RPG</div></div><div class="tbtns"></div><div class="tfoot">非官方同人作品・人物屬霹靂國際多媒體與天宇布袋戲</div>`;
  document.getElementById('ui').appendChild(t);
  const btns = t.querySelector('.tbtns');
  const has = [1, 2, 3].some((n) => slotInfo(n));
  const go = (label, fn) => { const b = el('button', 'tbtn', label); b.onclick = () => { t.remove(); fn(); }; btns.appendChild(b); };
  go('新的旅程', newStart);
  if (has) go('繼續', async () => { await slotMenuTitle(); });
}
async function slotMenuTitle() {
  const info = [1, 2, 3].map((n) => slotInfo(n));
  const c = await choose([...info.map((s, i) => ({ label: `第 ${i + 1} 格　${s ? `${s.heroName}・${MAPS()[s.map].name}・鈴 ${s.bells.length}` : '（空）'}`, disabled: !s })), '返回'], { title: '讀檔', cancel: 3 });
  if (c === 3) return title();
  load(c + 1);
  setHeroName(() => G.s.heroName);
  titleBg = null;
  await game.enter();
  await fade(false, 300);
}
async function newStart() {
  const name = await new Promise((res) => {
    const p = el('div', 'panel namebox');
    p.innerHTML = `<h2>你的名字</h2><p>戲棚村老戲師的徒弟，叫做……</p><input maxlength="4" value="阿弦"><button class="btn">就是這個名字</button>`;
    document.getElementById('ui').appendChild(p);
    const inp = p.querySelector('input');
    inp.focus(); inp.select();
    const ok = () => { const v = inp.value.trim() || '阿弦'; p.remove(); res(v); };
    p.querySelector('button').onclick = ok;
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') ok(); };
  });
  newGame(name);
  setHeroName(() => G.s.heroName);
  titleBg = null;
  await fade(true, 10);
  await game.enter();
  await fade(false, 600);
  await game.script(() => story.prologue(game));
}

// ---------------- boot ----------------
async function boot() {
  document.fonts && document.fonts.load('16px GenWan').catch(() => {});
  await Promise.all([preloadTiles(), loadAll(OBJ.map(objUrl)), loadAll(VFX_URLS), loadAll(['hero', 'xianbo', 'duanxian'].filter((k) => CHARS[k]).map(charUrl))]);
  // a slow pan over the world map behind the title
  const ex = new Explore('world', MAPS().world, game);
  ex.p.px = 30 * T; ex.p.py = 24 * T;
  let tt = 0;
  titleBg = (dt) => {
    tt += dt;
    ex.p.px = (22 + Math.sin(tt * 0.05) * 14) * T; ex.p.py = (22 + Math.cos(tt * 0.04) * 10) * T;
    ex.draw(ctx, cw, ch);
    ctx.fillStyle = 'rgba(8,6,4,0.45)'; ctx.fillRect(0, 0, cw, ch);
  };
  document.getElementById('boot') && document.getElementById('boot').remove();
  requestAnimationFrame(frame);
  title();
}
// test hooks (used by tools/*.mjs)
window.__dbg = {
  game, G, UI, MAPS,
  // answer whatever is on screen: advance dialogue, take the first enabled choice, let battles play themselves
  pump() {
    if (game.mode instanceof Battle) { const b = game.mode; if (!b.auto) { b.auto = true; } if (b.pick && b.pick.self) b.pick.resolve('auto'); }
    const h = UI.stack[UI.stack.length - 1];
    if (h && h.key) h.key({ key: 'Enter', preventDefault() {} });
    return { modal: UI.stack.length, scripting: game.scripting, map: G.s && G.s.map, battle: game.mode instanceof Battle };
  },
  async go(map, sp = 'start') { const m = MAPS()[map]; const p = m.spots[sp] || m.spots.start; await game.goto(map, p[0], p[1], 'n'); },
  lv(n) { for (const k in G.s.members) { G.s.members[k].lv = n; } healAll(); },
  npcs() { return game.explore ? game.explore.npcs.map((n) => n.id + (n.mark ? n.mark : '')) : []; },
  npc(id) { return game.explore && game.explore.npcs.find((n) => n.id === id); },
  talk(id) { const n = this.npc(id); if (n) { game.talk(n); return true; } return false; },
};
boot();
