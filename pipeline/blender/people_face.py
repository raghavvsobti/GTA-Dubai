"""Heads for people.py: the sculpt, the skin as a function of the place in space, and the single hairs in the skin. cm, origin between the eyes, x = the person's left, y = up, z = forward."""
import numpy as np
from people_sculpt import Clay, F, rot, spline

EYE = np.array([3.2, 0, -1.25]); ER = 1.2
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def fbm(P, f, seed=0, octaves=4):
    """Smooth noise at points, about -1..1. f = waves per cm."""
    from scipy.ndimage import map_coordinates
    g = np.random.default_rng(seed).normal(size=(48, 48, 48)).astype(np.float32); out = 0; a = 1
    for o in range(octaves): out = out + a * map_coordinates(g, (P * f * 2 ** o + o * 7.3).reshape(-1, 3).T, order=1, mode='grid-wrap').reshape(P.shape[:-1]); a *= .5
    return out / 1.6




def ear(c, s=1.):
    # ear space: a = back, b = up, o = out from the head
    B = np.array([6.75, -1.7, -8.3]); a = np.array([.40, .10, -.9]); a /= np.linalg.norm(a); b = np.array([.13, .97, -.20]); b -= a * (b @ a); b /= np.linalg.norm(b); o = np.cross(b, a); o *= np.sign(o[0]); P = lambda x, y, z: B + s * (x * a + y * b + z * o); q = lambda *l: np.array(l) * s
    c.tube([P(.0, -2.3, .0), P(.7, -1.3, .25), P(1.45, .4, .45), P(1.2, 1.9, .35), P(.2, 1.7, .1)], q(.5, .8, .85, .7, .6), .6, n=3)
    c.tube([P(.1, .35, .35), P(-.1, 1.5, .35), P(.4, 2.7, .55), P(1.4, 3.0, .72), P(2.3, 2.3, .88), P(2.5, .9, .92), P(2.1, -.7, .85), P(1.3, -2.0, .62), P(.7, -2.7, .5)], q(.2, .28, .31, .34, .35, .33, .30, .30, .36), .22, n=5)
    c.ell(P(.45, -2.55, .38), q(.62, .72, .40), .45); c.brush([P(.7, 2.1, .95), P(1.6, 1.9, 1.1), P(1.85, .8, 1.2), P(1.5, -.6, 1.1)], q(.28, .3, .28, .26), -.40 * s, 4)
    c.tube([P(1.0, 1.7, .65), P(1.25, .7, .85), P(1.0, -.7, .85), P(.45, -1.55, .75)], q(.2, .26, .26, .24), .2, n=4); c.tube([P(1.2, .8, .8), P(.6, 1.25, .6)], .16 * s, .2); c.ell(P(.5, -.35, 1.0), q(.62, .95, .75), .25, how='cut'); c.ell(P(-.3, -.6, .62), q(.35, .5, .36), .3)




GAP = .20  # half height of the open mouth in the clay
def lids(X, f=0.):
    t = np.clip((X - 1.66) / 3.08, 0, 1); w = lambda q: np.maximum(np.sin(np.pi * np.clip(q, 0, 1)), 0); b = -.20 + .26 * t - .10 * t * (1 - t)
    return b + (.55 + .08 * f) * w(t ** .80) ** .95, b - (.43 + .02 * f) * w(t ** 1.15) ** 1.15


def slit(X): return -6.98 - .10 * np.exp(-(X / .45) ** 2) + .05 * np.exp(-((np.abs(X) - 1.0) / .6) ** 2) - .06 * np.clip(np.abs(X) / 2.5, 0, 1) ** 3, GAP * np.sqrt(np.clip(1 - (X / 2.5) ** 2, 0, 1))


