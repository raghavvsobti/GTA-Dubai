"""Puts the clothes of people_tailor.py, the arms, the shoes and a watch together as one body with one picture: seams, pockets, plackets, stitches and wear are drawn on the cut cloth, the folds of the hanging cloth become its relief."""
import os, subprocess
import bpy
import numpy as np
import scipy.ndimage as nd
from scipy.signal import fftconvolve
from scipy.spatial import cKDTree
import people_form as F, people_make as mk, people_tailor as C
from people_avatar import sky, smooth, soft_normals, weld

unit = F.unit; AT = F.AT; NAMES = F.NAMES; K = len(NAMES); SKIN, TOP, BOTTOM, SHOES, INNER, FIXED = range(6); M = F.pose(F.standing())
edges = lambda T: np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
def rim(T): q, n = np.unique(edges(T), axis=0, return_counts=True); return np.unique(q[n == 1])
def size(u, X): a, b = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; return np.sqrt(np.linalg.norm(np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]), axis=1).sum() / max(np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum(), 1e-12))


# ---- pieces of cloth on the table ------------------------------------------------------------------------------------
def unwrap(V, T, piece, up, cuts):
    """Lays the cloth flat, cut where two pieces meet. Returns the uv of each corner in cm, the grain upright."""
    o = C.obj('u', V, T); me = o.data; e = {}; [e.setdefault((min(t[i], t[(i + 1) % 3]), max(t[i], t[(i + 1) % 3])), []).append(f) for f, t in enumerate(T.tolist()) for i in range(3)]
    for q in me.edges: f = e[tuple(sorted(q.vertices))]; q.use_seam = bool(len(f) != 2 or piece[f[0]] != piece[f[1]] or abs(cuts[f[0]] - cuts[f[1]]) > np.pi)
    bpy.context.view_layer.objects.active = o; o.select_set(True); me.uv_layers.new(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0); bpy.ops.object.mode_set(mode='OBJECT'); u = np.empty(len(T) * 6, np.float32); o.data.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 3, 2).astype(float); C.drop(o)
    key = np.unique(np.column_stack([T.ravel(), np.round(u.reshape(-1, 2) * 1e6)]).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); isl = mk.islands(key.reshape(-1, 3), key.max() + 1)
    for i in np.unique(isl): s = isl == i; q = u[s] * size(u[s], V[T[s]]); c = q.reshape(-1, 2); g = np.linalg.lstsq(np.column_stack([c, np.ones(len(c))]), up[T[s]].ravel(), rcond=None)[0][:2]; a = np.arctan2(g[0], g[1]); u[s] = q @ np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]).T
    return u, isl


class Part:
    """A mesh with split corners. V = place at rest, uv in cm, isl = island per triangle, X = values per corner: P the cut, O the standing man, S his normals."""
    def __init__(s, V, N, W, T, u, isl, reg, **X):
        k = np.column_stack([T.ravel(), np.round(u.reshape(-1, 2) * 2000), np.repeat(isl, 3)]).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); v = T.ravel()[i]; s.V, s.N, s.W = V[v], N[v], np.pad(W[v], ((0, 0), (0, K - W.shape[1]))); s.uv = u.reshape(-1, 2)[i]; s.T = inv.reshape(-1, 3); s.isl = isl; s.reg = reg; s.X = {n: np.asarray(x)[v] for n, x in X.items()}


def garment(P, O, T, W, piece, up, reg, cuts=None, **X):
    """The hanging cloth, carried back to the pose at rest."""
    N = soft_normals(O, T, np.arange(len(O))); R = F.unbend(O, W, M); u, isl = unwrap(P, T, piece, up, np.zeros(len(T)) if cuts is None else cuts); return Part(R, soft_normals(R, T, np.arange(len(R))), W, T, u, isl, reg, P=P, O=O, S=N, **X)
def load(name, TMP): z = np.load(f'{TMP}/{name}.npz'); W = z['W']; return z['P'], z['O'], z['T'], np.pad(W, ((0, 0), (0, K - W.shape[1])))
def push(O, T, d): return O + soft_normals(O, T, np.arange(len(O))) * d[:, None]


def calm(O, T, TMP):
    """Under the arm the simulation crushes the cloth to a knot. It becomes a few soft folds that stay outside the body."""
    A, d = C.rings(len(O), T); n = np.load(f'{TMP}/nude.npz'); w = n['W']; at = lambda k: M[NAMES.index(k)][:, :3] @ AT[k] + M[NAMES.index(k)][:, 3]; k = np.zeros(len(O)); body = F.bend(n['V'], w, M)
    for s, g in F.SIDES: a, e = at('arm' + s), at('fore' + s); p = a + (e - a) * .40 + [-g * 4.2, 0, 0]; k = np.maximum(k, smooth(10.5, 5.5, np.linalg.norm((O - p) * [1, .85, .8], axis=1)))
    for m in (40, 14):
        for _ in range(m): O = O + ((A @ O) / np.maximum(d, 1)[:, None] - O) * (.6 * k)[:, None]
        i = k > .02; O[i] = C.clear(O[i], body, n['T'], .30)
    return O


def shirt(TMP):
    P, O, T, W = load('shirt', TMP); O = calm(O, T, TMP); c = P[T].mean(1); piece = np.where(c[:, 2] > -1.8, 1 + (c[:, 0] > 0), 0); cuts = np.zeros(len(T)); up = P[:, 1].copy(); end = np.full(len(P), 99.); seam = np.full(len(P), 99.); x = P[:, 0]
    for s, g in F.SIDES:
        a, e = AT['arm' + s], AT['fore' + s]; ax = unit(e - a); hole = lambda q: (q - a) @ unit(np.array([g, -.42, 0])) - .4; on = hole(c) > 0; piece[on] = 3 + (g < 0); end = np.where(x * g > 24, np.linalg.norm(e - a) * C.SLEEVE - (P - a) @ ax, end); seam = np.where(x * g > 0, -hole(P), seam); q = c - a; low = np.array([-g * .6, -.8, 0]); low = unit(low - low @ ax * ax); cuts = np.where(on, np.arctan2(-(q @ np.cross(ax, low)), -(q @ low)), cuts); up = np.where((x * g > 0) & (hole(P) > -.4), 60 - (P - a) @ ax, up)
    k = smooth(102, 84, P[:, 1]) * (np.abs(x) < 26); leg = [NAMES.index(n + s) for n in ('leg', 'shin') for s in 'LR']; W[:, 0] += W[:, leg].sum(1) * .6; W[:, leg] *= .4; W *= (1 - .6 * k)[:, None]; f, r = smooth(-3, 3, P[:, 2]), smooth(-3, 3, x)
    for n, w in (('frontL', f * r), ('frontR', f * (1 - r)), ('backL', (1 - f) * r), ('backR', (1 - f) * (1 - r))): W[:, NAMES.index('cloth_' + n)] = .6 * k * w
    R = rim(T); Q = P[R]; hem = Q[:, 1] < 85; neck = np.abs((Q - [0, C.NECK, -5]) @ unit(np.array([0, 1, .5]))) < .3; front = ~hem & ~neck & (np.abs(Q[:, 0]) < 14) & (Q[:, 2] > 0); d = lambda i: cKDTree(Q[i]).query(P)[0]; dn, df, dh = d(neck), d(front), d(hem); O = push(O, T, .30 * smooth(3.7, 3.3, end) + .10 * smooth(3.4, 2.9, df)); p = garment(P, O, T, W, piece, up, TOP, cuts, end=end, seam=seam, hem=dh, front=df, neck=dn); p.raw = P, O, T, W, R[neck]; return p


