"""Renders docs/branding/logo.svg into logo PNGs and Android launcher icons. Needs: pip install playwright pillow"""
import pathlib, io
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
ROOT = pathlib.Path(__file__).resolve().parent.parent
svg = (ROOT / 'docs/branding/logo.svg').read_text()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1024, 'height': 1024})
    pg.set_content('<html><body style="margin:0;background:transparent">' + svg.replace('width="512" height="512"', 'width="1024" height="1024"') + '</body></html>')
    png = pg.screenshot(omit_background=True, clip={'x': 0, 'y': 0, 'width': 1024, 'height': 1024}); b.close()
im = Image.open(io.BytesIO(png)).convert('RGBA')
out = ROOT / 'docs/branding'
im.save(out / 'logo-1024.png'); im.resize((512, 512), Image.LANCZOS).save(out / 'logo-512.png')
for name, px in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    d = ROOT / 'apk-template/res' / ('mipmap-' + name)
    sq = im.resize((px, px), Image.LANCZOS); sq.save(d / 'ic_launcher.png')
    big = im.resize((px * 4, px * 4), Image.LANCZOS)
    full = Image.new('RGBA', big.size, (7, 31, 66, 255))  # round icon: full-bleed navy circle with the shield
    full.alpha_composite(big.crop((0, 0, big.size[0], big.size[1])))
    mask = Image.new('L', big.size, 0); ImageDraw.Draw(mask).ellipse((0, 0, big.size[0] - 1, big.size[1] - 1), fill=255)
    rnd = Image.new('RGBA', big.size, (0, 0, 0, 0)); rnd.paste(full, (0, 0), mask)
    rnd.resize((px, px), Image.LANCZOS).save(d / 'ic_launcher_round.png')
print('icons ok')
