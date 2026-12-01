import { W, H, STAGES, stageBg, drawPlayerBase, drawEnemyBase } from './backgrounds.js';
import { UNITS, ENEMIES, BATTLE_STAGES, RULES, BUILDINGS, BUILD_MAX, COMMON_CARDS, HAND_FROM_DECK, HAND_FROM_COMMON, cardInfo } from './data.js';
import { Unit, LANE_Y, canHit } from './Unit.js';
import { loadSave, writeSave, addUnit, battleDeck } from './save.js';
import { text, button, cardIcon, INK } from './ui.js';
import { tierOf, ratingDelta, aiSkill } from './rank.js';
import { sendPlayer } from './rankApi.js';

// 画面の配置：左に自分の城（その後ろが建築エリア）、右に敵の城。間に旗が3本
const PLAYER_CASTLE_X = 285;
const ENEMY_CASTLE_X = 1170;
const FLAG_XS = [525, 725, 925];
const BUILD_SLOTS = { spring: 48, dojo: 118, shrine: 188 }; // 建築エリアの地上の建物
const BALLOON_Y = 300; // 風船バリスタの高さ
const PANEL_Y = 616;
const COLORS = { player: 0x4f7fd0, enemy: 0xc0584a };
const RANK_TINT = 0xc9a8ff;

export class BattleScene extends Phaser.Scene {
  constructor() {
    super('battle');
  }

  init(data) {
    this.stageIndex = data.stage ?? 0;
    this.stageDef = BATTLE_STAGES[this.stageIndex];
    this.rank = data.rank ?? null; // ランク戦の相手 { name, rating, team(=デッキ), bg }
    if (this.rank) this.stageDef = { name: 'ランク戦', bg: this.rank.bg, baseHp: RULES.playerBaseHp, spawns: [] };
    this.deck = data.deck;
    this.auto = data.auto;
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
    this.timeLimit = this.rank ? 240 : RULES.timeLimit;
    this.drops = [];
    this.healZones = [];
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;

    // 背景（昼・夕方・夜を重ねて、透明度で切り替える）
    const stage = STAGES.find((s) => s.key === sd.bg) ?? STAGES[0];
    this.dayBg = stageBg(this, stage, false).setDepth(0);
    this.duskBg = stageBg(this, stage, 'dusk')?.setDepth(0).setAlpha(0);
    this.nightBg = stageBg(this, stage, true).setDepth(0).setAlpha(0);
    this.areaGfx = this.add.graphics().setDepth(2);

    // 両陣営
    this.sides = {
      player: this.makeSide('player', PLAYER_CASTLE_X, RULES.playerBaseHp, this.deck),
      enemy: this.makeSide('enemy', ENEMY_CASTLE_X, sd.baseHp, this.rank ? this.rank.team : null),
    };
    this.sides.player.ai = this.auto ? { think: 1, skill: 0.8, wait: 0 } : null;
    if (this.rank) this.sides.enemy.ai = { think: 2, skill: aiSkill(this.rank.rating), wait: 0 };
    this.drawBuildArea();

    // 旗
    this.flags = FLAG_XS.map((x, i) => this.makeFlag(x, i));
    this.redrawArea();

    this.makeUI();
    this.drawHand(this.sides.player);
    if (this.sides.enemy.deck) this.newHand(this.sides.enemy);
    if (this.rank) this.banner(`${this.rank.name}（${tierOf(this.rank.rating).name}）`, '⚔ ランク戦 開始！');
    else this.banner(`${sd.name}`, 'たたかい開始！');
    if (sd.tutorial) this.setupTutorial();
  }

  // ---------- 陣営 ----------
  makeSide(name, castleX, hp, deck) {
    const side = {
      name,
      dir: name === 'player' ? 1 : -1,
      units: [],
      money: deck ? 400 : 0,
      deck: deck ? [...deck] : null,
      hand: [],
      lv: { ballista: 0, spring: 0, dojo: 0, shrine: 0 },
      atkBuff: 0,
      hpBuff: 0,
      ballista: null,
      buildGfx: {},
    };
    side.castle = this.makeCastle(side, castleX, hp);
    return side;
  }

  other(side) {
    return side.name === 'player' ? this.sides.enemy : this.sides.player;
  }