def even(O, T, w, n):
    """Takes small dents out of an edge without making it shorter: a step in, a step out."""
    for _ in range(n): a = C.hemmed(O, T, 1, lambda _: w); O = a - (C.hemmed(a, T, 1, lambda _: w) - a) * .93
    return O


def jeans(TMP):
    P, O, T, W = load('jeans', TMP); y = P[:, 1]; O = even(O, T, smooth(17, 11, y), 24); O = push(O, T, .22 * smooth(12, 7, y)); low = -2.4; O[:, 1] = low + 1.5 * np.logaddexp(0, (O[:, 1] - low) / 1.5); fold = lambda k, z, n: (lambda q: smooth(-.2, 1.6, q) - .35)(noise(P * k, z, n)); O = push(O, T, -.8 * smooth(84, 88, y) + 1.2 * fold([.55, 1.5, .55], 3.4, 51) * smooth(27, 15, y) * smooth(5.5, 9, y) + 1.0 * fold([.5, 1.7, .5], 3.4, 52) * smooth(60, 53, y) * smooth(37, 44, y) * smooth(2, -3, P[:, 2]) + .7 * fold([.5, 1.8, .5], 3.6, 53) * smooth(70, 76, y) * smooth(86, 80, y)); side = P[:, 2].copy()
    for s, g in F.SIDES: h, f = AT['shin' + s], AT['foot' + s]; side = np.where(P[:, 0] * g > 0, P[:, 2] - np.interp(P[:, 1], [f[1], h[1], AT['leg' + s][1], 100], [f[2] - .2, h[2] - .8, -1.4, -1.2]), side)
    R = rim(T); low = P[R][:, 1] < 40; hem = cKDTree(P[R][low]).query(P)[0]; c = P[T].mean(1); return garment(P, O, T, W, (c[:, 0] > 0) * 2 + (side[T].mean(1) > 0), P[:, 1], BOTTOM, side=side, hem=hem)


def plain(P, O, T, TMP):
    """A soft tee lies flat on chest and belly. It has a few long folds from the armpit and the shoulder, and a hem that hangs free."""
    A, d = C.rings(len(O), T); edge = np.zeros(len(O)); edge[rim(T)] = 1; hold = smooth(3.5, 1., np.linalg.norm((P - [0, 148.6, -4.5]) * [1, 2, 1], axis=1) - 7); n = np.load(f'{TMP}/nude.npz'); body = F.bend(n['V'], n['W'], M); w = .6 * (1 - hold) * (1 - edge)
    for m in (70, 25): 
        for _ in range(m): O = O + ((A @ O) / np.maximum(d, 1)[:, None] - O) * w[:, None]
        O = C.clear(O, body, n['T'], .45)
    for _ in range(12): O = O + ((A @ O) / np.maximum(d, 1)[:, None] - O) * w[:, None]
    x, y, z = P.T; h = np.zeros(len(P)); ridge = lambda a, c, k: np.exp(-((a - c) / k) ** 2); front = smooth(-1, 3, z)
    for s, g in F.SIDES:
        q, r = np.array([g * 17.5, 131.]), np.array([g * 10., 146.]); a = np.arctan2(q[1] - y, (q[0] - x) * g); l = np.hypot(x - q[0], y - q[1]); a2 = np.arctan2(r[1] - y, (r[0] - x) * g); l2 = np.hypot(x - r[0], y - r[1])
        for c, k, long, v in ((.28, .10, 11, .30), (.72, .11, 15, .42), (1.13, .09, 19, .34)): h += v * ridge(a + .06 * np.sin(l * .35 + c * 9), c, k) * smooth(1.5, 5, l) * smooth(long, long * .4, l) * front
        for c, k, long, v in ((.95, .10, 12, .22), (1.32, .08, 16, .20)): h += v * ridge(a2, c, k) * smooth(2, 5, l2) * smooth(long, long * .4, l2) * front
    u = np.arctan2(x, z + 2) * 14; low = smooth(108, 88, y); h += low * (.32 + .55 * (np.sin(u * .82 + 1.1 * noise(P * [1, .15, 1], 7, 61)) * .5 + .5 * np.sin(u * .47 + 2.)))
    h += .22 * np.exp(-((y - 107 - .16 * x) / 1.9) ** 2) * front * smooth(3, 8, np.abs(x)) * smooth(16, 11, np.abs(x)); return push(O, T, h * 1.5)


