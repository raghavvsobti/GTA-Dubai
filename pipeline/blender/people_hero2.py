"""The second figure of the player: an athletic man in an open overshirt with rolled sleeves over a plain tee, straight jeans, canvas trainers and a watch. Dark hair swept back in layers of thin strands, a short beard on real skin.
An own design. The face and the bare body start from two avatars of Microsoft Rocketbox (MIT), the clothes are own work (people_tailor.py). No photo of anybody is used.
usage: people_tailor.py TMP ROCKETBOX .9 jeans tee shirt, then people_hero2.py TMP ROCKETBOX [head] [body] [pictures], then people_pack.mjs cast ... hero2"""
import json, os, sys
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
TMP, RB, *DO = sys.argv[1:]; DO = DO or ['head', 'body', 'pictures']; sys.argv = [sys.argv[0], TMP, RB, 'hero2']
import bpy  # noqa: F401  gives mathutils
import numpy as np
import scipy.ndimage as nd
from scipy.spatial import cKDTree
from people_avatar import Avatar, Mesh, sky, smooth, soft_normals, weld
from people_glb import Glb
from people_rig import SEAT, bones
import people_make as mk, people_pictures as pic

E = SEAT['a']; N = list(bones('a')); LUM = pic.LUM; FACE = 'Police_Male_07'
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
lin = lambda q: np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4)
rgb = lambda q: np.where(q <= .0031308, q * 12.92, 1.055 * np.maximum(q, 1e-9) ** (1 / 2.4) - .055)
bell = lambda d: np.exp(-d ** 2)


# ---- head --------------------------------------------------------------------------------------------------------
def shape_head(V):
    """An own face: a little longer and narrower, a firm jaw and chin, a straight nose. Around the eyes nothing moves, so the balls still fit."""
    P = V - E; x, y, z = P.T; ax = np.abs(x); sg = np.sign(x); far = smooth(3.2, 8.5, np.linalg.norm((P - [0, 0, -1]) * [.75, 1, 1], axis=1)); keep = smooth(-17, -11.5, y); Q = P.copy()
    Q[:, 0] *= 1 - .020 * far * keep * smooth(-8, -1, z)  # face
    jaw = bell((y + 8.0) / 1.7) * smooth(2.5, 4.6, ax) * smooth(-7, -4, z) * keep; Q[:, 0] += sg * .22 * jaw
    chin = bell((y + 9.8) / 1.9) * smooth(2.8, .4, ax) * smooth(-4, 1, z); Q[:, 1] -= .30 * chin; Q[:, 2] += .22 * chin
    bone = bell((ax - 5.0) / 1.6) * bell((y + 2.6) / 1.3) * smooth(-5, 0, z); Q[:, 0] += sg * .16 * bone; Q[:, 2] += .10 * bone  # cheekbones
    hollow = bell((ax - 4.9) / 1.3) * bell((y + 5.6) / 1.4) * smooth(-4, 0, z); Q[:, 0] -= sg * .16 * hollow
    Q[:, 0] *= 1 - .06 * bell((y + 3.3) / 1.4) * smooth(2.4, 1.0, ax) * smooth(0, 1.5, z)  # nose
    brow = bell((y - 1.7) / .8) * smooth(.8, 2, ax) * smooth(6.2, 4.5, ax) * smooth(-2, 0, z); Q[:, 2] += .12 * brow
    return Q + E


def relaxed(skin):
    """The lids of a calm look: the upper ones a little lower than in the source."""
    k = .13; skin.V = skin.V + k * (skin.D['blinkL'] + skin.D['blinkR']); [skin.D.__setitem__(b, skin.D[b] * (1 - k)) for b in ('blinkL', 'blinkR')]; return skin


def strip(V, n, uv, T, ao): W = np.zeros((len(V), len(N))); W[:, N.index('head')] = 1; m = Mesh(V, unit(n), uv, W, T, np.zeros(len(T), int), {}); m.ao = ao; return m
def both(*q): T = [m.T + sum(len(p.V) for p in q[:i]) for i, m in enumerate(q)]; ks = set().union(*[m.D for m in q]); r = Mesh(*(np.vstack([getattr(m, k) for m in q]) for k in ('V', 'N', 'uv', 'W')), np.vstack(T), np.concatenate([m.m for m in q]), {k: np.vstack([m.D.get(k, np.zeros_like(m.V)) for m in q]) for k in ks}); r.ao = np.concatenate([m.ao for m in q]); return r
def sample(img, uv): h, w = img.shape[:2]; return nd.map_coordinates(img, [(1 - uv[:, 1]) * h - .5, uv[:, 0] * w - .5], order=1, mode='nearest')


