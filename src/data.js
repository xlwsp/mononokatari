// ゲームの数値。妖怪は「ユニット性能仕様書」（2026-12-01、DESIGN.md 0-3）の Lv.1 の数字をそのまま書いている。
// 射程・範囲・距離は仕様書の数字 × DIST（px）、移動速度は × SPEED（px/秒）で画面に合わせる。
// cost: 消費妖力（1〜7のかんたんな数。2026-12-07 に100単位からかえた）/ hp / atk: 1回のダメージ / rate: 攻撃間隔(秒) / range: 射程 / speed: 移動速度
// air: 空中型 / reach: 'melee' 近接・'mid' 中距離・'far' 遠隔（地上の近接は空の敵に届かない）
// form: 'single' 単体・'area' 範囲（radius）・'multi' 複数（targets 体まで）/ hits: 連撃の回数
// evo: 進化先（バトルの外で進化。強くなるぶん、使う妖力は +EVO_EXTRA_COST）/ abil: 特殊能力（Unit.js で処理）

export const TITLE = 'モノノカタリ';
export const SUBTITLE = '-天下統一-';
export const DIST = 0.6;
export const SPEED = 1.5;
export const UNIT_SIZE = 0.75; // 絵の大きさの倍率（マップに対して小さめに）
export const ENEMY_SPEED = 0.8; // 百鬼夜行の速さの倍率

