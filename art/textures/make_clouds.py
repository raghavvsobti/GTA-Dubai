"""Cloud noise for src/render/clouds.ts: 64 x 64 x 64 cells that repeat on all sides, as one picture of 8 x 8 slices.
Red: soft billows (gradient noise with inverted cell noise). Green: fine cells that eat the edges.
Run: python make_clouds.py public/assets/far/clouds.webp"""
import sys
import numpy as np
from PIL import Image

N = 64
rng = np.random.default_rng(1207)
g = (np.arange(N) + .5) / N
X, Y, Z = np.meshgrid(g, g, g, indexing='ij')


def perlin(f):
    a = rng.normal(size=(f, f, f, 3)); a /= np.linalg.norm(a, axis=-1, keepdims=True)
    p = np.stack([X, Y, Z], -1) * f; i = np.floor(p).astype(int); d = p - i; w = d ** 3 * (d * (d * 6 - 15) + 10); out = 0
    for c in np.ndindex(2, 2, 2):
        c = np.array(c); k = (i + c) % f; v = (a[k[..., 0], k[..., 1], k[..., 2]] * (d - c)).sum(-1); out = out + v * np.prod(np.where(c, w, 1 - w), -1)
    return out


def worley(f):
    pts = rng.random((f, f, f, 3)); p = np.stack([X, Y, Z], -1) * f; i = np.floor(p).astype(int); best = np.full((N, N, N), 9.)
    for c in np.ndindex(3, 3, 3):
        q = i + np.array(c) - 1; k = q % f; best = np.minimum(best, np.linalg.norm(q + pts[k[..., 0], k[..., 1], k[..., 2]] - p, axis=-1))
    return 1 - np.clip(best, 0, 1)


def norm(v, lo=.5, hi=99.5):
    a, b = np.percentile(v, [lo, hi]); return np.clip((v - a) / (b - a), 0, 1)


per = norm(perlin(4) + .5 * perlin(8) + .25 * perlin(16))
wor = norm(worley(4) * .625 + worley(8) * .25 + worley(16) * .125)
base = norm(wor + (1 - wor) * (per * .9 - .25), .2, 99.8)
fine = norm(worley(8) * .5 + worley(16) * .32 + worley(32) * .18)
img = np.zeros((N * 8, N * 8, 3), np.uint8)
for z in range(N):
    r, c = divmod(z, 8); img[r * N:(r + 1) * N, c * N:(c + 1) * N, 0] = np.round(base[:, :, z] * 255); img[r * N:(r + 1) * N, c * N:(c + 1) * N, 1] = np.round(fine[:, :, z] * 255)
Image.fromarray(img).save(sys.argv[1], quality=94, method=6)
