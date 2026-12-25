"""Step 1: the leaf atlas. Every leaf, flower and bark is modelled here and rendered from straight above with Cycles. No photo is used.

  python pipeline/blender/leaves.py <outDir> [--draft]

Writes leaf_color.png (sRGB, alpha = coverage) and leaf_data.png (normal x, normal y, light through the leaf, occlusion).
"""
from kit import *

rng = np.random.default_rng(11)


class Sheet:
    """Triangles in pixel units: x right, y up inside the atlas, z towards the viewer."""
    def __init__(s): s.v, s.c, s.d, s.t, s.n = [], [], [], [], 0
    def add(s, v, tri, col, thin=0.0):
        v = np.asarray(v, float); s.v.append(v); s.c.append(np.broadcast_to(col, (len(v), 3))); s.d.append(np.broadcast_to(np.float64(thin), (len(v),))); s.t.append(np.asarray(tri) + s.n); s.n += len(v)

    def blade(s, p, a, L, w, c0, c1, z=0.0, rise=0.0, bend=0.0, fold=0.25, shape='lance', seg=6, thin=1.0, tip=None, wave=0.0):
        """One leaf. p base, a direction, L length, w full width, bend turns the direction along the leaf, fold lifts the edges."""
        t = np.linspace(0, 1, seg + 1); an = a + bend * t; d = L / seg; x = p[0] + np.concatenate([[0], np.cumsum(np.cos(an[:-1]) * d)]); y = p[1] + np.concatenate([[0], np.cumsum(np.sin(an[:-1]) * d)])
        k = {'lance': np.minimum(1, t * 6 + 0.35) * (1 - t ** 2.2) ** 0.8, 'ovate': np.sin(pi * np.clip(t, 0, 1) ** 0.75) ** 0.75, 'needle': (1 - t) ** 0.6, 'petal': np.sin(pi * (0.08 + 0.86 * t ** 1.3)) ** 0.6, 'strap': np.minimum(1, (1 - t) * 5) ** 0.5}[shape]
        hw = w / 2 * k; zc = z + rise * t + np.sin(t * 9 + p[0]) * wave; nx, ny = -np.sin(an), np.cos(an)
        V = np.stack([np.stack([x + nx * hw, y + ny * hw, zc + hw * fold * 2], 1), np.stack([x, y, zc], 1), np.stack([x - nx * hw, y - ny * hw, zc + hw * fold * 2], 1)], 1).reshape(-1, 3)
        i = np.arange(seg)[:, None] * 3; T = (i + np.array([[0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5]])).reshape(-1, 3)
        col = c0 + (c1 - c0) * t[:, None]
        if tip is not None: col = col + (tip - col) * np.clip(t * 5 - 4.1, 0, 1)[:, None]
        col = np.repeat(col, 3, 0); col[1::3] *= 1.12; s.add(V, T, col, thin)

    def stem(s, pts, r, c, z=0.0, n=5):
        """A round twig through 2D points."""
        P = np.asarray(pts, float); r = np.broadcast_to(np.asarray(r, float), (len(P),)); z = np.broadcast_to(np.asarray(z, float), (len(P),)); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; N = np.stack([-T[:, 1], T[:, 0]], 1); a = np.linspace(0, pi, n)
        V = np.stack([np.concatenate([P + N * (r * np.cos(q))[:, None], (z + r * np.sin(q))[:, None]], 1) for q in a], 1).reshape(-1, 3); T2 = []
        for i in range(len(P) - 1):
            for j in range(n - 1): q = i * n + j; T2 += [[q, q + n, q + 1], [q + 1, q + n, q + n + 1]]
        s.add(V, T2, c, 0.0)

    def ball(s, p, r, c, z=0.0, sx=1.0, a=0.0):
        th, ph = np.meshgrid(np.linspace(0, 2 * pi, 9)[:-1], np.linspace(0.12, pi / 2, 4)); x = np.cos(th) * np.cos(ph - 0.12) * sx * r; y = np.sin(th) * np.cos(ph - 0.12) * r; V = np.stack([p[0] + x * math.cos(a) - y * math.sin(a), p[1] + x * math.sin(a) + y * math.cos(a), z + np.sin(ph) * r], 2).reshape(-1, 3); T = []
        for i in range(3):
            for j in range(8): q, k = i * 8 + j, i * 8 + (j + 1) % 8; T += [[q, k, q + 8], [k, k + 8, q + 8]]
        s.add(V, T, c, 0.0)


