import { W, H } from './backgrounds.js';
import { UNITS, ENEMIES, BATTLE_STAGES, TITLE, SUBTITLE, CASTLE_SKINS, CHAPTERS, recLevelOf } from './data.js';
import { loadSave, writeSave, exportCode, importCode, resetSave, battleDeck, unitLevel } from './save.js';
import { text, brush, button, panel, drawLacquer, WASHI, KIN, SHU } from './ui.js';
import { RANK_UNLOCK_STAGE, tierOf } from './rank.js';

// ストーリーの地図（ステージをえらぶ）。デッキ編成は DeckScene
// 地図の上の、ステージの丸の場所（2段のくねくね道）
const NODE_POS = [
  [110, 230], [290, 200], [470, 235], [650, 200], [830, 235], [1010, 200],
  [1170, 330], [1010, 440], [830, 405], [650, 440], [470, 405], [270, 430],
];
/** おすすめのレベル（だいたい） */
export const recLevel = recLevelOf;

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create() {
    // 前に開いたときの部品の残りを消す（残っていると、メニューに戻ったときに止まる）
    Object.assign(this, { castleImg: null, skinBtn: null, skinShow: null, skinAsk: null, saveMsg: null, info: null, chapter: 0 });
    this.save = loadSave();
    // 地図は、つぎに遊ぶステージの章から見せる
    const nextI = BATTLE_STAGES.findIndex((_, i) => !this.save.cleared.includes(i));
    this.chapter = Math.max(0, CHAPTERS.findIndex((c) => c.stages.includes(nextI < 0 ? BATTLE_STAGES.length - 1 : nextI)));
    if (this.textures.exists('field_day')) this.add.image(0, 0, 'field_day').setOrigin(0).setDisplaySize(W * 2, 768);
    this.add.rectangle(W / 2, H / 2, W, H, 0x0e0a1f, 0.5); // 墨夜の色をうすくかぶせる

    brush(this, 24, 10, `${TITLE} ${SUBTITLE}`, 34, KIN);
    this.coinText = brush(this, W - 24, 16, `小判 ${this.save.coins}`, 28, KIN).setOrigin(1, 0);
    button(this, W - 290, 36, 170, 50, '📖 遊び方', () => this.scene.start('howto'), { size: 20 });

    this.mapLayer = this.add.container(0, 0);
    this.drawChapter();

    // 下のボタン
    const save = this.save;
    button(this, 190, 676, 300, 66, '🃏 デッキ・強化', () => this.scene.start('deck'), { size: 26, fill: 0xffd36a });
    const rankOpen = save.cleared.includes(RANK_UNLOCK_STAGE);
    const tier = tierOf(save.rank.rating);
    button(this, 520, 676, 300, 66, rankOpen ? `⚔ ランク戦（${tier.name}）` : '⚔ ランク戦 🔒', () => {
      if (!rankOpen) return this.say(`「${BATTLE_STAGES[RANK_UNLOCK_STAGE].name}」をクリアすると遊べるよ`);
      if (!this.hasUnit()) return this.say('デッキに妖怪を1体以上入れてね');
      this.scene.start('rank');
    }, { size: 22 });
    button(this, 780, 676, 170, 56, '💾 セーブ', () => this.openSavePanel(), { size: 20 });
    // 城の見た目（スキン）：押すたびに切りかえ。持っていないものは小判で買う
    this.castleImg = this.add.image(0, 0, save.skin).setOrigin(0.5);
    this.skinBtn = button(this, 980, 676, 190, 56, '', () => this.nextSkin(), { size: 16 });
    this.skinBtn.add(this.castleImg.setPosition(-66, 0));
    this.skinShow = save.skin;
    this.drawSkin();
    button(this, 1180, 676, 150, 56, '背景を見る', () => this.scene.start('preview'), { size: 16 });
    this.toast = text(this, W / 2, 610, '', 22, KIN, { stroke: '#000000', strokeThickness: 5 }).setOrigin(0.5).setDepth(50);
  }

  /** 今の章の地図を描く */
  drawChapter() {
    const L = this.mapLayer;
    L.removeAll(true);
    const ch = CHAPTERS[this.chapter];
    const add = (o) => (L.add(o), o);
    add(panel(this, 30, 76, W - 60, 500, { alpha: 0.82 }));
    add(brush(this, W / 2, 106, ch.name, 30, KIN).setOrigin(0.5));
    add(text(this, W / 2, 142, ch.story ?? '', 16, WASHI, { stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5));
    // 章の切りかえ
    if (this.chapter > 0) add(button(this, 90, 110, 90, 44, '◀', () => this.setChapter(-1), { size: 20 }));
    if (this.chapter < CHAPTERS.length - 1) add(button(this, W - 90, 110, 90, 44, '▶', () => this.setChapter(1), { size: 20 }));
    if (ch.soon) {
      add(brush(this, W / 2, 290, '近日公開', 48, '#b8b0d0').setOrigin(0.5));
      add(text(this, W / 2, 360, 'この先の旅は、ただいま準備中…', 22, WASHI).setOrigin(0.5));
      add(text(this, W / 2, 420, `行き先：${ch.places ?? ''}`, 20, KIN, { stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5));
      return;
    }
    const cleared = this.save.cleared;
    const open = (i) => i === 0 || cleared.includes(i - 1);
    // 道（点線）
    const g = add(this.add.graphics());
    const pts = ch.stages.map((i) => NODE_POS[ch.stages.indexOf(i)]);
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k];
      const [x1, y1] = pts[k + 1];
      const done = cleared.includes(ch.stages[k]);
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 16);
      for (let j = 1; j < n; j++) {
        g.fillStyle(done ? 0xf4dc95 : 0x8a7a68, done ? 1 : 0.6).fillCircle(x0 + ((x1 - x0) * j) / n, y0 + ((y1 - y0) * j) / n, 3.5);
      }
    }
    // つぎに遊ぶステージ（まだクリアしていない一番前）
    const nextI = ch.stages.find((i) => open(i) && !cleared.includes(i));
    ch.stages.forEach((i, k) => {
      const [x, y] = NODE_POS[k];
      const sd = BATTLE_STAGES[i];
      const unlocked = open(i);
      const done = cleared.includes(i);
      const big = sd.chapterBoss;
      const r = big ? 40 : 32;
      const c = add(this.add.container(x, y));
      const ng = this.add.graphics();
      if (i === nextI) {
        ng.fillStyle(0xe8583a, 0.35).fillCircle(0, 0, r + 12);
        this.tweens.add({ targets: c, scale: 1.08, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      ng.fillStyle(0x000000, 0.4).fillCircle(2, 4, r);
      ng.fillStyle(unlocked ? (done ? 0x8a2a18 : 0x2a1110) : 0x3a3440, 1).fillCircle(0, 0, r);
      ng.lineStyle(3, unlocked ? 0xd9b45a : 0x6a6470, 1).strokeCircle(0, 0, r);
      ng.lineStyle(1, 0xd9b45a, 0.5).strokeCircle(0, 0, r - 5);
      c.add(ng);
      c.add(brush(this, 0, -2, unlocked ? `${k + 1}` : '🔒', big ? 30 : 24, unlocked ? KIN : '#9a94a0').setOrigin(0.5));
      if (done) c.add(text(this, r - 6, -r + 4, '★', 22, '#ffd36a', { stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5));
      if (sd.boss) c.add(text(this, -r + 4, -r + 6, big ? '👹' : '💀', big ? 22 : 16).setOrigin(0.5));
      c.add(text(this, 0, r + 14, sd.area ?? '', 16, unlocked ? WASHI : '#9a94a0', { stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5));
      if (unlocked) c.add(text(this, 0, r + 33, sd.name, 12, '#d8c8a8', { stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5));
      c.setSize(r * 2 + 20, r * 2 + 20).setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => (unlocked ? this.showStage(i) : this.say('前のステージをクリアすると行けるよ')));
    });
    const doneN = ch.stages.filter((i) => cleared.includes(i)).length;
    add(text(this, W - 60, 548, `クリア ${doneN} / ${ch.stages.length}`, 18, KIN, { stroke: '#000000', strokeThickness: 3 }).setOrigin(1, 0.5));
    add(text(this, 60, 548, 'ステージの丸をタップ', 16, WASHI, { stroke: '#000000', strokeThickness: 3 }).setOrigin(0, 0.5));
  }

  setChapter(d) {
    this.chapter = Phaser.Math.Clamp(this.chapter + d, 0, CHAPTERS.length - 1);
    this.drawChapter();
  }

  /** ステージの説明（出てくる敵・ごほうび・おすすめレベル）と「出陣」 */
  showStage(i) {
    this.info?.forEach((o) => o.destroy());
    const sd = BATTLE_STAGES[i];
    const parts = [];
    const add = (o) => (parts.push(o.setDepth(400)), o);
    this.info = parts;
    const close = () => (parts.forEach((o) => o.destroy()), (this.info = null));
    add(this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55).setInteractive()).on('pointerdown', close);
    const px = W / 2 - 360;
    const py = 90;
    add(panel(this, px, py, 720, 520));
    add(this.add.zone(W / 2, py + 260, 720, 520).setInteractive()); // 板の上を押しても閉じない
    add(text(this, W / 2, py + 34, `${CHAPTERS.find((c) => c.stages.includes(i))?.name.replace('　', ' ') ?? ''}　${(i % 12) + 1}．${sd.area ?? ''}`, 18, '#d8c8a8').setOrigin(0.5));
    add(brush(this, W / 2, py + 72, sd.name, 40, KIN).setOrigin(0.5));
    // 出てくる敵
    add(text(this, px + 40, py + 120, '出てくる百鬼夜行', 18, WASHI));
    const foes = [...new Set([...sd.spawns.map((s) => s.key), ...(sd.boss ? [sd.boss] : [])])];
    const gap = Math.min(80, 390 / foes.length);
    foes.forEach((k, j) => {
      const fx = px + 66 + j * gap;
      const im = add(this.add.image(fx, py + 200, k));
      im.setScale(Math.min(58 / im.height, (gap - 6) / im.width));
      add(text(this, fx, py + 244, ENEMIES[k].name, 12, ENEMIES[k].boss ? SHU : WASHI).setOrigin(0.5));
    });
    const builds = [...new Set((sd.builds ?? []).map((b) => b.key))];
    if (builds.length) {
      add(text(this, px + 40, py + 270, '百鬼夜行が建てる建物', 16, WASHI));
      builds.forEach((k, j) => {
        const key = this.textures.exists(`${k}_e`) ? `${k}_e` : k;
        const im = add(this.add.image(px + 70 + j * 70, py + 330, key));
        im.setScale(52 / im.height);
      });
    }
    // ごほうび
    const rx = px + 480;
    add(text(this, rx, py + 120, 'ごほうび', 18, WASHI));
    add(text(this, rx, py + 152, `小判 ${sd.reward}`, 22, KIN));
    add(text(this, rx, py + 184, `💧月のしずく ${sd.drops}\n（妖怪のレベル強化に使う）`, 16, '#9fe0ff'));
    if (sd.unlock && !this.save.owned.includes(sd.unlock)) {
      add(text(this, rx, py + 236, 'はじめてクリアで仲間に', 15, WASHI));
      const im = add(this.add.image(rx + 40, py + 300, sd.unlock));
      im.setScale(60 / im.height);
      add(text(this, rx + 90, py + 300, UNITS[sd.unlock].name, 20, SHU, { stroke: '#000000', strokeThickness: 3 }).setOrigin(0, 0.5));
    }
    // デッキとおすすめレベル
    const deck = battleDeck(this.save);
    const units = deck.filter((k) => UNITS[k]);
    const avg = units.length ? Math.round(units.reduce((a, k) => a + unitLevel(this.save, k), 0) / units.length) : 0;
    const rec = recLevel(i);
    add(text(this, px + 40, py + 392, `おすすめ：妖怪のレベル ${rec} くらい　／　今のデッキ：平均 Lv${avg}`, 18, avg >= rec ? WASHI : SHU));
    deck.slice(0, 10).forEach((k, j) => {
      const im = add(this.add.image(px + 60 + j * 46, py + 440, k).setAlpha(this.textures.exists(k) ? 1 : 0));
      if (this.textures.exists(k)) im.setScale(Math.min(40 / im.height, 44 / im.width));
      else add(text(this, px + 60 + j * 46, py + 440, '・', 20, WASHI).setOrigin(0.5));
    });
    add(button(this, px + 560, py + 440, 220, 64, '⚔ 出陣！', () => this.start(i), { size: 26, fill: 0xffd36a }));
    add(button(this, px + 560, py + 370, 220, 44, 'デッキを変える', () => this.scene.start('deck'), { size: 16 }));
    add(button(this, px + 690, py + 26, 50, 40, '×', close, { size: 18 }));
  }

  hasUnit() {
    return this.save.deck.some((k) => UNITS[k]);
  }

  say(msg) {
    this.toast.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1800, duration: 400 });
  }

  refresh() {
    this.coinText.setText(`小判 ${this.save.coins}`);
    if (this.castleImg) this.drawSkin();
  }

  start(stage) {
    if (!this.hasUnit()) return this.say('デッキに妖怪を1体以上入れてね');
    this.scene.start('battle', { stage, deck: battleDeck(this.save) });
  }

  // ---------- セーブ画面 ----------
  openSavePanel() {
    const D = 500;
    const parts = [];
    const add = (o) => (parts.push(o.setDepth(D)), o);
    const close = () => parts.forEach((p) => p.destroy());
    add(this.add.rectangle(W / 2, 360, W, 720, 0x000000, 0.55).setInteractive());
    add(panel(this, W / 2 - 360, 68, 720, 584));
    add(brush(this, W / 2, 112, 'セーブ', 42, KIN).setOrigin(0.5));
    add(text(this, W / 2, 168, '進み具合はこの端末に自動で保存されています。\n別の端末で遊ぶときやバックアップには、セーブコードを使ってね。', 20, WASHI, { align: 'center' }).setOrigin(0.5));

    add(button(this, W / 2 - 170, 260, 310, 70, 'セーブコードをコピー', () => this.copyCode(), { size: 22 }));
    add(button(this, W / 2 + 170, 260, 310, 70, 'セーブコードで読み込む', () => this.loadCode(), { size: 22 }));
    add(button(this, W / 2 - 170, 350, 310, 70, 'ファイルに保存', () => this.downloadSave(), { size: 22 }));
    add(button(this, W / 2 + 170, 350, 310, 70, 'ファイルから読み込む', () => this.uploadSave(), { size: 22 }));
    add(button(this, W / 2, 450, 310, 60, 'はじめからやり直す', () => this.resetAll(), { size: 20, color: SHU }));
    this.saveMsg = add(text(this, W / 2, 525, '', 22, KIN).setOrigin(0.5));
    add(button(this, W / 2, 595, 220, 64, '閉じる', close, { size: 24 }));
  }

  copyCode() {
    const code = exportCode(this.save);
    const done = () => this.saveMsg.setText('コピーしたよ！メモ帳などに貼って残してね');
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(done, () => window.prompt('このコードをコピーしてね', code));
    else window.prompt('このコードをコピーしてね', code);
  }

  loadCode() {
    const code = window.prompt('セーブコードを貼りつけてね（今のデータは上書きされます）');
    if (!code) return;
    this.applyLoaded(importCode(code));
  }

  applyLoaded(save) {
    if (!save) return this.saveMsg.setText('コードが正しくないみたい…');
    this.scene.restart();
  }

  downloadSave() {
    const blob = new Blob([exportCode(this.save)], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mononokatari_save_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
    this.saveMsg.setText('ファイルに保存したよ');
  }

  uploadSave() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,text/plain';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (file) this.applyLoaded(importCode(await file.text()));
    };
    input.click();
  }

  resetAll() {
    if (!window.confirm('本当にはじめからやり直す？（小判・仲間・クリアが全部消えます）')) return;
    resetSave();
    this.scene.start('title');
  }

  /** 城のスキン：次の見た目を見せる。持っていれば使う、持っていなければ2回目のタップで買う */
  nextSkin() {
    const save = this.save;
    const keys = Object.keys(CASTLE_SKINS);
    const cur = this.skinShow;
    if (!save.skins.includes(cur) && this.skinAsk === cur) {
      const price = CASTLE_SKINS[cur].price;
      if (save.coins < price) return this.say(`小判が足りない（あと ${price - save.coins}）`);
      save.coins -= price;
      save.skins.push(cur);
      save.skin = cur;
      writeSave(save);
      this.say(`城が「${CASTLE_SKINS[cur].name}」になった！`);
      this.skinAsk = null;
      return this.refresh();
    }
    const next = keys[(keys.indexOf(cur) + 1) % keys.length];
    this.skinShow = next;
    if (save.skins.includes(next)) {
      save.skin = next;
      writeSave(save);
      this.say(`城：${CASTLE_SKINS[next].name}`);
      this.skinAsk = null;
    } else {
      this.skinAsk = next;
      this.say(`「${CASTLE_SKINS[next].name}」小判 ${CASTLE_SKINS[next].price}。もう一度押すと買う（ほかを見るなら少し待ってね）`);
      this.time.delayedCall(2500, () => {
        if (this.skinAsk !== next) return;
        this.skinAsk = null;
        this.skinShow = save.skin; // 買わなかったら今の城にもどす
        this.refresh();
      });
    }
    this.refresh();
  }

  drawSkin() {
    const show = this.skinShow ?? this.save.skin;
    this.castleImg.setTexture(show).setScale(40 / this.castleImg.height);
    this.castleImg.setAlpha(this.save.skins.includes(show) ? 1 : 0.55);
    this.skinBtn.setLabel(this.save.skins.includes(show) ? `   🏯 ${CASTLE_SKINS[show].name}` : `   🔒 小判${CASTLE_SKINS[show].price}`);
  }

}
