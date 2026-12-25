"""Tileable PBR sets for Drive Dubai, built from height fields. No photo pixels go in.

  python make_textures.py OUT [N] [set ...]     N is the pixel size, 4096 by default

Each set writes three PNG masters to OUT:
  <set>_albedo.png   sRGB colour
  <set>_normal.png   tangent normal, +Y up
  <set>_orm.png      R occlusion, G roughness, B metalness
and the packed map the game samples:
  <set>_nra.png      R normal x, G normal y, B roughness, A occlusion
encode.sh turns albedo and nra into KTX2 at 4096, 2048, 1024 and 512.
"""
import json, sys, zlib
from pathlib import Path
import numpy as np, scipy.fft as sf
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
Image.MAX_IMAGE_PIXELS = None
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); N = int(sys.argv[2]) if len(sys.argv) > 2 else 4096; F = np.float32
S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)).astype(F)
mix = lambda a, b, t: a + (b - a) * t
enc = lambda x: np.where(x < .0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)

def noise(seed, lo, hi, beta=0., ax=1., ay=1.):
    """Periodic noise. lo and hi are cycles per tile, beta the spectral slope. Zero mean, unit deviation."""
    r = np.random.default_rng(seed); M = N if hi * 2.2 > N // 4 else max(256, 2 ** int(np.ceil(np.log2(hi * 4.4)))); M = min(M, N)
    f = sf.rfft2(r.standard_normal((M, M), dtype=F), workers=2); y = sf.fftfreq(M, 1 / M).astype(F)[:, None] * ay; x = sf.rfftfreq(M, 1 / M).astype(F)[None] * ax; k = np.hypot(x, y); k[0, 0] = 1
    f *= k ** (-beta / 2) * np.exp(-(k / hi) ** 4) * (1 - np.exp(-(k / lo) ** 4)); f[0, 0] = 0
    if M < N:
        g = np.zeros((N, N // 2 + 1), f.dtype); h = M // 2; g[:h, :h] = f[:h, :h]; g[-h:, :h] = f[-h:, :h]; f = g
    a = sf.irfft2(f, s=(N, N), workers=2).astype(F); return (a - a.mean()) / (a.std() + 1e-9)
def cells(seed, n, jit=.9, warp=0.):
    """Periodic Voronoi cells, n per side: nearest distance, border distance (both in cell units), and an id per pixel."""
    r = np.random.default_rng(seed); g = np.stack(np.meshgrid(np.arange(n), np.arange(n)), -1).reshape(-1, 2) + .5 + (r.random((n * n, 2)) - .5) * jit; t = cKDTree(g % n, boxsize=n); x = (np.arange(N, dtype=F) + .5) * n / N; d1 = np.empty((N, N), F); d2 = np.empty((N, N), F); ids = np.empty((N, N), np.int32)
    wx = noise(seed + 1, n * .5, n * 2, 1) * warp if warp else None; wy = noise(seed + 2, n * .5, n * 2, 1) * warp if warp else None
    for y in range(0, N, 512):
        X, Y = np.meshgrid(x, x[y:y + 512]); X = X + (wx[y:y + 512] if warp else 0); Y = Y + (wy[y:y + 512] if warp else 0)
        d, i = t.query(np.stack([X, Y], -1).reshape(-1, 2) % n, k=2, workers=2); d1[y:y + 512] = d[:, 0].reshape(-1, N); d2[y:y + 512] = d[:, 1].reshape(-1, N); ids[y:y + 512] = i[:, 0].reshape(-1, N)
    return d1, d2 - d1, ids
def rnd(ids, seed): return np.random.default_rng(seed).random(ids.max() + 1).astype(F)[ids]
blur = lambda a, px: ndi.gaussian_filter(a, px * N / 4096, mode="wrap", truncate=3)

def save(name, size, h, alb, rough, metal=0., ao_k=1., nk=1.):
    """h in metres, size in metres per tile, alb linear."""
    px = size / N; dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px) * nk; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / (2 * px) * nk; z = 1 / np.sqrt(dx * dx + dy * dy + 1); nx, ny = -dx * z, -dy * z
    ao = np.ones_like(h)
    for s in (4, 14, 44): ao -= np.clip((blur(h, s) - h) / (s * size / 4096), 0, 1) * .42 * ao_k
    ao = np.clip(ao, .15, 1); rough = np.broadcast_to(rough, h.shape); rough = np.clip(rough, .03, 1)
    u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype("uint8")
    Image.fromarray(u8(enc(np.clip(alb, 0, 1)))).save(OUT / f"{name}_albedo.png", compress_level=1)
    Image.fromarray(np.dstack([u8(nx * .5 + .5), u8(ny * .5 + .5), u8(z * .5 + .5)])).save(OUT / f"{name}_normal.png", compress_level=1)
    Image.fromarray(np.dstack([u8(ao), u8(rough), u8(np.broadcast_to(metal, h.shape))])).save(OUT / f"{name}_orm.png", compress_level=1)
    Image.fromarray(np.dstack([u8(nx * .5 + .5), u8(ny * .5 + .5), u8(rough), u8(ao)])).save(OUT / f"{name}_nra.png", compress_level=1)
    f = OUT / "sets.json"; j = json.loads(f.read_text()) if f.exists() else {}; j[name] = dict(size_m=size, mean_linear=[round(float(v), 4) for v in alb.reshape(-1, 3).mean(0, dtype=np.float64)], rough=round(float(rough.mean()), 3), slope_rms=round(float(np.sqrt((nx ** 2 + ny ** 2).mean())), 3)); f.write_text(json.dumps(j, indent=1)); print(name, j[name], flush=True)
rgb = lambda *c: np.array(c, F)

def asphalt():
    """Worn wearing course. 4 m tile, 10 mm and 5 mm stones polished flush, dark binder, sand in the voids."""
    d, b, i = cells(11, 330, .95, .10); d2, b2, i2 = cells(12, 760, .95); r = rnd(i, 1); out = S(.38, .62, r + .05 * noise(13, 12, 60, 1.))
    st = S(.04, .22, b) * out; st2 = S(.05, .30, b2) * (1 - st) * S(.3, .6, rnd(i2, 2)); fine = noise(14, 700, 2000); mid = noise(15, 60, 400, 1.5)
    h = st * (.0014 + .0010 * rnd(i, 3)) + st2 * .0008 + fine * .00010 + mid * .00016
    c = rgb(.062, .060, .058) * (1 + .12 * fine)[..., None]; hue = rnd(i, 4)[..., None]; stone = mix(rgb(.20, .19, .175), mix(rgb(.30, .27, .23), rgb(.15, .15, .155), S(.4, .8, hue)), rnd(i, 5)[..., None]) * (1 + .10 * fine)[..., None]
    c = mix(c, stone, (st * .92)[..., None]); c = mix(c, rgb(.16, .15, .14) * (.6 + .8 * rnd(i2, 6))[..., None], (st2 * .8)[..., None])
    dust = S(-.2, 1.6, mid + noise(16, 6, 30, 1.) * .35) * (1 - st * .8); c = mix(c, rgb(.27, .215, .15), (dust * .26)[..., None])
    save("asphalt", 4, h, c, .93 - .17 * st + .03 * fine)
def asphalt_new():
    """Dense smooth asphalt. Black binder still covers most stones."""
    d, b, i = cells(21, 420, .95, .12); d2, b2, i2 = cells(22, 900, .95); fine = noise(23, 800, 2000); mid = noise(24, 30, 260, 1.4); show = S(.72, .92, rnd(i, 1) + .06 * noise(25, 5, 30, 1.)); st = S(.05, .3, b)
    h = st * .00055 * (.5 + .5 * rnd(i, 2)) + S(.05, .4, b2) * .00025 + fine * .00006 + mid * .00010
    c = rgb(.046, .046, .047) * (1 + .10 * fine + .06 * mid)[..., None]; c = mix(c, rgb(.13, .125, .118) * (.7 + .6 * rnd(i, 3))[..., None], (st * show * .8)[..., None]); save("asphalt_new", 4, h, c, .84 - .10 * st * show + .03 * fine + .04 * mid)
def concrete():
    fine = noise(31, 300, 1900, .3); mid = noise(32, 12, 120, 1.6); big = noise(33, 2, 10, 1.5); d, b, i = cells(34, 150, 1.); pit = (1 - S(.05, .16, d * (1.2 - .4 * rnd(i, 1)))) * (rnd(i, 2) > .72); d2, _, i2 = cells(35, 420, 1.); pit2 = (1 - S(.05, .22, d2)) * (rnd(i2, 3) > .8)
    grain = noise(36, 40, 900, 1, .06, 1); h = fine * .00012 + mid * .0005 - pit * .0028 - pit2 * .0010 + grain * .00012
    streak = S(.2, 2.2, noise(37, 3, 60, 1., .05, 1)); crack = np.abs(noise(38, 2, 22, 2.4)); cr = (1 - S(.002, .012, crack)) * S(.6, 1.2, noise(39, 2, 5, 1)); h -= cr * .0015
    c = mix(rgb(.40, .375, .335), rgb(.52, .49, .44), S(-2.6, 2.6, mid * .7 + big * .35)[..., None]) * (1 + .045 * fine + .03 * grain)[..., None]; c = c * (1 - .20 * streak - .45 * pit - .3 * pit2 - .4 * cr)[..., None]; save("concrete", 4, h, c, .86 + .05 * mid * .3 + .06 * pit)
def plaster():
    """Sand render with a light trowel texture, the common finish on Dubai villas and low blocks."""
    fine = noise(41, 500, 2000, .2); mid = noise(42, 60, 420, 1.); big = noise(43, 3, 24, 1.8); d, b, i = cells(44, 520, 1.); gr = 1 - S(.12, .42, d); tro = noise(45, 20, 300, 1.4, .35, 1.) * .5 + noise(46, 20, 300, 1.4, 1., .4) * .5
    h = fine * .00010 + mid * .00022 + gr * rnd(i, 1) * .0007 + tro * .00035 + big * .0009; run = S(.4, 2.4, noise(47, 4, 70, .9, .04, 1))
    c = mix(rgb(.56, .50, .41), rgb(.66, .60, .50), S(-1.8, 1.8, big * .7 + mid * .4 + tro * .3)[..., None]) * (1 + .035 * fine + .05 * gr)[..., None] * (1 - .14 * run)[..., None]; save("plaster", 4, h, c, .90 + .02 * fine)
def pavers():
    """200 by 100 mm interlock in a 90 degree herringbone. 3.2 m tile."""
    n = 32; x = (np.arange(N, dtype=F) + .5) * n / N; X, Y = np.meshgrid(x, x); ix, iy = X.astype(int), Y.astype(int); k = (ix + iy) % 4; fx, fy = X - ix, Y - iy
    # k 0,1: brick lies along x. k 2,3: brick stands along y.
    k = (ix - iy) % 4; hor = k < 2; U = np.where(hor, np.where(k == 0, fx, fx + 1), fx); V = np.where(hor, fy, np.where(k == 3, fy, fy + 1)); w = np.where(hor, 2., 1.); hh = np.where(hor, 1., 2.)
    ax = np.where(hor, np.where(k == 0, ix, ix - 1), ix) % n; ay = np.where(hor, iy, np.where(k == 3, iy, iy - 1)) % n; ids = (ay * n + ax) * 2 + hor
    q = np.minimum(np.minimum(U, w - U), np.minimum(V, hh - V)).astype(F); q += noise(51, 200, 900, 1) * .004; body = S(.018, .075, q); fine = noise(52, 700, 2000); d, b, i = cells(53, 620, 1.); grit = S(.06, .3, b); tilt = (rnd(ids, 1) - .5) * (U - w / 2).astype(F) * .0016 + (rnd(ids, 2) - .5) * (V - hh / 2).astype(F) * .0016
    h = body * .0045 + tilt * body + (rnd(ids, 3) - .5) * .0012 * body + grit * .0003 * body + fine * .00012; t = rnd(ids, 4)[..., None]; stain = noise(54, 3, 30, 1.6)
    c = mix(rgb(.37, .285, .215), mix(rgb(.45, .37, .285), rgb(.30, .235, .185), S(.6, .9, t)), S(.15, .7, t)); c = c * (.92 + .16 * rnd(ids, 5))[..., None] * (1 + .07 * fine + .10 * (rnd(i, 6) - .5))[..., None]; c = mix(rgb(.30, .245, .175) * (1 + .1 * fine)[..., None], c, body[..., None]) * (1 - .07 * np.clip(stain, -1.5, 2))[..., None]; save("pavers", 3.2, h, c, .86 + .06 * (1 - body), nk=.9)
def kerb():
    """Road paint over cast kerb concrete, chipped and scuffed. The shader picks black, yellow or white per 1 m block. Brightness 1 is fresh paint."""
    fine = noise(61, 400, 1900, .3); mid = noise(62, 12, 140, 1.4); big = noise(63, 2, 12, 1.4); chip = S(1.85, 2.15, mid + .35 * big + .12 * fine); d, _, i = cells(64, 170, 1.); pit = (1 - S(.06, .2, d)) * (rnd(i, 1) > .7); scuff = S(1.2, 2.4, noise(65, 6, 200, 1, 1, .06))
    h = (1 - chip) * .0009 + fine * .00009 + mid * .0003 - pit * .0016; g = (.80 + .02 * fine) * (1 - .16 * S(-.5, 2, big) - .45 * scuff - .35 * pit); c = mix(g[..., None] * rgb(1, .99, .96), rgb(.36, .335, .29) * (1 + .08 * fine)[..., None], (chip * .9)[..., None]); save("kerb", 2, h, c, mix(.55 + .05 * fine, .9, chip))
def sand():
    """Fine dune sand with wind ripples about 11 cm apart. 6 m tile."""
    y, x = np.meshgrid(np.arange(N, dtype=F) / N, np.arange(N, dtype=F) / N, indexing="ij"); w1 = noise(71, 1, 6, 2.2); w2 = noise(72, 5, 26, 2.); ph = (x * 14 + y * 52) + w1 * .85 + w2 * .22; t = ph - np.floor(ph); rip = np.where(t < .68, t / .68, (1 - t) / .32).astype(F); rip = blur(S(0, 1, rip), 5); amp = S(-1.7, .9, noise(73, 1, 7, 1.6)) * .85 + .15
    fine = noise(74, 900, 2040); grain = noise(75, 200, 1200, .5); d, b, i = cells(76, 260, 1.); peb = (1 - S(.10, .22, d)) * (rnd(i, 1) > .965); big = noise(77, 1, 8, 1.8)
    h = rip * amp * .0068 + big * .006 + fine * .00010 + grain * .00012 + peb * .0022; c = mix(rgb(.335, .262, .185), rgb(.405, .325, .235), (rip * amp * .7 + .15)[..., None]) * (1 + .07 * fine + .05 * grain + .03 * big)[..., None]; c = mix(c, rgb(.30, .26, .21) * (.6 + .8 * rnd(i, 2))[..., None], (peb * .8)[..., None]); save("sand", 6, h, c, .95 + .02 * fine, nk=1.1)
def grass():
    """Watered Bermuda turf, 2.4 m tile. Blades are drawn from low to high so new ones cover old ones."""
    r = np.random.default_rng(81); k = N / 4096; n = 260000; im = Image.new("I;16", (N, N)); hd = Image.new("L", (N, N), 0); cd = Image.new("RGB", (N, N), (46, 44, 24)); D, C = ImageDraw.Draw(hd), ImageDraw.Draw(cd); x, y = r.random((2, n)) * N; a = r.random(n) * 6.2832; L = (26 + 46 * r.random(n)) * k; w = np.maximum(1, np.round((2.2 + 2.6 * r.random(n)) * k)).astype(int); lv = np.linspace(.12, 1, n); dry = r.random(n); g = r.random(n)
    lo, hi = np.array([38, 50, 22.]), np.array([122, 138, 76.]); col = lo + (hi - lo) * (lv ** 1.3 * (.62 + .38 * g))[:, None]; col = np.where((dry > .93)[:, None], np.array([158, 144, 92.]) * (.45 + .55 * lv)[:, None], col).astype(int)
    for j in range(n):
        ex, ey = x[j] + np.cos(a[j]) * L[j], y[j] + np.sin(a[j]) * L[j]
        for ox in ((0, -N, N) if min(x[j], ex) < 9 or max(x[j], ex) > N - 9 else (0,)):
            for oy in ((0, -N, N) if min(y[j], ey) < 9 or max(y[j], ey) > N - 9 else (0,)): q = (x[j] + ox, y[j] + oy, ex + ox, ey + oy); D.line(q, fill=int(lv[j] * 255), width=int(w[j])); C.line(q, fill=tuple(col[j]), width=int(w[j]))
    v = np.asarray(hd, F) / 255; c = np.asarray(cd, F) / 255; c = np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); pat = noise(82, 2, 14, 1.4)[..., None]; c = c * (1 + .10 * pat); save("grass", 2.4, blur(v, 1.2) * .012, c, .88 - .08 * v, nk=.55)