class Cards:
    """Ribbons of hair. The picture has eight long locks above and eight short tufts below, from full to a few single hairs."""
    def __init__(s): s.V, s.N, s.uv, s.T, s.ao, s.own, s.n = [], [], [], [], [], [], 0
    def add(s, line, side, normal, wide, tile, ao, taper=.45, bow=.10, long=True, own=0, flip=False):
        k = len(line); t = np.linspace(0, 1, k); w = (wide * (1 - taper * t ** 1.6))[:, None] / 2; u0, u1 = tile / 8 + .003, (tile + 1) / 8 - .003; u0, u1 = (u1, u0) if flip else (u0, u1); rows = [(-1, u0, 0), (0, (u0 + u1) / 2, 1), (1, u1, 0)] if bow else [(-1, u0, 0), (1, u1, 0)]
        for a, u, b in rows: s.V.append(line + side * w * a + normal * (wide * bow * b)); s.N.append(unit(normal + side * .5 * a)); s.uv.append(np.column_stack([np.full(k, u), (.505 + .49 * t) if long else (.01 + .48 * t)])); s.ao.append(np.broadcast_to(ao, (k,)) if np.ndim(ao) else np.full(k, ao)); s.own.append(np.full(k, own))
        i = np.arange(k - 1) + s.n; s.T += [np.vstack([np.column_stack([i + a * k, i + (a + 1) * k, i + (a + 1) * k + 1]), np.column_stack([i + a * k, i + (a + 1) * k + 1, i + a * k + 1])]) for a in range(len(rows) - 1)]; s.n += len(rows) * k
    def mesh(s): m = strip(np.vstack(s.V), np.vstack(s.N), np.vstack(s.uv), np.vstack(s.T), np.concatenate(s.ao)); m.own = np.concatenate(s.own); return m


class Scalp:
    """Where hair grows on the head, how high it lies and which way it goes. Swept up from the forehead and back over the head, short at the sides."""
    def __init__(s, skin, img, tone):
        q = skin.finer().finer(); q.N = soft_normals(q.V, q.T, weld(q.V)); s.V, s.N = q.V, q.N; s.tree = cKDTree(q.V); P = q.V - E; L = nd.gaussian_filter(img @ LUM, 5) / float(tone @ LUM); d = smooth(.62, .34, sample(L, q.uv)); x, y, z = P.T
        s.dark = d * np.maximum(smooth(4.0, 5.2, y), smooth(-5.5, -7, z)) * smooth(-9.5, -7, y); c = q.V[q.T].mean(1); s.c = np.random.default_rng(0)
        A = np.linalg.norm(np.cross(q.V[q.T[:, 1]] - q.V[q.T[:, 0]], q.V[q.T[:, 2]] - q.V[q.T[:, 0]]), axis=1); s.T = q.T; s.A = A / A.sum(); s.mid = c - E
        r = np.random.default_rng(5); s.waves = [(unit(r.normal(size=3)) * r.uniform(.35, .95), r.uniform(0, 6.3)) for _ in range(6)]
    def noise(s, P, k=0): return sum(np.sin(P @ w * (1 + .6 * k) + f + k * 2.1) for w, f in s.waves) / 6 ** .5
    def ground(s, X):
        """The nearest place of the skin and the way out of it."""
        d, i = s.tree.query(X, k=6); w = 1 / (d + .05) ** 2; w /= w.sum(-1, keepdims=True); return (s.V[i] * w[..., None]).sum(-2), unit((s.N[i] * w[..., None]).sum(-2))
    def roots(s, count, seed, want):
        """Places drawn from the skin, likelier where want(P, dark) is high."""
        r = np.random.default_rng(seed); k = want(s.mid) * s.dark[s.T].mean(1) * s.A; f = r.choice(len(s.T), count, p=k / k.sum()); w = r.dirichlet((1, 1, 1), count); return np.einsum('ic,icd->id', w, s.V[s.T[f]])
    def way(s, P, n):
        fore = smooth(7.2, 5.2, abs(P[0])) * smooth(-8, -3.5, P[2]); top = max(smooth(.25, .75, n[1]), fore); back = smooth(-9, -15, P[2]); d = top * np.array([.16 + .05 * P[0], .9 * fore, -1.]) + (1 - top) * np.array([0, -.75 - .5 * back, -.75 * (1 - back)]); d = d - n * (d @ n); return unit(d)
    def lay(s, root, long, height, seg, r, wave=.25, rise=5.5, tip=.75, layer=0.):
        """One lock: out of the skin, up to its height, along the head and down to the tip."""
        L = []; X = root.copy(); ph = s.noise(root - E); b = r.normal(0, .10)
        for i in range(seg):
            t = i / (seg - 1); g, n = s.ground(X); P = g - E; d = s.way(P, n); side = np.cross(n, d); turn = b + wave * (ph * .6 + .5 * s.noise(P, 1)) * (.4 + .6 * t); d = unit(d + side * turn); h = layer * min(1, t * 6) + height * (1 - np.exp(-rise * t)) * (1 - (1 - tip) * t ** 2); L.append((g + n * h, n, d)); X = g + d * long / (seg - 1)
        line = np.array([q[0] for q in L]); n = np.array([q[1] for q in L]); d = unit(np.gradient(line, axis=0)); side = unit(np.cross(d, n)); return line, side, unit(np.cross(side, d))