PARTS = {}  # one sheet per cell, because leaves at a border would reach into the next cell
S = Sheet()
def cell(n):
    """Lower left corner and size, y up. Everything drawn after this call belongs to that cell."""
    global S; S = PARTS.setdefault(n, Sheet()); x, y, w, h = CELLS[n]; return x, ATLAS - y - h, w, h
def vary(c, a=0.16): return np.clip(c * (1 + rng.uniform(-a, a)) * (1 + rng.uniform(-a, a, 3) * 0.3), 0, 1)


# ---------------------------------------------------------------- palms
def feather(name, green, tip, old, pairs, dry=False):
    """A feather leaf 3.6 m long, seen from above. The lowest leaflets are spines."""
    x0, y0, w, h = cell(name); cx = x0 + w / 2; H = h - 24; bow = 7 if not dry else 14; mid = lambda t: cx + math.sin(t * 2.6) * bow
    S.stem([(mid(t), y0 + 6 + t * H * 0.985) for t in np.linspace(0, 1, 24)], np.linspace(0.028 * w, 0.004 * w, 24), old, np.linspace(9, 3, 24), 7)
    for i in range(pairs):
        t = 0.055 + 0.94 * (i + rng.uniform(-0.25, 0.25)) / pairs; spine = max(0.0, 1 - max(0, t - 0.05) / 0.13); full = math.sin(pi * min(1, (0.16 + 0.84 * t)) ** 0.9) ** 0.55 if t < 0.97 else 0.32
        for sd in (1, -1):
            if dry and rng.random() < 0.22: continue
            for layer in range(1 if spine > 0.3 or dry else 2):
                a = (0.98 - 0.5 * t) + rng.uniform(-0.10, 0.10) + (0.12 if layer else 0) + (rng.uniform(-0.25, 0.35) if dry else 0); L = min(w * 0.60 * full * (1 - 0.62 * spine) * rng.uniform(0.88, 1.06), (w / 2 - 5) / max(0.25, math.cos(a - pi / 2 + pi / 2))); L = min(L, (y0 + h - 5 - (y0 + 6 + t * H)) / max(0.1, math.sin(a)))
                c = vary(green); S.blade((mid(t), y0 + 6 + t * H), pi / 2 - sd * (pi / 2 - a), L, w * (0.021 if not dry else 0.028) * (1 - 0.35 * spine), c * 0.82, c * 1.12, z=4 - layer * 5 + rng.uniform(-2, 2), rise=(10 if layer else 24) * rng.uniform(0.3, 1), bend=sd * rng.uniform(-0.02, 0.16) * (1 if not dry else 2.4), fold=0.55, seg=7, tip=tip, thin=0.0 if spine > 0.5 else 0.8, wave=0.6)


