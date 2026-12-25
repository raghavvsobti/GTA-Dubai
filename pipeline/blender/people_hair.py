"""Hair, beards, lashes, eyes, glasses and headwear for people.py. Head space: cm, origin between the eyes. Hair is a dark cap under cards that follow the skull. Crop, beard and moustache are thin shells, cut out by a picture of dots."""
import numpy as np
import people_bl as bl
from people_face import ER, EYE, head, lids, slit, smooth
from people_sculpt import Clay, grad, rot, sample, spline


class Skull:
    """Distance and direction to the skin."""
    def __init__(self, f=0., step=.22): c = head(step, f); self.d, o = c.full(); self.o = np.array(o); self.h = step; self.c = c
    def dist(self, p): return sample(self.d, self.o, self.h, p)
    def out(self, p): return grad(self.d, self.o, self.h, p, 1.5)
    def on(self, p, h=0.):
        for _ in range(4): p = p - self.out(p) * (self.dist(p) - h)[:, None]
        return p


EDGE = np.array([[0, 6.3], [.35, 6.5], [.62, 6.0], [.85, 4.4], [1.0, 2.4], [1.14, .4], [1.22, -2.0], [1.32, -2.3], [1.42, 1.0], [1.62, 2.1], [1.85, .9], [2.05, -1.4], [2.35, -3.7], [2.7, -4.8], [3.2, -5.0]])
def scalp(P): return P[..., 1] - np.interp(np.arctan2(np.abs(P[..., 0]), P[..., 2] + 8.5), EDGE[:, 0], EDGE[:, 1])


def comb(P):
    """Way of short hair: from the crown forward and down."""
    d = P - np.array([.6, 9.6, -13.5]); w = d - np.array([0, 1, 0]) * 0; w[:, 2] += 3.5 * smooth(-6, 4, P[:, 1]); w[:, 1] -= 2.5; return w / np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9)


