"""Cuts and beards for people.py: small cards with the tufts of people_strands.py, laid over the head in layers from the skin outwards. Head space, cm. The shortest hairs are painted into the skin, see people_face.py."""
import numpy as np
from people_face import EYE, ER, lids, scatter, shift, smooth
from people_hair import beard_zone, scalp
from people_strands import CELL

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
OFF = .25, .0  # start of the drawn hairs in a cell


def lay(sk, root, way, length, lift, seg, weight=0., low=.04, turn=.5):
    """Paths of many hairs at once: (n, seg, 3). way(q, t) = wished direction, lift(t) = wished height over the skin per card, weight = how much gravity takes over."""
    n = len(root); P = [sk.on(root, .02)]; st = (length / (seg - 1))[:, None]; d = None
    for i in range(1, seg):
        t = i / (seg - 1); q = P[-1]; nr = sk.out(q); w = way(q, t); w = w - nr * (w * nr).sum(1)[:, None]; w = unit(w); d = w if d is None else unit(d * (1 - turn) + w * turn + np.array([0, -1., 0]) * (weight * t)[:, None] if np.ndim(weight) else d * (1 - turn) + w * turn + np.array([0, -1., 0]) * weight * t)
        a = lift(t); b = lift(t - 1 / (seg - 1)); up = (a - b)[:, None]; e = q + unit(d * np.sqrt(np.maximum(st ** 2 - up ** 2, (st * .25) ** 2)) + nr * up) * st; h = sk.dist(e); e = e + sk.out(e) * (np.maximum(low, a) - h)[:, None] * (.85 if not np.ndim(weight) and weight == 0 else np.where(h < low, 1, .25)[:, None] if 0 else .85); P.append(e)
    return np.stack(P, 1)