def front(P): return smooth(-6, 1.5, P[..., 2])
def crest(P):
    """Height of the hair over the skin in cm: one and a half at the forehead, one at the crown, little at the sides and the back."""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; top = smooth(7.0, 11.0, y + .10 * x); return (.30 + top * (.74 + .66 * smooth(-7, 1, z))) * (1 - .55 * smooth(-12, -17, z))


def hair(s, tier):
    r = np.random.default_rng(3); c = Cards(); k = dict(high=1., medium=.55, low=.26)[tier]; big = dict(high=1., medium=1.3, low=1.85)[tier]; seg = dict(high=5, medium=5, low=4)[tier]; n = lambda q: max(6, int(q * k)); bow = .10 if tier == 'high' else 0; up = lambda P: smooth(6.4, 9.0, P[:, 1]); wide = lambda P: smooth(8.6, 6.8, np.abs(P[:, 0]))
    # a full layer close to the head, then two looser ones, then the hair of the forehead and single hairs that stand out
    for count, seed, want, long, wd, lift, layer, tiles, ao, sg in (
        (190, 1, lambda P: up(P), (3.0, 4.4), (1.1, 1.7), .42, .05, (0, 1), (.42, .62), seg), (190, 2, lambda P: up(P) * (.4 + front(P)), (3.6, 5.6), (.8, 1.4), .78, .10, (1, 2, 3), (.45, .85), seg), (150, 3, lambda P: up(P) * (.25 + front(P)), (4.2, 6.6), (.5, 1.0), 1.0, .16, (2, 3, 4), (.5, 1.), seg + 1), (90, 4, lambda P: up(P) * smooth(-1.5, .6, P[:, 2]), (4.2, 6.4), (.6, 1.1), 1.12, .12, (3, 4, 5), (.5, 1.), seg + 1), (60 if tier == 'high' else 0, 5, lambda P: up(P), (3.0, 6.0), (.5, .9), 1.2, .30, (6, 7), (.8, 1.), seg)):
        if not count: continue
        for o in s.roots(n(count), seed, want):
            P = o - E; h = float(crest(P)) * lift * r.uniform(.82, 1.12); L, sd, nm = s.lay(o - 0, r.uniform(*long), h, sg, r, layer=layer); t = np.linspace(0, 1, sg); c.add(L, sd, nm, r.uniform(*wd) * big, int(r.choice(tiles)), ao[0] + (ao[1] - ao[0]) * np.minimum(1, t * 2.2), bow=bow, flip=r.random() < .5)
    # sides and back: short, flat, shorter further down
    for o in s.roots(n(620), 6, lambda P: smooth(9.6, 7.6, P[:, 1]) * smooth(-1.0, 2.6, P[:, 1] + .35 * np.maximum(-9 - P[:, 2], 0))):
        P = o - E; g = smooth(0, 8, P[1]); L, sd, nm = s.lay(o, .75 + 1.5 * g, .10 + .26 * g, 3, r, wave=.15, rise=3, tip=.35); c.add(L, sd, nm, r.uniform(.34, .66) * big, int(r.choice((2, 3, 4, 5))), np.array([.55, .75, .85]), taper=.2, bow=0, long=False, flip=r.random() < .5)
    # fine short hair on the line at the forehead and the temples
    edge = lambda P: smooth(4.5, 5.6, P[:, 1]) * smooth(-7.5, -4, P[:, 2])
    k0 = s.dark; s.dark = k0 * (1 - smooth(.55, .95, k0)) * 4 * (k0 > .10)
    if tier != 'low':
        for o in s.roots(n(210), 7, edge): L, sd, nm = s.lay(o, r.uniform(.8, 2.0), r.uniform(.10, .32), 3, r, wave=.35, rise=4, tip=.6); c.add(L, sd, nm, r.uniform(.35, .75) * big, int(r.choice((4, 5, 6))), .85, taper=.1, bow=0, long=False, flip=r.random() < .5)
    s.dark = k0; return c.mesh()


