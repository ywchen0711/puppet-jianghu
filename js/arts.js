// 武學秘笈: martial arts anyone can learn from a manual, on top of their own moves.
// Each art is a skill built from the same fx templates as the characters' moves (units.js FX).
// tier 1 sold in 渡口鎮, tier 2 in 萬象城's book shop, tier 3 only from chests, masters and duels.
export const ARTS = {
  liuyun: { name: '流雲劍法', fx: 'slash', tier: 1, color: '#bfe6ff', desc: '劍走流雲，橫掃面前三格' },
  kaishan: { name: '開山掌', fx: 'qi', tier: 1, color: '#ffcf7a', desc: '掌力隔空擊中一人' },
  huifeng: { name: '迴風腿', fx: 'burst', tier: 1, color: '#d8ffd0', desc: '旋身連腿，踢中周圍八格' },
  feihuang: { name: '飛蝗石', fx: 'throw', tier: 1, color: '#d0c0a0', desc: '擲石打穴，擊退一格' },
  jinzhong: { name: '金鐘罩', fx: 'aura', tier: 1, color: '#ffd84a', desc: '運氣護體，提升攻防三回合' },
  huichun: { name: '回春術', fx: 'heal', tier: 1, color: '#8fffa0', desc: '推拿導氣，回復身旁同伴氣血' },
  chuanyun: { name: '穿雲指', fx: 'beam', tier: 2, color: '#9fd8ff', desc: '一指破空，直線貫穿五格' },
  tianluo: { name: '天羅網', fx: 'rain', tier: 2, color: '#c0a0ff', desc: '暗器如網，罩住遠處九格' },
  shihou: { name: '獅子吼', fx: 'sound', tier: 2, color: '#ffb060', desc: '佛門吼聲，震盪周身兩格並可能封穴' },
  huanying: { name: '幻影步', fx: 'clone', tier: 2, color: '#e0e0ff', desc: '身化三影，同擊三人' },
  boruo: { name: '般若心經', fx: 'heal', tier: 2, color: '#fff0a0', desc: '誦經化氣，回復範圍內同伴氣血' },
  taiji: { name: '太極勁', fx: 'aura', tier: 2, color: '#f0f0f0', desc: '以柔克剛，大幅提升攻防' },
  jiuxiao: { name: '九霄雷動', fx: 'rain', tier: 3, color: '#a0c8ff', desc: '引天雷落下，轟擊遠處九格' },
  fenghou: { name: '一劍封喉', fx: 'beam', tier: 3, color: '#ffffff', desc: '快到看不見的一劍，貫穿五格' },
  wanfo: { name: '萬佛朝宗', fx: 'burst', tier: 3, color: '#ffe070', desc: '掌勁如佛光爆發，周圍八格' },
  beige: { name: '天地同悲', fx: 'sound', tier: 3, color: '#b090ff', desc: '悲音貫耳，震盪周身並封穴' },
  mingwang: { name: '不動明王身', fx: 'aura', tier: 3, color: '#ff9040', desc: '明王護法，攻防大增並回復氣血' },
  qiansi: { name: '牽絲戲法', fx: 'clone', tier: 3, color: '#ffd45a', desc: '以戲偶絲線操影，同擊三人' },
};
export const ART_PRICE = { 1: 450, 2: 1500, 3: 0 };
const POW = { 1: 1.0, 2: 1.15, 3: 1.4 };
const MP = { 1: 1.0, 2: 1.2, 3: 1.5 };
// which of the character's own animations best fits an art
const ANIM = { slash: 'attack2', qi: 'm1', burst: 'm2', throw: 'attack', aura: 'guard', heal: 'm1', beam: 'm1', rain: 'm3', sound: 'm2', clone: 'm2' };
export const MAX_ARTS = 3;

export function artSkill(id, FX) {
  const a = ARTS[id];
  const tpl = FX[a.fx];
  return { ...tpl, id: 'art_' + id, art: true, name: a.name, anim: ANIM[a.fx], fx: a.fx === 'heal' ? 'aura' : a.fx, color: a.color,
    desc: a.desc, pow: tpl.pow * POW[a.tier], mp: Math.round(tpl.mp * MP[a.tier]), cd: a.tier === 3 ? 2 : 0, learn: 1 };
}