def tee(TMP, over):
    """Only what shows between the open fronts and at the neck. It never comes through the shirt."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    P, O, T, W = load('tee', TMP); O = plain(P, O, T, TMP); N = soft_normals(O, T, np.arange(len(O))); b = BVHTree.FromPolygons(over.X['O'].tolist(), over.T.tolist()); hid = np.zeros(len(P), bool); deep = np.zeros(len(P))
    for i in range(len(P)):
        q = b.ray_cast(Vector(O[i] - N[i] * 2.5), Vector(N[i]), 9.)
        if q[0] is not None: hid[i] = True; deep[i] = min(0, q[3] - 2.5 - .9)
    A, ring = C.rings(len(P), T); less = deep
    for _ in range(6): less = np.minimum(deep, (A @ less) / np.maximum(ring, 1))
    O = O + N * less[:, None]; show = ~hid | (np.linalg.norm((P - [0, 147.5, -3]) * [1, .8, 1], axis=1) < 8.5)
    for _ in range(4): show = show | (A @ show.astype(float) > 0)
    show &= (np.abs(P[:, 0]) < 18) & ((P[:, 2] > -3) | (P[:, 1] > 143)); O = push(O, T, .35 * smooth(5, 1.5, np.abs((P - [0, 148.6, -4.5]) @ unit(np.array([0, 1, .42]))))); T = T[show[T].any(1)]; u, i = np.unique(T, return_inverse=True); P, O, W, T = P[u], O[u], W[u], i.reshape(-1, 3); Q = P[rim(T)]; ring = np.abs((Q - [0, 148.6, -4.5]) @ unit(np.array([0, 1, .42]))) < .4; return garment(P, O, T, W, (P[T].mean(1)[:, 2] > -2).astype(int), P[:, 1], INNER, neck=cKDTree(Q[ring]).query(P)[0], hem=P[:, 1] - 85.5)


def ribbon(rows, W, reg, look=None, **X):
    """A grid of points [n, m, 3] in the standing pose as a part, u along the first axis, v along the second. look = a direction that the front has."""
    n, m = rows.shape[:2]; O = rows.reshape(-1, 3); I = np.arange(n * m).reshape(n, m); q = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4); T = np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); fn = np.cross(O[T[:, 1]] - O[T[:, 0]], O[T[:, 2]] - O[T[:, 0]])
    if look is not None and (fn * look(O[T].mean(1))).sum() < 0: T = T[:, ::-1]
    w = weld(O); a = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rows, axis=0), axis=2).mean(1))]; b = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rows, axis=1), axis=2).mean(0))]; uv = np.stack(np.meshgrid(a, b, indexing='ij'), -1).reshape(-1, 2); W = np.pad(W, ((0, 0), (0, K - W.shape[1]))); R = F.unbend(O, W, M); return Part(R, soft_normals(R, T, w), W, T, uv[T], np.zeros(len(T), int), reg, P=O, O=O, S=soft_normals(O, T, w), along=uv[:, 0], across=uv[:, 1], **X)


def collar(p):
    """Stand and fall of a soft open collar round the neckline of the shirt."""
    P, O, T, W, R = p.raw; X = P[R]; a = np.arctan2(X[:, 0], -(X[:, 2] + 3)); o = np.argsort(a); R, a = R[o], a[o]; n0 = soft_normals(O, T, np.arange(len(O))); m = 53; t = np.linspace(a[0], a[-1], m); on = lambda Q, s: nd.gaussian_filter1d(np.stack([np.interp(t, a, Q[R][:, k]) for k in range(Q.shape[1])], -1), s, axis=0, mode='nearest'); L = on(O, 1.2); n = unit(on(n0, 2)); w = on(W, 2); d = unit(np.gradient(L, axis=0)); down = np.cross(d, n); down = unit(down * np.sign((down[m // 2] @ (L[m // 2] - [0, 150, -2]))))
    e = np.linspace(-1, 1, m); k = np.abs(e); st = (2.1 - 1.5 * smooth(.35, 1, k))[:, None]; fall = (4.4 + 2.4 * smooth(.55, 1, k))[:, None]; up = unit(np.array([0, 1, .15]) * .9 - down * .25 * smooth(1, .5, k)[:, None]); out = unit(np.column_stack([L[:, 0], np.zeros(m), L[:, 2] + 2.5])); tip = (np.sign(e) * smooth(.75, 1, k))[:, None]
    rows = [L - n * .25 + down * .4, L + n * .05 - down * .05, L + up * st * .5 + out * .10, L + up * st + out * .18, L + up * (st + .16) + out * .36, L + up * (st - .05) + out * .56]
    tr = cKDTree(O)
    for f, hi in ((.25, .95), (.55, .70), (.8, .50), (1., .28)):  # the fall lies on the cloth below it
        q = L + down * fall * f + d * tip * 1.5 * f
        for _ in range(3): i = tr.query(q)[1]; q = q - ((q - O[i]) * n0[i]).sum(1)[:, None] * n0[i]
        q = nd.gaussian_filter1d(q + n0[tr.query(q)[1]] * hi, 1.0, axis=0, mode='nearest'); rows.append(q + (up * (st * .8) + out * .2) * (1 - f) ** 2.2)
    low = rows[-1]; rows += [low - n * .28, low - n * .25 - down * 1.5]; G = np.stack(rows, 1); return ribbon(G, np.repeat(w, G.shape[1], 0), TOP, lambda c: c - [0, 146, -2], collar=np.ones(G.shape[0] * G.shape[1]))


def bare(n):
    """Arms and hands. The sleeves hide the rest."""
    V, T, W, uv = (n[k] for k in ('V', 'T', 'W', 'uv')); c = V[T].mean(1); keep = np.zeros(len(T), bool)
    for s, g in F.SIDES: a, e = AT['arm' + s], AT['fore' + s]; d = e - a; keep |= (c[:, 0] * g > 22) & (((c - a) @ d) / (d @ d) > C.SLEEVE - .22)
    T = T[keep]; u, i = np.unique(T, return_inverse=True); T = i.reshape(-1, 3); V, W, uv = V[u], W[u], uv[u]; N = soft_normals(V, T, weld(V)); isl = mk.islands(T, len(V)); U = uv[T].copy()
    for i in np.unique(isl): s = isl == i; U[s] *= size(U[s], V[T[s]]) * 1.45
    return Part(V, N, W, T, U, isl, SKIN, P=V, O=F.bend(V, W, M), S=F.turned(N, W, M), src=uv)


def shoes(m):
    q = m.finer().finer(); isl = mk.by_uv(q); U = q.uv[q.T].copy(); N = soft_normals(q.V, q.T, weld(q.V))
    for i in np.unique(isl): s = isl == i; U[s] *= size(U[s], q.V[q.T[s]]) * 1.3
    return Part(q.V, N, q.W, q.T, U, isl, SHOES, P=q.V, O=F.bend(q.V, q.W, M), S=N, src=q.uv)


def watch(n):
    """Steel case, dark dial and a leather strap on the left wrist."""
    a, h = AT['twistL'], AT['handL']; V = n['V']; u = unit(h - a); c = h - u * 3.4; near = V[(np.abs((V - c) @ u) < 1.2) & (np.linalg.norm(V - c, axis=1) < 7)]; back = mk.bones('a') and unit(np.array([.75, .62, 0.])); out = unit(back - back @ u * u); s = np.cross(u, out); c = c + ((near.max(0) + near.min(0)) / 2 - c) @ s * s + ((near.max(0) + near.min(0)) / 2 - c) @ out * out; q = near - c; m = 40; th = np.linspace(0, 2 * np.pi, m + 1); D = np.cos(th)[:, None] * out + np.sin(th)[:, None] * s; o2 = q - (q @ u)[:, None] * u; r = np.array([np.linalg.norm(o2[(unit(o2) @ d) > .94], axis=1).max(initial=0) for d in D[:-1]]); r = np.where(r < 1, np.median(r[r > 1]), r); r = nd.gaussian_filter1d(r, 1.5, mode='wrap'); r = np.r_[r, r[0]] + .05
    strap = np.stack([c + D * (r + b)[:, None] + u * w for w, b in ((-.95, -.05), (-.95, .16), (-.75, .24), (.75, .24), (.95, .16), (.95, -.05))], 1); o = c + out * (r[0] + .12); ring = lambda k, up: o + out * up + (np.cos(th)[:, None] * u + np.sin(th)[:, None] * s) * k
    case = np.stack([ring(*q) for q in ((1.90, -.45), (2.0, .10), (2.0, .42), (1.90, .58), (1.70, .62), (1.66, .52))], 1); dial = np.stack([ring(*q) for q in ((1.68, .53), (.85, .535), (.02, .54))], 1); w = np.zeros((1, K)); w[0, NAMES.index('twistL')] = .5; w[0, NAMES.index('handL')] = .5; L = []
    for G, k in ((strap, 0), (case, 1), (dial, 2)):
        W = np.repeat(w, G.shape[0] * G.shape[1], 0); look = lambda q, k=k: (q - F.bend(np.array([c if k == 0 else o - out * 3]), w, M)) if k < 2 else np.tile(F.turned(out[None], w, M), (len(q), 1)); p = ribbon(F.bend(G.reshape(-1, 3), W, M).reshape(G.shape), W, FIXED, look); p.kind = k
        if k == 2: q = p.V - o; p.uv = np.column_stack([q @ s, q @ u]) * 1.5; p.X['src'] = np.column_stack([q @ s, q @ u])
        L.append(p)
    return L


# ---- one picture -------------------------------------------------------------------------------------------------------
def pack(parts, S=512, gap=2):
    """Places all islands in the square at one scale, true shapes, upright. Returns the cm of one side."""
    from PIL import Image, ImageDraw
    L = [(p, i) for p in parts for i in np.unique(p.isl)]; box = [(lambda q: (q.min(0), np.ptp(q, 0)))(p.uv[p.T[p.isl == i]].reshape(-1, 2)) for p, i in L]; order = sorted(range(len(L)), key=lambda j: -box[j][1].max() * 2 - box[j][1].sum())
    def tried(k):
        occ = np.zeros((S, S)); at = {}
        for j in order:
            p, i = L[j]; lo, sz = box[j]; w, h = np.ceil(sz * k).astype(int) + 2 * gap + 1
            if w > S or h > S: return None
            im = Image.new('1', (int(w), int(h)), 0); d = ImageDraw.Draw(im); [d.polygon([tuple(q) for q in (p.uv[t] - lo) * k + gap], fill=1, outline=1) for t in p.T[p.isl == i]]; m = nd.binary_dilation(np.asarray(im), iterations=gap).astype(float); f = fftconvolve(occ, m[::-1, ::-1], mode='valid') < .5
            if not f.any(): return None
            y, x = np.unravel_index(np.argmax(f), f.shape); occ[y:y + m.shape[0], x:x + m.shape[1]] += m; at[j] = (x + gap, y + gap)
        return at
    k = S / np.sqrt(sum(np.prod(b[1]) for b in box)) * 1.2; at = None
    while at is None: k *= .97; at = tried(k)
    for p in parts: p.st = np.zeros((len(p.uv), 2))
    for j, (x, y) in at.items(): p, i = L[j]; v = np.unique(p.T[p.isl == i]); p.st[v] = ((p.uv[v] - box[j][0]) * k + [x, y]) / S
    return S / k


def paint(st, T, A, S, out=None, grow=1.5):
    """Values of the corners as a picture, row 0 at the top."""
    out = np.full((S, S, A.shape[1]), np.nan, np.float32) if out is None else out; uv = st * [S, -S] + [0, S] - .5; a, b, c = (uv[T[:, k]] for k in range(3)); D = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); lo = np.maximum(np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int), 0); hi = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int) + 1, S)
    for i in np.flatnonzero(np.abs(D) > 1e-9):
        X, Y = np.arange(lo[i, 0], hi[i, 0])[None], np.arange(lo[i, 1], hi[i, 1])[:, None]; p, q, r = a[i], b[i], c[i]; v = ((X - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (Y - p[1])) / D[i]; w = ((q[0] - p[0]) * (Y - p[1]) - (X - p[0]) * (q[1] - p[1])) / D[i]; g = grow / max(np.sqrt(abs(D[i])), 1.5); k = (v > -g) & (w > -g) & (v + w < 1 + g)
        if k.any(): P = A[T[i]]; out[lo[i, 1]:hi[i, 1], lo[i, 0]:hi[i, 0]][k] = (P[0] + v[..., None] * (P[1] - P[0]) + w[..., None] * (P[2] - P[0]))[k]
    return out


def thin(p, counts, TMP, repo):
    """The part with fewer triangles, once for each count."""
    b = np.column_stack([p.V / 100, p.N, p.st * 4]).astype(np.float32); open(f'{TMP}/thin.in', 'wb').write(np.array([len(b), len(p.T)], np.uint32).tobytes() + b.tobytes() + p.T.astype(np.uint32).tobytes()); r = subprocess.run(['node', os.path.join(mk.HERE, 'people_thin.mjs'), os.path.abspath(f'{TMP}/thin.in'), os.path.abspath(f'{TMP}/thin.out'), *map(str, counts)], cwd=repo, capture_output=True, text=True); print(r.stdout.strip().replace('\n', ' | '), r.stderr[:300]); q = np.fromfile(f'{TMP}/thin.out', np.uint32); out = []
    while len(q): n = int(q[0]); out.append(q[1:1 + n * 3].reshape(-1, 3).astype(int)); q = q[1 + n * 3:]
    return out


def frames(V, st, T):
    """Axes of the relief as three.js takes them from the picture, one pair per triangle."""
    e0, e1 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; a, b = st[T[:, 1]] - st[T[:, 0]], st[T[:, 2]] - st[T[:, 0]]; d = a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]; d = np.where(np.abs(d) < 1e-14, 1e-14, d)[:, None]; return unit((e0 * b[:, 1:2] - e1 * a[:, 1:2]) / d), unit((e1 * a[:, 0:1] - e0 * b[:, 0:1]) / d)


def lip(V, st, W, T, deep, back):
    """Thickness at the open edges: the cloth turns in and goes a little way back. Returns places, normals, st, weights and triangles."""
    k = weld(V); e = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); _, inv, n = np.unique(np.sort(k[e], 1), axis=0, return_inverse=True, return_counts=True); E = e[n[inv.ravel()] == 1]; N = soft_normals(V, T, k); q = unit(np.cross(N[E].mean(1), V[E[:, 1]] - V[E[:, 0]])); inn = np.zeros((k.max() + 1, 3)); np.add.at(inn, k[E[:, 0]], q); np.add.at(inn, k[E[:, 1]], q); inn = unit(inn)[k]; u, i = np.unique(E, return_inverse=True); a, b = i.reshape(-1, 2).T; m = len(u); n0 = N[u]; i0 = inn[u]; P = np.vstack([V[u], V[u] - n0 * deep, V[u] - n0 * deep, V[u] - n0 * deep * 1.5 + i0 * back]); Q = np.vstack([-i0, -i0, -n0, -n0]); t = np.vstack([np.column_stack(q) for q in ((a, a + m, b + m), (a, b + m, b), (a + 2 * m, a + 3 * m, b + 3 * m), (a + 2 * m, b + 3 * m, b + 2 * m))]); f = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); flip = (f * Q[t[:, 0]]).sum(1) < 0; t[flip] = t[flip][:, ::-1]; return P, Q, np.vstack([st[u]] * 4), np.vstack([W[u]] * 4), t


# ---- what is drawn on the cloth ------------------------------------------------------------------------------------------
import people_pictures as pic  # noqa: E402
LUM = pic.LUM; box = lambda x, a, b, s=.05: smooth(a - s, a + s, x) * smooth(b + s, b - s, x)
def bake(p, low, S, A, B):
    """Relief of the fine shape on the smooth one, and the small hollows for the shade. low = triangles of the near model."""
    X = paint(p.st, p.T, np.column_stack([p.N, p.curve]), S); t, b = frames(p.V, p.st, low); I = np.repeat(np.arange(len(low)), 3).reshape(-1, 3); st = p.st[low].reshape(-1, 2); q = paint(st, I * 0 + np.arange(len(low) * 3).reshape(-1, 3), np.column_stack([p.soft[low].reshape(-1, 3), np.repeat(t, 3, 0), np.repeat(b, 3, 0)]), S); k = ~np.isnan(X[..., 0]) & ~np.isnan(q[..., 0]); n = unit(q[k][:, :3]); T = q[k][:, 3:6]; T = unit(T - (T * n).sum(1)[:, None] * n); C = q[k][:, 6:9]; C = unit(C - (C * n).sum(1)[:, None] * n); D = np.stack([T, C, n], -1); h = unit(X[k][:, :3]); v = np.linalg.solve(D, h[..., None])[..., 0]; v[:, 2] = np.maximum(v[:, 2], .15); A[k] = unit(v) * .5 + .5; B[k] = X[k][:, 3]; return k


def softened(p, cm):
    """The normal without the small folds, and how hollow or raised each place is, -1..1."""
    w = weld(p.V); tr = cKDTree(p.V); n = max(1, len(p.V)); d, i = tr.query(p.V, k=min(28, n)); g = np.exp(-(d / cm) ** 2) * ((p.N[i] * p.N[:, None]).sum(2) > .2); q = unit((p.N[i] * g[..., None]).sum(1)); u = np.zeros((w.max() + 1, 3)); np.add.at(u, w, q); p.soft = unit(unit(u)[w] * .8 + p.N * .2); m = (p.V[i] * g[..., None]).sum(1) / g.sum(1)[:, None]; p.curve = np.clip(((p.V - m) * p.N).sum(1) / (cm * .10), -1, 1)


def fields(p, S):
    """Everything known about the corners of a part, per pixel."""
    names = [k for k in p.X if k not in ('O', 'S')]; L = [np.asarray(p.X[k], float).reshape(len(p.V), -1) for k in names]; s = paint(p.st, p.T, np.hstack(L + [p.uv]), S); k = ~np.isnan(s[..., 0]); f = {}; o = 0
    for n, a in zip(names + ['uv'], L + [p.uv]): f[n] = s[k][:, o:o + a.shape[1]]; o += a.shape[1]; f[n] = f[n][:, 0] if f[n].shape[1] == 1 else f[n]
    f['piece'] = np.nan_to_num(paint(p.st, p.T, p.X['pc'][:, None], S)[k][:, 0]) if 'pc' in p.X else None; return k, f


def thread(d, along, at, k=1.): return -.030 * k * bell((d - at) / .05) + .035 * k * bell((d - at) / .035) * smooth(-.1, .3, np.sin(along * 2 * np.pi / .32))
def noise(P, s, seed=1):
    """Smooth random values at places in space."""
    r = np.random.default_rng(seed); G = nd.gaussian_filter(r.normal(size=(64, 64, 64)).astype(np.float32), 1, mode='wrap'); G /= G.std(); return nd.map_coordinates(G, (P / s % 64).T, order=1, mode='grid-wrap')


def draw_shirt(f):
    P = f['P']; x, y, z = P.T; ax = np.abs(x); h = np.zeros(len(P)); c = np.tile(np.float32([.345, .365, .245]), (len(P), 1)); al = P @ [0, 1, 0]; body = f['end'] > 60; fr = (z > -1.8) & body; bk = ~fr & body; wear = np.zeros(len(P)); pu = noise(P, .9, 4)
    df = np.where(body, f['front'], 99); h += .055 * smooth(3.3, 3.2, df) * fr + thread(df, al, 2.95) * fr + thread(df, al, .35) * fr; wear += .8 * bell(df / .25) * fr
    b = np.abs((y - 86) % 9.2 - 4.6); r = np.hypot(b, df - 1.65); but = smooth(.62, .56, r) * (x > 0) * fr * (y < 141); h += .13 * but * (1 - .5 * smooth(.34, .28, r)); hole = smooth(.09, .06, np.hypot(np.abs(b) - .13, np.abs(df - 1.65) - .13)) * but; h -= .1 * hole; c = np.where(but[:, None] > .5, np.float32([.23, .185, .13]) * (1.1 - .6 * hole[:, None]), c); bh = box(b, -1, .75) * bell((df - 1.65) / .09) * (x < 0) * fr; h += .04 * bh
    px = ax - 13.6; w = 5.6; top = 136.4 + .06 * px; bot = 121.5 + .12 * np.abs(px); inp = (np.abs(px) < w) & (y < top) & (y > bot) & fr; e = np.minimum.reduce([w - np.abs(px), y - bot]); e = np.where(inp, e, -1); h += .07 * smooth(0, .12, e); h += (thread(e, al + x, .22) + thread(e, al + x, .8)) * (e > .05); wear += .7 * bell((e - .05) / .2) * inp
    fb = 131.2 - .9 * smooth(3, 0, np.abs(px)); inf = (np.abs(px) < w + .15) & (y < top + .1) & (y > fb) & fr; e2 = np.where(inf, np.minimum.reduce([w + .15 - np.abs(px), y - fb, top + .1 - y]), -1); h += .10 * smooth(0, .12, e2); h += thread(e2, al + x, .25) * (e2 > .05); wear += .9 * bell((e2 - .05) / .22) * inf; r2 = np.hypot(px, y - fb - 1.25); b2 = smooth(.58, .52, r2) * fr; h += .12 * b2; c = np.where(b2[:, None] > .5, np.float32([.23, .185, .13]), c)
    yo = 138.2 - .02 * ax; h += (.05 * smooth(-.05, .05, y - yo) + thread(y - yo, x, .25) + thread(y - yo, x, .85)) * bk; wear += .6 * bell((y - yo) / .2) * bk; pl = smooth(138, 137, y) * smooth(104, 126, y) * bk; h += pl * (-.10 * bell((ax - 1.9) / .16) + .08 * smooth(2.0, 1.8, ax)); lo = box(ax, -1, .38) * box(y, yo - 2.1, yo + .1) * bk; h += .12 * lo
    s = f['seam']; near = np.abs(s) < 3; h += near * (.05 * smooth(.05, -.05, -s) * 0 + .05 * smooth(-.05, .05, s) + thread(s, al, .30) + thread(s, al, .95)) ; wear += .5 * bell(s / .2) * near; h += .025 * pu * bell(s / .8) * near
    sd = np.abs(z + 1.8) * (ax > 14) * body + 99 * ((ax <= 14) | ~body); h += -.05 * bell(sd / .08) + thread(sd, al, .5) * (z < -1.8)
    d = f['hem']; h += .05 * smooth(2.05, 1.95, d) + thread(d, x + z, 1.75) + thread(d, x + z, .2); wear += .9 * bell(d / .28); h += .03 * pu * smooth(2.6, 1, d)
    e = f['end']; h += .05 * box(e, 3.35, 3.8) + thread(e, al + z, 3.1) + thread(e, al + z, .25); wear += .9 * bell(e / .25) + .7 * bell((e - 3.4) / .15)
    n = f['neck']; h += thread(n, x + z, .35); mott = noise(P, 5, 2) * .5 + noise(P, 1.6, 3) * .5; c = c * (1 + .035 * mott + .05 * noise(P, .35, 5) * .4)[:, None]; k = np.clip(wear, 0, 1)[:, None] * (.55 + .35 * smooth(-.6, 1, pu))[:, None] * .34; c = c * (1 - k) + np.float32([.54, .55, .43]) * k; return h, c, np.full(len(P), .90) - .35 * but


def draw_collar(f):
    u, v = f['along'], f['across']; m, e = u.max(), v.max(); h = np.zeros(len(u)); out = v > 3.; d = np.minimum(np.minimum(u, m - u), 99); edge = np.abs(e - 1.85 - v); q = np.minimum(np.abs(edge), d); h += thread(q, u + v, .6) * out; h += thread(v, u, .4) + .025 * noise(f['P'], .9, 4) * bell(q / .9); c = np.tile(np.float32([.345, .365, .245]), (len(u), 1)); k = (.36 * bell(q / .22) * (.6 + .3 * noise(f['P'], .8, 6)))[:, None].clip(0, .5); return h, c * (1 - k) + np.float32([.54, .55, .43]) * k * 1., np.full(len(u), .9)


def draw_jeans(f):
    P = f['P']; x, y, z = P.T; ax = np.abs(x); h = np.zeros(len(P)); s = f['side']; r = noise; leg = np.sign(x); cx = np.interp(y, [8, 50, 88], [AT['footL'][0], AT['shinL'][0], AT['legL'][0]]); outer = ax > cx; fr = s > 0; base = np.float32([.150, .205, .300]); lt = np.float32([.44, .52, .61]); al = y
    out = outer * 1.; h += out * (-.06 * bell(s / .08) + .05 * bell((s + .45) / .35)); inn = 1 - out; h += inn * (.05 * smooth(-.05, .05, s) + thread(s, al, .3) + thread(s, al, .85)); wash = .34 + .0 * y
    wash = wash + .34 * np.exp(-((ax - cx + .3) / 5.2) ** 2 - ((y - 66) / 17) ** 2) * fr + .20 * np.exp(-((ax - cx) / 5) ** 2 - ((y - 47) / 7) ** 2) * fr + .16 * np.exp(-((ax - 8) / 6) ** 2 - ((y - 84) / 8) ** 2) * ~fr + .08 * np.exp(-((ax - cx) / 4) ** 2 - ((y - 25) / 12) ** 2) * fr
    a = np.arctan2(y - 78, np.maximum(ax - 1.5, .1)); wh = sum(np.exp(-((a - t + .05 * r(P, 6, 9)) / .035) ** 2) * v for t, v in ((.05, .8), (.24, 1), (.42, .8), (-.14, .5))) * smooth(2, 5, ax) * smooth(17, 11, ax) * fr * (y > 70); wash += .20 * wh; h += .03 * wh
    kn = sum(np.exp(-((y - 50 - t - .28 * np.abs(ax - cx) * q + .5 * r(P, 5, 11)) / .5) ** 2) * v for t, q, v in ((0, 1, 1), (3.2, -1, .9), (-3.4, 1, .8), (6.2, -1, .6), (-6.6, 1, .5))) * smooth(7, 4, np.abs(ax - cx)) * (s < 2); wash += .13 * kn
    fine = r(P * [1, .18, 1], .22, 12); wash += .045 * r(P, 4.5, 13) + .032 * fine
    d = f['hem']; h += .06 * smooth(1.35, 1.25, d) + thread(d, x + z, 1.1); rope = np.sin((np.arctan2(z - 3, ax - cx) * 9 + d * 2.2)); wash += (.26 * bell(d / .22) + .16 * bell((d - 1.35) / .22) * (.5 + .5 * rope) + .08 * rope * smooth(1.6, .8, d)); h += .03 * rope * smooth(1.7, .6, d); wash += .10 * inn * bell((s - .1) / .3) + .13 * out * bell((s + .45) / .5) * (.6 + .4 * r(P, 1.1, 15))
    px = ax - 8.6; w = 7.2 - .05 * (92 - y); bot = 77.6 + .30 * np.abs(px); e = np.where(~fr & (np.abs(px) < w) & (y > bot) & (y < 92.5), np.minimum.reduce([w - np.abs(px), y - bot, 92.5 - y]), -1); h += .08 * smooth(0, .12, e) + (thread(e, x + y, .25) + thread(e, x + y, .9)) * (e > .05); wash += .22 * bell((e - .05) / .22) * (e > -.5)
    o = np.hypot((ax - 17.5) * 1.1, y - 97); po = fr * outer * (y > 84); h += po * (.05 * smooth(11.1, 11., o) + thread(o - 11, x, .3) + thread(o - 11, x, .9)); wash += .22 * bell((o - 11) / .22) * po; fl = fr * (x > 0) * (y > 80); h += fl * thread(np.hypot(x - 0, np.minimum(y - 84, 0)) - 3.2, y, 0); wash = np.clip(wash - .05, .02, 1.); c = base * (1 - wash[:, None]) + lt * wash[:, None]
    g = (h > .012) & ((np.abs(e - .25) < .08) | (np.abs(e - .9) < .08) | (np.abs(d - 1.1) < .08) | ((np.abs(s - .3) < .07) | (np.abs(s - .85) < .07)) & ~outer | po & ((np.abs(o - 11.3) < .08) | (np.abs(o - 11.9) < .08))); c = np.where(g[:, None], np.float32([.52, .40, .24]), c); return h, c, np.full(len(P), .88)


def draw_tee(f):
    P = f['P']; n = f['neck']; u = np.arctan2(P[:, 0], P[:, 2] + 5) * 9; h = .06 * smooth(2.1, 2., n) + .018 * np.sin(u * 2 * np.pi / .24) * smooth(2, 1.9, n) + thread(n, u, 2.25, .7) + thread(n, u, 2.6, .7); d = f['hem']; h += .04 * smooth(2.2, 2.1, d) + thread(d, u, 2, .6); c = np.tile(np.float32([.67, .66, .64]), (len(P), 1)) * (1 + .012 * noise(P, 3, 8) + .010 * noise(P * [1, .3, 1], .2, 9))[:, None]; return h, c, np.full(len(P), .92)


def draw_skin(f, a, hue):
    P = f['P']; uv = f['src']; at = lambda q, s: s_at(q, uv); C = pic.read(a.pic['body_color'], 2048)[..., :3]; n = pic.read(a.pic['body_normal'], 2048); c = at(C, 1); lum = c @ LUM; h = np.zeros(len(P)); mean = np.median(c, 0); c = hue * np.clip(c / mean, .55, 1.45) ** .85; blue = np.zeros(len(P))
    for s, g in F.SIDES:  # veins on the forearm and the back of the hand
        e, w, m = AT['fore' + s], AT['hand' + s], AT['rest1' + s] if 'rest1' + s in AT else AT['hand' + s] + unit(AT['hand' + s] - AT['fore' + s]) * 9; u = unit(w - e); L = np.linalg.norm(w - e); fr = np.array([0, 0, 1.]); fr = unit(fr - fr @ u * u); out = np.cross(fr, u); q = P - e; t = q @ u / L; o = q - (q @ u)[:, None] * u; k = P[:, 0] * g > 22; an = np.degrees(np.arctan2(o @ out, o @ fr)) * g; r = np.linalg.norm(o, axis=1)
        for t0, t1, pts in ((.05, .95, (30, 40, 25, 44, 70, 78)), (.15, .75, (-20, -8, 6, 0, 26)), (.45, .98, (48, 66, 92, 104)), (.98, 1.30, (78, 86, 70, 92)), (.98, 1.28, (104, 112, 100)), (1.08, 1.3, (92, 98, 116))):
            line = np.interp(t, np.linspace(t0, t1, len(pts)), pts) + 5 * noise(P, 3.2, 21); v = bell((an - line) * np.pi / 180 * r / .17) * box(t, t0, t1, .05) * k; h += .045 * v; blue = np.maximum(blue, v)
    c = c * (1 - blue[:, None] * [.05, .015, .0]); c *= (1 + .02 * noise(P, 1.6, 22) + .015 * noise(P, .5, 23))[:, None]; return h, c, .70 + .05 * noise(P, 2.2, 24), s_at(n, uv)
def s_at(img, uv): h, w = img.shape[:2]; return np.stack([nd.map_coordinates(img[..., i], [(1 - uv[:, 1]) * h - .5, uv[:, 0] * w - .5], order=1, mode='nearest') for i in range(3)], -1)


def draw_shoes(f, a):
    P = f['P']; uv = f['src']; c = s_at(pic.read(a.pic['body_color'], 2048)[..., :3], uv); n = s_at(pic.read(a.pic['body_normal'], 2048), uv); y = P[:, 1] - (-F.LEG); L = c @ LUM; med = np.median(L); sole = smooth(3.0, 2.7, y); up = np.float32([.60, .60, .585]) * np.clip(L / med, .45, 1.5)[:, None] ** .55; so = np.float32([.76, .75, .72]) * np.clip(L / np.median(L[sole > .5]), .6, 1.15)[:, None] ** .5 * (1 - .22 * smooth(.9, .1, y) * (.6 + .4 * noise(P, 1.2, 31)))[:, None]; h = -.06 * bell((y - 2.85) / .07) + .03 * bell((y - .9) / .06); c = up * (1 - sole[:, None]) + so * sole[:, None]; c *= (1 - .25 * bell((y - 2.85) / .10))[:, None]; return h, c, .80 - .18 * sole, n


def draw_watch(f, kind):
    u, v = f['along'], f['across']; h = np.zeros(len(u)); n = len(u)
    if kind == 0: d = np.minimum(np.abs(v - v.min()), np.abs(v.max() - v)); g = noise(f['P'], .25, 41); h += .02 * g + thread(np.abs(v - v.max() / 2), u, .72, .8); c = np.float32([.115, .075, .05]) * (1 + .10 * g)[:, None]; c[np.abs(np.abs(v - v.max() / 2) - .72) < .05] = [.34, .26, .18]; return h, c, np.full(n, .62)
    if kind == 1: return h, np.tile(np.float32([.56, .565, .57]), (n, 1)) * (1 + .03 * np.sin(v * 90))[:, None], np.full(n, .26)
    x, y = f['src'].T; r = np.hypot(x, y); a = np.arctan2(x, y); c = np.tile(np.float32([.030, .036, .048]), (n, 1)); lit = np.float32([.80, .79, .74]); m = np.abs((a / (2 * np.pi) * 12 + .5) % 1 - .5) * 2 * np.pi / 12 * r; k = (box(r, 1.12, 1.42, .02) * smooth(.06, .045, m)); mi = np.abs((a / (2 * np.pi) * 60 + .5) % 1 - .5) * 2 * np.pi / 60 * r; k = np.maximum(k, .5 * box(r, 1.46, 1.54, .01) * smooth(.02, .012, mi))
    for t, l, w in ((-1.05, .78, .055), (1.0, 1.18, .042)): q = x * np.sin(t) + y * np.cos(t); o = x * np.cos(t) - y * np.sin(t); k = np.maximum(k, box(q, -.2, l, .02) * smooth(w + .015, w, np.abs(o)))
    return h, c * (1 - k[:, None]) + lit * k[:, None], np.full(n, .16)


# ---- together ------------------------------------------------------------------------------------------------------------
TIERS = dict(high=dict(shirt=8600, collar=1100, jeans=6400, tee=1300, skin=6400, shoes=2600, watch=560), medium=dict(shirt=1880, collar=290, jeans=1580, tee=250, skin=1480, shoes=600, watch=150), low=dict(shirt=1320, collar=180, jeans=1120, tee=180, skin=1180, shoes=420, watch=90))
def build(TMP, RB, tone, repo, S=4096, sizes=(2048, 1024, 512)):
    """tone = linear colour of the face, so that the arms fit it."""
    from people_glb import Glb
    from people_avatar import Mesh
    n = dict(np.load(f'{TMP}/nude.npz')); sh = shirt(TMP); a, so = F.shoes(RB); av, _ = F.nude(RB, 0); parts = dict(shirt=sh, collar=collar(sh), jeans=jeans(TMP), tee=tee(TMP, sh), skin=bare(n), shoes=shoes(so)); w = watch(n); parts.update(watch=w[0], case=w[1], dial=w[2]); cm = pack(list(parts.values())); print('atlas: one side is %.1f cm' % cm, {k: len(p.T) for k, p in parts.items()}); f = S / cm
    low = {k: {} for k in parts}
    for k, p in parts.items():
        softened(p, dict(shirt=2.2, collar=.8, jeans=2.4, tee=2.2, skin=.8, shoes=.5).get(k, .3)); q = 'watch' if k in ('case', 'dial') else k; cnt = [t[q] * (dict(watch=.4, case=.45, dial=.15)[k] if q == 'watch' else 1) for t in TIERS.values()]; P2 = p.T
        if k == 'jeans': P2 = p.T[(p.X['P'][p.T][..., 1] < 97).all(1)]
        keep = p.T; p.T = P2; r = thin(p, [int(min(c, len(P2))) for c in cnt], TMP, repo); p.T = keep; low[k] = dict(zip(TIERS, r))
    rel = np.full((S, S, 3), .5, np.float32); rel[..., 2] = 1; col = np.zeros((S, S, 3), np.float32); rough = np.full((S, S), .9, np.float32); reg = np.full((S, S), -1, np.int8); H = np.zeros((S, S), np.float32); fold = np.zeros((S, S), np.float32); over = np.zeros((S, S, 3), np.float32); hue = np.asarray(tone) * [.90, .87, .85]; hue = np.where(hue <= .0031308, hue * 12.92, 1.055 * np.maximum(hue, 1e-9) ** (1 / 2.4) - .055)
    for k, p in parts.items():
        bake(p, p.T if k == 'jeans' else low[k]['high'], S, rel, fold); m, q = fields(p, S); r = dict(shirt=draw_shirt, collar=draw_collar, jeans=draw_jeans, tee=draw_tee).get(k, lambda q: draw_skin(q, av, hue) if k == 'skin' else draw_shoes(q, a) if k == 'shoes' else draw_watch(q, p.kind))(q); H[m], col[m], rough[m] = r[0], r[1], r[2]; reg[m] = p.reg
        if len(r) > 3: over[m] = r[3] * 2 - 1
    cloth = (reg == TOP) | (reg == BOTTOM) | (reg == INNER); v = rel * 2 - 1; o = over[..., :2] * .9; v[..., 0] += o[..., 0]; v[..., 1] += o[..., 1]; rel = unit(v) * .5 + .5; dark = np.where(fold < 0, 1 + .34 * fold, 1 + .09 * fold); dark = np.where(cloth, dark, 1 + .10 * np.minimum(fold, 0)); lo = nd.gaussian_filter(H, .35 * f / 2) - H; dark *= 1 - np.clip(lo * 3.2, 0, .35) * cloth; col = np.clip(col * dark[..., None], 0, 1); solid = reg >= 0; er = nd.binary_erosion(solid, iterations=1); i = nd.distance_transform_edt(~er, return_distances=False, return_indices=True); col, rough, rel, H = col[i[0], i[1]], rough[i[0], i[1]], rel[i[0], i[1]], H[i[0], i[1]]; rel = pic.slope(rel, nd.gaussian_filter(H, .6), f * 1.0); c = np.dstack([col, rough]).astype(np.float32)
    V0 = np.vstack([p.V for p in parts.values()]); o = np.cumsum([0] + [len(p.V) for p in parts.values()]); T0 = np.vstack([p.T + b for p, b in zip(parts.values(), o)]); out = {}
    for tier in TIERS:
        L = []; g = Glb(TMP)
        for k, p in parts.items():
            t = low[k][tier]; u, i = np.unique(t, return_inverse=True); lift = 1.0 * smooth(104, 97, p.X['P'][u][:, 1])[:, None] if k == 'tee' and tier == 'low' else 0; L.append((p.V[u] + p.soft[u] * lift, p.soft[u], p.st[u], p.W[u], i.reshape(-1, 3), p.reg, 1.))
            if k in ('shirt', 'jeans', 'tee') and tier != 'low': P = p.X['P'][u]; r = lip(p.V[u], p.st[u], p.W[u], i.reshape(-1, 3), .16 if k == 'shirt' else .10, .9 if k != 'jeans' else .35); ok = np.ones(len(r[0]), bool); 
            else: continue
            Q = np.tile(P, (4, 1))[:len(r[0])] if False else None; near = cKDTree(p.V[u]).query(r[0])[1]; y = P[near][:, 1]; ok = y < 60 if k == 'jeans' else np.linalg.norm(P[near] - [0, 149, -4], axis=1) < 14 if k == 'tee' else ok; t2 = r[4][ok[r[4]].all(1)]
            if len(t2): u2, i2 = np.unique(t2, return_inverse=True); L.append((r[0][u2], r[1][u2], r[2][u2], r[3][u2], i2.reshape(-1, 3), p.reg, .62))
        b = np.cumsum([0] + [len(q[0]) for q in L]); m = Mesh(*(np.vstack([q[j] for q in L]) for j in (0, 1, 2, 3)), np.vstack([q[4] + x for q, x in zip(L, b)]), np.zeros(b[-1]), {}); m.m = np.zeros(len(m.T), int); r = np.concatenate([np.full(len(q[0]), q[5]) for q in L]); inner = np.concatenate([np.full(len(q[0]), q[6]) for q in L]); ao = sky(m.V, m.T, m.N, (V0, T0), 32 if tier == 'high' else 20) if tier != 'low' else sky(m.V, m.T, m.N, (m.V, m.T), 20); ao = np.clip(ao * inner, .12, 1); out[tier] = mk.put(g, 'body_0', 'b_hero2', m, np.column_stack([ao, r / 8])); g.write(f'{TMP}/b_hero2_{tier}_raw.glb')
        np.savez(f'{TMP}/hero2_{tier}.npz', V=m.V, T=m.T, r=r)
        if tier == 'high': np.savez(f'{TMP}/hero2_body.npz', V=m.V, T=m.T, uv=m.uv, N=m.N, W=m.W, r=r)
    l = np.where(col <= .04045, col / 12.92, ((col + .055) / 1.055) ** 2.4); mean = [[round(float(v), 4) for v in l[reg == k].mean(0)] for k in range(6)]; return c, rel.astype(np.float32), dict(mean=mean, chest=None, legs=None, cm=round(float(cm), 1), tris=out, mats=['body'])
bell = lambda d: np.exp(-d ** 2)