def under(V, skin):
    """The skin of the chest lies close below the neck of the head, without a step where the neck ends."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    b = BVHTree.FromPolygons(skin.V.tolist(), skin.T.tolist()); V = V.copy()
    for i in range(len(V)):
        q, n, _, d = b.find_nearest(Vector(V[i]), 5.)
        if q is not None: s = (Vector(V[i]) - q).dot(n); V[i] -= np.array(n) * (s + .07) * smooth(3.5, 1.2, d if s < 0 else d * .5) * smooth(-16.5, -14.5, V[i, 1] - E[1])
    return V


def longer(b):
    """The skin of the chest goes on below its ragged lower edge, so that the neckline of the tee always lies on skin."""
    k = weld(b.V); e = np.vstack([b.T[:, [0, 1]], b.T[:, [1, 2]], b.T[:, [2, 0]]]); _, inv, n = np.unique(np.sort(k[e], 1), axis=0, return_inverse=True, return_counts=True); e = e[(n[inv.ravel()] == 1)]; f = np.arange(k.max() + 1)
    for _ in range(60): lo = np.minimum(f[k[e[:, 0]]], f[k[e[:, 1]]]); np.minimum.at(f, k[e[:, 0]], lo); np.minimum.at(f, k[e[:, 1]], lo)
    e = e[f[k[e[:, 0]]] == f[k[e.ravel()[b.V[e.ravel(), 1].argmin()]]]]; u, i = np.unique(e, return_inverse=True); i = i.reshape(-1, 2); m = len(b.V)
    P = b.V[u]; c = P - [0, 0, -4.]; out = unit(np.column_stack([c[:, 0], np.zeros(len(u)), c[:, 2]])); low = np.minimum(P[:, 1] - 2., E[1] - 21.); D = P + out * ((P[:, 1] - low) * .30)[:, None] - b.N[u] * .25; D[:, 1] = low; q = b.part(np.ones(len(b.T), bool)); add = lambda a: np.concatenate([a, a[u]]); q.V = np.vstack([b.V, D]); q.N = add(b.N); q.uv = add(b.uv); q.W = add(b.W); q.D = {s: add(d) for s, d in b.D.items()}
    q.T = np.vstack([b.T, np.column_stack([e[:, 1], e[:, 0], m + i[:, 0]]), np.column_stack([e[:, 1], m + i[:, 0], m + i[:, 1]])]); q.m = np.concatenate([b.m, np.full(2 * len(e), b.m[0])]); return q


def far_hair(s):
    """The hair as one closed cap for the distance."""
    q = s.near.part((s.near_dark[s.near.T].mean(1) > .35)); n = soft_normals(q.V, q.T, weld(q.V)); d = s.dark_at(q.V); q = strip(q.V + n * (crest(q.V - E) * .72 * d)[:, None], n, np.column_stack([(q.V[:, 0] + 12) / 24 * .24 + .003, .51 + .47 * np.clip((q.V[:, 2] - E[2] + 20) / 22, 0, 1)]), q.T, .55 + .4 * smooth(4, 11, q.V[:, 1] - E[1])); q.N = soft_normals(q.V, q.T, weld(q.V)); return q


def grows(P):
    """Where the beard grows, 0..1: full on chin, jaw and lip, thin on the cheeks, free lips and throat."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; line = np.interp(x, [0, 1.2, 2.6, 3.4, 4.6, 5.6, 6.3, 7.5], [-4.3, -4.4, -4.9, -5.5, -5.7, -5.4, -4.6, -4.0]); edge = np.interp(z, [-6.4, -5.6, -4.6, -3.6, -2.4, -.8, 1.2, 3.5], [1.8, 1.2, -.2, -2.9, -4.6, -5.4, -5.8, -5.6]); j = smooth(2.9, 4.2, x); line = line * (1 - j) + edge * j; k = smooth(.7, -1.5, y - line); throat = np.interp(x, [0, 3, 6, 8], [-12.0, -11.5, -9.6, -7.8]); k = k * smooth(throat - 1.0, throat + 1.2, y) * smooth(-7.0, -5.2, z)
    lip = np.exp(-(np.abs(x / 2.6) ** 3.2 + np.abs((y + 6.32) / 1.08) ** 3.2)); soul = 1 - .6 * np.exp(-(((x - 1.3) / .6) ** 2 + ((y + 7.35) / .45) ** 2)); full = .50 + .50 * np.maximum(smooth(-6.6, -8.6, y), np.exp(-((x / 2.6) ** 4 + ((y + 5.1) / .8) ** 4))); return k * (1 - smooth(.25, .6, lip)) * soul * full