def fan(name, green, tip, cells=58, dry=False):
    x0, y0, w, h = cell(name); cx, cy = x0 + w / 2, y0 + (h * 0.36 if not dry else h * 0.62); R = (w / 2 - 6)
    S.stem([(cx, y0 + 4), (cx + 2, (y0 + cy) / 2), (cx, cy + 6)] if not dry else [(cx, y0 + h - 4), (cx, cy)], [7, 6, 5] if not dry else [6, 5], lin(0x8f9a55) if not dry else lin(0x8f7348), 6, 6)
    for i in range(cells):
        u = i / (cells - 1) * 2 - 1; a = pi / 2 + u * 2.28 if not dry else -pi / 2 + u * 0.95; r = R * (1 - 0.13 * abs(u) ** 3) * rng.uniform(0.92, 1.02); r = r if not dry else min(h * 0.6, r * 1.9) * rng.uniform(0.8, 1.0); r = min(r, (h * 0.64 - 6) / max(0.2, math.sin(a))) if not dry and math.sin(a) > 0.2 else r
        r = min(r, (cy - y0 - 5) / max(0.05, -math.sin(a))) if math.sin(a) < -0.05 else r; c = vary(green, 0.1); S.blade((cx + math.cos(a) * 5, cy + math.sin(a) * 5), a, r, 2 * R * math.tan(2.28 / cells) * 0.62 * (1 if not dry else 1.3), c * 0.85, c * 1.1, z=(i % 2) * 1.5 + 2, rise=rng.uniform(-6, 9), bend=rng.uniform(-0.09, 0.09) + (u * 0.12 if not dry else 0), fold=0.8, shape='strap', seg=9, tip=tip, thin=0.75)
        if not dry and rng.random() < 0.5: e = (cx + math.cos(a) * r * 0.8, cy + math.sin(a) * r * 0.8); S.blade(e, a + rng.uniform(-0.5, 0.5), r * 0.2, 1.4, lin(0xcfc49a), lin(0xcfc49a), z=8, bend=rng.uniform(-1.5, 1.5), fold=0, shape='needle', seg=5, thin=0.4)


def twig(p, a, L, leaf, step, z=0.0, stem=lin(0x6a5a3c), r=1.8, bend=0.3):
    """A twig with one leaf after the other on both sides."""
    n = max(3, int(L / step)); pts = [np.array(p, float)]; b = bend * rng.uniform(-1, 1)
    for i in range(n): q = a + b * i / n; pts.append(pts[-1] + np.array([math.cos(q), math.sin(q)]) * L / n); leaf(pts[-1], q + (0.95 + rng.uniform(-0.2, 0.2)) * (1 if i % 2 else -1), z + rng.uniform(-3, 5), i / n)
    leaf(pts[-1], a + b, z + 2, 1); S.stem(pts, np.linspace(r, r * 0.4, len(pts)), stem, z, 4)


def inside_cell(name, m=8):
    x0, y0, w, h = cell(name); return lambda x, y: x0 + m < x < x0 + w - m and y0 + m < y < y0 + h - m


def spray(name, count, reach, make, lean=1.9):
    """Twigs that spread from the middle of the lower edge and fill the cell."""
    x0, y0, w, h = cell(name)
    for i in range(count):
        a = pi / 2 + (i / max(1, count - 1) * 2 - 1) * lean / 2 * 1.55 + rng.uniform(-0.1, 0.1); L = reach * w * rng.uniform(0.75, 1.0); base = (x0 + w / 2 + rng.uniform(-6, 6), y0 + 10 + rng.uniform(0, 16)); L = min(L, (w / 2 - 34) / max(0.12, abs(math.cos(a))), (h - 50) / max(0.12, abs(math.sin(a)))); make(base, a, L, i)


def neem():
    ok = inside_cell('neem', 5)
    def compound(p, a, z, u):  # a feather leaf with saw-toothed, sickle-shaped leaflets
        L = rng.uniform(88, 118) * (0.75 + 0.25 * u); n = 6; q = np.array(p); young = rng.random() < 0.22; b = rng.uniform(-0.5, 0.5)
        for i in range(n):
            q = q + np.array([math.cos(a + b * i / n), math.sin(a + b * i / n)]) * L / n
            for sd in (1, -1):
                an = a + b * i / n + sd * rng.uniform(0.75, 1.0); l = L * 0.36 * rng.uniform(0.85, 1.1); e = q + np.array([math.cos(an), math.sin(an)]) * l
                if ok(*e) and ok(*q): c = vary(lin(0x90a848) if young else lin(0x55752f), 0.2); S.blade(q, an, l, l * 0.31, c * 0.8, c * 1.12, z + rng.uniform(-4, 6), rng.uniform(-6, 5), -sd * 0.4, 0.22, seg=5, thin=0.95)
    spray('neem', 9, 0.86, lambda p, a, L, i: twig(p, a, L, compound, 34, z=i % 3 * 6 - 6, r=2.6))