def cards(sk, P, width, cell, col, r, roll=.25, shade=1., v=(0., 1.), root=None, taper=.9, bend=.35):
    """Strips along the paths. col = column of the tuft per card. Returns the arrays of a mesh, inner cards first."""
    n, k, _ = P.shape; c0, nc, w, v0, v1, *_ = CELL[cell]; D = unit(np.gradient(P, axis=1)); N = sk.out(P.reshape(-1, 3)).reshape(n, k, 3); S = unit(np.cross(D, N)); a = r.normal(0, roll, n)[:, None, None]; S = unit(S * np.cos(a) + N * np.sin(a)); Q = unit(np.cross(S, D)); Q = Q * np.sign((Q * N).sum(-1, keepdims=True) + 1e-6); t = np.linspace(0, 1, k); W = np.broadcast_to(np.asarray(width, float), (n,))[:, None] * (1 - (1 - taper) * t); flip = np.where(r.random(n) < .5, 1, -1)
    order = np.argsort(sk.dist(P[:, k // 2])); u = (c0 + (col % nc) + .5) * w; V = np.stack([P - S * W[..., None] / 2, P + S * W[..., None] / 2], 2); Nn = np.stack([unit(Q * .8 + N * .5 - S * bend), unit(Q * .8 + N * .5 + S * bend)], 2); U = np.stack([(u - flip * w * .46)[:, None] + 0 * t, (u + flip * w * .46)[:, None] + 0 * t], 2); vv = v0 + (v1 - v0) * (v[0] + (v[1] - v[0]) * t); UV = np.stack([U, np.broadcast_to(vv[None, :, None], U.shape)], -1); sh = np.broadcast_to(np.asarray(shade, float) if np.ndim(shade) == 2 else np.broadcast_to(np.asarray(shade, float), (n,))[:, None], (n, k)) * (.55 + .45 * smooth(0, .5, t)); sh = np.repeat(sh[:, :, None], 2, 2)
    i = np.arange(k - 1) * 2; T = np.vstack([np.column_stack([i, i + 2, i + 3]), np.column_stack([i, i + 3, i + 1])]); T = T[np.argsort(np.tile(np.arange(k - 1), 2), kind='stable')]; pick = lambda a: a[order].reshape(n * k * 2, *a.shape[3:]); out = dict(V=pick(V), N=pick(Nn), uv=pick(UV), ao=np.clip(pick(sh), 0, 1), T=(T[None] + (np.arange(n) * 2 * k)[:, None, None]).reshape(-1, 3), way=pick(np.broadcast_to(t[None, :, None], (n, k, 2)).copy())); out['src'] = np.repeat((P[:, 0] if root is None else root)[order], 2 * k, 0); return out


def even(p, d, r):
    """Thins loose points so that none is nearer than its distance d to another one."""
    from scipy.spatial import cKDTree
    o = r.permutation(len(p)); p = p[o]; d = np.broadcast_to(d, (len(o),))[o]; keep = np.ones(len(p), bool); T = cKDTree(p)
    for i in range(len(p)):
        if keep[i]: j = np.array(T.query_ball_point(p[i], d[i])); keep[j[j > i]] = False
    return p[keep]


def onhead(sk, zone, gap, r, mesh):
    V, T = mesh; p, _ = scatter(V, T, lambda P: np.where(zone(P) > 0, 5. / gap(P) ** 2, 0), r); return even(p, gap(p), r)


COUNT = (1., .48, .22)  # share of the cards per level; they get wider to make up for it
def style(name, sk, mesh, lod=0, seed=9):
    """Hair of a cut. Returns a mesh like cards()."""
    from people_hair import merge
    r = np.random.default_rng(seed); c = COUNT[lod]; g = 1 / np.sqrt(c); wide = g ** .85; sg = lambda n: max(3, int(round(n * (1, .7, .55)[lod]))); out = []; N = lambda n, s: r.normal(0, s, (n, 3)); top = lambda P: smooth(6.0, 8.8, P[:, 1] + .10 * (P[:, 2] + 6))
    if name == 'side':  # parted on the left, short at the sides, longer on top and combed over
        part = 3.1
        def field(q, t): u = top(q)[:, None]; back = smooth(-6, -13, q[:, 2])[:, None]; over = np.where(q[:, :1] > part, 1., -1.) * [[1, 0, 0]]; f = smooth(-7, 1.5, q[:, 2])[:, None]; return u * (over * (.9 - .3 * back) + np.array([0, .10, .34]) * f * (1 - 2.6 * t) + np.array([0, 0, -1.]) * back + np.array([0, .0, -.38])) + (1 - u) * (np.array([0, -1., -.42]) + np.array([0, 0, -.45]) * smooth(-2, -7, q[:, 2])[:, None] * smooth(-3, 2, q[:, 1])[:, None])
        p = onhead(sk, lambda P: scalp(P) - .12, lambda P: g * (.56 + .20 * top(P)), r, mesh); e = smooth(.1, 2.6, scalp(p)); u = top(p); n = len(p); low = smooth(2.0, -3.4, p[:, 1]); L = (.8 + 1.7 * e) * (1 - u) * (1 - .62 * low) + u * 5.2; L *= r.uniform(.8, 1.15, n); hgt = (.08 + .34 * e) * (1 - u) * (1 - .82 * low) + u * 1.0; j = N(n, .16); P = lay(sk, p, lambda q, t: field(q, t) + j, L, lambda t: .03 + hgt * min(1, 1.6 * t) ** .7, sg(6)); out.append(cards(sk, P, (.74 + .30 * u) * wide, 'straight', r.integers(0, 7, n), r, .22, .55 + .25 * e))
        # the long top: from the parting over the head, higher in front
        for k, (gap, l, h) in enumerate(((.80, 7.0, 1.30), (.90, 8.6, 1.75), (1.15, 8.0, 2.05))):
            p = onhead(sk, lambda P: np.minimum(top(P) - .55, part + .5 - P[:, 0] + 9 * (P[:, 2] < -14)), lambda P: g * gap * (1 + 0 * P[:, 0]), r, mesh); n = len(p); fr = smooth(-6, 0, p[:, 2]); L = l * r.uniform(.72, 1.1, n) * (1 - .25 * smooth(-10, -15, p[:, 2])); hh = h * r.uniform(.8, 1.12, n) * (.78 + .55 * fr) * (1 - .35 * smooth(-10, -16, p[:, 2])); j = N(n, .13 + .05 * k); P = lay(sk, p, lambda q, t: field(q, t) + j, L, lambda t: .04 + hh * np.sin(np.pi * min(.5 + .22 * max(0, t - .4) / .6, t * 1.55)) ** .8, sg(9), 0., .04, .42); out.append(cards(sk, P, (1.08 + .1 * k) * wide, 'straight', r.integers((0, 2, 4)[k], (6, 9, 10)[k], n), r, .30, .80 + .10 * k))
        if lod < 2: p = onhead(sk, lambda P: top(P) - .5, lambda P: g * 1.9 + 0 * P[:, 0], r, mesh); n = len(p); j = N(n, .22); hh = r.uniform(1.4, 2.1, n); P = lay(sk, p, lambda q, t: field(q, t) + j, r.uniform(4, 6.5, n), lambda t: .04 + hh * np.sin(np.pi * min(.62, t * 1.4)) ** .8, sg(9)); out.append(cards(sk, P, .9, 'stray', r.integers(0, 2, n), r, .5, 1.))
    if name == 'crop':
        from people_hair import comb
        for k in range(2 if lod < 2 else 1):
            p = onhead(sk, lambda P: scalp(P) - (.5 + .5 * k), lambda P: g * (.50 + .06 * k) + 0 * P[:, 0], r, mesh); n = len(p); e = smooth(.4, 4.5, scalp(p)); j = N(n, .20); low = smooth(3.0, -3.0, p[:, 1]); e = e * (1 - .72 * low); L = (.40 + 1.05 * e) * r.uniform(.8, 1.2, n); hh = (.10 + .62 * e) * r.uniform(.8, 1.15, n); P = lay(sk, p, lambda q, t: comb(q) + j, L, lambda t: .02 + hh * t ** .8, sg(4)); out.append(cards(sk, P, (.58 + .16 * e) * wide, 'short', r.integers(0, 7, n), r, .35, .6 + .35 * e))
    if name == 'curly':
        for k, (gap, l, h) in enumerate(((.62, 1.9, .9), (.72, 2.7, 1.7), (.85, 3.2, 2.4))):
            p = onhead(sk, lambda P: scalp(P) - (.2 + .9 * k), lambda P: g * gap + 0 * P[:, 0], r, mesh); n = len(p); e = smooth(.1, 4.5, scalp(p)); j = N(n, .75); P = lay(sk, p, lambda q, t: np.column_stack([q[:, 0] * .10, -.45 - .3 * (1 - top(q)), .10 + .02 * q[:, 2]]) + j, (.7 + l * e) * r.uniform(.8, 1.15, n), lambda t: .04 + (.15 + h * e) * r.uniform(.85, 1.1, n) * min(1, t * 1.5) ** .7, sg(6)); out.append(cards(sk, P, (1.0 + .5 * e) * wide, 'curl', r.integers(0, 7, n), r, .8, .50 + .17 * k + .15 * e))
    if name == 'long':  # parted in the middle, over the ears, down to the shoulders
        def way(q, t): s = np.where(q[:, 0] < 0, -1., 1.)[:, None]; u = smooth(6.0, 9.8, q[:, 1])[:, None]; back = smooth(-9, -14, q[:, 2])[:, None]; return s * [[1, 0, 0]] * (1.0 * u + .16 * (1 - u) * (q[:, 1:2] > -2)) + np.array([0, -1., 0]) * (1 - .55 * u) + np.array([0, 0, -1.]) * (.22 + .55 * back * u + .34 * smooth(-5, 1, q[:, 2])[:, None])
        for k, (gap, h) in enumerate(((.95, .55), (1.05, .95), (1.25, 1.30))):
            p = onhead(sk, lambda P: scalp(P) - .15 - .5 * k, lambda P: g * gap + 0 * P[:, 0], r, mesh); p = p[~((p[:, 1] < 0) & (np.abs(p[:, 0]) > 6.6))]; n = len(p); L = np.maximum(p[:, 1] + 15.5 + r.normal(0, 1.4, n), 7) * 1.06 + 4.5 * top(p); j = N(n, .09); hh = h * r.uniform(.85, 1.15, n) * (.8 + .4 * top(p)); P = lay(sk, p, lambda q, t: way(q, t) + j, L, lambda t: .05 + hh * min(1, t * 6) ** .8, sg(14), 0., .10, .35); bad = ((P[..., 2] > -1.6) & (np.abs(P[..., 0]) < 5.8) & (P[..., 1] < 2.5) & (P[..., 1] > -15)).any(1); P = P[~bad]; n = len(P); out.append(cards(sk, P, (1.35 + .15 * k) * wide, 'wave' if k == 1 else 'straight', r.integers(0, (7, 4, 9)[k], n), r, .22, .58 + .20 * k))
    if name == 'bun':
        b = np.array([0, 4.4, -18.2])
        for k, (gap, h) in enumerate(((.85, .16), (.95, .34))):
            p = onhead(sk, lambda P: scalp(P) - .1, lambda P: g * gap + 0 * P[:, 0], r, mesh); n = len(p); L = np.linalg.norm(b - p, axis=1) * 1.2 + .8; j = N(n, .10); hh = h * r.uniform(.8, 1.2, n); P = lay(sk, p, lambda q, t: unit(b - q) + j, L, lambda t: .03 + hh * np.sin(np.pi * min(.9, .1 + .8 * t)), sg(8), 0., .03, .5); out.append(cards(sk, P, (1.15 + .1 * k) * wide, 'straight', r.integers(0, 6, n), r, .18, .62 + .2 * k))
        n = int(150 * c) + 20; from people_sculpt import rot
        a0, th = r.uniform(0, 6.28, n), r.uniform(-1.25, 1.25, n); t = np.linspace(0, 1.9, sg(9)); X = rot(18, 0, 0); A = a0[:, None] + t; H = th[:, None] + .35 * t; q = np.stack([np.cos(A) * np.cos(H), np.sin(A) * np.cos(H), np.sin(H)], -1); P = b + [0, 0, -.6] + (q * [3.2, 3.2, 2.6] * r.uniform(.94, 1.05, n)[:, None, None]) @ X.T; out.append(cards(sk, P, 1.2 * wide, 'straight', r.integers(0, 6, n), r, .2, .85)); core = Ball(b + [0, 0, -.6], [2.9, 2.9, 2.3], X); out.append(core)
    return merge(out)


def Ball(c, r, X, n=14):
    """Dark core of a knot."""
    a = np.arange(n) / n * 2 * np.pi; b = np.linspace(-np.pi / 2, np.pi / 2, n // 2 + 1); q = np.stack([np.cos(b)[:, None] * np.cos(a), np.cos(b)[:, None] * np.sin(a), np.repeat(np.sin(b)[:, None], n, 1)], -1).reshape(-1, 3); i = np.arange(len(b) * n).reshape(-1, n); j = np.roll(i, -1, 1); T = np.vstack([np.column_stack([i[:-1].ravel(), j[:-1].ravel(), j[1:].ravel()]), np.column_stack([i[:-1].ravel(), j[1:].ravel(), i[1:].ravel()])]); m = len(q); return dict(V=c + (q * r) @ X.T, N=q @ X.T, uv=np.tile([.03, .1], (m, 1)), ao=np.full(m, .35), T=T, way=np.zeros(m), src=np.tile(c, (m, 1)))


def beard(kind, sk, mesh, lod=0, seed=5):
    """full = trimmed beard of about one centimetre, stache = moustache, short = a few days."""
    from people_hair import merge
    r = np.random.default_rng(seed); c = COUNT[lod]; g = 1 / np.sqrt(c); out = []; z = lambda P: beard_zone(P, 'full' if kind == 'full' else 'stache')
    way = lambda q, t: np.column_stack([q[:, 0] * (.16 - .30 * smooth(-9, -12, q[:, 1])), np.full(len(q), -1.), .10 - .30 * smooth(-9.5, -12, q[:, 1]) + 0 * q[:, 0]])
    for k in range((3 if kind == 'full' else 2) if lod < 2 else 1):
        p = onhead(sk, lambda P: z(P) - (.10 + .16 * k), lambda P: g * (.45 + .05 * k if kind == 'full' else .20) + 0 * P[:, 0], r, mesh); n = len(p); e = smooth(.05, 1.5, z(p)); chin = smooth(-7.8, -10, p[:, 1]) * smooth(-7, -2, p[:, 2]); j = r.normal(0, .22, (n, 3)); lipw = p[:, 1] > -6.9
        L = ((.42 + .50 * e + .55 * chin) if kind == 'full' else np.full(n, .72)) * r.uniform(.8, 1.2, n); L = np.where(lipw, np.minimum(L, .80), L); hh = L * (.34 + .16 * k); side = np.where(lipw, 1., 0.)[:, None]
        P = lay(sk, p, lambda q, t: way(q, t) * (1 - .5 * side) + side * np.column_stack([np.sign(q[:, 0]) * .75, 0 * q[:, 0] - .25, 0 * q[:, 0]]) + j, L, lambda t: .015 + hh * t ** .85, 4 if lod == 0 else 3); out.append(cards(sk, P, (.60 if kind == 'full' else .34) * g ** .85, 'beard', r.integers(0, 7, n), r, .45, .62 + .14 * k + .16 * e))
    return merge(out)


def lash(f, lod=0):
    """Curved lashes of the left eye, upper and lower, standing on the edge of the lids."""
    from people_hair import merge
    out = []; m = (24, 14, 9)[lod]; k = (6, 4, 3)[lod]
    for up in (1, 0):
        x = np.linspace(1.86, 4.70, m); u, l = lids(x, f); y = (u + .01) if up else (l - .01); b = np.column_stack([x, y, EYE[2] + np.sqrt(np.clip((ER + .125) ** 2 - (x - EYE[0]) ** 2 - y ** 2, .01, None))]); n = unit(b - EYE); s = .45 + .55 * np.sin(np.pi * np.clip((x - 1.5) / 3.7, 0, 1)) ** .8 * (.75 + .4 * (x - 1.8) / 3); L = (.68 + .34 * f if up else .36 + .10 * f) * s; t = np.linspace(0, 1, k)[:, None, None]; o = unit(n * [.35, .2, 1] + np.column_stack([(x - 3.0) * .22, np.full(m, -.10 if up else -.35), 0 * x])); q = np.column_stack([(x - 3.0) * .05, np.full(m, .85 if up else -.35), np.full(m, .1)])
        V = (b[None] + o[None] * t * L[None, :, None] + q[None] * t ** 1.9 * L[None, :, None] * .72).reshape(-1, 3); c0, _, w, v0, v1, *_ = CELL['lash']; c = c0 + (0 if up else 2); uv = np.stack(np.broadcast_arrays((c + .02 + .96 * np.linspace(0, 1, m))[None] * w, (v0 + (v1 - v0) * (.004 + .97 * t[:, :, 0]))), -1).reshape(-1, 2); i = (np.arange(k - 1)[:, None] * m + np.arange(m - 1)).ravel(); T = np.vstack([np.column_stack([i, i + 1, i + m + 1]), np.column_stack([i, i + m + 1, i + m])]); out.append(dict(V=V, T=T, N=np.tile(n, (k, 1)), uv=uv, ao=np.full(len(V), .5), way=np.repeat(t.ravel(), m)))
    return merge(out)


def brow(f, sk, lod=0, seed=3):
    """Thin cards over the painted eyebrow, so that it stands out from the skin."""
    from people_face import brow_hairs
    from people_hair import merge
    r = np.random.default_rng(seed); out = []; n = (150, 60)[min(lod, 1)]; b, d, L, _ = brow_hairs(n, f, r)
    for s in (1, -1): p = sk.on(np.column_stack([b[:, 0] * s, b[:, 1], np.full(n, .6)])); w = np.column_stack([d[:, 0] * s, d[:, 1], 0 * L]); h = r.uniform(.04, .11, n); P = lay(sk, p, lambda q, t: w + np.array([0, -.35, 0]) * t, L * 1.05, lambda t: .012 + h * np.sin(np.pi * min(.8, t)), 4 if lod == 0 else 3); out.append(cards(sk, P, .15 * (1, 1.5)[min(lod, 1)], 'beard', r.integers(4, 8, n), r, .3, .8))
    return merge(out)
