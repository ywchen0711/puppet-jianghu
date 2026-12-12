// The story: events, NPCs on every map, recruitment, bosses.
// 同人劇情：戲棚村老戲師之徒，被捲進霹靂苦境與天宇交疊而成的「雙界」，尋回六枚戲魂鈴。
import { G, addMember, avgLevel, healAll, ITEMS, BELLS, memberStats } from './state.js';
import { MAPS, PLACES } from './maps.js';
import { say, narr, choose, toast, banner, fade, wait, panel, el, esc } from './ui.js';
import { sfx, music } from './audio.js';
import { CHARS } from './data_chars.js';
import { charName } from './units.js';

const F = () => G.s.flags;
const spot = (map, n) => MAPS()[map].spots[n];
const has = (k) => !!G.s.members[k];
const lvAt = (base, off = 0) => Math.max(base, avgLevel() + off);
const bells = () => G.s.bells.length;

async function recruit(key, lv) {
  const L = lv || Math.max(1, avgLevel());
  addMember(key, L);
  G.s.flags['met_' + key] = 1;
  sfx('open');
  const inParty = G.s.party.includes(key);
  await banner(`${charName(key)} 加入`, inParty ? '已編入出戰隊伍' : '出戰已滿，列為候補（選單→隊伍可調整）', 1700);
}
async function getBell(id) {
  if (G.s.bells.includes(id)) return;
  G.s.bells.push(id);
  sfx('bell');
  const b = BELLS.find((x) => x.id === id);
  await banner(`得到「${b.name}」`, `戲魂鈴 ${G.s.bells.length}／6`, 2200);
  if (G.s.bells.length === 4 && !F().cc_open) { F().cc_open = 1; await narr('四枚鈴在懷中同聲共鳴，東北方的天際裂開一道縫——時空長城的城門，打開了。'); }
  if (G.s.bells.length === 6) F().all_bells = 1;
}
function gold(n) { G.s.gold += n; toast(`得到銀兩 ${n}`); }
function item(k, n = 1) { G.s.items[k] = (G.s.items[k] || 0) + n; toast(`得到 ${ITEMS[k].name} ×${n}`); }
const P = (key, lv, more = {}) => ({ key, lv, puppet: true, ...more });
const E = (key, lv, more = {}) => ({ key, lv, ...more });

// ---------------------------------------------------------------- prologue
export async function prologue(g) {
  await narr('台灣南部，一座靠山的小村子，叫做戲棚村。');
  await narr('村口那座老戲台，演了七十年的布袋戲。今年中秋，老戲師弦伯要演最後一場大戲。');
  await say('xianbo', '{hero}，來得正好。今晚這齣「雙界奇緣」，是師父這輩子最想演的戲。', { title: '老戲師' });
  await say('xianbo', '霹靂的素還真、天宇的兩卷書……兩個世界的英雄，站在同一座戲台上。哈哈，光想就教人心頭熱。');
  await say('hero', '師父，戲籠都搬好了。只是……台下的人，好像一年比一年少了。');
  await say('xianbo', '……是啊。年輕人都去看別的了。戲偶沒人看，就只是木頭。');
  await say('xianbo', '去跟村裡的人打聲招呼吧，跟他們說今晚準時開鑼。回來找我，咱們就開演。');
  F().pro = 1;
}

async function showNight(g) {
  await fade(true, 600);
  await narr('入夜。鑼鼓聲響，戲台上的燈籠一盞盞亮起。');
  await narr('台下零零落落坐著幾個老人和孩子。弦伯走進後台，戲偶在他手上活了過來——');
  await fade(false, 600);
  await say('xianbo', '（後台）「清香白蓮素還真」——「紅雲驕子兩卷書」——兩界英雄，今夜相會！');
  await wait(400);
  await narr('忽然，一陣冷風捲過戲台。燈籠一盞接一盞熄滅。');
  F().pro_dark = 1; g.refresh();
  await say('duanxian', '戲偶有了魂，戲台卻容不下兩個世界。', { tint: null, title: '？？？' });
  await say('duanxian', '既然沒有人看，那就讓我來做最後一個看戲的人——把所有的弦，都剪斷。');
  await say('hero', '你是誰！師父呢？師父！');
  await say('duanxian', '小戲童，先陪我的傀儡玩一玩吧。');
  const r = await g.fight({
    enemies: [P('t_wuhu', 1, { hpMul: 0.5, weak: 0.55 }), P('t_busichong', 1, { hpMul: 0.45, weak: 0.55 })], field: 'stage', expMul: 1, goldMul: 0,
    intro: async () => { await say(null, '【戰鬥說明】先點藍色格子移動，再選「攻擊」。從背後出手傷害較高。也可以按右上「自動」。', { narr: true }); },
  });
  await say('duanxian', '……有點意思。可惜，戲已經開演了。');
  sfx('bell');
  await narr('戲台正中央那口古老的「戲神鈴」應聲碎裂，化作六道光，飛向天邊。');
  await narr('紅色的戲幕像潮水一樣捲來，把{hero}吞了進去——');
  F().pro_done = 1;
  await fade(true, 900);
  G.s.flags.pro_dark = 0;
  await g.goto('dukou', ...spot('dukou', 'arrive'), 'n');
}

// ---------------------------------------------------------------- 渡口鎮 arrival
async function dukouArrive(g) {
  F().dk = 1;
  await narr('……水聲。人聲。還有誰在拍你的臉。');
  await say('t_zangshenmi2', '醒了？醒了就好。我藏神秘救你一命，一句一兩，這筆先記帳。', { title: '情報販子' });
  await say('hero', '這裡是……？你是……藏神秘？師父戲籠裡的那尊戲偶？');
  await say('t_zangshenmi2', '戲偶？少年仔，說話客氣點。這裡是渡口鎮——三天前，霹靂的苦境跟我們天宇，像兩塊布疊在一起了。');
  await say('t_zangshenmi2', '天上落下六道光，江湖上的人都說，那是「戲魂鈴」。誰拿齊了，誰就能決定兩個世界的命運。');
  await say('p_qinjiaxian', '讓開讓開！我秦假仙天下第一辯，聽說這裡有個從天上掉下來的少年？', { title: '衰尾道人' });
  await say('p_qinjiaxian', '嘿，長得還算端正。小兄弟，跟著我秦假仙，保證你……');
  await narr('話還沒說完，渡口邊的水面冒起黑氣，幾尊披著紫黑絲線的傀儡爬上了岸。');
  await say('t_zangshenmi2', '黑弦傀儡！這種事我藏神秘一向不插手——你們加油，我先去喝茶！');
  await say('p_qinjiaxian', '喂喂喂！……算了，小兄弟，靠你了，我在旁邊幫你出主意！');
  addMember('p_qinjiaxian', 2);
  F().met_p_qinjiaxian = 1;
  await g.fight({ enemies: [P('t_wuhu', 2, { weak: 0.6, hpMul: 0.8 }), P('t_busichong', 1, { weak: 0.6, hpMul: 0.7 }), P('t_yueyinfeng', 1, { hpMul: 0.6, weak: 0.6 })], field: 'town' });
  await say('p_qinjiaxian', '哈哈哈！看到沒有，這就是我秦假仙調教出來的徒弟！', { title: '衰尾道人' });
  await say('hero', '我什麼時候變成你徒弟了……');
  await banner('秦假仙 加入', '「衰尾道人」從此跟定了你', 1800);
  await say('t_zangshenmi2', '打完了？好，生意上門。六枚戲魂鈴的去向，我藏神秘全都知道——這次免費，算開張大吉。');
  await say('t_zangshenmi2', '流光鈴，落在西南的狂人台，被黑白郎君拿去了。紅雲鈴，在東邊天宇山，時空長城的人正在攻山。');
  await say('t_zangshenmi2', '幽冥鈴掉進東南的陰界幽谷；鬼王鈴，在西北的魔域；武典鈴，在北邊的北武林至尊殿。');
  await say('t_zangshenmi2', '最後一枚長城鈴……在時空長城裡。那地方，沒有四枚鈴開路，連門都摸不到。');
  await say('t_zangshenmi2', '要問六鈴從哪來，去西邊琉璃仙境找素還真。客棧可以歇腳，攤子能買藥，擂台能練功。我就在這兒，要情報隨時來。');
  F().ch1 = 1;
  await say(null, '【自由行動】選單（Esc／M／右上 ☰）可查看隊伍、物品與「江湖誌」。世界地圖上的地點可以照任何順序前往。', { narr: true });
}

// ---------------------------------------------------------------- generic NPC talk helpers
async function lines(key, ls, title) { for (const l of ls) await say(key, l, title ? { title } : {}); G.s.flags['met_' + key] = 1; }

