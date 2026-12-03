import { W, H, BG_FILES } from './backgrounds.js';
import { UNITS } from './data.js';
import { button } from './ui.js';
import { loadSave, battleDeck } from './save.js';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('title');
  }

  create() {
    this.going = false;
    // タイトルの絵（ロゴ入り）
    this.add.image(W / 2, H / 2, 'title').setDisplaySize(W, H);
    const start = button(this, W / 2, 560, 340, 90, 'ゲームスタート', () => this.go(), { size: 36, fill: 0xffd36a });
    this.tweens.add({ targets: start, scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  go() {
    if (this.going) return;
    this.going = true;
    // スマホでは全画面＆横向きにする（できる端末だけ）
    try {
      if (!this.scale.isFullscreen && this.sys.game.device.input.touch && this.scale.fullscreen.available) this.scale.startFullscreen();
      screen.orientation?.lock?.('landscape').catch(() => {});
    } catch {}
    // はじめての人はチュートリアルへ
    const save = loadSave();
    if (!save.cleared.includes(0)) this.scene.start('battle', { stage: 0, deck: battleDeck(save) });
    else this.scene.start('menu');
  }
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    const bar = this.add.rectangle(W / 2 - 300, H / 2, 0, 24, 0xffd36a).setOrigin(0, 0.5);
    this.load.on('progress', (p) => (bar.width = 600 * p));
    const sprites = [
      ...Object.keys(UNITS),
      'zako_ghost', 'zako_lantern', 'oni_mask', 'kasa', 'boss1', 'fox', 'tanuki', 'boss2', 'red_oni', 'big_tanuki', 'boss3',
    ];
    for (const k of sprites) this.load.image(k, `images/sprites/${k}.png`);
    // 城と建物の絵、タイトル
    for (const k of ['castle_default', 'castle_skin1', 'castle_skin2', 'castle_enemy', 'spring', 'obake', 'kama']) this.load.image(k, `images/sprites/${k}.png`);
    this.load.image('title', 'images/sprites/title.jpg');
    for (const [k, file] of Object.entries(BG_FILES)) this.load.image(k, `images/bg/${file}`);
  }

  create() {
    // 確認用：?battle=0 でステージ1にすぐ入る（&auto=1 で自動でカードを使う、&deck=a,b でデッキ指定）
    const q = new URLSearchParams(location.search);
    if (q.has('battle')) this.scene.start('battle', { stage: Number(q.get('battle')) || 0, deck: (q.get('deck') || 'kodama,suzune,hakua,ballista,cannon,kama,spring,obake,dojo,shrine').split(','), auto: q.get('auto') === '1', power: Number(q.get('power')) || 0 });
    else this.scene.start('title');
  }
}
