"""Packs the rooms and the parts into two pictures each for the texture arrays of the facades. Called by facades.sh.

  python pipeline/blender/facade_pack.py <roomsDir> <partsDir> <outDir>

rooms_0.png and rooms_1.png: 4 columns and 8 rows of 1024 by 512. parts_0.png and parts_1.png: 4 by 4 cells of 1024. Colour is stored as its square root, which the shader undoes with one multiplication.
"""
import os, re, sys
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__)); N = 4096
take = lambda f, name: eval(re.search(rf'(?m)^{name} = (\([\s\S]*?\.split\(\)|dict\(.*\)$)', open(os.path.join(HERE, f)).read()).group(1))


def fit(a, w, h): return a if a.shape[:2] == (h, w) else np.stack([np.asarray(Image.fromarray(a[..., k]).resize((w, h), Image.LANCZOS)) for k in range(4)], 2)


def main():
    src, prt, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); names = take('shop_rooms.py', 'ROOMS'); L = [np.zeros((N, N, 4), np.uint8) for _ in range(2)]
    for i, n in enumerate(names):
        f = os.path.join(src, n + '.npy')
        if not os.path.exists(f): print('missing', n); continue
        a = fit(np.load(f).astype(np.float32), 1024, 512); rgb = np.clip(a[..., :3], 0, None); m = np.median(rgb.mean(2)); k = np.clip(.26 / max(m, .01), .55, 2.6); rgb = rgb * k; rgb = np.where(rgb > .7, .7 + .3 * (1 - np.exp(-(rgb - .7) / .3)), rgb)  # every room gets a like brightness, lamps keep some shape
        d = a[..., 3]; a[..., 3] = np.minimum(ndimage.grey_opening(d, size=(5, 15)), ndimage.grey_opening(d, size=(13, 5)))  # gaps of a few centimetres between thin things are filled, or their edges break into teeth at a flat angle
        q = np.concatenate([np.sqrt(np.clip(rgb, 0, 1)), a[..., 3:]], 2); x, y = i % 4 * 1024, i % 32 // 4 * 512; L[i // 32][y:y + 512, x:x + 1024] = np.round(np.clip(q, 0, 1) * 255)
    for i, l in enumerate(L): Image.fromarray(l).save(os.path.join(out, f'rooms_{i}.png'), compress_level=1)
    L = [np.full((N, N, 4), 128, np.uint8) for _ in range(2)]
    for n, (cx, cy) in take('facade_parts.py', 'CELLS').items():
        f = os.path.join(prt, n)
        if not os.path.exists(f + '_a.npy'): print('missing', n); continue
        w = 2048 if n.startswith('front') else 1024; a, b = (fit(np.load(f + s).astype(np.float32), w, 1024) for s in ('_a.npy', '_b.npy')); a[..., :3] = np.sqrt(np.clip(a[..., :3], 0, 1)); b[..., 3] = np.maximum(b[..., 3], .42)  # corners where two bars meet inside each other come out black
        if n[:5] in ('front', 'stone'): h = ndimage.grey_closing(a[..., 3], size=11); a[..., 3] = np.maximum(a[..., 3], h - .012)  # a joint is 6 mm deep, not as deep as the room
        x, y = cx * 1024, cy * 1024
        for l, q in zip(L, (a, b)): l[y:y + 1024, x:x + w] = np.round(np.clip(q, 0, 1) * 255)
    for i, l in enumerate(L): Image.fromarray(l).save(os.path.join(out, f'parts_{i}.png'), compress_level=1)


main()
