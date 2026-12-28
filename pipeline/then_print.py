"""Develops the raw pictures of pipeline/then.mjs like prints from 1994: soft, warm, faded, with grain, a dark edge and a little dust. usage: python3 pipeline/then_print.py <folder> """
import sys, os, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, out = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'then'); os.makedirs(out, exist_ok=True); W, H = 960, 640
for f in sorted(glob.glob(os.path.join(src, '[0-9][0-9].png'))):
    n = int(os.path.basename(f)[:2]); r = np.random.default_rng(1994 + n); im = Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS)
    glow = im.filter(ImageFilter.GaussianBlur(14)); a = np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), np.float32) / 255; g = np.asarray(glow, np.float32) / 255
    a = 1 - (1 - a) * (1 - g * .16)                                      # light that spreads in an old lens
    l = a @ np.array([.3, .59, .11], np.float32); a = l[..., None] + (a - l[..., None]) * .66     # tired colours
    a = np.clip(a, 0, 1) ** np.array([.94, 1.0, 1.1], np.float32); a = a * np.array([.90, .84, .70], np.float32) + np.array([.095, .075, .07], np.float32)   # paper, not white, and no black
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); d = np.hypot((x / W - .5) * 1.1, y / H - .5); a *= (1 - np.clip(d - .33, 0, 1) ** 1.6 * 1.05)[..., None]
    leak = np.exp(-((x / W - (.02 if n % 2 else .98)) ** 2) / .012) * (.5 + .5 * np.sin(y / H * 3 + n)); a += leak[..., None] * np.array([.12, .05, .01], np.float32)
    grain = np.asarray(Image.fromarray((r.normal(0, 1, (H, W)) * 40 + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6)), np.float32) / 255 - .5; a += (grain * (.42 - .22 * l))[..., None]
    p = Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8)); q = ImageDraw.Draw(p, 'RGBA')
    for _ in range(16): cx, cy, s = r.uniform(0, W), r.uniform(0, H), r.uniform(.5, 1.6); q.ellipse([cx - s, cy - s, cx + s, cy + s], fill=(250, 240, 215, 110))
    for _ in range(2): cx, cy = r.uniform(0, W), r.uniform(0, H * .7); q.line([cx, cy, cx + r.uniform(-5, 5), cy + r.uniform(30, 110)], fill=(250, 240, 215, 55), width=1)
    o = os.path.join(out, f'{n:02d}.webp'); p.save(o, quality=74, method=6); print(o, os.path.getsize(o) // 1000, 'kB')