def ghaf():
    ok = inside_cell('ghaf', 5)
    def pinna(p, a, z, u):  # two pairs of combs with tiny leaflets
        for sd in (1, -1):
            an = a + sd * 0.4; q = np.array(p, float); L = rng.uniform(44, 62); n = 11
            for i in range(n):
                q = q + np.array([math.cos(an), math.sin(an)]) * L / n
                for s2 in (1, -1):
                    e = q + np.array([math.cos(an + s2 * 1.15), math.sin(an + s2 * 1.15)]) * 12
                    if ok(*e): c = vary(lin(0x7f8f58), 0.2); S.blade(q, an + s2 * rng.uniform(0.95, 1.2), rng.uniform(9, 14), 4.2, c * 0.85, c * 1.1, z + rng.uniform(-2, 3), rng.uniform(-2, 3), 0, 0.2, 'ovate', 4, thin=0.9)
    spray('ghaf', 11, 0.9, lambda p, a, L, i: twig(p, a, L, pinna, 26, z=i % 3 * 5 - 5, stem=lin(0x7a6a50), r=2.0, bend=0.6))


def bougainvillea():
    ok = inside_cell('bougainvillea', 16)
    def bract(p, a, z, u):
        if not ok(*p): return
        if u < 0.32 or rng.random() < 0.2:
            for _ in range(2): c = vary(lin(0x5d7a30), 0.2); an = a + rng.uniform(-0.7, 0.7); S.blade(p, an, 30, 19, c * 0.85, c * 1.1, z, rng.uniform(-3, 6), rng.uniform(-0.4, 0.4), 0.2, 'ovate', 5, thin=0.9)
            return
        for _ in range(2):
            q = np.array(p) + rng.uniform(-13, 13, 2); hue = vary(lin(0xc4206f) if rng.random() < 0.75 else lin(0xd8408c), 0.22); a0 = rng.uniform(0, 6.28); zz = z + rng.uniform(2, 14)
            for k in range(3): S.blade(q, a0 + k * 2.09, rng.uniform(15, 20), 17, hue * 0.75, hue * 1.15, zz, 8, rng.uniform(-0.3, 0.3), 0.18, 'ovate', 5, thin=1.0)
            S.ball(q, 1.8, lin(0xf0e6b8), zz + 5)
    spray('bougainvillea', 26, 0.93, lambda p, a, L, i: twig(p, a, L * (0.55 if i % 2 else 1), bract, 14, z=i % 3 * 6 - 6, r=2.2, bend=0.6))


def shrub():
    ok = inside_cell('shrub', 12)
    def leaf(p, a, z, u):
        for _ in range(2):
            q = np.array(p) + rng.uniform(-6, 6, 2); an = a + rng.uniform(-0.8, 0.8); e = q + np.array([math.cos(an), math.sin(an)]) * 40
            if ok(*e): c = vary(lin(0x4f7430) if rng.random() < 0.75 else lin(0x86a04a), 0.2); S.blade(q, an, rng.uniform(32, 46), 17, c * 0.8, c * 1.12, z + rng.uniform(-3, 5), rng.uniform(-3, 8), rng.uniform(-0.3, 0.3), 0.2, 'ovate', 5, thin=0.85)
        if u > 0.93 and rng.random() < 0.65 and ok(p[0] - 14, p[1]) and ok(p[0] + 14, p[1] + 14):
            for _ in range(26): q = np.array(p) + rng.normal(0, 9, 2); c = vary(lin(0xd2382a), 0.25); a0 = rng.uniform(0, 6); z1 = z + 14 + rng.uniform(0, 6); [S.blade(q, a0 + k * pi / 2, 7.5, 5, c * 0.8, c * 1.1, z1, 1.5, 0, 0.1, 'petal', 3, thin=0.8) for k in range(4)]
    spray('shrub', 15, 0.92, lambda p, a, L, i: twig(p, a, L, leaf, 15, z=i % 3 * 6 - 6, stem=lin(0x5b4c32), r=2.2))