const G = { air: false };
const A = { air: true };
export const UNITS = {
  // ---- 近接 ----
  kohaku: { no: 1, name: 'コハク', ...G, reach: 'melee', form: 'single', cost: 3, hp: 800, atk: 80, hits: 3, rate: 1.8, range: 90, speed: 22, evo: 'siranui', abil: { kbChance: 0.25, kbDist: 80 }, note: '炎脚3連撃' },
  siranui: { no: 2, name: 'シラヌイ', ...G, reach: 'melee', form: 'single', cost: 3, hp: 1200, atk: 90, hits: 5, rate: 1.6, range: 100, speed: 26, abil: { kbChance: 0.4, kbDist: 120, finalRadius: 60 }, note: '炎脚5連撃' },
  hakua: { no: 3, name: 'ハクア', ...G, reach: 'melee', form: 'area', radius: 70, cost: 4, hp: 1400, atk: 220, rate: 2.2, range: 110, speed: 12, evo: 'hakuouga', abil: { slow: 0.3, debuffTime: 3 }, note: '範囲・敵を遅く' },
  hakuouga: { no: 4, name: 'ハクオウガ', ...G, reach: 'melee', form: 'area', radius: 100, cost: 4, hp: 2200, atk: 360, rate: 2.0, range: 125, speed: 14, abil: { slow: 0.45, atkDown: 0.15, debuffTime: 4 }, note: '範囲・遅く＋弱く' },
  komori: { no: 5, name: 'コモリ', ...G, reach: 'melee', form: 'single', cost: 6, hp: 4500, atk: 70, rate: 3.5, range: 75, speed: 4, evo: 'morigarudo', abil: { guard: 0.2 }, note: 'タンク・軽減20%' },
  morigarudo: { no: 6, name: 'モリガルド', ...G, reach: 'melee', form: 'single', cost: 6, hp: 7500, atk: 100, rate: 3.5, range: 85, speed: 4, abil: { guard: 0.35, lastStand: { at: 0.3, guard: 0.65, time: 5 } }, note: 'タンク・絶対防御' },
  kodama: { no: 7, name: 'コダマ', ...G, reach: 'melee', form: 'single', cost: 3, hp: 600, atk: 300, rate: 1.4, range: 85, speed: 20, evo: 'nekomata', abil: { crit: 0.2, critMul: 2 }, note: '会心・高火力' },
  nekomata: { no: 8, name: 'ネコマタ', ...G, reach: 'melee', form: 'single', cost: 3, hp: 850, atk: 480, rate: 1.2, range: 95, speed: 24, abil: { crit: 0.3, critMul: 2.5, evade: 0.15 }, note: '会心・見切り' },
  // ---- 中距離 ----
  gekomaru: { no: 9, name: 'ゲコマル', ...G, reach: 'mid', form: 'single', cost: 4, hp: 1300, atk: 320, rate: 2.8, range: 230, speed: 10, evo: 'gamaberuga', abil: { killHeal: 250 }, note: '倒すと回復' },
  gamaberuga: { no: 10, name: 'ガマベルガ', ...G, reach: 'mid', form: 'single', cost: 4, hp: 1900, atk: 480, rate: 2.5, range: 270, speed: 11, abil: { killHeal: 500, shieldMax: 400 }, note: '回復→シールド' },
  sinonome: { no: 11, name: 'シノノメ', ...G, reach: 'mid', form: 'single', cost: 6, hp: 1000, atk: 100, rate: 6, range: 280, speed: 9, evo: 'kagurajika', abil: { seed: { hps: 60, time: 5, r: 130 }, revive: { chance: 0.3, hp: 300 } }, note: '回復・蘇生' },
  kagurajika: { no: 12, name: 'カグラジカ', ...G, reach: 'mid', form: 'single', cost: 6, hp: 1500, atk: 150, rate: 5, range: 300, speed: 10, abil: { seed: { hps: 110, time: 6, r: 180 }, revive: { chance: 0.6, hp: 750, pulse: 300, pulseR: 180 } }, note: '大回復・蘇生' },
  kuroro: { no: 13, name: 'クロロ', ...A, reach: 'mid', form: 'multi', targets: 3, cost: 4, hp: 750, atk: 180, rate: 2.5, range: 260, speed: 18, evo: 'yatagarasu', abil: { dropMul: 1.5 }, note: '空・3体攻撃' },
  yatagarasu: { no: 14, name: 'ヤタガラス', ...A, reach: 'mid', form: 'multi', targets: 5, cost: 4, hp: 1100, atk: 280, rate: 2.2, range: 300, speed: 22, abil: { dropMul: 2, pull: 25 }, note: '空・5体攻撃' },
  tomosibi: { no: 15, name: 'トモシビ', ...A, reach: 'mid', form: 'area', radius: 75, cost: 5, hp: 650, atk: 350, rate: 3, range: 250, speed: 8, evo: 'magaribi', abil: { revenge: 2100 }, note: '空・爆発・怨炎' },
  magaribi: { no: 16, name: 'マガリビ', ...A, reach: 'mid', form: 'area', radius: 110, cost: 5, hp: 950, atk: 550, rate: 2.8, range: 280, speed: 10, abil: { revenge: 4950, burn: { dps: 100, time: 3 } }, note: '空・炎上・怨炎' },
  rangyo: { no: 17, name: 'ランギョ', ...A, reach: 'mid', form: 'single', cost: 3, hp: 850, atk: 120, rate: 2, range: 290, speed: 10, evo: 'ryuuran', abil: { grow: { every: 10, add: 60, max: 5 } }, note: '空・時間で成長' },
  ryuuran: { no: 18, name: 'リュウラン', ...A, reach: 'mid', form: 'single', cost: 3, hp: 1300, atk: 180, rate: 1.8, range: 320, speed: 12, abil: { grow: { every: 8, add: 100, max: 5, radius: 80 } }, note: '空・成長→範囲' },
  // ---- 遠隔 ----
  maimai: { no: 19, name: 'マイマイ', ...G, reach: 'far', form: 'single', cost: 7, hp: 1800, atk: 450, rate: 4, range: 450, speed: 3, evo: 'mokuryuu', abil: { regen: 30, vsBoss: 1.5 }, note: '再生・ボス特攻' },
  mokuryuu: { no: 20, name: 'モクリュウ', ...G, reach: 'far', form: 'single', cost: 7, hp: 2800, atk: 700, rate: 3.8, range: 500, speed: 4, abil: { regen: 70, vsBoss: 2, bossGuard: 0.2 }, note: '再生・ボス特攻' },
  suzune: { no: 21, name: 'スズネ', ...A, reach: 'far', form: 'single', cost: 2, hp: 400, atk: 150, rate: 1.8, range: 380, speed: 35, evo: 'suzurion', abil: { first: 1.5 }, note: '空・速い・先制' },
  suzurion: { no: 22, name: 'スズリオン', ...A, reach: 'far', form: 'single', cost: 2, hp: 650, atk: 240, rate: 1.5, range: 410, speed: 45, abil: { first: 2.5, dash: { mul: 1.5, time: 5 } }, note: '空・先制・疾風' },
  nejimaru: { no: 23, name: 'ネジマル', ...G, reach: 'far', form: 'single', cost: 7, hp: 1200, atk: 90, rate: 0.4, range: 420, speed: 7, evo: 'tukumogami', abil: { selfDestruct: { dmg: 1500, r: 140 } }, note: '速射・自爆' },
  tukumogami: { no: 24, name: 'ツクモガミ', ...G, reach: 'far', form: 'single', cost: 7, hp: 1800, atk: 130, rate: 0.3, range: 450, speed: 8, abil: { every5: 2, selfDestruct: { dmg: 3200, r: 200 } }, note: '強化弾・大自爆' },
  uroko: { no: 25, name: 'ウロコ', ...G, reach: 'far', form: 'single', cost: 6, hp: 900, atk: 180, rate: 2.5, range: 440, speed: 11, evo: 'kouryuu', abil: { poison: { dps: 40, slow: 0.25, time: 5 }, venom: { dist: 100, dps: 100, slow: 0.7, time: 5 } }, note: '毒・近いと猛毒' },
  kouryuu: { no: 26, name: 'コウリュウ', ...G, reach: 'far', form: 'single', cost: 6, hp: 1400, atk: 280, rate: 2.2, range: 480, speed: 13, abil: { poison: { dps: 80, slow: 0.4, time: 8 }, venom: { dist: 130, dps: 220, slow: 0.85, rateDown: 0.2, time: 8 } }, note: '強毒・猛毒' },
};
// 進化前 → 進化後 の対応と、進化に必要な小判（仮。進化の解放条件はまだ決まっていない）
export const BASE_UNITS = Object.keys(UNITS).filter((k) => UNITS[k].evo);
// カードの下に出る説明（SHIN さんの表。進化後も同じ）: [役割, 説明]
export const UNIT_TEXT = {
  kohaku: ['アタッカー', '連続攻撃で敵を押し返す。'], hakua: ['アタッカー', '範囲攻撃で敵を弱体化する。'],
  komori: ['タンカー', '高耐久で敵の攻撃に耐える。'], kodama: ['アタッカー', '会心攻撃で大ダメージを与える。'],
  gekomaru: ['アタッカー', '敵を倒すと自身の体力を回復する。'], sinonome: ['サポーター', '味方を回復し、自身も確率で復活する。'],
  kuroro: ['アタッカー', '複数の敵を攻撃し、妖力を多く獲得する。'], tomosibi: ['アタッカー', '爆発攻撃を行い、死亡時に反撃する。'],
  rangyo: ['アタッカー', '時間が経つほど攻撃力が上がる。'], maimai: ['タンカー', '自己再生能力を持ち、ボスに強い。'],
  suzune: ['シューター', '移動が速く、初撃が強力。'], nejimaru: ['シューター', '高速で射撃し、死亡時に自爆する。'],
  uroko: ['シューター', '毒で敵にダメージを与え、足を遅くする。'],
};
/** カードに書く短い説明（1行） */
export const UNIT_SHORT = {
  kohaku: '連続攻撃', hakua: '範囲で敵を遅く', komori: '体力が多い', kodama: '会心の一撃', gekomaru: '倒すと回復',
  sinonome: '味方を回復', kuroro: '妖力を多く得る', tomosibi: '爆発攻撃', rangyo: 'だんだん強く', maimai: '自分で回復',
  suzune: '速い・初撃が強い', nejimaru: '速射・最後に自爆', uroko: '毒で足止め',
};
export const COMMON_SHORT = { c_atk: '味方の攻撃+10%', c_hp: '味方の体力+15%', c_repair: '城を少し回復', c_rush: '10秒 速くなる', c_bind: '敵を3秒止める' };
/** カードの説明 [見出し, 本文] */
export function cardText(key) {
  if (UNITS[key]) return UNIT_TEXT[UNITS[key].base ?? key];
  if (BUILDINGS[key]) return [BUILDINGS[key].air ? '防衛' : '施設', BUILDINGS[key].note];
  return ['特殊', COMMON_CARDS[key]?.note ?? ''];
}
/** カードに書く [見出し, 短い説明] */
export function cardShort(key) {
  if (UNITS[key]) {
    const b = UNITS[key].base ?? key;
    return [UNIT_TEXT[b][0], UNIT_SHORT[b]];
  }
  if (BUILDINGS[key]) return [BUILDINGS[key].air ? '防衛' : '施設', BUILDINGS[key].short];
  return ['特殊', COMMON_SHORT[key] ?? ''];
}
export const EVO_EXTRA_COST = 2; // 進化した妖怪は、使う妖力が 2 ふえる
for (const k of BASE_UNITS) {
  const e = UNITS[UNITS[k].evo];
  e.base = k;
  e.cost = UNITS[k].cost + EVO_EXTRA_COST;
}
export const evoPrice = (key) => UNITS[key].cost * 200; // 小判

