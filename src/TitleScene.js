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
    // はじめての人は、絵つきの遊び方を見てからチュートリアルへ
    if (!save.cleared.includes(0)) this.scene.start('howto', { next: { scene: 'battle', data: { stage: 0, deck: battleDeck(save) } } });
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
    const art = ['castle_default', 'castle_red', 'castle_skin1', 'castle_skin2', 'castle_enemy', 'kama',
      'spring', 'spring_e', 'toy', 'hive', 'egg', 'egg_e', 'obake', 'obake_e', 'radio', 'radio_e', 'giant', 'giant_e', 'lamp', 'lamp_e',
      'car_red', 'car_blue', 'car_green', 'bee', 'chick', 'chick_big', 'lantern', 'hitodama', 'fireball',
      'flag_white', 'flag_green', 'flag_purple', 'card_unit', 'card_build', 'card_common'];
    for (const k of art) this.load.image(k, `images/sprites/${k}.png`);
    this.load.image('field_day', 'images/bg/field_day.jpg');
    this.load.image('title', 'images/sprites/title.jpg');
    for (const [k, file] of Object.entries(BG_FILES)) this.load.image(k, `images/bg/${file}`);
  }

  create() {
    // 確認用：?battle=0 でステージ1にすぐ入る（&auto=1 で自動でカードを使う、&deck=a,b でデッキ指定）
    const q = new URLSearchParams(location.search);
    const deck = (q.get('deck') || 'kodama,suzune,hakua,ballista,spring,toy,hive,egg,obake,giant').split(',');
    // &lv=10 で妖怪のレベルを決めて確認できる
    const levels = q.has('lv') ? Object.fromEntries(deck.map((k) => [k, Number(q.get('lv'))])) : undefined;
    if (q.has('battle')) this.scene.start('battle', { stage: Number(q.get('battle')) || 0, deck, levels, auto: q.get('auto') === '1', power: Number(q.get('power')) || 0 });
    else this.scene.start('title');
  }
}
