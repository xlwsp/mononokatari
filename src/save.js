import { STARTER_UNITS, UNITS, BUILDINGS, DECK_SIZE, CASTLE_SKINS } from './data.js';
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
  const have = [...owned, ...STARTER_BUILDINGS];
  // 前の版の「編成（team）」は、建築カードを足してデッキにする
  let deck = s.deck || (s.team ? [...s.team, ...STARTER_BUILDINGS] : null) || defaultDeck(owned);
  deck = [...new Set(deck)].filter((k) => isCard(k) && have.includes(k)).slice(0, DECK_SIZE);
  if (deck.length < 3) deck = defaultDeck(owned);
  const rank = { ...newRankData(), ...(s.rank || {}) };
  // 城の見た目（スキン）
  const skins = [...new Set(['castle_default', ...(s.skins || [])])].filter((k) => CASTLE_SKINS[k]);
  const skin = skins.includes(s.skin) ? s.skin : 'castle_default';
  return { coins: s.coins || 0, cleared: s.cleared || [], owned, evolved, deck, rank, skins, skin };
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

/** バトルで使うデッキ：進化した妖怪は進化後の姿にする */
export function battleDeck(save) {
  return save.deck.map((k) => (save.evolved.includes(k) ? UNITS[k].evo : k));
}

// ---------- セーブコード（別の端末に引っ越し・バックアップ用） ----------
const CODE_PREFIX = 'MONO1-';

export function exportCode(save) {
  const data = { c: save.coins, cl: save.cleared, o: save.owned, e: save.evolved, d: save.deck, r: save.rank, s: save.skins, sk: save.skin };
  return CODE_PREFIX + btoa(JSON.stringify(data));
}

/** コードを読み込んでセーブデータを返す。おかしなコードなら null */
export function importCode(code) {
  try {
    const raw = code.trim();
    if (!raw.startsWith(CODE_PREFIX)) return null;
    const d = JSON.parse(atob(raw.slice(CODE_PREFIX.length)));
    if (typeof d.c !== 'number' || !Array.isArray(d.cl) || !Array.isArray(d.o)) return null;
    localStorage.setItem(KEY, JSON.stringify({ coins: d.c, cleared: d.cl, owned: d.o, evolved: d.e, deck: d.d, team: d.t, rank: d.r, skins: d.s, skin: d.sk }));
    return loadSave();
  } catch {
    return null;
  }
}

export function resetSave() {
  localStorage.removeItem(KEY);
}