def head(step=.1, f=0., neck=True):
    mx = lambda a, b: a + (b - a) * f; c = Clay([0, -31, -20.5] if neck else [0, -14, -20.5], [15, 13, 4.8] if neck else [9.5,13,4.8], step)
    # skull
    c.ell([0, 4.2, -9.5], [7.45, 7.4, 8.9], 0); c.ell([0, 4.0, -5.6], [6.35, 7.2, 5.9], 2.5); c.ell([0, -1.2, -5.7], [mx(6.15, 5.95), 7.2, 5.6], 2.2); c.ell([0, -5.0, -4.6], [mx(4.85, 4.6), 5.4, 4.8], 2.6)
    # jaw bone, cheek bone, chewing muscle
    j = mx(1, .90); c.tube([[0, mx(-10.15, -9.6), -1.0], [1.7 * j, mx(-10.05, -9.45), -1.35], [3.95 * j, mx(-8.7, -8.1), -4.3], [4.75 * j, mx(-6.8, -6.2), -7.0], [5.55 * j, -2.2, -8.3]], [1.30, 1.25, 1.10, 1.05, 1.0], 2.8)
    c.tube([[3.9, -2.7, -1.7], [5.35, -2.2, -3.2], [6.1, -1.7, -5.4], [6.2, -1.1, -8.0]], np.array([.80, .62, .18, .05]) * mx(1, 1.02), 3.4); c.brush([[5.35, -4.6, -5.2]], [2.2], mx(-.10, -.08)); c.ell([5.0 * j, -5.4, -6.2], [1.0, 2.6, 1.9], 2.4)
    if neck:
        n = mx(1, .80); c.tube([[0, -7, -8.9], [0, -13, -9.2], [0, -20, -10.4]], [5.15 * n, 5.3 * n, 5.9 * n], 2.2); w = mx(1, .87); c.tube([[.9, -1.5, -13.4], [1.0, -8, -11.6], [1.4, -15, -11.4]], np.array([3.1, 3.2, 3.6]) * n, 3)
        c.ell([0, -31, -9.4], np.array([17, 9.6, 9.5]) * [w, 1, mx(1, .9)], 4.5); c.tube([[2, -17.5, -12.5], [9 * w, -20.5, -11.4], [16 * w, -23, -10.4]], np.array([4.6, 4.4, 4.4]) * w, 4)
        c.brush([[4.6 * n, -7.5, -10.3], [3.6 * n, -12.5, -6.6], [1.7 * n, -19.6, -4.4]], [1.3, 1.2, .9], [.2, mx(.38, .26), .45], 5); c.brush([[1.3, -20.6, -2.6], [6, -20.4, -2.6], [12, -19.9, -5.5]], .8, .35, 4); c.brush([[0, -20.6, -2.5]], .9, -.5)
        if f < .5: c.ell([0, -12.8, -4.45], [1.0, 1.4, 1.0], 1.1)
    # brow ridge, temples, sockets
    c.brush([[.3, 1.55, .7], [1.6, 1.75, .75], [3.2, 2.0, .45], [4.7, 1.75, -.7], [5.7, .7, -2.5]], [.7, .75, .8, .8, .9], np.array([.26, .42, .40, .42, .3]) * mx(1, .30), 5); c.brush([[6.2, 2.6, -4.6]], [2.2], mx(-.32, -.2))
    c.brush([[2.1, .75, .5], [3.3, .75, .3], [4.5, .45, -.6]], [.85, .95, .9], np.array([-.75, -.80, -.55]) * mx(1, .85), 5); c.brush([[1.6, .0, .6]], [.7], mx(-.55, -.5)); c.brush([[2.4, -1.0, .3], [3.6, -1.1, .1], [4.6, -.7, -.8]], [.7, .7, .7], np.array([-.55, -.50, -.45]), 4)
    c.brush([[3.4, -3.3, -.1]], [1.7], mx(.34, .42)); c.brush([[4.9, -2.7, -1.9]], [1.5], mx(.18, .30)); c.brush([[4.1, -7.2, -2.9]], [1.8], mx(.12, .22))
    # muzzle and chin
    c.ell([0, -6.9, -1.75], [3.15, 2.7, 2.75], 1.5); c.ell([0, mx(-10.05, -9.6), -.25], [mx(1.75, 1.35), 1.15, 1.25], 1.4); c.brush([[.75, -10.4, .75]], [.7], mx(.08, .04)); c.brush([[2.3, -9.3, -.3]], [1.1], .14)
    # nose
    w = mx(1, .87); c.tube([[0, 1.0, .05], [0, .1, .20], [0, -1.1, .72], [0, -2.3, 1.22], [0, -3.2, 1.52]], np.array([.60, .58, .64, .68, .70]) * mx(1, .92), 1.35, n=4)
    c.ell([0, -3.72, mx(1.72, 1.55)], np.array([.80, .70, .82]) * w, .55); c.ell([.36 * w, -3.80, mx(1.90, 1.74)], [.46, .46, .5], .4); c.ell([1.10 * w, -4.05, .80], np.array([.58, .60, .92]) * w, .8); c.tube([[0, -4.62, .75], [0, -4.42, 1.6], [0, -4.1, 2.1]], [.30, .26, .30], .3)
    c.tube([[1.05 * w, -3.15, .95], [1.62 * w, -3.42, .72], [1.90 * w, -3.95, .42], [1.80 * w, -4.55, .30]], np.array([.02, .06, .09, .05]), .40, 'cut', 6)
    c.tube([[.58 * w, -5.1, 1.35], [.60 * w, -4.5, 1.2], [.52 * w, -3.7, .9]], np.array([.25, .30, .2]) * w, .16, 'cut', 3)
    # lips
    L = mx(1, 1.10); c.tube([[0, -6.48, 1.02], [.50, -6.42, 1.05], [1.35, -6.66, .70], [2.45, -7.02, -.25]], np.array([.36, .38, .32, .12]) * L, .5, n=5); c.tube([[0, -7.52, .92], [.85, -7.50, .84], [1.75, -7.28, .34], [2.45, -7.06, -.25]], np.array([.48, .46, .34, .12]) * L, .5, n=5)
    c.brush([[0, -5.2, 1.1], [0, -6.0, 1.4]], [.24, .24], -.12); c.brush([[.42, -5.2, 1.15], [.48, -5.95, 1.45]], .2, .06); c.brush([[0, -8.55, .9], [1.2, -8.45, .65]], [.55, .5], mx(-.26, -.22)); c.brush([[0, -6.13, 1.5], [.45, -5.92, 1.5], [1.4, -6.22, 1.05], [2.35, -6.86, .05]], .10, .035, 5); c.brush([[0, -6.62, 1.5]], .26, .04)
    c.brush([[2.0, -4.3, .5], [2.75, -5.5, .1], [3.15, -6.9, -.7]], [.38, .42, .5], np.array([-.15, -.10, -.05]) * mx(1, .6), 5); c.brush([[2.62, -7.05, -.30]], .28, -.12)
    def gap(X, Y, Z): cy, g = slit(X); return np.maximum(np.maximum(np.abs(Y - cy) - g, np.abs(X) - 2.45), -3.2 - Z)
    c.field([0, -7.6, -3.2], [2.55, -6.4, 2.2], gap, .10 if GAP > .1 else .16, 'cut')
    # eyelids
    c.ell(EYE, [1.35, 1.35, 1.34], .42); c.brush([[1.72, .42, -.1], [2.3, .80, .05], [3.1, .98, .10], [4.1, .82, -.35], [5.0, .30, -1.2]], [.10, .11, .12, .12, .12], [-.06, -.16, -.18, -.17, -.06], 6); c.brush([[2.3, 1.25, .3], [3.3, 1.42, .3], [4.5, 1.05, -.4]], .32, mx(.10, .05), 5); c.brush([[2.0, -1.0, -.1], [3.2, -1.25, .15], [4.4, -1.0, -.4]], .42, .13, 4); c.brush([[1.55, -.2, -.35]], .16, -.10); c.brush([[1.36, -.18, .1]], .22, .06)
    def slot(X, Y, Z): u, l = lids(X, f); return np.maximum(np.maximum(np.maximum(Y - u, l - Y) * .9, np.maximum(1.60 - X, X - 4.78)), EYE[2] - .2 - Z)
    c.field([1.5, -1, -1.5], [5, 1, 2], slot, .07, 'cut'); c.ell(EYE, [ER + .012] * 3, .03, how='cut'); c.ell([1.84, -.24, -.86], [.27, .19, .30], .08); c.ell([4.58, -.10, -1.86], [.34, .34, .30], .08); ear(c, mx(.96, .90)); return c