def beard(skin, count, big=1., seed=3):
    """Short hair on the skin itself: 3 to 7 mm, single hairs where it ends. It keeps the bones and the shapes of the face at its root."""
    r = np.random.default_rng(seed); T = skin.T; k = grows(skin.V - E)[T].mean(1); A = np.linalg.norm(np.cross(skin.V[T[:, 1]] - skin.V[T[:, 0]], skin.V[T[:, 2]] - skin.V[T[:, 0]]), axis=1); p = A * k ** .8 * smooth(.60, .85, k); f = r.choice(len(T), count, p=p / p.sum()); w = r.dirichlet((1, 1, 1), count); o = np.einsum('ic,icd->id', w, skin.V[T[f]]); n = unit(np.einsum('ic,icd->id', w, skin.N[T[f]])); c = Cards()
    for i in range(count):
        x, y, z = o[i] - E; d = np.array([.12 * np.sign(x), -1., .34 * smooth(-8.8, -11., y) - .05]) if y > -5.6 or abs(x) > 2.6 else np.array([.75 * np.sign(x) * smooth(.1, 1.2, abs(x)), -1., .05]); d = d + r.normal(0, .20, 3); d = unit(d - n[i] * (d @ n[i])); q = k[f[i]]; l = r.uniform(.24, .42) * (.65 + .55 * q); t = np.linspace(0, 1, 2)[:, None]; L = o[i] - n[i] * .02 + d * l * t + n[i] * (.05 + .16 * q) * t; side = unit(np.cross(d, n[i]) + n[i] * r.normal(0, .25)); c.add(L, np.tile(side, (2, 1)), np.tile(n[i], (2, 1)), r.uniform(.13, .22) * big, int(r.choice((4, 5, 6))), .9, taper=.0, bow=0, long=False, own=f[i], flip=r.random() < .5)
    m = c.mesh(); q = T[m.own, np.argmin(np.linalg.norm(skin.V[T[m.own]] - m.V[:, None], axis=2), axis=1)]; m.W = skin.W[q]; m.D = {s: d[q] for s, d in skin.D.items() if s not in ('blinkL', 'blinkR')}; return m


