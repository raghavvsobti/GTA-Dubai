"""Arabic script for the Museum of the Future as a distance field: public/assets/textures/museum_script.png. One channel, 0.5 is the edge of a letter, four lines that repeat sideways.

  python pipeline/blender/sights_icons_script.py <folder of the npm package @fontsource/amiri> <out.png>

Words: lines of Sheikh Mohammed bin Rashid Al Maktoum about the future, as published in many articles. The real wall holds three quotes in the hand of the artist Mattar bin Lahej.
Here the letters are the open font Amiri Bold (SIL OFL 1.1), so the shapes and their order are not those of the real wall.
"""
import sys, io
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt

W, H, S, R = 2048, 1024, 2, 20  # picture size, oversampling, reach of the field in pixels
LINES = ['المستقبل سيكون لمن يستطيع تخيّله', 'وتصميمه وتنفيذه المستقبل لا يُنتظر', 'لن نعيش مئات السنين ولكن نبدع', 'سرّ تجدّد الحياة وتطوّر الحضارة']
b = io.BytesIO(); t = TTFont(f'{sys.argv[1]}/files/amiri-arabic-700-normal.woff2'); t.flavor = None; t.save(b)
ink = np.zeros((H * S, W * S), bool); h = H * S // len(LINES)
for i, s in enumerate(LINES):
    b.seek(0); F = ImageFont.truetype(b, 420, layout_engine=ImageFont.Layout.RAQM); k = dict(direction='rtl', language='ar'); x0, y0, x1, y1 = F.getbbox(s, **k)
    im = Image.new('L', (x1 - x0 + 40, y1 - y0)); ImageDraw.Draw(im).text((-x0 + 20, -y0), s, font=F, fill=255, **k); a = np.asarray(im.resize((W * S, int(h * 1.36)), Image.LANCZOS)) > 127
    y = np.arange(a.shape[0]) + i * h - int(h * .18); ink[y % (H * S)] |= a
big = np.tile(ink, (3, 3))[H * S - 64:2 * H * S + 64, W * S - 64:2 * W * S + 64]; d = (edt(big) - edt(~big))[64:-64, 64:-64]
d = d.reshape(H, S, W, S).mean((1, 3)) / S; Image.fromarray(np.clip(127.5 + d / R * 127.5, 0, 255).astype(np.uint8)).save(sys.argv[2], optimize=True)
