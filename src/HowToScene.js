// 遊び方（絵つきで1ページずつ説明する）。メニューの「遊び方」と、はじめて遊ぶときに出る
import { W, H } from './backgrounds.js';
import { cardInfo, cardText } from './data.js';
import { text, brush, button, cardIcon, panel, WASHI, KIN, SHU } from './ui.js';

const PX = 70; // 説明の板
const PY = 92;
const PW = W - 140;
const PH = 520;
const ART = { x: PX + 330, y: PY + 250 }; // 絵のまんなか（左半分）
const TX = PX + 680; // 説明の文の左はし

export class HowToScene extends Phaser.Scene {
  constructor() {
    super('howto');
  }

  /** data.next: 閉じたあとに行く場面 { scene, data }（なければメニュー） */
  init(data) {
    this.next = data?.next ?? { scene: 'menu' };
    this.page = 0;
  }

  create() {
    // 背景：横長の森をうすく暗くして
    if (this.textures.exists('field_day')) this.add.image(0, 0, 'field_day').setOrigin(0).setDisplaySize(W * 2, 768).setTint(0x8890b8);
    this.add.rectangle(W / 2, H / 2, W, H, 0x0e0a1f, 0.55);
    brush(this, 30, 14, '遊び方', 44, KIN);
    this.pageText = text(this, W - 30, 34, '', 20, WASHI, { stroke: '#000000', strokeThickness: 3 }).setOrigin(1, 0.5);
    panel(this, PX, PY, PW, PH);
    this.layer = this.add.container(0, 0);
    this.prevBtn = button(this, 250, 666, 200, 60, '◀ まえ', () => this.show(this.page - 1), { size: 24 });
    this.nextBtn = button(this, W - 250, 666, 220, 60, 'つぎ ▶', () => this.show(this.page + 1), { size: 24, fill: 0xffd36a });
    this.closeBtn = button(this, W / 2, 666, 200, 60, 'とじる', () => this.close(), { size: 22 });
    this.dots = this.add.graphics();
    this.input.keyboard?.on('keydown-RIGHT', () => this.show(this.page + 1));
    this.input.keyboard?.on('keydown-LEFT', () => this.show(this.page - 1));
    this.pages = [
      this.pGoal, this.pYoryoku, this.pCards, this.pUnits, this.pFlags, this.pBuild, this.pNight, this.pScreen, this.pMenu,
    ];
    this.show(0);
  }

  close() {
    this.scene.start(this.next.scene, this.next.data);
  }

  show(i) {
    if (i < 0) return;
    if (i >= this.pages.length) return this.close();
    this.page = i;
    this.layer.removeAll(true);
    this.tweens.killAll();
    this.pages[i].call(this);
    const last = i === this.pages.length - 1;
    this.prevBtn.setEnabled(i > 0);
    this.nextBtn.setLabel(last ? (this.next.scene === 'battle' ? 'はじめる ▶' : 'おわり') : 'つぎ ▶');
    this.pageText.setText(`${i + 1} / ${this.pages.length}`);
    this.dots.clear();
    this.pages.forEach((_, k) => {
      this.dots.fillStyle(k === i ? 0xf4dc95 : 0x6a5a48, 1).fillCircle(W / 2 - (this.pages.length - 1) * 9 + k * 18, PY + PH - 18, k === i ? 6 : 4);
    });
    this.layer.setAlpha(0);
    this.tweens.add({ targets: this.layer, alpha: 1, duration: 200 });
  }

  // ---------- 部品 ----------
  put(o) {
    this.layer.add(o);
    return o;
  }

  title(str) {
    this.put(brush(this, PX + PW / 2, PY + 40, str, 38, KIN).setOrigin(0.5));
  }

  /** 右側の説明（・で始まる行の集まり）。強調したいところは「」で */
  lines(list, y = PY + 100) {
    for (const l of list) {
      const t = this.put(text(this, TX, y, l, 21, WASHI, { wordWrap: { width: PX + PW - TX - 30, useAdvancedWrap: true }, lineSpacing: 4 }));
      y += t.height + 14;
    }
  }

