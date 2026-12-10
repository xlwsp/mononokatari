// 開発者モード（作った人のパソコンだけ）
// mononokatari.com で「合言葉リンク（?kagi=...）」を開いたブラウザだけ、localStorage の mk_dev が '1' になる。
// そのときだけ、画面の左上に「開発」ボタンが出て、セーブデータやランクを自由に書きかえられる。
// 手元で試すときは、URL に ?dev=1 を付けてもよい（localhost のときだけ）。
import { UNITS, BASE_UNITS, BATTLE_STAGES, CASTLE_SKINS, MAX_LEVEL } from './data.js';
import { TIERS, tierOf } from './rank.js';
import { loadSave, writeSave } from './save.js';

const KEY = 'mononokatari_save_v2';

function isDev() {
  try {
    if (localStorage.getItem('mk_dev') === '1') return true;
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return local && new URLSearchParams(location.search).get('dev') === '1';
  } catch {
    return false;
  }
}

const css = `
#dev-btn{position:fixed;left:6px;top:6px;z-index:9999;font:700 12px sans-serif;padding:4px 8px;border-radius:6px;border:1px solid #d9a93e;background:rgba(20,12,8,.75);color:#f3d58a;cursor:pointer;opacity:.6}
#dev-btn:hover{opacity:1}
#dev-panel{position:fixed;left:6px;top:36px;bottom:6px;z-index:9999;width:min(380px,calc(100vw - 12px));overflow:auto;background:rgba(20,12,8,.94);color:#f6ecd6;border:1px solid #d9a93e;border-radius:10px;padding:10px 12px;font:13px/1.5 sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)}
#dev-panel h3{margin:10px 0 4px;font-size:13px;color:#f3d58a;border-bottom:1px solid rgba(217,169,62,.4)}
#dev-panel h3:first-child{margin-top:0}
#dev-panel label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:3px 0}
#dev-panel input[type=number],#dev-panel input[type=text]{width:140px;background:#2a1d14;color:#fff;border:1px solid #6b5230;border-radius:4px;padding:2px 6px;font:inherit}
#dev-panel textarea{width:100%;height:160px;background:#2a1d14;color:#fff;border:1px solid #6b5230;border-radius:4px;font:11px/1.4 monospace}
#dev-panel button{font:inherit;margin:2px 2px 2px 0;padding:3px 8px;border-radius:5px;border:1px solid #d9a93e;background:#5a1d14;color:#fff;cursor:pointer}
#dev-panel button.sub{background:#2a1d14}
#dev-panel .row{display:flex;flex-wrap:wrap;gap:2px}
#dev-panel .note{color:#c9b48a;font-size:11px;margin:2px 0}
#dev-panel .msg{color:#9fe07a;min-height:1.2em}
`;

export function setupDev() {
  if (!isDev()) return;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  const btn = document.createElement('button');
  btn.id = 'dev-btn';
  btn.textContent = '開発';
  document.body.appendChild(btn);
  let panel = null;
  btn.addEventListener('click', () => {
    if (panel) {
      panel.remove();
      panel = null;
      return;
    }
    panel = document.createElement('div');
    panel.id = 'dev-panel';
    document.body.appendChild(panel);
    render(panel);
  });
}

// セーブを書きかえて、ゲームを読みこみ直す（どの画面にも新しい値が出るように）
function apply(fn) {
  const s = loadSave();
  fn(s);
  writeSave(s);
  location.reload();
}

function battle() {
  const sc = window.game?.scene?.getScene('battle');
  return sc && sc.scene.isActive() && sc.sides && !sc.over ? sc : null;
}

