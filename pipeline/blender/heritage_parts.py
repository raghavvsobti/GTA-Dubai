"""Relief for the old quarters: coral stone, gypsum screens, teak windows and doors, a roller shutter, lanterns and the goods of the souks. Built as shapes, no photos.

  python pipeline/blender/heritage_parts.py <outDir> [name ...]     one <name>.npz with a and b
  python pipeline/blender/heritage_parts.py --pack <outDir> <pngDir> <size>

Each cell becomes two layers of 1024 by 1024 (rows from the top): colour as square root and height, then normal to the right, normal up, roughness, shade.
Height: .5 is the wall, 0 lies 25 cm behind it (50 cm for goods). Roughness says what a surface is: under .12 glass, .50 to .72 timber that takes the tint of the house, over .72 gypsum or stone, a factor around .5 that takes the paint.
CELLS is the order of the layers, the same order stands in src/render/heritage.ts. Goods hold their own lamp light.
"""
import os, sys
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from facade_kit import *

# name: width and height in metres, 1 tiles, 2 shows goods with their own light
CELLS = dict(coral=(2.56, 2.56, 1), star=(.84, .84, 1), leaf=(.72, .72, 1), mash=(.92, .92, 1), boards=(1.52, 2.6, 1), win=(1.12, 1.5, 0), closed=(1.12, 1.5, 0), tall=(1.9, 2.35, 0), small=(.72, .65, 0), door=(1.7, 2.75, 0), plank=(1.5, 2.5, 0), shutter=(2.74, 3.05, 0), lamp=(.24, .38, 0),
             spice=(2.6, 2.7, 2), dates=(2.6, 2.7, 2), lamps=(2.6, 2.7, 2), brass=(2.6, 2.7, 2), plates=(2.6, 2.7, 2), cloth=(2.6, 2.7, 2), gold=(1.5, 2.53, 2), perfume=(1.5, 2.53, 2))
N = 1024; TEAK, DARK, IRON, BRASS, GOLD, PAPER = 0x5a3a24, 0x3c2616, 0x2b2b2c, 0xb08a42, 0xd9a93f, 0xefe8d8
V_, H_ = .58, .64  # roughness of timber: grain upright, grain across


def noise(n, period, seed, oct=5, sx=1., sy=1.):
    """Tiling noise from random waves, 0 to 1. sx and sy stretch it."""
    r = np.random.default_rng(seed); fx, fy = np.meshgrid(np.fft.fftfreq(n) * n * sx, np.fft.fftfreq(n) * n * sy); q = np.hypot(fx, fy); a = np.where((q > .5) & (q < period * 2 ** oct), 1 / np.maximum(q, period) ** 1.7, 0); x = np.fft.ifft2(a * np.exp(2j * pi * r.random((n, n)))).real; x = (x - x.mean()) / x.std(); return np.clip(.5 + x * .2, 0, 1).astype(F)