# ---- paint: everything is a function of the place in space, so the same code serves preview and picture ----------
g3 = lambda P, c, s: np.exp(-(((np.abs(P[..., 0]) - c[0]) / s[0]) ** 2 + ((P[..., 1] - c[1]) / s[1]) ** 2 + ((P[..., 2] - c[2]) / s[2]) ** 2))


def cells(P, s, seed=1, stretch=(1, 1, 1)):
    """Distances to the nearest and second nearest of loose points, in cells."""
    from scipy.spatial import cKDTree
    q = P * np.array(stretch) / s; c = np.unique(np.floor(q).astype(np.int32), axis=0); r = np.array([(a, b, d) for a in (-1, 0, 1) for b in (-1, 0, 1) for d in (-1, 0, 1)]); c = np.unique((c[:, None] + r[None]).reshape(-1, 3), axis=0)
    h = np.sin(c @ np.array([[127.1, 269.5, 419.2], [311.7, 183.3, 371.9], [74.7, 246.1, 124.6]]) + seed) * 43758.5453; t = cKDTree(c + (h - np.floor(h)) * .9 + .05); d, i = t.query(q, k=2, workers=2); return d[:, 0], d[:, 1], i[:, 0]


def lipmask(P, f=0.):
    x = np.abs(P[..., 0]); y = P[..., 1]; t = np.clip(x / 2.5, 0, 1); up = -6.10 + .12 * np.exp(-((x - .48) / .30) ** 2) - .09 * np.exp(-(x / .20) ** 2) - .86 * t ** 1.9; dn = -8.02 - .05 * f + .96 * t ** 2.6; e = .07; return smooth(-e, e, up - y) * smooth(-e, e, y - dn) * smooth(2.62, 2.35, x) * smooth(-3.0, -1.8, P[..., 2])


