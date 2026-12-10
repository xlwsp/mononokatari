// デッキ編成：タブでしぼりこみ → 大きなカードの一覧 → 右に くわしい説明 → 下にデッキ10枠
import { sfx } from './sfx.js';
import { W, H } from './backgrounds.js';
import { UNITS, BUILDINGS, BASE_UNITS, BATTLE_STAGES, SHOP_PRICES, DECK_SIZE, UNIT_TEXT, EVO_LEVEL, MAX_LEVEL, evoPrice, expToNext, levelPower, DIST, SPEED, DROP, BUILD_UNLOCK, reachOf, buildOpen, CHAPTERS } from './data.js';
import { loadSave, writeSave, addUnit, unitLevel, addExp } from './save.js';
import { text, brush, button, panel, makeCard, WASHI, KIN, SHU } from './ui.js';

const TABS = [
  { key: 'all', name: 'すべて' },
  { key: 'アタッカー', name: 'アタッカー' },
  { key: 'タンカー', name: 'タンカー' },
  { key: 'シューター', name: 'シューター' },
  { key: 'サポーター', name: 'サポーター' },
  { key: 'build', name: '建物' },
];
const GRID = { x: 20, y: 130, w: 760, h: 440, cols: 6, cw: 124, ch: 148 };
const DET = { x: 796, y: 120, w: 464, h: 456 };
const DECK_Y = 586; // デッキの10枠の板の上のはし

/** ゲージ（r は 0〜1） */
function gauge(g, x, y, w, h, r, color = 0x7ad6ff) {
  g.fillStyle(0x1a0909, 1).fillRoundedRect(x, y, w, h, h / 2 - 1);
  g.fillStyle(color, 1).fillRoundedRect(x + 2, y + 2, Math.max(4, (w - 4) * Math.min(1, r)), h - 4, h / 2 - 3);
  return g;
}

export class DeckScene extends Phaser.Scene {
  constructor() {
    super('deck');
  }

