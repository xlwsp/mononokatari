// ゲームの数値。妖怪は「ユニット性能仕様書」（2026-12-01、DESIGN.md 0-3）の Lv.1 の数字をそのまま書いている。
// 射程・範囲・距離は仕様書の数字 × DIST（px）、移動速度は × SPEED（px/秒）で画面に合わせる。
// cost: 消費妖力（1〜7のかんたんな数。2026-12-07 に100単位からかえた）/ hp / atk: 1回のダメージ / rate: 攻撃間隔(秒) / range: 射程 / speed: 移動速度
// air: 空中型 / reach: 'melee' 近接・'mid' 中距離・'far' 遠隔（地上の近接は空の敵に届かない）
// form: 'single' 単体・'area' 範囲（radius）・'multi' 複数（targets 体まで）/ hits: 連撃の回数
// evo: 進化先（バトルの外で進化。消費妖力は同じ）/ abil: 特殊能力（Unit.js で処理）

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
/** カードの説明 [見出し, 本文] */
export function cardText(key) {
  if (UNITS[key]) return UNIT_TEXT[UNITS[key].base ?? key];
  if (BUILDINGS[key]) return [BUILDINGS[key].air ? '防衛' : '施設', BUILDINGS[key].note];
  return ['特殊', COMMON_CARDS[key]?.note ?? ''];
}
for (const k of BASE_UNITS) UNITS[UNITS[k].evo].base = k;
export const evoPrice = (key) => UNITS[key].cost * 200; // 小判

// 百鬼夜行（ストーリーの敵）。こちらは px・px/秒 のまま。reach を書かないものは射程100以上なら中距離扱い
// kb: やられるまでに後ろに吹き飛ぶ回数 / reward: 落とす妖力の期待値 × 100（60 なら 60% の確率で 1）
export const ENEMIES = {
  zako_ghost: { name: '傘幽霊', hp: 400, atk: 36, range: 40, rate: 1.1, speed: 36, kb: 1, air: true, reward: 60, size: 80 },
  zako_lantern: { name: '提灯', hp: 540, atk: 45, range: 40, rate: 1.3, speed: 32, kb: 1, air: true, reward: 80, size: 85 },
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
    name: '都のはずれ', area: '京都府', bg: 'forest', baseHp: 9000, reward: 50, tutorial: true, unlock: 'rangyo',
    spawns: [{ key: 'kasa', start: 10, every: 12 }, { key: 'zako_ghost', start: 50, every: 18 }],
  },
  {
    name: '鹿のすむ森', area: '奈良県', bg: 'forest', baseHp: 21000, power: 1.6, reward: 150, unlock: 'maimai',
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
    name: '水の都', area: '大阪府', bg: 'riverside', baseHp: 30000, power: 1.6, pace: 0.75, reward: 250, unlock: 'gekomaru',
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
    name: '高野山の山寺', area: '和歌山県', bg: 'temple', baseHp: 36000, power: 1.6, pace: 0.75, reward: 400, unlock: 'tomosibi',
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
  // ---- ここから先（2026-12-09 追加）：日本を旅する。だんだん強くなるので、妖怪のレベルを上げてから ----
  {
    name: '讃岐の竹林', area: '香川県', bg: 'bamboo', baseHp: 40000, power: 1.7, pace: 0.75, reward: 450, unlock: 'kohaku',
    spawns: [{ key: 'kasa', start: 3, every: 8 }, { key: 'fox', start: 12, every: 14 }, { key: 'zako_ghost', start: 20, every: 9 }, { key: 'tanuki', start: 45, every: 28 }, { key: 'red_oni', start: 110, every: 50 }],
    boss: 'boss2', bossAt: 0.5,
    builds: [{ key: 'toy', at: 50 }, { key: 'egg', at: 110 }, { key: 'toy', at: 170 }, { key: 'radio', at: 230 }],
  },
  {
    name: 'おどる夜祭り', area: '徳島県', bg: 'festival', baseHp: 44000, power: 1.8, pace: 0.74, reward: 500, unlock: 'kuroro',
    spawns: [{ key: 'zako_lantern', start: 3, every: 6 }, { key: 'zako_ghost', start: 8, every: 8 }, { key: 'oni_mask', start: 20, every: 14 }, { key: 'kasa', start: 35, every: 16 }, { key: 'big_tanuki', start: 120, every: 55 }],
    boss: 'boss1', bossAt: 0.5,
    builds: [{ key: 'obake', at: 50 }, { key: 'lamp', at: 100 }, { key: 'hive', at: 150 }, { key: 'obake', at: 210 }],
  },
  {
    name: '霧の宮島', area: '広島県', bg: 'riverside', baseHp: 48000, power: 1.95, pace: 0.72, reward: 550, unlock: 'komori',
    spawns: [{ key: 'zako_ghost', start: 3, every: 6 }, { key: 'fox', start: 10, every: 12 }, { key: 'tanuki', start: 30, every: 22 }, { key: 'zako_lantern', start: 40, every: 10 }, { key: 'red_oni', start: 90, every: 45 }],
    boss: 'boss2', bossAt: 0.55,
    builds: [{ key: 'hive', at: 40 }, { key: 'hive', at: 120 }, { key: 'giant', at: 160 }, { key: 'toy', at: 200 }],
  },
  {
    name: '出雲の大社', area: '島根県', bg: 'temple', baseHp: 52000, power: 2.1, pace: 0.7, reward: 600, unlock: 'uroko',
    spawns: [{ key: 'oni_mask', start: 3, every: 9 }, { key: 'red_oni', start: 30, every: 30 }, { key: 'kasa', start: 15, every: 12 }, { key: 'big_tanuki', start: 80, every: 45 }, { key: 'fox', start: 50, every: 20 }],
    boss: 'boss3', bossAt: 0.55,
    builds: [{ key: 'radio', at: 40 }, { key: 'toy', at: 80 }, { key: 'radio', at: 130 }, { key: 'giant', at: 180 }, { key: 'toy', at: 230 }],
  },
  {
    name: '天神さまの竹やぶ', area: '福岡県', bg: 'bamboo', baseHp: 56000, power: 2.25, pace: 0.68, reward: 650, unlock: 'sinonome',
    spawns: [{ key: 'fox', start: 3, every: 7 }, { key: 'kasa', start: 10, every: 10 }, { key: 'zako_ghost', start: 18, every: 8 }, { key: 'tanuki', start: 40, every: 24 }, { key: 'big_tanuki', start: 100, every: 45 }],
    boss: 'boss2', bossAt: 0.6,
    builds: [{ key: 'egg', at: 30 }, { key: 'hive', at: 80 }, { key: 'egg', at: 130 }, { key: 'lamp', at: 170 }, { key: 'giant', at: 220 }],
  },
  {
    name: 'ランタンの港', area: '長崎県', bg: 'festival', baseHp: 60000, power: 2.3, pace: 0.7, reward: 700, unlock: 'nejimaru',
    spawns: [{ key: 'zako_lantern', start: 3, every: 5 }, { key: 'oni_mask', start: 10, every: 10 }, { key: 'red_oni', start: 40, every: 32 }, { key: 'zako_ghost', start: 15, every: 7 }, { key: 'big_tanuki', start: 90, every: 40 }],
    boss: 'boss1', bossAt: 0.6,
    builds: [{ key: 'obake', at: 30 }, { key: 'lamp', at: 70 }, { key: 'obake', at: 120 }, { key: 'radio', at: 160 }, { key: 'obake', at: 210 }],
  },
  {
    name: '屋久島の森', area: '鹿児島県', bg: 'forest', baseHp: 65000, power: 2.4, pace: 0.7, reward: 800,
    spawns: [{ key: 'zako_ghost', start: 18, every: 5 }, { key: 'oni_mask', start: 23, every: 9 }, { key: 'fox', start: 30, every: 12 }, { key: 'tanuki', start: 45, every: 20 }, { key: 'red_oni', start: 75, every: 30 }, { key: 'big_tanuki', start: 105, every: 38 }],
    boss: 'boss3', bossAt: 0.6,
    builds: [{ key: 'toy', at: 30 }, { key: 'hive', at: 60 }, { key: 'radio', at: 100 }, { key: 'giant', at: 140 }, { key: 'toy', at: 180 }, { key: 'radio', at: 220 }],
  },
  {
    name: '南の島の城門', area: '沖縄県', bg: 'temple', baseHp: 72000, power: 2.5, pace: 0.72, reward: 1200, chapterBoss: true,
    spawns: [{ key: 'oni_mask', start: 18, every: 7 }, { key: 'zako_lantern', start: 20, every: 6 }, { key: 'red_oni', start: 40, every: 25 }, { key: 'fox', start: 27, every: 11 }, { key: 'big_tanuki', start: 75, every: 32 }, { key: 'kasa', start: 35, every: 12 }],
    boss: 'boss3', bossAt: 0.7,
    builds: [{ key: 'obake', at: 25 }, { key: 'egg', at: 50 }, { key: 'radio', at: 80 }, { key: 'lamp', at: 110 }, { key: 'giant', at: 150 }, { key: 'obake', at: 190 }, { key: 'radio', at: 230 }],
  },
];
for (const [i, sd] of BATTLE_STAGES.entries()) sd.exp ??= 60 + i * 30; // クリアしたときにデッキの妖怪がもらう経験値

