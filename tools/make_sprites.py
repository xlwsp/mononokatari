"""images/ の元絵から、ゲーム用の小さい画像を images/sprites/ に作る。
元絵を差し替えたら:  python3 tools/make_sprites.py

- images/paper/ にあるペーパークラフト風の絵は、そのまま縮めて使う
- まだペーパークラフト風になっていない絵は、白いふち・紙の影・紙の質感をつけて「切り絵っぽく」する
  （友達の新しい絵ができたら PAPER に足せば、そちらが優先される）
"""
from pathlib import Path
import random
from PIL import Image, ImageFilter, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT, BG = ROOT / "images", ROOT / "images" / "sprites", ROOT / "images" / "bg"
SPRITES = {
    # 味方（進化前）
    "suzune": "suzune02.png", "kodama": "kodama02.png", "hakua": "hakua02.png",
    "maimai": "maimai02.png", "rangyo": "rangyo02.png", "gekomaru": "gekomaru02.png",
    "uroko": "uroko02.png", "kuroro": "kuroro02.png", "komori": "komori02.png",
    "kohaku": "kohaku02.png", "sinonome": "sinonome02.png", "nejimaru": "nejimaru02.png",
    # 味方（進化後）
    "siranui": "siranui02.png", "hakuouga": "hakuouga02.png", "morigarudo": "morigarudo02.png",
    "nekomata": "nekomata02.png", "gamaberuga": "gamaberuga02.png", "kagurajika": "kagurajika02.png",
    "yatagarasu": "yatagarasu02.png", "ryuuran": "ryuuran02.png", "mokuryuu": "mokuryuu02.png",
    "suzurion": "suzurion02.png", "tukumogami": "tukumogami02.png", "kouryuu": "urokosinka02.png",
    # トモシビ・マガリビは絵がまだ無いので、提灯の絵の色を変えた仮の絵
    "tomosibi": "雑魚敵02.png", "magaribi": "雑魚敵02.png",
    # 敵（百鬼夜行）
    "zako_ghost": "雑魚敵lv1_01.png", "zako_lantern": "雑魚敵02.png",
    "oni_mask": "lv1_03.png", "kasa": "lv1_04.png", "boss1": "lv1_Boss.png",
    "fox": "lv2_01.png", "tanuki": "lv2_02.png", "boss2": "lv2_Boss.png",
    "red_oni": "lv3_kyouteki_01.png", "big_tanuki": "lv3_kyouteki_02.png", "boss3": "lv3_Boss.png",
}
# ペーパークラフト版の絵（images/paper/）。あればこちらを使う
PAPER = {"kodama": "kodama_paper.png", "nekomata": "nekomata_paper.png"}
# 背景（images/paper/ → images/bg/ に 1280x720 で）
BACKGROUNDS = {"forest_day": "forest_day.png", "forest_dusk": "forest_dusk.png", "forest_night": "forest_night.png"}
# 城と建物（もうペーパークラフトの絵なので、切り抜いて縮めるだけ）。キー: (images/paper/ のファイル, 高さ)
#   spring = 妖力ポンプ（中のキーは前の「妖力の泉」のまま）
ART = {
    "castle_default": ("castle_new.png", 300), "castle_skin1": ("castle_skin1.png", 300),
    "castle_skin2": ("castle_skin2.png", 300), "castle_enemy": ("castle_enemy_new.png", 300),
    "kama": ("kama.png", 220),
    # 2026-12-09 SHIN さんの新しい絵（施設は 自陣用 と 敵陣用 _e）
    "castle_red": ("castle_default.png", 300),  # 前のいつもの城（赤い屋根）はスキンにした
    "spring": ("pump_new.png", 180), "spring_e": ("pump_enemy.png", 180),
    "toy": ("toy_new.png", 180), "hive": ("hive_new.png", 180),
    "egg": ("egg_new.png", 180), "egg_e": ("egg_enemy.png", 180),
    "obake": ("obake_new.png", 180), "obake_e": ("obake_enemy.png", 180),
    "radio": ("old_radio.png", 180), "radio_e": ("radio_enemy.png", 180),
    "giant": ("giant_new.png", 180), "giant_e": ("giant_enemy.png", 180),
    "lamp": ("lamp_new.png", 180), "lamp_e": ("lamp_enemy.png", 180),
    # 施設が作るモンスター
    "car_red": ("car_red.png", 160), "car_blue": ("car_blue.png", 160), "car_green": ("car_green.png", 160),
    "bee": ("bee.png", 160), "chick": ("chick.png", 160), "chick_big": ("chick_big.png", 180),
    "lantern": ("lantern.png", 170), "hitodama": ("hitodama.png", 170), "fireball": ("fireball.png", 80),
    # 旗・カードのわく
    "flag_white": ("flag_white.png", 170), "flag_green": ("flag_green.png", 170), "flag_purple": ("flag_purple.png", 170),
    "card_unit": ("card_blue.png", 280), "card_build": ("card_green.png", 280),
}
# 仮の絵の色合い（色相を回す度数）
HUE = {"tomosibi": 35, "magaribi": -25}
HEIGHT = 220
BORDER = 7