// a recruitable person: rec = {lines, ask, cost, duel:{lv, allies?}, after, cond(), notYet}
function recruitNpc(id, key, x, y, rec) {
  return {
    id, key, x, y, dir: rec.dir || 's', mark: has(key) ? null : (rec.cond && !rec.cond() ? null : '!'),
    talk: async (g) => {
      G.s.flags['met_' + key] = 1;
      if (has(key)) { await say(key, rec.joined || '走吧，江湖路遠。'); return; }
      if (rec.cond && !rec.cond()) { for (const l of rec.notYet || ['……']) await say(key, l); return; }
      for (const l of rec.lines) await say(key, l);
      if (rec.cost) {
        const c = await choose([`付 ${rec.cost} 兩請他同行`, '改天再說'], { title: `目前銀兩 ${G.s.gold}` });
        if (c !== 0) return;
        if (G.s.gold < rec.cost) { await say(key, rec.poor || '錢不夠？那就免談。'); return; }
        G.s.gold -= rec.cost;
      } else if (rec.duel) {
        const c = await choose([rec.ask || '請賜教！', '改天再說']);
        if (c !== 0) return;
        const lv = lvAt(rec.duel.lv, rec.duel.off ?? 1);
        const r = await g.fight({ enemies: [E(key, lv, { name: charName(key) }), ...(rec.duel.with || []).map((k) => E(k, lv - 1))], canLose: true, field: rec.duel.field, goldMul: 0 });
        if (r !== 'win') { await say(key, rec.lose || '再練練吧。'); return; }
      } else if (rec.ask) {
        const c = await choose([rec.ask, '改天再說']);
        if (c !== 0) return;
      }
      for (const l of rec.after || []) await say(key, l);
      await recruit(key);
      for (const k of rec.also || []) await recruit(k);
    },
  };
}
const talker = (id, key, x, y, ls, more = {}) => ({ id, key, x, y, dir: 's', talk: async () => { await lines(key, ls, more.title); }, ...more });

// inn / shop
async function inn(g) {
  const cost = 10 + avgLevel() * 3;
  await say('v_keeper', `客倌，住一晚 ${cost} 兩，養足精神再上路！`);
  const c = await choose([`住宿（${cost} 兩，全隊回復）`, '存檔', '不用了']);
  if (c === 0) {
    if (G.s.gold < cost) { await say('v_keeper', '這……銀兩不夠啊。'); return; }
    G.s.gold -= cost;
    await fade(true, 500); healAll(); sfx('heal'); await wait(300); await fade(false, 500);
    toast('全隊回復了');
  } else if (c === 1) { g.openMenu(); }
}
async function shop(g, stock) {
  for (;;) {
    const c = await choose([...stock.map((k) => ({ label: `${ITEMS[k].name}　${ITEMS[k].price} 兩`, sub: `${ITEMS[k].desc}（持有 ${G.s.items[k] || 0}）` })), '離開'], { title: `銀兩 ${G.s.gold}`, cancel: stock.length, cls: 'wide' });
    if (c >= stock.length) return;
    const k = stock[c];
    if (G.s.gold < ITEMS[k].price) { toast('銀兩不夠'); continue; }
    G.s.gold -= ITEMS[k].price; G.s.items[k] = (G.s.items[k] || 0) + 1; sfx('open');
  }
}
function chest(id, x, y, give) {
  if (F()['chest_' + id]) return null;
  return { id: 'chest_' + id, obj: 'chest', x, y, talk: async () => { F()['chest_' + id] = 1; sfx('open'); await give(); } };
}