// 章。百鬼夜行を追いかけて、日本 → 世界 → 宇宙へと旅をする。stages は BATTLE_STAGES の番号
export const CHAPTERS = [
  { name: '第一章　西日本編', story: '京都からにげた百鬼夜行を追って、西へ南へ。めざすは沖縄！', stages: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { name: '第二章　東日本編', story: '百鬼夜行の親玉は東へ。名古屋・東京をぬけて北海道へ！', soon: true, places: '愛知県 → 静岡県 → 東京都 → 宮城県 → 青森県 → 北海道' },
  { name: '第三章　世界編', story: '海をこえた百鬼夜行。世界中の妖怪たちとの戦いが始まる！', soon: true, places: '中国 → インド → エジプト → イタリア → イギリス → アメリカ' },
  { name: '第四章　宇宙編', story: 'ついに百鬼夜行は空のかなたへ。月、そして星の海へ！', soon: true, places: '月 → 火星 → 土星の輪 → 星の海 → 百鬼夜行の母星' },
];

// ---------- 妖怪のレベル ----------
// ストーリーをクリアすると、デッキに入れていた妖怪が経験値をもらう。レベルが上がると体力・攻撃が上がる
// 進化は Lv.EVO_LEVEL から（小判も使う）。進化してもレベルはそのまま
export const MAX_LEVEL = 20;
export const EVO_LEVEL = 10;
export const LEVEL_BONUS = 0.08; // 1レベルごとに体力・攻撃 +8%
export const expToNext = (lv) => 40 + lv * 30; // その レベル → 次 に必要な経験値
export const levelPower = (lv) => 1 + (Math.max(1, lv) - 1) * LEVEL_BONUS;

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
  handDelay: 2.5, // カードを使ってから、次の5枚が出るまでの秒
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