function render(p) {
  const s = loadSave();
  const r = s.rank;
  const num = (id, v) => `<input type="number" id="${id}" value="${v}">`;
  p.innerHTML = `
  <h3>ランク戦</h3>
  <label>名前 <input type="text" id="d-name" value="${String(r.name).replace(/"/g, '&quot;')}"></label>
  <label>レート（今：${tierOf(r.rating).name}）${num('d-rating', r.rating)}</label>
  <div class="row">${TIERS.map((t) => `<button class="sub" data-tier="${t.min}">${t.name}</button>`).join('')}</div>
  <label>勝ち ${num('d-wins', r.wins)}</label>
  <label>負け ${num('d-losses', r.losses)}</label>
  <label>今シーズンの最高レート ${num('d-best', r.best)}</label>
  <label>シーズン <input type="text" id="d-season" value="${r.season}"></label>
  <p class="note">ランク戦をすると、この成績がランキングのサーバーにも送られます。</p>
  <h3>持ち物</h3>
  <label>小判 ${num('d-coins', s.coins)}</label>
  <label>月のしずく ${num('d-drops', s.drops)}</label>
  <button id="d-save">ここまでを保存</button>
  <h3>いっぺんに</h3>
  <div class="row">
    <button class="sub" data-all="units">妖怪を全員仲間に</button>
    <button class="sub" data-all="evo">全員進化</button>
    <button class="sub" data-all="lv">全員レベル${MAX_LEVEL}</button>
    <button class="sub" data-all="stages">全ステージクリア</button>
    <button class="sub" data-all="skins">城の見た目を全部</button>
    <button class="sub" data-all="money">小判・しずく 99万</button>
  </div>
  <h3>バトル中</h3>
  <div class="row">
    <button class="sub" data-b="full">妖力を満タン</button>
    <button class="sub" data-b="inf">妖力むげん（切りかえ）</button>
    <button class="sub" data-b="enemy1">敵の城を残り1に</button>
    <button class="sub" data-b="win">すぐ勝つ</button>
    <button class="sub" data-b="lose">すぐ負ける</button>
  </div>
  <h3>セーブデータをぜんぶ（JSON）</h3>
  <textarea id="d-raw" spellcheck="false"></textarea>
  <div class="row"><button id="d-raw-save">この内容で保存</button><button class="sub" id="d-raw-reset">セーブを消す（最初から）</button></div>
  <p class="msg" id="d-msg"></p>`;
  const $ = (q) => p.querySelector(q);
  const msg = (t) => ($('#d-msg').textContent = t);
  $('#d-raw').value = JSON.stringify(JSON.parse(localStorage.getItem(KEY) || '{}'), null, 1);

  p.querySelectorAll('[data-tier]').forEach((b) => b.addEventListener('click', () => ($('#d-rating').value = b.dataset.tier)));
  $('#d-save').addEventListener('click', () =>
    apply((s) => {
      const n = (id) => Math.round(Number($(id).value) || 0);
      Object.assign(s.rank, { name: $('#d-name').value, rating: n('#d-rating'), wins: n('#d-wins'), losses: n('#d-losses'), season: $('#d-season').value.trim() || s.rank.season });
      s.rank.best = Math.max(n('#d-best'), s.rank.rating);
      s.coins = n('#d-coins');
      s.drops = n('#d-drops');
    }),
  );
  p.querySelectorAll('[data-all]').forEach((b) =>
    b.addEventListener('click', () =>
      apply((s) => {
        const k = b.dataset.all;
        const all = Object.keys(UNITS).filter((u) => !UNITS[u].base);
        if (k === 'units') for (const u of all) if (!s.owned.includes(u)) s.owned.push(u);
        if (k === 'evo') s.evolved = s.owned.filter((u) => UNITS[u].evo);
        if (k === 'lv') for (const u of s.owned) s.levels[u] = { lv: MAX_LEVEL, exp: 0 };
        if (k === 'stages') s.cleared = BATTLE_STAGES.map((_, i) => i);
        if (k === 'skins') s.skins = Object.keys(CASTLE_SKINS);
        if (k === 'money') (s.coins = 990000), (s.drops = 990000);
      }),
    ),
  );
  let inf = null;
  p.querySelectorAll('[data-b]').forEach((b) =>
    b.addEventListener('click', () => {
      const sc = battle();
      if (!sc) return msg('バトルの画面で押してください');
      const me = sc.sides.player;
      const k = b.dataset.b;
      if (k === 'full') me.money = me.maxMoney ?? 15;
      if (k === 'inf') {
        if (inf) clearInterval(inf), (inf = null), msg('妖力むげん：オフ');
        else (inf = setInterval(() => (battle() ? (battle().sides.player.money = battle().sides.player.maxMoney ?? 15) : (clearInterval(inf), (inf = null))), 200)), msg('妖力むげん：オン');
        return;
      }
      if (k === 'enemy1') sc.sides.enemy.castle.hp = 1;
      if (k === 'win') sc.finish(true, '開発');
      if (k === 'lose') sc.finish(false, '開発');
      sc.refreshUI?.();
      msg('しました');
    }),
  );
  $('#d-raw-save').addEventListener('click', () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(JSON.parse($('#d-raw').value)));
      location.reload();
    } catch (e) {
      msg('JSON の書き方がまちがっています：' + e.message);
    }
  });
  $('#d-raw-reset').addEventListener('click', () => {
    if (!confirm('天下統一のセーブを消して、最初からにしますか？')) return;
    localStorage.removeItem(KEY);
    location.reload();
  });
}