// ---------------------------------------------------------------- NPCs per map
export function npcs(g, map) {
  const f = F();
  const L = [];
  const add = (n) => n && L.push(n);
  if (map === 'xipeng') {
    const s = spot('xipeng', 'xianbo');
    if (!f.pro_dark) add({ id: 'xianbo', key: 'xianbo', x: s[0], y: s[1], dir: 's', mark: f.pro && f.v1 && f.v2 && f.v3 ? '!' : null, talk: async (g) => {
      if (f.pro_done) return;
      if (!(f.v1 && f.v2 && f.v3)) { await say('xianbo', '去跟村裡的人打聲招呼吧。阿蓮嬸、小虎，還有掌櫃的。'); return; }
      await say('xianbo', '好，人都通知到了。{hero}，幫師父把鑼敲起來！');
      await showNight(g);
    } });
    else add({ id: 'dx', key: 'duanxian', ...xy(spot('xipeng', 'dx')), dir: 's' });
    if (!f.pro_done) {
      add({ id: 'kid', key: 'v_kid', ...xy(spot('xipeng', 'kid')), wander: 2, talk: async () => { f.v1 = 1; await say('v_kid', '{hero}哥哥！今晚有黑白郎君嗎？我最喜歡他那一聲「哈哈哈」！'); await say('hero', '有沒有黑白郎君……要看師父的心情。'); } });
      add({ id: 'aunt', key: 'v_aunt', ...xy(spot('xipeng', 'aunt')), talk: async () => { f.v2 = 1; await say('v_aunt', '弦伯又要演啦？我年輕時候啊，每一齣都看。現在眼睛不好囉，坐前排就是了。'); item('herb', 1); } });
      add({ id: 'man', key: 'v_keeper', ...xy(spot('xipeng', 'man')), talk: async () => { f.v3 = 1; await say('v_keeper', '今晚開演？好好，我收攤就去。這幾兩銀子給弦伯買茶，你拿去。'); gold(30); } });
    }
  }
  if (map === 'dukou') {
    add({ id: 'zsm', key: 't_zangshenmi2', ...xy(spot('dukou', 'zsm')), dir: 'w', mark: '?', talk: zsmTalk });
    add({ id: 'innk', key: 'v_keeper', ...xy(spot('dukou', 'inn')), dir: 's', talk: inn });
    add({ id: 'shopa', key: 'v_aunt', ...xy(spot('dukou', 'shop')), dir: 's', talk: (g) => shop(g, ['herb', 'qi', 'tea', 'pill', 'revive']) });
    add({ id: 'kid', key: 'v_kid', ...xy(spot('dukou', 'kid')), wander: 3, talk: async () => { await say('v_kid', '我看到一個戴墨鏡的伯伯，賣東西都要收錢，連講話也要錢！'); } });
    // 擂台
    add({ id: 'yhh', key: 't_yihaohan2', ...xy(spot('dukou', 'leitai')), dir: 's', mark: '!', talk: leitai });
    add(recruitNpc('hplz', 't_haipailangzi', ...arr(spot('dukou', 'pier')), { dir: 'w',
      lines: ['董爺我在這碼頭等船，等了三天。', '要我陪你走一趟？可以——董爺的排場，一千兩。'],
      cost: 1000, poor: '連一千兩都拿不出來？下次帶夠了再來。', after: ['好！錢收了，董爺就是你的人。冷笑天，走！'] }));
    add(recruitNpc('ztb', 't_zaotianbi', ...arr(spot('dukou', 'ztb')), { lines: ['一揮長虹造天筆，十三儒俠之首。', '夜讀五車書，也該出門走走。不過——儒俠的筆，可不白借。'], cost: 500, poor: '五百兩都沒有？那就先讀書吧。', after: ['滿天神字，隨你差遣。'] }));
    add(talker('shendie', 't_shendie', ...arr(spot('dukou', 'shendie')), ['（神蝶靜靜地看著水面）', '兩個世界疊在一起，像兩隻蝶的翅膀。總有一天要分開的。']));
    add(talker('yinhexing', 't_yinhexing', ...arr(spot('dukou', 'yhx')), ['我遊歷銀河三千年，一生從未動殺。', '少年，你身上有一條看不見的絲線。是誰在牽著你呢？']));
    add(recruitNpc('qsy', 't_qianshaoyi', ...arr(spot('dukou', 'qsy')), { lines: ['花煙一口，天下我有。', '想找人作伴？先陪我過兩招，看你夠不夠格聞我的花香。'], duel: { lv: 5 }, after: ['不錯，不錯。千少一九九九，陪你走一遭。'] }));
    add(recruitNpc('taiyang', 't_taiyangjiao', ...arr(spot('dukou', 'taiyang')), { lines: ['我太陽角，出拳最犀利！', '你也是練武的？來來來，比一場！'], duel: { lv: 3 }, after: ['痛快！我跟你走！'] }));
    add(recruitNpc('lengaozhen', 't_lengaozhen', ...arr(spot('dukou', 'board')), { cond: () => bells() >= 1, notYet: ['劍車未到，不出劍。', '（似乎要等你闖出點名號再來）'],
      lines: ['聽說你拿到了戲魂鈴。', '魚尾長劍，只跟值得的人走。'], ask: '冷大俠，同行吧！', after: ['……好。'] }));
    if (f.all_bells && !f.final_open) add({ id: 'zsm_f', key: 't_zangshenmi2', ...xy(spot('dukou', 'zsmf')), dir: 'n', mark: '!', talk: finalCall });
  }
  if (map === 'liuli') {
    add({ id: 'su', key: 'p_suhuanzhen', ...xy(spot('liuli', 'su')), mark: has('p_suhuanzhen') ? null : '!', talk: suTalk });
    add(recruitNpc('feng', 'p_fengcailing', ...arr(spot('liuli', 'feng')), { cond: () => f.su1, notYet: ['素還真不在，琉璃仙境不見客。'],
      lines: ['素還真說，你是從戲台外面來的人。', '采鈴懂一點醫術，路上受了傷，就交給我吧。'], ask: '有勞風姑娘。', after: ['江南第一才女，也該到江湖走走了。'] }));
    add(recruitNpc('tan', 'p_tanwuyu', ...arr(spot('liuli', 'tan')), { cond: () => f.su1, notYet: ['素還真的客人？哼。'],
      lines: ['素還真看上的人？我倒要看看，你有幾分本事。', '贏得了我談無欲，我就陪你走這一趟——順便看素還真笑不出來的樣子。'], duel: { lv: 7, field: 'forest' }, after: ['……罷了，算你過關。素還真，這次是我先。'] }));
    add(talker('xu', 'p_suxuyuan', ...arr(spot('liuli', 'xu')), ['爹說，戲魂鈴是「看戲的人」的心。沒有人看，戲就會散。', '我還不太懂。等你拿齊六枚鈴，或許就懂了。']));
    add(recruitNpc('jjsh', 'p_jianjunshierhen', ...arr(spot('liuli', 'jjsh')), { cond: () => bells() >= 2, notYet: ['（劍君十二恨在吟詩，不理會你）'],
      lines: ['十二恨天下無敵——可惜，恨不能平。', '少年，你的劍有恨嗎？……沒有？那很好。我跟你走，看看無恨的劍能走多遠。'], ask: '請劍君同行。' }));
    add(talker('zsmd', 'p_zhaoshimingdeng', 47, 12, ['一盞明燈，照的是世人回家的路。', '你也想回家吧？那就別熄了心裡那盞燈。']));
  }
  if (map === 'kuangren') {
    if (!f.hb_done) add({ id: 'hb', key: 'p_heibailangjun', ...xy(spot('kuangren', 'hb')), mark: '!', talk: hbTalk });
    else if (!f.hb_left) add({ id: 'hb', key: 'p_heibailangjun', ...xy(spot('kuangren', 'hb')), talk: async () => { await say('p_heibailangjun', '哈哈哈哈！黑白郎君南宮恨，不受人恩惠！鈴是你贏去的，不是我給的！'); } });
    add(recruitNpc('ljbh', 'p_lengjianbaihu', ...arr(spot('kuangren', 'ljbh')), { dir: 'w', cond: () => f.hb_done, notYet: ['黑白郎君在上面。要上去，你自己決定。'],
      lines: ['你在黑白郎君手下撐了下來。', '冷劍白狐的劍，很快。也許你用得上。'], ask: '一起走吧！' }));
    add(recruitNpc('jsy', 'p_jinshaoye', ...arr(spot('kuangren', 'lsk')), { dir: 'e',
      lines: ['天下第一刀，在此候教。', '想要少爺刀同行？贏我一場。'], duel: { lv: 8 }, after: ['連環七殺都擋得下……好，少爺跟你走。'] }));
  }
  if (map === 'tianyu') {
    if (!f.ty_done) {
      add({ id: 'ljs', key: 't_liangjuanshu', ...xy(spot('tianyu', 'ljs')), mark: '!', talk: tianyuTalk });
    } else if (!has('t_liangjuanshu')) add({ id: 'ljs', key: 't_liangjuanshu', ...xy(spot('tianyu', 'ljs')), mark: '!', talk: tianyuTalk });
    add(talker('zf', 't_zhenfo', ...arr(spot('tianyu', 'zf')), ['善惡同體，戲中人亦是。', '少年，往後你會遇見一個與你最親近、卻也最遙遠的人。到那時，別急著出手。'], { title: '天宇精神領袖' }));
    add(recruitNpc('jhl', 't_jinhuilian', ...arr(spot('tianyu', 'jhl')), { cond: () => f.ty_done, notYet: ['山門有敵，佛聖不離。'],
      lines: ['師父讓我隨你下山。佛光所照，傷痛自消。'], ask: '有勞佛聖。' }));
    add(recruitNpc('wgt', 't_wenguantian', ...arr(spot('tianyu', 'wgt')), { cond: () => f.ty_done, notYet: ['儒聖正守著經閣。'],
      lines: ['儒者也該行萬里路。文冠天，願隨行。'], ask: '歡迎儒聖。' }));
    add(recruitNpc('sgcx', 't_shangguancanxin', ...arr(spot('tianyu', 'sgcx')), { cond: () => f.ty_done, notYet: ['……父親在上面。'],
      lines: ['怒雨飛龍，上官殘心。父親要我跟著你。', '我不喜歡說話。劍，會替我說。'], ask: '走吧。' }));
    add(recruitNpc('wds', 't_wudaosheng', ...arr(spot('tianyu', 'fire')), { dir: 'w',
      lines: ['一生一愛一字刀。風翼悟刀生。', '想帶我下山？我跟我徒弟一起上，你們贏了，我們兩個都跟你走。'], duel: { lv: 7, with: ['t_qiaobirenlang'] }, also: ['t_qiaobirenlang'], after: ['刀流大逆轉都被你破了……人狼，收拾刀，下山！'] }));
    if (!has('t_qiaobirenlang')) add({ id: 'qbrl', key: 't_qiaobirenlang', ...xy(spot('tianyu', 'qbrl')), dir: 'w', talk: async () => { await say('t_qiaobirenlang', '我師父說了算。'); } });
    add(recruitNpc('dfgx', 't_dongfangguxing', ...arr(spot('tianyu', 'dfgx')), { dir: 'w', cond: () => f.ty_done, notYet: ['靜海龍不與陌生人說話。'],
      lines: ['我是東方孤行。孤行慣了。', '……你身邊熱熱鬧鬧的，不知道是什麼滋味。讓我試試。'], ask: '一起熱鬧吧！' }));
    add(recruitNpc('ytl', 't_yitiaolong', ...arr(spot('tianyu', 'ytl')), { cond: () => f.yj4, notYet: ['（這裡本該站著一條龍。聽說他被陰界的人抓走了。）'],
      lines: ['大小通吃一條龍，多謝你在陰界救我一命。', '這條命，就跟著你走一段吧！'], ask: '歡迎！' }));
    add(talker('xiuws', 't_xiuwanshi', 19, 21, ['長生學府之主修萬世。學問，是看不完的戲。']));
    add(recruitNpc('qdh', 't_qiandaohan', ...arr(spot('tianyu', 'qdh')), { cond: () => f.ty_done, notYet: ['道聖閉目養神，似乎還不打算理會你。'],
      lines: ['三聖之一，道聖千道寒。', '四象歸一，道法自然。你這一路若需要人斷後，貧道願往。'], ask: '有勞道聖。' }));
    add(recruitNpc('mh', 't_minghuang', ...arr(spot('tianyu', 'mh')), { dir: 'w', lines: ['西嶽數理命皇。梵天命盤算盡天下事，卻算不出你這個「戲外人」。', '讓命盤親自量一量你。'], duel: { lv: 12 }, after: ['命盤轉了三圈，停在你身上。……好，本皇隨你走。'] }));
    if (!f.cleared) add(talker('tianh', 't_tianhuang', ...arr(spot('tianyu', 'tianh')), ['中嶽天皇。人稱「不敗」。', '你若贏了斷弦人，再來找本皇一戰。'], { title: '五皇最強' }));
    else add(recruitNpc('tianh', 't_tianhuang', ...arr(spot('tianyu', 'tianh')), { dir: 'w', lines: ['斷弦人也敗在你手上了。', '那就來吧——讓本皇看看，「不敗」二字還保不保得住。'], duel: { lv: 30, off: 4, with: ['t_guhuang', 't_dihuang'] }, after: ['……不敗，今日敗了。痛快。本皇隨你遊歷雙界。'] }));
    add(talker('guh', 't_guhuang', 45, 21, ['東嶽八世古皇。古皇朝的石磨，磨過多少英雄。']));
    add(talker('linh', 't_linhuang', 40, 30, ['北嶽鱗皇孤獨毒。毒蛇門，是我創的。屠百節那小子，學得不像。']));
    add(talker('dih', 't_dihuang', 20, 29, ['南嶽太陰地皇萬里疆。太陰門的掌力，靜如大地。']));
    add(talker('lzz', 't_longzhizun', 38, 13, ['龍族之首，龍之尊。純陽之體，不懼陰邪。', '一條龍那小子若被陰界抓了，我龍族自會出手——不過既然你在，就交給你吧。'], { title: '三尊之一' }));
  }
  if (map === 'yinjie') {
    add(recruitNpc('lwx', 't_lianwuxing', ...arr(spot('yinjie', 'lwx')), { dir: 'w',
      lines: ['噓——別出聲。我是臉無形，陰界七大先天之一……也是兩卷書埋在這裡的人。', '幽冥鈴在黑暗冥尊手上。你們要往深處走，我替你們帶路。'], ask: '有勞帶路。', after: ['易容之術，用在對的地方，才不枉此生。'] }));
    if (!f.yj1) add(foe('yj1', 'yinjie', 'f1', 't_zhiwangren', async (g) => g.fight({ enemies: [E('t_zhiwangren', lvAt(9)), E('t_shamo', lvAt(8, -1)), P('t_busichong', lvAt(7, -2))], field: 'cave' }), '八卦羅帳，已經張開了。'));
    if (!f.yj2) add(foe('yj2', 'yinjie', 'f2', 't_duzhoutoulu', async (g) => g.fight({ enemies: [E('t_duzhoutoulu', lvAt(10)), E('t_yinyangbian', lvAt(9)), E('t_zhibuquan', lvAt(9))], field: 'cave' }), '嘿嘿嘿……活人的味道。'));
    if (!f.yj3) add(foe('yj3', 'yinjie', 'f3', 't_youfuyeying', async (g) => g.fight({ enemies: [E('t_youfuyeying', lvAt(10, 1)), E('t_banjiezhizun', lvAt(10)), P('t_bazhuazhang', lvAt(9))], field: 'cave' }), '陰界主持在此，生人止步！'));
    if (!f.yj4) add(foe('yj4', 'yinjie', 'f4', 't_tubaijie', yinjieRescue, '魔蛇吞天——你們來得正好，拿你們跟一條龍一起餵蛇！'));
    if (!f.yj_done) add({ id: 'boss', key: 't_heianmingzun', ...xy(spot('yinjie', 'boss')), mark: '!', talk: yinjieBoss });
    add(chest('yj_a', ...arr(spot('yinjie', 'chest')), async () => { item('pill', 2); item('manual', 1); }));
  }
  if (map === 'moyu') {
    if (!has('p_yiyeshu')) add({ id: 'yys', key: 'p_yiyeshu', ...xy(spot('moyu', 'yys')), dir: 'w', mark: '!', talk: yiyeshuTalk });
    if (!has('p_yexiaochai')) add(recruitNpc('yxc', 'p_yexiaochai', ...arr(spot('moyu', 'yxc')), { dir: 'e', cond: () => f.my_done, notYet: ['……', '（葉小釵握著刀，一言不發。他在等鬼王棺。）'],
      lines: ['……', '……（葉小釵點了點頭）'], ask: '葉大俠，同行吧。', after: ['（葉小釵收刀入鞘，站到你身後。）'] }));
    if (!f.my1) add(foe('my1', 'moyu', 'f1', 'p_fuzhongshou', async (g) => g.fight({ enemies: [E('p_fuzhongshou', lvAt(13)), P('t_wuhu', lvAt(12)), P('t_moxie', lvAt(12))], field: 'cursed' }), '滅境三途判，判你們入魔！'));
    if (!f.my2) add(foe('my2', 'moyu', 'f2', 'p_guidi', async (g) => g.fight({ enemies: [E('p_guidi', lvAt(14)), E('p_yetuling', lvAt(13)), P('t_busichong', lvAt(12))], field: 'cursed' }), '第二魔域之主在此。搖魂鐘聲響起，你們的魂就是我的了。'));
    if (!f.my_done) add({ id: 'boss', key: 'p_guiwangguan', ...xy(spot('moyu', 'boss')), mark: '!', talk: moyuBoss });
  }
  if (map === 'beiwulin') {
    add(recruitNpc('lsk', 'p_luanshikuangdao', ...arr(spot('beiwulin', 'lsk')), { dir: 'e',
      lines: ['人狂刀更狂！亂世狂刀在此！', '你也要去至尊殿？好！一起殺進去——不過先讓我看看你的骨氣！'], duel: { lv: 11 }, after: ['哈！有骨氣！走，殺進至尊殿！'] }));
    add(recruitNpc('qlr', 'p_qiluren', ...arr(spot('beiwulin', 'qlr')), { dir: 'w',
      lines: ['羅網乾坤崎路人。北武林最近不太平。', '歐陽上智又在算計人了。你要對付他，我幫你一把。'], ask: '多謝崎前輩！' }));
    add(recruitNpc('btf', 'p_bantuofei', ...arr(spot('beiwulin', 'btf')), { cond: () => f.bw_done, notYet: ['（半駝廢縮在角落，像是在等什麼人。）'],
      lines: ['巧手神龍半駝廢，天虎八將之一。', '至尊殿的事，我都看見了。你們需要一個巧手的人。'], ask: '歡迎！' }));
    if (!f.bw1) add(foe('bw1', 'beiwulin', 'f1', 'p_feifangongzi', async (g) => g.fight({ enemies: [E('p_feifangongzi', lvAt(13)), E('p_taihuangjun', lvAt(13)), P('t_guantianying', lvAt(12))], field: 'fortress' }), '三教之子非凡公子，請了。無極殿的規矩：活人不出殿。'));
    if (!f.bw_done) add({ id: 'boss', key: 'p_ouyangshangzhi', ...xy(spot('beiwulin', 'boss')), mark: '!', talk: beiwulinBoss });
    add(talker('wh', 'p_wuhuang', ...arr(spot('beiwulin', 'wh')), ['集境之主武皇。這鈴，本皇不屑爭。', '但你若拿齊了六鈴，本皇倒想看看，你要怎麼用。']));
    add(talker('djwz', 'p_diwanggen', ...arr(spot('beiwulin', 'djwz')), ['有根族之主帝王根。千年參氣，養的是耐心。']));
  }
  if (map === 'changcheng') {
    if (!f.cc1) add(foe('cc1', 'changcheng', 'f1', 't_wuziran', async (g) => g.fight({ enemies: [E('t_wuziran', lvAt(17)), E('t_lanxia', lvAt(18)), E('t_sansetianluo', lvAt(17))], field: 'fortress' }), '號雨神鯉伍紫髯。長城的門，進得來，出不去。'));
    if (!f.cc2) add(foe('cc2', 'changcheng', 'f2', 't_biao', async (g) => g.fight({ enemies: [E('t_biao', lvAt(19, 1)), E('t_wuhu', lvAt(18)), E('t_wuhu', lvAt(18)), E('t_wuchijun', lvAt(18))], field: 'fortress' }), '……（末路狂人彪摘下墨鏡，一言不發地捏響了拳頭）'));
    if (!f.cc_done) add({ id: 'boss', key: 't_mokong', ...xy(spot('changcheng', 'boss')), mark: '!', talk: changchengBoss });
  }
  if (map === 'wuxiang') {
    if (!f.end) add({ id: 'boss', key: 'duanxian', ...xy(spot('wuxiang', 'boss')), mark: '!', talk: finalBoss });
    else add({ id: 'xb', key: 'xianbo', ...xy(spot('wuxiang', 'boss')), talk: async () => { await say('xianbo', '戲還沒散。去吧，{hero}，替師父多看幾場。'); } });
  }
  if (map === 'world') {
    // wandering black-string puppets
    if (f.ch1) {
      const pool = ['t_wuhu', 't_busichong', 't_yueyinfeng', 't_yuzhongxiao', 't_bazhuazhang', 't_moxie', 't_aisanqian', 't_yusanqian', 't_duzhoutoulu', 't_shamo', 'p_yetuling', 'p_fuzhongshou', 't_alanduo', 't_buxiangseng', 't_chuxiaoyu', 't_heimang', 't_lifanxingzhu', 't_sancaigong'];
      const seeds = [[60, 40], [60, 66], [44, 56], [30, 46], [44, 74], [74, 52], [98, 44], [98, 62], [104, 16], [40, 26], [114, 68], [98, 80], [66, 32], [26, 66]];
      seeds.forEach(([x, y], i) => {
        if (f['wf' + i] && f['wf' + i] > Date.now() - 1000 * 90) return;
        const key = pool[(i * 7 + (G.s.wins || 0)) % pool.length];
        add({ id: 'wf' + i, key, x, y, foe: true, tint: 'rgba(64,16,104,0.55)', talk: async (g, n) => {
          const lv = Math.max(1, avgLevel() - 1 + (i % 3));
          const others = [pool[(i * 3 + 5) % pool.length], pool[(i * 5 + 2) % pool.length]].slice(0, 1 + (lv > 6 ? 1 : 0));
          await g.fight({ enemies: [P(key, lv), ...others.map((k) => P(k, Math.max(1, lv - 1)))], field: ['field', 'forest'][i % 2] });
          f['wf' + i] = Date.now();
        } });
      });
    }
  }
  sideNpcs(g, map, add, f);
  // someone who has joined travels with you (or waits in reserve, reached from the menu), so they leave the map;
  // roaming black-string puppets wearing a member's face are foes and stay
  return L.filter((n) => n.foe || n.stay || !G.s.members[n.key]);
}
// ---------------------------------------------------------------- the wider world: new places, townsfolk
const TOWNSFOLK = {
  xipeng: [['v_granny', 'aunt2', 12, 26, ['今年的中秋月，特別圓。', '弦伯的戲，我看了一輩子囉。']], ['v_vendor', 'vend', 40, 25, ['燒番薯！熱騰騰的燒番薯！']]],
  dukou: [['v_boatman', 'pier', 63, 28, ['渡船一趟五文錢，過了河就是東邊。', '最近河上常漂來斷掉的戲偶，怪得很。']], ['v_scholar', 'qjx', 18, 31, ['聽說萬象城的書肆，有不少失傳的武學秘笈。']],
    ['v_maiden', 'kid', 22, 39, ['你是外地來的？渡口鎮的桂花糕最有名喔。']], ['v_guard', 'gate', 29, 43, ['入夜之後別亂走，最近不太平。']], ['v_ronin', 'sq', 36, 27, ['擂台上的一好漢？哼，總有一天我要打贏他。']]],
  wanxiang: [['v_scholar', 'c1', 0, 0, ['萬象城有三條街、十二座橋，書肆在城西北。', '書中自有黃金屋，可我只想要一本《穿雲指》。']],
    ['v_maiden', 'c2', 0, 0, ['那座大宅的主人是個富商，聽說跟疏樓西風有往來。']], ['v_vendor', 'c3', 0, 0, ['包子！菜包肉包，一個兩文！']],
    ['v_granny', 'c4', 0, 0, ['我家老頭子出門買酒，回來就不會說話了……眼睛像戲偶一樣。'], 1], ['v_ronin', 'c5', 0, 0, ['城東武館收徒，館主說誰能撐過三輪就送秘笈。']],
    ['v_monk', 'c6', 0, 0, ['阿彌陀佛。小僧從雲渡山下來化緣，佛劍師兄不太愛說話。']], ['v_boatman', 'c7', 0, 0, ['運河從北到南，船上什麼都載——除了傀儡。']],
    ['v_maiden', 'c8', 0, 0, ['南邊的傀儡坊，晚上會傳出敲木頭的聲音。']], ['v_guard', 'guard1', 0, 0, ['萬象城到了。進城莫惹事。']], ['v_guard', 'guard2', 0, 0, ['最近夜裡加了巡邏，說是城裡有人失蹤。']]],
  beiwulin: [['v_guard', 'g1', 24, 38, ['至尊殿重地，閒人勿近。']], ['v_guard', 'g2', 40, 38, ['……（侍衛目不斜視）']]],
  shulou: [['v_maiden', 'steward', 0, 0, ['疏樓西風，華麗無雙。主人在內院賞珠，請。']], ['v_guard', 'c1', 0, 0, ['龍首說了，不華麗的人，不准進內院。'], 0], ['v_maiden', 'c2', 0, 0, ['主人的珠扇值十座城，但他說「錢不是重點，華麗才是」。']]],
  yunlu: [['v_monk', 'monk1', 0, 0, ['施主請上香。雲渡山的鐘，一日敲一百零八下。']], ['v_monk', 'monk2', 0, 0, ['山路很長，一階一階走，心就靜了。']], ['v_granny', 'c1', 0, 0, ['我來替孫子求平安。聽說佛劍大師的佛牒能渡一切業。']]],
  huoran: [['v_ronin', 'c1', 0, 0, ['我在這片竹林迷路三天了……原來劍子先生一直在下棋。']]],
};
function townsfolk(map, add) {
  for (const [key, sp, x, y, ls, wander] of TOWNSFOLK[map] || []) {
    const s = MAPS()[map].spots[sp];
    const p = s && !(x || y) ? s : (x || y ? [x, y] : null);
    if (!p) continue;
    add({ id: 'tf_' + sp + key, key, x: p[0], y: p[1], dir: 's', wander: wander === 0 ? 0 : 2, talk: async () => { for (const l of ls) await say(key, l); } });
  }
}
const BOOKS1 = ['bk_liuyun', 'bk_kaishan', 'bk_huifeng', 'bk_feihuang', 'bk_jinzhong', 'bk_huichun'];
const BOOKS2 = ['bk_chuanyun', 'bk_tianluo', 'bk_shihou', 'bk_huanying', 'bk_boruo', 'bk_taiji'];

