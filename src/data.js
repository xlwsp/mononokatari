// ゲームの数値（仮）。遊びながらここを調整する。
// hp: 体力 / atk: 攻撃力 / range: 射程(px) / rate: 攻撃の間隔(秒) / speed: 移動(px/秒)
// kb: やられるまでに後ろに吹き飛ぶ回数 / area: 範囲攻撃 / time: 'day' 昼型・'night' 夜型・null どちらでもない
// skill: 'moon' 召喚すると夜にする・'sun' 召喚すると昼にする
// vsFloat: 浮いている敵に2倍 / slow: 当てた敵を2秒遅くする

export const TITLE = 'モノノカタリ';
export const SUBTITLE = '-天下統一-';

export const UNITS = {
  suzune: { name: 'スズネ', cost: 75, hp: 120, atk: 16, range: 45, rate: 0.8, speed: 75, kb: 2, time: 'day', air: true, note: '空・安い' },
  kodama: { name: 'コダマ', cost: 100, hp: 240, atk: 38, range: 45, rate: 1.0, speed: 55, kb: 3, time: 'night', note: '近接アタッカー' },
  hakua: { name: 'ハクア', cost: 120, hp: 320, atk: 32, range: 50, rate: 1.0, speed: 48, kb: 3, time: 'day', note: 'バランス型' },
  maimai: { name: 'マイマイ', cost: 150, hp: 800, atk: 8, range: 40, rate: 1.5, speed: 22, kb: 4, time: null, note: '壁' },
  rangyo: { name: 'ランギョ', cost: 200, hp: 170, atk: 42, range: 230, rate: 1.6, speed: 38, kb: 2, time: 'day', note: '遠距離' },
  gekomaru: { name: 'ゲコマル', cost: 250, hp: 420, atk: 60, range: 110, rate: 1.8, speed: 36, kb: 3, time: null, area: true, note: '範囲・中距離' },
  uroko: { name: 'ウロコ', cost: 250, hp: 340, atk: 30, range: 60, rate: 1.0, speed: 46, kb: 3, time: 'night', slow: true, note: '敵を遅くする' },
  kuroro: { name: 'クロロ', cost: 280, hp: 260, atk: 50, range: 80, rate: 1.2, speed: 62, kb: 3, time: 'day', air: true, vsFloat: true, note: '空・空の敵に強い' },
  komori: { name: 'コモリ', cost: 300, hp: 1400, atk: 18, range: 40, rate: 1.6, speed: 18, kb: 5, time: null, note: '重い壁' },
  kohaku: { name: 'コハク', cost: 350, hp: 300, atk: 60, range: 60, rate: 1.1, speed: 52, kb: 3, time: 'night', skill: 'moon', note: '月呼び（夜にする）' },
  sinonome: { name: 'シノノメ', cost: 350, hp: 360, atk: 55, range: 70, rate: 1.2, speed: 46, kb: 3, time: 'day', skill: 'sun', note: '日招き（昼にする）' },
  nejimaru: { name: 'ネジマル', cost: 400, hp: 460, atk: 85, range: 170, rate: 2.2, speed: 26, kb: 3, time: 'night', area: true, air: true, note: '空・範囲の遠距離' },
  nekomata: { name: 'ネコマタ', cost: 380, hp: 620, atk: 70, range: 55, rate: 0.9, speed: 60, kb: 3, time: 'night', note: 'コダマの進化（仮）' },
};

export const ENEMIES = {
  zako_ghost: { name: '傘幽霊', hp: 90, atk: 8, range: 40, rate: 1.1, speed: 36, kb: 1, time: 'night', air: true, reward: 20, size: 80 },
  zako_lantern: { name: '提灯', hp: 120, atk: 10, range: 40, rate: 1.3, speed: 32, kb: 1, time: 'night', air: true, reward: 25, size: 85 },
  oni_mask: { name: '鬼面', hp: 260, atk: 24, range: 50, rate: 1.3, speed: 36, kb: 2, time: 'night', reward: 50 },
  kasa: { name: 'からかさ', hp: 140, atk: 16, range: 45, rate: 0.9, speed: 85, kb: 2, time: null, reward: 40 },
  boss1: { name: '大提灯', hp: 1600, atk: 45, range: 90, rate: 2.2, speed: 18, kb: 5, time: 'night', area: true, air: true, reward: 300, size: 170, boss: true },
  fox: { name: '狐', hp: 260, atk: 24, range: 100, rate: 1.7, speed: 46, kb: 2, time: 'night', reward: 65 },
  tanuki: { name: '狸', hp: 750, atk: 16, range: 45, rate: 1.6, speed: 24, kb: 3, time: null, reward: 75, size: 110 },
  boss2: { name: '大蛇', hp: 2000, atk: 45, range: 120, rate: 2.2, speed: 16, kb: 5, time: 'night', area: true, reward: 500, size: 190, boss: true },
  red_oni: { name: '赤鬼', hp: 1200, atk: 65, range: 70, rate: 1.9, speed: 24, kb: 3, time: 'night', area: true, reward: 160, size: 140 },
  big_tanuki: { name: '大狸', hp: 1600, atk: 32, range: 50, rate: 1.7, speed: 20, kb: 3, time: null, reward: 160, size: 140 },
  boss3: { name: '獅子', hp: 4500, atk: 70, range: 110, rate: 2.2, speed: 18, kb: 6, time: 'night', area: true, reward: 800, size: 200, boss: true },
};

