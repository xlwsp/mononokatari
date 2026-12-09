// バトル中の妖怪1体（ペーパークラフトの切り絵が、ぴょこぴょこ動く）
// 特殊能力は「ユニット性能仕様書」の通り（data.js の abil）
import { sfx } from './sfx.js';
import { DIST, SPEED, UNIT_SIZE, ENEMY_SPEED } from './data.js';

export const LANE_Y = 548; // 地上の妖怪の足もと
export const AIR_Y = 390; // 空を飛ぶ妖怪の足もと

/** a が b を攻撃できるか：地上の近接は空の相手に届かない */
export function canHit(a, b) {
  if (!b.air) return true;
  return a.air || a.reach !== 'melee';
}

export class Unit {
  /**
   * @param opts.flip 絵を左右反転するか
   * @param opts.tint 色（ランク戦の相手は紫っぽく）
   * @param opts.boost 修行場などで強くなる割合（0.1 = +10%）
   * @param opts.hpMul 体力の倍率（HP強化カード）
   * @param opts.giant 巨大化マシン { hp, atk, size }（倍率）
   */
  constructor(scene, key, def, side, x, opts = {}) {
    this.scene = scene;
    this.key = key;
    this.def = def;
    this.abil = def.abil ?? {};
    this.side = side; // 'player' | 'enemy'
    this.dir = side === 'player' ? 1 : -1; // 味方は右へ、敵は左へ進む
    this.air = !!def.air;
    // 仕様書の数字（妖怪）は画面の大きさに直す。百鬼夜行は px のまま
    const spec = !!def.no;
    this.range = def.range * (spec ? DIST : 1);
    this.speed = def.speed * (spec ? SPEED : ENEMY_SPEED);
    this.radius = (def.radius ?? 0) * (spec ? DIST : 1);
    this.reach = def.reach ?? (def.range >= 100 ? 'mid' : 'melee');
    this.dist = (v) => v * (spec ? DIST : 1);
    this.power = 1 + (opts.boost ?? 0);
    const g = opts.giant;
    this.giant = !!g;
    if (g) this.power *= g.atk; // 攻撃（自爆・怨炎なども）が g.atk 倍、体力は g.hp 倍
    this.maxHp = def.hp * this.power * (opts.hpMul ?? 1) * (g ? g.hp / g.atk : 1);
    this.hp = this.maxHp;
    this.shield = 0;
    this.x = x;
    this.prevX = x;
    this.y = (this.air ? AIR_Y : LANE_Y) + Phaser.Math.Between(-14, 10);
    this.cool = 0;
    this.stun = 0;
    this.kbDone = 0;
    this.age = 0;
    this.shots = 0;
    this.firstDone = false;
    this.fx = {}; // 状態異常 { slow, atkDown, poison, burn }
    this.fighting = false;
    this.dead = false;
    this.downed = false; // 蘇生まちの間
    this.lunge = 0;
    this.t = Math.random() * 10;

    if (this.air) this.shadow = scene.add.ellipse(x, LANE_Y + 4, 52, 12, 0x000000, 0.22).setDepth(9);
    this.sprite = scene.add.image(x, this.y, def.tex ?? key).setOrigin(0.5, 1).setDepth((this.air ? 60 : 10) + this.y / 10);
    const size = (def.size ?? 95) * UNIT_SIZE * (g?.size ?? 1);
    this.baseScale = size / this.sprite.height;
    this.sprite.setScale(this.baseScale).setFlipX(!!opts.flip);
    this.baseTint = opts.tint ?? def.tint ?? null;
    if (this.baseTint) this.sprite.setTint(this.baseTint);
    this.halfW = this.sprite.displayWidth * 0.32;
    this.hpBar = scene.add.graphics().setDepth(200);

    // 出てくるときにポンと出る（紙をめくるように）
    this.sprite.setScale(0.01, this.baseScale);
    scene.tweens.add({ targets: this.sprite, scaleX: this.baseScale, duration: 220, ease: 'Back.easeOut' });
  }