function sideNpcs(g, map, add, f) {
  townsfolk(map, add);
  const sp = (n) => spot(map, n);
  if (map === 'dukou') {
    add(talker('bookd', 'v_scholar', ...arr(sp('board')).map((v, i) => v + (i ? 0 : -3)), [], { talk: async (g) => { await say('v_scholar', '賣書賣書！入門武學，一本四百五十兩，學了就會！'); await shop(g, BOOKS1); } }));
  }
  if (map === 'wanxiang') {
    add({ id: 'magist', key: 'v_scholar', ...xy(sp('magist')), dir: 's', mark: (!f.wx1 || (f.kl_done && !f.wx_reward)) ? '!' : null, talk: wanxiangQuest });
    add({ id: 'book', key: 'v_scholar', ...xy(sp('book')), dir: 's', talk: async (g) => { await say('v_scholar', '萬象書肆，天下武學盡在此。進階的秘笈，一本一千五百兩。'); await shop(g, [...BOOKS2, ...BOOKS1]); } });
    add({ id: 'shopw', key: 'v_vendor', ...xy(sp('shopw')), dir: 's', talk: (g) => shop(g, ['herb', 'pill', 'qi', 'tea', 'revive']) });
    add({ id: 'innw', key: 'v_keeper', ...xy(sp('inn')), dir: 's', talk: inn });
    add(recruitNpc('mushao', 'p_mushao', ...arr(sp('mushao')), { cond: () => f.kl_done,
      notYet: ['呼呼呼，老人家正在研究城裡那些「不會說話的人」。', '他們身上都纏著一種紫色的絲……源頭在城南的傀儡坊。小朋友，你敢去嗎？'],
      lines: ['呼呼呼，絲影和木魁都被你收拾了？了不起。', '那些人身上的絲，老人家已經一根一根拔乾淨了。接下來……斷弦人是吧？算我一份。'], ask: '藥師，同行吧！', after: ['呼呼呼，走囉。記得幫老人家帶菸草。'] }));
    add(recruitNpc('yiqi', 'p_yiqi', ...arr(sp('yiqi')), { dir: 'e', lines: ['……', '你的劍，太吵了。拔出來，讓我聽聽它還能不能安靜。'], duel: { lv: 17, off: 2 },
      ask: '請劍宿指教！', lose: '心不靜，劍就不準。', after: ['……不錯。這一劍，送你。', '（意琦行隨手寫下一套劍訣）'] }));
    if (has('p_yiqi') && !f.gift_yiqi) { f.gift_yiqi = 1; item('bk_fenghou'); }
    add({ id: 'arts', key: 'v_ronin', ...xy(sp('arts')), dir: 'n', talk: async (g) => {
      await say('v_ronin', '萬象武館！撐過三輪對練，送你一本秘笈；之後每來一次都能練功。');
      const c = await choose(['下場對練', '算了']);
      if (c !== 0) return;
      const lv = avgLevel();
      const pool = ['t_wuhu', 't_busichong', 't_yueyinfeng', 't_yuzhongxiao', 't_bazhuazhang', 't_moxie', 't_sancaigong'];
      const r = await g.fight({ enemies: [0, 1, 2].map((i) => E(pool[(i + (f.dojo || 0)) % pool.length], lv + (i === 0 ? 1 : 0))), canLose: true, field: 'town', goldMul: 0.5 });
      if (r !== 'win') { await say('v_ronin', '再練練！'); return; }
      f.dojo = (f.dojo || 0) + 1;
      if (f.dojo === 3) { await say('v_ronin', '三輪都撐過了！館主的話算話。'); item('bk_taiji'); }
      else await say('v_ronin', `好身手！（已勝 ${f.dojo} 輪）`);
    } });
    add(talker('boatman', 'v_boatman', ...arr(sp('boatman')), ['運河通到城外的大河。客倌要搭船？今天水太急，不開船。']));
  }
  if (map === 'kuilei') {
    if (!f.kl1) add(foe('kl1', 'kuilei', 'f1', 't_wuhu', async (g) => g.fight({ enemies: [P('t_wuhu', lvAt(12)), P('t_moxie', lvAt(12)), P('t_busichong', lvAt(11)), P('t_yueyinfeng', lvAt(11))], field: 'cursed' }), '（幾具傀儡同時轉過頭來，眼眶裡是紫色的光）'));
    if (!f.kl2) add(foe('kl2', 'kuilei', 'f2', 't_bazhuazhang', async (g) => g.fight({ enemies: [P('t_bazhuazhang', lvAt(13)), P('t_yuzhongxiao', lvAt(12)), P('t_alanduo', lvAt(12))], field: 'cursed' }), '（傀儡的關節喀喀作響）'));
    if (!f.kl_mk) add(foe('kl_mk', 'kuilei', 'boss', 'o_mukui', async (g) => g.fight({ enemies: [E('o_mukui', lvAt(15, 2), { boss: true, hpMul: 1.6 }), P('t_wuhu', lvAt(13)), P('t_wuhu', lvAt(13))], field: 'cursed' }), '……木魁，守門。主人說，進來的，都做成傀儡。'));
    else if (!f.kl_done) add({ id: 'sy', key: 'o_siying', ...xy(sp('boss2')), dir: 's', mark: '!', talk: siyingBoss });
    add(chest('kl_a', ...arr(sp('chest')), async () => { item('bk_mingwang'); item('pill', 2); }));
  }
  if (map === 'shulou') {
    add(recruitNpc('longsu', 'p_longsu', ...arr(sp('longsu')), { lines: ['哈。又有人闖進疏樓西風。', '吾是疏樓龍宿。你的劍招不夠華麗，但眼神倒有幾分意思。', '接得下吾三招，吾便陪你走這一趟——順便看看那斷弦人有多不華麗。'],
      duel: { lv: 18, off: 2, field: 'temple' }, ask: '請龍首賜教！', lose: '不夠華麗。再來。', after: ['哈。好，吾便與你同行。', '這本《九霄雷動》，拿去，別弄髒了。'] }));
    if (has('p_longsu') && !f.gift_longsu) { f.gift_longsu = 1; item('bk_jiuxiao'); }
  }
  if (map === 'yunlu') {
    add(recruitNpc('fojian', 'p_fojian', ...arr(sp('fojian')), { lines: ['……', '你身上纏著業。不是你的業，是那些斷了弦的戲偶的業。', '佛牒渡業。你若撐得住，佛劍便隨你走一程。'],
      duel: { lv: 17, off: 2, field: 'temple' }, ask: '請大師賜教！', lose: '心未定。', after: ['……走吧。', '（佛劍分說取出一卷經文交給你）'] }));
    if (has('p_fojian') && !f.gift_fojian) { f.gift_fojian = 1; item('bk_wanfo'); }
    add(recruitNpc('yibu', 'p_yibu', ...arr(sp('yibu')), { cond: () => has('p_fojian'), notYet: ['阿彌陀佛。施主先去見佛劍吧，他在等一個能讓他開口的人。'],
      lines: ['佛劍願意隨你走，那吾也該下山了。', '眾生皆苦，戲偶亦然。讓吾為你們療傷吧。'], ask: '多謝聖者！', after: ['（一步蓮華將一卷《般若心經》交給你）'] }));
    if (has('p_yibu') && !f.gift_yibu) { f.gift_yibu = 1; item('bk_boruo'); }
  }
  if (map === 'huoran') {
    add(recruitNpc('jianzi', 'p_jianzi', ...arr(sp('jianzi')), { dir: 'w', lines: ['哎呀，有客人。正好這盤棋下不下去了。', '吾是劍子仙跡。你來找吾……是為了斷弦人吧？那就以劍代棋，下一盤。'],
      duel: { lv: 15, off: 1, field: 'forest' }, ask: '請劍子前輩指教！', lose: '哈，這步棋走急了。', after: ['好棋。吾陪你走。龍宿那傢伙若知道了，大概會很不高興。', '這套《幻影步》，你拿去練。'] }));
    if (has('p_jianzi') && !f.gift_jianzi) { f.gift_jianzi = 1; item('bk_huanying'); }
  }
}

