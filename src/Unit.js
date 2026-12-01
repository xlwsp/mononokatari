// バトル中の妖怪1体（ペーパークラフトの切り絵が、ぴょこぴょこ動く）
export const LANE_Y = 592; // 地上の妖怪の足もと
export const AIR_Y = 430; // 空を飛ぶ妖怪の足もと

/** a が b を攻撃できるか：空の相手は、空の妖怪か遠距離（射程100以上）でないと攻撃できない */
export function canHit(a, b) {
  if (!b.air) return true;
  return !!a.def.air || a.def.range >= 100;
}

export class Unit {
  /**
   * @param opts.flip 絵を左右反転するか
   * @param opts.tint 色（ランク戦の相手は紫っぽく）
   * @param opts.boost 修行場などで強くなる割合（0.1 = +10%）
   * @param opts.hpMul 体力の倍率（HP強化カード）
   */
  constructor(scene, key, def, side, x, opts = {}) {
    this.scene = scene;
    this.key = key;
    this.def = def;
    this.side = side; // 'player' | 'enemy'
    this.dir = side === 'player' ? 1 : -1; // 味方は右へ、敵は左へ進む
    this.air = !!def.air;
    const boost = 1 + (opts.boost ?? 0);
    this.power = boost;
    this.maxHp = def.hp * boost * (opts.hpMul ?? 1);
    this.hp = this.maxHp;
    this.x = x;
    this.prevX = x;
    this.y = (this.air ? AIR_Y : LANE_Y) + Phaser.Math.Between(-14, 10);
    this.cool = 0;
    this.stun = 0;
    this.slow = 0;
    this.kbDone = 0;
    this.fighting = false;
    this.dead = false;
    this.lunge = 0;
    this.t = Math.random() * 10;

    // 空の妖怪には地面に影
    if (this.air) this.shadow = scene.add.ellipse(x, LANE_Y + 4, 70, 16, 0x000000, 0.22).setDepth(9);
    this.sprite = scene.add.image(x, this.y, key).setOrigin(0.5, 1).setDepth((this.air ? 60 : 10) + this.y / 10);
    const size = def.size ?? 95;
    this.baseScale = size / this.sprite.height;
    this.sprite.setScale(this.baseScale).setFlipX(!!opts.flip);
    this.baseTint = opts.tint ?? null;
    if (this.baseTint) this.sprite.setTint(this.baseTint);
    this.halfW = this.sprite.displayWidth * 0.32;

    if (def.boss) this.hpBar = scene.add.graphics().setDepth(200);
    // 出てくるときにポンと出る（紙をめくるように）
    this.sprite.setScale(0.01, this.baseScale);
    scene.tweens.add({ targets: this.sprite, scaleX: this.baseScale, duration: 220, ease: 'Back.easeOut' });
  }

  get alive() {
    return !this.dead;
  }

  /** 自分の前方にいる相手との距離（負なら後ろ） */
  distTo(o) {
    return (o.x - this.x) * this.dir - o.halfW;
  }

  /**
   * @param mult { atk, speed } 昼夜・占領エリア・強化カードをまとめた倍率
   */
  update(dt, opponents, enemyBase, mult) {
    if (this.dead) return;
    this.t += dt;
    this.prevX = this.x;
    if (this.slow > 0) this.slow -= dt;
    if (this.stun > 0) {
      this.stun -= dt; // 吹き飛び中・金縛り中は動かない（絵の位置はトゥイーンにまかせる）
      if (this.shadow) this.shadow.x = this.sprite.x;
      this.drawHp();
      return;
    }
    const range = this.def.range;
    const inRange = opponents.filter((o) => o.alive && canHit(this, o) && this.distTo(o) <= range && this.distTo(o) > -o.halfW * 2 - 20);
    const baseInRange = this.distTo(enemyBase) <= range;

    if (inRange.length || baseInRange) {
      if (!this.fighting) {
        this.fighting = true;
        this.cool = Math.min(this.cool, 0.35);
      }
      this.cool -= dt;
      if (this.cool <= 0) {
        this.cool = this.def.rate;
        this.attack(inRange, baseInRange ? enemyBase : null, mult);
      }
      this.bob = 0;
    } else {
      this.fighting = false;
      this.cool = Math.max(this.cool - dt, 0);
      const sp = this.def.speed * mult.speed * (this.slow > 0 ? 0.5 : 1);
      this.x += this.dir * sp * dt;
      this.bob = 1;
    }
    this.place();
  }

  /** 絵の位置。紙の人形なので、足は動かさずに体ごとぴょこぴょこ傾ける */
  place() {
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

  attack(units, base, mult) {
    const scene = this.scene;
    let targets;
    if (this.def.area) {
      targets = [...units];
      if (base) targets.push(base);
    } else {
      const nearest = units.sort((a, b) => this.distTo(a) - this.distTo(b))[0];
      targets = [nearest ?? base];
    }
    // 攻撃の動き：前に踏み込む
    scene.tweens.add({ targets: this, lunge: 16, duration: 70, yoyo: true });

    const ranged = this.def.range >= 100;
    for (const t of targets) {
      let dmg = this.def.atk * this.power * mult.atk;
      if (this.def.vsFloat && t.air) dmg *= 2;
      if (ranged || t.air !== this.air) scene.shot(this, t, this.def.area);
      t.takeDamage(dmg, this);
      if (this.def.slow && t.def) t.slow = 2;
    }
    if (this.def.area && !ranged) scene.burst(this.x + this.dir * (this.def.range * 0.6), this.y - 40, this.side);
  }

  takeDamage(dmg, from) {
    if (this.dead) return;
    this.hp -= dmg;
    this.sprite.setTint(0xff9090);
    this.scene.time.delayedCall(90, () => (this.baseTint ? this.sprite?.setTint(this.baseTint) : this.sprite?.clearTint()));
    if (this.hp <= 0) {
      this.die(from);
      return;
    }
    // 体力が一定の割合を切るたびに吹き飛ぶ
    const next = this.maxHp * (1 - (this.kbDone + 1) / this.def.kb);
    if (this.hp <= next) {
      this.kbDone++;
      this.knockback();
    }
  }

  heal(amount) {
    if (this.dead) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  knockback(power = 1) {
    this.stun = 0.55;
    this.fighting = false;
    this.x -= this.dir * 70 * power;
    this.scene.tweens.add({ targets: this.sprite, x: this.x, duration: 300, ease: 'Quad.easeOut' });
    this.scene.tweens.add({ targets: this.sprite, y: this.y - 40, angle: -this.dir * 20, duration: 150, yoyo: true, ease: 'Quad.easeOut' });
  }

  die(from) {
    this.dead = true;
    this.hp = 0;
    this.hpBar?.destroy();
    this.scene.onUnitDied(this, from);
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

  drawHp() {
    if (!this.hpBar) return;
    const w = 140;
    const x = this.x - w / 2;
    const y = this.y - this.sprite.displayHeight - 18;
    this.hpBar.clear();
    this.hpBar.fillStyle(0x3a2416, 1).fillRect(x - 3, y - 3, w + 6, 14);
    this.hpBar.fillStyle(0xb57aff, 1).fillRect(x, y, (w * this.hp) / this.maxHp, 8);
  }
}