// 百鬼夜行（ストーリーの敵）。こちらは px・px/秒 のまま。reach を書かないものは射程100以上なら中距離扱い
// kb: やられるまでに後ろに吹き飛ぶ回数 / reward: 落とす妖力の期待値 × 100（60 なら 60% の確率で 1）
export const ENEMIES = {
  zako_ghost: { name: '傘幽霊', hp: 400, atk: 36, range: 40, rate: 1.1, speed: 36, kb: 1, reward: 60, size: 80 },
  zako_lantern: { name: '提灯', hp: 540, atk: 45, range: 40, rate: 1.3, speed: 32, kb: 1, reward: 80, size: 85 },
  oni_mask: { name: '鬼面', hp: 1170, atk: 108, range: 50, rate: 1.3, speed: 36, kb: 2, reward: 150 },
  kasa: { name: 'からかさ', hp: 630, atk: 72, range: 45, rate: 0.9, speed: 85, kb: 2, reward: 120 },
  boss1: { name: '大提灯', hp: 7200, atk: 202, range: 90, rate: 2.2, speed: 18, kb: 5, form: 'area', radius: 120, air: true, reward: 900, size: 170, boss: true },
  fox: { name: '狐', hp: 1170, atk: 108, range: 100, rate: 1.7, speed: 46, kb: 2, reward: 200 },
  tanuki: { name: '狸', hp: 3380, atk: 72, range: 45, rate: 1.6, speed: 24, kb: 3, reward: 220, size: 110 },
  boss2: { name: '大蛇', hp: 9000, atk: 202, range: 120, rate: 2.2, speed: 16, kb: 5, form: 'area', radius: 120, reward: 1500, size: 190, boss: true },
  red_oni: { name: '赤鬼', hp: 5400, atk: 292, range: 70, rate: 1.9, speed: 24, kb: 3, form: 'area', radius: 90, reward: 480, size: 140 },
  big_tanuki: { name: '大狸', hp: 7200, atk: 144, range: 50, rate: 1.7, speed: 20, kb: 3, reward: 480, size: 140 },
  boss3: { name: '獅子', hp: 20250, atk: 315, range: 110, rate: 2.2, speed: 18, kb: 6, form: 'area', radius: 130, reward: 2400, size: 200, boss: true },
};