async function wanxiangQuest(g) {
  const f = F();
  if (!f.wx1) {
    await say('v_scholar', '你是江湖人？太好了，萬象城需要幫手。', { title: '府衙師爺' });
    await say('v_scholar', '這個月城裡失蹤了十七個人。回來的那幾個，都像戲偶一樣，只會點頭、不會說話。');
    await say('v_scholar', '有人看見他們被一個戴半張面具的女人帶往城南的「傀儡坊」。府衙的捕快進去，一個也沒出來。');
    await say('hero', '戲偶……又是斷弦人的手筆嗎？我去看看。');
    f.wx1 = 1; G.s.flags.show_kuilei = 1;
    await narr('（世界地圖東南方的「傀儡坊」可以進入了）');
  } else if (f.kl_done && !f.wx_reward) {
    f.wx_reward = 1;
    await say('v_scholar', '失蹤的人都回來了！慕先生說，他們身上的絲線已經拔除乾淨。', { title: '府衙師爺' });
    await say('v_scholar', '府尊吩咐，這些謝禮請你一定收下。');
    gold(1500); item('bk_shihou');
  } else await say('v_scholar', f.kl_done ? '萬象城欠你一份人情。' : '傀儡坊在城南，過了河就是。千萬小心。', { title: '府衙師爺' });
}