def slope(h, w, hh):
    """Normals of a height field in metres that tiles."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * N / (2 * w); gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * N / (2 * hh); k = 1 / np.sqrt(1 + gx * gx + gy * gy); return .5 - .5 * gx * k, .5 - .5 * gy * k


def blur(a, s):
    f = np.fft.fftfreq(N) * N; g = np.exp(-2 * (pi * s / N) ** 2 * (f[:, None] ** 2 + f[None] ** 2)); return np.fft.ifft2(np.fft.fft2(a) * g).real.astype(F)


# ---------------------------------------------------------------- patterns that are pure height fields
def coral():
    """Rows of rough coral stones in wide gypsum mortar."""
    W = 2.56; r = np.random.default_rng(5); y, x = np.mgrid[0:N, 0:N] / N * W; rows = 13; best = np.full((N, N), 9., F); idn = np.zeros((N, N), int); S = []; wob = (noise(N, 7, 8, 4) - .5) * .11; wob2 = (noise(N, 7, 9, 4) - .5) * .11
    for j in range(rows):
        u = r.uniform(0, .3); n = r.integers(7, 10); w = r.uniform(.7, 1.3, n); w *= W / w.sum()
        for i in range(n): S.append((u + w[i] / 2, (j + .5) * W / rows + r.uniform(-.02, .02), w[i] * .5, W / rows * r.uniform(.42, .56))); u += w[i]
    for k, (cx, cy, a, b) in enumerate(S):
        dx = (x + wob - cx + W / 2) % W - W / 2; dy = (y + wob2 - cy + W / 2) % W - W / 2; m = (np.abs(dx) < a * 1.5) & (np.abs(dy) < b * 1.8); d = np.full((N, N), 9., F); d[m] = ((np.abs(dx[m]) / a) ** 2.6 + (np.abs(dy[m]) / b) ** 2.6) ** (1 / 2.6); idn = np.where(d < best, k, idn); best = np.minimum(best, d)
    tone = r.random(len(S))[idn]; lift = r.uniform(-.008, .010, len(S))[idn]; edge = np.clip((.90 - best) / .22, 0, 1); edge = edge * edge * (3 - 2 * edge); rough = noise(N, 22, 11, 4); fine = noise(N, 90, 12, 3); pore = np.clip((noise(N, 60, 13, 3) - .60) * 9, 0, 1) * edge * (r.random(len(S))[idn] > .35); lob = np.sin(x * 90 + 14 * noise(N, 9, 14)) * np.sin(y * 90 + 14 * noise(N, 9, 15)) * (r.random(len(S))[idn] > .6)
    h = edge * (.020 + lift + .012 * (rough - .5) * 2 + .003 * lob) - pore * .008 + (fine - .5) * .004 + (1 - edge) * (noise(N, 12, 16) - .5) * .010; nx, ny = slope(h, W, W); low = blur(h, 14); ao = np.clip(1 - (low - h) * 26, .35, 1) * (1 - .35 * pore); warm = r.random(len(S))[idn]
    c = np.stack([.5 * (1 + .10 * (warm - .5)), .5 * np.ones_like(h), .5 * (1 - .16 * (warm - .5))], 2) * (edge * (.70 + .42 * tone) + (1 - edge) * 1.06)[..., None] * (.80 + .40 * rough)[..., None] * (1 - .30 * pore)[..., None]; return c, h, np.stack([nx, ny, np.full_like(h, .95), ao], 2)


def screen(d, w, thick=.10, bev=.006, seed=3):
    """Gypsum screen from a distance field in metres, below 0 is solid."""
    solid = d < 0; e = np.clip(-d / bev, 0, 1); front = np.sqrt(1 - (1 - e) ** 2) * bev - bev; groove = np.clip(1 - np.abs(-d - .016) / .003, 0, 1) * solid; h = np.where(solid, front + (noise(N, 30, seed, 4) - .5) * .0014 - groove * .003, -thick); nx, ny = slope(np.where(solid, h, -bev), w, w); dist = blur(solid.astype(F), 9)
    ao = np.where(solid, .72 + .28 * e - .22 * groove, np.clip(.16 + .20 * (1 - dist), 0, 1)); c = np.where(solid, .5 * (.93 + .14 * noise(N, 5, seed + 1)), .20)[..., None] * np.ones(3, F); return c, h, np.stack([nx, ny, np.full_like(h, .92), ao], 2)
def star():
    """Eight pointed stars: a square over a turned square, open in the middle, with bars between them."""
    W = .84; y, x = np.mgrid[0:N, 0:N] / N * W; q = W / 4; d = np.full((N, N), 9., F)
    for ox in (0, 1):
        u, v = (x + ox * q) % (2 * q) - q, (y + ox * q) % (2 * q) - q; a, b = np.abs(u), np.abs(v); s = np.minimum(np.maximum(a, b), (a + b) / math.sqrt(2)); d = np.minimum(d, np.abs(s - q * .62) - .017); d = np.minimum(d, np.maximum(np.abs(a - b) / math.sqrt(2) - .015, q * .62 - s))
    return screen(d, W)
def leaf():
    """Overlapping circles: four petals round a diamond."""
    W = .72; y, x = np.mgrid[0:N, 0:N] / N * W; q = W / 4; d = np.full((N, N), 9., F)
    for i in range(-1, 6):
        for j in range(-1, 6): d = np.minimum(d, np.abs(np.hypot(x - i * q, y - j * q) - q * .72) - .015)
    return screen(d, W, seed=6)


# ---------------------------------------------------------------- timber
class Cell(Mesh):
    def bar(self, x0, x1, z0, z1, y0, y1, col, rough=.42, metal=0., light=0.): self.box((x0 + x1) / 2, (y0 + y1) / 2, z0, x1 - x0, y1 - y0, z1 - z0, col, rough, metal, light)
    def up(self, x, z0, z1, w, y0, y1, k=1.): self.bar(x - w / 2, x + w / 2, z0, z1, y0, y1, lin(TEAK) * k, V_)
    def lie(self, x0, x1, z, h, y0, y1, k=1.): self.bar(x0, x1, z - h / 2, z + h / 2, y0, y1, lin(TEAK) * k, H_)
    def frame(self, x0, x1, z0, z1, t, y0, y1, k=1.): self.up(x0 + t / 2, z0, z1, t, y0, y1, k); self.up(x1 - t / 2, z0, z1, t, y0, y1, k); self.lie(x0 + t, x1 - t, z0 + t / 2, t, y0 + .001, y1, k * .95); self.lie(x0 + t, x1 - t, z1 - t / 2, t, y0 + .001, y1, k * .95)
    def glass(self, x0, x1, z0, z1, y, col=0x1c2326): self.add([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], col, .03)
    def back(self, w, h, y, col=0x0c0a08): self.add([(-w, y, -.1), (w, y, -.1), (w, y, h + .1), (-w, y, h + .1)], [(0, 1, 2, 3)], col, .4)
    def stud(self, x, z, y, r=.014, col=BRASS): self.lathe(x, y, z, [(r, 0), (r * .92, -r * .4), (r * .55, -r * .8), (.001, -r)], col, 10, .35, .6, axis='y')
    def iron(self, x, z0, z1, y, r=.007): self.cyl(x, y, z0, r, z1 - z0, IRON, 8, rough=.45, metal=.4)
    def rose(self, x, z, y, r, k=1.05, n=8):
        """Carved flower of n petals."""
        for i in range(n): a = 2 * pi * i / n; self.lathe(x + math.cos(a) * r * .60, y, z + math.sin(a) * r * .60, [(r * .27, 0), (r * .24, -.006), (r * .12, -.010), (.001, -.011)], lin(TEAK) * k, 10, H_, axis='y')
        self.lathe(x, y, z, [(r * .30, 0), (r * .26, -.009), (.001, -.016)], lin(TEAK) * k * 1.1, 12, H_, axis='y'); self.lathe(x, y, z, [(r * 1.02, 0), (r * 1.0, -.007), (r * .92, -.007), (r * .90, 0)], lin(TEAK) * k * .9, 28, H_, axis='y')


def win(m):
    """Teak casement of two leaves with small panes, upright iron bars in front."""
    W, H = 1.12, 1.5; m.back(W, H, .12); m.frame(-W / 2, W / 2, 0, H, .065, -.012, .11); m.frame(-W / 2 + .065, W / 2 - .065, .065, H - .065, .012, .01, .10, .7)
    for s in (-1, 1):
        a, b = (-W / 2 + .072, -.004) if s < 0 else (.004, W / 2 - .072); m.frame(a, b, .072, H - .072, .052, .035, .075, 1.12); m.glass(a + .05, b - .05, .12, H - .12, .062)
        for z in np.linspace(.072, H - .072, 5)[1:-1]: m.lie(a + .05, b - .05, z, .022, .042, .07, 1.1)
        m.up((a + b) / 2, .12, H - .12, .020, .044, .07, 1.1); m.box(s * .045, .026, H * .48, .012, .012, .09, BRASS, .35, .6)
    m.up(0, .072, H - .072, .03, .022, .05, 1.2)
    for x in np.linspace(-W / 2 + .13, W / 2 - .13, 8): m.iron(x, .02, H - .02, -.004)
    for z in (H * .33, H * .67): m.bar(-W / 2 + .06, W / 2 - .06, z - .012, z + .012, -.008, .000, IRON, .45, .4)
def closed(m):
    """The same window with its plank shutters shut."""
    W, H = 1.12, 1.5; m.back(W, H, .12); m.frame(-W / 2, W / 2, 0, H, .065, -.012, .11)
    for s in (-1, 1):
        a, b = (-W / 2 + .070, -.004) if s < 0 else (.004, W / 2 - .070); n = 4; q = (b - a) / n
        for i in range(n): m.up(a + (i + .5) * q, .072, H - .072, q - .005, .020 + m.r.uniform(0, .004), .06, m.r.uniform(.85, 1.2))
        for z in (.26, .76, 1.26): m.lie(a + .01, b - .01, z, .075, -.004, .03, 1.1); [m.stud(x, z, -.004, .010, IRON) for x in np.linspace(a + .05, b - .05, 4)]
    m.up(0, .072, H - .072, .035, .002, .05, 1.2); m.lathe(.05, -.008, .77, [(.030, -.004), (.036, 0), (.030, .004)], IRON, 18, .4, .5, axis='y'); m.bar(-.16, .10, .755, .785, -.016, -.006, IRON, .45, .4)
def tall(m):
    """Tall window with a fan of coloured glass under its arch."""
    W, H, zc = 1.9, 2.35, 1.42; m.back(W, H, .14); n = 28; R = W / 2; k = H - zc; A = [(-R * math.cos(t), zc + k * math.sin(t)) for t in np.linspace(0, pi, n + 1)]; w = n + 1
    arc = lambda f, g, y0, y1, c: m.add([(x * e, y, zc + (z - zc) * e) for y in (y0, y1) for e in (f, g) for x, z in A], [q for i in range(n) for q in ((i, i + 1, i + w + 1, i + w), (i + 2 * w, i + 1 + 2 * w, i + 1, i), (i + w, i + w + 1, i + w + 1 + 2 * w, i + w + 2 * w))], c, H_)
    arc(1.0, .92, -.01, .12, lin(TEAK)); arc(.62, .57, .03, .12, lin(TEAK) * 1.1); arc(.24, .001, .03, .10, lin(TEAK) * 1.15); hue = (0xb02a1c, 0x1f5fa0, 0xd69a1e, 0x1f7a4a, 0xb8561a)
    for i in range(9):
        t = pi * (i + .5) / 9
        for f, g, c in ((.57, .24, hue[i % 5]), (.92, .62, hue[(i + 2) % 5])): m.add([(math.cos(t + s * pi / 18) * R * q, .075, zc + math.sin(t + s * pi / 18) * k * q) for q, s in ((g, -1), (f, -1), (f, 0), (f, 1), (g, 1))], [(0, 1, 2, 3, 4)], c, .05)
        t = pi * i / 9; i and m.tube([(math.cos(t) * R * q, .05, zc + math.sin(t) * k * q) for q in (.2, .95)], .016, lin(TEAK) * 1.1, 6, rough=H_)
    m.lie(-R, R, zc, .075, -.012, .12); m.up(-R + .035, 0, zc, .07, -.01, .12); m.up(R - .035, 0, zc, .07, -.01, .12); m.lie(-R, R, .035, .07, -.01, .12)
    for j in range(4):
        a, b = -R + .075 + j * (W - .15) / 4, -R + .075 + (j + 1) * (W - .15) / 4; m.frame(a + .003, b - .003, .075, zc - .04, .048, .03, .075, 1.1); m.glass(a + .045, b - .045, .42, zc - .08, .06); m.bar(a + .05, b - .05, .12, .40, .045, .07, lin(TEAK) * .92, V_); m.bar(a + .09, b - .09, .16, .36, .034, .05, lin(TEAK) * 1.12, V_); [m.lie(a + .045, b - .045, z, .02, .036, .066, 1.1) for z in (.42, .74, 1.05)]; m.up((a + b) / 2, .42, zc - .08, .018, .038, .066, 1.1)
    for x in np.linspace(-R + .12, R - .12, 13): m.iron(x, .42, zc - .03, .004)
def small(m):
    W, H = .72, .65; m.back(W, H, .12); m.frame(-W / 2, W / 2, 0, H, .05, -.012, .10); m.glass(-W / 2 + .05, W / 2 - .05, .05, H - .05, .075); m.up(0, .05, H - .05, .035, .035, .07, 1.1); m.lie(-W / 2 + .05, W / 2 - .05, H / 2, .03, .037, .07, 1.1)
    for x in np.linspace(-W / 2 + .10, W / 2 - .10, 6): m.iron(x, .01, H - .01, -.002)
    for z in (.17, .48): m.bar(-W / 2 + .04, W / 2 - .04, z - .009, z + .009, -.008, .002, IRON, .45, .4)
def door(m):
    """Carved teak door of a merchant's house: two leaves, rows of brass studs, a carved post in the middle, a small door in the left leaf."""
    W, H = 1.7, 2.75; m.back(W, H, .10); m.frame(-W / 2, W / 2, -.1, H, .10, -.045, .09, .9); m.lie(-W / 2 + .1, W / 2 - .1, H - .24, .26, -.030, .09, 1.05); top = H - .39
    for i in range(9): m.rose(-W / 2 + .19 + i * .165, H - .24, -.030, .060, 1.15)
    for s in (-1, 1):
        a, b = (-W / 2 + .105, -.045) if s < 0 else (.045, W / 2 - .105); n = 4; q = (b - a) / n
        for i in range(n): m.up(a + (i + .5) * q, .01, top, q - .004, .022 + m.r.uniform(0, .003), .08, m.r.uniform(.85, 1.15))
        for z in (.14, .60, 1.06, 1.52, 1.98, top - .08): m.lie(a, b, z, .105, -.006, .04, 1.08); [m.stud(x, z, -.006, .019) for x in np.linspace(a + .06, b - .06, 6)]
        for z in (.37, .83, 1.29, 1.75, 2.17): h = .115 if z < 2 else .07; m.bar(a + .06, b - .06, z - h, z + h, .008, .04, lin(TEAK) * .95, H_); m.rose((a + b) / 2, z, .008, h * .86, 1.12); [m.rose((a + b) / 2 + e * .20, z, .008, h * .50, 1.05, 6) for e in (-1, 1)]
    m.up(0, 0, top, .10, -.040, .05, 1.1); [m.rose(0, .10 + i * .135, -.040, .042, 1.25, 6) for i in range(17)]
    for s in (-1, 1): x = s * .17; m.lathe(x, -.012, 1.06, [(.045, 0), (.040, -.012), (.018, -.020), (.001, -.022)], BRASS, 16, .3, .7, axis='y'); m.tube([(x + .045 * math.sin(t), -.030 - .008 * math.sin(t / 2), 1.02 - .045 + .045 * math.cos(t)) for t in np.linspace(0, 2 * pi, 17)], .007, BRASS, 6, rough=.3, metal=.7)
    x0, x1, z0, z1 = -W / 2 + .16, -.10, .02, 1.60; [m.bar(a, b, c, d, -.008, -.0055, 0x120c08, .8) for a, b, c, d in ((x0, x0 + .008, z0, z1), (x1 - .008, x1, z0, z1), (x0, x1, z1 - .008, z1))]; [m.bar(x0 - .05, x0 + .20, z - .018, z + .018, -.016, -.006, IRON, .45, .4) for z in (.40, 1.29)]