// spawns: start 秒から every 秒ごとに出る
// air: true の敵は空を飛ぶ（地上の近接では攻撃できない）
// pace: 敵が出てくる間隔の倍率（小さいほど多い）
// power: 敵の体力・攻撃の倍率（建築や強化カードがあるぶん、敵も強め）
// boss: 敵陣のHPが bossAt 以下になったら1回だけ出る
// unlock: クリアすると仲間になる妖怪
// builds: 百鬼夜行も施設を建てる（at 秒に key を建てる。同じ key をもう一度書くと強化）
export const BATTLE_STAGES = [
  {
    name: 'はじめての戦い', area: '京のはずれ', bg: 'forest', baseHp: 9000, reward: 50, tutorial: true, unlock: 'rangyo',
    spawns: [{ key: 'kasa', start: 10, every: 12 }, { key: 'zako_ghost', start: 50, every: 18 }],
  },
  {
    name: '鎮守の森', area: '嵯峨野', bg: 'forest', baseHp: 15000, power: 1.0, reward: 150, unlock: 'maimai',
    spawns: [
      { key: 'zako_ghost', start: 3, every: 6 },
      { key: 'zako_lantern', start: 15, every: 10 },
      { key: 'kasa', start: 35, every: 16 },
      { key: 'oni_mask', start: 55, every: 20 },
    ],
    boss: 'boss1', bossAt: 0.5,
    builds: [{ key: 'egg', at: 60 }, { key: 'egg', at: 180 }],
  },
  {
    name: '川辺の村', area: '宇治', bg: 'riverside', baseHp: 20000, power: 1.1, pace: 0.85, reward: 250, unlock: 'gekomaru',
    spawns: [
      { key: 'zako_ghost', start: 3, every: 7 },
      { key: 'zako_lantern', start: 10, every: 11 },
      { key: 'kasa', start: 30, every: 20 },
      { key: 'fox', start: 50, every: 30 },
      { key: 'tanuki', start: 75, every: 32 },
    ],
    boss: 'boss2', bossAt: 0.5,
    builds: [{ key: 'toy', at: 60 }, { key: 'hive', at: 140 }, { key: 'toy', at: 220 }],
  },
  {
    name: '山寺', area: '比叡山', bg: 'temple', baseHp: 25000, power: 1.2, pace: 0.85, reward: 400, unlock: 'tomosibi',
    spawns: [
      { key: 'zako_lantern', start: 3, every: 7 },
      { key: 'oni_mask', start: 15, every: 15 },
      { key: 'fox', start: 30, every: 18 },
      { key: 'tanuki', start: 45, every: 26 },
      { key: 'red_oni', start: 100, every: 45 },
      { key: 'big_tanuki', start: 130, every: 50 },
    ],
    boss: 'boss3', bossAt: 0.5,
    builds: [{ key: 'hive', at: 80 }, { key: 'obake', at: 140 }, { key: 'radio', at: 190 }, { key: 'lamp', at: 230 }, { key: 'obake', at: 280 }],
  },
  // ---- ここから先（2026-12-09 追加）：平安の都のまわり。だんだん強くなるので、妖怪のレベルを上げてから ----
  {
    name: '竹林の古道', area: '嵐山', bg: 'bamboo', baseHp: 30000, power: 1.35, pace: 0.8, reward: 450, unlock: 'kohaku',
    spawns: [{ key: 'kasa', start: 3, every: 8 }, { key: 'fox', start: 12, every: 14 }, { key: 'zako_ghost', start: 20, every: 9 }, { key: 'tanuki', start: 45, every: 28 }, { key: 'red_oni', start: 110, every: 50 }],
    boss: 'boss2', bossAt: 0.5,
    builds: [{ key: 'toy', at: 50 }, { key: 'egg', at: 110 }, { key: 'toy', at: 170 }, { key: 'radio', at: 230 }],
  },
  {
    name: '夜祭りの宿場', area: '奈良', bg: 'festival', baseHp: 35000, power: 1.5, pace: 0.74, reward: 500, unlock: 'kuroro',
    spawns: [{ key: 'zako_lantern', start: 3, every: 6 }, { key: 'zako_ghost', start: 8, every: 8 }, { key: 'oni_mask', start: 20, every: 14 }, { key: 'kasa', start: 35, every: 16 }, { key: 'big_tanuki', start: 120, every: 55 }],
    boss: 'boss1', bossAt: 0.5,
    builds: [{ key: 'obake', at: 50 }, { key: 'lamp', at: 100 }, { key: 'hive', at: 150 }, { key: 'obake', at: 210 }],
  },
  {
    name: '霧の湖', area: '近江', bg: 'riverside', baseHp: 40000, power: 1.65, pace: 0.72, reward: 550, unlock: 'komori',
    spawns: [{ key: 'zako_ghost', start: 3, every: 6 }, { key: 'fox', start: 10, every: 12 }, { key: 'tanuki', start: 30, every: 22 }, { key: 'zako_lantern', start: 40, every: 10 }, { key: 'red_oni', start: 90, every: 45 }],
    boss: 'boss2', bossAt: 0.55,
    builds: [{ key: 'hive', at: 40 }, { key: 'hive', at: 120 }, { key: 'giant', at: 160 }, { key: 'toy', at: 200 }],
  },
  {
    name: '鬼ヶ岳', area: '大江山', bg: 'temple', baseHp: 45000, power: 1.8, pace: 0.7, reward: 600, unlock: 'uroko',
    spawns: [{ key: 'oni_mask', start: 3, every: 9 }, { key: 'red_oni', start: 30, every: 30 }, { key: 'kasa', start: 15, every: 12 }, { key: 'big_tanuki', start: 80, every: 45 }, { key: 'fox', start: 50, every: 20 }],
    boss: 'boss3', bossAt: 0.55,
    builds: [{ key: 'radio', at: 40 }, { key: 'toy', at: 80 }, { key: 'radio', at: 130 }, { key: 'giant', at: 180 }, { key: 'toy', at: 230 }],
  },
  {
    name: '狐の竹やぶ', area: '伏見', bg: 'bamboo', baseHp: 50000, power: 1.95, pace: 0.68, reward: 650, unlock: 'sinonome',
    spawns: [{ key: 'fox', start: 3, every: 7 }, { key: 'kasa', start: 10, every: 10 }, { key: 'zako_ghost', start: 18, every: 8 }, { key: 'tanuki', start: 40, every: 24 }, { key: 'big_tanuki', start: 100, every: 45 }],
    boss: 'boss2', bossAt: 0.6,
    builds: [{ key: 'egg', at: 30 }, { key: 'hive', at: 80 }, { key: 'egg', at: 130 }, { key: 'lamp', at: 170 }, { key: 'giant', at: 220 }],
  },
  {
    name: '百鬼の祭', area: '祇園', bg: 'festival', baseHp: 55000, power: 2.1, pace: 0.7, reward: 700, unlock: 'nejimaru',
    spawns: [{ key: 'zako_lantern', start: 3, every: 5 }, { key: 'oni_mask', start: 10, every: 10 }, { key: 'red_oni', start: 40, every: 32 }, { key: 'zako_ghost', start: 15, every: 7 }, { key: 'big_tanuki', start: 90, every: 40 }],
    boss: 'boss1', bossAt: 0.6,
    builds: [{ key: 'obake', at: 30 }, { key: 'lamp', at: 70 }, { key: 'obake', at: 120 }, { key: 'radio', at: 160 }, { key: 'obake', at: 210 }],
  },
  {
    name: '大社の森', area: '出雲', bg: 'forest', baseHp: 62000, power: 2.25, pace: 0.7, reward: 800,
    spawns: [{ key: 'zako_ghost', start: 18, every: 5 }, { key: 'oni_mask', start: 23, every: 9 }, { key: 'fox', start: 30, every: 12 }, { key: 'tanuki', start: 45, every: 20 }, { key: 'red_oni', start: 75, every: 30 }, { key: 'big_tanuki', start: 105, every: 38 }],
    boss: 'boss3', bossAt: 0.6,
    builds: [{ key: 'toy', at: 30 }, { key: 'hive', at: 60 }, { key: 'radio', at: 100 }, { key: 'giant', at: 140 }, { key: 'toy', at: 180 }, { key: 'radio', at: 220 }],
  },
  {
    name: '羅城門', area: '平安京', bg: 'temple', baseHp: 70000, power: 2.4, pace: 0.72, reward: 1200, chapterBoss: true,
    spawns: [{ key: 'oni_mask', start: 18, every: 7 }, { key: 'zako_lantern', start: 20, every: 6 }, { key: 'red_oni', start: 40, every: 25 }, { key: 'fox', start: 27, every: 11 }, { key: 'big_tanuki', start: 75, every: 32 }, { key: 'kasa', start: 35, every: 12 }],
    boss: 'boss3', bossAt: 0.7,
    builds: [{ key: 'obake', at: 25 }, { key: 'egg', at: 50 }, { key: 'radio', at: 80 }, { key: 'lamp', at: 110 }, { key: 'giant', at: 150 }, { key: 'obake', at: 190 }, { key: 'radio', at: 230 }],
  },
];
// ---------- 妖怪のレベル ----------
// ストーリーで「月のしずく」をもらう → デッキ編成の「レベル強化」を長押しすると、しずくが経験値になってゲージがたまる
// 進化は Lv.EVO_LEVEL から（小判も使う）。進化してもレベルはそのまま
export const MAX_LEVEL = 50;
export const EVO_LEVEL = 10;
export const LEVEL_BONUS = 0.08; // 1レベルごとに体力・攻撃 +8%
export const expToNext = (lv) => 40 + lv * 30; // その レベル → 次 に必要な経験値
export const levelPower = (lv) => 1 + (Math.max(1, lv) - 1) * LEVEL_BONUS;

