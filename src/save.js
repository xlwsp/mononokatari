import { STARTER_UNITS, UNITS, BUILDINGS, DECK_SIZE, CASTLE_SKINS, MAX_LEVEL, expToNext, reachOf, buildOpen } from './data.js';
import { newRankData } from './rank.js';

const KEY = 'mononokatari_save_v2';
export const STARTER_BUILDINGS = Object.keys(BUILDINGS); // 建築カードは最初から全部ある

/** 持っているカード（妖怪＋建築） */
export const ownedCards = (save) => [...save.owned, ...STARTER_BUILDINGS];
const isCard = (k) => UNITS[k] || BUILDINGS[k];

export function defaultDeck(owned) {
  return [...owned, ...STARTER_BUILDINGS].slice(0, DECK_SIZE);
}

export function loadSave() {
  let s = {};
  try {
    s = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {}
  const owned = [...new Set([...STARTER_UNITS, ...(s.owned || [])])].filter((k) => UNITS[k] && !UNITS[k].base);
  const evolved = (s.evolved || []).filter((k) => owned.includes(k));
  // 建物は、ステージを進むと1つずつ使えるようになる（data.js の BUILD_UNLOCK）
  const reach = reachOf(s.cleared || []);
  const openBuilds = STARTER_BUILDINGS.filter((k) => buildOpen(reach, k));
  const have = [...owned, ...openBuilds];
  // 前の版の「編成（team）」は、建築カードを足してデッキにする
  let deck = s.deck || (s.team ? [...s.team, ...STARTER_BUILDINGS] : null) || defaultDeck(owned);
  deck = [...new Set(deck)].filter((k) => isCard(k) && have.includes(k)).slice(0, DECK_SIZE);
  if (deck.length < 3) deck = [...owned, ...openBuilds].slice(0, DECK_SIZE);
  // 新しく使えるようになった建物は、デッキに空きがあれば入れておく
  const seenBuilds = [...new Set([...(s.seenBuilds || []), ...openBuilds])];
  for (const k of openBuilds) if (!(s.seenBuilds || []).includes(k) && !deck.includes(k) && deck.length < DECK_SIZE) deck.push(k);
  const rank = { ...newRankData(), ...(s.rank || {}) };
  // 城の見た目（スキン）
  const skins = [...new Set(['castle_default', ...(s.skins || [])])].filter((k) => CASTLE_SKINS[k]);
  const skin = skins.includes(s.skin) ? s.skin : 'castle_default';
  // 妖怪のレベル（進化前のキーで持つ）{ kodama: { lv: 3, exp: 20 } }
  const levels = {};
  for (const k of owned) {
    const l = s.levels?.[k];
    levels[k] = { lv: Math.min(MAX_LEVEL, Math.max(1, l?.lv | 0 || 1)), exp: Math.max(0, l?.exp | 0) };
  }
  // はじめの1回だけ、月のしずくを 1000 プレゼント（前からのセーブにも1回だけ）
  const gift = !s.dropGift;
  return { coins: s.coins || 0, drops: Math.max(0, s.drops | 0) + (gift ? 1000 : 0), dropGift: true, seenBuilds, cleared: s.cleared || [], owned, evolved, deck, rank, skins, skin, levels };
}

export function writeSave(save) {
  localStorage.setItem(KEY, JSON.stringify(save));
}

/** 仲間を増やす。デッキに空きがあれば入れる */
export function addUnit(save, key) {
  if (save.owned.includes(key)) return false;
  save.owned.push(key);
  if (save.deck.length < DECK_SIZE) save.deck.push(key);
  return true;
}

/** 妖怪のレベル（進化後のキーでもよい） */
export function unitLevel(save, key) {
  const base = UNITS[key]?.base ?? key;
  return save.levels?.[base]?.lv ?? 1;
}

/** 経験値をあげる。上がったレベルの数を返す */
export function addExp(save, key, n) {
  const base = UNITS[key]?.base ?? key;
  if (!UNITS[base]) return 0;
  const l = (save.levels[base] ??= { lv: 1, exp: 0 });
  let ups = 0;
  l.exp += n;
  while (l.lv < MAX_LEVEL && l.exp >= expToNext(l.lv)) {
    l.exp -= expToNext(l.lv);
    l.lv++;
    ups++;
  }
  if (l.lv >= MAX_LEVEL) l.exp = 0;
  return ups;
}

/** バトルで使う、妖怪ごとのレベル { バトルのキー: レベル } */
export function battleLevels(save) {
  const out = {};
  for (const k of battleDeck(save)) if (UNITS[k]) out[k] = unitLevel(save, k);
  return out;
}

/** バトルで使うデッキ：進化した妖怪は進化後の姿にする */
export function battleDeck(save) {
  return save.deck.map((k) => (save.evolved.includes(k) ? UNITS[k].evo : k));
}

// ---------- セーブコード（別の端末に引っ越し・バックアップ用） ----------
const CODE_PREFIX = 'MONO1-';

export function exportCode(save) {
  const data = { c: save.coins, m: save.drops, g: save.dropGift, cl: save.cleared, o: save.owned, e: save.evolved, d: save.deck, r: save.rank, s: save.skins, sk: save.skin, l: save.levels };
  return CODE_PREFIX + btoa(JSON.stringify(data));
}

/** コードを読み込んでセーブデータを返す。おかしなコードなら null */
export function importCode(code) {
  try {
    const raw = code.trim();
    if (!raw.startsWith(CODE_PREFIX)) return null;
    const d = JSON.parse(atob(raw.slice(CODE_PREFIX.length)));
    if (typeof d.c !== 'number' || !Array.isArray(d.cl) || !Array.isArray(d.o)) return null;
    localStorage.setItem(KEY, JSON.stringify({ coins: d.c, drops: d.m, dropGift: d.g, cleared: d.cl, owned: d.o, evolved: d.e, deck: d.d, team: d.t, rank: d.r, skins: d.s, skin: d.sk, levels: d.l }));
    return loadSave();
  } catch {
    return null;
  }
}

export function resetSave() {
  localStorage.removeItem(KEY);
}