def mouth(skin):
    """Teeth and gums stay behind the skin of the new chin."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    own = (skin.uv[:, 0] < .17) & (skin.uv[:, 1] < .38) & (np.abs(skin.V[:, 0]) < 4) & (skin.V[:, 1] > E[1] - 11); k = own[skin.T].any(1); b = BVHTree.FromPolygons(skin.V.tolist(), skin.T[~k].tolist()); skin.V = skin.V.copy(); n = 0
    for i in np.flatnonzero(own):
        if skin.V[i, 1] > E[1] - 7.2: continue
        q, m, _, d = b.find_nearest(Vector(skin.V[i]), 3.)
        if q is not None: s = (Vector(skin.V[i]) - q).dot(m); n += s > -.5; skin.V[i] -= np.array(m) * max(0., s + .5)
    print('mouth', own.sum(), n); return skin


def source():
    a = Avatar(RB, FACE); skin = a.split()[0]; skin.V = shape_head(skin.V); skin = mouth(relaxed(skin)); img = pic.read(a.pic['head_color'], 2048)[..., :3]; t = np.asarray(mk.tone(a, skin, img)); return a, skin, img, t


def head():
    a, skin, img, t = source(); tab = dict(tone=[round(float(v), 4) for v in lin(t)], hair=.0125, neck=mk.neck_of(a, skin, pic.read(a.pic['head_color'], 1024, True)[..., :3], t)); s = Scalp(skin, img, t); out = {}; shapes = list(skin.D); solid = (skin.V, skin.T)
    s.near = skin; tr = cKDTree(s.V); s.dark_at = lambda V: s.dark[tr.query(V)[1]]; s.near_dark = s.dark_at(skin.V)
    for tier, nb in dict(high=1500, medium=420, low=0).items():
        q = skin.part(np.ones(len(skin.T), bool)); q = q.finer((q.V[q.T].mean(1)[:, 1] > E[1] - 13) & (q.V[q.T].mean(1)[:, 2] > 0)) if tier == 'high' else q.finer((q.V[q.T].mean(1)[:, 1] > E[1] - 12) & (q.V[q.T].mean(1)[:, 2] > 1)) if tier == 'medium' else q
        parts = [hair(s, tier)] + ([beard(q, nb, 1. if tier == 'high' else 1.5)] if nb else []); h = both(*parts); cap = far_hair(s); g = Glb(TMP); z = mk.head_zones(a, q); P = q.V - E; ao = sky(q.V, q.T, q.N, solid, 40 if tier == 'high' else 24); d = s.dark_at(q.V) * smooth(5, 8, P[:, 1]); ao = ao + (.95 - ao) * smooth(10, 14, -P[:, 1]) * (np.abs(q.V[:, 0]) < 9); near = smooth(3.4, 1.8, np.abs(P[:, 1] - .4)) * smooth(-3, -1, P[:, 2]); ao = ao + (.92 - ao) * .45 * near; ao = ao * (1 - .45 * d); x = np.column_stack([ao, z])
        b = mk.bust(a, q); b.V = under(b.V - b.N * (.9 * smooth(-14.3, -15.8, b.V[:, 1] - E[1]))[:, None], skin); c = b.V[b.T].mean(1); b = b.part(c[:, 1] < E[1] - 9.5 - 3 * smooth(-5, -2, c[:, 2])); b = longer(b); x = np.vstack([x, np.column_stack([.95 - .2 * smooth(13, 9, E[1] - b.V[:, 1]), np.zeros((len(b.V), 3))])]); k = mk.joined(q, b); n = mk.put(g, 'skin_0', 'h_hero2', k, x, shapes); n += mk.put(g, 'hair_0', 'o_hero2', h, np.column_stack([h.ao, np.ones(len(h.ao))]), [d for d in shapes if d in h.D]); mk.put(g, 'hair_1', 'o_hero2', cap, np.column_stack([cap.ao, np.ones(len(cap.ao))])); g.write(f'{TMP}/h_hero2_{tier}_raw.glb'); out[tier] = n; print('head', tier, n, [len(p.T) for p in parts], len(q.T), len(cap.T))
        if tier == 'high': np.savez(f'{TMP}/hero2_head.npz', V=k.V, T=k.T, uv=k.uv, hV=h.V, hT=h.T, huv=h.uv, hN=h.N, hao=h.ao)
    tab['tris'] = out; tab['mats'] = ['head', 'opacity']; json.dump(tab, open(f'{TMP}/h_hero2.json', 'w')); print(tab)


def hair_picture(size=2048):
    """Eight long locks above, from full to a few hairs, and eight short tufts below. Each hair has its own brightness, clumps leave gaps."""
    from PIL import Image, ImageDraw
    k = 2; S = size * k; r = np.random.default_rng(8); im = Image.new('L', (S, S), 70); al = Image.new('L', (S, S), 0); d, da = ImageDraw.Draw(im), ImageDraw.Draw(al); H = S // 2
    def one(x0, x1, y0, y1, cx, tip, wide, tone, end, bend, start=0.):
        t = np.linspace(0, 1, 22); u = np.clip(cx + (tip - cx) * t ** 1.4 + bend * np.sin(np.pi * t), -.49, .49); x = (x0 + x1) / 2 + (x1 - x0) * u; y0 = y0 + (y1 - y0) * start; y = y0 + (y1 - y0) * t * end; w = wide * (1 - .75 * t ** 3) * (.35 + .65 * np.minimum(1, t * 5))
        for i in range(21): p = [(x[i], y[i]), (x[i + 1], y[i + 1])]; v = int(np.clip(tone * (.72 + .38 * t[i]), 8, 255)); d.line(p, fill=v, width=max(1, round(w[i]))); da.line(p, fill=255, width=max(1, round(w[i])))
    for i, (n, cl) in enumerate([(420, 9), (330, 7), (230, 6), (150, 5), (90, 4), (48, 3), (20, 3), (9, 2)]):
        x0, x1 = i * S / 8 + 12, (i + 1) * S / 8 - 12; C = r.uniform(-.36, .36, cl); K = np.clip(C * .8 + r.normal(0, .10, cl), -.42, .42); B = r.normal(0, .05, cl); lum = r.uniform(.75, 1.2, cl)
        for j in range(n): q = r.integers(cl); one(x0, x1, H - 4, 14, np.clip(C[q] + r.normal(0, .11 if i > 1 else .2), -.48, .48), np.clip(K[q] + r.normal(0, .045 if i > 1 else .13), -.48, .48), r.uniform(2.4, 5.4), 118 * lum[q] * r.uniform(.6, 1.3) * (.6 + .4 * j / n), r.uniform(.66, 1.), B[q] + r.normal(0, .02), r.uniform(0, .10))
    for i, (n, wide) in enumerate([(230, 5), (160, 5), (110, 5), (75, 4.5), (46, 4.5), (24, 5), (12, 6), (6, 7)]):
        x0, x1 = i * S / 8 + 12, (i + 1) * S / 8 - 12
        for j in range(n): c = r.uniform(-.44, .44); one(x0, x1, S - 6, H + 24, c, np.clip(c + r.normal(0, .08), -.48, .48), wide * r.uniform(.7, 1.3), 108 * r.uniform(.6, 1.35), r.uniform(.45, 1.), r.normal(0, .03), r.uniform(0, 1) ** 1.6 * .45)
    L = np.asarray(im.resize((size, size), Image.BOX), np.float32) / 255; A = np.asarray(al.resize((size, size), Image.BOX), np.float32) / 255; i = nd.distance_transform_edt(A < .5, return_distances=False, return_indices=True); L = L[i[0], i[1]]; g = L[..., None] ** 1.1; c = np.array([.40, .345, .31]) * g * .95; rel = pic.slope(np.tile(np.float32([.5, .5, 1]), (size, size, 1)), nd.gaussian_filter(L, .7), 2.2); return np.dstack([np.clip(c, 0, 1), A]).astype(np.float32), rel


def painted(c, n, skin):
    """What the photo of the source lacks: denser dark hair on the scalp, a fuller beard between the pores, straighter and stronger brows, zones of shine, red where the blood is near."""
    S = c.shape[0]; f = S / 2048; P = mk.where(skin, np.ones(len(skin.T), bool), S) - E; uvy = np.mgrid[0:S, 0:S][0] / S; bad = np.isnan(P[..., 0]) | (uvy > .72); P = np.nan_to_num(P, nan=99.); x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; r = np.random.default_rng(6); g = lambda a, s: nd.gaussian_filter(a, s * f); no = lambda sx, sy: (lambda q: q / q.std())(nd.gaussian_filter(r.normal(size=(S, S)).astype(np.float32), (sy * f, sx * f))); C = c[..., :3].copy(); rough = c[..., 3].copy(); L = C @ LUM; wide = np.stack([g(C[..., i], 14) for i in range(3)], -1)
    # scalp: no grey shine, one dark tone with strands
    scalp = smooth(.55, .30, g(L, 6)) * np.maximum(smooth(3.6, 5.0, y), smooth(-6, -7.5, z)) * smooth(-9, -6.5, y) * ~bad; scalp = g(scalp, 3)[..., None]; hl = np.clip(L, 0, .42); C = C * (1 - scalp) + (np.array([.92, .80, .72]) * (.035 + .52 * hl[..., None] ** 1.05)) * scalp; rough = rough * (1 - scalp[..., 0]) + .62 * scalp[..., 0]
    # one skin: the red patches of the photo go, its light and dark stays
    lipz = np.exp(-(np.abs(x / 2.7) ** 4 + np.abs((y + 6.35) / 1.0) ** 4)); own = np.clip(1 - scalp[..., 0] - lipz, 0, 1) * ~bad * smooth(.10, .2, C @ LUM); La = np.maximum(C @ LUM, .02); tint = C / La[..., None]; m0 = g(own, 45) + 1e-4; far = np.stack([g(tint[..., i] * own, 45) for i in range(3)], -1) / m0[..., None]; k1 = (.75 * own)[..., None]; C = C * (1 - k1) + far * La[..., None] * k1
    # beard: hairs of the photo stay, own ones fill the gaps
    k = g(grows(P) * ~bad, 7); hair = no(.75, 3.0) + .55 * no(.6, 1.6); hairs = smooth(1.15, 2.1, hair + 2.5 * k - .1); shade = .42 * smooth(.05, .8, k); e = np.clip(np.maximum(hairs * smooth(.03, .25, k) * (.45 + .33 * k), shade), 0, .85)[..., None]; dark = np.array([.112, .086, .072]) * (1 + .18 * np.clip(hair, -2, 2))[..., None]; C = C * (1 - e) + dark * e; rough = rough * (1 - .6 * e[..., 0]) + .62 * .6 * e[..., 0]
    # brows: the hairs of the photo, darker and fuller, with a straight lower edge
    line = np.interp(x, [1.0, 2.0, 4.0, 5.9], [1.45, 1.62, 1.98, 1.30]); half = np.interp(x, [1.0, 1.7, 3.8, 5.9], [.30, .40, .32, .08]); h2 = np.clip(no(3.0, .7), -1.8, 1.8); b = smooth(1.5, .55, np.abs(y - line) / half + .22 * h2) * smooth(.75, 1.4, x) * smooth(6.0, 5.1, x) * (z > -4) * ~bad; b = np.clip(g(b, .8) * (.46 + .16 * h2), 0, .75)[..., None]; C = C * (1 - b) + np.array([.115, .085, .070]) * (1 + .2 * h2[..., None]) * b
    skinny = np.clip(1 - scalp[..., 0] - e[..., 0] - b[..., 0], 0, 1) * ~bad
    red = .9 * bell(np.linalg.norm((P - [0, -3.7, 4.2]) / [1.5, 1.4, 2.2], axis=-1)) + .25 * bell(np.linalg.norm((np.abs(P) * [1, 0, 0] + P * [0, 1, 1] - [4.3, -3.2, 2]) / [2.0, 1.6, 4], axis=-1)) + .25 * smooth(6.4, 7.4, x) * smooth(-5, -3.5, y) * smooth(3.5, 2, y); red = (red * skinny)[..., None]; C = C * (1 + red * [.035, -.060, -.050]); C *= (1 + .022 * no(26, 26) * skinny)[..., None] * (1 + np.array([.010, -.006, -.010]) * (no(9, 9) * skinny)[..., None])
    spots = smooth(3.3, 3.9, no(1.6, 1.6)) * skinny * smooth(-13, -9, y); C *= (1 - .10 * spots)[..., None]
    under = bell((x - 3.0) / 1.7) * bell((y + 1.75) / .55) * (z > -3) * ~bad; C *= (1 - .06 * under)[..., None] * (1 + np.array([.0, -.02, .0]) * under[..., None])
    oil = np.maximum.reduce([bell(np.linalg.norm((P - [0, -2.5, 3]) / [1.2, 2.6, 3], axis=-1)), .8 * np.exp(-((x / 3.4) ** 4 + ((y - 4.2) / 1.9) ** 4)) * (z > -4), .5 * bell(np.linalg.norm((P - [0, -9.4, 2]) / [1.6, 1.1, 3], axis=-1))]) * skinny; lips = np.exp(-(np.abs(x / 2.45) ** 3 + np.abs((y + 6.35) / .85) ** 3)) * (z > -1) * ~bad; rough = rough - .11 * oil * skinny + .05 * smooth(4.2, 5.5, x) * skinny; rough = rough * (1 - .55 * lips) + .34 * .55 * lips; C *= 1 + (np.array([.02, -.05, -.03]) * lips[..., None])
    rel = pic.slope(n, -.6 * np.maximum(hairs, 0) * smooth(.03, .25, k), .10); return np.dstack([np.clip(C, 0, 1), np.clip(rough, .2, 1)]).astype(np.float32), rel


def save(name, c, r, sizes):
    from PIL import Image
    for s in sizes:
        os.makedirs(f'{TMP}/{s}', exist_ok=True)
        for suf, q in (('_c', c), ('_n', r)):
            if s != q.shape[0]: q = np.stack([np.asarray(Image.fromarray(q[..., k].astype(np.float32)).resize((s, s), Image.BOX)) for k in range(q.shape[2])], -1)
            if suf == '_n': v = q[..., :3] * 2 - 1; v /= np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6); q = v * .5 + .5
            pic.write(q, f'{TMP}/{s}/{name}{suf}.png')


def headpics():
    a, skin, img, t = source(); z = mk.zone_picture(a, skin); z = nd.zoom(nd.gaussian_filter(z, 2), 2, order=1); c, n = pic.head(a.pic, t, z, 2048, .35); c, n = painted(c, n, skin); c, n = mk.grown(skin, (c, n)); save('h_hero2', c, n, (2048, 1024, 512)); c, n = hair_picture(); save('o_hero2', c, n, (2048, 1024, 512))


def body():
    import people_outfit as O; repo = os.environ.get('REPO') or os.path.dirname(os.path.dirname(HERE)); tone = json.load(open(f'{TMP}/h_hero2.json'))['tone']; c, n, tab = O.build(TMP, RB, tone, repo); save('b_hero2', c, n, (2048, 1024, 512)); json.dump(tab, open(f'{TMP}/b_hero2.json', 'w')); print('body', tab)


if __name__ == '__main__':
    if 'head' in DO: head()
    if 'body' in DO: body()
    if 'headpics' in DO or 'pictures' in DO: headpics()