  get alive() {
    return !this.dead && !this.downed;
  }

  get now() {
    return this.scene.elapsed;
  }

  /** 自分の前方にいる相手との距離（負なら後ろ） */
  distTo(o) {
    return (o.x - this.x) * this.dir - o.halfW;
  }

  /** ランギョ・リュウランの成長段階 */
  get growth() {
    const g = this.abil.grow;
    return g ? Math.min(g.max, Math.floor(this.age / g.every)) : 0;
  }

  slowPct() {
    let s = 0;
    for (const k of ['slow', 'poison']) if (this.fx[k]?.until > this.now) s = Math.max(s, this.fx[k].slow ?? 0);
    return s;
  }

  /**
   * @param mult { atk, speed } 昼夜・占領エリア・強化カードをまとめた倍率
   */
  update(dt, opponents, enemyBase, mult) {
    if (this.dead) return;
    this.t += dt;
    this.age += dt;
    this.prevX = this.x;
    if (this.downed) {
      this.downTimer -= dt;
      if (this.downTimer <= 0) this.revive();
      return;
    }
    // 毒・炎上（持続ダメージ）、再生
    for (const k of ['poison', 'burn']) {
      const e = this.fx[k];
      if (e?.until > this.now) this.takeDamage(e.dps * dt, e.src, { dot: true });
      if (this.dead || this.downed) return;
    }
    if (this.abil.regen) this.heal(this.abil.regen * dt);

    if (this.stun > 0) {
      this.stun -= dt; // 吹き飛び中・金縛り中は動かない（絵の位置はトゥイーンにまかせる）
      if (this.shadow) this.shadow.x = this.sprite.x;
      this.drawHp();
      return;
    }
    const inRange = opponents.filter((o) => o.alive && canHit(this, o) && this.distTo(o) <= this.range && this.distTo(o) > -o.halfW * 2 - 20);
    const baseInRange = this.distTo(enemyBase) <= this.range;

    if (inRange.length || baseInRange) {
      if (!this.fighting) {
        this.fighting = true;
        this.cool = Math.min(this.cool, 0.35);
      }
      const rateDown = this.fx.poison?.until > this.now ? this.fx.poison.rateDown ?? 0 : 0;
      this.cool -= dt * (1 - rateDown) * (mult.haste ?? 1);
      if (this.cool <= 0) {
        this.cool = this.def.rate;
        this.attack(inRange, baseInRange ? enemyBase : null, opponents, mult);
      }
      this.bob = 0;
    } else {
      this.fighting = false;
      this.cool = Math.max(this.cool - dt, 0);
      let sp = this.speed * mult.speed * (1 - this.slowPct());
      const dash = this.abil.dash;
      if (dash && this.age < dash.time) sp *= dash.mul; // 疾風
      this.x += this.dir * sp * dt;
      this.bob = 1;
    }
    this.place();
  }

  /** 絵の位置。紙の人形なので、足は動かさずに体ごとぴょこぴょこ傾ける */
  place() {
    if (this.dead) return;
    const s = this.sprite;
    if (this.air) {
      s.y = this.y + Math.sin(this.t * 3) * 8;
      s.angle = Math.sin(this.t * 3) * 4;
    } else if (this.bob) {
      s.y = this.y - Math.abs(Math.sin(this.t * 9)) * 8;
      s.angle = Math.sin(this.t * 9) * 5;
    } else {
      s.y = this.y;
      s.angle = 0;
    }
    s.x = this.x + this.dir * this.lunge;
    if (this.shadow) this.shadow.setPosition(s.x, LANE_Y + 4);
    this.drawHp();
  }

