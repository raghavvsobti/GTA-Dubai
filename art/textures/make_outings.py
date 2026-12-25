"""Pictures for the club and the camp. All drawn here, no foreign material.
   python make_outings.py public/assets/rooms [sadu carpet camp_view]
sadu, carpet: woven patterns of the desert. camp_view: the night around the camp, 360 degrees, from 6 below to 60 degrees above the horizon."""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
F = np.float32
srgb = lambda x: np.where(x < .0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
def out(root, name, a, sizes=(2048, 1024), linear=True):
    im = Image.fromarray((np.clip(srgb(a) if linear else a, 0, 1) * 255 + np.random.default_rng(3).random(a.shape)).clip(0, 255).astype('uint8'))
    for folder, w in zip(('4096', '2048', '1024'), (sizes[0], sizes[min(1, len(sizes) - 1)] if len(sizes) > 1 else sizes[0], sizes[-1])): os.makedirs(f'{root}/{folder}', exist_ok=True); im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(f'{root}/{folder}/{name}.webp', quality=88 if w > 1024 else 82, method=6)
def hexc(h): c = np.array([h >> 16 & 255, h >> 8 & 255, h & 255]) / 255; return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def weave(idx, pal, scale, seed=1):
    """A small plan of colour numbers becomes cloth: one cell is one knot with thread light, dirt and uneven dye."""
    r = np.random.default_rng(seed); h, w = idx.shape; a = np.repeat(np.repeat(idx, scale, 0), scale, 1); H, W = a.shape; c = pal[a]; y, x = np.mgrid[0:H, 0:W]; u, v = (x % scale + .5) / scale - .5, (y % scale + .5) / scale - .5; knot = np.sqrt(np.clip(1 - (u * 1.7) ** 2 - (v * 1.5) ** 2, .05, 1)); dye = np.repeat(np.repeat(r.random((h, w)), scale, 0), scale, 1); row = np.repeat(nd.gaussian_filter1d(r.random(h), 1.2), scale)[:, None]
    soft = nd.zoom(r.random((9, 9)), (H / 9, W / 9), order=3)[:H, :W]; fibre = nd.gaussian_filter(r.standard_normal((H, W)), (.6, 2.2)); return c * (.55 + .55 * knot + .22 * (dye - .5) + .5 * (row - .5) + .16 * fibre + .22 * (soft - .5))[..., None]
def sadu(root):
    """Long bands with triangles and combs, red, black, white and ochre, as on the tents of the Gulf."""
    pal = np.array([hexc(0x7e1417), hexc(0x15100f), hexc(0xdccfb4), hexc(0xb5661c), hexc(0x4a0d12)]); h, w = 340, 170; a = np.zeros((h, w), int); x = np.arange(w)[None].repeat(h, 0); y = np.arange(h)[:, None].repeat(w, 1); m = np.abs(x - (w - 1) / 2)
    tri = lambda p, q, s: (np.abs((y % p) - p / 2) < (q - np.abs(s)) * p / (2 * q)) & (np.abs(s) < q)
    for c, b in ((1, (76, 84)), (2, (73, 76)), (1, (62, 73)), (3, (59, 62)), (1, (36, 40)), (1, (18, 21))): a[(m >= b[0]) & (m < b[1])] = c
    a[(m >= 62) & (m < 73) & (((y // 3) + (m // 3).astype(int)) % 2 == 0)] = 2; s = m - 49.5; a[(m >= 40) & (m < 59)] = 1; a[tri(18, 9.5, s)] = 2; a[tri(18, 6, s)] = 0; a[tri(18, 2.6, s)] = 3; s = m - 28.5; a[(m >= 21) & (m < 36) & ((y // 4) % 2 == 0) & (np.abs(s) > 3)] = 2; a[(m >= 26) & (m < 31)] = 3
    d = np.abs((y % 34) - 17); a[m < 18] = 4; a[(m < 18) & (d + m < 17)] = 2; a[(m < 18) & (d + m < 13.5)] = 1; a[(m < 18) & (d + m < 9)] = 0; a[(m < 18) & (d + m < 4.5)] = 2; a[(y < 4) | (y > h - 5)] = 1; out(root, 'sadu', weave(a, pal, 12), (2048, 1024))
def carpet(root):
    """A knotted carpet with a border and a large star in the middle."""
    pal = np.array([hexc(0x5c0f17), hexc(0x131a30), hexc(0xcdb98f), hexc(0x9a4a1e), hexc(0x24405a)]); h, w = 330, 220; yy, xx = np.mgrid[0:h, 0:w]; x, y = np.abs(xx - (w - 1) / 2), np.abs(yy - (h - 1) / 2); e = np.minimum(w / 2 - x, h / 2 - y); a = np.zeros((h, w), int)
    a[e < 34] = 1; a[(e >= 30) & (e < 34)] = 2; a[(e >= 6) & (e < 9)] = 2; a[e < 3] = 3; t = np.where(w / 2 - x < h / 2 - y, y, x); q = np.abs((t % 24) - 12); r = np.abs(e - 19.5); a[(e >= 9) & (e < 30) & (q + r < 10)] = 0; a[(e >= 9) & (e < 30) & (q + r < 7)] = 2; a[(e >= 9) & (e < 30) & (q + r < 4)] = 4
    f = e >= 34; star = np.minimum(np.maximum(x, y * .72), (x + y * .72) * .72); a[f & (star < 58)] = 1; a[f & (star < 54)] = 2; a[f & (star < 51)] = 4; a[f & (star < 34)] = 2; a[f & (star < 31)] = 0; a[f & (star < 14)] = 2; a[f & (star < 11)] = 3
    g = f & (star >= 62); q = np.abs((x % 20) - 10) + np.abs((y % 20) - 10); a[g & (q < 5)] = 3; a[g & (q < 2.5)] = 2; a[f & (star >= 37) & (star < 48) & (((x + y) % 12) < 4)] = 3; out(root, 'carpet', weave(a, pal, 10, 4), (2048, 1024))
def camp_view(root):
    r = np.random.default_rng(11); W, H = 6144, 1126; az = np.arange(W) / W * 2 * np.pi; el = np.radians(np.linspace(60, -6, H)); E, A = np.meshgrid(el, az, indexing='ij')
    # sky after dusk: dark blue above, a last warm band in the west, the glow of the city in the north-west
    up = np.clip(np.sin(np.maximum(E, 0)), 0, 1); c = np.array([.0042, .0075, .020]) * (1 - up[..., None]) ** 2 * 1.9 + np.array([.0016, .0026, .0085]); west = np.exp(-(np.angle(np.exp(1j * (A - np.pi * 1.0))) / .85) ** 2) * np.exp(-np.maximum(E, 0) / .115); c += west[..., None] * np.array([.070, .026, .010]); c += (west * np.exp(-np.maximum(E, 0) / .05))[..., None] * np.array([.05, .022, .012]); city = np.exp(-(np.angle(np.exp(1j * (A - np.pi * .72))) / .32) ** 2) * np.exp(-np.maximum(E, 0) / .07); c += city[..., None] * np.array([.055, .036, .020])
    # Milky Way and stars
    p = np.stack([np.cos(E) * np.cos(A), np.cos(E) * np.sin(A), np.sin(E)], -1); n = np.array([.55, -.35, .62]); n = n / np.linalg.norm(n); b = np.arcsin(np.clip(p @ n, -1, 1)); tex = sum(nd.zoom(r.random((6 * 2 ** k + 1, 24 * 2 ** k + 1)), (H / (6 * 2 ** k + 1), W / (24 * 2 ** k + 1)), order=1)[:H, :W] * .5 ** k for k in range(5)) / 1.94; haze = np.clip(1 - np.exp(-np.maximum(E, 0) / .20), 0, 1); mw = np.exp(-(b / .20) ** 2) * np.clip(tex * 2.4 - .75, 0, 1.4) * haze; mw *= 1 - .75 * np.exp(-((b + .02) / .035) ** 2) * (tex > .45); c += mw[..., None] * np.array([.0125, .0118, .0135])
    k = 5200; xs, ys = r.integers(0, W, k), r.integers(0, int(H * .905), k); mag = r.pareto(1.35, k) * .055 + .035; tint = np.array([[1, .86, .72], [.8, .88, 1], [1, 1, 1]])[r.integers(0, 3, k)]; st = np.zeros((H, W, 3)); np.add.at(st, (ys, xs), np.minimum(mag, 2.4)[:, None] * tint); st = nd.gaussian_filter(st, (.75, .75, 0), mode='wrap') * 5.0 + nd.gaussian_filter(st, (3, 3, 0), mode='wrap') * 2.0; c += st * haze[..., None] * .55
    # three rows of dunes, the moon stands in the south-east
    x = np.linspace(0, 1, W, endpoint=False); wave = lambda s, fr, a: sum(a / (j + 1) ** 1.1 * np.sin(2 * np.pi * (fr * (j + 1) * x + q)) for j, q in enumerate(r.random(6)))
    for i, (h0, fr, a, tone) in enumerate(((.018, 5, .008, .55), (.004, 4, .014, .8), (-.022, 3, .020, 1.05))):
        ridge = h0 + np.abs(wave(i, fr, a)) * 1.2 + wave(i, fr * 7, a * .10); d = ridge[None] - E; m = np.clip(d / (np.radians(66) / H) + .5, 0, 1); slope = np.gradient(nd.gaussian_filter1d(ridge, 6, mode='wrap')) * W / (2 * np.pi); dep = np.maximum(d, 0); sh = ((np.arange(W)[None] + dep * W * .42).astype(int)) % W; lit = (.34 + (np.clip(.5 + slope * 2.6, .12, 1)[sh] - .34) * np.exp(-dep * 26)) * np.exp(-dep * 3); col = (np.array([.0050, .0066, .0115]) + lit[..., None] * np.array([.013, .0135, .0175])) * tone + west[..., None] * np.array([.012, .005, .002]); c = c * (1 - m[..., None]) + col * m[..., None]
    out(root, 'camp_view', np.clip(c * 5.0, 0, 1), (6144, 3072, 2048))
def club_view(root):
    """The city behind the glass of the club: three pictures of the game itself at night, taken over Business Bay (-3113, -7331, 172 m), 48.4 degrees high, 1700 x 1567, headings 121, 76 and 31. SHOTS = their folder."""
    from PIL import Image
    S = [np.asarray(Image.open(os.path.join(os.environ['SHOTS'], f'club_{k}.png')).convert('RGB'), float) / 255 for k in 'lmr']; h, w = S[0].shape[:2]; f = h / 2 / np.tan(np.radians(24.2)); W = 4096; t = np.linspace(np.tan(np.radians(16)), np.tan(np.radians(-24)), int(W / np.radians(135) * (np.tan(np.radians(16)) + np.tan(np.radians(24)))))
    az = 76 + 67.5 - 135 * (np.arange(W) + .5) / W; a = np.zeros((len(t), W, 3)); k = np.clip(np.round((76 - az) / 45) + 1, 0, 2).astype(int)
    for i, yaw in enumerate((121, 76, 31)):
        c = np.flatnonzero(k == i); d = np.radians(az[c] - yaw); px = w / 2 - f * np.tan(d); py = h / 2 - f * t[:, None] / np.cos(d)
        for ch in range(3): a[:, c, ch] = nd.map_coordinates(S[i][..., ch], [py, np.broadcast_to(px, py.shape)], order=1, mode='nearest')
    a = np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); out(root, 'club_view', np.clip(a, 0, 1), (4096, 2048, 1024))
if __name__ == '__main__':
    for f in (sadu, carpet, camp_view, club_view):
        if len(sys.argv) < 3 or f.__name__ in sys.argv[2:]: f(sys.argv[1]); print(f.__name__, flush=True)