// ---------- しくみの解放 ----------
// はじめから全部は出さない。ステージを進むと、しくみが1つずつ使えるようになる（at = そのステージ番号から）
export const FEATURES = [
  { key: 'build', at: 1, name: '建物', lines: ['城の後ろに建物が建てられるようになった。', '風船バリスタは空と地上の敵を撃つ。妖力ポンプは妖力を速く・多くためる。', '建てたカードは「強化」カードに変わる。'] },
  { key: 'flags', at: 2, name: '旗と陣地', lines: ['旗を通ると、そこまでが自分の陣地（緑）になる。', '陣地の中では、味方の妖怪が速く動ける。', '敵に通られると、旗は紫になる。'] },
  { key: 'common', at: 3, name: '共通カード', lines: ['手札の右の2枚に、だれでも使える共通カードが出るようになった。', '攻撃強化・城の修理など、ここぞというときに使おう。', 'いらない手札は「引き直し」で変えられる。'] },
  { key: 'night', at: 4, name: '昼と夜', lines: ['昼と夜が入れかわるようになった。', '夜は百鬼夜行が強くなり、新しく建物を建てられない。', '夕方のうちに建てておこう。'] },
];
// 建物は、はじめは2つ。第一章で5つまで増え、残りは第二章で1つずつ
export const BUILD_UNLOCK = { ballista: 1, spring: 1, cannon: 5, toy: 7, obake: 9, kama: 12, hive: 13, egg: 14, radio: 15, giant: 16, lamp: 17, dojo: 18, shrine: 19 };
/** どこまで進んだか（まだクリアしていない一番前のステージ番号） */
export const reachOf = (cleared) => (cleared?.length ? Math.max(...cleared) + 1 : 0);
export const featureOpen = (reach, key) => reach >= (FEATURES.find((f) => f.key === key)?.at ?? 0);
export const buildOpen = (reach, key) => reach >= (BUILD_UNLOCK[key] ?? 0);