  // ---------- 攻撃 ----------
  attack(units, base, opponents, mult) {
    const scene = this.scene;
    const a = this.abil;
    const sorted = [...units].sort((p, q) => this.distTo(p) - this.distTo(q));
    const primary = sorted[0] ?? base;
    if (a.kamikaze) {
      // 提灯：敵に触れたら自爆（体力を全部つかう）
      this.kamikaze = true;
      this.hp = 0;
      this.die(null);
      return;
    }
    if (a.slowShot) {
      // ヒトダマ：おそい火の玉。当たるまでダメージは入らない
      const dmg = this.def.atk * this.power * mult.atk;
      scene.fireball(this, primary, a.slowShot, () => primary.alive !== false && !primary.dead && this.hit(primary, dmg, true));
      return;
    }
    const maxGrown = a.grow?.radius && this.growth >= a.grow.max;
    const radius = maxGrown ? this.dist(a.grow.radius) : this.radius;
    const areaAround = (cx, r) => {
      const list = opponents.filter((o) => o.alive && canHit(this, o) && Math.abs(o.x - cx) <= r + o.halfW);
      if (base && Math.abs(base.x - cx) <= r + base.halfW) list.push(base);
      return list;
    };
    let targets;
    if (this.def.form === 'multi') targets = sorted.length ? sorted.slice(0, this.def.targets) : [base];
    else if (this.def.form === 'area' || maxGrown) targets = areaAround(primary.x, radius);
    else targets = [primary];
    if (!targets.length) targets = [primary];

    // 1回分のダメージ
    let dmg = (this.def.atk + this.growth * (a.grow?.add ?? 0)) * this.power * mult.atk;
    if (this.fx.atkDown?.until > this.now) dmg *= 1 - this.fx.atkDown.pct;
    if (a.first && !this.firstDone) dmg *= a.first; // 先制
    this.firstDone = true;
    this.shots++;
    if (a.every5 && this.shots % 5 === 0) dmg *= a.every5; // 強化弾

    // 攻撃の動き：前に踏み込む
    scene.tweens.add({ targets: this, lunge: 16, duration: 70, yoyo: true });
    const ranged = this.reach !== 'melee';
    const hits = this.def.hits ?? 1;
    for (let h = 0; h < hits; h++) {
      const final = h === hits - 1;
      const doHit = () => {
        if (!this.alive) return;
        let list = targets.filter((t) => t.alive !== false && !t.dead);
        if (final && a.finalRadius && primary.alive !== false) list = areaAround(primary.x, this.dist(a.finalRadius)); // 最後の一撃は小範囲
        for (const t of list) this.hit(t, dmg, final);
        if (this.def.form === 'area' || maxGrown || (final && a.finalRadius)) scene.burst(primary.x, (primary.y ?? LANE_Y) - 40, this.side);
      };
      if (h === 0) doHit();
      else scene.time.delayedCall(h * 110, doHit);
    }
    if (ranged || primary.air !== this.air) for (const t of targets) scene.shot(this, t, this.def.form === 'area');
    if (a.seed) scene.addHealZone(this.side, primary.x, this.dist(a.seed.r), a.seed.hps, a.seed.time); // 生命の種
    if (a.pull && targets.length > 1) {
      // 竜巻の中心へ引き寄せる
      const cx = targets.reduce((s, t) => s + t.x, 0) / targets.length;
      for (const t of targets) if (t.def && !t.def.boss) t.x += Math.sign(cx - t.x) * Math.min(a.pull, Math.abs(cx - t.x));
    }
  }