def metal():
    """Ribbed steel cladding, 200 mm pitch, powder coated and dusty. 2 m tile."""
    x = np.arange(N, dtype=F) / N * 10; t = np.broadcast_to(np.abs(x - np.floor(x) - .5) * 2, (N, N)); rib = S(.52, .70, t); fine = noise(91, 500, 2000, .4); dust = S(-.6, 2, noise(92, 3, 90, 1., .06, 1) + rib * -.5); oil = noise(93, 2, 9, 2.); u = np.arange(N, dtype=F) / N; bolt = np.zeros((N, N), F)
    for by in (.25, .75):
        for bx in range(10): d = np.hypot((u - (bx + .5) / 10)[None], (u - by)[:, None]) * 2; bolt = np.maximum(bolt, 1 - S(.006, .0095, d))
    h = rib * .028 + oil * .0006 + fine * .00002 + bolt * .004; c = rgb(.56, .555, .54) * (1 + .015 * fine)[..., None]; c = mix(c, rgb(.44, .37, .28), (dust * .30)[..., None]) * (1 - .25 * bolt)[..., None]; save("metal", 2, h, c, .42 + .30 * dust + .02 * fine, .0, nk=.55)
def glass():
    """Curtain-wall glass detail: roller wave, dust and wash streaks. Colour is a multiplier near 1. 3 m tile."""
    wave = noise(101, 1, 7, 2.6, 1, 1.8); fine = noise(102, 300, 1800, .4); st = S(.3, 2.3, noise(103, 6, 180, .8, .03, 1)); d, _, i = cells(104, 240, 1.); spot = (1 - S(.05, .24, d)) * (rnd(i, 1) > .7); dust = np.clip(.30 * st + .35 * spot + .10 * S(-1, 2, noise(105, 3, 50, 1.4)), 0, 1); c = mix(rgb(.86, .88, .88), rgb(.80, .73, .62), dust[..., None]); save("glass", 3, wave * .0016 + fine * .000004, c * (1 + .01 * fine)[..., None], .05 + .34 * dust, ao_k=0, nk=1.)
def water():
    """Wind sea for the creek and the marina. 16 m tile, sum of directional waves."""
    r = np.random.default_rng(7); f = sf.rfft2(r.standard_normal((N, N), dtype=F), workers=2); ky = sf.fftfreq(N, 1 / N).astype(F)[:, None]; kx = sf.rfftfreq(N, 1 / N).astype(F)[None]; k = np.hypot(kx, ky); k[0, 0] = 1; cs = (kx * .86 + ky * .5) / k; f *= np.exp(-(3.2 / k) ** 2) * k ** -2.35 * np.exp(-(k / 620) ** 2) * (.18 + .82 * np.abs(cs) ** 2.2); f[0, 0] = 0; a = sf.irfft2(f, s=(N, N), workers=2).astype(F); a /= a.std(); a = a + .22 * a * np.abs(a); c = np.repeat(S(1.6, 3.2, a)[..., None], 3, 2); save("water", 16, a * .062, c, .06 + .05 * S(1.5, 3, a), ao_k=0)

SETS = [asphalt, asphalt_new, concrete, plaster, pavers, kerb, sand, grass, metal, glass, water]
if __name__ == "__main__":
    want = sys.argv[3:]
    for s in SETS:
        if not want or s.__name__ in want: s()
