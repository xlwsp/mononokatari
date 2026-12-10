// 見た目の共通部品。モノノカタリのほかのゲーム（妖怪タワーバトル・ろくろ首）と同じ「百鬼夜行テーマ」：
//   墨夜（暗い紺紫）・朱・金・和紙の色、漆塗りの木札のボタン、見出しは筆文字（Yuji Syuku）、本文は丸ゴシック（Zen Maru Gothic）
import { sfx } from './sfx.js';
import { cardInfo, cardShort } from './data.js';
export const FONT = '"Zen Maru Gothic", Hiragino Maru Gothic ProN, Hiragino Sans, Noto Sans JP, sans-serif';
export const BRUSH = '"Yuji Syuku", "Hiragino Mincho ProN", "Yu Mincho", serif';
export const INK = '#2a1a12'; // 墨（明るい紙の上の字・字のふち）
export const WASHI = '#f2e5c6'; // 和紙（暗い板の上の字）
export const KIN = '#f4dc95'; // 金（目立たせたい字）
export const SHU = '#e8583a'; // 朱
export const THEME = { sumi: 0x0e0a1f, sumi2: 0x1d1233, shu: 0xc8371d, shuHi: 0xe8583a, kin: 0xd9b45a, kinHi: 0xf4dc95, washi: 0xf2e5c6, urushi: 0x2a1110 };

export function text(scene, x, y, str, size = 24, color = INK, extra = {}) {
  return scene.add.text(x, y, str, { fontFamily: FONT, fontSize: `${size}px`, color, ...extra });
}

/** 行の頭に来てはいけない文字（句読点・閉じかっこ・小さい文字など） */
const NO_HEAD = '、。，．・：；？！）」』】〉》〕］｝ー…ぁぃぅぇぉっゃゅょァィゥェォッャュョ%）)]}.,!?';
/**
 * 日本語を、行の頭に「。」や「）」が来ないように折り返した文字にする（禁則処理）。
 * width をこえる行で切り、次の文字が NO_HEAD なら、その文字までは前の行に入れる
 */
export function wrapJa(scene, str, size, width, extra = {}) {
  const probe = text(scene, 0, 0, '', size, '#ffffff', extra);
  const ctx = probe.context;
  probe.style.syncFont(probe.canvas, ctx);
  const out = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const ch of para) {
      if (line && ctx.measureText(line + ch).width > width && !NO_HEAD.includes(ch)) {
        out.push(line);
        line = '';
      }
      line += ch;
    }
    out.push(line);
  }
  probe.destroy();
  return out.join('\n');
}

/** 折り返しつきの日本語の文（禁則処理つき） */
export function textJa(scene, x, y, str, size, color, width, extra = {}) {
  return text(scene, x, y, wrapJa(scene, str, size, width, extra), size, color, extra);
}

/** 筆文字（見出し・ボタン・大事な数字） */
export function brush(scene, x, y, str, size = 28, color = WASHI, extra = {}) {
  return scene.add.text(x, y, str, { fontFamily: BRUSH, fontSize: `${size}px`, color, stroke: '#000000', strokeThickness: Math.max(2, size / 9), ...extra });
}

/** 角を切った八角形（木札の形） */
function cutRect(g, x, y, w, h, cut) {
  g.fillPoints([
    { x: x + cut, y }, { x: x + w - cut, y }, { x: x + w, y: y + cut }, { x: x + w, y: y + h - cut },
    { x: x + w - cut, y: y + h }, { x: x + cut, y: y + h }, { x, y: y + h - cut }, { x, y: y + cut },
  ], true);
}
function cutLine(g, x, y, w, h, cut) {
  g.strokePoints([
    { x: x + cut, y }, { x: x + w - cut, y }, { x: x + w, y: y + cut }, { x: x + w, y: y + h - cut },
    { x: x + w - cut, y: y + h }, { x: x + cut, y: y + h }, { x, y: y + h - cut }, { x, y: y + cut },
  ], true, true);
}

/**
 * 漆塗りの板（金のふち）を g に描く。x, y は左上
 * opt.red: 朱の板（目立たせたいボタン）/ opt.alpha: 透明度 / opt.cut: 角の切り
 */
export function drawLacquer(g, x, y, w, h, opt = {}) {
  const cut = opt.cut ?? Math.min(12, h * 0.2);
  const a = opt.alpha ?? 0.96;
  g.fillStyle(0x000000, 0.35 * a);
  cutRect(g, x + 2, y + 5, w, h, cut); // 影
  g.fillStyle(opt.red ? 0x5a1a10 : 0x1a0909, a);
  cutRect(g, x, y, w, h, cut);
  if (h <= 100) {
    // ボタンくらいの大きさは、上が明るい漆のつや
    g.fillStyle(opt.red ? 0x8a2a18 : 0x2a1110, a);
    cutRect(g, x, y, w, h * 0.62, cut);
  } else {
    g.fillStyle(0x24100e, a);
    cutRect(g, x, y, w, h, cut);
  }
  g.fillStyle(opt.red ? 0xa8402a : 0x4a1d17, a);
  cutRect(g, x, y, w, Math.min(h * 0.3, 24), cut);
  g.fillStyle(0xffffff, 0.08);
  cutRect(g, x + 4, y + 3, w - 8, Math.min(h * 0.22, 14), cut * 0.6);
  g.lineStyle(2, THEME.kin, opt.lineA ?? 1);
  cutLine(g, x + 1, y + 1, w - 2, h - 2, cut);
  g.lineStyle(1, THEME.kin, 0.45 * (opt.lineA ?? 1));
  cutLine(g, x + 5, y + 5, w - 10, h - 10, Math.max(2, cut - 4));
  if (opt.studs !== false && w > 60) {
    // 角の金具
    g.fillStyle(THEME.kinHi, 1);
    g.fillCircle(x + 11, y + h / 2, 2.5).fillCircle(x + w - 11, y + h / 2, 2.5);
  }
}

