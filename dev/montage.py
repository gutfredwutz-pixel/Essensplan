"""Übersichtsbilder aus dev/out/sheets (je 8 Bilder) -> dev/out/sheets/m_N.png"""
from PIL import Image, ImageDraw
import glob, os
os.chdir(os.path.join(os.path.dirname(__file__), 'out', 'sheets'))
for f in glob.glob('m_*.png'): os.remove(f)
fs = sorted(glob.glob('*.png')); W, H = 260, 563
for k in range(0, len(fs), 8):
    im = Image.new('RGB', (W * 4, (H + 20) * 2), 'white'); d = ImageDraw.Draw(im)
    for i, f in enumerate(fs[k:k + 8]):
        x = (i % 4) * W; y = (i // 4) * (H + 20); src = Image.open(f).convert('RGB'); src = src.crop((0, 0, src.width, min(src.height, src.width * H // W)))
        im.paste(src.resize((W, H)), (x, y + 20)); d.text((x + 4, y + 4), f, fill='black')
    im.save(f'm_{k // 8}.png')