// ---------- 第二章から最終章：時代をめぐる旅 ----------
// 百鬼夜行の親玉が「時のすきま」からにげて、いろいろな時代にあらわれる。平安 → 戦国 → 江戸 → 明治・大正 → 現代 → 未来 → あの世
// 1章12ステージ。敵の強さは「おすすめレベル」から決める（そのレベルの妖怪で、時間ぎりぎりに勝てるくらい）
// mood: 背景にかぶせる色（時代の空気。専用の背景の絵ができるまでのかわり）
const ERA = {
  sengoku: { mood: [0x8a3a1a, 0.16], weak: ['zako_ghost', 'kasa'], mid: ['oni_mask', 'fox'], bosses: ['boss3', 'boss2', 'boss1'] },
  edo: { mood: [0x3a2a6a, 0.14], weak: ['zako_lantern', 'kasa'], mid: ['fox', 'tanuki'], bosses: ['boss1', 'boss2', 'boss3'] },
  meiji: { mood: [0x9a7040, 0.22], weak: ['zako_lantern', 'zako_ghost'], mid: ['tanuki', 'oni_mask'], bosses: ['boss2', 'boss1', 'boss3'] },
  gendai: { mood: [0x405070, 0.26], weak: ['zako_ghost', 'zako_lantern'], mid: ['fox', 'oni_mask'], bosses: ['boss1', 'boss3', 'boss2'] },
  mirai: { mood: [0x2080c0, 0.28], weak: ['kasa', 'zako_lantern'], mid: ['oni_mask', 'tanuki'], bosses: ['boss3', 'boss2', 'boss1'] },
  jigoku: { mood: [0xa01828, 0.3], weak: ['zako_ghost', 'kasa'], mid: ['oni_mask', 'fox'], bosses: ['boss3', 'boss1', 'boss2'] },
  gokuraku: { mood: [0xffd070, 0.22], weak: ['zako_lantern', 'kasa'], mid: ['fox', 'tanuki'], bosses: ['boss2', 'boss3', 'boss1'] },
};
// [ステージの名前, 場所, 背景, 時代]
const ERA_STAGES = [
  // 第二章 戦国編
  ['落ち武者の道', '桶狭間', 'forest', 'sengoku'], ['霧の陣', '川中島', 'riverside', 'sengoku'], ['山城の石垣', '岐阜城', 'temple', 'sengoku'],
  ['竹の柵', '長篠', 'bamboo', 'sengoku'], ['陣中の夜祭り', '小田原', 'festival', 'sengoku'], ['水攻めの城', '備中高松', 'riverside', 'sengoku'],
  ['忍びの里', '伊賀', 'bamboo', 'sengoku'], ['燃える寺', '本能寺', 'temple', 'sengoku'], ['鉄砲の町', '堺', 'festival', 'sengoku'],
  ['天下分け目の野', '関ヶ原', 'forest', 'sengoku'], ['大坂の堀', '大坂', 'riverside', 'sengoku'], ['天下統一の天守閣', '江戸城', 'temple', 'sengoku'],
  // 第三章 江戸編
  ['にぎわう橋のたもと', '日本橋', 'festival', 'edo'], ['松並木の街道', '東海道', 'forest', 'edo'], ['山の関所', '箱根', 'temple', 'edo'],
  ['花火の川', '隅田川', 'riverside', 'edo'], ['長屋の路地', '深川', 'bamboo', 'edo'], ['皿屋敷の井戸', '番町', 'temple', 'edo'],
  ['怪談の夜', '四谷', 'forest', 'edo'], ['七不思議の堀', '本所', 'riverside', 'edo'], ['宿場のにぎわい', '品川', 'festival', 'edo'],
  ['見世物小屋', '両国', 'festival', 'edo'], ['杉並木の参道', '日光', 'bamboo', 'edo'], ['百鬼の城下町', '江戸城下', 'temple', 'edo'],
  // 第四章 明治・大正編
  ['港の赤レンガ', '横浜', 'riverside', 'meiji'], ['汽笛の駅', '新橋', 'festival', 'meiji'], ['ガス灯の大通り', '銀座', 'festival', 'meiji'],
  ['製糸場の夜', '富岡', 'temple', 'meiji'], ['異人館の坂', '神戸', 'bamboo', 'meiji'], ['霧の港町', '函館', 'riverside', 'meiji'],
  ['森の別荘', '軽井沢', 'forest', 'meiji'], ['峠の機関車', '碓氷峠', 'forest', 'meiji'], ['舞踏会の館', '鹿鳴館', 'festival', 'meiji'],
  ['十二階の塔', '浅草', 'temple', 'meiji'], ['路面電車の町', '大阪', 'riverside', 'meiji'], ['帝都の大時計', '帝都', 'temple', 'meiji'],
  // 第五章 現代編
  ['放課後の学校', '学校', 'forest', 'gendai'], ['夜のトンネル', '山の国道', 'bamboo', 'gendai'], ['駅前の商店街', '商店街', 'festival', 'gendai'],
  ['ビルの屋上', 'オフィス街', 'temple', 'gendai'], ['河川敷の花火大会', '河川敷', 'riverside', 'gendai'], ['深夜のコンビニ', '国道ぞい', 'festival', 'gendai'],
  ['古い病院', '丘の上', 'temple', 'gendai'], ['遊園地の観覧車', '遊園地', 'festival', 'gendai'], ['地下鉄の終点', '地下鉄', 'bamboo', 'gendai'],
  ['ダムの湖', '山のダム', 'riverside', 'gendai'], ['電波塔のてっぺん', '電波塔', 'forest', 'gendai'], ['大都会の交差点', '大都会', 'temple', 'gendai'],
  // 第六章 未来編
  ['空中都市の入り口', '空中都市', 'forest', 'mirai'], ['リニアの線路', 'リニア線', 'bamboo', 'mirai'], ['ロボット工場', '工場地帯', 'temple', 'mirai'],
  ['ホログラムの祭り', 'ネオン街', 'festival', 'mirai'], ['海底トンネル', '海底都市', 'riverside', 'mirai'], ['植物ドーム', '緑のドーム', 'bamboo', 'mirai'],
  ['電脳の神社', '電脳神社', 'temple', 'mirai'], ['雲の上の発電所', '雲の発電所', 'riverside', 'mirai'], ['時計じかけの森', '機械の森', 'forest', 'mirai'],
  ['ネオンの夜市', '夜市', 'festival', 'mirai'], ['AIの迷宮', '電脳迷宮', 'bamboo', 'mirai'], ['時のすきまの門', '時の門', 'temple', 'mirai'],
  // 最終章 あの世編
  ['三途の川', '三途の川', 'riverside', 'jigoku'], ['石つみの河原', '賽の河原', 'forest', 'jigoku'], ['閻魔さまの裁き', '閻魔の庁', 'temple', 'jigoku'],
  ['針の山', '針の山', 'bamboo', 'jigoku'], ['血の池', '血の池', 'riverside', 'jigoku'], ['火の車の道', '火の車', 'festival', 'jigoku'],
  ['鬼の牢屋', '地獄の底', 'temple', 'jigoku'], ['蓮の池', '極楽', 'riverside', 'gokuraku'], ['天女の竹林', '天女の里', 'bamboo', 'gokuraku'],
  ['雲の楼閣', '天界', 'temple', 'gokuraku'], ['黄泉の森', '黄泉の国', 'forest', 'jigoku'], ['百鬼夜行の親玉', '黄泉のいちばん奥', 'temple', 'jigoku'],
];
// 百鬼夜行が建てる施設（第一章の後半と同じくらい）
const ERA_BUILDS = [
  [{ key: 'toy', at: 40 }, { key: 'hive', at: 90 }, { key: 'radio', at: 140 }, { key: 'giant', at: 190 }, { key: 'toy', at: 240 }],
  [{ key: 'obake', at: 40 }, { key: 'lamp', at: 90 }, { key: 'hive', at: 140 }, { key: 'obake', at: 200 }],
  [{ key: 'egg', at: 35 }, { key: 'hive', at: 80 }, { key: 'egg', at: 130 }, { key: 'lamp', at: 170 }, { key: 'giant', at: 220 }],
  [{ key: 'radio', at: 40 }, { key: 'toy', at: 80 }, { key: 'radio', at: 130 }, { key: 'giant', at: 180 }, { key: 'toy', at: 230 }],
];
/** おすすめのレベル：第一章は 1〜15、そのあと1ステージで +0.5（最大50） */
export const recLevelOf = (i) => (i < 12 ? Math.max(1, Math.round(1 + i * 1.3)) : Math.min(MAX_LEVEL, Math.round(15 + (i - 11) * 0.5)));
ERA_STAGES.forEach(([name, area, bg, era], j) => {
  const i = 12 + j;
  const k = j % 12; // 章の中で何番目か
  const E = ERA[era];
  const lp = levelPower(recLevelOf(i));
  const last = k === 11;
  const w = (n) => E.weak[(k + n) % 2];
  const m = (n) => E.mid[(k + n) % 2];
  BATTLE_STAGES.push({
    name, area, bg, mood: E.mood,
    baseHp: Math.round((34000 * lp * (last ? 1.15 : 1)) / 1000) * 1000,
    power: Math.round(1.18 * lp * (last ? 1.05 : 1) * 100) / 100,
    pace: last ? 0.7 : 0.72,
    reward: last ? 2000 + j * 40 : 800 + j * 20,
    chapterBoss: last || undefined,
    spawns: [
      { key: w(0), start: 12, every: 6 },
      { key: w(1), start: 18, every: 8 },
      { key: m(0), start: 25, every: 11 },
      { key: m(1), start: 40, every: 18 },
      { key: 'red_oni', start: 75, every: 32 - (k % 3) * 2 },
      { key: 'big_tanuki', start: 105, every: 42 - (k % 4) * 2 },
    ],
    boss: E.bosses[k % 3], bossAt: last ? 0.7 : 0.6,
    builds: ERA_BUILDS[(j + Math.floor(j / 12)) % ERA_BUILDS.length],
  });
});
for (const [i, sd] of BATTLE_STAGES.entries()) sd.drops ??= (60 + i * 30) * 3; // クリアしたときにもらう「月のしずく」（デッキ編成で好きな妖怪のレベル強化に使う）
export const DROP = { name: '月のしずく', icon: '💧' };