def plank(m):
    W, H = 1.5, 2.5; m.back(W, H, .10); m.frame(-W / 2, W / 2, -.1, H, .09, -.02, .09, .9); n = 9; q = (W - .19) / n
    for i in range(n): m.up(-W / 2 + .095 + (i + .5) * q, .01, H - .09, q - .005, .022 + m.r.uniform(0, .005), .08, m.r.uniform(.78, 1.22))
    for z in (.30, .95, 1.60, 2.22): m.lie(-W / 2 + .10, W / 2 - .10, z, .10, -.004, .04, 1.05); [m.stud(x, z + e, -.004, .013, IRON) for x in np.linspace(-W / 2 + .16, W / 2 - .16, 9) for e in (-.022, .022)]
    m.bar(.18, .52, 1.22, 1.26, -.016, -.004, IRON, .45, .5); m.box(.40, -.03, 1.13, .07, .03, .08, BRASS, .35, .6); m.tube([(.40 + .024 * math.cos(t), -.03, 1.21 + .03 * math.sin(t)) for t in np.linspace(0, pi, 9)], .006, 0xc4c8ca, 6, rough=.3, metal=.7)
def shutter(m):
    """Roller shutter: curved slats, guide rails, bottom bar with locks, a switch box."""
    W, H = 2.74, 3.05; q = .082; c = lin(0x9b9d99); m.back(W, H, .04); g = lin(0x85878a); Q = [(0, .030), (.006, .016), (.018, .006), (.034, .001), (.050, .002), (.064, .010), (.074, .022), (.082, .030)]
    for k in range(int(H / q) + 1):
        z = .10 + k * q; d = m.r.uniform(-.0015, .0015); t = m.r.uniform(.94, 1.05)
        for (a, ya), (b, yb) in zip(Q, Q[1:]): m.add([(-W / 2, ya + d, z + a), (W / 2, ya + d, z + a), (W / 2, yb + d, z + b), (-W / 2, yb + d, z + b)], [(0, 1, 2, 3)], c * t * (1 if yb < .029 and ya < .029 else .45), .42, .55)
    for s in (-1, 1): x = s * (W / 2 - .045); m.bar(x - .045, x + .045, 0, H, -.045, .05, g, .4, .6); m.bar(x - s * .045 - .006, x - s * .045 + .006, 0, H, -.052, .0, g * 1.1, .4, .6); [m.cyl(x, -.052, z, .009, .008, IRON, 8, axis='y', rough=.4, metal=.5) for z in np.arange(.25, H, .52)]
    m.bar(-W / 2 + .09, W / 2 - .09, .005, .10, -.010, .04, g * 1.05, .4, .6); m.bar(-W / 2 + .09, W / 2 - .09, .085, .10, -.022, .04, g * .9, .4, .6); m.bar(-W / 2 + .09, W / 2 - .09, 0, .006, -.012, .04, 0x141414, .8)
    for s in (-1, 1): m.box(s * .55, -.018, .02, .16, .03, .06, g * .85, .4, .6); m.box(s * .55, -.045, .025, .055, .03, .055, BRASS, .3, .7); m.tube([(s * .55 + .018 * math.cos(t), -.045, .08 + .022 * math.sin(t)) for t in np.linspace(0, pi, 9)], .005, 0xd0d4d6, 6, rough=.25, metal=.8)
    x = W / 2 - .045; m.box(x, -.075, 1.12, .085, .06, .15, 0xb9b6ab, .49); [m.cyl(x, -.113, z, .012, .010, c_, 12, axis='y', rough=.4) for z, c_ in ((1.225, 0x2f8a3c), (1.190, 0x22252a), (1.155, 0xb02a1c))]; m.cyl(x, -.05, 1.27, .008, H - 1.27, 0xb9b6ab, 8, rough=.49)