  /** 1体に1ヒット */
  hit(t, dmg, final) {
    const a = this.abil;
    let d = dmg;
    if (a.crit && Math.random() < a.crit) {
      d *= a.critMul; // 会心
      this.scene.popAt?.(t.x, (t.y ?? LANE_Y) - 110, '会心！', '#ffd36a');
    }
    if (a.vsBoss && t.def?.boss) d *= a.vsBoss; // 大物狩り
    t.takeDamage(d, this);
    sfx('hit');
    if (!t.fx) return; // 城やバリスタには状態異常なし
    const now = this.now;
    const time = a.debuffTime;
    if (a.slow) t.fx.slow = { slow: Math.max(a.slow, t.fx.slow?.until > now ? t.fx.slow.slow : 0), until: now + time };
    if (a.atkDown) t.fx.atkDown = { pct: a.atkDown, until: now + time };
    if (a.poison) {
      // 近いと猛毒。猛毒は普通の毒より優先、かけ直すと時間だけ更新
      const venom = a.venom && Math.abs(t.x - this.x) <= this.dist(a.venom.dist);
      const p = venom ? a.venom : a.poison;
      const cur = t.fx.poison;
      if (!(cur?.until > now && cur.strong && !venom)) t.fx.poison = { dps: p.dps, slow: p.slow, rateDown: p.rateDown ?? 0, strong: venom, until: now + p.time, src: this };
      else cur.until = Math.max(cur.until, now + p.time);
    }
    if (a.burn) t.fx.burn = { dps: a.burn.dps, until: now + a.burn.time, src: this };
    if (final && a.kbChance && !t.def?.boss && Math.random() < a.kbChance) t.knockback(this.dist(a.kbDist));
  }

  // ---------- 受ける ----------
  takeDamage(dmg, from, opts = {}) {
    if (!this.alive) return;
    const a = this.abil;
    if (!opts.dot && !opts.sure && a.evade && Math.random() < a.evade) {
      this.scene.popAt?.(this.x, this.y - this.sprite.displayHeight - 10, '見切り', '#ffffff');
      return;
    }
    // ダメージ軽減は一番強いものだけ
    let guard = a.guard ?? 0;
    if (a.lastStand && this.lastStandUntil > this.now) guard = Math.max(guard, a.lastStand.guard);
    if (a.bossGuard && from?.def?.boss) guard = Math.max(guard, a.bossGuard);
    dmg *= 1 - guard;
    if (this.shield > 0) {
      const s = Math.min(this.shield, dmg);
      this.shield -= s;
      dmg -= s;
    }
    this.hp -= dmg;
    if (!opts.dot) {
      this.sprite.setTint(0xff9090);
      this.scene.time.delayedCall(90, () => (this.baseTint ? this.sprite?.setTint(this.baseTint) : this.sprite?.clearTint()));
    }
    if (a.lastStand && !this.lastStandUsed && this.hp > 0 && this.hp <= this.maxHp * a.lastStand.at) {
      this.lastStandUsed = true; // 絶対防御（1回だけ）
      this.lastStandUntil = this.now + a.lastStand.time;
      this.scene.popAt?.(this.x, this.y - this.sprite.displayHeight - 10, '絶対防御！', '#8fe3ff');
    }
    if (this.hp <= 0) {
      this.die(from);
      return;
    }
    // 百鬼夜行は、体力が一定の割合を切るたびに吹き飛ぶ
    const kb = this.def.kb ?? 1;
    if (kb > 1 && this.hp <= this.maxHp * (1 - (this.kbDone + 1) / kb)) {
      this.kbDone++;
      this.knockback(70);
    }
  }

  heal(amount) {
    if (!this.alive) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return amount - (this.hp - before); // あふれた分
  }

  /** 自分が敵を倒したとき */
  onKill() {
    const a = this.abil;
    if (!a.killHeal || !this.alive) return;
    const over = this.heal(a.killHeal); // 捕食
    if (a.shieldMax) this.shield = Math.min(a.shieldMax, this.shield + over); // 蓄肉
    this.scene.popAt?.(this.x, this.y - this.sprite.displayHeight - 10, `+${a.killHeal}`, '#9cff9c');
  }

  knockback(dist = 70) {
    this.stun = 0.55;
    this.fighting = false;
    this.x -= this.dir * dist;
    this.scene.tweens.add({ targets: this.sprite, x: this.x, duration: 300, ease: 'Quad.easeOut' });
    this.scene.tweens.add({ targets: this.sprite, y: this.y - 40, angle: -this.dir * 20, duration: 150, yoyo: true, ease: 'Quad.easeOut' });
  }