# ---------------------------------------------------------------- closed surfaces that repeat: a leaf near the edge is drawn on the other side too
def carpet(name, layers, back, size=1.0):
    """layers: (count, function(p, z) that draws one plant part)"""
    x0, y0, w, h = cell(name); S.add([[x0, y0, -30], [x0 + w, y0, -30], [x0 + w, y0 + h, -30], [x0, y0 + h, -30]], [[0, 1, 2], [0, 2, 3]], back)
    for n, f in layers:
        for i in range(n):
            p = (x0 + rng.uniform(0, w), y0 + rng.uniform(0, h)); st = rng.bit_generator.state; z = rng.uniform(0, 1)
            after = None
            for dx in (0, w, -w):
                for dy in (0, h, -h):
                    q = (p[0] + dx, p[1] + dy)
                    if x0 - 46 < q[0] < x0 + w + 46 and y0 - 46 < q[1] < y0 + h + 46 and x0 - 20 < q[0] < x0 + w + 20 and y0 - 20 < q[1] < y0 + h + 20: rng.bit_generator.state = st; rng.uniform(0, 1); f(q, z, name); after = rng.bit_generator.state
            if after is not None: rng.bit_generator.state = after


def leafy(c, L, W, spread=(-22, 8), n=1, shape='ovate', fresh=None):
    def f(p, z, name):
        for _ in range(n): k = vary(lin(fresh) if fresh and rng.random() < 0.25 else lin(c), 0.22); S.blade(p, rng.uniform(0, 6.28), L * rng.uniform(0.75, 1.2), W, k * 0.8, k * 1.15, spread[0] + (spread[1] - spread[0]) * z, rng.uniform(-2, 9), rng.uniform(-0.4, 0.4), 0.22, shape, 5, thin=0.6)
    return f


def bloom(cs, r, petals=5, z0=10, heart=0xf2d24a):
    def f(p, z, name):
        c = vary(lin(cs[int(rng.integers(len(cs)))]), 0.12); a = rng.uniform(0, 6)
        for k in range(petals): S.blade(p, a + k * 6.283 / petals, r * rng.uniform(0.9, 1.1), r * 0.95, c * 0.8, c * 1.1, z0 + z * 8, 3, 0, 0.12, 'petal', 5, thin=0.9)
        S.ball(p, r * 0.16, lin(heart), z0 + z * 8 + 1)
    return f