def mash(m):
    """Turned teak balls and spindles."""
    W = .92; q = W / 8; m.back(W, W, .10, 0x0a0806); prof = [(.009, .02), (.013, .030), (.008, .036), (.015, q / 2), (.008, q - .036), (.013, q - .030), (.009, q - .02)]
    for i in range(-1, 9):
        for j in range(-1, 9):
            x, z = -W / 2 + (i + .5) * q, (j + .5) * q; k = 1 + .15 * math.sin(i % 8 * 2.4 + j % 8 * 5.1); m.ball(x, .0, z, .026, lin(TEAK) * k, 14, rough=V_); [m.lathe(x, .0, z, prof, lin(TEAK) * k * .95, 8, V_, axis=ax) for ax in 'zx']; m.box(x + q / 2, .004, z + q / 2 - .020, .040, .012, .040, lin(TEAK) * .85, V_)
def boards(m):
    """Sawn planks side by side, nailed."""
    W, H = 1.52, 2.6; n = 8; q = W / n; m.back(W, H, .03, 0x0c0906)
    for i in range(-1, n + 1): k = np.random.default_rng(i % n + 40); m.up(-W / 2 + (i + .5) * q, -.1, H + .1, q - k.uniform(.004, .012), k.uniform(-.004, .006), .03, k.uniform(.72, 1.28)); [m.stud(-W / 2 + (i + .5) * q + e * q * .28, z, -.002, .006, IRON) for z in (.18, .22, 1.48, 1.52) for e in (-1, 1)]
def lamp(m):
    """One side of a hanging lantern: black frame, panes, a bulb behind."""
    W, H = .24, .38; m.back(W, H, .10, 0xd89a50); m.frame(-W / 2, W / 2, 0, H, .022, -.004, .05); m.ball(0, .05, .19, .040, 0xfff0c8, 14, 1.3, rough=.05)
    for a, b, c, d in ((-.006, .006, .02, H - .02), (-W / 2, W / 2, .120, .130), (-W / 2, W / 2, .255, .265)): m.bar(a, b, c, d, .0, .02, IRON, .45, .5)
    for s in (-1, 1): m.tube([(s * .055 + .040 * math.cos(t), .006, .32 + .035 * math.sin(t)) for t in np.linspace(0, 2 * pi, 17)], .004, IRON, 6, rough=.45, metal=.5)
    for i in range(len(m.c)):
        if m.m[i][0] in (V_, H_): m.c[i] = tuple(lin(IRON)); m.m[i] = (.45, .5, 0.)
        elif m.m[i][0] == .4 and m.c[i][0] > .4: m.m[i] = (.05, 0., 0.)


# ---------------------------------------------------------------- goods
def shop(m, W, H, back=0x6a4a30, D=.46):
    m.bar(-W / 2 - .1, W / 2 + .1, -.1, H + .1, D, D + .04, lin(back), .6); m.bar(-W / 2 - .1, W / 2 + .1, -.1, .0, -.02, D, lin(TEAK) * .8, .6); [m.bar(s * W / 2 - .02, s * W / 2 + .02, 0, H, .0, D, lin(TEAK) * .9, .6) for s in (-1, 1)]; m.bar(-W / 2, W / 2, H - .02, H + .1, 0, D, lin(back) * .6, .6)
def shelf(m, z, W, y0=.10, D=.46, t=.028): m.bar(-W / 2, W / 2, z - t, z, y0, D, lin(TEAK) * 1.5, .5); m.bar(-W / 2 + .05, W / 2 - .05, z - t - .010, z - t, y0 + .02, y0 + .035, (1, .80, .52), .4, 0, 1.1)
def heap(m, x, y, z, r, h, col, grain, n=150, sq=.6):
    """A cone of grains on a solid core."""
    m.lathe(x, y, z, [(r, 0), (r * .86, h * .28), (r * .5, h * .68), (.004, h * .98)], lin(col) * .8, 20, .9); R = m.r
    for _ in range(n): t = R.random() ** .5; a = R.uniform(0, 2 * pi); hz = h * (1 - t) * (1 + .15 * math.sin(3 * t)); m.ball(x + math.cos(a) * r * t * .97, y + math.sin(a) * r * t * .97, z + hz, grain * R.uniform(.7, 1.25), lin(col) * R.uniform(.62, 1.35), 6, sq, rough=.8)
def sack(m, x, y, z, r, h, col, grain, n):
    J = 0xa88a5a; m.lathe(x, y, z, [(r * .86, 0), (r * 1.03, h * .25), (r * 1.02, h * .7), (r * .94, h * .94)], J, 24, .95); m.lathe(x, y, z, [(r * .94, h * .90), (r * 1.05, h * .93), (r * 1.06, h * 1.0), (r * .95, h * 1.03)], lin(J) * 1.2, 24, .95); heap(m, x, y, z + h * .95, r * .93, r * .55, col, grain, n)
def card(m, x, y, z): m.box(x, y, z, .11, .004, .075, 0xf4efe2, .6, tilt=-14); m.box(x, y - .004, z + .040, .085, .003, .012, 0x20242a, .6, tilt=-14); m.box(x, y - .002, z + .016, .06, .003, .016, 0xa8261c, .6, tilt=-14)
def jar(m, x, y, z, r, h, col, grain=.010, n=70):
    m.cyl(x, y, z + .006, r * .92, h * .82, lin(col) * .55, 18, rough=.12); R = m.r
    for _ in range(n): a = R.uniform(pi, 2 * pi); m.ball(x + math.cos(a) * r * .93, y + math.sin(a) * r * .93, z + .015 + R.random() * h * .78, grain * R.uniform(.7, 1.2), lin(col) * R.uniform(.7, 1.4), 6, .8, rough=.3)
    m.lathe(x, y, z + h * .84, [(r * .95, 0), (r * .80, h * .05), (r * .86, h * .06), (r * .86, h * .14), (r * .2, h * .16)], 0xb8923e, 18, .3, .7); m.box(x, y - r * .97, z + h * .30, r * .9, .004, h * .26, PAPER, .6); m.box(x, y - r * .99, z + h * .42, r * .6, .004, h * .05, 0x3a2a1c, .6)


def spice(m):
    W, H = 2.6, 2.7; shop(m, W, H); C = [(0xd98a14, .005, 260), (0xa3230f, .006, 240), (0xc9b04a, .008, 200), (0x5a1a22, .013, 130), (0x4d5a24, .008, 200), (0x7a4422, .010, 160), (0xe0cda0, .009, 170), (0x2f2620, .010, 170), (0xb5541c, .006, 240), (0x8a7a34, .012, 130)]; R = m.r
    m.bar(-W / 2, W / 2, 0, .10, .0, .46, lin(TEAK) * .9, .6); m.bar(-W / 2, W / 2, 0, .50, .24, .46, lin(TEAK) * .9, .6); m.bar(-W / 2, W / 2, 0, .86, .40, .46, lin(TEAK) * .7, .6)
    for i in range(6): c = C[(i * 3) % 10]; x = -1.07 + i * .428; sack(m, x, .185, .10, .195, .30, *c); card(m, x + .04, .03, .47)
    for i in range(6): c = C[(i * 3 + 4) % 10]; x = -1.07 + i * .428; sack(m, x, .33, .50, .185, .26, *c); card(m, x - .05, .19, .84)
    for k, z in enumerate((1.28, 1.70, 2.12)):
        shelf(m, z, W, .16)
        for i in range(12): c = C[(i * 7 + k * 3) % 10]; jar(m, -1.18 + i * .2145, .29, z, .082, .30, c[0], c[1] * 1.1 + .002)
    for i in range(9):  # bundles of cinnamon, dried limes and garlic on strings
        x = -1.15 + i * .29; z = 2.63; L = .24 + .10 * (i * 3 % 4) / 3
        if i % 3 == 0: [m.cyl(x + R.uniform(-.03, .03), .08 + R.uniform(-.02, .02), z - L, .008, L - .02, lin(0x8a4a22) * R.uniform(.8, 1.3), 6, rough=.8) for _ in range(14)]; m.lathe(x, .08, z - L * .55, [(.045, 0), (.047, .015), (.045, .03)], 0xc9a86a, 12, .9)
        else: [m.ball(x + R.uniform(-.02, .02), .08 + R.uniform(-.02, .02), z - j * .034 - .02, .023, lin(0x9a7a4a if i % 3 == 1 else 0xe8dcc8) * R.uniform(.8, 1.2), 8, rough=.7) for j in range(int(L / .034))]