  makeCastle(side, x, hp) {
    // 城の絵を一度テクスチャにして、紙のふち（白い光）をつける
    const shrine = side.name === 'player' || this.rank;
    const key = shrine ? 'castle_shrine' : 'castle_gate';
    if (!this.textures.exists(key)) {
      const g = shrine ? drawPlayerBase(this, 200) : drawEnemyBase(this, 200);
      g.generateTexture(key, 400, 640);
      g.destroy();
    }
    const gfx = this.add.image(x, 0, key).setOrigin(0.5, 0).setDepth(5);
    gfx.setFlipX(side.name === 'player'); // 自分の城は鳥居が前（右）に来るように反転
    if (this.renderer.type === Phaser.WEBGL) {
      gfx.preFX.addShadow(2, 4, 0.06, 1, 0x000000, 6, 0.35);
      gfx.preFX.addGlow(0xfffaf0, 4, 0, false, 0.1, 8);
    }
    const gx = gfx.x;
    const label = text(this, x, 345, '', 22, '#ffffff', { stroke: INK, strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(250);
    const castle = {
      x,
      halfW: 55,
      hp,
      maxHp: hp,
      alive: true,
      side: side.name,
      takeDamage: (dmg) => {
        if (this.over) return;
        castle.hp = Math.max(0, castle.hp - dmg * RULES.baseDamage);
        gfx.x = gx + Phaser.Math.Between(-4, 4);
        this.time.delayedCall(60, () => (gfx.x = gx));
        if (castle.hp <= 0) this.finish(side.name === 'enemy');
      },
      label,
    };
    return castle;
  }

  // ---------- 旗と占領エリア ----------
  makeFlag(x, i) {
    const g = this.add.graphics().setDepth(8);
    const label = text(this, x, LANE_Y + 6, `旗${i + 1}`, 16, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5, 0).setDepth(8);
    const flag = { x, i, owner: null, g, label, wave: Math.random() * 6 };
    this.drawFlag(flag);
    return flag;
  }

  drawFlag(f) {
    const g = f.g;
    const color = f.owner ? COLORS[f.owner] : 0xf4ecd8;
    const top = LANE_Y - 150;
    const w = Math.sin(f.wave) * 4;
    g.clear();
    g.fillStyle(0xffffff, 1).fillRect(f.x - 5, top - 4, 10, 154);
    g.fillStyle(0x4a4a48, 1).fillRect(f.x - 3, top, 6, 150);
    // 紙の旗：白いふち＋色
    const dir = f.owner === 'enemy' ? -1 : 1;
    const pts = [[f.x, top], [f.x + dir * 70, top + 24 + w], [f.x, top + 48]];
    g.fillStyle(0xffffff, 1).fillTriangle(pts[0][0], pts[0][1] - 4, pts[1][0] + dir * 6, pts[1][1], pts[2][0], pts[2][1] + 4);
    g.fillStyle(color, 1).fillTriangle(...pts.flat());
    g.lineStyle(2, 0x3a2416, 0.6).strokeTriangle(...pts.flat());
  }

  /** 自分の城から、続けて持っている旗までが占領エリア。その先端のx */
  front(side) {
    if (side.name === 'player') {
      let x = PLAYER_CASTLE_X + 70;
      for (const f of this.flags) {
        if (f.owner !== 'player') break;
        x = f.x;
      }
      return x;
    }
    let x = ENEMY_CASTLE_X - 70;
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
              this.tweens.add({ targets: g.label, scale: 1.4, duration: 150, yoyo: true });
            }
          }
        });
      }
    }
    if (changed) {
      this.redrawArea();
      this.moveBallistas();
    }
  }

  redrawArea() {
    const g = this.areaGfx;
    g.clear();
    const pf = this.front(this.sides.player);
    const ef = this.front(this.sides.enemy);
    g.fillStyle(COLORS.player, 0.13).fillRect(PLAYER_CASTLE_X, 140, pf - PLAYER_CASTLE_X, LANE_Y - 130);
    g.fillStyle(COLORS.enemy, 0.13).fillRect(ef, 140, ENEMY_CASTLE_X - ef, LANE_Y - 130);
    for (const f of this.flags) this.drawFlag(f);
  }

  // ---------- 建築 ----------
  drawBuildArea() {
    const g = this.add.graphics().setDepth(3);
    g.lineStyle(3, 0xffffff, 0.55);
    for (const x of Object.values(BUILD_SLOTS)) g.strokeRoundedRect(x - 30, LANE_Y - 62, 60, 62, 8);
    text(this, 118, LANE_Y - 150, '建築エリア', 16, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5).setDepth(3);
  }

  build(side, key) {
    const lv = ++side.lv[key];
    if (key === 'ballista') {
      if (!side.ballista) side.ballista = this.makeBallista(side);
      const st = BUILDINGS.ballista.lv[lv - 1];
      const b = side.ballista;
      const ratio = b.hp / b.maxHp;
      b.maxHp = st.hp;
      b.hp = Math.max(b.hp, st.hp * ratio);
      b.lvText.setText(`Lv${lv}`);
    } else if (side.name === 'player') {
      side.buildGfx[key]?.destroy();
      side.buildGfx[key] = this.drawBuilding(key, BUILD_SLOTS[key], lv);
    } else {
      this.drawEnemyBuildings(side);
    }
  }

  /** 地上の建物（紙で作った小屋） */
  drawBuilding(key, x, lv) {
    const c = this.add.container(x, LANE_Y).setDepth(6);
    const g = this.add.graphics();
    const color = { spring: 0x8cc4d8, dojo: 0xd8b088, shrine: 0xe6a0a0 }[key];
    const h = 42 + lv * 6;
    g.fillStyle(0x000000, 0.2).fillEllipse(4, 2, 70, 12);
    g.fillStyle(0xfffaf0, 1).fillRoundedRect(-30, -h - 4, 60, h + 6, 6);
    g.fillStyle(color, 1).fillRoundedRect(-26, -h, 52, h, 5);
    g.fillStyle(0x7a4a2a, 1).fillTriangle(-34, -h + 2, 0, -h - 24, 34, -h + 2);
    g.lineStyle(3, 0xfffaf0, 1).strokeTriangle(-34, -h + 2, 0, -h - 24, 34, -h + 2);
    const icon = text(this, 0, -h / 2 - 2, BUILDINGS[key].icon, 24).setOrigin(0.5);
    const lvt = text(this, 0, -h - 40, `Lv${lv}`, 15, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5);
    c.add([g, icon, lvt]);
    c.setScale(1, 0.01);
    this.tweens.add({ targets: c, scaleY: 1, duration: 300, ease: 'Back.easeOut' });
    return c;
  }

  /** ランク戦の相手の建物は、城の上に札で出す */
  drawEnemyBuildings(side) {
    side.buildLabel?.destroy();
    const parts = ['spring', 'dojo', 'shrine'].filter((k) => side.lv[k]).map((k) => `${BUILDINGS[k].icon}${side.lv[k]}`);
    side.buildLabel = text(this, ENEMY_CASTLE_X, 405, parts.join(' '), 20, '#ffffff', { stroke: INK, strokeThickness: 5 }).setOrigin(0.5).setDepth(250);
  }

  /** 風船で浮かぶバリスタ。占領エリアの先端についていく */
  makeBallista(side) {
    const dir = side.dir;
    const c = this.add.container(side.castle.x + dir * 20, BALLOON_Y).setDepth(120);
    const g = this.add.graphics();
    const bal = side.name === 'player' ? 0xe85a4a : 0x9a6ad8;
    // 風船（紙のふち付き）
    for (const [bx, by, r] of [[-22, -92, 26], [20, -98, 30]]) {
      g.lineStyle(2, 0x5a4a3a, 1).lineBetween(bx, by + r, 0, -18);
      g.fillStyle(0xfffaf0, 1).fillCircle(bx, by, r + 4);
      g.fillStyle(bal, 1).fillCircle(bx, by, r);
      g.fillStyle(0xffffff, 0.5).fillCircle(bx - r * 0.35, by - r * 0.35, r * 0.25);
    }
    // 台と弓
    g.fillStyle(0xfffaf0, 1).fillRoundedRect(-44, -22, 88, 30, 8);
    g.fillStyle(0x8a6a4a, 1).fillRoundedRect(-40, -18, 80, 22, 6);
    g.lineStyle(6, 0x5a3a22, 1);
    g.beginPath();
    const a0 = dir > 0 ? 0 : Math.PI;
    g.arc(dir * 6, -30, 26, a0 - 1.2, a0 + 1.2, false);
    g.strokePath();
    g.lineStyle(5, 0x5a3a22, 1).lineBetween(-dir * 24, -30, dir * 44, -30);
    g.fillStyle(0x5a3a22, 1).fillTriangle(dir * 44, -38, dir * 58, -30, dir * 44, -22);
    const lvText = text(this, 0, -2, 'Lv1', 14, '#ffffff', { stroke: INK, strokeThickness: 3 }).setOrigin(0.5, 0.5);
    const hpBar = this.add.graphics();
    c.add([g, lvText, hpBar]);
    if (side.name === 'enemy' && this.rank) g.setAlpha(0.95);
    c.setScale(0.01);
    this.tweens.add({ targets: c, scale: 1, duration: 300, ease: 'Back.easeOut' });
    const b = {
      side: side.name,
      x: c.x,
      y: BALLOON_Y,
      dir,
      air: true,
      halfW: 40,
      hp: 1,
      maxHp: 1,
      alive: true,
      cool: 1,
      c,
      lvText,
      hpBar,
      t: 0,
      takeDamage: (dmg) => {
        if (!b.alive) return;
        b.hp -= dmg;
        g.setAlpha(0.6);
        this.time.delayedCall(80, () => g.setAlpha(1));
        if (b.hp <= 0) this.destroyBallista(side);
      },
    };
    this.time.delayedCall(10, () => this.moveBallistas());
    return b;
  }

  destroyBallista(side) {
    const b = side.ballista;
    b.alive = false;
    side.ballista = null;
    side.lv.ballista = 0; // こわれたら建築カードにもどる
    this.tweens.add({ targets: b.c, y: LANE_Y, angle: b.dir * -30, alpha: 0, duration: 700, onComplete: () => b.c.destroy() });
    if (side.name === 'player') {
      this.banner('🎈 バリスタがこわれた！', 'カードからもう一度建てられる');
      this.drawHand(side);
    }
  }

  moveBallistas() {
    for (const side of Object.values(this.sides)) {
      const b = side.ballista;
      if (!b?.alive) continue;
      const x = this.front(side) - side.dir * 60;
      this.tweens.add({ targets: b, x, duration: 1500, ease: 'Sine.easeInOut' });
    }
  }

  updateBallista(side, dt) {
    const b = side.ballista;
    if (!b?.alive) return;
    b.t += dt;
    b.c.x = b.x;
    b.c.y = BALLOON_Y + Math.sin(b.t * 1.8) * 6;
    b.hpBar.clear();
    b.hpBar.fillStyle(0x3a2416, 1).fillRect(-40, 12, 80, 8);
    b.hpBar.fillStyle(side.name === 'player' ? 0x7ad07a : 0xb57aff, 1).fillRect(-38, 14, (76 * b.hp) / b.maxHp, 4);
    b.cool -= dt;
    if (b.cool > 0) return;
    const st = BUILDINGS.ballista.lv[side.lv.ballista - 1];
    const foe = this.other(side);
    const ahead = (o) => (o.x - b.x) * b.dir;
    const targets = foe.units.filter((u) => u.alive && ahead(u) > -30 && ahead(u) <= st.range).sort((a, c) => ahead(a) - ahead(c));
    let t = targets[0];
    if (!t && ahead(foe.castle) <= st.range) t = foe.castle;
    if (!t) return;
    b.cool = st.rate;
    const arrow = this.add.rectangle(b.x + b.dir * 50, b.c.y - 30, 26, 5, 0x5a3a22).setDepth(150);
    arrow.rotation = Math.atan2((t.y ?? LANE_Y) - 40 - arrow.y, t.x - arrow.x);
    this.tweens.add({ targets: arrow, x: t.x, y: (t.y ?? LANE_Y) - 40, duration: 220, onComplete: () => arrow.destroy() });
    t.takeDamage(st.atk * (1 + side.atkBuff), b);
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
    if (card.kind === 'build' && this.night) return '夜は建てられない';
    if (side.money < card.cost) return '妖力が足りない';
    return null;
  }

  /** 手札を引く：デッキから3枚＋デッキ外の共通カードから2枚 */
  newHand(side) {
    const pool = side.deck.filter((k) => !(BUILDINGS[k] && side.lv[k] >= BUILD_MAX));
    const pick = (arr, n) => Phaser.Utils.Array.Shuffle([...arr]).slice(0, n);
    side.hand = [...pick(pool, HAND_FROM_DECK).map((k) => ({ key: k, deck: true })), ...pick(Object.keys(COMMON_CARDS), HAND_FROM_COMMON).map((k) => ({ key: k, deck: false }))];
    if (side.name === 'player' && this.tut?.force) {
      const k = this.tut.force;
      this.tut.force = null;
      side.hand[0] = { key: k, deck: true };
      side.hand = side.hand.filter((c, i) => i === 0 || c.key !== k);
      while (side.hand.length < 5) side.hand.splice(HAND_FROM_DECK - 1, 0, { key: pick(pool.filter((p) => !side.hand.some((c) => c.key === p)), 1)[0] ?? 'c_atk', deck: false });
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
        break;
      case 'build':
      case 'up':
        this.build(side, c.key);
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
    this.newHand(side);
    return true;
  }

  reroll(side) {
    if (this.over || side.money < RULES.rerollCost) return;
    side.money -= RULES.rerollCost;
    this.newHand(side);
  }

  summon(side, key) {
    const def = UNITS[key];
    const isPlayer = side.name === 'player';
    const u = new Unit(this, key, def, side.name, side.castle.x + side.dir * 60, {
      flip: isPlayer, // 絵は左向きなので、右へ進む味方は反転
      tint: isPlayer ? null : RANK_TINT,
      boost: side.lv.dojo ? BUILDINGS.dojo.lv[side.lv.dojo - 1].boost : 0,
      hpMul: 1 + side.hpBuff,
    });
    side.units.push(u);
    if (isPlayer) this.summoned++;
  }

  /** u から見た敵（妖怪＋風船バリスタ） */
  foesOf(u) {
    const foe = this.other(this.sides[u.side]);
    return foe.ballista?.alive ? [...foe.units, foe.ballista] : foe.units;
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
    const panel = this.add.graphics().setDepth(D);
    panel.fillStyle(0x2a1a10, 0.72).fillRect(0, PANEL_Y, W, H - PANEL_Y);
    panel.lineStyle(4, 0x3a2416).lineBetween(0, PANEL_Y, W, PANEL_Y);

    // 妖力
    this.moneyText = text(this, 92, PANEL_Y + 34, '', 34, '#ffe08a', { stroke: INK, strokeThickness: 6, fontStyle: 'bold' }).setOrigin(0.5).setDepth(D);
    this.rateText = text(this, 92, PANEL_Y + 74, '', 16, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5).setDepth(D);

    // 手札5枚
    this.cardViews = [0, 1, 2, 3, 4].map((i) => this.makeCardView(i, 278 + i * 166 + (i >= HAND_FROM_DECK ? 14 : 0), PANEL_Y + 52));
    text(this, 278 + 166, PANEL_Y - 2, 'デッキから', 14, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(D);
    text(this, 278 + 3.5 * 166 + 14, PANEL_Y - 2, '共通カード', 14, '#ffffff', { stroke: INK, strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(D);
    this.rerollBtn = button(this, 1196, PANEL_Y + 52, 140, 84, '', () => this.reroll(this.sides.player), { size: 18 }).setDepth(D);

    // 上：昼夜・残り時間・速さ・やめる
    this.dayText = text(this, W / 2, 14, '', 26, '#ffffff', { stroke: INK, strokeThickness: 6 }).setOrigin(0.5, 0).setDepth(D);
    this.timeText = text(this, W / 2, 50, '', 20, '#ffffff', { stroke: INK, strokeThickness: 5 }).setOrigin(0.5, 0).setDepth(D);
    this.speedBtn = button(this, 1060, 36, 110, 52, '速さ×1', () => this.toggleSpeed(), { size: 20 }).setDepth(D);
    button(this, 1200, 36, 130, 52, this.rank ? '降参' : 'やめる', () => (this.rank ? this.finish(false, '降参') : this.scene.start('menu')), { size: 20 }).setDepth(D);
    this.buffText = text(this, 20, 18, '', 20, '#ffffff', { stroke: INK, strokeThickness: 5 }).setDepth(D);
  }

  makeCardView(i, x, y) {
    const c = this.add.container(x, y).setDepth(301);
    const w = 156;
    const h = 92;
    const bg = this.add.graphics();
    const shade = this.add.graphics();
    c.add(bg);
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    const view = { i, c, bg, shade, w, h, parts: [] };
    c.on('pointerdown', () => {
      if (this.useCard(this.sides.player, i)) return;
      const card = this.sides.player.hand[i] && this.cardState(this.sides.player, this.sides.player.hand[i].key);
      if (card) this.popText(this.cantUse(this.sides.player, card) ?? '', '#ffd0d0');
      this.tweens.add({ targets: c, x: x + 6, duration: 50, yoyo: true, repeat: 1 });
    });
    return view;
  }

  /** 手札の見た目を作り直す */
  drawHand(side) {
    if (side.name !== 'player' || !this.cardViews) return;
    if (!side.hand.length) return this.newHand(side);
    side.hand.forEach((h, i) => {
      const v = this.cardViews[i];
      v.parts.forEach((p) => p.destroy());
      const card = this.cardState(side, h.key);
      const fill = { unit: 0xfff4dc, build: 0xe2f0d6, up: 0xffe6b0, common: 0xe8dcf4 }[card.kind];
      const { w, h: hh } = v;
      v.bg.clear();
      v.bg.fillStyle(0xfffaf0, 1).fillRoundedRect(-w / 2 - 4, -hh / 2 - 4, w + 8, hh + 8, 14);
      v.bg.fillStyle(0x3a2416, 1).fillRoundedRect(-w / 2 - 1, -hh / 2 - 1, w + 2, hh + 2, 12);
      v.bg.fillStyle(fill, 1).fillRoundedRect(-w / 2 + 1, -hh / 2 + 1, w - 2, hh - 2, 11);
      const icon = cardIcon(this, h.key, -44, 2, 62, card);
      const kind = { unit: '召喚', build: '建築', up: '強化', common: '共通' }[card.kind];
      const u = card.kind === 'unit' ? UNITS[h.key] : null;
      const tag = u ? `${u.air ? '空' : '地'}・${{ melee: '近接', mid: '中距離', far: '遠隔' }[u.reach]}` : kind;
      const name = text(this, 30, -24, card.name, card.name.length > 5 ? 15 : 18, INK, { fontStyle: 'bold' }).setOrigin(0.5);
      const sub = text(this, 30, 4, tag, 14, '#6a4a36').setOrigin(0.5);
      const cost = text(this, 30, 28, `妖力 ${card.cost}`, 17, '#7a3a10', { fontStyle: 'bold' }).setOrigin(0.5);
      v.c.add([icon, name, sub, cost, v.shade]);
      v.parts = [icon, name, sub, cost];
      v.card = card;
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
      if (why) v.shade.fillStyle(0x000000, why === '妖力が足りない' ? 0.4 : 0.6).fillRoundedRect(-v.w / 2, -v.h / 2, v.w, v.h, 11);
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
    this.dayTimer = this.dayLen; // 切り替わったらそこから数え直し
    this.tweens.add({ targets: this.nightBg, alpha: night ? 1 : 0, duration: 1200 });
    if (this.duskBg) this.tweens.add({ targets: this.duskBg, alpha: 0, duration: night ? 1600 : 600 });
    if (changed || reason) this.banner(night ? '🌙 夜になった' : '☀ 昼になった', reason ?? (night ? '百鬼夜行が強くなる・建築できない' : '建築できるようになった'));
  }

  banner(title, sub = '') {
    const t1 = text(this, W / 2, 200, title, 54, '#ffffff', { stroke: INK, strokeThickness: 10 }).setOrigin(0.5).setDepth(400);
    const t2 = text(this, W / 2, 262, sub, 26, '#ffffff', { stroke: INK, strokeThickness: 6 }).setOrigin(0.5).setDepth(400);
    for (const t of [t1, t2]) {
      t.setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 200, hold: 1300, yoyo: true, onComplete: () => t.destroy() });
    }
  }

  popText(msg, color = '#ffffff') {
    if (!msg) return;
    const t = text(this, W / 2, PANEL_Y - 40, msg, 26, color, { stroke: INK, strokeThickness: 6 }).setOrigin(0.5).setDepth(420);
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
    const value = Math.round((u.def.reward ?? u.def.cost * RULES.dropRate) * (from?.abil?.dropMul ?? 1)); // 妖力収奪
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
    const d = { c, value, life: RULES.dropLife, x };
    c.on('pointerdown', () => this.collect(d));
    this.drops.push(d);
  }

  collect(d) {
    if (d.done) return;
    d.done = true;
    this.sides.player.money += d.value;
    this.collected++;
    d.c.disableInteractive();
    this.tweens.add({ targets: d.c, x: 92, y: PANEL_Y + 34, scale: 0.4, duration: 400, ease: 'Quad.easeIn', onComplete: () => d.c.destroy() });
  }

  updateDrops(dt) {
    for (const d of this.drops) {
      if (d.done) continue;
      d.life -= dt;
      if (this.auto) this.collect(d);
      else if (d.life <= 0) {
        d.done = true;
        this.tweens.add({ targets: d.c, alpha: 0, duration: 300, onComplete: () => d.c.destroy() });
      } else if (d.life < 3) d.c.setAlpha(0.5 + 0.5 * Math.abs(Math.sin(d.life * 6)));
    }
    this.drops = this.drops.filter((d) => !d.done);
  }

  // ---------- 毎フレーム ----------
  update(_, deltaMs) {
    if (this.over) return;
    const dt = Math.min(deltaMs / 1000, 0.05) * this.speed;
    this.elapsed += dt;
    const { player, enemy } = this.sides;

    // 妖力（妖力の泉で増える）
    for (const side of [player, enemy]) {
      if (!side.deck) continue;
      const spring = side.lv.spring ? BUILDINGS.spring.lv[side.lv.spring - 1].rate : 0;
      side.rate = RULES.yoryokuRate + spring;
      side.money = Math.min(RULES.yoryokuMax, side.money + side.rate * dt);
    }

    // 昼夜（夜の前に夕方）
    this.dayTimer -= dt;
    if (!this.night && this.duskBg && this.dayTimer <= RULES.duskSeconds && !this.duskShown) {
      this.duskShown = true;
      this.tweens.add({ targets: this.duskBg, alpha: 1, duration: 1500 });
      this.popText('🌇 夕方…もうすぐ夜（建てるなら今！）', '#ffd36a');
    }
    if (this.dayTimer <= 0) this.setNight(!this.night);
    if (this.night) this.duskShown = false;

    // 敵の出現・CPUの判断
    if (!this.rank) this.spawnEnemies();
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
    const targetsOf = (side) => (side.ballista?.alive ? [...side.units, side.ballista] : side.units);
    for (const side of [player, enemy]) {
      const foe = this.other(side);
      const opp = targetsOf(foe);
      for (const u of side.units) u.update(dt, opp, foe.castle, this.mult(u, side));
    }
    for (const side of [player, enemy]) {
      side.units = side.units.filter((u) => !u.dead);
      this.updateBallista(side, dt);
    }
    this.updateHealZones(dt);
    this.checkFlags();
    this.updateDrops(dt);
    for (const f of this.flags) {
      f.wave += dt * 4;
      if (Math.floor(f.wave * 4) !== f.lastWave) (f.lastWave = Math.floor(f.wave * 4)), this.drawFlag(f);
    }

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
    if (this.inOwnArea(u)) speed *= RULES.areaSpeed;
    if (side.rushUntil > this.elapsed) speed *= 1.5;
    return { atk, speed };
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

  spawnEnemy(key) {
    const extra = (this.stageDef.power ?? 1) - 1;
    const def = ENEMIES[key];
    this.sides.enemy.units.push(new Unit(this, key, def, 'enemy', ENEMY_CASTLE_X - 60, { boost: def.boss ? extra / 2 : extra })); // ボスは強くしすぎない
  }

  // ---------- CPU：手札5枚から選ぶ（ランク戦の相手・確認用の自動プレイ） ----------
  aiThink(side, dt) {
    const ai = side.ai;
    ai.think -= dt;
    ai.wait += dt;
    if (ai.think > 0) return;
    ai.think = 1.8 - 1.4 * ai.skill + Math.random() * 0.5; // うまい相手ほど判断が速い
    const foe = this.other(side);
    const castleRatio = side.castle.hp / side.castle.maxHp;
    const danger = foe.units.filter((u) => Math.abs(u.x - side.castle.x) < 260).length;
    const enemyAir = foe.units.some((u) => u.air);
    const dusk = !this.night && this.dayTimer < RULES.duskSeconds + 5;

    const score = (h) => {
      const c = this.cardState(side, h.key);
      if (c.kind === 'build' && this.night) return -1;
      let s = 1;
      if (c.kind === 'unit') {
        const d = UNITS[h.key];
        s = 1 + d.cost / 700;
        if (enemyAir && (d.air || d.reach !== 'melee')) s += 0.5 * ai.skill;
        if (danger) s += 0.5;
      } else if (c.kind === 'build' || c.kind === 'up') {
        const early = this.elapsed < 70 ? 0.8 : 0;
        const up = c.kind === 'up';
        s = { spring: up ? 0.8 + early / 2 : 1.6 + early, ballista: up ? 1.1 : 1.8 + (enemyAir ? 0.5 : 0), dojo: up ? 0.9 : 1.2, shrine: up ? 0.8 : 1.0 }[h.key];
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
    this.moneyText.setText(`妖力 ${Math.floor(p.money)}`);
    this.rateText.setText(`1秒に +${p.rate ?? RULES.yoryokuRate}`);
    this.rerollBtn.setLabel(`引き直し\n妖力 ${RULES.rerollCost}`);
    this.rerollBtn.setEnabled(p.money >= RULES.rerollCost);
    const dusk = !this.night && this.dayTimer <= RULES.duskSeconds;
    this.dayText.setText(`${this.night ? '🌙 夜（建築できない）' : dusk ? '🌇 夕方' : '☀ 昼'}　あと${Math.ceil(this.dayTimer)}秒`);
    const left = Math.max(0, this.timeLimit - this.elapsed);
    this.timeText.setText(`残り ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`);
    for (const s of Object.values(this.sides)) s.castle.label.setText(`${Math.ceil(s.castle.hp)} / ${s.castle.maxHp}`);
    if (this.rank) this.sides.enemy.castle.label.setText(`${this.rank.name}\n${Math.ceil(this.sides.enemy.castle.hp)} / ${this.sides.enemy.castle.maxHp}`);
    const buffs = [];
    if (p.atkBuff) buffs.push(`⚔+${Math.round(p.atkBuff * 100)}%`);
    if (p.hpBuff) buffs.push(`❤+${Math.round(p.hpBuff * 100)}%`);
    this.buffText.setText(buffs.join('  '));
    this.refreshCards();
  }

  // ---------- チュートリアル ----------
  setupTutorial() {
    const cardAt = (i) => ({ x: this.cardViews[i].c.x, y: PANEL_Y - 30 });
    const steps = [
      { msg: '下の5枚のカードから1枚えらんで使うよ。\nまずは妖怪を召喚しよう！', at: cardAt(0), force: this.deck.find((k) => UNITS[k]), done: () => this.summoned >= 1 },
      { msg: '使うと、また新しい5枚が出てくる。\n左の3枚はデッキから、右の2枚は共通カード', wait: 7 },
      { msg: '「建築」カードで城の後ろに建物が建つよ。\n🎈風船バリスタを建ててみよう', at: cardAt(0), force: 'ballista', done: () => this.sides.player.lv.ballista >= 1, giveUp: 30 },
      { msg: '建てたカードは「強化」カードに変わるよ', wait: 6 },
      { msg: '旗を通ると、そこまでが自分の陣地（青）。\n陣地の中では妖怪が速く動ける！', at: { x: FLAG_XS[0], y: LANE_Y - 190 }, wait: 8 },
      { msg: '敵を倒すと妖力が落ちる。\nタップして拾おう！', done: () => this.collected >= 1, giveUp: 30, pointDrop: true },
      { msg: '空を飛ぶ敵には、地上の近くで戦う妖怪は\n攻撃できない。空の妖怪・遠距離・バリスタで！', wait: 9 },
      { msg: '夜は敵が強くなって、新しく建てられない。\n夕方のうちに建てておこう', at: { x: W / 2, y: 110, up: true }, wait: 8 },
      { msg: 'その調子！敵の城をたおそう', wait: 4 },
    ];
    const box = this.add.container(0, 0).setDepth(450);
    const bg = this.add.graphics();
    const msg = text(this, W / 2, 150, '', 26, INK, { align: 'center' }).setOrigin(0.5);
    const hand = text(this, 0, 0, '', 56).setOrigin(0.5);
    box.add([bg, msg, hand]);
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
    tut.bg.fillStyle(0x3a2416, 1).fillRoundedRect(W / 2 - w / 2 - 4, 150 - h / 2 - 4, w + 8, h + 8, 18);
    tut.bg.fillStyle(0xfffaf0, 1).fillRoundedRect(W / 2 - w / 2, 150 - h / 2, w, h, 16);
    tut.hand.setVisible(!!step.at);
    if (step.at) tut.hand.setText(step.at.up ? '👆' : '👇').setPosition(step.at.x, step.at.y);
  }

  updateTutorial(dt) {
    const tut = this.tut;
    const step = tut.steps[tut.i];
    if (!step) return;
    tut.t += dt;
    if (step.pointDrop) {
      const d = this.drops[0];
      tut.hand.setVisible(!!d);
      if (d) tut.hand.setText('👇').setPosition(d.c.x, d.c.y - 60);
    }
    const ok = step.done ? step.done() || (step.giveUp && tut.t >= step.giveUp) : tut.t >= step.wait;
    if (ok) this.nextTutorial();
  }

  // ---------- 終わり ----------
  finish(win, reason = '') {
    if (this.over) return;
    this.over = true;
    this.refreshUI();
    if (this.rank) return this.finishRank(win, reason);
    const save = loadSave();
    const reward = win ? this.stageDef.reward : Math.floor(this.stageDef.reward * 0.2);
    save.coins += reward;
    if (win && !save.cleared.includes(this.stageIndex)) save.cleared.push(this.stageIndex);
    const newUnit = win && this.stageDef.unlock && addUnit(save, this.stageDef.unlock) ? this.stageDef.unlock : null;
    writeSave(save);
    this.tut?.box.destroy();

    const D = 500;
    this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55).setDepth(D).setInteractive();
    const box = this.add.graphics().setDepth(D);
    box.fillStyle(0x3a2416, 1).fillRoundedRect(W / 2 - 304, 124, 608, 482, 24);
    box.fillStyle(0xfff4dc, 1).fillRoundedRect(W / 2 - 300, 128, 600, 474, 22);
    text(this, W / 2, 200, win ? '勝利！' : '敗北…', 72, win ? '#d9412b' : '#4a4a6a', { fontStyle: 'bold' }).setOrigin(0.5).setDepth(D);
    text(this, W / 2, 265, reason, 24).setOrigin(0.5).setDepth(D);
    text(this, W / 2, 310, `小判 +${reward}（所持 ${save.coins}）`, 30).setOrigin(0.5).setDepth(D);
    if (newUnit) {
      const icon = this.add.image(W / 2 - 150, 390, newUnit).setDepth(D);
      icon.setScale(80 / icon.height);
      this.tweens.add({ targets: icon, y: 380, duration: 400, yoyo: true, repeat: -1 });
      text(this, W / 2 - 90, 390, `新しい仲間：${UNITS[newUnit].name}！`, 30, '#d9412b', { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(D);
    }
    button(this, W / 2 - 140, 520, 240, 76, 'もう一度', () => this.scene.restart({ stage: this.stageIndex, deck: this.deck })).setDepth(D);
    button(this, W / 2 + 140, 520, 240, 76, 'ステージ選択', () => this.scene.start('menu'), { size: 24 }).setDepth(D);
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
    const box = this.add.graphics().setDepth(D);
    box.fillStyle(0x3a2416, 1).fillRoundedRect(W / 2 - 304, 124, 608, 482, 24);
    box.fillStyle(0xfff4dc, 1).fillRoundedRect(W / 2 - 300, 128, 600, 474, 22);
    text(this, W / 2, 195, win ? '勝利！' : '敗北…', 72, win ? '#d9412b' : '#4a4a6a', { fontStyle: 'bold' }).setOrigin(0.5).setDepth(D);
    text(this, W / 2, 255, `vs ${this.rank.name}　${reason}`, 22).setOrigin(0.5).setDepth(D);
    const sign = delta >= 0 ? '+' : '';
    text(this, W / 2, 310, `レート ${before} → ${r.rating}（${sign}${delta}）`, 30, delta >= 0 ? '#d9412b' : '#4a4a6a').setOrigin(0.5).setDepth(D);
    text(this, W / 2, 360, tier.name, 40, tier.color, { fontStyle: 'bold', stroke: '#3a2416', strokeThickness: 4 }).setOrigin(0.5).setDepth(D);
    if (tier !== beforeTier) {
      const up = tier.min > beforeTier.min;
      const t = text(this, W / 2, 412, up ? `ランクアップ！ ${beforeTier.name} → ${tier.name}` : `ランクダウン… ${beforeTier.name} → ${tier.name}`, 26, up ? '#d9412b' : '#4a4a6a', { fontStyle: 'bold' }).setOrigin(0.5).setDepth(D);
      if (up) this.tweens.add({ targets: t, scale: 1.1, duration: 400, yoyo: true, repeat: -1 });
    } else {
      text(this, W / 2, 412, `小判 +${reward}`, 24).setOrigin(0.5).setDepth(D);
    }
    button(this, W / 2 - 140, 520, 240, 76, 'ランク戦へ', () => this.scene.start('rank')).setDepth(D);
    button(this, W / 2 + 140, 520, 240, 76, 'メニュー', () => this.scene.start('menu')).setDepth(D);
  }
}