# ---------------------------------------------------------------- bark that repeats in both directions
def scales(name, nx, ny, c, dark, frayed):
    """Old leaf bases round a palm trunk: pointed shields in staggered rows, each one over the next higher one."""
    x0, y0, w, h = cell(name); dx, dy = w / nx, h / ny; S.add([[x0, y0, -30], [x0 + w, y0, -30], [x0 + w, y0 + h, -30], [x0, y0 + h, -30]], [[0, 1, 2], [0, 2, 3]], dark)
    for j in range(-2, ny + 2):
        for i in range(-1, nx + 1):
            r = np.random.default_rng((j % ny) * 97 + (i % nx) * 7 + 5); cx = x0 + (i + 0.5 + 0.5 * (j % 2)) * dx; y = y0 + j * dy; k = c * r.uniform(0.78, 1.18); n = 7; H = dy * r.uniform(1.75, 2.0); V = []; col = []
            for a, u in enumerate(np.linspace(0, 1, n)):
                hw = dx * 0.62 * (1 - u ** 1.7) ** 0.7 if u < 1 else dx * 0.07
                for b in np.linspace(-1, 1, 5): V.append([cx + b * hw + r.uniform(-1, 1), y + u * H * (1 - 0.10 * b * b), -26 + 30 * u ** 1.25 * (1 - 0.35 * b * b) - (j - 0) * 0.0]); col.append(k * (0.55 + 0.6 * u) * (1.0 if b else 1.05) * r.uniform(0.9, 1.1))
            T = [[a * 5 + b, a * 5 + b + 1, a * 5 + b + 5] for a in range(n - 1) for b in range(4)] + [[a * 5 + b + 1, a * 5 + b + 6, a * 5 + b + 5] for a in range(n - 1) for b in range(4)]; S.add(V, T, np.array(col))
            top = V[-3]; S.ball((top[0], top[1] - 2), dx * 0.12, k * 1.35, 1, 1.5)
            for q in range(frayed): u = r.uniform(-0.8, 0.8); S.stem([(cx + u * dx * 0.5, y + H * 0.45), (cx + u * dx * 0.62 + r.uniform(-9, 9), y + H * 0.45 + r.uniform(14, 40))], [1.1, 0.5], c * r.uniform(0.9, 1.5), 3, 3)


def furrows(name, n, c, dark):
    """Cracked bark of a broad-leaved tree: long plates between furrows."""
    x0, y0, w, h = cell(name); S.add([[x0, y0, -30], [x0 + w, y0, -30], [x0 + w, y0 + h, -30], [x0, y0 + h, -30]], [[0, 1, 2], [0, 2, 3]], dark)
    for i in range(n):
        for j in range(7):
            r = np.random.default_rng(i * 31 + j); cx = (i + 0.5) * w / n + 5 * math.sin(j * 2 + i); y = (j + (i * 0.37) % 1) * h / 7; H = h / 7 * r.uniform(1.0, 1.12); W = w / n * r.uniform(0.95, 1.12); k = c * r.uniform(0.75, 1.25); m = 8; V = []; col = []
            for u in np.linspace(0, 1, m):
                hw = W / 2 * min(1, math.sin(pi * (0.10 + 0.80 * u)) * 2.6) * r.uniform(0.8, 1.12)
                for b in (-1, -0.55, 0, 0.55, 1): V.append([cx + b * hw + 6 * math.sin((y + u * H) / h * 2 * pi), y + u * H, -28 + (1 - b * b) * 13 + r.uniform(-3, 3)]); col.append(k * r.uniform(0.85, 1.15))
            T = [[a * 5 + b, a * 5 + b + 1, a * 5 + b + 5] for a in range(m - 1) for b in range(4)] + [[a * 5 + b + 1, a * 5 + b + 6, a * 5 + b + 5] for a in range(m - 1) for b in range(4)]
            for ox in (0, w, -w):
                for oy in (0, h, -h): S.add(np.array(V) + [x0 + ox, y0 + oy, 0], T, np.array(col))


def rings(name, c, dark):
    """Washingtonia trunk: narrow rings and fine vertical cracks."""
    x0, y0, w, h = cell(name); n = 26; m = 40; X = np.linspace(0, w, m + 1); Y = np.linspace(0, h, 261); V = []; col = []
    for y in Y:
        for x in X:
            k = y / h * n + 0.22 * math.sin(x / w * 2 * pi) + 0.12 * math.sin(x / w * 6 * pi + 1); f = k % 1; fr = np.random.default_rng(int(x / w * m) % m * 53 + int(y / h * 40) % 40); crack = 0.55 + 0.45 * fr.random(); z = -20 + 6 * min(1, f * 5) * (1 - 0.7 * f) + 7 * crack; V.append([x0 + x, y0 + y, z]); col.append(c * (0.72 + 0.3 * crack) * (0.7 + 0.4 * min(1, f * 6)) * (1 + 0.12 * math.sin(int(k) % n * 5.3)))
    M = m + 1; T = [t for j in range(260) for i in range(m) for t in ([j * M + i, j * M + i + 1, j * M + i + M], [j * M + i + 1, j * M + i + M + 1, j * M + i + M])]; S.add(V, T, np.array(col))