def dates(m):
    W, H = 2.6, 2.7; shop(m, W, H, 0x5a4a3a); R = m.r; C = (0x3a1a0c, 0x5a2c10, 0x7a4418, 0x2a140c, 0x8a5a22, 0x4a220e)
    for k, (z, y0) in enumerate(((.12, .02), (.50, .15), (.88, .28))):
        m.bar(-W / 2, W / 2, 0, z, y0, .46, lin(TEAK) * 1.1, .6); m.bar(-W / 2, W / 2, z - .10, z - .005, y0 - .006, y0, 0xe6dcc2, .5)
        for i in range(5):
            x = -1.04 + i * .52; c = C[(i * 2 + k) % 6]; m.box(x, y0 + .10, z, .48, .19, .05, 0xd8c8a2, .7); m.bar(x - .225, x + .225, z + .05, z + .06, y0 + .015, y0 + .185, lin(c) * .6, .6)
            for a in range(4):  # dates in rows
                for b in range(15): px = x - .21 + b * .030 + R.uniform(-.004, .004); py = y0 + .03 + a * .045; m.lathe(px, py, z + .062 + a * .014 + R.uniform(0, .006), [(.004, -.021), (.0125, -.012), (.0135, .004), (.009, .016), (.003, .020)], lin(c) * R.uniform(.7, 1.5), 8, .30, axis='y')
            card(m, x + .12, y0 - .008, z - .02)
    for k, z in enumerate((1.34, 1.74, 2.14)):
        shelf(m, z, W, .16)
        if k == 1:
            for i in range(9): c = (0x6a1f2a, 0x1f4a3a, 0x2a2f5a, 0x8a6a2a)[i % 4]; x = -1.12 + i * .28; m.box(x, .30, z, .24, .16, .17, c, .4); m.box(x, .218, z + .045, .15, .004, .08, 0xd8b468, .3, .6); m.box(x, .30, z + .17, .245, .165, .02, lin(c) * 1.4, .4); m.bar(x - .012, x + .012, z, z + .192, .214, .222, 0xd8b468, .3, .6)
        else: [jar(m, -1.15 + i * .23, .29, z, .088, .31, (0xb98a4a, 0x7d9a3a, 0xd8c49a, 0x8a3a1c, 0xe2d6b8)[(i + k) % 5], .012, 60) for i in range(11)]
    for i in range(13): m.cyl(-1.2 + i * .2, .06, 2.45 - .05 * (i % 2), .035, .2, (0x2a6a3c, 0xb8862a, 0x8a2a1c)[i % 3], 12, rough=.4); m.cyl(-1.2 + i * .2, .06, 2.6, .003, .1, IRON, 6)