  die(from) {
    const a = this.abil;
    // 蘇生（1回の召喚につき1回）
    if (a.revive && !this.revived && Math.random() < a.revive.chance) {
      this.revived = true;
      this.downed = true;
      this.downTimer = 2;
      this.hp = 0;
      this.fx = {};
      this.sprite.setAlpha(0.35);
      this.scene.popAt?.(this.x, this.y - 120, '蘇生…', '#9cff9c');
      return;
    }
    this.dead = true;
    this.hp = 0;
    this.hpBar.destroy();
    this.scene.onUnitDied(this, from);
    // 怨炎：倒した敵1体に極大ダメージ
    if (a.revenge && from?.alive && from.takeDamage) {
      this.scene.shot(this, from, true);
      from.takeDamage(a.revenge * this.power, null, { sure: true });
    }
    // 自爆：まわりの敵に大ダメージ
    if (a.selfDestruct) {
      const r = this.dist(a.selfDestruct.r);
      for (const o of this.scene.foesOf(this)) {
        if (a.selfDestruct.ground && o.air) continue; // 提灯の爆発は地上だけ
        if (o.alive && Math.abs(o.x - this.x) <= r + o.halfW) o.takeDamage(a.selfDestruct.dmg * this.power, this, { sure: true });
      }
      const foeCastle = this.scene.other?.(this.scene.sides[this.side])?.castle;
      if (a.kamikaze && foeCastle && Math.abs(foeCastle.x - this.x) <= r + foeCastle.halfW) foeCastle.takeDamage(a.selfDestruct.dmg * this.power);
      this.scene.burst(this.x, this.y - 40, this.side, r / 20);
      this.scene.cameras.main.shake(200, 0.006);
    }
    this.x -= this.dir * 60;
    if (this.shadow) this.scene.tweens.add({ targets: this.shadow, alpha: 0, duration: 400, onComplete: () => this.shadow.destroy() });
    // 紙がくるっと裏返って消える
    this.scene.tweens.add({
      targets: this.sprite,
      x: this.x,
      y: this.y - 50,
      scaleX: 0.01,
      alpha: 0,
      angle: -this.dir * 40,
      duration: 500,
      onComplete: () => this.sprite.destroy(),
    });
  }

  revive() {
    const r = this.abil.revive;
    this.downed = false;
    this.hp = Math.min(this.maxHp, r.hp * this.power);
    this.sprite.setAlpha(1);
    this.scene.popAt?.(this.x, this.y - 120, '復活！', '#9cff9c');
    if (r.pulse) {
      // 生命の波動：まわりの味方を回復
      const R = this.dist(r.pulseR);
      for (const u of this.scene.sides[this.side].units) if (u !== this && Math.abs(u.x - this.x) <= R) u.heal(r.pulse);
      this.scene.burst(this.x, this.y - 40, 'heal', R / 20);
    }
  }

  drawHp() {
    if (this.dead) return;
    const g = this.hpBar;
    g.clear();
    if (this.hp >= this.maxHp && !this.def.boss && !this.shield) return;
    const w = this.def.boss ? 110 : 44;
    const x = this.x - w / 2;
    const y = this.y - this.sprite.displayHeight - (this.def.boss ? 18 : 8);
    g.fillStyle(0x3a2416, 1).fillRect(x - 2, y - 2, w + 4, this.def.boss ? 12 : 8);
    g.fillStyle(this.side === 'player' ? 0x7ad07a : 0xb57aff, 1).fillRect(x, y, (w * Math.max(0, this.hp)) / this.maxHp, this.def.boss ? 8 : 4);
    if (this.shield > 0) g.fillStyle(0x8fe3ff, 1).fillRect(x, y - 4, (w * this.shield) / this.maxHp, 3);
  }
}