def dates():
    x0, y0, w, h = cell('dates'); top = (x0 + w / 2, y0 + h - 8)
    for i in range(30):
        u = i / 29 * 2 - 1 + rng.uniform(-0.05, 0.05); pts = [(top[0] + u * 92 * math.sin(t * 1.45), top[1] - 16 * t - (h - 46) * t ** 1.5 * (1 - 0.35 * u * u)) for t in np.linspace(0, rng.uniform(0.8, 1), 10)]; z = rng.uniform(-10, 14); S.stem(pts, 1.5, lin(0xd9902f), z, 4)
        for q in pts[2:]:
            for _ in range(4): c = vary(lin(0xc9762a) if rng.random() < 0.7 else lin(0x9a4a20), 0.18); S.ball((np.clip(q[0] + rng.uniform(-8, 8), x0 + 9, x0 + w - 9), np.clip(q[1] + rng.uniform(-11, 11), y0 + 10, y0 + h - 8)), 5.2, c, z + rng.uniform(0, 6), 1.35, pi / 2 + rng.uniform(-0.5, 0.5))


def petals():  # a loose cluster of mixed flowers on leaves, for cards that stand on a bed
    x0, y0, w, h = cell('petals'); ok = inside_cell('petals', 20)
    for i in range(150):
        p = (x0 + w / 2 + rng.normal(0, 58), y0 + 14 + abs(rng.normal(0, 80)))
        if ok(*p): c = vary(lin(0x5d8036), 0.2); S.blade(p, rng.uniform(0.2, 2.9), 26, 11, c * 0.8, c * 1.1, rng.uniform(-16, 0), 5, rng.uniform(-0.4, 0.4), 0.2, 'ovate', 5, thin=0.9)
    for i in range(64):
        p = (x0 + w / 2 + rng.normal(0, 56), y0 + 60 + abs(rng.normal(0, 74)))
        if ok(*p): bloom([0xc23a8e, 0xd64a86, 0xb8306a, 0xe6d6dc], 13)(p, rng.uniform(0, 1), 'petals')


def grass():  # tufts for lawns and verges
    x0, y0, w, h = cell('grass')
    for i in range(150): c = vary(lin(0x7d9a48), 0.25); a = pi / 2 + rng.normal(0, 0.3); L = rng.uniform(0.35, 0.92) * h * 0.95; p = (x0 + w / 2 + rng.uniform(-0.28, 0.28) * w, y0 + 4); L = min(L, (w / 2 - 6 - abs(p[0] - x0 - w / 2)) / max(0.08, abs(math.cos(a)) + 0.12)); S.blade(p, a, L, 5.5, c * 0.7, c * 1.15, rng.uniform(-8, 8), 4, rng.uniform(-0.25, 0.25), 0.3, 'needle', 8, thin=0.9)


def draw():
    feather('frond', lin(0x7b8a5c), lin(0xb5a670), lin(0xa3a065), 118); feather('dry_frond', lin(0xa88a5c), lin(0xbda478), lin(0x9b7a4c), 66, True)
    fan('fan', lin(0x7c9250), lin(0xb0a468)); fan('dry_fan', lin(0xa1855a), lin(0xb39a70), 40, True); neem(); ghaf(); bougainvillea(); shrub(); dates(); petals(); grass()
    carpet('hedge', [(900, leafy(0x3e6128, 30, 15, (-26, -10))), (1500, leafy(0x55802f, 27, 13, (-12, 8), fresh=0x8fae4c))], lin(0x18240f))
    carpet('cover', [(900, leafy(0x4a6e2e, 30, 12, (-26, -8))), (900, leafy(0x648a3a, 26, 10, (-10, 6), fresh=0x9ab458)), (150, bloom([0xd23a2c, 0xc42a4e], 10))], lin(0x2a2414))
    carpet('bed', [(560, leafy(0x567c33, 24, 10, (-26, -6), fresh=0x8fae4c)), (620, bloom([0xb23a92, 0xd0508f, 0x8e2f86, 0xe4d3df, 0xcc2f52], 9.5))], lin(0x33281a))
    scales('date_bark', 4, 22, lin(0x8a745a), lin(0x2c2219), 3); rings('fan_bark', lin(0x8d8071), lin(0x3a3128)); furrows('bark', 8, lin(0x7d6e5f), lin(0x4a3f35))