def globe(m, x, y, z, r, seed, sq=1.):
    """Mosaic lamp: small panes of coloured glass in dark lead, lit from inside."""
    R = np.random.default_rng(seed); n, k = 28, 18; pal = [[(.75, .05, .02), (.95, .40, .03), (.95, .75, .25)], [(.02, .18, .75), (.05, .55, .80), (.80, .85, .80)], [(.03, .50, .20), (.70, .80, .12), (.90, .45, .05)], [(.50, .05, .50), (.10, .15, .70), (.95, .45, .40)], [(.90, .55, .08), (.70, .10, .03), (.05, .40, .50)]][seed % 5]; T = np.linspace(.22, pi - .22, k + 1); V = []; Fc = []; col = []
    for i in range(k):
        for j in range(n): t0, t1 = T[i] + .006, T[i + 1] - .006; a0, a1 = (j + .06) / n * 2 * pi, (j + .94) / n * 2 * pi; o = len(V); V += [(x + r * 1.012 * math.sin(t) * math.cos(a), y + r * 1.012 * math.sin(t) * math.sin(a), z - r * math.cos(t) * sq) for t, a in ((t0, a0), (t0, a1), (t1, a1), (t1, a0))]; q = (j + i // 2) % 7; Fc.append((o, o + 1, o + 2, o + 3)); col.append(pal[((i // 3) % 3 + (q < 2) + (q == 4) * 2) % 3])
    N0 = len(m.c); m.add(V, Fc, (1, 1, 1), .2, 0, .5); m.c[N0:] = [tuple(np.array(c) * R.uniform(.55, 1.15)) for c in col]; m.ball(x, y, z, r * .985, 0x1a120a, 24, sq, rough=.6)
    for s in (-1, 1): m.lathe(x, y, z + s * r * sq * .97 - (.03 if s < 0 else 0), [(r * .28, 0), (r * .30, .012), (r * .18, .03)], BRASS, 16, .3, .8)
def lamps(m):
    W, H = 2.6, 2.7; shop(m, W, H, 0x4a2c20); k = 0
    for row, (y, z0, n) in enumerate(((.12, 2.12, 6), (.30, 1.72, 7), (.14, 1.30, 6))):
        for i in range(n): x = (i - (n - 1) / 2) * W / n * .97 + (.03 if row == 1 else 0); r = .125 + .035 * ((i * 5 + row * 3) % 4) / 3; z = z0 + .10 * ((i * 3 + row) % 3 - 1); globe(m, x, y, z, r, k, 1. if k % 3 else 1.2); m.cyl(x, y, z + r, .006, H - z - r, BRASS, 6, rough=.3, metal=.8); [m.ball(x, y, z + r + .05 + j * .035, .010, BRASS, 6, rough=.3, metal=.8) for j in range(4)]; k += 1
    shelf(m, .92, W, .10); shelf(m, .46, W, .02)
    for i in range(7): x = -1.1 + i * .366; m.lathe(x, .28, .92, [(.06, 0), (.065, .01), (.03, .03), (.018, .07), (.03, .09)], BRASS, 18, .3, .8); globe(m, x, .28, 1.09, .085, i + 9)
    for i in range(8):  # brass lanterns with pierced sides
        x = -1.13 + i * .323; w = .085; m.box(x, .24, .46, .20, .20, .025, BRASS, .3, .8); m.box(x, .24, .485, .16, .16, .24, (1, .72, .36), .4, 0, .55); [m.box(x + a * w, .24 + b * w, .485, .018, .018, .24, BRASS, .3, .8) for a in (-1, 1) for b in (-1, 1)]; [m.box(x, .155, .50 + j * .055, .17, .006, .012, BRASS, .3, .8) for j in range(4)]; [m.box(x + e * .042, .155, .485, .010, .006, .24, BRASS, .3, .8) for e in (-1, 0, 1)]; m.lathe(x, .24, .725, [(.125, 0), (.11, .02), (.05, .08), (.015, .11), (.02, .13)], BRASS, 16, .3, .8)
    for i in range(6): x = -1.05 + i * .42; m.box(x, .24, 0, .30, .26, .30, (0x7a5a38, 0x5a3a24)[i % 2], .6); m.rose(x, .15, .105, .09, 1.4)
def dallah(m, x, y, z, s, col=BRASS):
    """Coffee pot with a long beak."""
    m.lathe(x, y, z, [(.070 * s, 0), (.085 * s, .02 * s), (.088 * s, .06 * s), (.045 * s, .13 * s), (.040 * s, .15 * s), (.056 * s, .185 * s), (.058 * s, .20 * s), (.030 * s, .235 * s), (.010 * s, .26 * s), (.016 * s, .28 * s), (.003 * s, .31 * s)], col, 26, .22, .9); m.tube([(x - .05 * s, y, z + .11 * s), (x - .10 * s, y, z + .165 * s), (x - .15 * s, y, z + .20 * s), (x - .175 * s, y, z + .185 * s)], .017 * s, col, 8, rough=.22, metal=.9); m.tube([(x + .05 * s + .065 * s * math.sin(t), y, z + .115 * s + .070 * s * math.cos(t)) for t in np.linspace(.1, pi - .1, 9)], .008 * s, col, 6, rough=.25, metal=.9)
def brass(m):
    W, H = 2.6, 2.7; shop(m, W, H, 0x5b3324); K = (BRASS, 0xa8602c, 0xc4c8ca, 0xc89a3c); Z = (.10, .58, 1.06, 1.54, 2.02); [shelf(m, z, W, .06 if i < 2 else .13) for i, z in enumerate(Z)]
    for i in range(6): dallah(m, -1.05 + i * .43, .25, .10, 1.35 - .1 * (i % 2), K[i % 4])
    for i in range(8): dallah(m, -1.12 + i * .325, .28, .58, 1.0 + .12 * (i % 3), K[(i * 3 + 1) % 4])
    for i in range(9):  # camels
        x = -1.12 + i * .28; y, z = .27, 1.06; c = (0x9a6a34, 0xc8a468, 0x5a3820)[i % 3]; q = 1.3 + .2 * (i % 2); m.ball(x, y, z + .13 * q, .060 * q, c, 12, .8, rough=.5); m.ball(x + .01, y, z + .185 * q, .034 * q, c, 10, rough=.5); [m.cyl(x + a * .036 * q, y + b * .022, z, .009 * q, .12 * q, c, 8, rough=.5) for a in (-1, 1) for b in (-1, 1)]; m.tube([(x - .05 * q, y, z + .14 * q), (x - .085 * q, y, z + .15 * q), (x - .095 * q, y, z + .22 * q)], .014 * q, c, 8, rough=.5); m.ball(x - .11 * q, y, z + .228 * q, .020 * q, c, 8, rough=.5); m.box(x, y, z + .165 * q, .07 * q, .095 * q, .02, (0xa8261c, 0x1f5a7a)[i % 2], .8)
    for i in range(7): x = -1.08 + i * .36; c = K[i % 4]; m.lathe(x, .28, 1.54, [(.07, 0), (.072, .02), (.030, .05), (.026, .10), (.062, .14), (.068, .20), (.060, .21)], c, 8, .3, .85); m.lathe(x, .28, 1.75, [(.056, 0), (.050, .04), (.02, .085), (.008, .10), (.002, .13)], c, 8, .3, .85)  # incense burners
    for i in range(6): x = -1.05 + i * .42; r = .185; c = K[(i * 2) % 4]; m.lathe(x, .42, 2.24, [(r, 0), (r * .97, -.012), (r * .84, -.004), (.001, -.002)], c, 40, .22, .9, axis='y'); [m.lathe(x, .414, 2.24, [(r * f, 0), (r * f, -.006), (r * f - .010, -.006), (r * f - .010, 0)], lin(c) * .6, 40, .3, .9, axis='y') for f in (.75, .5, .25)]; [m.stud(x + math.cos(t) * r * .62, 2.24 + math.sin(t) * r * .62, .414, .012, c) for t in np.linspace(0, 2 * pi, 13)[:-1]]
def plate(m, x, y, z, r, seed):
    """Painted plate: rings of petals and dots on a white glaze. Faces the viewer."""
    pal = ((0x15418a, 0x2f8fa0), (0x0f6a72, 0xd8a02c), (0xa8321c, 0xe0a83a), (0x1f5a3a, 0xb8431f), (0x2a2f7a, 0xc23a2a))[seed % 5]; nr, na = 26, 96; f = np.linspace(0, 1, nr + 1); a = np.linspace(0, 2 * pi, na + 1); hz = np.where(f < .62, 0, (f - .62) / .38 * -.030 * (r / .15)); V = [(x + math.cos(t) * r * q, y + h, z + math.sin(t) * r * q) for q, h in zip(f, hz) for t in a]; Fc = []; C = []; w = na + 1; p = 8 + 2 * (seed % 3); white, A, B = lin(0xe9e4d4), lin(pal[0]), lin(pal[1])
    for i in range(nr):
        for j in range(na):
            q, t = (i + .5) / nr, (j + .5) / na * 2 * pi; Fc.append((i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j)); c = white; s = math.cos(p * t)
            if q < .10: c = B
            elif q < .46 and abs(q - .27) < .17 * abs(s) ** .5 * (s > 0): c = A if abs(q - .27) > .06 * abs(s) else B
            elif .47 < q < .51 or .64 < q < .68 or q >= .94: c = A
            elif .52 < q < .63: c = B if math.cos(3 * p * t) > .2 else white
            elif .70 < q < .92: c = A if abs(q - .81) < .10 * max(0, math.cos(p * t + pi)) ** .6 else (B if abs(q - .81) < .03 else white)
            C.append(tuple(c))
    n0 = len(m.c); m.add(V, Fc, (1, 1, 1), .16); m.c[n0:] = C
def plates(m):
    W, H = 2.6, 2.7; shop(m, W, H, 0x8a7a62); [shelf(m, z, W, y) for z, y in ((.10, .04), (.52, .08), (.96, .12), (1.40, .12))]; k = 0
    for z, r, n in ((1.76, .165, 7), (2.10, .180, 6), (2.45, .165, 7)):
        for i in range(n): plate(m, -W / 2 + (i + .5) * W / n, .43, z, r, k); k += 1
    for i in range(8): plate(m, -1.13 + i * .323, .36, 1.115, .135, k); k += 1; plate(m, -1.13 + i * .323 + .03, .30, .625, .085, k)
    for j, (z, q, y) in enumerate(((.10, .115, .22), (.52, .082, .18), (.96, .070, .20))):
        n = int(W / (q * 2.5))
        for i in range(n):  # painted bowls, some in piles
            x = -W / 2 + (i + .5) * W / n; c = (0x15418a, 0x0f6a72, 0xa8321c, 0xd8a02c, 0x1f5a3a)[(i * 3 + j) % 5]; [m.lathe(x, y, z + s * q * .34, [(q * .42, 0), (q * .46, q * .08), (q * .78, q * .32), (q * .97, q * .68), (q, q * .78), (q * .93, q * .80), (q * .4, q * .3)], c, 30, .16, cols=[0xe9e4d4, c, 0xe9e4d4, c, 0xe9e4d4, c]) for s in range(1 + (i + j) % 3)]
    for i in range(9): x = -1.15 + i * .2875; c = (0x15418a, 0x2f8fa0, 0xa8321c, 0xe9e4d4)[i % 4]; m.lathe(x, .22, 1.40, [(.035, 0), (.055, .03), (.058, .07), (.030, .12), (.020, .145), (.030, .17)], c, 20, .16, cols=[c, 0xe9e4d4, c, 0xe9e4d4, c])
def cloth(m):
    """Folded shawls on shelves, scarves on a rail in front."""
    W, H = 2.6, 2.7; shop(m, W, H, 0x7a5a42); R = m.r; pal = [0x8a1f2a, 0x1f4a6a, 0xc98a1e, 0x2f6a4a, 0xd8c8a8, 0x5a2a5a, 0xb8542a, 0x20293a, 0xc8a0a0, 0x6a7a3a, 0x9a2f5a, 0x2a7a7a]
    for k, z in enumerate((.06, .48, .90, 1.32, 1.74, 2.16)):
        shelf(m, z, W, .20)
        for i in range(7):
            x = -1.12 + i * .372; h = 0
            for s in range(9 - (i * 5 + k * 3) % 4):
                c = lin(pal[R.integers(12)]) * R.uniform(.8, 1.2); t = R.uniform(.026, .040); w = R.uniform(.30, .335); dx = R.uniform(-.01, .01); d0 = .235 + R.uniform(-.008, .008)
                if h + t > .37: break
                m.cyl(x + dx - w / 2, d0, z + h + t / 2, t / 2, w, c, 14, axis='x', rough=.85); m.bar(x + dx - w / 2, x + dx + w / 2, z + h + .001, z + h + t - .001, d0, .44, c, .85)
                if R.random() < .5: m.box(x + dx, d0 - t / 2 + .001, z + h + t * .4, w * .98, .004, t * .2, lin(pal[R.integers(12)]) * 1.3, .85)
                h += t
    m.cyl(-W / 2, .05, 2.60, .013, W, BRASS, 10, axis='x', rough=.3, metal=.8)
    for i in range(11):  # scarves with folds, stripes and a fringe
        x = -1.19 + i * .238; c = lin(pal[(i * 5 + 2) % 12]); c2 = lin(pal[(i * 7 + 4) % 12]) * 1.2; L = 1.02 + .26 * ((i * 3) % 4) / 3; w = .165; ph = R.uniform(0, 6); nx, nz = 24, 60; XX, ZZ = np.meshgrid(np.linspace(-1, 1, nx + 1), np.linspace(0, 1, nz + 1)); n0 = len(m.c); st = i % 3
        m.grid(np.stack([x + XX * w / 2 * (.86 + .14 * ZZ) + .006 * np.sin(5 * ZZ + ph), .045 + .017 * np.sin(XX * 8.5 + ph + ZZ * 1.2) * (.35 + .65 * ZZ), 2.605 - ZZ * L], 2), c, rough=.85)
        for a in range(nz):
            for b in range(nx):
                z, u = (a + .5) / nz, (b + .5) / nx
                if (st == 0 and z > .80 and int(z * 60) % 3 == 0) or (st == 1 and int(u * 8) % 2 == 0 and int(z * 24) % 2 == 0) or (st == 2 and abs((u - .5) * 2) + abs((z * 9) % 1 * 2 - 1) < .75): m.c[n0 + a * nx + b] = tuple(c2)
        [m.cyl(x + (j - 7.5) * w / 16, .045, 2.605 - L - .045, .0022, .05, c * .9, 5, rough=.9) for j in range(16)]
def bust(m, x, y, z, s, c):
    P = [(.075, 0), (.10, .015), (.115, .06), (.13, .14), (.125, .20), (.085, .245), (.045, .27), (.038, .33), (.040, .345), (.002, .35)]; n = 28; a = np.linspace(0, 2 * pi, n + 1)[:-1]; hs, rs = [p[1] for p in P], [p[0] for p in P]
    m.add([(x + math.cos(t) * r * s * 1.05, y + math.sin(t) * r * s * .62, z + h * s) for r, h in P for t in a], [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)], c, .75); return lambda t, h: (x + math.cos(t) * np.interp(h, hs, rs) * s * 1.07, y + math.sin(t) * np.interp(h, hs, rs) * s * .66, z + h * s)