def beard_zone(P, kind='full'):
    """Over 0 where the beard grows, about in cm from its edge."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; cheek = np.where(x > 2.6, np.interp(z, [-9.5, -7.4, -5.6, -3.8, -2, -.6, .6], [1.2, .2, -2.3, -4.3, -5.5, -6.0, -5.7]), -5.5); neck = np.interp(x, [0, 3, 6, 8], [-12.6, -11.6, -8.4, -5.0]) ; cy, _ = slit(P[..., 0]); q = np.minimum(cheek - y, y - neck); lip = np.maximum((x / 2.75) ** 2 + np.where(y > cy, (y - cy) / 1.02, (cy - y) / 1.28) ** 2, 0); q = np.minimum(q, (np.sqrt(lip) - 1) * 1.2); q = np.minimum(q, np.where(z < -6.6, 7.35 - x, 9)); q = np.minimum(q, (z + 8.2) * 1.0 + np.clip(y + 3, 0, 4) * .5); soul = np.where((y < cy) & (x < 1.9), np.minimum(q, (np.abs(x - 1.25) - .42) * np.where(y > -8.75, 1, -99) + np.where(y > -8.75, 0, 200)), q)
    if kind == 'stache': return np.minimum(np.minimum(-5.40 - .16 * x - y, y - (cy + .52 - .42 * smooth(1.8, 3.1, x))), np.minimum(3.15 - x, z + 4))
    return soul


def texture(size=512, up=4, seed=3):
    """Left half: straight hair, root at v = 0. Then waves, then lashes over dots. RGB = light and dark hairs, A = cover."""
    from PIL import Image, ImageDraw
    r = np.random.default_rng(seed); S = size * up; A = Image.new('L', (S, S)); C = Image.new('L', (S, S), 110); da, dc = ImageDraw.Draw(A), ImageDraw.Draw(C)
    def hair(P, w, c, a=255): P = [(float(x), float(y)) for x, y in P]; da.line(P, fill=a, width=int(w), joint='curve'); dc.line(P, fill=int(np.clip(c, 0, 255)), width=int(w), joint='curve')
    H = S / 2
    for i in range(620):  # straight: dense at the root, thin and uneven at the tip
        x = r.uniform(.03, .97); e = .22 + .78 * r.random() ** .45 * (1 - .45 * abs(x * 2 - 1) ** 2.2); t = np.linspace(0, e, 14); b = r.normal(0, .035); w = r.uniform(.004, .012); X = np.clip(x + b * t ** 1.5 + w * np.sin(t * r.uniform(5, 11) + r.uniform(0, 6)), .012, .988); hair(np.column_stack([X * H, S - 1 - t * S]), r.uniform(1.2, 3.0) * up * .62, 118 + r.normal(0, 46) - 40 * (i < 200))
    for i in range(210):  # waves
        x = r.uniform(.12, .88); e = .3 + .7 * r.random() ** .5; t = np.linspace(0, e, 60); a = r.uniform(.05, .11); X = np.clip(x + a * np.sin(t * r.uniform(26, 34) + r.uniform(0, 6)) * smooth(0, .12, t), .03, .97); hair(np.column_stack([H + X * H / 2, S - 1 - t * S]), r.uniform(1.4, 3.0) * up * .62, 118 + r.normal(0, 48) - 40 * (i < 70))
    q = S / 4
    for i in range(46):  # lashes: pairs that lean out
        x = (i + .5 + r.normal(0, .25)) / 46; t = np.linspace(0, 1, 9); L = r.uniform(.55, .95); lean = (x - .45) * .10; X = np.clip(x + lean * t ** 1.6, .01, .99); P = np.column_stack([H * 1.5 + X * q, S - 2 - t * L * (S - 6)]); hair(P[:5], 2.2 * up, 30); hair(P[4:], 1.1 * up, 30)
    f = lambda q: np.asarray(q.resize((size, size), Image.BOX), np.float32)[::-1] / 255; return f(C), f(A)


def dots(w=128, h=256, seed=4):
    """Tile for the shells. One dot is one hair, and its height decides in how many shells it shows."""
    r = np.random.default_rng(seed); Y, X = np.mgrid[0:h, 0:w]; f = np.zeros((h, w), np.float32); k = np.full((h, w), .4, np.float32)
    for i in range(4600): x, y = r.random(2) * [w, h]; hgt = r.uniform(.25, 1.0); s = r.uniform(.75, 1.15); dx = np.abs(X - x); dy = np.abs(Y - y); g = np.exp(-(np.minimum(dx, w - dx) ** 2 + np.minimum(dy, h - dy) ** 2) / s ** 2) * hgt; m = g > f; f[m] = g[m]; k[m] = .46 + r.normal(0, .13)
    return np.clip(k, 0, 1), np.clip(f, 0, 1)


CELL = dict(straight=(0, .5), wave=(.5, .75))


class Cards:
    def __init__(self): self.V, self.N, self.uv, self.T, self.a, self.n = [], [], [], [], [], 0
    def add(self, P, S, N, cell, w0, w1, shade, v0=0., v1=1.):
        """P = way of the card, S = its side direction, N = normals for the light."""
        k = len(P); w = np.linspace(w0, w1, k)[:, None]; u0, u1 = CELL[cell]; m = (u1 - u0) * .02; v = np.linspace(v0, v1, k); self.V.append(np.vstack([P - S * w / 2, P + S * w / 2])); self.N.append(np.vstack([N - S * .55, N + S * .55])); self.uv.append(np.vstack([np.column_stack([np.full(k, u0 + m), v]), np.column_stack([np.full(k, u1 - m), v])])); i = np.arange(k - 1) + self.n; self.T.append(np.vstack([np.column_stack([i, i + k, i + k + 1]), np.column_stack([i, i + k + 1, i + 1])])); self.a.append(np.full(2 * k, shade) if np.isscalar(shade) else np.tile(shade, 2)); self.n += 2 * k
    def get(self): N = np.vstack(self.N); return dict(V=np.vstack(self.V), N=N / np.linalg.norm(N, axis=1, keepdims=True), uv=np.vstack(self.uv), T=np.vstack(self.T), ao=np.concatenate(self.a))


def roots(sk, n, seed, inside=.35, hi=11.5):
    """Even points on the scalp."""
    r = np.random.default_rng(seed); q = r.normal(size=(n * 9, 3)); q /= np.linalg.norm(q, axis=1, keepdims=True); P = np.array([0, 2.5, -8.3]) + q * 9; P = sk.on(P); P = P[scalp(P) > inside]; keep = [0]; D = np.full(len(P), 1e9)
    for _ in range(min(n, len(P)) - 1): D = np.minimum(D, ((P - P[keep[-1]]) ** 2).sum(1)); keep.append(int(D.argmax()))
    return P[keep], r


unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def grow(sk, p, way, length, lift, k, weight=0., low=.25):
    """Follows the direction field over the skull. lift(t) = height over the skin along the hair. weight = how soon it falls."""
    P = [p + sk.out(p[None])[0] * lift(0)]; st = length / (k - 1); d = None
    for i in range(1, k):
        t = i / (k - 1); q = P[-1]; n = sk.out(q[None])[0]; w = way(q); w = w - n * (w @ n); w = unit(w); d = w if d is None else unit(d * .45 + w * .55 + np.array([0, -1, 0]) * weight * t); e = q + d * st; h = sk.dist(e[None])[0]; want = max(low, lift(t)); e = e + sk.out(e[None])[0] * ((want - h) if weight == 0 else max(want - h, -(h - want) * (1 - min(1, weight * 2)))); P.append(e)
    return np.array(P)


def style(name, sk):
    """Cards of one style, near and far."""
    out = []
    for far in (0, 1):
        c = Cards(); K = dict(side=(290, 95), curly=(400, 110), long=(195, 80), bun=(215, 80))[name][far]; R, r = roots(sk, K, 7); wide = 1.0 if not far else 1.75
        for p in R:
            n = sk.out(p[None])[0]; a = np.arctan2(abs(p[0]), p[2] + 8.5); top = smooth(6.0, 9.3, p[1] + .0 * p[2]); sd = 1. if p[0] > 3.2 else -1.; j = r.normal(0, .16, 3); cell = 'straight'; z01 = smooth(-15, -1, p[2]); W = 0.
            if name == 'side':
                def way(q): t = smooth(5.6, 8.8, q[1]); f = smooth(-9, -1, q[2]); return np.array([sd * (.95 * t + .1), -.05 - (1 - t) * 1.0 + .35 * t * f, (.30 * f - .45 * (1 - f)) * t - .42 * (1 - t) * (q[2] > -9)]) + j
                L = (3.0 + 4.6 * top) * r.uniform(.85, 1.12); hgt = .35 + .28 * smooth(-2, 5, p[1]) + (1.05 + .75 * z01) * top; lift = lambda t: .10 + hgt * np.sin(np.pi * min(1, .12 + .62 * t)) ** .8; w = 1.75; seg = 6
            elif name == 'curly':
                j = r.normal(0, .75, 3); way = lambda q: np.array([np.sign(q[0]) * .5, -.35 + .4 * top, .25 * (q[2] > -6)]) + j; L = (3.4 + 2.6 * top) * r.uniform(.8, 1.2); hgt = .7 + .5 * smooth(-3, 5, p[1]) + 1.5 * top; k0 = r.uniform(.55, 1.15); lift = lambda t: .1 + hgt * k0 * min(1, t * 1.9 + .1); cell = 'wave'; w = 2.1; seg = 6
            elif name == 'long':
                sg = 1. if p[0] > .8 else -1.
                def way(q): t = smooth(6.5, 9.5, q[1]); return np.array([sg * (.95 * t + .28 * (1 - t) * (q[1] > 0)), -1.0 + .5 * t, -.42 * smooth(-4, 1, q[2]) - .12]) + j * .5
                L = max(8, (p[1] + 27 + 2.5 * r.normal())) * 1.05 + 5 * top; hgt = 1.0 + .7 * top; lift = lambda t: .12 + hgt * min(1, .25 + t * 4) * r.uniform(.96, 1.04); w = 2.7; seg = 13; W = .28
            else:
                b = np.array([0, 4.2, -17.6]); way = lambda q: unit(b - q) + j * .25; L = np.linalg.norm(b - p) * 1.28 + 1; hgt = .32 + .25 * top; lift = lambda t: .06 + hgt * np.sin(np.pi * min(1, .15 + .55 * t)); w = 2.3; seg = 9
            seg = seg if not far else max(4, seg * 2 // 3); P = grow(sk, p, way, L, lift, seg, W)
            if name == 'long' and ((P[:, 2] > -2.5) & (np.abs(P[:, 0]) < 5.9) & (P[:, 1] < 3.2) & (P[:, 1] > -16)).any(): continue
            D = unit(np.gradient(P, axis=0)); N = sk.out(P); S = unit(np.cross(D, N)); tw = r.normal(0, .30 if name != 'curly' else .8); S = unit(S * np.cos(tw) + N * np.sin(tw)); Nn = unit(N + r.normal(0, .10, 3)); sh = np.clip(np.linspace(.55, 1.05, seg) + r.normal(0, .06), .3, 1.1); c.add(P, S, Nn, cell, w * wide * .85, w * wide, sh, 0, 1)
        if name == 'bun':
            for i in range(90 if not far else 26):  # the knot: cards wound around it
                a0 = r.uniform(0, 6.28); th = r.uniform(-1.25, 1.25); C = np.array([0, 4.4, -18.6]); X = rot(18, 0, 0); t = np.linspace(0, 1.7, 7 if not far else 5); q = np.column_stack([np.cos(a0 + t) * np.cos(th + .35 * t), np.sin(a0 + t) * np.cos(th + .35 * t), np.sin(th + .35 * t)]); P = C + (q * [3.3, 3.3, 2.7]) @ X.T * r.uniform(.96, 1.04); N = unit(q) @ X.T; S = unit(np.cross(unit(np.gradient(P, axis=0)), N)); c.add(P, S, unit(N + r.normal(0, .1, 3)), 'straight', 1.7 * wide, 1.7 * wide, .85, .02, .6)
        out.append(c.get())
    return out


def cap(sk, name, n):
    """Closed dark layer under the cards."""
    hgt = dict(side=lambda V: .12 + .62 * smooth(6.5, 9.5, V[:, 1]) + .22 * smooth(-2, 5, V[:, 1]), curly=lambda V: .25 + 1.0 * smooth(5.5, 9.5, V[:, 1]) + .35 * smooth(-3, 4, V[:, 1]), long=lambda V: .12 + .72 * smooth(-4, 8, V[:, 1]), bun=lambda V: .10 + .22 * smooth(3, 9, V[:, 1]))[name]
    from people_sculpt import nets
    b = nets(sk.d, sk.o, sk.h); V, T = b; m = (scalp(V) > .1)[T].all(1) & (np.abs(V[:, 0]) < 7.75 + 9 * (V[:, 1] > 3))[T].all(1); used = np.unique(T[m]); i = np.full(len(V), -1); i[used] = np.arange(len(used)); V, T = V[used], i[T[m]]; N = sk.out(V); e = smooth(0, 1.6, scalp(V)); V = V + N * (hgt(V) * e + .02)[:, None]; v, t, _ = bl.reduce(V, T, n); N = bl.normals(v, t); a = np.arctan2(v[:, 0], v[:, 2] + 8.5)
    return dict(V=v, T=t, N=N, uv=np.column_stack([.25 + .2 * np.sin(a * 3.0), .06 + .30 * (np.sin(v[:, 1] * .55) * .5 + .5)]), ao=.62 - .12 * smooth(1.6, 0, scalp(v)))


def bun_core():
    c = Clay([0, -1, -23], [5, 10, -13], .4); c.ell([0, 4.4, -18.6], [3.15, 3.15, 2.5], 0, rot(18, 0, 0)); V, T = c.mesh(); v, t, _ = bl.reduce(V, T, 160); return dict(V=v, T=t, N=bl.normals(v, t), uv=np.full((len(v), 2), (.25, .1)), ao=np.full(len(v), .5))


def shells(V, T, zone, height, layers, per=.42, soft=.5, lay=(0, -1, 0)):
    """Copies of a patch of skin, each a little higher. The vertex value `cut` rises from shell to shell and the picture of dots drops out below it."""
    z = zone(V); m = (z > -.15)[T].any(1); used = np.unique(T[m]); i = np.full(len(V), -1); i[used] = np.arange(len(used)); P, F0, z = V[used], i[T[m]], z[used]; N = bl.normals(V, T)[used]; a = np.arctan2(P[:, 0], P[:, 2] + 6); uv = np.column_stack([a * 8 * per, P[:, 1] * per * .5]) + 8; out = []; e = smooth(-.1, soft, z); H = height(P) * (.25 + .75 * e); L = np.array(lay, float); G = L - N * (N @ L)[:, None]
    for k in range(layers): t = (k + .5) / layers; out.append(dict(V=P + N * (H * t)[:, None] + G * (H * t * t * .55)[:, None], T=F0, N=N, uv=uv, ao=np.full(len(P), .62 + .4 * t), cut=np.clip(.10 + .62 * t + (1 - e) * .75, 0, 1), src=used))
    return merge(out)


def merge(l):
    n = 0; T = []
    for q in l: T.append(q['T'] + n); n += len(q['V'])
    K = [k for k in l[0] if k != 'T' and all(k in q for q in l)]; return dict(T=np.vstack(T), **{k: np.concatenate([q[k] for q in l]) for k in K})


def eyes(n=20):
    """Front of the left eye, with the bulge of the cornea. uv = picture of the iris."""
    th = np.concatenate([[0], np.linspace(.10, .50, 5), np.linspace(.62, 1.62, 6)]); V, uv = [], []
    for a in th:
        for b in np.arange(n) / n * 2 * np.pi: s = np.array([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)]); V.append(s * ER * (1 + .045 * smooth(.56, .15, a))); uv.append([.5 + .5 * a / 1.62 * np.cos(b), .5 + .5 * a / 1.62 * np.sin(b)])
    i = np.arange(len(th) * n).reshape(-1, n); j = np.roll(i, -1, 1); T = np.vstack([np.column_stack([i[:-1].ravel(), i[1:].ravel(), j[1:].ravel()]), np.column_stack([i[:-1].ravel(), j[1:].ravel(), j[:-1].ravel()])[n:]]); V = np.array(V); return dict(V=V + EYE, T=T, N=unit(V), uv=np.array(uv), ao=np.ones(len(V)))


def iris(size=256):
    """Colour of the eye: white with fine veins, dark ring, brown iris, pupil."""
    from people_parts import fbm
    Y, X = np.mgrid[0:size, 0:size]; x, y = (X + .5) / size * 2 - 1, (Y + .5) / size * 2 - 1; r = np.hypot(x, y) * 1.62; a = np.arctan2(y, x); P = np.dstack([np.cos(a) * 3, np.sin(a) * 3, r * .6]); f = fbm(P, 1.6, 4) * .5 + fbm(P, 5, 5, 2) * .6; e = lambda p, q: smooth(p, q, r)[..., None]; white = np.array([.86, .83, .79]) * (1 - .10 * e(.75, 1.5)) - np.array([0, .16, .16]) * e(.9, 1.5) - np.array([.0, .05, .05]) * np.clip(fbm(np.dstack([x * 6, y * 6, 0 * x]), .7, 8), 0, 1)[..., None]
    brown = np.array([.26, .125, .05]) * (1 + .55 * f[..., None]) + np.array([.16, .075, .02]) * np.exp(-((r - .24) / .07) ** 2)[..., None]; brown = brown * (1 - .72 * e(.42, .52)); c = brown * (1 - e(.485, .545)) + white * e(.485, .545); c = c * e(.165, .20) + .012 * (1 - e(.165, .20)); return np.clip(c, 0, 1) ** (1 / 2.2)


def lash(f):
    """Upper and lower lashes of the left eye, standing on the lid edge."""
    out = []
    for up in (1, 0):
        x = np.linspace(1.80, 4.72, 11); u, l = lids(x, f); y = u if up else l; b = np.column_stack([x, y, EYE[2] + np.sqrt(np.clip((ER + .12) ** 2 - (x - EYE[0]) ** 2 - y ** 2, .01, None))]); n = unit(b - EYE); s = .30 + .70 * np.sin(np.pi * np.clip((x - 1.6) / 3.5, 0, 1)) ** .7 * (.8 + .35 * (x - 1.8) / 3); L = (.62 + .30 * f if up else .30 + .08 * f) * s; o = n * .8 + np.array([.0, .42 if up else -.7, .25]) + np.column_stack([(x - 3.0) * .20, 0 * x, 0 * x]); o = unit(o); m = b + o * (L * .55)[:, None]; t = m + unit(o + [0, .75 if up else -.3, 0]) * (L * .5)[:, None]; q = np.linspace(.76, .99, 11); V = np.vstack([b, m, t]); i = np.arange(10); T = np.vstack([np.vstack([np.column_stack([i + k, i + 1 + k, i + 12 + k]), np.column_stack([i + k, i + 12 + k, i + 11 + k])]) for k in (0, 11)])
        out.append(dict(V=V, T=T, N=np.vstack([n, n, n]), uv=np.vstack([np.column_stack([q, np.full(11, v)]) for v in (.01, .5, .99)]), ao=np.full(33, .5)))
    return merge(out)


def teeth():
    """Two rows with gaps drawn by the shape, for an open mouth."""
    out = []
    for up in (1, 0):
        k = 57; a = np.linspace(-1.15, 1.15, k); R = np.column_stack([np.sin(a) * 2.35, 0 * a, -2.9 + np.cos(a) * 2.75]); n = unit(np.column_stack([np.sin(a), 0 * a, np.cos(a)])); bump = .07 * np.abs(np.sin(a / 1.15 * 7 * np.pi / 1.0)) ** .35 - .05; y0, y1 = (-5.95, -6.92) if up else (-8.05, -7.12); rows = []
        for t, d in ((0, -.05), (.25, .0), (.8, .02), (1, -.06)): y = y0 + (y1 - y0) * t; q = R + n * (bump * (.4 if t == 0 else 1) + d - (0 if up else .22))[:, None]; q[:, 1] = y - (.05 * np.abs(np.sin(a / 1.15 * 7 * np.pi)) if t == 1 else 0) * (1 if up else -1); rows.append(q)
        i = np.arange(k - 1); T = []
        for r in range(3): b = r * k; f = [np.column_stack([i + b, i + k + b, i + k + 1 + b]), np.column_stack([i + b, i + k + 1 + b, i + 1 + b])]; T += f if up else [q[:, ::-1] for q in f]
        V = np.vstack(rows); T = np.vstack(T); out.append(dict(V=V, T=T, N=bl.normals(V, T), uv=np.zeros((len(V), 2)), ao=np.repeat([.35, .75, 1, .9], k) * np.tile(.55 + .45 * np.cos(a), 4), low=np.full(len(V), 1. - up)))
    return merge(out)


def glasses():
    """Frame, bridge and temples. Lenses come as a second piece."""
    def pipe(P, r, closed=False, n=6):
        P = np.asarray(P, float); D = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else unit(np.gradient(P, axis=0)); U = unit(np.cross(D, [0.02, 1, .03])); W = np.cross(U, D); a = np.arange(n) / n * 2 * np.pi; V = (P[:, None] + (np.cos(a)[None, :, None] * U[:, None] * r[0] + np.sin(a)[None, :, None] * W[:, None] * r[1])).reshape(-1, 3); m = len(P); i = np.arange(m if closed else m - 1); T = []
        for k in range(n): j = (k + 1) % n; b = (i + 1) % m; T += [np.column_stack([i * n + k, b * n + k, b * n + j]), np.column_stack([i * n + k, b * n + j, i * n + j])]
        return dict(V=V, T=np.vstack(T), N=unit(V - np.repeat(P, n, 0)))
    a = np.arange(28) / 28 * 2 * np.pi; s = lambda v, p=.62: np.sign(v) * np.abs(v) ** p; f = []; L = []
    for sd in (1, -1):
        R = np.column_stack([(3.35 + 2.55 * s(np.cos(a))) * 1.0, -.30 + 1.95 * s(np.sin(a)) - .16 * np.cos(a), .95 - .055 * (2.55 * s(np.cos(a)) + .6) ** 2 * (np.cos(a) > 0)]); R[:, 0] *= sd; f.append(pipe(R, (.16, .15), True)); c = R.mean(0) + [0, 0, .12]; k = len(R); i = np.arange(k); T = np.column_stack([i, (i + 1) % k, np.full(k, k)]); V = np.vstack([R, c]); T = T if sd > 0 else T[:, ::-1]; L.append(dict(V=V, T=T, N=np.tile([0, 0, 1.], (k + 1, 1)))); f.append(pipe([[5.85 * sd, .35, .52], [6.75 * sd, .45, .0], [7.35 * sd, .35, -2.2], [7.6 * sd, .1, -6.4], [7.7 * sd, -.4, -8.8], [7.5 * sd, -1.9, -10.4]], (.09, .22)))
    f.append(pipe([[-.95, .15, 1.0], [-.4, .5, 1.28], [.4, .5, 1.28], [.95, .15, 1.0]], (.14, .14))); return merge(f), merge(L)


# ---- headwear ---------------------------------------------------------------------------------------------------
def turban():
    """Layers of cloth that meet in the middle of the forehead and run down behind the ears."""
    c = Clay([0, -3, -23], [13, 21, 6], .2); B, C = np.array([9.5, 10.2, 11.0]), np.array([0, 5.8, -8.3]); c.ell(C, B - .9, 0, rot(-6, 0, 0)); a = np.linspace(0, np.pi, 15)
    for i in range(8):
        y = 6.4 + 1.38 * i - (5.4 - .42 * i) * smooth(0, 1.75, a) - .25 * smooth(1.8, np.pi, a); k = np.sqrt(np.clip(1 - ((y - C[1]) / (B[1] + .6)) ** 2, .02, 1)); k = np.where(y < C[1], 1 - .012 * (y - C[1]) ** 2 * .6, k); P = np.column_stack([np.sin(a) * (B[0] - .95) * k, y, C[2] + np.cos(a) * (B[2] - .95) * k]); c.tube(P, (1.62 - .03 * i) * (1 + .05 * np.sin(a * 3 + i * 2.1)), .16, n=2)
    c.ell([0, 15.0, -9.0], [3.6, 1.5, 4.6], .5); c.ell([0, .6, -8.2], [7.3, 7.2, 9.1], .3, how='cut'); return c


def scarf(f=1.):
    """Headscarf: tight round the face, folds under the chin, ends on the chest."""
    c = Clay([0, -34, -22], [18, 14.5, 6], .2); c.ell([0, 4.2, -8.8], [8.5, 9.1, 10.1], 0); c.ell([0, -2.6, -8.2], [8.6, 8.2, 8.2], 2.5); c.ell([0, -11.0, -6.6], [6.4, 4.2, 6.2], 2.5); c.tube([[0, -8, -9.6], [0, -17, -9.8]], [7.6, 8.6], 3); c.ell([0, -24.5, -8.8], [14.2, 7.6, 9.6], 5); c.ell([0, -27, -3.2], [9.5, 6.4, 5.8], 3)
    for i in range(6): t = i / 5; c.brush([[0, -11.8 - 2.6 * t, .4 - .9 * t], [3.6, -10.8 - 3.0 * t, -1.6 - .8 * t], [6.9, -6.5 - 5.2 * t, -5.8 - .5 * t], [8.2, 0 - 8 * t, -10.5], [7.4, 5 - 12 * t, -15.4 + 1.5 * t]], .62, .36, 6); c.brush([[0, -13.1 - 2.6 * t, .2 - .9 * t], [3.8, -12.2 - 3.0 * t, -1.8 - .8 * t], [7.0, -8.6 - 5.0 * t, -6.0 - .5 * t], [8.4, -3 - 7.4 * t, -10.9]], .42, -.30, 6)
    for i in range(7): x = 1.0 + i * 1.9; c.brush([[x * .55, -19.5, -.6 - .10 * x], [x * .85, -25, 2.2 - .10 * x * x * .5], [x, -31, 2.6 - .09 * x * x]], .7, .30 if i % 2 else -.30, 4)
    c.ell([0, -2.55, -3.4], [5.95, 8.75, 9.5], .5, how='cut'); a = np.linspace(-np.pi / 2, np.pi / 2, 15); c.tube(np.column_stack([np.cos(a) * 6.05, -2.55 + np.sin(a) * 8.75, -4.1 - 1.9 * np.cos(a) ** 2 + 1.7 * np.sin(a) * (np.sin(a) > 0) + 3.3 * np.clip(-np.sin(a), 0, 1) ** 2 * 1.0]), .42, .35, n=2); c.field([0, -34, -22], [18, -27, 6], lambda X, Y, Z: -(Y + 30.5 - .028 * X * X), .3, 'and'); return c


def ghutra():
    """White cloth that falls from the crown over the shoulders."""
    c = Clay([0, -33, -24], [17, 14.5, 5], .22); c.ell([0, 4.4, -8.8], [8.3, 8.7, 10.0], 0); c.tube([[4.6, 4, -10], [6.8, -5, -9.6], [9.0, -15, -8.6], [10.6, -24, -7.4]], [4.4, 3.6, 3.7, 4.0], 3, n=4); c.tube([[0, 2, -14], [0, -8, -15.0], [0, -18, -16.6], [0, -27, -17.2]], [5.2, 4.8, 4.8, 5.2], 5, n=3); c.tube([[4, -2, -14], [6.5, -14, -14.2], [8, -25, -14]], [4.4, 4.4, 4.8], 4, n=3)
    for i in range(6): t = i / 5; c.brush([[7.8 - 6.5 * t, 5.5, -5.5 - 12 * t], [9.3 - 7 * t, -6, -6.0 - 13 * t], [12.4 - 9.2 * t, -18, -5.0 - 15.5 * t], [14.0 - 10 * t, -29, -4.4 - 16.6 * t]], [.5, .7, .9, 1.0], [.15, .5, .7, .8], 5); c.brush([[7.0 - 6.3 * t, 4, -7 - 12 * t], [8.6 - 7.0 * t, -8, -7.4 - 12.6 * t], [11.6 - 9 * t, -20, -6.8 - 15 * t], [13 - 10 * t, -29, -6.4 - 15.6 * t]], [.4, .6, .7, .8], [-.10, -.45, -.6, -.7], 5)
    c.field([0, -33, -24], [17, 8, 5], lambda X, Y, Z: -(Z + 4.6 + .035 * (6.0 - Y) ** 1 * 1.0 + np.clip(Y - 5.4, -20, 0) * .02) + (Y > 6.2) * 9, .5, 'cut'); c.ell([0, -2.4, -5], [6.35, 8.4, 8.5], .6, how='cut'); c.tube([[0, -10, -8], [0, -40, -9]], [6.9, 10.5], 1.2, 'cut'); c.field([0, -34, -24], [17, -24, 5], lambda X, Y, Z: -(Y + 28.5), .3, 'and'); return c


def drape():
    """Dupatta: a long cloth over the left shoulder, round the neck, both ends in front."""
    c = Clay([-19, 72, -18], [19, 158, 20], .35, False)
    for k in range(4):
        u = (k - 1.5); L = [[-8.6 + u * 2.2, 76 + k, 13.0], [-8.8 + u * 2.4, 98, 13.2], [-9.4 + u * 2.4, 118, 13.6], [-9.6 + u * 2.0, 133, 11.6], [-9.0 + u * 1.3, 144, 6.5 - u * .3], [-7.4 + u * .7, 150.0 - u * .5, -1.5 - u * .5], [-3.8, 150.3 - u * 1.2, -8.2 - abs(u) * .4], [0, 150.0 - u * 1.3, -9.9], [3.8, 150.3 - u * 1.2, -8.2 - abs(u) * .4], [7.4 - u * .7, 150.0 - u * .5, -1.5 - u * .5], [9.0 - u * 1.3, 144, 6.5 - u * .3], [9.6 - u * 2.0, 133, 11.6], [9.4 - u * 2.4, 118, 13.6], [8.8 - u * 2.4, 98, 13.2], [8.6 - u * 2.3, 82 + k, 13.0]]; c.tube(L, [1.35] * 4 + [1.15, .95, .9, .9, .9, .95, 1.15] + [1.35] * 4, .7, n=3)
    return c


def agal():
    """Two black cords on the ghutra."""
    a = np.arange(40) / 40 * 2 * np.pi; out = []
    for y, k in ((8.5, 1.0), (9.75, .965)):
        P = np.column_stack([np.sin(a) * 7.75 * k, y + .75 * np.cos(a), -8.9 + np.cos(a) * 9.2 * k]); D = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)); U = unit(np.cross(D, [0, 1, 0])); W = np.cross(U, D); b = np.arange(6) / 6 * 2 * np.pi; V = (P[:, None] + .62 * (np.cos(b)[None, :, None] * U[:, None] + np.sin(b)[None, :, None] * W[:, None])).reshape(-1, 3); i = np.arange(40); T = []
        for q in range(6): j = (q + 1) % 6; n = (i + 1) % 40; T += [np.column_stack([i * 6 + q, n * 6 + q, n * 6 + j]), np.column_stack([i * 6 + q, n * 6 + j, i * 6 + j])]
        out.append(dict(V=V, T=np.vstack(T), N=unit(V - np.repeat(P, 6, 0))))
    return merge(out)


def hat(kind):
    """cap = round cap with a peak, helmet = hard hat."""
    c = Clay([0, 1, -21], [13, 16, 13], .16)
    if kind == 'cap':
        c.ell([0, 5.4, -8.5], [8.15, 7.7, 9.9], 0, rot(-6, 0, 0)); c.field([0, 0, -21], [13, 9, 13], lambda X, Y, Z: Y - (3.5 + .11 * (Z + 8)), .1, 'cut'); c.brush([[0, 5.7, 1.35], [5.2, 5.3, -2.2], [8.1, 4.6, -7.5], [5.8, 4.0, -15.6], [0, 3.7, -18.2]], .14, -.12, 5); c.brush([[0, 13.2, -8], [0, 9.5, -.5], [0, 5.6, 1.6]], .12, -.10, 4); c.brush([[0, 13.2, -8], [5, 11, -5.0], [7.4, 5.6, -5.0]], .12, -.10, 4); c.brush([[0, 13.2, -8], [5, 10.6, -12], [7.0, 4.6, -13]], .12, -.10, 4); c.ell([0, 13.2, -8.2], [.7, .35, .7], .2)
        c.field([0, 0, -4], [9, 7, 9], lambda X, Y, Z: np.maximum(np.sqrt((X / 6.9) ** 2 + ((Z + 1.6) / 9.0) ** 2) * 6.9 - 6.9, np.abs(Y - (4.9 - .034 * X * X - .014 * np.clip(Z, 0, 9) ** 2)) - .16), .25); c.ell([0, .8, -8.5], [7.4, 9.6, 9.3], .1, how='cut')
    else:
        c.ell([0, 5.0, -8.4], [9.2, 9.0, 11.1], 0); c.field([0, 0, -21], [13, 9, 13], lambda X, Y, Z: Y - 4.3, .1, 'cut'); c.field([0, 0, -21], [13, 9, 13], lambda X, Y, Z: np.maximum(np.sqrt((X / 10.2) ** 2 + ((Z + 7.8) / (12.2 + 2.0 * (Z > -7.8))) ** 2) * 10.2 - 10.2, np.abs(Y - (4.7 - .06 * np.clip(Z, 0, 9))) - .22), .4); top = lambda x, z: 5.0 + 9.0 * np.sqrt(np.clip(1 - (x / 9.2) ** 2 - ((z + 8.4) / 11.1) ** 2, 0, 1)); zz = np.linspace(-16.5, .2, 9); c.tube([[0, top(0, z) - .35, z] for z in zz], .95, .6); c.tube([[2.8, top(2.8, z) - .15, z] for z in zz], .5, .5); c.ell([0, 2.4, -8.4], [8.2, 10.4, 10.0], .1, how='cut')
    return c