def ao(t): n = t.nodes.new('ShaderNodeAmbientOcclusion'); n.samples = 8; n.inputs['Distance'].default_value = 26; return n.outputs['AO']
def normal(t): g = t.nodes.new('ShaderNodeNewGeometry'); m = t.nodes.new('ShaderNodeVectorMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = (0.5,) * 3; m.inputs[2].default_value = (0.5,) * 3; t.links.new(g.outputs['Normal'], m.inputs[0]); return m.outputs[0]
def data(t): k = t.nodes.new('ShaderNodeCombineColor'); q = t.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'thin'; t.links.new(q.outputs['Fac'], k.inputs[0]); t.links.new(ao(t), k.inputs[1]); return k.outputs[0]


def main():
    from PIL import Image
    out = sys.argv[1]; draft = '--draft' in sys.argv; k = 0.5 if draft else 1; os.makedirs(out, exist_ok=True); draw(); s = reset(); size = int(ATLAS * k)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.clip_end = 1000; s.collection.objects.link(cam); s.camera = cam; s.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; s.cycles.filter_width = 1.1
    mats = [('color', emit(lambda t: attr(t, 'col')), 32), ('normal', emit(normal), 32), ('data', emit(data), 48)]; oc, on, od, oa = np.zeros((size, size, 3)), np.zeros((size, size, 3)), np.zeros((size, size, 3)), np.zeros((size, size))
    for name, (x, y, w, h) in CELLS.items():
        P = PARTS[name]; v, c, d, t = (np.concatenate(q) for q in (P.v, P.c, P.d, P.t)); me = new_mesh(name, v, t); me.attributes.new('col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype(np.float32).ravel()); me.attributes.new('thin', 'FLOAT', 'POINT').data.foreach_set('value', d.astype(np.float32)); me.shade_smooth()
        ob = bpy.data.objects.new(name, me); s.collection.objects.link(ob); cam.data.ortho_scale = max(w, h); cam.location = (x + w / 2, ATLAS - y - h / 2, 500); R = {}
        for q, m, n in mats: me.materials.clear(); me.materials.append(m); R[q] = shoot(os.path.join(out, 'pass.exr'), int(w * k), int(h * k), n if not draft else 12)
        bpy.data.objects.remove(ob); A = R['color'][..., 3]; r = (slice(int(y * k), int((y + h) * k)), slice(int(x * k), int((x + w) * k))); oa[r] = A
        for q, dst in (('color', oc), ('normal', on), ('data', od)): u = R[q][..., :3] / np.maximum(R[q][..., 3:], 1e-3); dst[r] = bleed(u, A) if A.min() < 0.99 else u
        print(f'[leaves] {name}: {len(t)} triangles, cover {A.mean():.2f}', flush=True)
    oc *= 0.45 + 0.55 * od[..., 1:2]; n = on * 2 - 1; n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-6; b8 = lambda a: (a * 255 + 0.5).clip(0, 255).astype(np.uint8)
    Image.fromarray(b8(np.concatenate([to_srgb(oc), oa[..., None]], 2))).save(os.path.join(out, 'leaf_color.png')); Image.fromarray(b8(np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, od[..., 0], od[..., 1]], 2))).save(os.path.join(out, 'leaf_data.png'))


main()