async function siyingBoss(g) {
  const f = F();
  await say('o_siying', '木魁也倒了？呵……師父說得對，戲棚村的小戲童，比想像中難纏。', { title: '傀儡坊主' });
  await say('hero', '你把那些人怎麼了！');
  await say('o_siying', '我給他們穿了線。有線的人，就不會再迷惘，不會再痛——就像戲台上的偶。');
  await say('o_siying', '你也來當我的偶吧。');
  const r = await g.fight({ enemies: [E('o_siying', lvAt(16, 2), { boss: true, hpMul: 1.8 }), P('p_yetuling', lvAt(14)), P('t_moxie', lvAt(14))], field: 'cursed' });
  if (r !== 'win') return;
  await say('o_siying', '……線……斷了……師父，對不起……');
  await narr('絲影化作一團糾結的紫線，散落在地上。被操縱的人們，一個接一個醒了過來。');
  f.kl_done = 1;
  item('bk_qiansi');
}

const xy = (s) => ({ x: s[0], y: s[1] });
const arr = (s) => [s[0], s[1]];
function foe(flag, map, sp, key, fight, line) {
  const s = spot(map, sp);
  return { id: flag, key, x: s[0], y: s[1], dir: 's', mark: '!', talk: async (g) => {
    await say(key, line);
    const c = await choose(['迎戰！', '先退一步']);
    if (c !== 0) return;
    const r = await fight(g);
    if (r === 'win') F()[flag] = 1;
  } };
}

// ---------------------------------------------------------------- 藏神秘 (hints)
async function zsmTalk(g) {
  F().met_t_zangshenmi2 = 1;
  const c = await choose(['問情報（10 兩）', '請藏神秘同行', '沒事'], { title: '藏神秘：一句一兩，童叟無欺。' });
  if (c === 0) {
    if (G.s.gold < 10) { await say('t_zangshenmi2', '沒錢？那我就只說一句：去賺錢。'); return; }
    G.s.gold -= 10;
    const tips = objectives(g);
    await say('t_zangshenmi2', tips[0] || '你已經什麼都知道了，還問我做什麼？');
    const extra = [
      '從敵人背後出手，傷害多四成。站到他身邊的同伴，還有機會跟著「合擊」。',
      '戰鬥時速度快的人先動。上面那排小人像，就是出手的順序。',
      '絕招威力大，但用過要等三回合。內力不夠的時候，「待機」可以減三成傷害。',
      '擂台的一好漢，打贏了每次都有賞銀。功夫不夠就去那裡練。',
      '天下沒有白吃的午餐——但碼頭那個董爺，給夠錢就肯跟你走。',
      '世界地圖上那些紫黑色的傀儡會追人。等級不夠的時候，繞路走。',
    ];
    await say('t_zangshenmi2', '再附送一句：' + extra[Math.floor(Math.random() * extra.length)]);
  } else if (c === 1) {
    if (has('t_zangshenmi2')) { await say('t_zangshenmi2', '我已經在你隊伍裡了，記得付薪水。'); return; }
    if (bells() < 3) { await say('t_zangshenmi2', '跟你走？太危險了。等你拿到三枚鈴，我再考慮考慮。'); return; }
    await say('t_zangshenmi2', '三枚鈴了？好吧，跟著你，情報才會最新。不過打架的事——我負責在後面喊加油。');
    await recruit('t_zangshenmi2');
  }
}

// ---------------------------------------------------------------- 擂台
async function leitai(g) {
  const f = F();
  f.met_t_yihaohan2 = 1;
  if (!f.lt1) {
    await say('t_yihaohan2', '拜過百師的一好漢，在這擂台當台主！', { title: '十三墳墓看守人' });
    await say('t_yihaohan2', '要上台嗎？贏了有賞銀。第一次贏我的人——我一好漢就跟他走！');
  }
  const c = await choose(['上台比武（與台主過招）', '挑戰江湖好手（隨機對手）', '不了']);
  if (c === 2) return;
  if (c === 0) {
    const lv = has('t_yihaohan2') ? avgLevel() : Math.max(3, avgLevel());
    const r = await g.fight({ enemies: [E('t_yihaohan2', lv), ...(lv > 5 ? [E('t_alanduo', lv - 1)] : [])], canLose: true, field: 'town', goldMul: 1.5 });
    if (r === 'win' && !f.lt1) { f.lt1 = 1; await say('t_yihaohan2', '哈哈，輸得心服口服！說好的，我跟你走！'); await recruit('t_yihaohan2'); }
    else if (r !== 'win') await say('t_yihaohan2', '再練練！擂台天天開！');
  } else {
    const pool = ['t_alanduo', 't_buxiangseng', 't_chuxiaoyu', 't_xiaotianzhen', 't_heimang', 't_qiubayue', 't_sancaigong', 't_lifanxingzhu', 'p_jinshengyijian', 'p_yijianwansheng', 't_dengjian', 't_kehun', 't_mangsanshao', 't_huazhongren', 't_yujiaorong', 't_miaoping', 'p_xuanzhenjun', 'p_qingyangzi'];
    const a = pool[Math.floor(Math.random() * pool.length)];
    let b = pool[Math.floor(Math.random() * pool.length)]; if (b === a) b = pool[(pool.indexOf(a) + 3) % pool.length];
    const lv = avgLevel() + 1;
    await say(a, `${charName(a)}，來會會你！`);
    const r = await g.fight({ enemies: [E(a, lv), E(b, lv)], canLose: true, field: 'town', goldMul: 2 });
    G.s.flags['met_' + a] = 1; G.s.flags['met_' + b] = 1;
    if (r === 'win' && !has(a) && Math.random() < 0.5) {
      await say(a, '好身手！擂台打完了也沒事做……我跟你們走吧？');
      const c2 = await choose([`讓${charName(a)}同行`, '婉拒']);
      if (c2 === 0) await recruit(a);
    }
  }
}

// ---------------------------------------------------------------- 琉璃仙境
async function suTalk(g) {
  const f = F();
  f.met_p_suhuanzhen = 1;
  if (!f.su1) {
    f.su1 = 1;
    await say('p_suhuanzhen', '清香白蓮，素還真。少俠遠道而來，請坐。', { title: '清香白蓮' });
    await say('p_suhuanzhen', '你的身上……有戲台的味道。素某若沒猜錯，你是從「看戲的那一邊」來的人。');
    await say('hero', '素前輩知道戲魂鈴的事？');
    await say('p_suhuanzhen', '戲魂鈴，原是戲神的一口鈴。鈴響，戲開；鈴碎，戲散。六片碎鈴，各自落在江湖執念最深之處。');
    await say('p_suhuanzhen', '有人想藉六鈴改寫兩界的劇本。那人身上纏著黑弦，面上一張裂開的白面具。');
    await say('hero', '斷弦人……他把我師父帶走了！');
    await say('p_suhuanzhen', '……少俠，執念最深之處，未必只在敵人身上。拿到第三枚鈴之後，再來找素某吧。');
    return;
  }
  if (has('p_suhuanzhen')) { await say('p_suhuanzhen', '少俠，素某在此。'); return; }
  if (bells() < 3) { await say('p_suhuanzhen', `目前你有 ${bells()} 枚鈴。第三枚到手之時，素某自當同行。`); return; }
  await say('p_suhuanzhen', '三枚鈴同響，素某聽見了。這齣戲，素某也想看到最後。');
  await say('p_suhuanzhen', '素還真，願與少俠同行。');
  await recruit('p_suhuanzhen');
}