def tone(P, N, f=0., age=.35, seed=5):
    """Colour as a share of the skin tone."""
    c = np.ones(P.shape, np.float32); x = np.abs(P[..., 0]); y, z = P[..., 1], P[..., 2]
    def tint(w, k): c[...] *= 1 - w[..., None] * (1 - np.array(k, np.float32))
    G = lambda *a: g3(P, *a); big = fbm(P, .30, seed); mid = fbm(P, 1.1, seed + 1); fine = fbm(P, 4.5, seed + 2, 3); face = smooth(-10, -5, z)
    red = np.clip(G((3.9, -3.4, -.8), (1.7, 1.5, 2.5)) * .75 + G((0, -4.0, 1.9), (1.4, .8, 1.6)) * .85 + G((1.6, -4.2, .8), (.6, .6, 1.2)) * .5 + G((8.2, -1.5, -10), (1.6, 3.6, 3)) * .9 + G((0, -10.2, .4), (1.3, .8, 1.5)) * .3 + G((0, 5.6, .2), (4, 2, 3)) * .12, 0, 1); tint(red * (.75 + .35 * mid), (1.03, .80, .77))
    tint(np.clip(G((3.2, -.95, .1), (1.5, .55, 1.2)) + G((1.7, -.5, .2), (.5, .7, .8)) * .8, 0, 1) * (.42 + .3 * age), (.76, .68, .70)); tint(G((3.2, .85, .1), (1.7, .5, 1.2)) * .5, (.82, .72, .70)); tint(G((0, -6.4, 1), (2.8, 1.7, 2.5)) * .26, (.86, .80, .76)); tint(G((0, 4.6, 0), (4.6, 2.8, 5)) * .30, (.88, .85, .83)); tint(G((5.6, 1.6, -4), (1.2, 2, 3)) * .3, (.86, .82, .80)); tint(smooth(-10.5, -13, y) * .5, (.90, .84, .80)); tint(G((3.1, 1.3, .3), (1.6, .35, 1)) * .25, (1.08, 1.06, 1.04))
    tint(np.clip(.5 + .6 * big, 0, 1) * .55, (.93, .885, .86)); tint(np.clip(mid, 0, 1) * .45, (.90, .84, .81)); tint(np.clip(-mid, 0, 1) * .3, (1.05, 1.03, 1.0)); tint(np.clip(fine - .25, 0, 1) * .55, (.84, .74, .70)); tint(np.clip(-fine - .3, 0, 1) * .4, (1.06, 1.05, 1.02))
    d, _, i = cells(P, 1.7, 9); k = np.sin(i * 12.9898) * 43758.5; k = k - np.floor(k); tint(smooth(.045 + .05 * (k > .93), .02, d) * (k > .80) * (.4 + .5 * (k > .9)), (.40, .28, .24))  # moles and freckles
    lip = lipmask(P, f); tint(lip, (.86, .66 - .10 * f, .65 - .07 * f)); w = np.clip(fbm(P * [4.5, .6, 1.5], .9, seed + 5, 2) + .25, 0, 1); tint(lip * w * .55, (.80, .70, .70)); tint(lip * smooth(-6.7, -6.2, y) * .30, (.80, .74, .74)); cy = slit(P[..., 0])[0]; tint(np.exp(-((y - cy) / .09) ** 2) * smooth(2.5, 2.1, x) * smooth(-3, -1, z), (.45, .26, .25)); tint(np.exp(-((y - cy) / .5) ** 2) * (x < 2.4) * smooth(.35, -.25, z) * smooth(-5, -4, z), (.30, .13, .13))
    u, l = lids(x, f); m = (x > 1.5) & (x < 5) & (z < .4); near = np.exp(-(np.minimum(np.abs(y - u), np.abs(y - l)) / .10) ** 2) * m * face; tint(near * .55, (.62, .42, .40)); tint(G((1.80, -.22, -.7), (.24, .22, .4)), (.95, .52, .48)); r = np.sqrt(((np.stack([x, y, z], -1) - EYE) ** 2).sum(-1)); tint(smooth(1.30, 1.22, r) * .8, (.80, .42, .40))
    q = P.reshape(-1, 3); o = pores(q)[0].reshape(x.shape); tint(o * oily(P) * .42, (.76, .66, .62)); return np.clip(c, 0, 1.4), lip