// spawns: start 秒から every 秒ごとに出る
// air: true の敵は空を飛ぶ（地上の近接では攻撃できない）
// power: 敵の体力・攻撃の倍率（建築や強化カードがあるぶん、敵も強め）
// boss: 敵陣のHPが bossAt 以下になったら1回だけ出る
// unlock: クリアすると仲間になる妖怪
export const BATTLE_STAGES = [
  {
    name: 'はじめての戦い', bg: 'forest', baseHp: 1500, reward: 50, tutorial: true, unlock: 'maimai',
    spawns: [{ key: 'kasa', start: 10, every: 12 }, { key: 'zako_ghost', start: 50, every: 18 }],
  },
  {
    name: '鎮守の森', bg: 'forest', baseHp: 3500, power: 1.4, reward: 150, unlock: 'rangyo',
    spawns: [
      { key: 'zako_ghost', start: 3, every: 6 },
      { key: 'zako_lantern', start: 15, every: 10 },
      { key: 'kasa', start: 35, every: 16 },
      { key: 'oni_mask', start: 55, every: 20 },
    ],
    boss: 'boss1', bossAt: 0.5,
  },
  {
    name: '川辺の村', bg: 'riverside', baseHp: 5000, power: 1.55, reward: 250, unlock: 'kohaku',
    spawns: [
      { key: 'zako_ghost', start: 3, every: 7 },
      { key: 'zako_lantern', start: 10, every: 11 },
      { key: 'kasa', start: 30, every: 20 },
      { key: 'fox', start: 50, every: 30 },
      { key: 'tanuki', start: 75, every: 32 },
    ],
    boss: 'boss2', bossAt: 0.5,
  },
  {
    name: '山寺', bg: 'temple', baseHp: 6000, power: 1.4, reward: 400, unlock: 'gekomaru',
    spawns: [
      { key: 'zako_lantern', start: 3, every: 7 },
      { key: 'oni_mask', start: 15, every: 15 },
      { key: 'fox', start: 30, every: 18 },
      { key: 'tanuki', start: 45, every: 26 },
      { key: 'red_oni', start: 100, every: 45 },
      { key: 'big_tanuki', start: 130, every: 50 },
    ],
    boss: 'boss3', bossAt: 0.5,
  },
];

// 最初からいる仲間。ほかはステージクリア（BATTLE_STAGES の unlock）か小判で仲間にする
export const STARTER_UNITS = ['kodama', 'suzune', 'hakua'];
export const SHOP_PRICES = { uroko: 300, kuroro: 350, komori: 400, sinonome: 450, nejimaru: 600, nekomata: 700 };

// ---------- 建築物 ----------
// 自分の城の後ろ（建築エリア）に建てる。建てると、デッキのそのカードは「〇〇強化」カードに変わる（Lv3まで）
// air: 風船で空に浮かぶ防衛建築（占領エリアが広がると前に進む）
export const BUILDINGS = {
  ballista: {
    name: '風船バリスタ', icon: '🎈', air: true, cost: [200, 160, 240],
    note: '風船で浮かぶ弓。空も地上も撃つ', short: '空も地上も撃つ',
    lv: [{ hp: 450, atk: 26, rate: 1.6, range: 340 }, { hp: 650, atk: 40, rate: 1.35, range: 370 }, { hp: 850, atk: 58, rate: 1.1, range: 400 }],
  },
  spring: {
    name: '妖力の泉', icon: '⛲', cost: [150, 150, 230],
    note: '妖力がたまるのが速くなる', short: '妖力が速くたまる',
    lv: [{ rate: 5 }, { rate: 10 }, { rate: 15 }],
  },
  dojo: {
    name: '修行場', icon: '⛩', cost: [220, 200, 300],
    note: 'これから出す妖怪が強くなる', short: '妖怪が強くなる',
    lv: [{ boost: 0.1 }, { boost: 0.2 }, { boost: 0.3 }],
  },
  shrine: {
    name: '祈祷所', icon: '🔔', cost: [180, 150, 230],
    note: '城と、自分の占領エリアの味方を回復', short: '城と味方を回復',
    lv: [{ castle: 5, heal: 0.015 }, { castle: 9, heal: 0.025 }, { castle: 13, heal: 0.035 }],
  },
};
export const BUILD_MAX = 3;

// ---------- デッキ外の共通カード（毎回ランダムに2枚出る） ----------
export const COMMON_CARDS = {
  c_atk: { name: '攻撃強化', icon: '⚔', cost: 140, note: '味方全員の攻撃 +10%' },
  c_hp: { name: 'HP強化', icon: '❤', cost: 140, note: '味方全員の体力 +15%' },
  c_repair: { name: '城の修理', icon: '🔨', cost: 120, note: '城の体力を 15% 回復' },
  c_rush: { name: '突撃の太鼓', icon: '🥁', cost: 100, note: '味方全員 10秒間 速さ1.5倍' },
  c_bind: { name: '金縛り', icon: '🌀', cost: 160, note: '敵を3秒止める' },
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
  playerBaseHp: 3000,
  baseDamage: 0.5, // 城へのダメージは半分（城は固い）
  timeLimit: 300, // 5分
  dayNightSeconds: 60, // 昼夜が入れ替わる間隔
  duskSeconds: 10, // 夜になる前の夕方（建てるなら今のうち）
  favored: { atk: 1.2, speed: 1.1 }, // 得意な時間帯
  unfavored: { atk: 0.9, speed: 1 }, // 苦手な時間帯
  nightEnemy: 1.25, // 夜は百鬼夜行（ストーリーの敵）が強くなる
  yoryokuRate: 24, // 妖力が1秒にたまる量（妖力の泉で増える）
  yoryokuMax: 1500,
  dropRate: 0.35, // 倒した敵のコストのうち、妖力として落ちる割合
  dropLife: 9, // 落ちた妖力が消えるまでの秒
  areaSpeed: 1.3, // 自分の占領エリアでは移動が速い
  rerollCost: 30, // 手札の引き直し
};
