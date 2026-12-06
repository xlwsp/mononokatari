#!/bin/bash
# ゲームコレクション（mononokatari.com）の「天下統一」を、このゲームの最新版にそろえる
#   使い方:  bash tools/sync_portal.sh   （GitHub に送ったときに自動で呼ばれる：.git/hooks/pre-push）
# 保存（コミット）した中身だけをコピーする。ゲームコレクションのフォルダ（~/game-portal）がないパソコンでは何もしない
cd "$(dirname "$0")/.."
GAME=$(pwd)
REV=${1:-HEAD}
P=${PORTAL:-$HOME/game-portal}
D="$P/games/tenka-touitsu/game"
[ -d "$D" ] || exit 0
cd "$P" || exit 1
[ -z "$(git status --porcelain)" ] || { echo "⚠️ ゲームコレクションに保存していない変更があるので、mononokatari.com の更新はとばしました"; exit 1; }
git pull -q --rebase origin main || { echo "⚠️ ゲームコレクションを最新にできませんでした"; exit 1; }
T=$(mktemp -d)
git -C "$GAME" archive "$REV" index.html src lib images/sprites images/bg images/icon.png images/title_tall.jpg | tar -x -C "$T"
for d in src lib images/sprites images/bg; do mkdir -p "$D/$d"; rsync -a --delete "$T/$d/" "$D/$d/"; done
cp "$T/index.html" "$D/index.html"
cp "$T/images/icon.png" "$T/images/title_tall.jpg" "$D/images/"
rm -r "$T"
python3 tools/generate.py >/dev/null || { echo "⚠️ ページを作り直せませんでした"; git checkout -q -- .; exit 1; }
[ -n "$(git status --porcelain)" ] || { echo "mononokatari.com の天下統一はもう最新です"; exit 0; }
git add -A && git commit -q -m "天下統一を最新版に更新" && git push -q origin main && echo "🌐 mononokatari.com の天下統一も更新しました（反映まで1〜2分）"