random.seed(1)
GRAIN = Image.effect_noise((256, 256), 18).convert("L").filter(ImageFilter.GaussianBlur(0.8))


def trim(im):
    return im.crop(im.getchannel("A").point(lambda a: 255 if a > 60 else 0).getbbox())


def fit(im, h):
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)


def paperize(im):
    """白いふち＋紙の影＋紙のざらつきで、切り絵っぽくする"""
    im = fit(trim(im), HEIGHT - BORDER * 2 - 6)
    pad = BORDER + 6
    canvas = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(im, (pad, pad), im)
    alpha = canvas.getchannel("A").point(lambda a: 255 if a > 40 else 0)
    rim = alpha.filter(ImageFilter.MaxFilter(BORDER * 2 + 1)).filter(ImageFilter.GaussianBlur(1))
    # 影（右下に少しずらしてぼかす）
    shadow = Image.new("RGBA", canvas.size, (40, 25, 15, 0))
    sh_a = ImageChops.offset(rim, 3, 5).filter(ImageFilter.GaussianBlur(4)).point(lambda a: a * 0.4)
    shadow.putalpha(sh_a)
    paper = Image.new("RGBA", canvas.size, (251, 246, 234, 0))
    paper.putalpha(rim)
    out = Image.alpha_composite(shadow, paper)
    out = Image.alpha_composite(out, canvas)
    # 紙のざらつき
    grain = GRAIN.resize(out.size)
    rgb = out.convert("RGB")
    shade = Image.merge("RGB", [grain.point(lambda v: 235 + (v - 128) * 0.25)] * 3)
    rgb = ImageChops.multiply(rgb, shade).point(lambda v: min(255, v * 1.07))
    rgb.putalpha(out.getchannel("A"))
    return rgb


OUT.mkdir(exist_ok=True)
for key, name in SPRITES.items():
    if key in PAPER:
        im = fit(trim(Image.open(SRC / "paper" / PAPER[key]).convert("RGBA")), HEIGHT)
    else:
        src = Image.open(SRC / name).convert("RGBA")
        if key in HUE:
            a = src.getchannel("A")
            h, sat, v = src.convert("RGB").convert("HSV").split()
            h = h.point(lambda x: (x + HUE[key] * 255 // 360) % 256)
            src = Image.merge("HSV", (h, sat, v)).convert("RGB")
            src.putalpha(a)
        im = paperize(src)
    im.save(OUT / f"{key}.png", optimize=True)

for key, name in BACKGROUNDS.items():
    im = Image.open(SRC / "paper" / name).convert("RGB")
    im = fit(im.convert("RGBA"), 720).convert("RGB")
    left = (im.width - 1280) // 2
    im.crop((left, 0, left + 1280, 720)).save(BG / f"{key}.jpg", quality=86)

for key, (name, h) in ART.items():
    fit(trim(Image.open(SRC / "paper" / name).convert("RGBA")), h).save(OUT / f"{key}.png", optimize=True)

# 特殊カードのわく（紫）は、青いわくの色を変えて作る
blue = Image.open(OUT / "card_unit.png")
alpha = blue.getchannel("A")
h, sat, v = blue.convert("RGB").convert("HSV").split()
h = h.point(lambda x: (x + 55 * 255 // 360) % 256)
purple = Image.merge("HSV", (h, sat, v)).convert("RGB")
purple.putalpha(alpha)
purple.save(OUT / "card_common.png", optimize=True)

# 横長の背景（マップ 2560 x 768。緑の地面が y=545 くらい）
Image.open(SRC / "paper" / "field_wide.png").convert("RGB").resize((2560, 768), Image.LANCZOS).save(BG / "field_day.jpg", quality=86)

# タイトル画面（ゲームの中）と、リンクを貼ったときのサムネイル・スマホ縦向きの画面（ゲームの外）
wide = Image.open(SRC / "paper" / "title_wide.png").convert("RGB")
wide.resize((1280, 720), Image.LANCZOS).save(OUT / "title.jpg", quality=86)
th = fit(wide.convert("RGBA"), 675).convert("RGB")
left = (th.width - 1200) // 2
th.crop((left, 0, left + 1200, 630)).save(SRC / "thumb.jpg", quality=86)
tall = Image.open(SRC / "paper" / "title_tall.png").convert("RGB")
tall.resize((540, 960), Image.LANCZOS).save(SRC / "title_tall.jpg", quality=84)
# アイコン（ロゴの部分を正方形に）
tall.crop((0, 120, 941, 1061)).resize((512, 512), Image.LANCZOS).save(SRC / "icon.png", optimize=True)
print("done", len(SPRITES), "sprites,", len(ART), "art,", len(BACKGROUNDS), "backgrounds")