def gold(m):
    """Window of a jeweller: rings in trays, bangles on rods, necklaces on busts, wide bridal bibs above."""
    W, H = 1.5, 2.53; D = .34; shop(m, W, H, 0x4a1018, D); R = m.r; G = lambda: lin(GOLD) * R.uniform(.85, 1.2); g = dict(rough=.20, metal=1.); stone = (0xa01020, 0x0f5a3a, 0x15307a, 0xe8f0f4)
    m.bar(-W / 2, W / 2, 0, .06, .0, D, 0x2a1014, .7); [m.bar(-W / 2, W / 2, 0, .06 + .11 * k, .07 * k, D, 0x3a1218, .8) for k in range(1, 4)]
    for k in range(4):  # rings in velvet
        for i in range(24): x = -W / 2 + .035 + i * .0622; y = .035 + .07 * k; z = .06 + .11 * k; m.lathe(x, y, z + .018, [(.0165, -.004), (.0205, -.003), (.0205, .003), (.0165, .004), (.0165, -.004)], G(), 16, .2, 1., axis='y'); (m.ball(x, y - .002, z + .040, .0075, stone[(i + k) % 4], 8, rough=.05) if i % 2 == k % 2 else None)
    for z in (.64, .86):  # bangles
        m.cyl(-W / 2, .20, z + .055, .030, W, 0xe6dcc8, 14, axis='x', rough=.7); q = 74; [m.lathe(-W / 2 + .03 + i * (W - .06) / q, .20, z + .035, [(.066, -.004), (.071, -.002), (.071, .003), (.066, .005)], G(), 26, .2, 1., axis='x') for i in range(q) if i % 9 != 8]
    for z in (1.02, 1.50): m.bar(-W / 2, W / 2, z, z + .025, .04, D, 0xb9bcbc, .2); m.bar(-W / 2 + .03, W / 2 - .03, z - .008, z, .05, .065, (1, .85, .6), .4, 0, 1.3)
    def chains(on, n, low, step, w0, dw, r, i):
        for c in range(n):
            lo = low - step * c; w = w0 + dw * c; T = np.linspace(1.5 * pi - w, 1.5 * pi + w, 46); hh = lambda t: .260 - (.260 - lo) * (1 - ((t - 1.5 * pi) / w) ** 2); [m.ball(*on(t, hh(t)), r * (1.35 if (j + c) % 3 == 0 else 1), G(), 7, **g) for j, t in enumerate(T)]
            if c % 3 == 2 or c == i % 2: [m.ball(*on(t, hh(t) - .012), r * 1.15, stone[(i + c) % 4], 8, rough=.06) for t in T[3:-3:4]]
    for i in range(4): x = -W / 2 + (i + .5) * W / 4; on = bust(m, x, .20, 1.045, 1.18, (0x1d1418, 0xd8cfc0)[i % 2]); chains(on, 4, .180, .040, .26 * pi, .10, .0056, i); p = on(1.5 * pi, .035); m.lathe(p[0], p[1] - .004, p[2], [(.024, 0), (.022, -.007), (.010, -.010), (.001, -.011)], G(), 20, .2, 1., axis='y'); m.ball(p[0], p[1] - .012, p[2], .009, stone[i % 4], 10, rough=.05)
    for i in range(3): x = -W / 2 + (i + .5) * W / 3; on = bust(m, x, .19, 1.525, 2.35, (0xd8cfc0, 0x1d1418)[i % 2]); chains(on, 8, .205, .020, .24 * pi, .030, .0078, i); [m.lathe(*on(1.5 * pi + e, .040), [(.030, 0), (.028, -.008), (.012, -.012), (.001, -.013)], G(), 18, .2, 1., axis='y') for e in (-.42, 0, .42)]
def flacon(m, x, y, z, s, seed):
    hue = ((.55, .25, .05), (.40, .06, .09), (.04, .20, .28), (.24, .10, .26), (.62, .42, .16), (.10, .30, .16))[seed % 6]; k = seed % 4; g = lin(GOLD)
    if k == 0: m.box(x, y, z, .075 * s, .035 * s, .10 * s, hue, .06); top = .10 * s
    else: prof, n, top = (([(.030, 0), (.052, .02), (.055, .05), (.035, .09), (.012, .11)], 22, .11), ([(.040, 0), (.042, .01), (.030, .13), (.012, .145)], 8, .145), ([(.026, 0), (.028, .16), (.012, .175)], 20, .175))[k - 1]; m.lathe(x, y, z, [(r * s, h * s) for r, h in prof], hue, n, .06); top *= s
    m.cyl(x, y, z + top, .012 * s, .016 * s, g, 12, rough=.2, metal=1.); m.lathe(x, y, z + top + .016 * s, [(.017 * s, 0), (.024 * s, .012 * s), (.020 * s, .03 * s), (.004 * s, .05 * s)], g, 14, .2, 1.)
    if k < 2: m.box(x, y - (.0185 if k == 0 else .054) * s, z + .03 * s, .04 * s, .003, .028 * s, g, .25, .9)