// 章。百鬼夜行の親玉を追って、時代をめぐる。stages は BATTLE_STAGES の番号
const CH = [
  ['第一章　平安編', '京の都にあらわれた百鬼夜行。都のまわりから追いはらおう！'],
  ['第二章　戦国編', '時のすきまをぬけると、そこは戦の世。百鬼夜行が合戦にまぎれこんでいる！'],
  ['第三章　江戸編', '天下が治まった江戸の町。夜な夜な百鬼夜行が町をねり歩く…'],
  ['第四章　明治・大正編', 'ガス灯がともり、汽車が走る新しい時代。妖怪たちもびっくり！'],
  ['第五章　現代編', 'ビルがならぶ今の町。百鬼夜行は学校やトンネルにもひそんでいる！'],
  ['第六章　未来編', '空飛ぶ町と機械の時代。百鬼夜行の親玉が「時の門」をあけようとしている！'],
  ['最終章　あの世編', '親玉はあの世へにげこんだ。三途の川をわたり、最後の戦いへ！'],
];
export const CHAPTERS = CH.map(([name, story], c) => ({ name, story, stages: Array.from({ length: 12 }, (_, k) => c * 12 + k) }));

// 最初からいる仲間。ほかはステージクリア（BATTLE_STAGES の unlock）か小判で仲間にする
export const STARTER_UNITS = ['kodama', 'suzune', 'hakua'];
export const SHOP_PRICES = { kohaku: 300, kuroro: 350, komori: 400, uroko: 500, sinonome: 550, nejimaru: 650 };

// ---------- 建築物 ----------
// 建てると、デッキのそのカードは「〇〇強化」カードに変わる（最大レベルは lv の数）
// air: 風船で空に浮かぶ防衛建築（占領エリアが広がると前に進む）。それ以外は城の後ろ（建築エリア）に建てる
// 2026-12-07 の施設仕様（妖力ポンプ〜満月ランプ）は数字をそのまま
// 強化の消費妖力は全部の建物で共通（Lv1→2: 3、→3: 4、→4: 5、→5: 6）
const up = (build, maxLv) => [build, 3, 4, 5, 6].slice(0, maxLv);
export const BUILDINGS = {
  // --- 空に浮かぶ防衛建築（風船） ---
  ballista: {
    name: '風船バリスタ', icon: '🎈', air: true, cost: up(3, 3),
    note: '風船で浮かぶ弓。空も地上も撃つ', short: '空も地上も撃つ',
    lv: [{ hp: 2700, atk: 156, rate: 1.6, range: 340 }, { hp: 3900, atk: 240, rate: 1.35, range: 370 }, { hp: 5100, atk: 348, rate: 1.1, range: 400 }],
  },
  cannon: {
    name: 'ドカン砲', icon: '💣', air: true, cost: up(4, 3),
    note: '遠くの地上の敵に、まとめて砲弾', short: '地上を範囲攻撃',
    lv: [{ hp: 2400, atk: 260, rate: 3.2, range: 430, radius: 80 }, { hp: 3400, atk: 380, rate: 2.9, range: 460, radius: 95 }, { hp: 4600, atk: 540, rate: 2.6, range: 490, radius: 110 }],
  },
  kama: {
    name: '火吹き釜', icon: '🔥', air: true, cost: up(4, 3),
    note: '炎をレーザーのように吹く。近くの敵をまとめて焼く', short: '近くを炎で焼く',
    lv: [{ hp: 3000, dps: 220, rate: 3.2, time: 1.2, range: 250 }, { hp: 4200, dps: 330, rate: 3.0, time: 1.3, range: 280 }, { hp: 5600, dps: 460, rate: 2.8, time: 1.4, range: 310 }],
  },
  // --- 城の後ろ（裏）に建てる施設 ---
  spring: {
    name: '妖力ポンプ', icon: '⚙', cost: up(5, 5),
    note: '妖力の回復速度と最大貯蔵量を増加させる。', short: '妖力が速く・多く',
    lv: [{ rate: 0.1, max: 16 }, { rate: 0.2, max: 17 }, { rate: 0.3, max: 18 }, { rate: 0.4, max: 19 }, { rate: 0.5, max: 20 }],
  },
  toy: {
    name: 'おもちゃ工場', icon: '🏭', cost: up(4, 5), spawn: [{ mon: 'car', every: [10, 9, 8, 7, 6] }],
    note: '素早く移動するおもちゃの車を自動生産する。', short: '車を自動生産',
    lv: [1, 1.15, 1.3, 1.45, 1.6].map((perf) => ({ perf })),
  },
  hive: {
    name: 'ハチの巣', icon: '🐝', cost: up(5, 5), spawn: [{ mon: 'bee', every: [15, 14, 13, 12, 11] }],
    note: '毒攻撃を行うハチを自動生産する。', short: '毒バチを自動生産',
    lv: [1, 1.15, 1.3, 1.45, 1.6].map((perf) => ({ perf })),
  },
  egg: {
    name: 'たまご牧場', icon: '🥚', cost: up(4, 5), spawn: [{ mon: 'chick', every: [5, 4.5, 4, 3.5, 3] }],
    note: 'ひよこを大量生産する。まれに強力なひよこが生まれる。', short: 'ひよこを大量生産',
    lv: [[1, 0.05], [1.15, 0.07], [1.3, 0.1], [1.45, 0.12], [1.6, 0.15]].map(([perf, mutate]) => ({ perf, mutate })),
  },
  obake: {
    name: 'おばけ屋敷', icon: '👻', cost: up(7, 5), spawn: [{ mon: 'lantern', every: [20, 18, 16, 14, 12] }, { mon: 'hitodama', every: [25, 23, 20, 18, 15] }],
    note: '自爆する提灯と遠距離攻撃を行うヒトダマを自動生産する。', short: '提灯とヒトダマ',
    lv: [1, 1.2, 1.4, 1.6, 1.8].map((perf) => ({ perf })),
  },
  radio: {
    name: '元気ラジオ', icon: '📻', cost: up(4, 5),
    note: '自陣の縄張り内にいる味方の攻撃力を上昇させる。', short: '縄張りで攻撃UP',
    lv: [0.1, 0.15, 0.2, 0.25, 0.3].map((atk) => ({ atk })),
  },
  giant: {
    name: '巨大化マシン', icon: '🗿', cost: up(6, 5),
    note: '霊が召喚時に一定確率で巨大化する。', short: 'たまに巨大化',
    lv: [[0.1, 1.5, 1.3, 1.3], [0.15, 1.6, 1.4, 1.4], [0.2, 1.7, 1.5, 1.5], [0.25, 1.8, 1.6, 1.6], [0.3, 2.0, 1.8, 1.7]].map(([chance, hp, atk, size]) => ({ chance, hp, atk, size })),
  },
  lamp: {
    name: '満月ランプ', icon: '🌕', cost: up(5, 5),
    note: '夜になると、すべての味方のステータスを強化する。', short: '夜に全体強化',
    lv: [[0.1, 0.05], [0.15, 0.07], [0.2, 0.1], [0.25, 0.12], [0.3, 0.15]].map(([stat, quick]) => ({ hp: stat, atk: stat, speed: quick, haste: quick })),
  },
  dojo: {
    name: '修行場', icon: '⛩', cost: up(4, 3),
    note: 'これから出す妖怪が強くなる', short: '妖怪が強くなる',
    lv: [{ boost: 0.1 }, { boost: 0.2 }, { boost: 0.3 }],
  },
  shrine: {
    name: '祈祷所', icon: '🔔', cost: up(3, 3),
    note: '城と、自分の占領エリアの味方を回復', short: '城と味方を回復',
    lv: [{ castle: 30, heal: 0.015 }, { castle: 54, heal: 0.025 }, { castle: 78, heal: 0.035 }],
  },
};
export const maxLv = (key) => BUILDINGS[key].lv.length;
export const AIR_BUILDS = ['kama', 'ballista', 'cannon']; // 前から順に並ぶ

