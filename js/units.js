// Character stats and skills, derived from the roster data plus a few hand-set ranks.
import { CHARS } from './data_chars.js';

// ranks: S legends, A masters, B the rest; C minor
const RANK = {
  p_suhuanzhen: 'S', p_yiyeshu: 'S', p_heibailangjun: 'S', p_wanmotianzhi: 'S', p_guiwangguan: 'S', p_wuhuang: 'S',
  p_tiancanwuzu: 'S', p_ouyangshangzhi: 'S', p_yexiaochai: 'S', p_luanshikuangdao: 'A', p_qiluren: 'A', p_feifangongzi: 'A',
  p_guidi: 'S', p_suxuyuan: 'A', p_qingyangzi: 'A', p_jianjunshierhen: 'A', p_tanwuyu: 'A', p_zhaoshimingdeng: 'A',
  p_xuanzhenjun: 'A', p_jinshaoye: 'A', p_taihuangjun: 'A', p_yijianwansheng: 'A', p_yetuling: 'A',
  p_qinjiaxian: 'C', p_bantuofei: 'B', p_fengcailing: 'B', p_lengjianbaihu: 'A', p_jinshengyijian: 'B', p_diwanggen: 'A', p_fuzhongshou: 'A',
  t_liangjuanshu: 'S', t_shanchuanzhifu: 'S', t_mokong: 'S', t_zhenfo: 'S', t_tianhuang: 'S', t_heianmingzun: 'S',
  t_longzhizun: 'S', t_tubaijie: 'A', t_biao: 'A', t_lanxia: 'A', t_wufangjun: 'A', t_shangguancanxin: 'A',
  t_yitiaolong: 'A', t_wudaosheng: 'A', t_qiandaohan: 'A', t_jinhuilian: 'A', t_wenguantian: 'A', t_guhuang: 'A',
  t_minghuang: 'A', t_linhuang: 'A', t_dihuang: 'A', t_guantianying: 'A', t_wuchijun: 'A', t_qianshaoyi: 'A',
  t_sancaigong: 'A', t_qiubayue: 'A', t_shendie: 'A', t_zaotianbi: 'A', t_dongfangguxing: 'A', t_haipailangzi: 'A',
  p_longsu: 'S', p_jianzi: 'S', p_fojian: 'S', p_yiqi: 'S', p_yibu: 'S', p_mushao: 'A', o_siying: 'A', o_mukui: 'A',
  t_zangshenmi2: 'C', t_yihaohan2: 'B', t_alanduo: 'B', t_wuhu: 'B', hero: 'A', xianbo: 'B', duanxian: 'S',
};
const RANK_MUL = { S: 1.32, A: 1.14, B: 1.0, C: 0.84 };

function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0); }
function jitter(key, salt) { return 0.9 + (hash(key + salt) % 1000) / 1000 * 0.2; }

const INNER = new Set(['qi', 'beam', 'rain', 'sound', 'aura']);
const HEAL_WORDS = /佛|普照|明燈|保元|蓮|來復|歸真|聖衣|慈|千年參氣|碧血|銀河|花之神|造雲|純陽/;

// fx -> skill template
export const FX = {
  slash: { shape: 'sweep', range: [1, 1], pow: 1.35, stat: 'atk', mp: 8, desc: '近身橫掃面前三格' },
  qi: { shape: 'single', range: [2, 4], pow: 1.4, stat: 'int', mp: 10, desc: '遠距氣勁擊中一人' },
  beam: { shape: 'line', range: [1, 1], len: 5, pow: 1.25, stat: 'int', mp: 14, desc: '直線貫穿五格' },
  burst: { shape: 'around', range: [0, 0], pow: 1.3, stat: 'atk', mp: 14, desc: '以自身為中心爆發，周圍八格' },
  rain: { shape: 'square', range: [1, 4], pow: 1.05, stat: 'int', mp: 16, desc: '遠處九格範圍落下' },
  throw: { shape: 'single', range: [2, 5], pow: 1.2, stat: 'atk', mp: 8, push: 1, desc: '遠擲擊退一格' },
  sound: { shape: 'diamond', range: [0, 0], r: 2, pow: 0.95, stat: 'int', mp: 16, stun: 0.3, desc: '音波震盪周身兩格，可能封穴' },
  clone: { shape: 'multi', range: [1, 3], n: 3, pow: 0.85, stat: 'atk', mp: 14, desc: '分身同擊三格內至多三人' },
  aura: { shape: 'self', range: [0, 0], pow: 0, stat: 'int', mp: 12, buff: 'up', desc: '運功提升攻防三回合並回復氣血' },
  heal: { shape: 'heal', range: [0, 3], r: 1, pow: 0.9, stat: 'int', mp: 14, desc: '療傷：回復範圍內同伴氣血' },
};

export function skillsOf(key) {
  const c = CHARS[key];
  if (!c) return [];
  const out = [];
  const moves = c.moves || [];
  moves.forEach((m, i) => {
    let fx = m.fx;
    if (fx === 'aura' && HEAL_WORDS.test(m.name)) fx = 'heal';
    const tpl = FX[fx] || FX.qi;
    const ult = i === moves.length - 1 && moves.length >= 3;
    out.push({
      id: m.k, name: m.name, anim: m.k, fx: m.fx, color: m.color || '#fff', ...tpl,
      pow: tpl.pow * (ult ? 1.35 : 1), mp: Math.round(tpl.mp * (ult ? 1.6 : 1)), ult, cd: ult ? 3 : 0,
      learn: i === 0 ? 1 : i === 1 ? 4 : i === 2 ? 9 : 14,
    });
  });
  if (c.special) for (const s of c.special) out.push({ ...FX[s.fx], ...s });
  return out;
}

export function baseStats(key) {
  const c = CHARS[key] || {};
  const rank = c.rank || RANK[key] || 'B';
  const m = RANK_MUL[rank];
  const fxs = (c.moves || []).map((x) => x.fx);
  const inner = fxs.filter((f) => INNER.has(f)).length / Math.max(1, fxs.length);
  const j = (s) => jitter(key, s);
  return {
    rank,
    hp: Math.round(120 * m * j('hp')),
    mp: Math.round((36 + 30 * inner) * m * j('mp')),
    atk: Math.round((22 - 6 * inner) * m * j('atk')),
    int: Math.round((14 + 10 * inner) * m * j('int')),
    def: Math.round(12 * m * j('def')),
    spd: Math.round((10 + (hash(key) % 5)) * (0.9 + m * 0.1)),
    mov: rank === 'C' ? 4 : 3 + (hash(key + 'mov') % 3 === 0 ? 2 : 1),
  };
}

export function statsAt(key, lv, bonus) {
  const b = baseStats(key);
  const g = 1 + 0.11 * (lv - 1);
  const s = {
    rank: b.rank, lv,
    hp: Math.round(b.hp * g * 1.5 + lv * 8), mp: Math.round(b.mp * (1 + 0.07 * (lv - 1))),
    atk: Math.round(b.atk * g), int: Math.round(b.int * g), def: Math.round(b.def * g),
    spd: b.spd + Math.floor(lv / 6), mov: b.mov,
  };
  if (bonus) for (const k in bonus) s[k] = (s[k] || 0) + bonus[k];
  return s;
}

export const expNeed = (lv) => Math.round(24 * Math.pow(lv, 1.55));

export function charName(key) { return (CHARS[key] && CHARS[key].name) || key; }
