import { sfx } from './sfx.js';
import { W, H, STAGES, stageBg } from './backgrounds.js';
import { UNITS, ENEMIES, BATTLE_STAGES, RULES, BUILDINGS, COMMON_CARDS, HAND_FROM_DECK, HAND_FROM_COMMON, cardInfo, cardText, MONSTERS, AIR_BUILDS, maxLv, levelPower, MAX_LEVEL, expToNext, CHAPTERS, DROP, FEATURES, BUILD_UNLOCK, reachOf, featureOpen, buildOpen, cardShort } from './data.js';
import { Unit, LANE_Y, canHit } from './Unit.js';
import { loadSave, writeSave, addUnit, battleDeck, battleLevels, addExp, unitLevel } from './save.js';
import { text, brush, button, cardIcon, makeCard, panel, drawLacquer, INK, WASHI, KIN, SHU } from './ui.js';
import { tierOf, ratingDelta, aiSkill } from './rank.js';
import { sendPlayer } from './rankApi.js';

// マップは画面2枚ぶんの横長（ドラッグ・ホイール・矢印キー・上の小さい地図でスクロール）
// 左に自分の城（その後ろが建築エリア）、右に敵の城。間に旗が3本
export const WORLD_W = W * 2;
const PLAYER_CASTLE_X = 600;
const ENEMY_CASTLE_X = WORLD_W - 600;
const FLAG_XS = [900, 1280, 1660];
// 建築エリアの地上の建物：建てた順に前の列（6つ）→ 後ろの列。敵は左右反対
const SLOT_FRONT = 6;
const slotPos = (i) => (i < SLOT_FRONT ? { x: 40 + 70 * i, y: LANE_Y + 4, s: 1 } : { x: 75 + 70 * (i - SLOT_FRONT), y: LANE_Y - 44, s: 0.8 });
// 風船の防衛建築：占領エリアの先端から off だけ後ろに、高さ y で浮かぶ
const AIR_SLOT = { kama: { off: 50, y: 296 }, ballista: { off: 170, y: 256 }, cannon: { off: 290, y: 218 } };
const PANEL_Y = 572; // ここから下（土のところ）がカード
const DIST_PX = 0.6; // 仕様書の距離 → 画面の px（data.js の DIST と同じ）
const TUT_Y = 180; // チュートリアルの吹き出し
const MM = { x: 340, y: 84, w: 600, h: 26 }; // 上の小さい地図
/** 画面に固定する（スクロールしても動かない UI） */
const fix = (o) => {
  o.setScrollFactor(0);
  if (o.list) o.list.forEach(fix);
  return o;
};
const COLORS = { player: 0x5cb85c, enemy: 0x9a6ad8 }; // 自陣は緑、敵陣は紫（旗も）
const RANK_TINT = 0xc9a8ff;

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('battle');
  }

  init(data) {
    // 前のバトルの残り（チュートリアル・遊び方・手札の絵など）を消しておく。残っていると、もう一度遊んだときに止まる
    Object.assign(this, { tut: null, tour: null, cardViews: null, buildIdx: 0, popCount: 0, drag: null, mmDrag: false, duskShown: false, usedCards: 0, keys: null });
    this.stageIndex = data.stage ?? 0;
    this.stageDef = BATTLE_STAGES[this.stageIndex];
    this.rank = data.rank ?? null; // ランク戦の相手 { name, rating, team(=デッキ), bg }
    if (this.rank) this.stageDef = { name: 'ランク戦', bg: this.rank.bg, baseHp: RULES.playerBaseHp, spawns: [] };
    if (data.power) this.stageDef = { ...this.stageDef, power: data.power }; // 確認用
    this.deck = data.deck;
    // 妖怪のレベル：自分はセーブから、ランク戦の相手はレートから（だいたい）
    this.levels = data.levels ?? battleLevels(loadSave());
    this.foeLevel = this.rank ? Phaser.Math.Clamp(Math.round((this.rank.rating - 900) / 60) + 1, 1, MAX_LEVEL) : 1;
    this.adWait = false; // ゲームコレクション（mononokatari.com）の広告を待っているあいだ
    this.auto = data.auto;
    this.skin = data.skin ?? loadSave().skin ?? 'castle_default';
    // しくみの解放：どこまで進んだかで、使えるしくみ・建物が決まる（data.js の FEATURES・BUILD_UNLOCK）
    this.reach = this.rank ? 999 : Math.max(reachOf(loadSave().cleared), this.stageIndex);
    this.feat = Object.fromEntries(FEATURES.map((f) => [f.key, featureOpen(this.reach, f.key)]));
    this.deck = (this.deck ?? []).filter((k) => !BUILDINGS[k] || buildOpen(this.reach, k));
    this.followPause = 0; // 画面を自分で動かしたら、しばらく自動で追いかけない
  }

  create() {
    const sd = this.stageDef;
    this.elapsed = 0;
    this.over = false;
    this.speed = 1;
    this.night = false;
    this.dayLen = sd.tutorial ? 45 : RULES.dayNightSeconds;
    this.dayTimer = this.dayLen;
    this.summoned = 0;
    this.collected = 0;
    this.spawnNext = sd.spawns.map((s) => s.start);
    this.bossSpawned = false;
    this.timeLimit = this.rank ? 330 : RULES.timeLimit;
    this.drops = [];
    this.healZones = [];
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;

    // 背景（昼・夕方・夜を重ねて、透明度で切り替える）
    const stage = STAGES.find((s) => s.key === sd.bg) ?? STAGES[0];
    this.dayBg = this.wideBg(stage, false);
    this.duskBg = this.wideBg(stage, 'dusk')?.setAlpha(0);
    this.nightBg = this.wideBg(stage, true).setAlpha(0);
    if (sd.mood) this.add.rectangle(0, 0, WORLD_W, 768, sd.mood[0], sd.mood[1]).setOrigin(0).setDepth(1); // 時代の空気（色をかぶせる）
    this.areaGfx = this.add.graphics().setDepth(2);
    this.cameras.main.setBounds(0, 0, WORLD_W, H);

    // ストーリーでは、デッキの妖怪のレベル（平均）で 城・建物・モンスターも強くなる（先の時代の敵に負けないように）
    const lvs = this.deck.filter((k) => UNITS[k]).map((k) => this.levels[k] ?? 1);
    this.myPower = this.rank || !lvs.length ? 1 : levelPower(lvs.reduce((a, b) => a + b, 0) / lvs.length);
    // 両陣営
    this.sides = {
      player: this.makeSide('player', PLAYER_CASTLE_X, Math.round(RULES.playerBaseHp * this.myPower), this.deck),
      enemy: this.makeSide('enemy', ENEMY_CASTLE_X, sd.baseHp, this.rank ? this.rank.team : null),
    };
    this.sides.player.ai = this.auto ? { think: 1, skill: 0.8, wait: 0 } : null;
    if (this.rank) this.sides.enemy.ai = { think: 2, skill: aiSkill(this.rank.rating), wait: 0 };
    this.drawBuildArea(this.sides.player);
    if (this.rank) this.drawBuildArea(this.sides.enemy);

    // 旗
    this.flags = this.feat.flags ? FLAG_XS.map((x, i) => this.makeFlag(x, i)) : []; // 旗はステージ3から
    this.redrawArea();

    this.makeUI();
    this.setupCamera();
    this.newHand(this.sides.player);
    if (this.sides.enemy.deck) this.newHand(this.sides.enemy);
    if (this.rank) this.banner(`${this.rank.name}（${tierOf(this.rank.rating).name}）`, '⚔ ランク戦 開始！');
    else this.banner(`${sd.name}`, 'たたかい開始！');
    sfx('start');
    // はじめてのバトルでは、10秒くらいで画面の見かたを指さしで教える（右上の ？ でいつでも見られる）
    const startTut = () => { if (sd.tutorial && !this.tut) this.setupTutorial(); };
    let seen = false;
    try { seen = localStorage.getItem('tourSeen') === '1'; } catch (e) { /* 無視 */ }
    const afterIntro = () => (seen ? startTut() : this.time.delayedCall(300, () => this.runTour(startTut)));
    // このステージから使えるようになったしくみ・建物があれば、まず絵つきで紹介する
    const news = this.newThings();
    if (news.length) this.time.delayedCall(500, () => this.showIntro(news, afterIntro));
    else afterIntro();
  }

  /** このステージ（はじめて遊ぶとき）で新しく使えるようになるもの */
  newThings(stage = this.stageIndex) {
    if (this.rank || this.auto) return [];
    const items = FEATURES.filter((f) => f.at === stage).map((f) => ({ title: f.name, lines: f.lines, pic: f.key }));
    for (const [k, at] of Object.entries(BUILD_UNLOCK)) {
      if (at !== stage || FEATURES.some((f) => f.key === 'build' && f.at === stage)) continue;
      const b = BUILDINGS[k];
      items.push({ title: `新しい建物「${b.name}」`, lines: [b.note, 'デッキに空きがあれば、自動で入っている。'], pic: k });
    }
    return items;
  }

  /** 新しいしくみの紹介（漆の板に、絵と短い説明）。見ているあいだはバトルを止める */
  showIntro(items, onEnd) {
    if (loadSave().cleared.includes(this.stageIndex)) return onEnd?.(); // 2回目からは出さない
    const D = 700;
    const objs = [];
    const add = (o) => (objs.push(fix(o.setDepth(D))), o);
    let k = 0;
    const end = () => {
      objs.forEach((o) => o.destroy());
      this.tour = null;
      onEnd?.();
    };
    this.tour = { end };
    const page = () => {
      objs.forEach((o) => o.destroy());
      objs.length = 0;
      const it = items[k];
      add(this.add.rectangle(W / 2, H / 2, W, H, 0x05030c, 0.6).setInteractive());
      add(panel(this, W / 2 - 380, 130, 760, 420));
      add(text(this, W / 2, 168, '新しいしくみ', 18, '#d8c8a8').setOrigin(0.5));
      add(brush(this, W / 2, 210, it.title, 40, KIN).setOrigin(0.5));
      this.introPic(it.pic, W / 2 - 230, 360).forEach(add);
      add(text(this, W / 2 - 90, 280, it.lines.join('\n'), 19, WASHI, { lineSpacing: 10, wordWrap: { width: 440, useAdvancedWrap: true } }));
      add(button(this, W / 2, 500, 220, 64, k < items.length - 1 ? 'つぎへ' : 'わかった', () => (++k < items.length ? page() : end()), { size: 24, fill: 0xffd36a }));
      if (items.length > 1) add(text(this, W / 2 + 330, 520, `${k + 1}/${items.length}`, 16, '#d8c8a8').setOrigin(1, 0.5));
    };
    page();
  }

  /** 紹介の絵 */
  introPic(pic, x, y) {
    const out = [];
    if (pic === 'build') out.push(makeCard(this, x - 66, y, 'ballista', 1), makeCard(this, x + 66, y, 'spring', 1));
    else if (pic === 'common') out.push(makeCard(this, x - 66, y, 'c_atk', 1), makeCard(this, x + 66, y, 'c_repair', 1));
    else if (pic === 'flags') {
      for (const [t, dx] of [['flag_green', -60], ['flag_purple', 60]]) {
        const im = this.add.image(x + dx, y + 70, t).setOrigin(0.5, 1);
        out.push(im.setScale(150 / im.height));
      }
    } else if (pic === 'night') {
      // 三日月と星
      const g = this.add.graphics();
      g.fillStyle(0xf4dc95, 1).fillCircle(x, y - 10, 60);
      g.fillStyle(0x2a1110, 1).fillCircle(x + 28, y - 28, 54);
      g.fillStyle(0xf4dc95, 0.8);
      for (const [sx, sy, r] of [[-80, -70, 4], [70, 40, 3], [-60, 60, 3], [90, -60, 2.5]]) g.fillCircle(x + sx, y + sy, r);
      out.push(g);
    } else out.push(makeCard(this, x, y, pic, 1.3));
    return out;
  }

  // ---------- 遊び方（実際の画面の上で、指さしながら10秒くらい） ----------
  runTour(onEnd) {
    if (this.tour) return;
    const D = 600;
    const v0 = this.cardViews[0], v4 = this.cardViews[4];
    const steps = [
      { r: { x: v0.c.x - v0.w / 2, y: v0.c.y - v0.h / 2, w: v4.c.x - v0.c.x + v0.w, h: v0.h }, text: 'カードをタップして、妖怪を召喚したり、建物を建てる' },
      { r: { x: 18, y: PANEL_Y + 14, w: 154, h: 100 }, text: '妖力（ようりょく）。時間でたまって、カードに使う' },
      { r: { x: MM.x - 8, y: MM.y - 8, w: MM.w + 16, h: MM.h + 16 }, drag: true, text: '画面は味方の先頭を自動で追いかける。ドラッグや上の地図でも見られる' },
      ...(this.feat.night ? [{ r: { x: W / 2 - 150, y: 8, w: 300, h: 74 }, text: '昼と夜が入れかわる。夜は敵が強くなる！' }] : []),
      { r: { x: MM.x + MM.w + 8, y: MM.y - 12, w: 150, h: MM.h + 24 }, text: '敵の城の体力を0にしたら勝ち！' },
    ];
    const dim = fix(this.add.graphics().setDepth(D));
    const ring = fix(this.add.graphics().setDepth(D + 1));
    const hand = fix(text(this, 0, 0, '👆', 52).setOrigin(0.3, 0).setDepth(D + 3));
    const box = fix(this.add.graphics().setDepth(D + 2));
    const msg = fix(text(this, 0, 0, '', 26, '#fff8ea', { fontStyle: 'bold', stroke: INK, strokeThickness: 5, align: 'center', wordWrap: { width: 620 } }).setOrigin(0.5).setDepth(D + 3));
    const dots = fix(text(this, 0, 0, '', 16, '#f4e4c0', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5).setDepth(D + 3));
    const zone = fix(this.add.zone(0, 0, W, H).setOrigin(0).setInteractive().setDepth(D));
    const skip = fix(button(this, W - 110, PANEL_Y - 44, 170, 52, 'スキップ ▶▶', () => end(), { size: 20 }).setDepth(D + 4));
    const objs = [dim, ring, hand, box, msg, dots, zone, skip];
    let i = -1, timer = null, tw = [];
    const show = (k) => {
      i = k;
      if (i >= steps.length) { end(); return; }
      const st = steps[i], r = st.r;
      tw.forEach((t) => t.remove()); tw = [];
      dim.clear().fillStyle(0x05030c, 0.5).fillRect(0, 0, W, H);
      ring.clear().lineStyle(6, 0xffe07a, 1).strokeRoundedRect(r.x, r.y, r.w, r.h, 14);
      ring.lineStyle(14, 0xffe07a, 0.25).strokeRoundedRect(r.x - 6, r.y - 6, r.w + 12, r.h + 12, 18);
      ring.setAlpha(1);
      tw.push(this.tweens.add({ targets: ring, alpha: 0.45, duration: 450, yoyo: true, repeat: -1 }));
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      hand.setPosition(cx, cy).setAlpha(1);
      if (st.drag) tw.push(this.tweens.add({ targets: hand, x: cx + 160, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' }));
      else tw.push(this.tweens.add({ targets: hand, y: cy + 12, duration: 260, yoyo: true, repeat: -1 }));
      // 説明：指しているところと重ならない高さに
      msg.setText(st.text);
      const bw = msg.width + 60, bh = msg.height + 34;
      const by = cy > H / 2 ? r.y - bh - 70 : r.y + r.h + 70;
      box.clear().fillStyle(0x3a2416, 0.96).fillRoundedRect(W / 2 - bw / 2, by, bw, bh, 16);
      box.lineStyle(4, 0xffe07a, 1).strokeRoundedRect(W / 2 - bw / 2, by, bw, bh, 16);
      msg.setPosition(W / 2, by + bh / 2 - 6);
      dots.setText(steps.map((s, j) => (j === i ? '●' : '○')).join(' ') + '　タップで次へ').setPosition(W / 2, by + bh - 12);
      if (timer) timer.remove();
      timer = this.time.delayedCall(2200 * this.speed, () => show(i + 1)); // 速さ×2でも同じ長さ
    };
    const end = () => {
      if (!this.tour) return;
      if (timer) timer.remove();
      tw.forEach((t) => t.remove());
      objs.forEach((o) => o.destroy());
      this.tour = null;
      try { localStorage.setItem('tourSeen', '1'); } catch (e) { /* 無視 */ }
      onEnd?.();
    };
    zone.on('pointerdown', () => show(i + 1));
    this.tour = { end };
    show(0);
  }

  // ---------- 陣営 ----------
  makeSide(name, castleX, hp, deck) {
    const side = {
      name,
      dir: name === 'player' ? 1 : -1,
      units: [],
      money: deck ? RULES.startYoryoku : 0,
      deck: deck ? [...deck] : null,
      hand: [],
      handAt: 0, // この時間になったら次の5枚が出る
      lv: Object.fromEntries(Object.keys(BUILDINGS).map((k) => [k, 0])),
      atkBuff: 0,
      hpBuff: 0,
      defs: {}, // 風船の防衛建築
      buildGfx: {},
      slots: [], // 建築エリアに建てた順
      timers: {}, // 施設の生産タイマー
    };
    side.castle = this.makeCastle(side, castleX, hp);
    return side;
  }

  other(side) {
    return side.name === 'player' ? this.sides.enemy : this.sides.player;
  }

  makeCastle(side, x, hp) {
    // 自分の城はえらんだ見た目（スキン）、敵の城はストーリーもランク戦も敵陣の城
    const key = side.name === 'player' ? this.skin : 'castle_enemy';
    const gfx = this.add.image(x, LANE_Y + 26, key).setOrigin(0.5, 1).setDepth(5);
    gfx.setScale(250 / gfx.height);
    gfx.setFlipX(side.name === 'enemy' && key !== 'castle_enemy'); // 入り口が前に来るように
    if (this.renderer.type === Phaser.WEBGL) gfx.preFX.addShadow(2, 4, 0.06, 1, 0x000000, 6, 0.35);
    const gx = gfx.x;
    const label = text(this, x, LANE_Y - 255, '', 22, '#ffffff', { stroke: INK, strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(250);
    const castle = {
      x,
      halfW: gfx.displayWidth * 0.3,
      hp,
      maxHp: hp,
      alive: true,
      side: side.name,
      takeDamage: (dmg) => {
        if (this.over) return;
        castle.hp = Math.max(0, castle.hp - dmg * RULES.baseDamage);
        gfx.x = gx + Phaser.Math.Between(-4, 4);
        this.time.delayedCall(60, () => (gfx.x = gx));
        if (castle.hp <= 0) {
          if (side.name === 'enemy') sfx('castle');
          this.finish(side.name === 'enemy');
        }
      },
      label,
    };
    return castle;
  }

  // ---------- 旗と占領エリア ----------
  makeFlag(x, i) {
    // 白=だれのものでもない・緑=自陣・紫=敵陣（SHIN さんの旗の絵）
    const img = this.add.image(x, LANE_Y + 8, 'flag_white').setOrigin(0.5, 1).setDepth(8);
    img.setScale(130 / img.height);
    const label = text(this, x, LANE_Y + 6, `旗${i + 1}`, 15, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5, 0).setDepth(8);
    this.tweens.add({ targets: img, angle: { from: -2, to: 2 }, duration: 1400 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const flag = { x, i, owner: null, img, label };
    this.drawFlag(flag);
    return flag;
  }

  drawFlag(f) {
    f.img.setTexture({ player: 'flag_green', enemy: 'flag_purple' }[f.owner] ?? 'flag_white');
  }

  /** 自分の城から、続けて持っている旗までが占領エリア。その先端のx */
  front(side) {
    if (side.name === 'player') {
      let x = PLAYER_CASTLE_X + 130;
      for (const f of this.flags) {
        if (f.owner !== 'player') break;
        x = f.x;
      }
      return x;
    }
    let x = ENEMY_CASTLE_X - 130;
    for (const f of [...this.flags].reverse()) {
      if (f.owner !== 'enemy') break;
      x = f.x;
    }
    return x;
  }

  inOwnArea(u) {
    const f = this.front(this.sides[u.side]);
    return u.side === 'player' ? u.x <= f : u.x >= f;
  }

  /** 旗を通った妖怪がいたら、自分の側からその旗までを占領 */
  checkFlags() {
    let changed = false;
    for (const side of Object.values(this.sides)) {
      for (const u of side.units) {
        this.flags.forEach((f, i) => {
          const crossed = side.name === 'player' ? u.prevX < f.x && u.x >= f.x : u.prevX > f.x && u.x <= f.x;
          if (!crossed) return;
          for (const g of this.flags) {
            const covered = side.name === 'player' ? g.i <= i : g.i >= i;
            if (covered && g.owner !== side.name) {
              g.owner = side.name;
              changed = true;
              if (side.name === 'player') sfx('flag');
              this.tweens.add({ targets: g.label, scale: 1.4, duration: 150, yoyo: true });
            }
          }
        });
      }
    }
    if (changed) {
      this.redrawArea();
      this.moveDefenses();
    }
  }

  redrawArea() {
    const g = this.areaGfx;
    g.clear();
    const pf = this.front(this.sides.player);
    const ef = this.front(this.sides.enemy);
    // 陣地は地面の色で見せる（緑=自陣・紫=敵陣）
    g.fillStyle(COLORS.player, 0.55).fillRect(PLAYER_CASTLE_X, LANE_Y - 8, pf - PLAYER_CASTLE_X, 16);
    g.fillStyle(COLORS.enemy, 0.55).fillRect(ef, LANE_Y - 8, ENEMY_CASTLE_X - ef, 16);
    for (const f of this.flags) this.drawFlag(f);
  }

  // ---------- 背景・カメラ・小さい地図 ----------
  /** 画面2枚ぶんの背景：同じ絵を左右反転してつなげる（つなぎ目が自然になる） */
  wideBg(stage, mode) {
    if (stage.key === 'forest' && this.textures.exists('field_day')) {
      // SHIN さんの横長の背景（マップと同じ長さ）。夕方・夜は色をかぶせる
      const img = this.add.image(0, 0, 'field_day').setOrigin(0).setDisplaySize(WORLD_W, 768).setDepth(0);
      if (mode === 'dusk') img.setTint(0xffb08a);
      else if (mode) img.setTint(0x5a68a8);
      return img;
    }
    const a = stageBg(this, stage, mode);
    if (!a) return null;
    const b = stageBg(this, stage, mode);
    if (b.setFlipX) b.setPosition(W * 1.5, H / 2).setFlipX(true);
    else b.setPosition(WORLD_W, 0).setScale(-1, 1);
    return this.add.container(0, 0, [a, b]).setDepth(0);
  }

  setupCamera() {
    const cam = this.cameras.main;
    cam.scrollX = 0;
    this.input.on('pointerdown', (p) => {
      if (this.over || this.tour) return;
      if (this.inMinimap(p)) {
        this.mmDrag = true;
        this.minimapJump(p);
      } else if (p.y < PANEL_Y) this.drag = { x: p.x, sx: cam.scrollX };
    });
    this.input.on('pointermove', (p) => {
      if (!p.isDown) return;
      if (this.mmDrag) this.minimapJump(p);
      else if (this.drag) this.scrollTo(this.drag.sx - (p.x - this.drag.x));
    });
    this.input.on('pointerup', () => {
      this.drag = null;
      this.mmDrag = false;
    });
    this.input.on('wheel', (p, objs, dx, dy) => this.scrollTo(cam.scrollX + dx + dy));
    this.keys = this.input.keyboard?.addKeys('LEFT,RIGHT,A,D');
  }

  /** 自分で画面を動かした（しばらく自動で追いかけない） */
  scrollTo(x) {
    this.followPause = 3;
    this.cameras.main.scrollX = Phaser.Math.Clamp(x, 0, WORLD_W - W);
  }

  /** 画面が味方の先頭を自動で追いかける。敵が城にせまったら城のほうを見る */
  follow(realDt) {
    if (this.drag || this.mmDrag) return;
    if (this.followPause > 0) return void (this.followPause -= realDt);
    const cam = this.cameras.main;
    const mine = this.sides.player.units.filter((u) => u.alive);
    const foes = this.sides.enemy.units.filter((u) => u.alive);
    const front = mine.length ? Math.max(...mine.map((u) => u.x)) : PLAYER_CASTLE_X;
    const foeNear = foes.length ? Math.min(...foes.map((u) => u.x)) : WORLD_W;
    let target = front - W * 0.45; // 先頭より少し前（敵が来るほう）まで見えるように
    if (foeNear < PLAYER_CASTLE_X + 450) target = PLAYER_CASTLE_X - 260; // 城がピンチ
    target = Phaser.Math.Clamp(target, 0, WORLD_W - W);
    cam.scrollX += (target - cam.scrollX) * Math.min(1, realDt * 1.8);
  }

  inMinimap(p) {
    return p.x >= MM.x - 10 && p.x <= MM.x + MM.w + 10 && p.y >= MM.y - 10 && p.y <= MM.y + MM.h + 10;
  }

  minimapJump(p) {
    this.scrollTo(((p.x - MM.x) / MM.w) * WORLD_W - W / 2);
  }

  updateCamera(realDt) {
    const k = this.keys;
    if (!k) return this.follow(realDt);
    const v = 900 * realDt;
    if (k.LEFT.isDown || k.A.isDown) this.scrollTo(this.cameras.main.scrollX - v);
    if (k.RIGHT.isDown || k.D.isDown) this.scrollTo(this.cameras.main.scrollX + v);
    this.follow(realDt);
  }

  /** 上の小さい地図：占領エリア・旗・妖怪・今見ているところ */
  drawMinimap() {
    const g = this.mmGfx;
    const { player, enemy } = this.sides;
    const sx = (x) => MM.x + (Phaser.Math.Clamp(x, 0, WORLD_W) / WORLD_W) * MM.w;
    g.clear();
    g.fillStyle(0x1a0909, 0.85).fillRoundedRect(MM.x - 6, MM.y - 6, MM.w + 12, MM.h + 12, 4);
    g.lineStyle(2, 0xd9b45a, 1).strokeRoundedRect(MM.x - 6, MM.y - 6, MM.w + 12, MM.h + 12, 4);
    g.fillStyle(0xfff4dc, 0.22).fillRect(MM.x, MM.y, MM.w, MM.h);
    const pf = this.front(player);
    const ef = this.front(enemy);
    g.fillStyle(COLORS.player, 0.6).fillRect(sx(PLAYER_CASTLE_X), MM.y, sx(pf) - sx(PLAYER_CASTLE_X), MM.h);
    g.fillStyle(COLORS.enemy, 0.6).fillRect(sx(ef), MM.y, sx(ENEMY_CASTLE_X) - sx(ef), MM.h);
    for (const f of this.flags) g.fillStyle(f.owner ? COLORS[f.owner] : 0xffffff, 1).fillRect(sx(f.x) - 1.5, MM.y - 4, 3, MM.h + 8);
    g.fillStyle(0xfff4dc, 1).fillRect(sx(PLAYER_CASTLE_X) - 6, MM.y + 3, 12, MM.h - 6);
    g.fillStyle(0x6a4a8a, 1).fillRect(sx(ENEMY_CASTLE_X) - 6, MM.y + 3, 12, MM.h - 6);
    for (const side of [player, enemy]) {
      g.fillStyle(side.name === 'player' ? 0x8fe3ff : 0xff8a7a, 1);
      for (const u of side.units) if (u.alive) g.fillCircle(sx(u.x), u.air ? MM.y + 7 : MM.y + MM.h - 7, 2.6);
      for (const b of Object.values(side.defs)) if (b.alive) g.fillRect(sx(b.x) - 3, MM.y + 1, 6, 5);
    }
    g.fillStyle(0xfff27a, 1);
    for (const d of this.drops) if (!d.done) g.fillCircle(sx(d.x), MM.y + MM.h / 2, 2.4);
    const cx = this.cameras.main.scrollX;
    g.lineStyle(2, 0xffffff, 1).strokeRect(sx(cx), MM.y - 3, (W / WORLD_W) * MM.w, MM.h + 6);
  }

  // ---------- 建築 ----------
  /** 地上の建物の場所（建てた順に並ぶ） */
  groundSlot(side, key) {
    if (!side.slots.includes(key)) side.slots.push(key);
    const p = slotPos(side.slots.indexOf(key));
    return { ...p, x: side.name === 'player' ? p.x : WORLD_W - p.x };
  }

  groundX(side, key) {
    return this.groundSlot(side, key).x;
  }

  drawBuildArea(side) {
    const g = this.add.graphics().setDepth(3);
    g.lineStyle(3, 0xffffff, 0.5);
    for (let i = 0; i < SLOT_FRONT; i++) {
      const x = side.name === 'player' ? slotPos(i).x : WORLD_W - slotPos(i).x;
      g.strokeRoundedRect(x - 34, LANE_Y - 60, 68, 64, 10);
    }
    side.areaDrawn = true;
    const cx = side.name === 'player' ? 230 : WORLD_W - 230;
    text(this, cx, LANE_Y - 190, '建築エリア', 16, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5).setDepth(3);
  }

  build(side, key) {
    const lv = ++side.lv[key];
    if (BUILDINGS[key].air) {
      if (!side.defs[key]?.alive) side.defs[key] = this.makeDefense(side, key);
      const st = BUILDINGS[key].lv[lv - 1];
      const b = side.defs[key];
      const ratio = b.hp / b.maxHp;
      b.maxHp = st.hp;
      b.hp = Math.max(b.hp, st.hp * ratio);
      b.lvText.setText(`Lv${lv}`);
    } else {
      side.buildGfx[key]?.destroy();
      side.buildGfx[key] = this.drawBuilding(side, key, lv);
      // 施設を建てたら、最初の1体はすぐ（3秒後）に出てくる
      for (const sp of BUILDINGS[key].spawn ?? []) side.timers[sp.mon] = Math.min(side.timers[sp.mon] ?? 3, 3);
    }
  }

  /** 地上の建物（城の後ろ）。絵があれば絵、無ければ紙の小屋を描く */
  drawBuilding(side, key, lv) {
    const pos = this.groundSlot(side, key);
    const c = this.add.container(pos.x, pos.y).setDepth(pos.s < 1 ? 4 : 6);
    let h;
    const ekey = `${key}_e`; // 敵陣用の絵があればそれ
    const tex = side.name === 'enemy' && this.textures.exists(ekey) ? ekey : key;
    if (this.textures.exists(tex)) {
      const img = this.add.image(0, 0, tex).setOrigin(0.5, 1);
      img.setScale(((60 + lv * 5) * pos.s) / img.height).setFlipX(side.name === 'enemy');
      if (side.name === 'enemy' && tex === key) img.setTint(0xc8b8e0);
      c.add(img);
      h = img.displayHeight;
    } else {
      const g = this.add.graphics();
      const color = { dojo: 0xd8b088, shrine: 0xe6a0a0, toy: 0x9ad0e8, hive: 0xf2d06a, egg: 0xf4ecd8, radio: 0xe89a7a, giant: 0xb0a0d8, lamp: 0x5a6aa8 }[key] ?? 0xcccccc;
      h = 30 + lv * 4;
      g.fillStyle(0x000000, 0.2).fillEllipse(4, -2, 64, 10);
      g.fillStyle(0xfffaf0, 1).fillRoundedRect(-28, -h - 8, 56, h + 6, 6);
      g.fillStyle(color, 1).fillRoundedRect(-24, -h - 4, 48, h, 5);
      g.fillStyle(0x7a4a2a, 1).fillTriangle(-32, -h - 2, 0, -h - 24, 32, -h - 2);
      g.lineStyle(3, 0xfffaf0, 1).strokeTriangle(-32, -h - 2, 0, -h - 24, 32, -h - 2);
      c.add([g, text(this, 0, -h / 2 - 6, BUILDINGS[key].icon, 22).setOrigin(0.5)]);
      if (pos.s < 1) c.setScale(pos.s);
      h += 24;
    }
    c.add(text(this, 0, -h - 12, `Lv${lv}`, 15, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5));
    c.setScale(1, 0.01);
    this.tweens.add({ targets: c, scaleY: 1, duration: 300, ease: 'Back.easeOut' });
    return c;
  }

  /** 風船の防衛建築（バリスタ・ドカン砲・火吹き釜）。占領エリアの先端についていく */
  makeDefense(side, key) {
    const dir = side.dir;
    const slot = AIR_SLOT[key];
    const c = this.add.container(side.castle.x + dir * 20, slot.y).setDepth(120);
    const b = { key, side: side.name, x: c.x, y: slot.y, baseY: slot.y, dir, air: true, halfW: 40, hp: 1, maxHp: 1, alive: true, cool: 1, c, t: Math.random() * 5, barY: 12, def: { name: BUILDINGS[key].name } };
    const art = this.add.container(0, 0);
    if (key === 'ballista') art.add(this.drawBallistaArt(side));
    if (key === 'cannon') this.drawCannonArt(side, b, art);
    if (key === 'kama') {
      const img = this.add.image(0, 30, 'kama').setOrigin(0.5, 1);
      img.setScale(150 / img.height).setFlipX(dir < 0);
      if (side.name === 'enemy') img.setTint(0xe6d8ff);
      art.add(img);
      // 炎の口（絵の中の火のところ）から火を噴く
      b.mouth = { x: (0.41 - 0.5) * img.displayWidth * dir, y: 30 - 0.28 * img.displayHeight };
      b.flame = this.add.graphics().setDepth(119);
      b.barY = 36;
    }
    b.lvText = text(this, 0, b.barY + 18, 'Lv1', 14, '#ffffff', { stroke: INK, strokeThickness: 3 }).setOrigin(0.5);
    b.hpBar = this.add.graphics();
    c.add([art, b.lvText, b.hpBar]);
    c.setScale(0.01);
    this.tweens.add({ targets: c, scale: 1, duration: 300, ease: 'Back.easeOut' });
    b.takeDamage = (dmg) => {
      if (!b.alive) return;
      b.hp -= dmg;
      art.setAlpha(0.6);
      this.time.delayedCall(80, () => art.setAlpha(1));
      if (b.hp <= 0) this.destroyDefense(side, key);
    };
    this.time.delayedCall(10, () => this.moveDefenses());
    return b;
  }

  drawBallistaArt(side) {
    const dir = side.dir;
    const g = this.add.graphics();
    const bal = side.name === 'player' ? 0xe85a4a : 0x9a6ad8;
    for (const [bx, by, r] of [[-22, -92, 26], [20, -98, 30]]) {
      g.lineStyle(2, 0x5a4a3a, 1).lineBetween(bx, by + r, 0, -18);
      g.fillStyle(0xfffaf0, 1).fillCircle(bx, by, r + 4);
      g.fillStyle(bal, 1).fillCircle(bx, by, r);
      g.fillStyle(0xffffff, 0.5).fillCircle(bx - r * 0.35, by - r * 0.35, r * 0.25);
    }
    g.fillStyle(0xfffaf0, 1).fillRoundedRect(-44, -22, 88, 30, 8);
    g.fillStyle(0x8a6a4a, 1).fillRoundedRect(-40, -18, 80, 22, 6);
    g.lineStyle(6, 0x5a3a22, 1);
    g.beginPath();
    const a0 = dir > 0 ? 0 : Math.PI;
    g.arc(dir * 6, -30, 26, a0 - 1.2, a0 + 1.2, false);
    g.strokePath();
    g.lineStyle(5, 0x5a3a22, 1).lineBetween(-dir * 24, -30, dir * 44, -30);
    g.fillStyle(0x5a3a22, 1).fillTriangle(dir * 44, -38, dir * 58, -30, dir * 44, -22);
    return g;
  }

  /** ドカン砲（仮の絵）：台と砲身を別々の部品にして、砲身だけ回したり反動で引っこめたりする */
  drawCannonArt(side, b, art) {
    const g = this.add.graphics();
    const bal = side.name === 'player' ? [0xf2c14e, 0x5a8ad8] : [0x9a6ad8, 0x6a4a8a];
    for (const [bx, by, r, col] of [[-24, -96, 26, bal[0]], [22, -104, 28, bal[1]]]) {
      g.lineStyle(2, 0x5a4a3a, 1).lineBetween(bx, by + r, 0, -30);
      g.fillStyle(0xfffaf0, 1).fillCircle(bx, by, r + 4);
      g.fillStyle(col, 1).fillCircle(bx, by, r);
      g.fillStyle(0xffffff, 0.5).fillCircle(bx - r * 0.35, by - r * 0.35, r * 0.25);
    }
    // 砲身（部品）
    const barrel = this.add.container(0, -26);
    const bg = this.add.graphics();
    bg.fillStyle(0xfffaf0, 1).fillRoundedRect(-8, -13, 62, 26, 8);
    bg.fillStyle(0x4a4450, 1).fillRoundedRect(-4, -9, 54, 18, 6);
    bg.fillStyle(0x3a2416, 1).fillRoundedRect(44, -12, 12, 24, 4);
    bg.fillStyle(0xffffff, 0.25).fillRect(0, -6, 40, 4);
    barrel.add(bg);
    barrel.rotation = b.dir > 0 ? -0.35 : Math.PI + 0.35;
    // 台（部品）：砲身の手前に重ねる
    const base = this.add.graphics();
    base.fillStyle(0xfffaf0, 1).fillRoundedRect(-40, -30, 80, 38, 10);
    base.fillStyle(0x8a5a3a, 1).fillRoundedRect(-36, -26, 72, 30, 8);
    base.fillStyle(0xf2c14e, 1).fillCircle(0, -24, 12);
    base.lineStyle(3, 0x3a2416, 1).strokeCircle(0, -24, 12);
    base.fillStyle(0xd9412b, 1).fillTriangle(-30, 4, -18, 4, -24, 16).fillTriangle(18, 4, 30, 4, 24, 16);
    art.add([g, barrel, base]);
    b.barrel = barrel;
    b.barrelArt = bg;
  }

  destroyDefense(side, key) {
    const b = side.defs[key];
    if (!b) return;
    b.alive = false;
    delete side.defs[key];
    side.lv[key] = 0; // こわれたら建築カードにもどる
    b.flame?.destroy();
    this.tweens.add({ targets: b.c, y: LANE_Y, angle: b.dir * -30, alpha: 0, duration: 700, onComplete: () => b.c.destroy() });
    if (side.name === 'player') {
      this.banner(`${BUILDINGS[key].name}がこわれた！`, 'カードからもう一度建てられる');
      this.drawHand(side);
    }
  }

  moveDefenses() {
    for (const side of Object.values(this.sides)) {
      for (const b of Object.values(side.defs)) {
        if (!b.alive) continue;
        const x = this.front(side) - side.dir * AIR_SLOT[b.key].off;
        this.tweens.add({ targets: b, x, duration: 1800, ease: 'Sine.easeInOut' });
      }
    }
  }

  /** そっちの陣営の、攻撃できる相手（妖怪＋風船の建築） */
  targetsOf(side) {
    const defs = Object.values(side.defs).filter((b) => b.alive);
    return defs.length ? [...side.units, ...defs] : side.units;
  }

  updateDefense(side, b, dt) {
    b.t += dt;
    b.c.x = b.x;
    b.c.y = b.baseY + Math.sin(b.t * 1.8) * 6;
    b.y = b.c.y;
    b.hpBar.clear();
    b.hpBar.fillStyle(0x3a2416, 1).fillRect(-40, b.barY, 80, 8);
    b.hpBar.fillStyle(side.name === 'player' ? 0x7ad07a : 0xb57aff, 1).fillRect(-38, b.barY + 2, (76 * Math.max(0, b.hp)) / b.maxHp, 4);
    const st = BUILDINGS[b.key].lv[side.lv[b.key] - 1];
    if (!st) return;
    const foe = this.other(side);
    const ahead = (o) => (o.x - b.x) * b.dir;
    const castleIn = ahead(foe.castle) - foe.castle.halfW <= st.range;
    const power = (1 + side.atkBuff) * (side.name === 'player' ? this.myPower : 1);
    if (b.key === 'kama') return this.updateKama(side, b, st, dt, foe, ahead, castleIn, power);
    b.cool -= dt;
    if (b.cool > 0) return;

    if (b.key === 'ballista') {
      // 一番近い相手を撃つ（空も地上も）
      const targets = this.targetsOf(foe).filter((u) => u.alive && ahead(u) > -30 && ahead(u) <= st.range).sort((a, c) => ahead(a) - ahead(c));
      const t = targets[0] ?? (castleIn ? foe.castle : null);
      if (!t) return;
      b.cool = st.rate;
      const arrow = this.add.rectangle(b.x + b.dir * 50, b.c.y - 30, 26, 5, 0x5a3a22).setDepth(150);
      arrow.rotation = Math.atan2((t.y ?? LANE_Y) - 40 - arrow.y, t.x - arrow.x);
      this.tweens.add({ targets: arrow, x: t.x, y: (t.y ?? LANE_Y) - 40, duration: 220, onComplete: () => arrow.destroy() });
      t.takeDamage(st.atk * power, b);
      return;
    }

    if (b.key === 'cannon') {
      // 地上の一番近い敵のところに砲弾を落とす（まわりもまとめて）
      const t = foe.units.filter((u) => u.alive && !u.air && ahead(u) > 0 && ahead(u) <= st.range).sort((a, c) => ahead(a) - ahead(c))[0];
      if (!t && !castleIn) return;
      b.cool = st.rate;
      const tx = t ? t.x : foe.castle.x - b.dir * foe.castle.halfW * 0.6;
      // 砲身だけ動かす：遠いほど上を向けて、撃ったら反動で引っこむ
      const far = Phaser.Math.Clamp(ahead({ x: tx }) / st.range, 0, 1);
      const ang = -(0.2 + 0.4 * far);
      const rot = b.dir > 0 ? ang : Math.PI - ang;
      this.tweens.add({ targets: b.barrel, rotation: rot, duration: 160 });
      this.time.delayedCall(170, () => {
        if (!b.alive || this.over) return;
        this.tweens.add({ targets: b.barrelArt, x: -10, duration: 60, yoyo: true, ease: 'Quad.easeOut' });
        const mx = b.c.x + Math.cos(rot) * 56;
        const my = b.c.y - 26 + Math.sin(rot) * 56;
        const smoke = this.add.circle(mx, my, 12, 0xeeeeee, 0.8).setDepth(151);
        this.tweens.add({ targets: smoke, scale: 2.6, alpha: 0, duration: 400, onComplete: () => smoke.destroy() });
        const ball = this.add.circle(mx, my, 9, 0x3a3440).setStrokeStyle(3, 0xfffaf0).setDepth(150);
        const gy = LANE_Y - 14;
        this.tweens.addCounter({
          from: 0, to: 1, duration: 650,
          onUpdate: (tw) => {
            const k = tw.getValue();
            ball.setPosition(mx + (tx - mx) * k, my + (gy - my) * k - Math.sin(Math.PI * k) * 120);
          },
          onComplete: () => {
            ball.destroy();
            if (this.over) return;
            this.burst(tx, gy, side.name, st.radius / 18);
            this.cameras.main.shake(120, 0.003);
            for (const u of foe.units) if (u.alive && !u.air && Math.abs(u.x - tx) <= st.radius + u.halfW) u.takeDamage(st.atk * power, b);
            if (Math.abs(foe.castle.x - tx) <= st.radius + foe.castle.halfW) foe.castle.takeDamage(st.atk * power);
          },
        });
      });
    }
  }

  /** 火吹き釜：炎の口からレーザーのように火を噴いて、届くところの敵（空も地上も）を焼き続ける */
  updateKama(side, b, st, dt, foe, ahead, castleIn, power) {
    const g = b.flame;
    g.clear();
    const inReach = (o) => o.alive && ahead(o) > -30 && ahead(o) - (o.halfW ?? 0) <= st.range;
    if (b.fireUntil > this.elapsed) {
      const mx = b.c.x + b.mouth.x;
      const my = b.c.y + b.mouth.y;
      const ex = mx + b.dir * st.range;
      const ey = LANE_Y - 24;
      const f = Math.random();
      const left = Math.min(1, (b.fireUntil - this.elapsed) / 0.2); // 消えるときに細くなる
      const wid = (26 + f * 10) * left;
      g.fillStyle(0xd9412b, 0.75).fillTriangle(mx, my - 6, ex, ey - wid, ex, ey + wid * 0.6);
      g.fillStyle(0xf28c28, 0.85).fillTriangle(mx, my - 3, ex - b.dir * 10, ey - wid * 0.6, ex - b.dir * 10, ey + wid * 0.3);
      g.fillStyle(0xffe27a, 0.95).fillTriangle(mx, my, ex - b.dir * 30, ey - wid * 0.25, ex - b.dir * 30, ey + wid * 0.1);
      g.fillStyle(0xffe27a, 0.9).fillCircle(ex, ey, wid * 0.7 + f * 6);
      for (const o of this.targetsOf(foe)) if (inReach(o)) o.takeDamage(st.dps * power * dt, b, { dot: true });
      if (castleIn) foe.castle.takeDamage(st.dps * power * dt);
      return;
    }
    b.cool -= dt;
    if (b.cool > 0) return;
    if (!this.targetsOf(foe).some(inReach) && !castleIn) return;
    b.cool = st.rate;
    b.fireUntil = this.elapsed + st.time;
  }

  /** 施設の自動生産：おもちゃ工場（車）・ハチの巣（ハチ）・たまご牧場（ひよこ）・おばけ屋敷（提灯・ヒトダマ） */
  updateSpawners(side, dt) {
    for (const [key, b] of Object.entries(BUILDINGS)) {
      const lv = side.lv[key];
      if (!lv || !b.spawn) continue;
      const st = b.lv[lv - 1];
      for (const sp of b.spawn) {
        side.timers[sp.mon] = (side.timers[sp.mon] ?? 3) - dt;
        if (side.timers[sp.mon] > 0) continue;
        side.timers[sp.mon] = sp.every[lv - 1];
        let mon = sp.mon;
        if (st.mutate && Math.random() < st.mutate) mon = 'chick_big'; // たまに変異したひよこ
        this.spawnMonster(side, key, mon, st.perf);
      }
    }
  }

  spawnMonster(side, building, mon, perf) {
    const def = MONSTERS[mon];
    const group = def.capGroup ?? mon;
    if (side.units.filter((u) => u.alive && (u.def.capGroup ?? u.key) === group).length >= def.cap) return;
    const tint = side.name === 'enemy' ? 0xb4acc0 : null; // 敵のモンスターは灰色っぽく
    const pos = this.groundSlot(side, building);
    const tex = Array.isArray(def.tex) ? Phaser.Utils.Array.GetRandom(def.tex) : def.tex; // 車の色はランダム
    const u = new Unit(this, mon, { ...def, tex }, side.name, pos.x, {
      flip: side.name === 'player',
      tint,
      boost: perf - 1 + (side.name === 'player' ? this.myPower - 1 : 0),
      hpMul: 1 + side.hpBuff,
      giant: this.rollGiant(side),
    });
    side.units.push(u);
    this.burst(pos.x, LANE_Y - 40, 'heal', 1.5);
  }

  /** 巨大化マシン：呼んだ霊（施設が作るモンスターも）が、たまに巨大化 */
  rollGiant(side) {
    const lv = side.lv.giant;
    if (!lv) return null;
    const st = BUILDINGS.giant.lv[lv - 1];
    return Math.random() < st.chance ? st : null;
  }

  /** ヒトダマのおそい火の玉 */
  fireball(from, to, speed, onHit) {
    const sx = from.x + from.dir * 20;
    const sy = from.y - 40;
    const ty = (to.y ?? LANE_Y) - 40;
    const dist = Math.hypot(to.x - sx, ty - sy);
    const b = this.add.image(sx, sy, 'fireball').setDepth(150);
    b.setScale(34 / b.height);
    b.rotation = Math.atan2(ty - sy, to.x - sx) + Math.PI; // 絵は左向きに飛ぶ形
    this.tweens.add({
      targets: b, x: to.x, y: ty, duration: (dist / (speed * DIST_PX)) * 1000,
      onComplete: () => {
        b.destroy();
        if (!this.over) onHit();
      },
    });
  }



  // ---------- カード ----------
  /** 今そのカードがどうなっているか（建築済みなら強化カード） */
  cardState(side, key) {
    const info = cardInfo(key);
    if (info.kind !== 'build') return info;
    const lv = side.lv[key];
    if (lv === 0) return { ...info, label: '建築' };
    const b = BUILDINGS[key];
    return { ...info, kind: 'up', name: `${b.name.replace('風船', '')}強化`, cost: b.cost[lv], note: `Lv${lv} → Lv${lv + 1}`, label: '強化' };
  }

  /** 使えないならその理由 */
  cantUse(side, card) {
    if (this.elapsed < side.handAt) return 'つぎのカードを準備中';
    if (card.kind === 'build' && this.night) return '夜は建てられない';
    if (side.money < card.cost) return '妖力が足りない';
    return null;
  }

  /** 手札を引く：デッキから3枚＋デッキ外の共通カードから2枚 */
  newHand(side) {
    const pool = side.deck.filter((k) => !(BUILDINGS[k] && side.lv[k] >= maxLv(k)));
    const pick = (arr, n) => Phaser.Utils.Array.Shuffle([...arr]).slice(0, n);
    // 共通カードがまだ使えないあいだは、5枚ともデッキから
    const common = side.name !== 'player' || this.feat.common;
    side.hand = [...pick(pool, common ? HAND_FROM_DECK : HAND_FROM_DECK + HAND_FROM_COMMON).map((k) => ({ key: k, deck: true })), ...(common ? pick(Object.keys(COMMON_CARDS), HAND_FROM_COMMON) : []).map((k) => ({ key: k, deck: false }))];
    if (side.name === 'player' && this.tut?.force) {
      const k = this.tut.force;
      this.tut.force = null;
      side.hand = [{ key: k, deck: true }, ...side.hand.filter((c) => c.key !== k)].slice(0, 5);
    }
    if (side.name === 'player') this.drawHand(side);
  }

  useCard(side, i) {
    if (this.over) return false;
    const c = side.hand[i];
    if (!c) return false;
    const card = this.cardState(side, c.key);
    if (this.cantUse(side, card)) return false;
    side.money -= card.cost;
    const foe = this.other(side);
    const who = side.name === 'enemy' && this.rank ? `${this.rank.name}の` : '';
    switch (card.kind) {
      case 'unit':
        this.summon(side, c.key);
        if (side.name === 'player') sfx('summon');
        break;
      case 'build':
      case 'up':
        this.build(side, c.key);
        if (side.name === 'player') sfx('build');
        if (side.name === 'player') this.popText(card.kind === 'build' ? `${card.name}を建てた！` : `${card.name}！`);
        break;
      case 'common':
        if (c.key === 'c_atk') side.atkBuff = Math.min(0.5, side.atkBuff + 0.1);
        if (c.key === 'c_hp') {
          const before = 1 + side.hpBuff;
          side.hpBuff = Math.min(0.6, side.hpBuff + 0.15);
          const r = (1 + side.hpBuff) / before;
          for (const u of side.units) (u.maxHp *= r), (u.hp *= r);
        }
        if (c.key === 'c_repair') side.castle.hp = Math.min(side.castle.maxHp, side.castle.hp + side.castle.maxHp * 0.15);
        if (c.key === 'c_rush') side.rushUntil = this.elapsed + 10;
        if (c.key === 'c_bind') {
          for (const u of foe.units) u.stun = Math.max(u.stun, 3);
          this.cameras.main.flash(200, 200, 180, 255);
        }
        this.popText(`${who}${card.name}！`, side.name === 'enemy' ? '#e0b0ff' : '#ffffff');
        break;
    }
    if (side.name === 'player') this.usedCards = (this.usedCards ?? 0) + 1;
    // 次の5枚はすぐ見えるけど、少しの間は使えない（その間に作戦を考えられる）
    side.handAt = this.elapsed + RULES.handDelay;
    this.newHand(side);
    return true;
  }

  reroll(side) {
    if (this.over || side.money < RULES.rerollCost || !side.hand.length) return;
    side.money -= RULES.rerollCost;
    this.newHand(side);
  }

  summon(side, key) {
    const def = UNITS[key];
    const isPlayer = side.name === 'player';
    const u = new Unit(this, key, def, side.name, side.castle.x + side.dir * 90, {
      flip: isPlayer, // 絵は左向きなので、右へ進む味方は反転
      tint: isPlayer ? null : RANK_TINT,
      boost: (side.lv.dojo ? BUILDINGS.dojo.lv[side.lv.dojo - 1].boost : 0) + levelPower(isPlayer ? this.levels[key] ?? 1 : this.foeLevel) - 1, // 修行場とレベル
      hpMul: 1 + side.hpBuff,
      giant: this.rollGiant(side),
    });
    side.units.push(u);
    if (u.giant) this.popAt(u.x, u.y - 120, '巨大化！', '#ffd36a');
    if (isPlayer) this.summoned++;
  }

  /** u から見た敵（妖怪＋風船の建築） */
  foesOf(u) {
    return this.targetsOf(this.other(this.sides[u.side]));
  }

  /** シノノメの「生命の種」：地面に回復の輪ができる（同じ種類の回復は重ならず、強いほうだけ） */
  addHealZone(side, x, r, hps, time) {
    const g = this.add.ellipse(x, LANE_Y + 4, r * 2, 40, 0x9cff9c, 0.3).setStrokeStyle(3, 0xffffff, 0.8).setDepth(4);
    const sprout = text(this, x, LANE_Y - 20, '🌱', 30).setOrigin(0.5).setDepth(9);
    this.healZones.push({ side, x, r, hps, until: this.elapsed + time, parts: [g, sprout] });
  }

  updateHealZones(dt) {
    for (const z of this.healZones) {
      if (z.until <= this.elapsed) {
        z.done = true;
        for (const p of z.parts) this.tweens.add({ targets: p, alpha: 0, duration: 300, onComplete: () => p.destroy() });
      }
    }
    this.healZones = this.healZones.filter((z) => !z.done);
    for (const side of Object.values(this.sides)) {
      for (const u of side.units) {
        let best = 0;
        for (const z of this.healZones) if (z.side === side.name && Math.abs(u.x - z.x) <= z.r) best = Math.max(best, z.hps);
        if (best) u.heal(best * dt);
      }
    }
  }

  /** 小さな文字（会心！・見切りなど） */
  popAt(x, y, msg, color = '#ffffff') {
    if (this.popCount > 12) return;
    this.popCount = (this.popCount ?? 0) + 1;
    const t = text(this, x, y, msg, 20, color, { stroke: INK, strokeThickness: 5, fontStyle: 'bold' }).setOrigin(0.5).setDepth(260);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, delay: 300, duration: 500, onComplete: () => (t.destroy(), this.popCount--) });
  }

  // ---------- UI ----------
  makeUI() {
    const D = 300;
    const ground = this.add.graphics().setDepth(D);
    ground.fillStyle(0x2a1a10, 0.35).fillRect(0, PANEL_Y, W, H - PANEL_Y);
    fix(ground);

    // 妖力
    const moneyPlate = panel(this, 14, PANEL_Y + 10, 162, 116, { alpha: 0.9 }).setDepth(D);
    this.moneyText = brush(this, 95, PANEL_Y + 38, '', 30, KIN).setOrigin(0.5).setDepth(D);
    this.rateText = text(this, 95, PANEL_Y + 100, '', 14, WASHI, { stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(D);
    this.moneyBar = this.add.graphics().setDepth(D); // 次の1がたまるまでのゲージ

    // 手札5枚
    this.cardViews = [0, 1, 2, 3, 4].map((i) => this.makeCardView(i, 300 + i * 148 + (this.feat.common && i >= HAND_FROM_DECK ? 22 : 0), PANEL_Y + 74));
    const labels = [];
    this.rerollBtn = button(this, 1180, PANEL_Y + 74, 150, 84, '', () => this.reroll(this.sides.player), { size: 18 }).setDepth(D).setVisible(this.feat.common); // 引き直しは共通カードと一緒に

    // 上：昼夜・残り時間・速さ・やめる
    this.dayText = brush(this, W / 2, 10, '', 28, WASHI).setOrigin(0.5, 0).setDepth(D);
    this.timeText = brush(this, W / 2, 48, '', 20, KIN).setOrigin(0.5, 0).setDepth(D);
    this.speedBtn = button(this, 1060, 36, 110, 52, '速さ×1', () => this.toggleSpeed(), { size: 20 }).setDepth(D);
    const help = fix(button(this, 966, 36, 52, 52, '？', () => this.runTour(), { size: 26 }).setDepth(D));
    const quit = button(this, 1200, 36, 130, 52, this.rank ? '降参' : 'やめる', () => (this.rank ? this.finish(false, '降参') : this.scene.start('menu')), { size: 20 }).setDepth(D);
    this.buffText = text(this, 20, 18, '', 20, '#ffffff', { stroke: INK, strokeThickness: 5 }).setDepth(D);
    this.waitText = text(this, 300 + 2 * 148 + 11, PANEL_Y - 16, '', 22, '#ffffff', { stroke: INK, strokeThickness: 6 }).setOrigin(0.5).setDepth(305);
    // 上の小さい地図と、両方の城の体力
    this.mmGfx = this.add.graphics().setDepth(D);
    this.myHpText = text(this, MM.x - 16, MM.y + MM.h / 2, '', 20, '#ffffff', { stroke: INK, strokeThickness: 5 }).setOrigin(1, 0.5).setDepth(D);
    this.foeHpText = text(this, MM.x + MM.w + 16, MM.y + MM.h / 2, '', 20, '#ffffff', { stroke: INK, strokeThickness: 5 }).setOrigin(0, 0.5).setDepth(D);
    for (const o of [moneyPlate, this.moneyText, this.rateText, this.moneyBar, this.rerollBtn, this.dayText, this.timeText, this.speedBtn, quit, this.buffText, this.waitText, this.mmGfx, this.myHpText, this.foeHpText, ...labels]) fix(o);
    for (const v of this.cardViews) fix(v.c);
  }

  makeCardView(i, x, y) {
    const c = this.add.container(x, y).setDepth(301);
    const w = 120;
    const h = 140;
    const bg = this.add.image(0, 0, 'card_unit').setDisplaySize(w, h);
    const shade = this.add.graphics();
    c.add(bg);
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    const view = { i, c, bg, shade, w, h, parts: [] };
    c.on('pointerdown', () => {
      sfx('card');
      if (this.useCard(this.sides.player, i)) return;
      const card = this.sides.player.hand[i] && this.cardState(this.sides.player, this.sides.player.hand[i].key);
      if (card) this.popText(this.cantUse(this.sides.player, card) ?? '', '#ffd0d0');
      this.tweens.add({ targets: c, x: x + 6, duration: 50, yoyo: true, repeat: 1 });
    });
    return view;
  }

  /** 手札の見た目を作り直す（カードのわくは SHIN さんのデザイン：召喚=青・建築=緑・特殊=紫） */
  drawHand(side) {
    if (side.name !== 'player' || !this.cardViews) return;
    if (!side.hand.length) {
      // 手札がないとき（ふつうは起きない）は、裏向きのカード
      for (const v of this.cardViews) {
        v.parts.forEach((p) => p.destroy());
        v.parts = [];
        v.card = null;
        v.bg.setVisible(false);
        const back = this.add.graphics();
        back.fillStyle(0xfff4dc, 0.9).fillRoundedRect(-v.w / 2, -v.h / 2, v.w, v.h, 12);
        back.fillStyle(0x5a3a2a, 1).fillRoundedRect(-v.w / 2 + 5, -v.h / 2 + 5, v.w - 10, v.h - 10, 9);
        back.lineStyle(2, 0xd9b88a, 0.8).strokeRoundedRect(-v.w / 2 + 12, -v.h / 2 + 12, v.w - 24, v.h - 24, 7);
        v.c.add(back);
        v.parts = [back];
        v.c.setVisible(true);
        v.shade.clear();
        fix(v.c);
      }
      return;
    }
    // デッキが少なくて5枚に足りないときは、あまったわくを隠す
    this.cardViews.forEach((v, i) => v.c.setVisible(i < side.hand.length));
    side.hand.forEach((h, i) => {
      const v = this.cardViews[i];
      v.parts.forEach((p) => p.destroy());
      const card = this.cardState(side, h.key);
      const { w, h: hh } = v;
      v.bg.setVisible(true).setTexture({ unit: 'card_unit', build: 'card_build', up: 'card_build', common: 'card_common' }[card.kind]).setDisplaySize(w, hh);
      const icon = cardIcon(this, h.key, 0, -10, 46, card);
      const cost = text(this, -w / 2 + 0.176 * w, -hh / 2 + 0.152 * hh, `${card.cost}`, 17, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5);
      const nm = card.name;
      const name = text(this, 0.095 * w, -hh / 2 + 0.152 * hh, nm, nm.length > 6 ? 10 : nm.length > 4 ? 12 : 14, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5);
      const [role, desc] = card.kind === 'up' ? ['強化', card.note] : cardShort(h.key);
      const roleT = text(this, 0, hh * 0.2, role, 11, '#f4dc95', { fontStyle: 'bold' }).setOrigin(0.5);
      const body = text(this, 0, hh * 0.35, desc, 13, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5);
      if (body.width > w - 10) body.setScale((w - 10) / body.width);
      const parts = [icon, cost, name, roleT, body];
      if (card.kind === 'unit') parts.push(text(this, w / 2 - 8, -hh * 0.27, `Lv${this.levels[h.key] ?? 1}`, 11, KIN, { fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 }).setOrigin(1, 0.5));
      v.c.add([...parts, v.shade]);
      v.parts = parts;
      v.card = card;
      fix(v.c);
      v.c.setScale(1, 0.01);
      this.tweens.add({ targets: v.c, scaleY: 1, duration: 160, delay: i * 30, ease: 'Back.easeOut' });
    });
  }

  refreshCards() {
    const side = this.sides.player;
    for (const v of this.cardViews) {
      v.shade.clear();
      const h = side.hand[v.i];
      if (!h) continue;
      const card = this.cardState(side, h.key);
      const why = this.cantUse(side, card);
      if (why) v.shade.fillStyle(0x000000, why === '妖力が足りない' || why === 'つぎのカードを準備中' ? 0.4 : 0.6).fillRoundedRect(-v.w / 2, -v.h / 2, v.w, v.h, 10);
    }
  }

  toggleSpeed() {
    this.speed = this.speed === 1 ? 2 : 1;
    this.tweens.timeScale = this.speed;
    this.time.timeScale = this.speed;
    this.speedBtn.setLabel(`速さ×${this.speed}`);
  }

  setNight(night, reason) {
    const changed = this.night !== night;
    this.night = night;
    if (changed && night) sfx('night');
    this.dayTimer = this.dayLen; // 切り替わったらそこから数え直し
    this.tweens.add({ targets: this.nightBg, alpha: night ? 1 : 0, duration: 1200 });
    if (this.duskBg) this.tweens.add({ targets: this.duskBg, alpha: 0, duration: night ? 1600 : 600 });
    if (changed || reason) this.banner(night ? '🌙 夜になった' : '☀ 昼になった', reason ?? (night ? '百鬼夜行が強くなる・建築できない' : '建築できるようになった'));
  }

  banner(title, sub = '') {
    // 漆の札に筆文字（ほかのゲームの見出しと同じ）
    const t1 = fix(brush(this, W / 2, 238, title, 48, KIN).setOrigin(0.5).setDepth(401));
    const t2 = fix(text(this, W / 2, 292, sub, 22, WASHI, { stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(401));
    const bw = Math.max(t1.width, t2.width) + 80;
    const plate = fix(panel(this, W / 2 - bw / 2, 196, bw, 124).setDepth(400));
    for (const t of [t1, t2, plate]) {
      t.setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 200, hold: 1300, yoyo: true, onComplete: () => t.destroy() });
    }
  }

  popText(msg, color = '#ffffff') {
    if (!msg) return;
    const t = fix(text(this, W / 2, PANEL_Y - 40, msg, 26, color, { stroke: INK, strokeThickness: 6 }).setOrigin(0.5).setDepth(420));
    this.tweens.add({ targets: t, y: t.y - 40, alpha: 0, delay: 600, duration: 500, onComplete: () => t.destroy() });
  }

  // ---------- 演出 ----------
  shot(from, to, area) {
    const color = from.side === 'player' ? 0x8fe3ff : 0xc08aff;
    const b = this.add.circle(from.x + from.dir * 30, from.y - 50, area ? 12 : 8, color).setStrokeStyle(3, 0x3a2416).setDepth(150);
    this.tweens.add({ targets: b, x: to.x, y: (to.y ?? LANE_Y) - 40, duration: 180, onComplete: () => b.destroy() });
  }

  burst(x, y, side, scale = 3.5) {
    const color = side === 'heal' ? 0x9cff9c : side === 'player' ? 0xfff2b0 : 0xc08aff;
    const c = this.add.circle(x, y, 20, color, 0.7).setDepth(150);
    this.tweens.add({ targets: c, scale, alpha: 0, duration: 300, onComplete: () => c.destroy() });
  }

  // ---------- 妖力のドロップ ----------
  onUnitDied(u, from) {
    from?.onKill?.(u);
    if (u.kamikaze) return; // 自爆した提灯は落とさない
    // 落とす妖力：期待値（モンスターは確率、百鬼夜行は reward/100、妖怪はコストの35%）。端数は確率で 1
    const expect = (u.def.dropChance ?? (u.def.reward != null ? u.def.reward / 100 : u.def.cost * RULES.dropRate)) * (from?.abil?.dropMul ?? 1); // 妖力収奪
    const value = Math.floor(expect) + (Math.random() < expect % 1 ? 1 : 0);
    if (!value) return;
    const getter = this.other(this.sides[u.side]);
    if (getter.name === 'enemy') {
      // 相手（CPU）は自動で拾う
      if (getter.deck) this.time.delayedCall(1200, () => (getter.money += value));
      return;
    }
    this.dropOrb(u.x, value);
  }

  dropOrb(x, value) {
    const y = LANE_Y - 30 + Phaser.Math.Between(-8, 8);
    const c = this.add.container(x, y - 60).setDepth(260);
    const glow = this.add.circle(0, 0, 26, 0x9ae6ff, 0.35);
    const orb = this.add.circle(0, 0, 16, 0x7ad6ff).setStrokeStyle(4, 0xffffff);
    const t = text(this, 0, 0, `${value}`, 14, INK, { fontStyle: 'bold' }).setOrigin(0.5);
    c.add([glow, orb, t]);
    c.setSize(80, 80).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: c, y, duration: 400, ease: 'Bounce.easeOut' });
    this.tweens.add({ targets: glow, scale: 1.4, duration: 500, yoyo: true, repeat: -1 });
    const d = { c, value, life: RULES.dropLife, x, wait: 0.8 }; // 落ちて少ししたら、自動で妖力の板へ飛んでいく
    c.on('pointerdown', () => this.collect(d));
    this.drops.push(d);
  }

  collect(d) {
    if (d.done) return;
    d.done = true;
    this.sides.player.money += d.value;
    this.collected++;
    sfx('orb');
    d.c.disableInteractive();
    this.tweens.add({ targets: d.c, x: this.cameras.main.scrollX + 92, y: PANEL_Y + 38, scale: 0.4, duration: 400, ease: 'Quad.easeIn', onComplete: () => d.c.destroy() });
  }

  updateDrops(dt) {
    for (const d of this.drops) {
      if (d.done) continue;
      d.life -= dt;
      d.wait -= dt;
      if (d.wait <= 0) this.collect(d); // 自動で回収
      else if (d.life <= 0) {
        d.done = true;
        this.tweens.add({ targets: d.c, alpha: 0, duration: 300, onComplete: () => d.c.destroy() });
      } else if (d.life < 3) d.c.setAlpha(0.5 + 0.5 * Math.abs(Math.sin(d.life * 6)));
    }
    this.drops = this.drops.filter((d) => !d.done);
  }

  // ---------- 毎フレーム ----------
  update(_, deltaMs) {
    if (this.over || this.tour) return; // 遊び方を見ている間は止めておく
    this.updateCamera(Math.min(deltaMs / 1000, 0.05));
    const dt = Math.min(deltaMs / 1000, 0.05) * this.speed;
    this.elapsed += dt;
    const { player, enemy } = this.sides;

    // 妖力（妖力ポンプで速く・多くためられる）。手札は使ってから少し待つと次の5枚
    for (const side of [player, enemy]) {
      if (!side.deck) continue;
      const pump = side.lv.spring ? BUILDINGS.spring.lv[side.lv.spring - 1] : { rate: 0, max: RULES.yoryokuMax };
      side.rate = RULES.yoryokuRate * (1 + pump.rate) * (this.night ? RULES.nightYoryoku : 1); // 夜は速くたまる
      side.maxMoney = pump.max;
      side.money = Math.min(side.maxMoney, side.money + side.rate * dt);
      if (!side.hand.length && this.elapsed >= side.handAt) this.newHand(side);
    }

    // 昼夜（夜の前に夕方）。昼と夜はステージ5から
    if (this.feat.night) this.dayTimer -= dt;
    if (!this.night && this.duskBg && this.dayTimer <= RULES.duskSeconds && !this.duskShown) {
      this.duskShown = true;
      this.tweens.add({ targets: this.duskBg, alpha: 1, duration: 1500 });
      this.popText('🌇 夕方…もうすぐ夜（建てるなら今！）', '#ffd36a');
    }
    if (this.dayTimer <= 0) this.setNight(!this.night);
    if (this.night) this.duskShown = false;

    // 敵の出現・CPUの判断
    if (!this.rank) this.spawnEnemies();
    if (!this.rank) this.enemyBuilds();
    for (const side of [player, enemy]) if (side.ai) this.aiThink(side, dt);
    if (this.tut) this.updateTutorial(dt);

    // 祈祷所：城と、占領エリアの味方を回復
    for (const side of [player, enemy]) {
      if (!side.lv.shrine) continue;
      const st = BUILDINGS.shrine.lv[side.lv.shrine - 1];
      side.castle.hp = Math.min(side.castle.maxHp, side.castle.hp + st.castle * dt);
      for (const u of side.units) if (this.inOwnArea(u)) u.heal(u.maxHp * st.heal * dt);
    }

    // 妖怪の動き
    for (const side of [player, enemy]) this.updateSpawners(side, dt);
    this.updateLamp();
    for (const side of [player, enemy]) {
      const foe = this.other(side);
      const opp = this.targetsOf(foe);
      for (const u of side.units) u.update(dt, opp, foe.castle, this.mult(u, side));
    }
    for (const side of [player, enemy]) {
      side.units = side.units.filter((u) => !u.dead);
      for (const b of Object.values(side.defs)) if (b.alive) this.updateDefense(side, b, dt);
    }
    this.updateHealZones(dt);
    this.checkFlags();
    this.updateDrops(dt);

    // 時間切れ
    if (this.elapsed >= this.timeLimit) {
      const mine = player.castle.hp / player.castle.maxHp;
      const theirs = enemy.castle.hp / enemy.castle.maxHp;
      this.finish(mine > theirs, '時間切れ');
    }
    this.refreshUI();
  }

  /** 攻撃と移動の倍率：昼夜・占領エリア・強化カード */
  mult(u, side) {
    let atk = 1 + side.atkBuff;
    let speed = 1;
    const story = side.name === 'enemy' && !this.rank;
    if (story) {
      if (this.night) (atk *= RULES.nightEnemy), (speed *= 1.1); // 夜の百鬼夜行は強い
    }
    let haste = 1;
    const own = this.inOwnArea(u);
    if (own) speed *= RULES.areaSpeed;
    if (side.rushUntil > this.elapsed) speed *= 1.5;
    if (own && side.lv.radio) atk *= 1 + BUILDINGS.radio.lv[side.lv.radio - 1].atk; // 元気ラジオ
    if (this.night && side.lv.lamp) {
      // 満月ランプ（夜だけ）
      const st = BUILDINGS.lamp.lv[side.lv.lamp - 1];
      atk *= 1 + st.atk;
      speed *= 1 + st.speed;
      haste = 1 + st.haste;
    }
    return { atk, speed, haste };
  }

  /** 満月ランプの体力アップ：夜の間だけ、最大体力を上げる（朝になったら元にもどす） */
  updateLamp() {
    for (const side of Object.values(this.sides)) {
      const want = this.night && side.lv.lamp ? BUILDINGS.lamp.lv[side.lv.lamp - 1].hp : 0;
      for (const u of side.units) {
        const have = u.lampHp ?? 0;
        if (have === want || !u.alive) continue;
        const r = (1 + want) / (1 + have);
        u.maxHp *= r;
        u.hp *= r;
        u.lampHp = want;
      }
    }
  }

  spawnEnemies() {
    const sd = this.stageDef;
    const enemy = this.sides.enemy;
    const cap = 20;
    sd.spawns.forEach((s, i) => {
      if (this.elapsed >= this.spawnNext[i]) {
        const speedUp = Math.max(0.75, 1 - this.elapsed / 800); // 時間がたつほど少しずつ間隔が短くなる
        this.spawnNext[i] += s.every * speedUp * (sd.pace ?? 1);
        if (enemy.units.length < cap) this.spawnEnemy(s.key);
      }
    });
    if (sd.boss && !this.bossSpawned && enemy.castle.hp / enemy.castle.maxHp <= sd.bossAt) {
      this.bossSpawned = true;
      this.spawnEnemy(sd.boss);
      this.banner(`${ENEMIES[sd.boss].name} 出現！`, '敵の城から強い妖怪が出てきた');
      this.cameras.main.shake(400, 0.008);
    }
  }

  /** 百鬼夜行も施設を建てる（BATTLE_STAGES の builds） */
  enemyBuilds() {
    const list = (this.stageDef.builds ?? []).filter((b) => buildOpen(this.stageIndex, b.key));
    this.buildIdx ??= 0;
    const next = list[this.buildIdx];
    if (!next || this.elapsed < next.at) return;
    this.buildIdx++;
    const enemy = this.sides.enemy;
    if (enemy.lv[next.key] >= maxLv(next.key)) return;
    if (!enemy.areaDrawn) this.drawBuildArea(enemy);
    const up = enemy.lv[next.key] > 0;
    this.build(enemy, next.key);
    this.popText(`百鬼夜行が ${BUILDINGS[next.key].name}を${up ? '強化した' : '建てた'}！`, '#e0b0ff');
  }

  spawnEnemy(key) {
    const extra = (this.stageDef.power ?? 1) - 1;
    const def = ENEMIES[key];
    this.sides.enemy.units.push(new Unit(this, key, def, 'enemy', ENEMY_CASTLE_X - 90, { boost: def.boss ? extra / 2 : extra })); // ボスは強くしすぎない
  }

  // ---------- CPU：手札5枚から選ぶ（ランク戦の相手・確認用の自動プレイ） ----------
  aiThink(side, dt) {
    const ai = side.ai;
    ai.think -= dt;
    ai.wait += dt;
    if (ai.think > 0 || !side.hand.length || this.elapsed < side.handAt) return;
    ai.think = 1.8 - 1.4 * ai.skill + Math.random() * 0.5; // うまい相手ほど判断が速い
    const foe = this.other(side);
    const castleRatio = side.castle.hp / side.castle.maxHp;
    const danger = foe.units.filter((u) => Math.abs(u.x - side.castle.x) < 260).length;
    const enemyAir = foe.units.some((u) => u.air);
    const enemyGround = foe.units.filter((u) => !u.air).length;
    const dusk = !this.night && this.dayTimer < RULES.duskSeconds + 5;

    const score = (h) => {
      const c = this.cardState(side, h.key);
      if (c.kind === 'build' && this.night) return -1;
      let s = 1;
      if (c.kind === 'unit') {
        const d = UNITS[h.key];
        s = 1 + d.cost / 7;
        if (enemyAir && (d.air || d.reach !== 'melee')) s += 0.5 * ai.skill;
        if (danger) s += 0.5;
      } else if (c.kind === 'build' || c.kind === 'up') {
        const early = this.elapsed < 70 ? 0.8 : 0;
        const up = c.kind === 'up';
        s = {
          spring: this.elapsed < 60 ? 0.2 : up ? 0.6 : 1.0, // 妖力ポンプは元が取れるまで長いので、序盤は建てない
          ballista: up ? 1.1 : 1.8 + (enemyAir ? 0.5 : 0),
          cannon: up ? 1.0 : 1.6 + (enemyGround >= 3 ? 0.5 : 0),
          kama: up ? 1.0 : 1.6 + (danger ? 0.4 : 0),
          obake: up ? 1.0 : 1.5 + early / 2,
          toy: up ? 1.0 : 1.6 + early / 2,
          hive: up ? 1.0 : 1.5 + (enemyAir ? 0.3 : 0),
          egg: up ? 1.0 : 1.6 + early / 2,
          radio: up ? 0.9 : 1.3,
          giant: up ? 0.8 : 1.2,
          lamp: up ? 0.9 : 1.2 + (dusk ? 0.5 : 0),
          dojo: up ? 0.9 : 1.2,
          shrine: up ? 0.8 : 1.0,
        }[h.key];
        if (dusk) s += 0.5 * ai.skill; // 夜の前に建てておく
        if (danger) s -= 0.6;
      } else {
        s = { c_atk: side.units.length >= 3 ? 1.3 : 0.4, c_hp: side.units.length >= 3 ? 1.2 : 0.4, c_repair: castleRatio < 0.6 ? 1.8 : 0.1, c_rush: side.units.length >= 4 ? 1.1 : 0.3, c_bind: danger >= 2 ? 1.9 : 0.3 }[h.key];
      }
      return s + (Math.random() - 0.5) * (1.2 - ai.skill);
    };
    const ranked = side.hand.map((h, i) => ({ i, s: score(h), c: this.cardState(side, h.key) })).sort((a, b) => b.s - a.s);
    const best = ranked[0];
    if (!best || best.s < 0.2) return this.reroll(side);
    if (side.money >= best.c.cost) {
      ai.wait = 0;
      this.useCard(side, best.i);
      return;
    }
    // 一番いいカードの妖力がたまるまで待つ。待ちすぎたら、使えるカードか引き直し
    const patience = 3 + 6 * ai.skill;
    if (ai.wait < patience) return;
    const ok = ranked.find((r) => r.s > 0.6 && side.money >= r.c.cost);
    if (ok) {
      ai.wait = 0;
      this.useCard(side, ok.i);
    } else if (side.money > best.c.cost * 0.5 + RULES.rerollCost && ai.wait > patience * 1.5) {
      ai.wait = 0;
      this.reroll(side);
    }
  }

  refreshUI() {
    const p = this.sides.player;
    const max = p.maxMoney ?? RULES.yoryokuMax;
    this.moneyText.setText(`妖力 ${Math.floor(p.money)}/${max}`);
    this.rateText.setText(`1たまるまで ${(1 / (p.rate ?? RULES.yoryokuRate)).toFixed(1)}秒${this.night ? '🌙' : ''}`);
    const g = this.moneyBar;
    g.clear();
    g.fillStyle(0x3a2416, 1).fillRoundedRect(23, PANEL_Y + 70, 144, 12, 5);
    g.fillStyle(0x7ad6ff, 1).fillRoundedRect(25, PANEL_Y + 72, p.money >= max ? 140 : 140 * (p.money % 1), 8, 4);
    this.waitText.setText(this.elapsed < p.handAt ? `あと ${(p.handAt - this.elapsed).toFixed(1)}秒` : '');
    const { player: me, enemy: foe } = this.sides;
    this.myHpText.setText(`🏯 ${Math.ceil(me.castle.hp)}`);
    this.foeHpText.setText(`${this.rank ? '🏯' : '👹'} ${Math.ceil(foe.castle.hp)}`);
    this.drawMinimap();
    this.rerollBtn.setLabel(`引き直し\n妖力 ${RULES.rerollCost}`);
    this.rerollBtn.setEnabled(p.money >= RULES.rerollCost && p.hand.length > 0);
    const dusk = !this.night && this.dayTimer <= RULES.duskSeconds;
    this.dayText.setText(this.feat.night ? `${this.night ? '夜（建てられない）' : dusk ? '夕方' : '昼'}　あと${Math.ceil(this.dayTimer)}秒` : '');
    const left = Math.max(0, this.timeLimit - this.elapsed);
    this.timeText.setText(`残り ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`);
    if (this.rank) this.sides.enemy.castle.label.setText(this.rank.name); // 城の体力は上の地図の横に出す
    const buffs = [];
    if (p.atkBuff) buffs.push(`⚔+${Math.round(p.atkBuff * 100)}%`);
    if (p.hpBuff) buffs.push(`❤+${Math.round(p.hpBuff * 100)}%`);
    this.buffText.setText(buffs.join('  '));
    this.refreshCards();
  }

  // ---------- チュートリアル ----------
  setupTutorial() {
    const cardAt = (i) => ({ x: this.cardViews[i].c.x, y: PANEL_Y - 40 });
    const steps = [
      // はじめてのバトルは「妖怪を出して戦う」だけ。建物・旗・昼夜は、ステージを進むと1つずつ出てくる
      { msg: '下のカードから1枚えらんで使うよ。\nまずは妖怪を召喚しよう！', at: cardAt(0), force: this.deck.find((k) => UNITS[k]), done: () => this.summoned >= 1 },
      { msg: 'カードの左上の数字は、使う妖力。\n妖力は時間でたまっていく', at: { x: 95, y: PANEL_Y - 30 }, wait: 7 },
      { msg: '使うと、少しして新しいカードが出てくる。\nどんどん妖怪を出そう', wait: 6 },
      { msg: '敵を倒すと妖力が落ちる。\n落ちた妖力は自動で集まる', done: () => this.collected >= 1, giveUp: 30 },
      { msg: '画面は味方の先頭を自動で追いかける。\nドラッグすれば好きな場所も見られる', wait: 7 },
      { msg: 'その調子！敵の城をたおそう', wait: 4 },
    ];
    const box = this.add.container(0, 0).setDepth(450);
    const bg = this.add.graphics();
    const msg = text(this, W / 2, TUT_Y, '', 24, WASHI, { align: 'center' }).setOrigin(0.5);
    const hand = text(this, 0, 0, '', 56).setOrigin(0.5);
    box.add([bg, msg, hand]);
    fix(box);
    this.tweens.add({ targets: hand, scale: 1.25, duration: 400, yoyo: true, repeat: -1 });
    this.tut = { steps, i: -1, t: 0, box, bg, msg, hand };
    this.nextTutorial();
  }

  nextTutorial() {
    const tut = this.tut;
    tut.i++;
    tut.t = 0;
    const step = tut.steps[tut.i];
    if (!step) {
      tut.box.setVisible(false);
      return;
    }
    if (step.force) {
      tut.force = step.force;
      this.newHand(this.sides.player);
      if (step.force === 'ballista') this.sides.player.money = Math.max(this.sides.player.money, BUILDINGS.ballista.cost[0]);
    }
    tut.msg.setText(step.msg);
    const w = tut.msg.width + 60;
    const h = tut.msg.height + 30;
    tut.bg.clear();
    drawLacquer(tut.bg, W / 2 - w / 2, TUT_Y - h / 2, w, h, { cut: 14, studs: false });
    tut.hand.setVisible(!!step.at);
    if (step.at) tut.hand.setText(step.at.up ? '👆' : '👇').setPosition(step.at.x, step.at.y);
  }

  updateTutorial(dt) {
    const tut = this.tut;
    const step = tut.steps[tut.i];
    if (!step) return;
    tut.t += dt;
    const sx = this.cameras.main.scrollX;
    if (step.pointDrop) {
      const d = this.drops[0];
      tut.hand.setVisible(!!d);
      if (d) tut.hand.setText('👇').setPosition(d.c.x - sx, d.c.y - 60);
    }
    if (step.at?.world) tut.hand.setPosition(step.at.x - sx, step.at.y);
    const ok = step.done ? step.done() || (step.giveUp && tut.t >= step.giveUp) : tut.t >= step.wait;
    if (ok) this.nextTutorial();
  }

  // ---------- 終わり ----------
  finish(win, reason = '') {
    if (this.over) return;
    this.over = true;
    this.refreshUI();
    this.drag = null;
    const before = new Set(this.children.list);
    if (this.rank) this.finishRank(win, reason);
    else this.finishStory(win, reason);
    for (const o of this.children.list) if (!before.has(o)) fix(o); // 結果の画面はスクロールしない
  }

  finishStory(win, reason) {
    const save = loadSave();
    const reward = win ? this.stageDef.reward : Math.floor(this.stageDef.reward * 0.2);
    save.coins += reward;
    const firstClear = win && !save.cleared.includes(this.stageIndex);
    if (firstClear) save.cleared.push(this.stageIndex);
    const newUnit = win && this.stageDef.unlock && addUnit(save, this.stageDef.unlock) ? this.stageDef.unlock : null;
    // 月のしずく（負けても 1/3）。デッキ編成の「レベル強化」で、好きな妖怪に使う
    const drops = Math.round((this.stageDef.drops ?? 180) * (win ? 1 : 1 / 3));
    save.drops += drops;
    writeSave(save);
    this.tut?.box.destroy();

    const D = 500;
    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55).setDepth(D).setInteractive();
    panel(this, W / 2 - 300, 128, 600, 474).setDepth(D);
    brush(this, W / 2, 200, win ? '勝利' : '敗北', 80, win ? KIN : '#b8b0d0', { shadow: { offsetX: 0, offsetY: 0, color: win ? '#e8583a' : '#6a5aa0', blur: 18, fill: true } }).setOrigin(0.5).setDepth(D);
    // 章の最後のボスをたおしたら、章クリア（最終章なら天下統一！）
    let msg = reason;
    if (win && this.stageDef.chapterBoss) {
      const c = CHAPTERS.findIndex((ch) => ch.stages.includes(this.stageIndex));
      const nextCh = CHAPTERS[c + 1];
      msg = nextCh ? `${CHAPTERS[c].name.split('　')[1]} クリア！ つぎは${nextCh.name.split('　')[1]}へ` : '百鬼夜行の親玉をたおした！ 天下統一！';
      this.cameras.main.flash(500, 255, 230, 160);
    }
    text(this, W / 2, 265, msg, 24, msg === reason ? WASHI : KIN, { fontStyle: msg === reason ? '' : 'bold' }).setOrigin(0.5).setDepth(D);
    text(this, W / 2, 304, `小判 +${reward}（所持 ${save.coins}）`, 26, KIN).setOrigin(0.5).setDepth(D);
    const dropT = text(this, W / 2, 342, `${DROP.icon} ${DROP.name} +${drops}（所持 ${save.drops}）`, 24, '#9fe0ff', { fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(D);
    this.tweens.add({ targets: dropT, scale: 1.08, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // はじめてクリアしたら、つぎのステージから使えるようになるものを知らせる
    const opens = firstClear ? this.newThings(this.stageIndex + 1).map((it) => it.title.replace(/^新しい建物/, '建物')) : [];
    if (opens.length) text(this, W / 2, 476, `つぎのステージから：${opens.join('・')}`, 19, KIN, { fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(D);
    else text(this, W / 2, 476, 'デッキ編成の「レベル強化」で、好きな妖怪に使えるよ', 16, WASHI).setOrigin(0.5).setDepth(D);
    const ups = [];
    if (newUnit) {
      const y = ups.length ? 376 : 410;
      const icon = this.add.image(W / 2 - 150, y, newUnit).setDepth(D);
      icon.setScale((ups.length ? 40 : 80) / icon.height);
      this.tweens.add({ targets: icon, y: y - 8, duration: 400, yoyo: true, repeat: -1 });
      text(this, W / 2 - 110, y, `新しい仲間：${UNITS[newUnit].name}！`, ups.length ? 22 : 30, SHU, { fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 }).setOrigin(0, 0.5).setDepth(D);
    }
    // ゲームコレクション（mononokatari.com）では、ここで広告をはさむ。ふつうに開いたときは すぐ進む
    const adThen = (name, cb) => { if (this.adWait) return; this.adWait = true; window.PortalAds ? window.PortalAds.breakThen('next', name, cb) : cb(); };
    const next = win && BATTLE_STAGES[this.stageIndex + 1] ? this.stageIndex + 1 : null;
    const bx = next != null ? [-195, 0, 195] : [-140, 140];
    button(this, W / 2 + bx[0], 540, 180, 70, 'もう一度', () => adThen('tenka-again', () => this.scene.restart({ stage: this.stageIndex, deck: battleDeck(loadSave()) })), { size: 22 }).setDepth(D);
    if (next != null) button(this, W / 2 + bx[1], 540, 180, 70, 'つぎへ ▶', () => adThen('tenka-again', () => this.scene.restart({ stage: next, deck: battleDeck(loadSave()) })), { size: 22, fill: 0xffd36a }).setDepth(D);
    button(this, W / 2 + bx[bx.length - 1], 540, 180, 70, '地図へ', () => adThen('tenka-to-menu', () => this.scene.start('menu')), { size: 22 }).setDepth(D);
  }

  finishRank(win, reason) {
    const save = loadSave();
    const r = save.rank;
    const before = r.rating;
    const beforeTier = tierOf(before);
    const delta = ratingDelta(before, this.rank.rating, win);
    r.rating += delta;
    r.best = Math.max(r.best, r.rating);
    if (win) r.wins++;
    else r.losses++;
    const reward = win ? 30 : 5;
    save.coins += reward;
    writeSave(save);
    sendPlayer(r, battleDeck(save)); // サーバーがあれば成績と防衛デッキを送る
    const tier = tierOf(r.rating);

    const D = 500;
    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55).setDepth(D).setInteractive();
    panel(this, W / 2 - 300, 128, 600, 474).setDepth(D);
    brush(this, W / 2, 195, win ? '勝利' : '敗北', 80, win ? KIN : '#b8b0d0', { shadow: { offsetX: 0, offsetY: 0, color: win ? '#e8583a' : '#6a5aa0', blur: 18, fill: true } }).setOrigin(0.5).setDepth(D);
    text(this, W / 2, 255, `vs ${this.rank.name}　${reason}`, 22, WASHI).setOrigin(0.5).setDepth(D);
    const sign = delta >= 0 ? '+' : '';
    text(this, W / 2, 310, `レート ${before} → ${r.rating}（${sign}${delta}）`, 30, delta >= 0 ? KIN : '#b8b0d0').setOrigin(0.5).setDepth(D);
    text(this, W / 2, 360, tier.name, 40, tier.color, { fontStyle: 'bold', stroke: '#3a2416', strokeThickness: 4 }).setOrigin(0.5).setDepth(D);
    if (tier !== beforeTier) {
      const up = tier.min > beforeTier.min;
      const t = text(this, W / 2, 412, up ? `ランクアップ！ ${beforeTier.name} → ${tier.name}` : `ランクダウン… ${beforeTier.name} → ${tier.name}`, 26, up ? SHU : '#b8b0d0', { fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5).setDepth(D);
      if (up) this.tweens.add({ targets: t, scale: 1.1, duration: 400, yoyo: true, repeat: -1 });
    } else {
      text(this, W / 2, 412, `小判 +${reward}`, 24, KIN).setOrigin(0.5).setDepth(D);
    }
    button(this, W / 2 - 140, 520, 240, 76, 'ランク戦へ', () => this.scene.start('rank')).setDepth(D);
    button(this, W / 2 + 140, 520, 240, 76, 'メニュー', () => this.scene.start('menu')).setDepth(D);
  }
}
