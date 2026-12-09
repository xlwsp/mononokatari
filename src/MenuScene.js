import { W, STAGES, stageBg } from './backgrounds.js';
import { UNITS, BUILDINGS, BASE_UNITS, BATTLE_STAGES, TITLE, SUBTITLE, SHOP_PRICES, DECK_SIZE, CASTLE_SKINS, cardInfo, evoPrice } from './data.js';
import { loadSave, writeSave, addUnit, exportCode, importCode, resetSave, battleDeck } from './save.js';
import { text, brush, button, cardIcon, panel, INK, WASHI, KIN, SHU } from './ui.js';
import { RANK_UNLOCK_STAGE, tierOf } from './rank.js';

const INK_HEX = 0x3a2416;

// ステージ選択と編成
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create() {
    // 前に開いたときの部品の残りを消す（残っていると、メニューに戻ったときに止まる）
    Object.assign(this, { castleImg: null, skinBtn: null, skinShow: null, skinAsk: null, cells: null, evoBtn: null, saveMsg: null });
    this.save = loadSave();
    stageBg(this, STAGES[0], false);
    this.add.rectangle(W / 2, 360, W, 720, 0x0e0a1f, 0.55); // 墨夜の色をうすくかぶせる

    brush(this, 24, 12, `${TITLE} ${SUBTITLE}`, 34, KIN);
    this.coinText = brush(this, W - 24, 18, '', 28, KIN).setOrigin(1, 0);
    button(this, W - 300, 38, 170, 50, '📖 遊び方', () => this.scene.start('howto'), { size: 20, fill: 0xffd36a });

    // ステージ
    text(this, 24, 70, 'ステージをえらぶ（押すとバトル開始）', 22, WASHI, { stroke: '#000000', strokeThickness: 3 });
    BATTLE_STAGES.forEach((sd, i) => {
      const unlocked = i === 0 || this.save.cleared.includes(i - 1);
      const done = this.save.cleared.includes(i);
      const label = unlocked ? `${sd.name}${done ? ' ★' : ''}` : '？？？ 🔒';
      const b = button(this, 165 + i * 317, 145, 295, 80, label, () => this.start(i), { size: 26 });
      b.setEnabled(unlocked);
    });

    // 編成
    this.deckTitle = text(this, 24, 205, '', 20, WASHI, { stroke: '#000000', strokeThickness: 3 });
    this.evoMode = false;
    const keys = [...BASE_UNITS, ...Object.keys(BUILDINGS)];
    this.cells = keys.map((key, i) => this.makeCell(key, cardInfo(key), 66 + (i % 10) * 127, 288 + Math.floor(i / 10) * 120));
    this.toast = text(this, W / 2, 622, '', 24, KIN, { stroke: '#000000', strokeThickness: 5 }).setOrigin(0.5);
    this.refresh();

    button(this, W - 110, 690, 190, 46, '背景を見る', () => this.scene.start('preview'), { size: 18 });
    button(this, 110, 690, 190, 46, '💾 セーブ', () => this.openSavePanel(), { size: 20 });
    this.evoBtn = button(this, 322, 690, 200, 46, '✨ 進化させる', () => this.toggleEvo(), { size: 18 });
    // 城の見た目（スキン）：押すたびに切りかえ。持っていないものは小判で買う
    this.castleImg = this.add.image(W - 300, 690, this.save.skin).setOrigin(0.5);
    this.castleImg.setScale(54 / this.castleImg.height);
    this.skinBtn = button(this, W - 300, 690, 160, 46, '', () => this.nextSkin(), { size: 16 });
    this.skinBtn.add(this.castleImg.setPosition(-58, 0));
    this.skinShow = this.save.skin;
    this.drawSkin();
    const rankOpen = this.save.cleared.includes(RANK_UNLOCK_STAGE);
    const tier = tierOf(this.save.rank.rating);
    const rankBtn = button(this, W / 2, 682, 360, 62, rankOpen ? `⚔ ランク戦（${tier.name}）` : '⚔ ランク戦 🔒', () => {
      if (!rankOpen) return this.say(`「${BATTLE_STAGES[RANK_UNLOCK_STAGE].name}」をクリアすると遊べるよ`);
      if (!this.hasUnit()) return this.say('デッキに妖怪を1体以上入れてね');
      this.scene.start('rank');
    }, { size: 24, fill: rankOpen ? 0xffd36a : 0xd8cbb8 });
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

  toggleEvo() {
    this.evoMode = !this.evoMode;
    this.evoBtn.setLabel(this.evoMode ? '✨ 進化：やめる' : '✨ 進化させる').setFill(this.evoMode ? 0xffd36a : 0xfff4dc);
    this.say(this.evoMode ? '進化させたい妖怪をタップしてね' : '');
    this.refresh();
  }

  evolve(key) {
    const save = this.save;
    const u = UNITS[key];
    if (!u?.evo) return;
    if (save.evolved.includes(key)) return this.say(`${UNITS[u.evo].name}はもう進化しているよ`);
    const price = evoPrice(key);
    if (save.coins < price) return this.say(`小判が足りない（あと ${price - save.coins}）`);
    save.coins -= price;
    save.evolved.push(key);
    writeSave(save);
    this.say(`${u.name}は ${UNITS[u.evo].name} に進化した！`);
    const cell = this.cells.find((c) => c.key === key);
    this.tweens.add({ targets: cell.icon, scale: cell.icon.scale * 1.3, duration: 200, yoyo: true });
    this.refresh();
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

  hasUnit() {
    return this.save.deck.some((k) => UNITS[k]);
  }

  makeCell(key, def, x, y) {
    const c = this.add.container(x, y);
    const w = 120;
    const h = 112;
    const bg = this.add.graphics();
    const icon = cardIcon(this, key, 0, -24, 52, def);
    const u = UNITS[key];
    const time = !u ? '' : u.air ? '空' : '';
    const name = text(this, 0, 14, '', 14, INK, { fontStyle: 'bold' }).setOrigin(0.5);
    const info = text(this, 0, 38, '', 11, '#6a4a36', { align: 'center', wordWrap: { width: 114, useAdvancedWrap: true } }).setOrigin(0.5);
    const order = text(this, -w / 2 + 10, -h / 2 + 4, '', 20, '#d9412b', { fontStyle: 'bold' });
    c.add([bg, icon, name, info, order]);
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => this.tap(key));
    return { key, def, bg, icon, name, info, order, w, h, time, building: !!BUILDINGS[key] };
  }

  /** 仲間にする方法の説明 */
  howToGet(key) {
    const i = BATTLE_STAGES.findIndex((s) => s.unlock === key);
    if (i >= 0) return `「${BATTLE_STAGES[i].name}」クリアで仲間に`;
    if (SHOP_PRICES[key]) return `小判 ${SHOP_PRICES[key]} で仲間にする`;
    return '？？？';
  }

  tap(key) {
    const save = this.save;
    if (this.evoMode && save.owned.includes(key)) return this.evolve(key);
    if (!BUILDINGS[key] && !save.owned.includes(key)) {
      const price = SHOP_PRICES[key];
      if (!price) return this.say(this.howToGet(key));
      if (save.coins < price) return this.say(`小判が足りない（あと ${price - save.coins}）`);
      save.coins -= price;
      addUnit(save, key);
      this.say(`${UNITS[key].name}が仲間になった！`);
    } else {
      const i = save.deck.indexOf(key);
      if (i >= 0) save.deck.splice(i, 1);
      else if (save.deck.length < DECK_SIZE) save.deck.push(key);
      else return this.say(`デッキは${DECK_SIZE}枚まで。先に1枚外してね`);
    }
    writeSave(save);
    this.refresh();
  }

  say(msg) {
    this.toast.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1800, duration: 400 });
  }

  refresh() {
    this.coinText.setText(`小判 ${this.save.coins}`);
    if (this.castleImg) this.drawSkin();
    this.deckTitle.setText(`デッキ ${this.save.deck.length}/${DECK_SIZE}枚（タップで入れる／外す）　バトルでは毎回ここから3枚＋共通カード2枚が出る`);
    for (const cell of this.cells) {
      const owned = cell.building || this.save.owned.includes(cell.key);
      const n = this.save.deck.indexOf(cell.key);
      const { bg, w, h } = cell;
      bg.clear();
      bg.fillStyle(n >= 0 ? 0xc8371d : 0xd9b45a, 1).fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 16);
      // 召喚カード=青・建築カード=緑
      bg.fillStyle(!owned ? 0xb8ada0 : cell.building ? (n >= 0 ? 0xc8ebb8 : 0xe6f4dc) : n >= 0 ? 0xc8dcff : 0xe6eeff, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
      cell.order.setText(n >= 0 ? `${n + 1}` : '');
      if (owned) {
        // 進化していたら進化後の姿で出す
        const evolved = this.save.evolved.includes(cell.key);
        const show = evolved ? UNITS[cell.key].evo : cell.key;
        if (!cell.building && cell.icon.texture.key !== show) {
          cell.icon.setTexture(show);
          cell.icon.setScale(Math.min(52 / cell.icon.height, (52 * 1.3) / cell.icon.width));
        }
        cell.icon.clearTint?.();
        cell.icon.setAlpha(1);
        const def = cardInfo(show);
        cell.name.setText(`${def.name}${evolved ? '✨' : ''} ${cell.time}`);
        if (this.evoMode && !cell.building) cell.info.setText(evolved ? '進化ずみ' : `進化：小判 ${evoPrice(cell.key)}\n→ ${UNITS[UNITS[cell.key].evo].name}`);
        else cell.info.setText(`${cell.building ? '建築' : '妖力'} ${def.cost}\n${def.short ?? def.note}`);
      } else {
        cell.icon.setTint?.(0x222222);
        cell.icon.setAlpha(0.6); // シルエット
        cell.name.setText('🔒 ？？？');
        cell.info.setText(this.howToGet(cell.key));
      }
    }
  }

  start(stage) {
    if (!this.hasUnit()) return this.say('デッキに妖怪を1体以上入れてね');
    this.scene.start('battle', { stage, deck: battleDeck(this.save) });
  }
}