/** 漆塗りの板を1枚置く（Graphics を返す）。x, y は左上 */
export function panel(scene, x, y, w, h, opt = {}) {
  const g = scene.add.graphics();
  drawLacquer(g, x, y, w, h, { cut: 16, studs: false, ...opt });
  return g;
}

/** 漆塗りの木札のボタン。返り値の .setEnabled(bool) .setLabel(str) .setFill(色) が使える */
export function button(scene, x, y, w, h, label, onClick, opts = {}) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  // fill を指定したボタン（はじめる・挑む など）は朱の札で目立たせる
  let red = opts.fill != null && opts.fill !== 0xfff4dc && opts.fill !== 0xd8cbb8;
  const draw = () => {
    g.clear();
    drawLacquer(g, -w / 2, -h / 2, w, h, { red, studs: w > 120 });
  };
  draw();
  const size = opts.size ?? 26;
  const t = scene.add.text(0, 0, label, {
    fontFamily: BRUSH, fontSize: `${size}px`, color: opts.color && opts.color !== INK ? opts.color : WASHI, align: 'center',
    stroke: '#000000', strokeThickness: 2, shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 2, fill: true },
  }).setOrigin(0.5);
  c.add([g, t]);
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => {
    if (c.enabled === false) return;
    scene.tweens.add({ targets: c, scale: 0.96, duration: 60, yoyo: true });
    sfx('button');
    onClick();
  });
  c.setEnabled = (v) => {
    c.enabled = v;
    c.setAlpha(v ? 1 : 0.5);
    return c;
  };
  c.setLabel = (s) => (t.setText(s), c);
  c.setFill = (f) => {
    red = f !== 0xfff4dc && f !== 0xd8cbb8;
    draw();
    return c;
  };
  return c;
}

/** カードの絵：妖怪なら絵、建築・共通カードなら絵文字。size に収まるように置く */
export function cardIcon(scene, key, x, y, size, info) {
  if (scene.textures.exists(key)) {
    const img = scene.add.image(x, y, key);
    img.setScale(Math.min(size / img.height, (size * 1.3) / img.width));
    return img;
  }
  return text(scene, x, y, info?.icon ?? '？', Math.round(size * 0.72)).setOrigin(0.5);
}

/**
 * SHIN さんのデザインのカード（わく・コスト・名前・絵・【役割】説明）を1枚作る。Container を返す
 * opt.lv: 右上にレベル / opt.dim: 暗く（持っていない）
 */
export function makeCard(scene, x, y, key, scale = 1, opt = {}) {
  const info = cardInfo(key);
  const w = 120 * scale;
  const h = 140 * scale;
  const frame = { unit: 'card_unit', build: 'card_build', common: 'card_common' }[info.kind];
  const c = scene.add.container(x, y);
  c.add(scene.add.image(0, 0, frame).setDisplaySize(w, h));
  const icon = cardIcon(scene, key, 0, -10 * scale, 46 * scale, info);
  c.add(icon);
  c.add(text(scene, -w / 2 + 0.176 * w, -h / 2 + 0.152 * h, `${info.cost}`, 17 * scale, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5));
  const nm = info.name;
  c.add(text(scene, 0.095 * w, -h / 2 + 0.152 * h, nm, (nm.length > 6 ? 10 : nm.length > 4 ? 12 : 14) * scale, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5));
  // 説明は短く：見出し（役割）と1行
  const [role, desc] = cardShort(key);
  c.add(text(scene, 0, h * 0.2, role, 10 * scale, '#f4dc95', { fontStyle: 'bold' }).setOrigin(0.5));
  c.add(text(scene, 0, h * 0.34, desc, 11 * scale, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5));
  if (opt.lv) {
    const g = scene.add.graphics();
    g.fillStyle(0x2a1110, 0.95).fillRoundedRect(w / 2 - 40 * scale, -h * 0.3, 36 * scale, 18 * scale, 5 * scale);
    g.lineStyle(1.5, THEME.kin, 1).strokeRoundedRect(w / 2 - 40 * scale, -h * 0.3, 36 * scale, 18 * scale, 5 * scale);
    c.add([g, text(scene, w / 2 - 22 * scale, -h * 0.3 + 9 * scale, `Lv${opt.lv}`, 11 * scale, KIN, { fontStyle: 'bold' }).setOrigin(0.5)]);
  }
  c.icon = icon;
  c.cardW = w;
  c.cardH = h;
  return c;
}