  img(key, x, y, h, opt = {}) {
    if (!this.textures.exists(key)) return null;
    const im = this.put(this.add.image(x, y, key).setOrigin(0.5, opt.oy ?? 1));
    im.setScale(h / im.height);
    if (opt.flip) im.setFlipX(true);
    if (opt.tint) im.setTint(opt.tint);
    if (opt.bob) this.tweens.add({ targets: im, y: y - 8, duration: 600 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return im;
  }

  label(x, y, str, color = WASHI, size = 17) {
    return this.put(text(this, x, y, str, size, color, { stroke: '#000000', strokeThickness: 4, align: 'center' }).setOrigin(0.5));
  }

  /** 地面の帯（絵の下じき） */
  ground(y, x0 = PX + 30, x1 = PX + 640, colors) {
    const g = this.put(this.add.graphics());
    g.fillStyle(0x6aa84a, 1).fillRect(x0, y - 6, x1 - x0, 12);
    g.fillStyle(0x8a3a2a, 1).fillRect(x0, y + 6, x1 - x0, 20);
    for (const c of colors ?? []) g.fillStyle(c.color, 0.85).fillRect(c.x0, y - 6, c.x1 - c.x0, 12);
    return g;
  }

  /** バトルと同じカード（わく・コスト・名前・絵・説明） */
  card(x, y, key, scale = 1) {
    const info = cardInfo(key);
    const w = 120 * scale;
    const h = 140 * scale;
    const frame = { unit: 'card_unit', build: 'card_build', common: 'card_common' }[info.kind];
    const c = this.put(this.add.container(x, y));
    c.add(this.add.image(0, 0, frame).setDisplaySize(w, h));
    c.add(cardIcon(this, key, 0, -10 * scale, 46 * scale, info));
    c.add(text(this, -w / 2 + 0.176 * w, -h / 2 + 0.152 * h, `${info.cost}`, 17 * scale, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5));
    const nm = info.name;
    c.add(text(this, 0.095 * w, -h / 2 + 0.152 * h, nm, (nm.length > 6 ? 10 : nm.length > 4 ? 12 : 14) * scale, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5));
    const [role, desc] = cardText(key);
    c.add(text(this, -w / 2 + 8 * scale, h * 0.165, `【${role}】\n${desc}`, 10 * scale, '#ffffff', { wordWrap: { width: w - 14 * scale, useAdvancedWrap: true }, lineSpacing: -2 }));
    return c;
  }

  arrow(x0, y0, x1, y1, color = 0xf4dc95) {
    const g = this.put(this.add.graphics());
    g.lineStyle(5, color, 1).lineBetween(x0, y0, x1, y1);
    const a = Math.atan2(y1 - y0, x1 - x0);
    g.fillStyle(color, 1).fillTriangle(x1 + Math.cos(a) * 10, y1 + Math.sin(a) * 10, x1 + Math.cos(a + 2.4) * 16, y1 + Math.sin(a + 2.4) * 16, x1 + Math.cos(a - 2.4) * 16, y1 + Math.sin(a - 2.4) * 16);
    return g;
  }

  // ---------- ページ ----------
  pGoal() {
    this.title('このゲームの目的');
    const gy = ART.y + 120;
    this.ground(gy, PX + 30, PX + 640, [{ x0: PX + 120, x1: PX + 300, color: 0x5cb85c }, { x0: PX + 420, x1: PX + 560, color: 0x9a6ad8 }]);
    this.img('castle_default', PX + 110, gy + 6, 150);
    this.img('castle_enemy', PX + 560, gy + 6, 150);
    this.label(PX + 110, gy + 40, 'あなたの城', KIN);
    this.label(PX + 560, gy + 40, '百鬼夜行の城', '#e0b0ff');
    this.img('kodama', PX + 240, gy, 64, { flip: true, bob: true });
    this.img('hakua', PX + 300, gy, 64, { flip: true, bob: true });
    this.img('suzune', PX + 270, gy - 110, 56, { flip: true, bob: true });
    this.img('zako_ghost', PX + 420, gy - 100, 56, { bob: true });
    this.img('oni_mask', PX + 440, gy, 64, { bob: true });
    this.arrow(PX + 320, gy - 150, PX + 400, gy - 150);
    this.label(PX + 360, gy - 180, 'すすめ！', KIN, 20);
    this.lines([
      '左があなたの城、右が百鬼夜行（敵）の城。',
      'カードで妖怪を呼ぶと、敵の城へ向かって進んで、出会った敵と戦うよ。',
      '敵の城の体力を0にしたら「勝利」！',
      'あなたの城の体力が0になったら負け。時間切れのときは、城の体力が多く残っているほうの勝ち。',
    ]);
  }

  pYoryoku() {
    this.title('妖力（ようりょく）');
    const x = PX + 200;
    const y = PY + 170;
    this.put(panel(this, x - 85, y - 50, 170, 110));
    this.put(brush(this, x, y - 20, '妖力 7/15', 28, KIN).setOrigin(0.5));
    const g = this.put(this.add.graphics());
    g.fillStyle(0x3a2416, 1).fillRoundedRect(x - 72, y + 10, 144, 12, 5);
    this.tweens.addCounter({
      from: 0, to: 140, duration: 2500, repeat: -1,
      onUpdate: (tw) => {
        g.clear();
        g.fillStyle(0x3a2416, 1).fillRoundedRect(x - 72, y + 10, 144, 12, 5);
        g.fillStyle(0x7ad6ff, 1).fillRoundedRect(x - 70, y + 12, tw.getValue(), 8, 4);
      },
    });
    this.label(x, y + 40, 'ゲージがたまると +1', WASHI, 15);
    this.card(PX + 470, y, 'kodama');
    this.label(PX + 470, y - 95, '左上の数字＝使う妖力', KIN, 16);
    // 落ちた妖力の玉
    const oy = PY + 380;
    this.ground(oy + 40, PX + 60, PX + 600);
    this.img('oni_mask', PX + 170, oy + 40, 60, { tint: 0x777777 });
    this.label(PX + 170, oy + 66, 'たおした！', WASHI, 15);
    const orb = this.put(this.add.container(PX + 330, oy));
    orb.add([this.add.circle(0, 0, 26, 0x9ae6ff, 0.35), this.add.circle(0, 0, 16, 0x7ad6ff).setStrokeStyle(4, 0xffffff), text(this, 0, 0, '1', 14, '#2a1a12', { fontStyle: 'bold' }).setOrigin(0.5)]);
    this.tweens.add({ targets: orb, scale: 1.15, duration: 500, yoyo: true, repeat: -1 });
    const hand = this.put(text(this, PX + 360, oy - 40, '✨', 34));
    this.tweens.add({ targets: hand, y: oy - 56, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });
    this.label(PX + 480, oy, '自動で集まる！', KIN, 20);
    this.lines([
      'カードを使うには「妖力」がいる。時間でたまって、2.5秒で1ふえる。',
      'ためられるのは15まで（妖力ポンプを建てると、もっと速く・多く）。',
      '敵をたおすと、青い妖力の玉が落ちることがある。落ちた玉は、自動で妖力に集まるよ。',
      '夜は少しだけ速くたまるよ。',
    ]);
  }

  pCards() {
    this.title('カードの使いかた');
    const y = PY + 200;
    this.card(PX + 110, y, 'kodama');
    this.card(PX + 250, y, 'egg');
    this.card(PX + 390, y, 'hakua');
    this.card(PX + 545, y, 'c_rush');
    this.label(PX + 250, y + 95, '← デッキから3枚 →', KIN, 16);
    this.label(PX + 545, y + 95, '共通カード', '#e0b0ff', 16);
    const ky = PY + 380;
    const keys = [['青', 0x3f7fd0, '妖怪を呼ぶ（召喚）'], ['緑', 0x4f9a3a, '建物を建てる・強化する'], ['紫', 0x8a5ad0, '特殊（みんなを強くする など）']];
    keys.forEach(([n, col, s], i) => {
      const g = this.put(this.add.graphics());
      g.fillStyle(col, 1).fillRoundedRect(PX + 70, ky + i * 46 - 16, 56, 32, 6);
      this.put(text(this, PX + 98, ky + i * 46, n, 18, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5));
      this.put(text(this, PX + 145, ky + i * 46, s, 19, WASHI).setOrigin(0, 0.5));
    });
    this.lines([
      '画面の下に、いつも5枚のカードが出る。はじめは全部デッキから。ステージを進むと、右の2枚がだれでも使える共通カードになる。',
      'タップすると使える。使うと、すぐに新しい5枚が見えるけど、使えるのは少し（1.2秒）たってから。',
      'いいカードがないときは「引き直し」（妖力1）。',
      '暗くなっているカードは、妖力が足りないか、今は使えないカード。',
    ]);
  }

  pUnits() {
    this.title('妖怪のタイプ');
    const gy = PY + 330;
    this.ground(gy);
    const list = [
      ['kodama', PX + 100, '地上・近接', 'すぐ近くを攻撃'],
      ['gekomaru', PX + 250, '地上・中距離', '少しはなれて攻撃'],
      ['maimai', PX + 400, '地上・遠隔', '遠くから攻撃'],
    ];
    for (const [k, x, a, b] of list) {
      this.img(k, x, gy, 76, { flip: true, bob: true });
      this.label(x, gy + 34, a, KIN, 16);
      this.label(x, gy + 56, b, WASHI, 14);
    }
    this.img('suzune', PX + 330, PY + 160, 64, { flip: true, bob: true });
    this.label(PX + 330, PY + 180, '空を飛ぶ妖怪', KIN, 16);
    this.img('boss1', PX + 560, PY + 180, 80, { bob: true });
    this.label(PX + 560, PY + 200, '空の敵（大提灯など）', '#e0b0ff', 16);
    this.put(text(this, PX + 60, PY + 450, '✕ 地上の近接は、空の敵にとどかない！', 20, SHU, { stroke: '#000000', strokeThickness: 3 }));
    this.lines([
      '妖怪には「地上」と「空を飛ぶ」がいる。とどく距離は「近接」「中距離」「遠隔」の3つ。',
      '地上の近接の妖怪は、空を飛ぶ敵を攻撃できない。空の敵には、空の妖怪・中距離・遠隔・風船バリスタで！',
      'カードの【アタッカー】【タンカー】【シューター】【サポーター】は、その妖怪の役目。',
      '妖怪はそれぞれ「会心」「毒」「回復」などの特別な力を持っているよ。',
    ]);
  }

  pFlags() {
    this.title('旗と陣地');
    const gy = PY + 280;
    const x0 = PX + 60;
    this.ground(gy, x0, PX + 640, [{ x0: x0 + 90, x1: PX + 330, color: 0x5cb85c }, { x0: PX + 500, x1: PX + 590, color: 0x9a6ad8 }]);
    this.img('castle_default', x0 + 40, gy + 6, 90);
    this.img('castle_enemy', PX + 610, gy + 6, 90);
    this.img('flag_green', PX + 200, gy + 6, 110);
    this.img('flag_green', PX + 330, gy + 6, 110);
    this.img('flag_white', PX + 420, gy + 6, 110);
    this.img('flag_purple', PX + 500, gy + 6, 110);
    this.img('kodama', PX + 380, gy, 56, { flip: true, bob: true });
    this.arrow(PX + 395, gy - 80, PX + 425, gy - 80);
    const ky = PY + 380;
    [['flag_white', 'だれのものでもない'], ['flag_green', 'あなたの陣地（緑）'], ['flag_purple', '敵の陣地（紫）']].forEach(([k, s], i) => {
      this.img(k, PX + 90 + i * 190, ky + 70, 64);
      this.label(PX + 90 + i * 190, ky + 90, s, WASHI, 15);
    });
    this.lines([
      '（ステージ3から）まんなかに旗が3本。妖怪が旗を通りすぎると、自分の城からその旗までが「陣地」になる。',
      '自分の陣地の中では、妖怪が速く動ける！',
      '元気ラジオの攻撃アップは、自分の陣地の中だけ。風船の建物は、陣地の先っぽについていく。',
      '敵に旗を取られると、陣地はせまくなるよ。',
    ]);
  }

  pBuild() {
    this.title('建物');
    const gy = PY + 330;
    this.ground(gy);
    const row = [['spring', '妖力ポンプ'], ['toy', 'おもちゃ工場'], ['egg', 'たまご牧場'], ['obake', 'おばけ屋敷'], ['radio', '元気ラジオ'], ['lamp', '満月ランプ']];
    row.forEach(([k, n], i) => {
      const x = PX + 70 + i * 100;
      this.img(k, x, gy + 4, 80);
      this.label(x, gy + 34, n, WASHI, 13);
    });
    this.img('car_red', PX + 280, gy - 100, 50, { flip: true, bob: true });
    this.img('chick', PX + 340, gy - 100, 44, { flip: true, bob: true });
    this.img('hitodama', PX + 400, gy - 100, 50, { flip: true, bob: true });
    this.label(PX + 340, gy - 160, '施設から仲間がひとりでに出てくる！', KIN, 16);
    this.img('kama', PX + 120, PY + 210, 110, { bob: true });
    this.label(PX + 120, PY + 230, '風船の建物は空から攻撃', KIN, 15);
    this.card(PX + 560, PY + 170, 'toy', 0.8);
    this.lines([
      '（ステージ2から）緑のカードで、城の後ろの「建築エリア」に建物が建つ。はじめは2種類。ステージを進むと少しずつ増える。',
      '建てたカードは「強化」カードに変わって、もう一度使うとレベルアップ（Lv5まで）。',
      'おもちゃ工場・ハチの巣・たまご牧場・おばけ屋敷は、仲間を自動で出す。ラジオ・巨大化マシン・満月ランプは味方を強くする。',
      '風船の建物（バリスタ・ドカン砲・火吹き釜）は空に浮かんで敵をうつ。百鬼夜行も建物を建ててくるよ！',
    ]);
  }

  pNight() {
    this.title('昼と夜');
    const y = PY + 210;
    if (this.textures.exists('field_day')) {
      const crop = (x, tint) => {
        // 横長の背景の一部を切りぬいて小さく見せる
        const [cx, cy, cw, ch] = [300, 230, 900, 520];
        const sc = 270 / cw;
        const im = this.put(this.add.image(0, 0, 'field_day').setOrigin(0).setCrop(cx, cy, cw, ch).setScale(sc));
        im.setPosition(x - 135 - cx * sc, y - 78 - cy * sc);
        if (tint) im.setTint(tint);
        return im;
      };
      crop(PX + 180, null);
      crop(PX + 480, 0x5a68a8);
    }
    this.put(text(this, PX + 180, y - 110, '☀ 昼', 26, KIN, { stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5));
    this.put(text(this, PX + 480, y - 110, '🌙 夜', 26, '#c8c8ff', { stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5));
    this.arrow(PX + 325, y, PX + 335, y);
    this.img('boss1', PX + 480, y + 230, 110, { bob: true });
    this.label(PX + 480, y + 250, '夜の百鬼夜行は強い！', '#e0b0ff', 16);
    this.img('lamp', PX + 180, y + 230, 100);
    this.label(PX + 180, y + 250, '満月ランプで夜に強くなる', KIN, 16);
    this.lines([
      '（ステージ5から）60秒ごとに、昼と夜が入れかわる。夕方になったら、もうすぐ夜のしるし。',
      '夜は百鬼夜行（敵）が強くなる。そして新しい建物を建てられない（強化はできる）。夕方のうちに建てておこう。',
      '夜は妖力が少し速くたまる。',
      '満月ランプがあると、夜はみんなが強くなるよ。',
    ]);
  }

  pScreen() {
    this.title('画面の見かた');
    const x0 = PX + 50;
    const y0 = PY + 110;
    const mw = 520;
    const g = this.put(this.add.graphics());
    g.fillStyle(0x1a0909, 0.9).fillRect(x0, y0, mw, 26);
    g.lineStyle(2, 0xd9b45a, 1).strokeRect(x0, y0, mw, 26);
    g.fillStyle(0x5cb85c, 0.7).fillRect(x0 + 40, y0, 150, 26);
    g.fillStyle(0x9a6ad8, 0.7).fillRect(x0 + 400, y0, 80, 26);
    g.fillStyle(0x8fe3ff, 1);
    for (const px of [80, 120, 160, 175]) g.fillCircle(x0 + px, y0 + 19, 3);
    g.fillStyle(0xff8a7a, 1);
    for (const px of [300, 350, 410]) g.fillCircle(x0 + px, y0 + 19, 3);
    g.fillStyle(0xfff27a, 1).fillCircle(x0 + 250, y0 + 13, 3);
    g.lineStyle(2, 0xffffff, 1).strokeRect(x0 + 10, y0 - 3, 260, 32);
    this.label(x0 + 140, y0 + 50, '白いわく＝今見ているところ', WASHI, 15);
    this.label(x0 + 400, y0 + 50, '点＝妖怪', WASHI, 15);
    this.put(text(this, x0 - 6, y0 + 13, '🏯18000', 15, WASHI).setOrigin(1, 0.5));
    // ドラッグの手
    const hand = this.put(text(this, x0 + 200, PY + 260, '👆', 56).setOrigin(0.5));
    this.tweens.add({ targets: hand, x: x0 + 360, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.label(x0 + 280, PY + 320, 'ドラッグで左右に動かせる', KIN, 18);
    const by = PY + 400;
    const btn = (x, s, d) => {
      this.put(button(this, x, by, 110, 46, s, () => {}, { size: 18 }));
      this.label(x, by + 46, d, WASHI, 14);
    };
    btn(x0 + 70, '？', '画面の説明');
    btn(x0 + 210, '速さ×1', '速くする');
    btn(x0 + 350, '引き直し', 'カードを入れかえ');
    this.lines([
      'マップは横に長い。画面は味方の先頭を自動で追いかける。ドラッグや上の小さい地図のタップで、好きな場所も見られる（パソコンは←→キーでも）。',
      '小さい地図：緑＝あなたの陣地、紫＝敵の陣地、点＝妖怪、黄色の点＝落ちた妖力。',
      '地図の左右の数字は、両方の城の体力。',
    ]);
  }

  pMenu() {
    this.title('メニューでできること');
    const y = PY + 170;
    ['kodama', 'suzune', 'hakua', 'kohaku', 'spring'].forEach((k, i) => this.card(PX + 90 + i * 115, y, k, 0.8));
    this.label(PX + 320, y + 80, 'デッキ（10枚まで）', KIN, 18);
    this.img('kodama', PX + 150, PY + 400, 80, { bob: true });
    this.put(text(this, PX + 215, PY + 365, '✨→', 30, KIN).setOrigin(0.5));
    this.img('nekomata', PX + 290, PY + 400, 90, { bob: true });
    this.label(PX + 220, PY + 425, 'Lv10で進化（もっと強く）', WASHI, 15);
    this.img('castle_skin2', PX + 500, PY + 400, 90);
    this.label(PX + 500, PY + 425, '城の見た目も変えられる', WASHI, 15);
    this.lines([
      '「デッキ編成」で、カード（妖怪と建物）を10枚までえらぶ。タブで種類ごとに見られる。カードをドラッグして、デッキに入れる・外す・並びかえができる。妖怪は1体以上入れてね。',
      '地図のステージをクリアすると先へ進める。平安から戦国・江戸…と時代をめぐって、最後はあの世へ！新しい仲間が増えることもある。',
      'はじめに「💧月のしずく」を1000もらえる。ストーリーで勝つともっともらえる。',
      'デッキ編成で妖怪をえらんで「レベル強化」→ 出てきた画面で「長押しで強化」を押しつづけると、しずくが流れこんでゲージがたまり、レベルアップ！Lv10になると、小判で進化（もっと強い姿）できる。',
    ]);
  }
}