def oily(P): G = lambda *a: g3(P, *a); return np.clip(G((0, -3.6, 1.6), (1.7, 1.5, 2.5)) + G((2.6, -3.4, .4), (1.6, 1.6, 2)) * .85 + G((0, -9.6, .6), (1.8, 1.2, 2)) * .6 + G((0, 4, .6), (3.6, 2.6, 3)) * .5 + .18, 0, 1)


def pores(q):
    d, e, _ = cells(q, .125, 3); a, b, _ = cells(q, .060, 4); return smooth(.42, .08, d), smooth(.30, .0, b - a)


def folds(f=0., age=.35):
    """Lines of the face: path, width, depth in cm."""
    out = []; A = age
    for i, y in enumerate((3.5, 4.4, 5.3, 6.1)): out.append(([[0, y + .12, .75], [1.6, y, .7], [3.2, y + .25, .2], [4.7, y + .05, -1.0]], .10, .030 * A * (1 - .5 * f)))
    out += [([[.55, 1.0, .9], [.62, 1.7, .95], [.50, 2.5, .95]], .09, .035 * A)]
    for a in (-22, -4, 14, 30): r = np.radians(a); out.append(([[5.05, -.05 + np.sin(r) * .25, -1.3], [5.5, np.sin(r) * .75, -1.9], [6.0, np.sin(r) * 1.45, -2.9]], .055, .030 * A))
    out += [([[1.9, -.75, 0], [2.7, -1.15, .1], [3.6, -1.25, 0], [4.5, -.95, -.6]], .07, .030 * A + .006), ([[2.0, -1.25, .1], [2.8, -1.75, .15], [3.7, -1.85, .0]], .09, .022 * A), ([[2.05, -4.2, .6], [2.7, -5.2, .25], [3.1, -6.3, -.3], [3.2, -7.2, -.8]], .14, .055 * A + .012), ([[2.75, -7.2, -.35], [3.0, -8.0, -.6], [2.9, -8.8, -.6]], .10, .030 * A)]
    for y in (-13.6, -16.2): out.append(([[0, y - .4, -3.6], [3, y, -4.8], [5.2, y + .9, -8.5]], .10, .045 * A + .01))
    return out