def perfume(m):
    W, H = 1.5, 2.53; D = .34; shop(m, W, H, 0x9a7a54, D); k = 0
    for j, z in enumerate((.10, .44, .78, 1.12, 1.46, 1.80, 2.14)):
        shelf(m, z, W, .03, D, .022)
        if j in (0, 3): [jar(m, -.63 + i * .252, .19, z, .092, .25, (0x4a2a14, 0x7a4a1e, 0xa8762a)[(i + j) % 3], .011, 60) for i in range(6)]  # oud chips and resin
        else:
            for i in range(9): flacon(m, -.67 + i * .1675, .24, z, 1.25 + .2 * ((i * 3 + j) % 3) / 2, k); k += 1
            for i in range(8): flacon(m, -.585 + i * .1675, .11, z, .82, k + 2); k += 5


# ---------------------------------------------------------------- pictures
FIELDS = ('coral', 'star', 'leaf')
def make(name):
    W, H, kind = CELLS[name]
    if name in FIELDS: c, h, b = globals()[name](); return np.concatenate([c, np.clip(.5 + 2 * h, 0, 1)[..., None]], 2), b
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; m = Cell(list(CELLS).index(name) + 3); globals()[name](m); m.done(name, surface(.0025 if kind < 2 else .0015, .10, 5.)); cam = bpy.data.cameras.new('eye'); c = bpy.data.objects.new('eye', cam); s.collection.objects.link(c); s.camera = c; c.location = (0, -2, H / 2); c.rotation_euler = (pi / 2, 0, 0); n = int(N * float(os.environ.get('SCALE', '1')))
    cam.type = 'ORTHO'; cam.sensor_fit = 'HORIZONTAL'; cam.ortho_scale = W; s.render.pixel_aspect_x, s.render.pixel_aspect_y = max(W / H, 1), max(H / W, 1); attr = lambda k: lambda t: (lambda n: (setattr(n, 'attribute_name', k), n.outputs['Color'])[1])(t.nodes.new('ShaderNodeAttribute'))
    def normal(t): b = t.nodes.new('ShaderNodeBevel'); b.samples = 3; b.inputs['Radius'].default_value = .003; v = t.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = v.inputs[2].default_value = (.5, .5, .5); t.links.new(b.outputs[0], v.inputs[0]); return v.outputs[0]
    def shade(t): n = t.nodes.new('ShaderNodeAmbientOcclusion'); n.samples = 4; n.inputs['Distance'].default_value = .16; return n.outputs['Color']
    p = os.path.join(OUT, name + '.exr'); R = lambda k, f=None: render(n, n, k, p, emit(f) if f else None); mat, nor, ao, d = R(6, attr('mat')), R(8, normal), R(16, shade), 2 - R(1, depth_of)[..., 0] * 64
    if kind == 2:
        w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, .90, .78, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
        for x, z, e in ((-W * .3, H + .15, 26), (W * .3, H + .15, 26), (0, H * .35, 9)): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = .7; l.color = (1, .86, .66); o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = (x, -.75, z); o.rotation_euler = (math.radians(58 if z > H * .5 else 95), 0, 0)
        col = R(int(os.environ.get('SAMPLES', '48')))[..., :3]; col = col * (.30 / max(1e-3, float(np.median(col.mean(2))))) ** .7; col = np.where(col > .6, .6 + .4 * (1 - np.exp(-(col - .6) / .4)), col)
    else: col = R(8, attr('col'))[..., :3]
    a = np.concatenate([col, np.clip(.5 + (1 if kind == 2 else 2) * d, 0, 1)[..., None]], 2); b = np.stack([nor[..., 0], nor[..., 2], mat[..., 0], ao[..., 0]], 2); print(f'[cell] {name}: {len(m.f)} faces, height {d.min():.3f} to {d.max():.3f}', flush=True); return a, b


def finish(name, a, b):
    """Grain of the timber, dust in corners, dirt on the shutter."""
    W, H, kind = CELLS[name]
    if a.shape[0] != N or name in FIELDS: return a, b
    rough = b[..., 2].copy(); timber = np.clip((rough - .52) * 40, 0, 1) * np.clip((.70 - rough) * 40, 0, 1); flat = np.clip((rough - .60) * 60, 0, 1)
    if kind != 2 and name != 'lamp':
        up = noise(N, 60, 21, 3, 1, .035); ac = noise(N, 60, 22, 3, .035, 1); g = up * (1 - flat) + ac * flat; ring = noise(N, 9, 23, 3, 1, .10) * (1 - flat) + noise(N, 9, 24, 3, .10, 1) * flat; crack = np.clip((up - .74) * 9, 0, 1) * (1 - flat) * (noise(N, 6, 25, 2, 1, .3) > .55)
        a[..., :3] *= (1 + timber * ((g - .5) * .75 + (ring - .5) * .45 - .55 * crack))[..., None]; b[..., 2] = np.where(timber > .5, np.clip(rough + (g - .5) * .06, .51, .71), rough); dx = np.roll(up, -1, 1) - np.roll(up, 1, 1); dy = np.roll(ac, 1, 0) - np.roll(ac, -1, 0); b[..., 0] = np.clip(b[..., 0] - timber * (1 - flat) * dx * .9, 0, 1); b[..., 1] = np.clip(b[..., 1] - timber * flat * dy * .9, 0, 1)
        dust = noise(N, 4, 26, 5); a[..., :3] = a[..., :3] * (1 - .10 * dust[..., None]) + lin(0xb59a74) * (.05 * np.clip(dust - .35, 0, 1) * (rough > .12))[..., None]
    if name == 'shutter':  # dirt that runs from slat to slat, rust at the foot
        r = np.random.default_rng(4); z = (1 - (np.arange(N) + .5) / N)[:, None] * H; c = np.convolve(r.random(N + 40), np.ones(7) / 7, 'same')[20:N + 20]; c = np.clip((c - .55) * 7, 0, 1)[None]; run = c * np.exp(-((H - z) / (.5 + 1.6 * noise(N, 5, 31)[0][None]))); foot = np.exp(-z / .30) * (.4 + .9 * noise(N, 12, 32)); g = np.clip(.38 * run + .42 * foot + .5 * (1 - b[..., 3]) * noise(N, 8, 33), 0, .8)[..., None]; a[..., :3] = a[..., :3] * (1 - g) + lin(0x5a4a36) * g * .8; rust = np.clip(np.exp(-z / .07) * 1.2 * (noise(N, 20, 34) - .35), 0, .7)[..., None]; a[..., :3] = a[..., :3] * (1 - rust) + lin(0x6a3014) * rust; b[..., 2] = np.where(rough < .49, np.clip(rough + .15 * g[..., 0], .13, .49), rough)
    glass = np.clip((.14 - rough) / .04, 0, 1)[..., None]
    if kind != 2: a[..., :3] *= 1 - (1 - glass) * (1 - b[..., 3:4]) * .45
    return a, b


def pack(src, out, size):
    from PIL import Image
    os.makedirs(out, exist_ok=True)
    for i, n in enumerate(CELLS):
        z = np.load(os.path.join(src, n + '.npz')); a, b = z['a'].astype(F), z['b'].astype(F); a[..., :3] = np.sqrt(np.clip(a[..., :3], 0, 1))
        for k, q in enumerate((a, b)):
            im = np.round(np.clip(q, 0, 1) * 255).astype(np.uint8)
            if im.shape[0] != size: im = np.stack([np.asarray(Image.fromarray(im[..., c]).resize((size, size), Image.BOX)) for c in range(4)], 2)
            Image.fromarray(im).save(os.path.join(out, f'{i:02d}{"ab"[k]}.png'), compress_level=1)


if __name__ == '__main__':
    if sys.argv[1] == '--pack': pack(sys.argv[2], sys.argv[3], int(sys.argv[4])); sys.exit()
    OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[2:] or [n for n in CELLS if not os.path.exists(os.path.join(OUT, n + '.npz'))]:  # without names: those that are missing
        if os.environ.get('KEEP') and os.path.exists(os.path.join(OUT, name + '.npz')): continue
        a, b = finish(name, *make(name)); np.savez(os.path.join(OUT, name + '.npz'), a=a.astype(np.float16), b=b.astype(np.float16)); print('[done]', name, flush=True)