// ---------------------------------------------------------------- 狂人台
async function hbTalk(g) {
  const f = F();
  f.met_p_heibailangjun = 1;
  await say('p_heibailangjun', '哈哈哈哈哈！來的是什麼人？素還真的人？還是一頁書的人？', { title: '中原第一狂人' });
  await say('hero', '我是來拿流光鈴的。');
  await say('p_heibailangjun', '流光鈴？這種東西，黑白郎君不稀罕！但我稀罕的是——強者！');
  await say('p_heibailangjun', '打贏我，鈴拿去。打輸了，哈哈，你就在台下聽我笑一整年！');
  const c = await choose(['迎戰黑白郎君！', '先準備一下']);
  if (c !== 0) return;
  const r = await g.fight({ enemies: [E('p_heibailangjun', lvAt(7, 0), { boss: 1, hpMul: 0.75, weak: 0.85 }), P('t_yuzhongxiao', lvAt(5, -2), { weak: 0.85 }), P('t_yueyinfeng', lvAt(5, -2), { weak: 0.85 })], field: 'field', winOnBoss: true,
    onDown: async (b, u) => { if (u.key === 'p_heibailangjun') await say('p_heibailangjun', '哈哈哈……痛快！痛快！'); } });
  if (r !== 'win') return;
  f.hb_done = 1;
  await say('p_heibailangjun', '黑白郎君南宮恨，不受人恩惠！這鈴是你贏去的——不是我給的！');
  await say('p_heibailangjun', '小子，記住，下次見面，我還要再打一場！哈哈哈哈！');
  await getBell('liuguang');
}

// ---------------------------------------------------------------- 天宇山
async function tianyuTalk(g) {
  const f = F();
  f.met_t_liangjuanshu = 1;
  if (f.ty_done) {
    await say('t_liangjuanshu', '紅雲鈴交給你了。山上的事，有師父與三聖在。', { title: '紅雲驕子' });
    await say('t_liangjuanshu', '談文論武道玄機——兩卷書，也想看看外面的戲。少年，帶我一程如何？');
    const c = await choose(['兩卷書前輩，請！', '下次吧']);
    if (c === 0) await recruit('t_liangjuanshu');
    return;
  }
  await say('t_liangjuanshu', '來得正是時候！時空長城的人攻上山了，紅雲鈴就在我手上。', { title: '紅雲驕子' });
  await say('t_liangjuanshu', '少年，助我一臂之力！');
  const r = await g.fight({
    guests: [{ key: 't_liangjuanshu', lv: lvAt(8, 2) }],
    enemies: [E('t_sansetianluo', lvAt(7, 2), { boss: 1 }), E('t_wuhu', lvAt(6)), E('t_wuhu', lvAt(6)), P('t_guantianying', lvAt(5))], field: 'temple',
    intro: async () => { await say('t_sansetianluo', '兩卷書，五色雲彩今天只剩一色——就是我三色天羅！'); },
  });
  if (r !== 'win') return;
  f.ty_done = 1;
  await say('t_liangjuanshu', '好身手！這紅雲鈴，就交給你了。');
  await getBell('hongyun');
  await say('t_liangjuanshu', '我兒殘心、徒兒慧蓮與冠天，都在山上。他們若願意，就讓他們跟你下山歷練。');
}

// ---------------------------------------------------------------- 陰界
async function yinjieRescue(g) {
  const r = await g.fight({ enemies: [E('t_tubaijie', lvAt(11, 1), { boss: 1 }), E('t_zhiwangren', lvAt(10)), P('t_aisanqian', lvAt(9))], field: 'cave', winOnBoss: true });
  if (r === 'win') {
    await narr('牢籠的鎖鏈斷了。一條龍揉著手腕走了出來：「謝了！我先回天宇山報平安，回頭找我！」');
    F().yj_done_rescue = 1;
  }
  return r;
}
async function yinjieBoss(g) {
  const f = F();
  if (!(f.yj1 && f.yj2 && f.yj3)) { await say('t_heianmingzun', '先過了七大先天這一關，再來見本尊。'); return; }
  await say('t_heianmingzun', '陰界之首，黑暗冥尊。幽冥鈴，正好用來喚醒冥界。', { title: '三尊之一' });
  if (has('t_lianwuxing')) await say('t_lianwuxing', '冥尊，你身邊的臉，從來就不是你的人。');
  const c = await choose(['奪回幽冥鈴！', '先退一步']);
  if (c !== 0) return;
  const r = await g.fight({ enemies: [E('t_heianmingzun', lvAt(11, 2), { boss: 1 }), E('t_wufangjun', lvAt(10)), E('t_banyemingdao', lvAt(10)), P('t_zhibuquan', lvAt(9))], field: 'cave', winOnBoss: true });
  if (r !== 'win') return;
  f.yj_done = 1;
  await say('t_heianmingzun', '……冥界降臨，竟敗在一個戲童手上……');
  await getBell('youming');
}

// ---------------------------------------------------------------- 魔域
async function yiyeshuTalk(g) {
  await say('p_yiyeshu', '世事如棋，乾坤莫測，笑盡英雄啊——', { title: '百世經綸' });
  await say('p_yiyeshu', '吾乃一頁書。鬼王棺與萬魔天指聯手，欲以鬼王鈴開魔界之門。此事，吾不能坐視。');
  const c = await choose(['請前輩同行！', '……']);
  if (c !== 0) return;
  await recruit('p_yiyeshu');
}
async function moyuBoss(g) {
  const f = F();
  if (!(f.my1 && f.my2)) { await say('p_guiwangguan', '先把門口的嘍囉收拾乾淨，再來與本鬼王說話。'); return; }
  await say('p_guiwangguan', '本鬼王，地獄鬼王棺。棺中藏天地，拂塵掃人間。', { title: '地獄鬼王棺' });
  await say('p_wanmotianzhi', '萬魔天指在此。鬼王，這鈴，是我們邪靈的。');
  await say('p_guiwangguan', '哼。先把這些不知死活的人收進棺裡，再說誰的。');
  const c = await choose(['一起上！', '先退一步']);
  if (c !== 0) return;
  const r = await g.fight({ enemies: [E('p_guiwangguan', lvAt(14, 2), { boss: 1 }), E('p_wanmotianzhi', lvAt(14, 1), { boss: 1, hpMul: 0.6 }), P('p_guidi', lvAt(12))], field: 'cursed' });
  if (r !== 'win') return;
  f.my_done = 1;
  await say('p_guiwangguan', '……天地歸吾……竟……歸不了……');
  await getBell('guiwang');
  if (!has('p_yiyeshu')) await say('p_yiyeshu', '善哉。少俠，吾在此等你。');
}

// ---------------------------------------------------------------- 北武林
async function beiwulinBoss(g) {
  const f = F();
  if (!f.bw1) { await say('p_ouyangshangzhi', '非凡公子還沒倒下，你們連殿門都進不來。'); return; }
  await say('p_ouyangshangzhi', '號世令主歐陽上智。武典鈴，配得上至尊令。', { title: '第一任武林至尊' });
  await say('p_tiancanwuzu', '四殘之首天殘武祖！今日，北武林只能有一個霸主！');
  const c = await choose(['奪回武典鈴！', '先退一步']);
  if (c !== 0) return;
  const r = await g.fight({ enemies: [E('p_ouyangshangzhi', lvAt(13, 2), { boss: 1 }), E('p_tiancanwuzu', lvAt(13, 2), { boss: 1, hpMul: 0.6 }), P('t_wuchijun', lvAt(11))], field: 'fortress' });
  if (r !== 'win') return;
  f.bw_done = 1;
  await say('p_ouyangshangzhi', '……智者千慮，必有一失。');
  await getBell('wudian');
}

// ---------------------------------------------------------------- 時空長城
async function changchengBoss(g) {
  const f = F();
  if (!(f.cc1 && f.cc2)) { await say('t_mokong', '連我的五虎都打不過，還想見城主？'); return; }
  await say('t_mokong', '時空長城城主，魔空。萬幻魔體，鳳凰浴火——你們想看哪一招？', { title: '時空長城城主' });
  const c = await choose(['兩招都接！', '先退一步']);
  if (c !== 0) return;
  let r = await g.fight({ enemies: [E('t_mokong', lvAt(19, 3), { boss: 1 }), E('t_lanxia', lvAt(18)), P('t_guantianying', lvAt(17))], field: 'fortress', winOnBoss: true });
  if (r !== 'win') return;
  await say('t_mokong', '……城主之位……');
  await narr('城樓上傳來一陣淒厲的悲鳴——「啊嗚——」。真正的長城首腦現身了。');
  await say('t_shanchuanzhifu', '黑反天，山川之父。魔空不過是替我守門的。長城鈴，在我的鬼叉上。', { title: '時空長城真正首腦' });
  r = await g.fight({ enemies: [E('t_shanchuanzhifu', lvAt(20, 4), { boss: 2 }), E('t_wuziran', lvAt(18))], field: 'fortress', winOnBoss: true, music: 'final' });
  if (r !== 'win') return;
  f.cc_done = 1;
  await getBell('changcheng');
}

