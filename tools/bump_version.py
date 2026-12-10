"""index.html の「読みこみ表」(import map) に、いまの時刻の版番号をつける。
ブラウザが古い src/*.js を覚えたまま（キャッシュ）にならないように、push の前に走らせる。
使い方: python3 tools/bump_version.py
"""
import re, time, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime('%Y%m%d%H%M%S')
files = sorted(p.name for p in (root / 'src').glob('*.js'))
imports = ',\n'.join(f'        "./src/{f}": "./src/{f}?v={v}"' for f in files)
block = f'''    <!-- 版番号つきで読みこむ（古いファイルが残らないように）。tools/bump_version.py が書きかえる -->
    <script type="importmap">
      {{
      "imports": {{
{imports}
      }}
      }}
    </script>
    <script type="module" src="src/main.js?v={v}"></script>'''
html = (root / 'index.html').read_text()
html = re.sub(r'    <!-- 版番号つきで読みこむ.*?</script>\n    <script type="module" src="src/main.js[^"]*"></script>', lambda m: block, html, flags=re.S)
html = re.sub(r'    <script type="module" src="src/main.js"></script>', lambda m: block, html)
(root / 'index.html').write_text(html)
print('version', v)
