// Game state, items, saving.
import { statsAt, expNeed, skillsOf, FX } from './units.js';
import { ARTS, ART_PRICE, artSkill, MAX_ARTS } from './arts.js';

export const ITEMS = {
  herb: { name: '金創藥', desc: '回復一人 80 點氣血', price: 40, use: { hp: 80 } },
  pill: { name: '大還丹', desc: '回復一人 260 點氣血', price: 160, use: { hp: 260 } },
  qi: { name: '回氣散', desc: '回復一人 40 點內力', price: 60, use: { mp: 40 } },
  revive: { name: '九轉還魂丹', desc: '使倒下的同伴以半數氣血復起', price: 400, use: { revive: 0.5 } },
  tea: { name: '清心茶', desc: '解除封穴與中毒，回復 30 氣血', price: 30, use: { hp: 30, cure: 1 } },
  wine: { name: '狀元紅', desc: '一人氣血內力全滿（珍品）', price: 0, use: { hp: 9999, mp: 9999 } },
  manual: { name: '武學殘頁', desc: '使用後一人等級提升 1', price: 0, use: { lv: 1 } },
};
// one manual item per art: bk_<id>
for (const [id, a] of Object.entries(ARTS)) {
  ITEMS['bk_' + id] = { name: `《${a.name}》`, desc: `武學秘笈：${a.desc}。一人至多另習 ${MAX_ARTS} 門`, price: ART_PRICE[a.tier], use: { art: id }, book: true };
}

export const BELLS = [
  { id: 'liuguang', name: '流光鈴' }, { id: 'hongyun', name: '紅雲鈴' }, { id: 'youming', name: '幽冥鈴' },
  { id: 'guiwang', name: '鬼王鈴' }, { id: 'wudian', name: '武典鈴' }, { id: 'changcheng', name: '長城鈴' },
];

export const G = {
  s: null, // the save
};

export function newGame(name) {
  G.s = {
    v: 2, heroName: name || '阿弦', map: 'xipeng', x: 30, y: 34, dir: 's',
    party: ['hero'], members: {}, gold: 120, items: { herb: 3, qi: 1 }, flags: {}, bells: [],
    playTime: 0, chapter: 0, wins: 0,
  };
  addMember('hero', 1);
}

export function addMember(key, lv) {
  const s = G.s;
  if (!s.members[key]) {
    const st = statsAt(key, lv);
    s.members[key] = { lv, exp: 0, hp: st.hp, mp: st.mp, bonus: {} };
  }
  if (!s.party.includes(key) && s.party.length < 6) s.party.push(key);
}

export function memberStats(key) {
  const m = G.s.members[key];
  return statsAt(key, m.lv, m.bonus);
}

export function knownSkills(key) {
  const m = G.s.members[key];
  const own = skillsOf(key).filter((k) => (k.learn || 1) <= (m ? m.lv : 99));
  return [...own, ...((m && m.arts) || []).filter((a) => ARTS[a]).map((a) => artSkill(a, FX))];
}

// teach an art from a manual: 'ok', 'known', or 'full' (then pass forget to replace one)
export function learnArt(key, id, forget) {
  const m = G.s.members[key];
  m.arts = m.arts || [];
  if (m.arts.includes(id)) return 'known';
  if (forget) m.arts.splice(m.arts.indexOf(forget), 1);
  if (m.arts.length >= MAX_ARTS) return 'full';
  m.arts.push(id);
  return 'ok';
}

export function healAll() {
  for (const k in G.s.members) {
    const st = memberStats(k);
    const m = G.s.members[k];
    m.hp = st.hp; m.mp = st.mp;
  }
}

// returns list of {key, lv} level-ups
export function giveExp(keys, exp) {
  const ups = [];
  for (const k of keys) {
    const m = G.s.members[k];
    if (!m) continue;
    m.exp += exp;
    while (m.exp >= expNeed(m.lv) && m.lv < 40) {
      m.exp -= expNeed(m.lv);
      const before = statsAt(k, m.lv, m.bonus);
      m.lv++;
      const after = statsAt(k, m.lv, m.bonus);
      m.hp += after.hp - before.hp; m.mp += after.mp - before.mp;
      ups.push({ key: k, lv: m.lv });
    }
  }
  return ups;
}

export function avgLevel() {
  const p = G.s.party.map((k) => G.s.members[k].lv);
  return Math.round(p.reduce((a, b) => a + b, 0) / p.length);
}

const SLOT = (n) => `puppet-jianghu-save-${n}`;
export function save(n) {
  G.s.savedAt = Date.now();
  localStorage.setItem(SLOT(n), JSON.stringify(G.s));
}
export function load(n) {
  const t = localStorage.getItem(SLOT(n));
  if (!t) return false;
  G.s = JSON.parse(t);
  return true;
}
export function slotInfo(n) {
  const t = localStorage.getItem(SLOT(n));
  if (!t) return null;
  try { return JSON.parse(t); } catch (e) { return null; }
}