// 施設が自動生産するモンスター（数字は妖怪の仕様書と同じ単位）。perf（性能）で体力・攻撃が上がる
// dropChance: やられたとき妖力 1 を落とす確率 / cap: 1つの陣営で同時にいられる数（仮）
const M = (o) => ({ no: 'm', form: 'single', cost: 0, abil: {}, ...o });
export const MONSTERS = {
  car: M({ name: '車', tex: ['car_red', 'car_blue', 'car_green'], air: false, reach: 'melee', hp: 400, atk: 120, rate: 1.2, range: 60, speed: 30, dropChance: 0.25, size: 62, cap: 6, note: '頭突き' }),
  bee: M({ name: 'ハチ', air: true, reach: 'melee', hp: 200, atk: 75, rate: 1.5, range: 65, speed: 24, dropChance: 0.3, size: 52, cap: 5, abil: { poison: { dps: 20, slow: 0, time: 3 } }, note: '毒突き' }),
  chick: M({ name: 'ひよこ', air: false, reach: 'melee', hp: 100, atk: 30, rate: 1.5, range: 50, speed: 15, dropChance: 0.1, size: 46, cap: 12, note: '体当たり' }),
  chick_big: M({ name: '変異ひよこ', air: false, reach: 'melee', hp: 600, atk: 200, rate: 1.5, range: 65, speed: 18, dropChance: 0.5, size: 66, cap: 12, abil: { guard: 0.2 }, note: '変異' }),
  lantern: M({ name: '提灯', air: false, reach: 'melee', hp: 325, atk: 1050, rate: 1, range: 50, speed: 18, dropChance: 0.25, size: 60, cap: 3, abil: { kamikaze: true, selfDestruct: { dmg: 1050, r: 100, ground: true } }, note: '自爆' }),
  hitodama: M({ name: 'ヒトダマ', air: false, reach: 'far', hp: 450, atk: 225, rate: 3, range: 480, speed: 6, dropChance: 0.4, size: 60, cap: 3, abil: { slowShot: 260 }, note: '火の玉' }),
};
MONSTERS.chick_big.capGroup = 'chick';

// 自分の城の見た目（スキン）。price は小判（仮）
export const CASTLE_SKINS = {
  castle_default: { name: 'いつもの城', price: 0 },
  castle_red: { name: '赤い屋根の城', price: 0 },
  castle_skin1: { name: '洋風の城', price: 800 },
  castle_skin2: { name: '天守閣', price: 1200 },
};

// ---------- デッキ外の共通カード（毎回ランダムに2枚出る） ----------
export const COMMON_CARDS = {
  c_atk: { name: '攻撃強化', icon: '⚔', cost: 2, note: '味方全員の攻撃 +10%' },
  c_hp: { name: 'HP強化', icon: '❤', cost: 2, note: '味方全員の体力 +15%' },
  c_repair: { name: '城の修理', icon: '🔨', cost: 2, note: '城の体力を 15% 回復' },
  c_rush: { name: '突撃の太鼓', icon: '🥁', cost: 2, note: '味方全員 10秒間 速さ1.5倍' },
  c_bind: { name: '金縛り', icon: '🌀', cost: 3, note: '敵を3秒止める' },
};

export const DECK_SIZE = 10;
export const HAND_FROM_DECK = 3;
export const HAND_FROM_COMMON = 2;

/** カードの情報（妖怪・建築・強化・共通） */
export function cardInfo(key) {
  if (UNITS[key]) return { kind: 'unit', key, name: UNITS[key].name, cost: UNITS[key].cost, note: UNITS[key].note };
  if (BUILDINGS[key]) return { kind: 'build', key, name: BUILDINGS[key].name, icon: BUILDINGS[key].icon, cost: BUILDINGS[key].cost[0], note: BUILDINGS[key].note, short: BUILDINGS[key].short };
  if (COMMON_CARDS[key]) return { kind: 'common', key, ...COMMON_CARDS[key] };
  return null;
}

export const RULES = {
  playerBaseHp: 18000,
  baseDamage: 0.5, // 城へのダメージは半分（城は固い）
  timeLimit: 420, // 7分
  handDelay: 1.2, // カードを使ってから、次の5枚が使えるまでの秒（中盤に妖力があまらないよう短め）
  dayNightSeconds: 60, // 昼夜が入れ替わる間隔
  duskSeconds: 10, // 夜になる前の夕方（建てるなら今のうち）
  nightEnemy: 1.25, // 夜は百鬼夜行（ストーリーの敵）が強くなる
  startYoryoku: 4,
  yoryokuRate: 0.4, // 妖力が1秒にたまる量（2.5秒で1。妖力ポンプで増える）
  yoryokuMax: 15, // ためられる上限（妖力ポンプで16〜20）
  nightYoryoku: 1.2, // 夜は妖力が速くたまる（仮。妖力ポンプと重なる）
  dropRate: 0.35, // 倒された妖怪のコストのうち、妖力として落ちる割合（期待値）
  dropLife: 9, // 落ちた妖力が消えるまでの秒
  areaSpeed: 1.3, // 自分の占領エリアでは移動が速い
  rerollCost: 1, // 手札の引き直し
};