// ---------------------------------------------------------------- finale
async function finalCall(g) {
  const f = F();
  await say('t_zangshenmi2', '六枚鈴都到手了？好，好！這次的情報，我藏神秘不收錢——');
  await say('t_zangshenmi2', '雙界正中央，憑空長出一座戲台，叫「無相戲台」。斷弦人就在上面。');
  await say('t_zangshenmi2', '少年仔……那個人，聽說手上套著一尊小戲偶。你自己小心。');
  f.final_open = 1; f.show_wuxiang = 1;
  await banner('無相戲台 出現', '世界地圖正中央', 2000);
}
async function finalBoss(g) {
  const f = F();
  await say('duanxian', '你來了。六枚鈴，也帶來了。', { title: '無相戲主' });
  await say('hero', '把師父還來！');
  await say('duanxian', '……還？{hero}，你還認不出來嗎？');
  await narr('斷弦人抬起右手。手上，套著一尊褪了色的小戲偶——那是弦伯從不離身的那一尊。');
  await say('hero', '……師父？');
  await say('duanxian', '七十年了。台下的人一年比一年少。戲偶一尊一尊收進箱子，再也沒拿出來過。');
  await say('duanxian', '我在這個世界裡，他們都是活的。素還真會笑，黑白郎君會吼。只要剪斷那條連著外面的弦，戲就永遠不會散。');
  await say('hero', '可是師父，你教過我——戲偶有魂，是因為有人看。把戲關起來，就沒有人看了啊！');
  await say('duanxian', '……那就讓我看看，你這一路看了些什麼。');
  const c = await choose(['師父，得罪了！', '先退一步，準備一下']);
  if (c !== 0) return;
  let r = await g.fight({ enemies: [P('t_guantianying', lvAt(22)), P('t_wuchijun', lvAt(22)), P('t_yueyinfeng', lvAt(21)), P('t_bazhuazhang', lvAt(21)), P('t_yuzhongxiao', lvAt(21)), P('t_busichong', lvAt(21))], field: 'stage',
    intro: async () => { await say('duanxian', '六大罪人的傀儡，就是第一幕。'); } });
  if (r !== 'win') return;
  await say('duanxian', '第二幕——落幕。');
  let joined = false;
  r = await g.fight({ final: true, enemies: [E('duanxian', lvAt(24, 4), { boss: 2, hpMul: 1.15, name: '斷弦人' }), P('p_heibailangjun', lvAt(21)), P('t_mokong', lvAt(21))], field: 'stage', winOnBoss: true,
    onTurn: async (b, u) => {
      const boss = b.units.find((x) => x.key === 'duanxian');
      if (!joined && boss && boss.hp < boss.st.hp * 0.55) {
        joined = true;
        await say('p_heibailangjun', '哈哈哈哈哈！誰准你用黑白郎君的樣子當傀儡！', { title: '中原第一狂人' });
        await say('p_heibailangjun', '小子，我說過還要再打一場——在那之前，誰都不准把你打倒！');
        const pup = b.units.find((x) => x.key === 'p_heibailangjun' && x.side === 'enemy' && x.alive);
        if (pup) { pup.alive = false; pup.anim = 'death'; pup.dead = 0.001; }
        b.addGuest('p_heibailangjun', avgLevel() + 3);
      }
    } });
  if (r !== 'win') return;
  f.end = 1;
  await ending(g);
}
async function ending(g) {
  music('ending');
  sfx('bell');
  await narr('白瓷面具裂成兩半，落在戲台上。黑色的絲線一條一條鬆開，化成灰。');
  await say('xianbo', '……{hero}。師父……老糊塗了。');
  await say('xianbo', '戲偶有魂，是因為有人看。這句話，還是師父教你的。結果師父自己忘了。');
  await say('hero', '師父，回去吧。我們回戲棚村，重新開鑼。這次，我來幫你敲。');
  await narr('六枚戲魂鈴從{hero}懷中飛起，在空中合成一口完整的鈴。');
  await narr('鈴聲響起。苦境與天宇，像兩片翅膀，輕輕地分開了。');
  await say('p_suhuanzhen', '少俠，此去一別，後會有期。若台下有你，素某便會在台上。');
  await say('t_liangjuanshu', '談文論武道玄機。少年，記得常來看戲。');
  await say('p_heibailangjun', '哈哈哈哈！下次見面，再打一場！');
  await fade(true, 1200);
  await narr('——戲棚村。中秋夜。');
  await narr('老戲台的燈籠全亮了。台下坐滿了人：老人、孩子，還有幾個拿著手機錄影的年輕人。');
  await narr('鑼聲一響，弦伯的戲偶在台上活了過來。後台，{hero}敲著鑼，笑得合不攏嘴。');
  await fade(false, 800);
  await banner('掌中江湖・雙界戲緣', '完', 3200);
  await narr('感謝遊玩。這是一部非官方同人作品：霹靂布袋戲人物屬霹靂國際多媒體（黃強華・黃文擇），天宇布袋戲人物屬天宇布袋戲（黃文耀）。');
  await narr('（通關後可繼續自由遊歷：擂台、招募與江湖人物誌都還在。）');
  F().cleared = 1;
}

// ---------------------------------------------------------------- hooks
export async function onEnter(g, map) {
  const f = F();
  if (map === 'dukou' && f.pro_done && !f.dk) await dukouArrive(g);
  if (map === 'liuli' && !f.liuli_in) { f.liuli_in = 1; await narr('琉璃仙境。桃花滿地，湖面平得像一面鏡子。'); }
  if (map === 'tianyu' && !f.ty_in) { f.ty_in = 1; await narr('天宇山。山道上滿是打鬥的痕跡，遠處傳來兵刃交擊之聲。'); }
  if (map === 'yinjie' && !f.yj_in) { f.yj_in = 1; await narr('陰界幽谷。陰風從地縫裡吹上來，四處是墳頭與黑霧。'); }
  if (map === 'moyu' && !f.my_in) { f.my_in = 1; await narr('魔域。枯樹像伸向天空的手，地面裂縫透著紅光。'); }
  if (map === 'changcheng' && !f.cc_in) { f.cc_in = 1; await narr('時空長城。城牆黑得看不見盡頭，城樓上飄著長城的戰旗。'); }
  if (map === 'wanxiang' && !f.wan_in) { f.wan_in = 1; await narr('萬象城。運河穿城而過，十二座石橋，街上人聲鼎沸——卻有不少人眼神空洞。'); }
  if (map === 'shulou' && !f.sl_in) { f.sl_in = 1; await narr('疏樓西風。連門口的石獅都鑲著珍珠。'); }
  if (map === 'yunlu' && !f.yl_in) { f.yl_in = 1; await narr('雲渡山。石階一路通進雲裡，山頂傳來鐘聲。'); }
  if (map === 'huoran' && !f.hr_in) { f.hr_in = 1; await narr('豁然之境。竹林深處，傳來落子的聲音。'); }
  if (map === 'kuilei' && !f.kl_in) { f.kl_in = 1; await narr('傀儡坊。滿地斷線，空氣裡有木屑和血的味道。'); }
  if (map === 'wuxiang' && !f.wx_in) { f.wx_in = 1; await narr('無相戲台。台上沒有燈，只有千萬條垂下來的黑色絲線，在風中輕輕擺動。'); }
}
// returns an async function to run as a script when stepping on (x, y) sets something off, else null
export function onStep(g, map, x, y) { return null; }
export function canEnter(g, id) {
  const f = F();
  if (!f.ch1 && id !== 'xipeng' && id !== 'dukou') return '（先去渡口鎮看看吧。）';
  if (id === 'changcheng' && !f.cc_open) return '時空長城的城門緊閉，城牆高得望不見頂。（需要四枚戲魂鈴）';
  if (id === 'xipeng' && f.pro_done && !f.cleared) return '戲棚村的方向，只剩下一片白霧。現在回不去。';
  if (id === 'kuilei' && !f.wx1) return '一座荒廢的作坊，門上纏滿了紫色的線。（萬象城的人或許知道些什麼）';
  return true;
}
export function musicFor(map) {
  if (map === 'xipeng' && F().pro_dark && !F().pro_done) return 'prologue';
  return null;
}
export function objectives(g) {
  const f = F(), out = [];
  if (!f.pro_done) return ['跟戲棚村的人打招呼，然後回去找弦伯。'];
  if (!f.ch1) return ['在渡口鎮醒來。'];
  if (f.cleared) return ['戲已落幕。可以繼續在雙界遊歷、招募與練功。'];
  if (f.all_bells && !f.final_open) return ['六鈴到齊。回渡口鎮找藏神秘。'];
  if (f.final_open) return ['前往世界地圖中央的「無相戲台」，面對斷弦人。'];
  if (!f.su1) out.push('去西邊的琉璃仙境拜訪素還真。');
  if (!f.hb_done) out.push('西南「狂人台」：從黑白郎君手上贏回流光鈴。');
  if (!f.ty_done) out.push('東邊「天宇山」：幫兩卷書擊退時空長城，守住紅雲鈴。');
  if (!f.yj_done) out.push('東南「陰界幽谷」：擊敗七大先天與黑暗冥尊，奪回幽冥鈴。');
  if (!f.my_done) out.push('西北「魔域」：擊敗鬼王棺與萬魔天指，奪回鬼王鈴。');
  if (!f.bw_done) out.push('北方「北武林」：擊敗歐陽上智與天殘武祖，奪回武典鈴。');
  if (!f.cc_done) out.push(f.cc_open ? '東北「時空長城」：城門已開，奪回長城鈴。' : '東北「時空長城」：集滿四枚鈴，城門才會打開。');
  if (f.su1 && bells() >= 3 && !has('p_suhuanzhen')) out.push('琉璃仙境：素還真願意同行了。');
  if (!f.wx1) out.push('（支線）東邊的「萬象城」似乎出了怪事。');
  else if (!f.kl_done) out.push('（支線）萬象城南的「傀儡坊」：救出失蹤的人。');
  else if (!f.wx_reward) out.push('（支線）回萬象城府衙覆命。');
  const masters = [['p_jianzi', '豁然之境・劍子仙跡'], ['p_longsu', '疏樓西風・疏樓龍宿'], ['p_fojian', '雲渡山・佛劍分說'], ['p_yiqi', '萬象城酒肆・意琦行']].filter(([k]) => !has(k));
  if (masters.length) out.push('（支線）拜訪高人：' + masters.map((m) => m[1]).join('、'));
  return out;
}