def height(P, f=0., age=.35):
    """Fine relief in cm."""
    s = P.shape[:-1]; q = P.reshape(-1, 3); x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]; o, l = pores(q); lip = lipmask(q, f); w = oily(q); h = -(.0058 * o * w + .0020 * l) * (1 - lip) + .0035 * fbm(q, 7, 21, 2) * (1 - lip); a, b, _ = cells(q, .17, 8, (1, .22, .6)); h -= lip * (.011 * smooth(.35, 0, b - a) + .004 * l)
    Q = np.stack([x, y, z], -1)
    for pts, wd, dp in folds(f, age):
        c = spline(np.array(pts, float), 6); lo, hi = c.min(0) - .6, c.max(0) + .6; m = np.nonzero(((Q > lo) & (Q < hi)).all(1))[0]
        if not len(m): continue
        best = np.full(len(m), 9.); T = np.zeros(len(m)); wob = Q[m] + .07 * np.stack([fbm(q[m], .9, k, 2) for k in (31, 32, 33)], -1)
        for i in range(len(c) - 1): v = c[i + 1] - c[i]; t = np.clip(((wob - c[i]) @ v) / (v @ v), 0, 1); d = np.linalg.norm(wob - c[i] - t[:, None] * v, axis=1); T = np.where(d < best, (i + t) / (len(c) - 1), T); best = np.minimum(best, d)
        h[m] -= dp * np.sin(np.pi * np.clip(T, .02, .98)) ** .5 * (np.exp(-(best / wd) ** 2) - .35 * np.exp(-((best - 2.2 * wd) / wd) ** 2)) * (.75 + .5 * fbm(q[m], .8, 41, 2))
    return h.reshape(s)


def iris(d, seed=2):
    """Colour of the eyeball for unit directions d around z = forward (N, 3)."""
    r = np.random.default_rng(seed); a = np.arccos(np.clip(d[:, 2], -1, 1)); R = a / .50; t = np.arctan2(d[:, 1], d[:, 0]); T = np.stack([np.cos(t) * 3, np.sin(t) * 3, 0 * t], -1); fib = fbm(np.stack([np.cos(t) * 17, np.sin(t) * 17, R * 2.2], -1), 1.0, 51, 3); fib2 = fbm(np.stack([np.cos(t) * 2.4, np.sin(t) * 2.4, R * 2.], -1), 1.0, 52, 2); pup = .34; q = np.clip((R - pup) / (1 - pup), 0, 1)
    k = np.array([.062, .026, .011]) * (1 + .60 * fib[:, None]) * (1 + .3 * fib2[:, None]); k = k * (1 + 1.1 * np.exp(-((q - .22) / .13) ** 2)[:, None] * [1.2, .9, .6]); k *= (1 - .78 * smooth(.72, 1.02, R))[:, None]; k *= smooth(pup - .03, pup + .05, R)[:, None] * .97 + .03
    s = np.array([.66, .63, .585]) * (1 - .10 * smooth(1.3, 3.2, R)[:, None] * [.2, 1, 1.1]); v = np.abs(fbm(d * 5.5 + 2 * fbm(d, 2.2, 54, 2)[:, None], 1.1, 53, 3)); s = s * (1 - .30 * (smooth(.045, .0, v) * smooth(1.35, 2.6, R))[:, None] * [.25, 1, 1]); e = smooth(.94, 1.07, R)[:, None]; return k * (1 - e) + s * e


# ---- faces that differ ------------------------------------------------------------------------------------------
def _table():
    import json, os
    return json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/render/faces.json')))


def shift(V, face, N=None):
    """Moves points of the head to the face of a person: soft pushes from src/render/faces.json. The game does the same in src/render/face.ts."""
    t = _table()['push']; d = np.zeros_like(V); s = np.where(V[:, 0] < 0, -1., 1.); X = V * np.column_stack([s, np.ones(len(V)), np.ones(len(V))]); M = None if N is None else N.copy()
    for k, a in face.items():
        for c, r, m in t.get(k, ()):
            c, r, m = map(np.array, (c, r, m)); w = np.exp(-(((X - c) / r) ** 2).sum(1)) * a; q = np.column_stack([s * m[0] * (np.clip(X[:, 0] / .8, 0, 1) if m[0] else 1), np.full(len(V), m[1]), np.full(len(V), m[2])]); d += q * w[:, None]
            if N is not None: g = -2 * (X - c) / r ** 2 * w[:, None]; g[:, 0] *= s; M -= (q * N).sum(1)[:, None] * g
    return (V + d) if N is None else (V + d, M / np.linalg.norm(M, axis=1, keepdims=True))


