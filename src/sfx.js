// 効果音（AI「Stable Audio 3」で作った和の音。sounds/ の音声ファイルを WebAudio で鳴らす）
// ブラウザは画面を一度さわるまで音を出せないので、最初のタップで準備する。
// 読み込めなかった音は鳴らさない（ゲームはそのまま続く）。

// 音の名前: [大きさ, 同じ音を続けて鳴らさない間隔（ミリ秒）]
const SOUNDS = {
  summon: [0.7, 80],   // 妖怪を呼ぶ: 紙が「パサッ」＋「ポン」
  build: [0.75, 80],   // 建物を建てる: 木づちで「トントン」
  orb: [0.55, 60],     // 妖力を拾う: やわらかい「キラン」
  flag: [0.75, 300],   // 旗をとった: 旗がはためく音＋太鼓「ドン」
  hit: [0.25, 90],     // 攻撃が当たる: 紙と木の「ペシッ」（たくさん鳴るので小さめ）
  night: [0.8, 1000],  // 夜になる: お寺の鐘「ゴーン」＋虫の声
  card: [0.7, 50],     // カードを選ぶ: 紙を「ピッ」とはじく
  castle: [0.9, 1000], // 城をこわした: くずれる音＋太鼓「ドーン」
  button: [0.8, 40],   // ボタン: 木魚の「ポク」
  start: [0.9, 1000],  // たたかい開始: 拍子木の「カン」
};

let ac = null;
const buf = {};
const last = {};

function unlock() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      for (const k of Object.keys(SOUNDS)) {
        fetch(`sounds/${k}.m4a`).then((r) => r.arrayBuffer())
          .then((a) => new Promise((ok, ng) => ac.decodeAudioData(a, ok, ng)))
          .then((b) => { buf[k] = b; })
          .catch(() => { /* 鳴らさないだけ */ });
      }
    }
    if (ac.state !== 'running') ac.resume();
  } catch (e) { /* 音が出なくてもゲームは続ける */ }
}
document.addEventListener('pointerdown', unlock, { capture: true });
document.addEventListener('keydown', unlock, { capture: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') ac.resume().catch(() => {}); });

/** 効果音を鳴らす。gain で大きさ、rate で高さを変えられる */
export function sfx(name, { gain = 1, rate = 1 } = {}) {
  const s = SOUNDS[name];
  if (!ac || !s || !buf[name] || document.hidden) return;
  const now = performance.now();
  if (now - (last[name] || 0) < s[1]) return;
  last[name] = now;
  const src = ac.createBufferSource();
  const g = ac.createGain();
  src.buffer = buf[name];
  src.playbackRate.value = rate * (0.97 + Math.random() * 0.06); // 毎回すこし変えて、くり返しに聞こえにくく
  g.gain.value = s[0] * gain;
  src.connect(g).connect(ac.destination);
  src.start();
}
