import { W, H } from './backgrounds.js';
import { BootScene, TitleScene } from './TitleScene.js';
import { MenuScene } from './MenuScene.js';
import { BattleScene } from './BattleScene.js';
import { PreviewScene } from './PreviewScene.js';
import { RankScene } from './RankScene.js';
import { HowToScene } from './HowToScene.js';
import { DeckScene } from './DeckScene.js';
import { setupDev } from './dev.js';

// 字（Zen Maru Gothic・Yuji Syuku）が読みこまれてから始める（3秒待ってもだめなら、そのまま始める）
const fontReady = Promise.race([
  Promise.all(['500 24px "Zen Maru Gothic"', '700 24px "Zen Maru Gothic"', '24px "Yuji Syuku"'].map((f) => document.fonts?.load(f, 'モノノカタリ妖力'))),
  new Promise((r) => setTimeout(r, 3000)),
]).catch(() => {});
await fontReady;

window.game = new Phaser.Game({
  type: Phaser.AUTO,
  width: W,
  height: H,
  parent: 'game',
  backgroundColor: '#000000',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 3 },
  // 確認用（?auto=1）はタイマーで動かす（ヘッドレスのブラウザでも時間が進むように）
  fps: { forceSetTimeOut: new URLSearchParams(location.search).get('auto') === '1', target: 60 },
  scene: [BootScene, TitleScene, MenuScene, BattleScene, RankScene, PreviewScene, HowToScene, DeckScene],
});

setupDev(); // 開発者モード（作った人のパソコンだけ。src/dev.js）