# ---- hairs in the skin ------------------------------------------------------------------------------------------
def brow_line(f): return np.array([[1.15, 1.42, .46], [2.1, 1.80 + .05 * f, .44 - .14 * f], [3.3, 2.16 + .18 * f, .38 - .12 * f], [4.4, 2.06 + .2 * f, .26 - .08 * f], [5.35, 1.50 + .2 * f, .09]])


def brow_hairs(n, f, r):
    """Root (x, y), direction (x, y), length and strength of the hairs of the left eyebrow."""
    b = spline(brow_line(f), 12); q = r.random(n) ** .92 * (len(b) - 1.01); i = q.astype(int); m = b[i] + (b[i + 1] - b[i]) * (q - i)[:, None]; d = (b[i + 1] - b[i])[:, :2]; d /= np.linalg.norm(d, axis=1, keepdims=True); t = q / len(b); o = np.clip(r.normal(0, .48, n), -1.15, 1.15); a = np.radians((74 * (1 - t) ** 2.4 + 6) - o * 24 * smooth(.1, .4, t) + r.normal(0, 7, n)); h = np.column_stack([d[:, 0] * np.cos(a) - d[:, 1] * np.sin(a), d[:, 0] * np.sin(a) + d[:, 1] * np.cos(a)]); p = m[:, :2] + np.column_stack([-d[:, 1], d[:, 0]]) * (o * m[:, 2])[:, None]; return p, h, r.uniform(.40, .85, n) * (1 - .35 * t) * (.7 + .3 * smooth(0, .15, t)), r.uniform(.6, 1, n)


def draw_hairs(size, V, T, uv, root, way, length, wide, value, tri, curl=0., up=2):
    """Hairs on the mesh into a picture. root = points on the triangles tri, way = direction in space, wide in cm."""
    from PIL import Image, ImageDraw
    S = size * up; im = Image.new('L', (S, S)); dr = ImageDraw.Draw(im); A = V[T[tri]]; e1, e2 = A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]; U = uv[tri]; f1, f2 = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; g11, g12, g22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1); D = np.maximum(g11 * g22 - g12 ** 2, 1e-12)
    def plane(v): a, b = (v * e1).sum(1), (v * e2).sum(1); return (g22 * a - g12 * b) / D, (g11 * b - g12 * a) / D
    a, b = plane(root - A[:, 0]); P = U[:, 0] + a[:, None] * f1 + b[:, None] * f2; n = np.cross(e1, e2); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); w = way - n * (way * n).sum(1)[:, None]; w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9); a, b = plane(w); Q = a[:, None] * f1 + b[:, None] * f2; a, b = plane(np.cross(n, w)); C = a[:, None] * f1 + b[:, None] * f2; px = np.linalg.norm(Q, axis=1) * S
    order = np.argsort(value); t = np.array([0, .3, .6, .85, 1.])
    for i in order:
        k = curl[i] if np.ndim(curl) else curl; X = (P[i] + np.outer(t * length[i], Q[i]) + np.outer(t ** 2 * length[i] * k, C[i])) * S; X[:, 1] = S - X[:, 1]; w0 = wide[i] * px[i]; X = [tuple(q) for q in X.tolist()]; v = int(value[i] * 255); dr.line(X[:4], fill=v, width=max(1, round(w0))); dr.line(X[3:], fill=int(v * .7), width=max(1, round(w0 * .5)))
    return np.asarray(im.resize((size, size), Image.BOX), np.float32)[::-1] / 255


def scatter(V, T, density, r):
    """Random points on the triangles. density = points per square cm at a place (N, 3) -> N."""
    A = V[T]; ar = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1) / 2; top = density(A.reshape(-1, 3)).reshape(-1, 3).max(1); n = r.poisson(ar * top); t = np.repeat(np.arange(len(T)), n); a, b = r.random((2, len(t))); m = a + b > 1; a[m], b[m] = 1 - a[m], 1 - b[m]; p = A[t, 0] + a[:, None] * (A[t, 1] - A[t, 0]) + b[:, None] * (A[t, 2] - A[t, 0]); k = r.random(len(t)) * top[t] < density(p); return p[k], t[k]