  create() {
    this.save = loadSave();
    this.pour = null;
    this.pop = null;
    this.tab = 'all';
    this.sel = this.save.deck.find((k) => UNITS[k]) ?? BASE_UNITS[0];
    this.scroll = 0;
    if (this.textures.exists('field_day')) this.add.image(-200, 0, 'field_day').setOrigin(0).setDisplaySize(W * 2, 768);
    this.add.rectangle(W / 2, H / 2, W, H, 0x0e0a1f, 0.62);
    brush(this, 24, 10, 'デッキ編成', 36, KIN);
    this.coinText = brush(this, W - 230, 18, '', 26, KIN).setOrigin(1, 0);
    button(this, W - 110, 38, 170, 52, '◀ もどる', () => this.scene.start('menu'), { size: 20 });

    // タブ
    this.tabBtns = TABS.map((t, i) => button(this, 82 + i * 126, 100, 118, 40, t.name, () => this.setTab(t.key), { size: 16 }));

    // カードの一覧（はみ出すぶんはスクロール）
    panel(this, GRID.x - 6, GRID.y - 6, GRID.w + 12, GRID.h + 12, { alpha: 0.7 });
    this.grid = this.add.container(0, 0);
    const maskG = this.make.graphics({ add: false });
    maskG.fillStyle(0xffffff).fillRect(GRID.x, GRID.y, GRID.w, GRID.h);
    this.grid.setMask(maskG.createGeometryMask());
    this.scrollBar = this.add.graphics();
    this.input.on('wheel', (p, o, dx, dy) => !this.pop && this.scrollBy(dy));
    // タップ・スクロール・ドラッグ（デッキに入れる／外す／並びかえ）をまとめてあつかう
    Object.assign(this, { press: null, ghost: null, holdTimer: null });
    this.input.on('pointerdown', (p, over) => this.onDown(p, over));
    this.input.on('pointermove', (p) => this.onMove(p));
    this.input.on('pointerup', (p) => this.onUp(p));

    // くわしい説明
    panel(this, DET.x, DET.y, DET.w, DET.h);
    this.detail = this.add.container(0, 0);

    // デッキの10枠
    panel(this, 14, DECK_Y, W - 28, 126, { alpha: 0.9 });
    this.deckTitle = brush(this, 30, 600, '', 22, KIN);
    this.deckRow = this.add.container(0, 0);
    text(this, 30, 676, 'カードをドラッグで\n入れる・外す・並びかえ', 12, '#d8c8a8');
    this.dropMark = this.add.graphics().setDepth(90);
    this.toast = text(this, 450, 32, '', 20, KIN, { stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5).setDepth(300);

    this.setTab('all');
  }

  // ---------- 一覧 ----------
  keysOf(tab) {
    if (tab === 'build') return Object.keys(BUILDINGS);
    if (tab === 'all') return [...BASE_UNITS, ...Object.keys(BUILDINGS)];
    return BASE_UNITS.filter((k) => UNIT_TEXT[k][0] === tab);
  }

  owned(key) {
    if (BUILDINGS[key]) return buildOpen(reachOf(this.save.cleared), key); // 建物はステージを進むと使える
    return this.save.owned.includes(key);
  }

  /** まだ使えない建物：どこまで進めば使えるか */
  buildWhen(key) {
    const sd = BATTLE_STAGES[(BUILD_UNLOCK[key] ?? 1) - 1];
    return `「${sd?.area ?? ''} ${sd?.name ?? ''}」をクリアすると使える`;
  }

  /** 進化していたら進化後のキー */
  shown(key) {
    return this.save.evolved.includes(key) ? UNITS[key].evo : key;
  }

  setTab(t) {
    this.tab = t;
    this.tabBtns.forEach((b, i) => b.setFill(TABS[i].key === t ? 0xffd36a : 0xfff4dc));
    this.scroll = 0;
    this.drawGrid();
    this.drawDetail();
    this.drawDeck();
  }

  drawGrid() {
    this.grid.removeAll(true);
    const keys = this.keysOf(this.tab);
    keys.forEach((key, i) => {
      const x = GRID.x + 8 + GRID.cw / 2 + (i % GRID.cols) * GRID.cw;
      const y = GRID.y + 8 + GRID.ch / 2 + Math.floor(i / GRID.cols) * GRID.ch;
      const owned = this.owned(key);
      const isUnit = !!UNITS[key];
      const c = makeCard(this, x, y, this.shown(key), 1, { lv: owned && isUnit ? unitLevel(this.save, key) : null });
      if (!owned) {
        c.icon.setTint(0x111111);
        const sh = this.add.graphics();
        sh.fillStyle(0x000000, 0.45).fillRoundedRect(-c.cardW / 2, -c.cardH / 2, c.cardW, c.cardH, 10);
        c.add([sh, text(this, 0, -8, '🔒', 26).setOrigin(0.5)]);
      }
      const n = this.save.deck.indexOf(key);
      if (n >= 0) {
        // デッキに入っている：朱の印に番号
        const g = this.add.graphics();
        g.lineStyle(4, 0xe8583a, 1).strokeRoundedRect(-c.cardW / 2 - 2, -c.cardH / 2 - 2, c.cardW + 4, c.cardH + 4, 10);
        g.fillStyle(0xc8371d, 1).fillCircle(-c.cardW / 2 + 6, c.cardH / 2 - 6, 13);
        c.add([g, text(this, -c.cardW / 2 + 6, c.cardH / 2 - 6, `${n + 1}`, 14, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5)]);
      }
      if (key === this.sel) {
        const g = this.add.graphics();
        g.lineStyle(3, 0xf4dc95, 1).strokeRoundedRect(-c.cardW / 2 - 6, -c.cardH / 2 - 6, c.cardW + 12, c.cardH + 12, 12);
        c.addAt(g, 0);
      }
      c.setSize(c.cardW, c.cardH).setInteractive({ useHandCursor: true });
      Object.assign(c, { cardKey: key, from: 'grid' });
      this.grid.add(c);
    });
    this.maxScroll = Math.max(0, Math.ceil(keys.length / GRID.cols) * GRID.ch + 16 - GRID.h);
    this.setScroll(this.scroll);
  }

  scrollBy(d) {
    this.setScroll(this.scroll + d);
  }

  setScroll(v) {
    this.scroll = Phaser.Math.Clamp(v, 0, this.maxScroll);
    this.grid.y = -this.scroll;
    const g = this.scrollBar;
    g.clear();
    if (!this.maxScroll) return;
    const h = (GRID.h * GRID.h) / (GRID.h + this.maxScroll);
    g.fillStyle(0xd9b45a, 0.8).fillRoundedRect(GRID.x + GRID.w - 6, GRID.y + (this.scroll / this.maxScroll) * (GRID.h - h), 5, h, 3);
  }

  select(key) {
    this.sel = key;
    this.drawGrid();
    this.drawDetail();
  }

  // ---------- くわしい説明 ----------
  drawDetail() {
    const D = this.detail;
    D.removeAll(true);
    const add = (o) => (D.add(o), o);
    const key = this.sel;
    const x0 = DET.x + 24;
    const cx = DET.x + DET.w / 2;
    const owned = this.owned(key);
    const sk = this.shown(key);
    const tex = this.textures.exists(sk) ? sk : null;
    if (tex) {
      const im = add(this.add.image(DET.x + 92, DET.y + 108, tex));
      im.setScale(Math.min(130 / im.height, 150 / im.width));
      if (!owned) im.setTint(0x111111);
    } else add(text(this, DET.x + 92, DET.y + 108, BUILDINGS[key]?.icon ?? '？', 72).setOrigin(0.5));

    if (UNITS[key]) {
      const def = UNITS[sk];
      const [role, desc] = UNIT_TEXT[key];
      const lv = unitLevel(this.save, key);
      const l = this.save.levels[key] ?? { lv: 1, exp: 0 };
      add(brush(this, DET.x + 180, DET.y + 30, owned ? def.name : '？？？', 32, KIN));
      add(text(this, DET.x + 182, DET.y + 76, `【${role}】${def.air ? '空' : '地上'}・${{ melee: '近接', mid: '中距離', far: '遠隔' }[def.reach]}`, 16, WASHI));
      if (owned) {
        add(brush(this, DET.x + 182, DET.y + 100, `Lv ${lv}`, 28, KIN));
        // 経験値のゲージ（見るだけ。強化は「レベル強化」の画面で）
        const need = expToNext(lv);
        gauge(add(this.add.graphics()), DET.x + 270, DET.y + 112, 170, 16, lv >= MAX_LEVEL ? 1 : l.exp / need);
        add(text(this, DET.x + 355, DET.y + 136, lv >= MAX_LEVEL ? '最大レベル！' : `次のレベルまで ${Math.ceil(need - l.exp)}`, 12, WASHI).setOrigin(0.5));
        const lb = add(button(this, DET.x + 318, DET.y + 170, 240, 48, '💧 レベル強化', () => this.openPop(key), { size: 19, fill: 0x9fe0ff }));
        // しずくがあるときは、ボタンをふわふわ光らせて目立たせる
        if (lv < MAX_LEVEL && this.save.drops > 0) this.tweens.add({ targets: lb, scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      // 能力の数字（レベルのぶん強くなっている）
      const p = levelPower(owned ? lv : 1);
      const stats = [
        ['体力', Math.round(def.hp * p)],
        ['攻撃', `${Math.round(def.atk * p)}${def.hits ? ` ×${def.hits}` : ''}`],
        ['攻撃の間', `${def.rate}秒`],
        ['とどく距離', Math.round(def.range * DIST)],
        ['速さ', Math.round(def.speed * SPEED)],
        ['使う妖力', def.cost],
      ];
      stats.forEach(([a, b], i) => {
        const sx = x0 + (i % 2) * 214;
        const sy = DET.y + 196 + Math.floor(i / 2) * 32;
        add(text(this, sx, sy, a, 16, '#d8c8a8'));
        add(text(this, sx + 190, sy, `${b}`, 18, WASHI, { fontStyle: 'bold' }).setOrigin(1, 0));
      });
      add(text(this, x0, DET.y + 298, `${desc}（${def.note}）`, 16, WASHI, { wordWrap: { width: DET.w - 48, useAdvancedWrap: true } }));
      // ボタン
      const by = DET.y + DET.h - 44;
      if (!owned) {
        const i = BATTLE_STAGES.findIndex((s) => s.unlock === key);
        const price = SHOP_PRICES[key];
        if (price) add(button(this, cx, by, 300, 56, `小判 ${price} で仲間にする`, () => this.buy(key), { size: 20, fill: 0xffd36a }));
        add(text(this, cx, by - 46, i >= 0 ? `「${BATTLE_STAGES[i].name}」をクリアすると仲間になる` : '', 15, WASHI).setOrigin(0.5));
      } else {
        const inDeck = this.save.deck.includes(key);
        add(button(this, cx - 112, by, 210, 56, inDeck ? 'デッキから外す' : 'デッキに入れる', () => this.toggle(key), { size: 19, fill: inDeck ? undefined : 0xffd36a }));
        const u = UNITS[key];
        if (this.save.evolved.includes(key)) add(text(this, cx + 112, by, '✨ 進化ずみ', 18, KIN).setOrigin(0.5));
        else {
          const ok = lv >= EVO_LEVEL;
          const b = add(button(this, cx + 112, by, 210, 56, ok ? `✨ 進化 小判${evoPrice(key)}` : `✨ 進化は Lv${EVO_LEVEL}から`, () => this.evolve(key), { size: 16 }));
          b.setEnabled(ok);
          add(text(this, cx + 112, by - 40, `→ ${UNITS[u.evo].name}（使う妖力 ${u.cost}→${UNITS[u.evo].cost}）`, 14, '#d8c8a8').setOrigin(0.5));
        }
      }
    } else {
      const b = BUILDINGS[key];
      add(brush(this, DET.x + 180, DET.y + 30, b.name, 32, KIN));
      add(text(this, DET.x + 182, DET.y + 76, b.air ? '【防衛】風船で空に浮かぶ' : '【施設】城の後ろに建てる', 16, WASHI));
      add(text(this, DET.x + 182, DET.y + 104, `建てる 妖力${b.cost[0]}　最大 Lv${b.lv.length}`, 16, KIN));
      add(text(this, x0, DET.y + 196, b.note, 18, WASHI, { wordWrap: { width: DET.w - 48, useAdvancedWrap: true } }));
      add(text(this, x0, DET.y + 270, `強化の妖力：${b.cost.slice(1).map((c, i) => `Lv${i + 2}:${c}`).join('　')}`, 15, '#d8c8a8', { wordWrap: { width: DET.w - 48, useAdvancedWrap: true } }));
      add(text(this, x0, DET.y + 320, '建てたカードは「強化」カードに変わり、バトルの中でレベルアップする。', 15, '#d8c8a8', { wordWrap: { width: DET.w - 48, useAdvancedWrap: true } }));
      const inDeck = this.save.deck.includes(key);
      if (owned) add(button(this, cx, DET.y + DET.h - 44, 260, 56, inDeck ? 'デッキから外す' : 'デッキに入れる', () => this.toggle(key), { size: 20, fill: inDeck ? undefined : 0xffd36a }));
      else add(text(this, cx, DET.y + DET.h - 44, this.buildWhen(key), 16, KIN, { align: 'center' }).setOrigin(0.5));
    }
  }

  // ---------- レベル強化の画面（ポップ）：ここで「長押しで強化」 ----------
  openPop(key) {
    this.closePop(false);
    this.pop = { key, layer: this.add.container(0, 0).setDepth(200) };
    const L = this.pop.layer;
    L.add(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.6).setInteractive()); // うしろを押せないように
    L.add(panel(this, W / 2 - 340, 90, 680, 540));
    this.pop.body = this.add.container(0, 0);
    L.add(this.pop.body);
    L.add(button(this, W / 2 + 290, 122, 64, 48, '×', () => this.closePop(), { size: 24 }));
    // 長押しのボタン（押しているあいだ しずくが流れこむ。はなすと止まる）
    const hb = button(this, W / 2, 560, 380, 76, '💧 長押しで強化', () => this.startPour(key), { size: 26, fill: 0x9fe0ff });
    L.add(hb);
    this.pop.hold = hb;
    this.tweens.add({ targets: hb, scale: 1.05, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    L.setAlpha(0);
    this.tweens.add({ targets: L, alpha: 1, duration: 150 });
    this.drawPop();
  }

  closePop(refresh = true) {
    this.pour = null;
    if (!this.pop) return;
    this.pop.layer.destroy();
    this.pop = null;
    writeSave(this.save);
    if (refresh) this.refreshAll();
  }

  /** ポップの中身（レベルが上がるたびに作り直す） */
  drawPop() {
    const P = this.pop;
    if (!P) return;
    const B = P.body;
    B.removeAll(true);
    const key = P.key;
    const def = UNITS[this.shown(key)];
    const lv = unitLevel(this.save, key);
    const cx = W / 2;
    B.add(brush(this, cx, 128, 'レベル強化', 34, KIN).setOrigin(0.5));
    const im = this.add.image(cx - 190, 300, this.shown(key));
    im.setScale(Math.min(170 / im.height, 190 / im.width));
    B.add(im);
    this.tweens.add({ targets: im, y: 292, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    B.add(brush(this, cx - 190, 410, def.name, 28, WASHI).setOrigin(0.5));
    P.lv = brush(this, cx + 110, 196, `Lv ${lv}`, 52, KIN).setOrigin(0.5);
    B.add(P.lv);
    // ゲージ
    P.g = this.add.graphics();
    P.need = text(this, cx + 110, 280, '', 16, WASHI).setOrigin(0.5);
    B.add([P.g, P.need]);
    // 今 → 次のレベル
    const now = levelPower(lv);
    const nxt = levelPower(Math.min(MAX_LEVEL, lv + 1));
    const rows = [['体力', def.hp], ['攻撃', def.atk]];
    rows.forEach(([a, v], i) => {
      const y = 330 + i * 40;
      B.add(text(this, cx - 30, y, a, 20, '#d8c8a8'));
      B.add(text(this, cx + 60, y, `${Math.round(v * now)}`, 22, WASHI, { fontStyle: 'bold' }));
      if (lv < MAX_LEVEL) B.add(text(this, cx + 150, y, `→ ${Math.round(v * nxt)}`, 22, '#9fe0ff', { fontStyle: 'bold' }));
    });
    P.drops = text(this, cx, 474, '', 22, '#9fe0ff', { fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5);
    B.add(P.drops);
    B.add(text(this, cx, 506, '押しているあいだ、しずくが流れこむ（長く押すほど速い）', 15, WASHI).setOrigin(0.5));
    P.hold.setEnabled(lv < MAX_LEVEL && this.save.drops > 0);
    this.drawPopGauge();
  }

  drawPopGauge() {
    const P = this.pop;
    if (!P) return;
    const lv = unitLevel(this.save, P.key);
    const l = this.save.levels[P.key] ?? { lv: 1, exp: 0 };
    const need = expToNext(lv);
    gauge(P.g.clear(), W / 2 - 40, 238, 300, 24, lv >= MAX_LEVEL ? 1 : l.exp / need, this.pour ? 0xbff0ff : 0x7ad6ff);
    P.need.setText(lv >= MAX_LEVEL ? '最大レベル！' : `次のレベルまで ${Math.ceil(need - l.exp)}`);
    P.drops.setText(`${DROP.icon} ${DROP.name}　${this.save.drops}`);
  }

  startPour(key) {
    if (unitLevel(this.save, key) >= MAX_LEVEL) return this.say('もう最大レベル！');
    if (this.save.drops < 1) return this.say(`${DROP.name}がない。ストーリーで集めよう`);
    this.pour = { key, t: 0, acc: 0 };
  }

  stopPour() {
    if (!this.pour) return;
    this.pour = null;
    writeSave(this.save);
    this.drawPop();
  }

  update(time, delta) {
    const P = this.pour;
    if (!P || !this.pop) return;
    const dt = delta / 1000;
    P.t += dt;
    const save = this.save;
    const lv = unitLevel(save, P.key);
    // 押しているあいだ、だんだん速く流れこむ（1レベルぶんを、はじめは約1.5秒、長押しで速く）
    const need = expToNext(lv);
    P.acc += need * dt * (0.7 + P.t * 0.9);
    const n = Math.min(Math.floor(P.acc), save.drops);
    if (n > 0) {
      P.acc -= n;
      save.drops -= n;
      if (addExp(save, P.key, n)) {
        sfx('orb', { rate: 1.3 });
        this.say(`レベルアップ！ Lv${unitLevel(save, P.key)}`);
        this.cameras.main.flash(150, 200, 240, 255);
        this.drawPop();
        this.tweens.add({ targets: this.pop.lv, scale: 1.4, duration: 140, yoyo: true });
      }
    }
    this.drawPopGauge();
    this.coinText.setText(this.money());
    if (save.drops < 1 || unitLevel(save, P.key) >= MAX_LEVEL) {
      if (save.drops < 1) this.say(`${DROP.name}がなくなった`);
      this.stopPour();
    }
  }

  money() {
    return `小判 ${this.save.coins}　${DROP.icon}${this.save.drops}`;
  }

  // ---------- デッキの10枠 ----------
  drawDeck() {
    const R = this.deckRow;
    R.removeAll(true);
    const deck = this.save.deck;
    this.deckTitle.setText(`デッキ ${deck.length}/${DECK_SIZE}`);
    for (let i = 0; i < DECK_SIZE; i++) {
      const x = 220 + i * 104;
      const y = 650;
      const key = deck[i];
      if (!key) {
        const g = this.add.graphics();
        g.lineStyle(2, 0xd9b45a, 0.5).strokeRoundedRect(x - 40, y - 47, 80, 94, 8);
        R.add([g, text(this, x, y, `${i + 1}`, 18, '#8a7a68').setOrigin(0.5)]);
        continue;
      }
      const c = makeCard(this, x, y, this.shown(key), 0.67, { lv: UNITS[key] ? unitLevel(this.save, key) : null });
      c.setSize(c.cardW, c.cardH).setInteractive({ useHandCursor: true });
      Object.assign(c, { cardKey: key, from: 'deck' });
      R.add(c);
    }
    const units = deck.filter((k) => UNITS[k]).length;
    this.deckTitle.setText(`デッキ ${deck.length}/${DECK_SIZE}\n妖怪${units}・建物${deck.length - units}`);
    this.coinText.setText(this.money());
  }

  // ---------- タップとドラッグ ----------
  inGrid(p) {
    return p.x > GRID.x && p.x < GRID.x + GRID.w && p.y > GRID.y && p.y < GRID.y + GRID.h;
  }

  onDown(p, over) {
    this.endPress();
    if (this.pop) return; // レベル強化の画面が出ているあいだは、うしろをさわらない
    const o = over.find((g) => g.cardKey);
    const ok = o && (o.from === 'deck' || this.inGrid(p)); // 一覧からはみ出して見えないカードはさわれない
    if (ok) {
      this.press = { key: o.cardKey, from: o.from, x: p.x, y: p.y, s: this.scroll, mode: null };
      // 少し長押ししたら、そのままつまみ上げる
      this.holdTimer = this.time.delayedCall(260, () => this.press && !this.press.mode && this.startDrag(p));
    } else if (this.inGrid(p)) this.press = { key: null, from: 'grid', x: p.x, y: p.y, s: this.scroll, mode: 'scroll' };
  }

  onMove(p) {
    const pr = this.press;
    if (!pr || !p.isDown) return;
    const dx = p.x - pr.x;
    const dy = p.y - pr.y;
    if (!pr.mode && Math.hypot(dx, dy) > 8) {
      // デッキのカード・横に動かした → つまむ。一覧で縦に動かした → スクロール
      if (pr.from === 'deck' || Math.abs(dx) > Math.abs(dy)) this.startDrag(p);
      else pr.mode = 'scroll';
    }
    if (pr.mode === 'scroll') {
      this.setScroll(pr.s - dy);
      // スクロールのつもりでも、一覧の下（デッキの方）まで引っぱったら つまむ
      if (pr.key && p.y > GRID.y + GRID.h + 8) {
        this.setScroll(pr.s);
        this.startDrag(p);
      }
    }
    if (pr.mode === 'drag') {
      this.ghost.setPosition(p.x, p.y);
      this.drawDropMark(p);
    }
  }

  onUp(p) {
    this.stopPour();
    const pr = this.press;
    if (pr?.key && !pr.mode) this.tap(pr.key, pr.from);
    else if (pr?.mode === 'drag') this.drop(p);
    this.endPress();
  }

  endPress() {
    this.holdTimer?.remove();
    this.ghost?.destroy();
    this.dropMark.clear();
    Object.assign(this, { press: null, ghost: null, holdTimer: null });
  }

  tap(key, from) {
    // 1回目のタップで説明、もう一度でデッキに入れる／外す
    if (this.sel === key) return this.toggle(key);
    if (from === 'deck') {
      this.sel = key;
      if (!this.keysOf(this.tab).includes(key)) this.tab = 'all';
      return this.setTab(this.tab);
    }
    this.select(key);
  }

  startDrag(p) {
    const pr = this.press;
    if (!this.owned(pr.key)) {
      pr.mode = 'none';
      return this.say(BUILDINGS[pr.key] ? 'まだ使えない建物だよ' : 'まだ仲間になっていないよ');
    }
    pr.mode = 'drag';
    if (this.sel !== pr.key) {
      this.sel = pr.key;
      this.drawDetail();
    }
    this.ghost = makeCard(this, p.x, p.y, this.shown(pr.key), 0.85, { lv: UNITS[pr.key] ? unitLevel(this.save, pr.key) : null }).setDepth(100).setAlpha(0.92);
    this.tweens.add({ targets: this.ghost, angle: { from: -6, to: 6 }, duration: 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.drawDropMark(p);
  }

  /** デッキの枠の何番目に置くか */
  slotAt(p) {
    return Phaser.Math.Clamp(Math.round((p.x - 220) / 104), 0, DECK_SIZE - 1);
  }

  drawDropMark(p) {
    const g = this.dropMark;
    g.clear();
    const deck = this.save.deck;
    const inDeck = deck.includes(this.press.key);
    if (p.y > DECK_Y) {
      g.lineStyle(4, 0xffd36a, 1).strokeRoundedRect(14, DECK_Y, W - 28, 126, 12);
      const full = !inDeck && deck.length >= DECK_SIZE;
      const i = Math.min(this.slotAt(p), full ? DECK_SIZE - 1 : deck.length - (inDeck ? 1 : 0));
      const x = 220 + i * 104;
      if (full) g.lineStyle(4, 0xe8583a, 1).strokeRoundedRect(x - 44, 650 - 51, 88, 102, 10); // 入れかえ
      else g.fillStyle(0xffd36a, 1).fillRoundedRect(x - 52 - 3, 650 - 50, 6, 100, 3); // ここに入る
    } else if (inDeck) {
      g.fillStyle(0xc8371d, 0.25).fillRect(GRID.x, GRID.y, GRID.w, GRID.h);
      g.lineStyle(4, 0xe8583a, 1).strokeRect(GRID.x, GRID.y, GRID.w, GRID.h);
    }
  }

  drop(p) {
    const { key } = this.press;
    const deck = this.save.deck;
    const idx = deck.indexOf(key);
    const units = (d) => d.filter((k) => UNITS[k]).length;
    if (p.y > DECK_Y) {
      if (idx >= 0) {
        // 並びかえ
        deck.splice(idx, 1);
        deck.splice(Math.min(this.slotAt(p), deck.length), 0, key);
        this.say('並びかえた');
      } else if (deck.length >= DECK_SIZE) {
        // いっぱい：置いたところのカードと入れかえ
        const j = this.slotAt(p);
        const next = deck.slice();
        next[j] = key;
        if (!units(next)) return this.say('妖怪は1体以上入れてね');
        const out = deck[j];
        deck[j] = key;
        this.say(`${this.cardName(out)} と入れかえた`);
      } else {
        deck.splice(Math.min(this.slotAt(p), deck.length), 0, key);
        this.say('デッキに入れた！');
      }
    } else if (idx >= 0) {
      if (UNITS[key] && units(deck) <= 1) return this.say('妖怪は1体以上入れてね');
      deck.splice(idx, 1);
      this.say('デッキから外した');
    } else return;
    writeSave(this.save);
    this.refreshAll();
  }

  cardName(key) {
    return UNITS[key] ? UNITS[this.shown(key)].name : BUILDINGS[key].name;
  }

  // ---------- 操作 ----------
  toggle(key) {
    const save = this.save;
    if (!this.owned(key)) return this.say(BUILDINGS[key] ? 'まだ使えない建物だよ' : 'まだ仲間になっていないよ');
    const i = save.deck.indexOf(key);
    if (i >= 0) {
      if (UNITS[key] && save.deck.filter((k) => UNITS[k]).length <= 1) return this.say('妖怪は1体以上入れてね');
      save.deck.splice(i, 1);
      this.say('デッキから外した');
    } else if (save.deck.length < DECK_SIZE) {
      save.deck.push(key);
      this.say('デッキに入れた！');
    } else return this.say(`デッキは${DECK_SIZE}枚まで。先に1枚外してね`);
    writeSave(save);
    this.refreshAll();
  }

  buy(key) {
    const price = SHOP_PRICES[key];
    if (this.save.coins < price) return this.say(`小判が足りない（あと ${price - this.save.coins}）`);
    this.save.coins -= price;
    addUnit(this.save, key);
    writeSave(this.save);
    this.say(`${UNITS[key].name}が仲間になった！`);
    this.refreshAll();
  }

  evolve(key) {
    const save = this.save;
    const u = UNITS[key];
    if (unitLevel(save, key) < EVO_LEVEL) return this.say(`進化は Lv${EVO_LEVEL} から。「レベル強化」で上げよう`);
    const price = evoPrice(key);
    if (save.coins < price) return this.say(`小判が足りない（あと ${price - save.coins}）`);
    save.coins -= price;
    save.evolved.push(key);
    writeSave(save);
    this.say(`${u.name}は ${UNITS[u.evo].name} に進化した！`);
    this.cameras.main.flash(300, 255, 240, 200);
    this.refreshAll();
  }

  refreshAll() {
    const s = this.scroll;
    this.drawGrid();
    this.setScroll(s);
    this.drawDetail();
    this.drawDeck();
  }

  say(msg) {
    this.toast.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1600, duration: 400 });
  }
}
