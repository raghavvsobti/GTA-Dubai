"""The player's own figure: a head with thick hair swept up and back and a full short beard, and a slim tall body with an open denim shirt jacket over a grey shirt, black jeans and dark shoes.
An own design on two avatars of Microsoft Rocketbox (MIT). No photo of anybody is used.
usage: people_hero.py TMP ROCKETBOX [head] [body] [pictures]      then people_pack.mjs cast ... hero"""
import json, os, sys
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
TMP, RB, *DO = sys.argv[1:]; DO = DO or ['head', 'body', 'pictures']; sys.argv = [sys.argv[0], TMP, RB, 'hero']
import bpy  # noqa: F401  gives mathutils
import numpy as np
import scipy.ndimage as nd
from scipy.spatial import cKDTree
from people_avatar import Avatar, Mesh, sky, smooth, soft_normals, weld
from people_glb import Glb
from people_rig import SEAT, bones
import people_make as mk, people_pictures as pic

E = SEAT['a']; J = bones('a'); N = list(J); LUM = pic.LUM; FACE, WEAR = 'Male_Adult_15', 'Male_Adult_12'
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
lin = lambda q: np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4)
# ---- proportions: see also HERO in src/render/castPeople.ts, which builds the same skeleton ----
LEG = 4.6  # cm that the legs are longer. The eyes stay at their height, so the ground is lower in the rest pose
SHOULDER = 1.3  # cm further out on each side


# ---- head --------------------------------------------------------------------------------------------------------
def shape_head(V):
    """A narrower, longer face with a clear jaw on a slightly smaller skull. Around the eyes nothing moves, so the balls still fit."""
    P = V - E; x, y, z = P.T; far = smooth(3.2, 8.5, np.linalg.norm((P - [0, 0, -1]) * [.75, 1, 1], axis=1)); keep = smooth(-17, -11.5, y); k = 1 - .030 * far * keep; Q = P * k[:, None]
    low = smooth(-1.5, -7.5, y) * keep; Q[:, 0] *= 1 - .022 * low * smooth(-8, 0, z)  # cheeks and jaw
    cheek = np.exp(-(((np.abs(x) - 3.9) / 1.7) ** 2 + ((y + 4.3) / 1.6) ** 2)) * smooth(-3, 0, z); Q[:, 2] += .16 * cheek; Q[:, 0] += np.sign(x) * .12 * cheek  # full cheeks
    smile = np.exp(-(((np.abs(x) - 2.35) / .75) ** 2 + ((y + 6.25) / .8) ** 2)) * smooth(-2, 1, z); Q[:, 1] += .17 * smile; Q[:, 0] += np.sign(x) * .08 * smile  # a hint of a smile
    chin = np.exp(-((y + 9.6) / 2.0) ** 2) * smooth(2.6, .4, np.abs(x)) * smooth(-4, 1, z); Q[:, 1] -= .45 * chin; Q[:, 2] += .25 * chin
    Q[:, 0] *= 1 - .05 * np.exp(-((y + 3.4) / 1.5) ** 2) * smooth(2.4, 1.2, np.abs(x)) * smooth(0, 1.5, z)  # nose
    Q[:, 0] *= 1 + .03 * np.exp(-((y + 8.2) / 1.6) ** 2) * smooth(2.5, 4.5, np.abs(x)) * keep  # corner of the jaw
    Q[:, 2] -= .28 * np.exp(-((y + 3.7) / 1.3) ** 2) * smooth(1.8, .5, np.abs(x)) * smooth(1.5, 3.5, z); Q[:, 0] *= 1 - .07 * np.exp(-((y + 3.9) / 1.1) ** 2) * smooth(2.4, 1.2, np.abs(x)) * smooth(0, 1.5, z)
    back = smooth(-6, -12, z) * smooth(9, 5, y) * smooth(-14, -9, y); Q[:, 2] = np.where(z < -6, -6 + (Q[:, 2] + 6) * (1 - .42 * back * smooth(3, -4, y) - .07 * back), Q[:, 2]); Q[:, 0] *= 1 - .07 * smooth(-7.5, -11, z) * smooth(6, 1, y) * smooth(-14, -9, y)  # the source has long hair in the nape
    Q[:, 2] *= 1 - .072 * smooth(-5.2, -8.2, y) * smooth(-9.05, -8.8, y) * smooth(-5, -8, z)  # no shelf where the nape meets the neck
    rim = smooth(6.4, 8.0, y); Q -= unit(P - [0, 2.6, -9.2]) * (.95 * rim)[:, None]  # the cap of the source sat here: the hair closes over it
    n = smooth(-10.5, -13, y) * smooth(-24, -17, y); Q[:, 0] *= 1 - .05 * n; return Q + E


def sample(img, uv): h, w = img.shape[:2]; return nd.map_coordinates(img, [(1 - uv[:, 1]) * h - .5, uv[:, 0] * w - .5], order=1, mode='nearest')


def rays(V, T, C, D):
    """Distance from C along each direction to the outermost surface, nan where nothing is, and the triangle."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromPolygons(V.tolist(), T.tolist()); r = np.full(len(D), np.nan); f = np.full(len(D), -1); c = Vector(C)
    for i, d in enumerate(D):
        d = Vector(d); q = t.ray_cast(c + d * 40, -d, 40)
        if q[0] is not None: r[i] = 40 - q[3]; f[i] = q[2]
    return r, f


class Scalp:
    """The volume of the hair as a function of the direction from the middle of the skull."""
    C = np.array([0, 166.2, -.6]); NA, NB = 128, 72  # around the axis from the forehead to the back, and along it
    def __init__(s, skin, dark):
        o = Avatar(RB, 'Business_Male_06').split()[0]; oV = shape_head(o.V); a = np.linspace(-np.pi, np.pi, s.NA + 1); b = np.linspace(.004, np.pi - .004, s.NB); A, B = np.meshgrid(a, b); D = np.stack([np.sin(B) * np.sin(A), np.sin(B) * np.cos(A), np.cos(B)], -1); c, q = np.cos(.10), np.sin(.10); D = np.stack([D[..., 0], D[..., 1] * c + D[..., 2] * q, D[..., 2] * c - D[..., 1] * q], -1); s.a, s.b, s.D = A, B, D  # a = roll, 0 is the top; b = 0 at the face, pi at the back
        r, f = rays(skin.V, skin.T, s.C, D.reshape(-1, 3)); q, _ = rays(oV, o.T, s.C, D.reshape(-1, 3)); r = r.reshape(A.shape); q = q.reshape(A.shape); f = f.reshape(A.shape); P = s.C + D * np.nan_to_num(r, nan=9)[..., None]; own = ~np.isnan(r) & (P[..., 1] < E[1] + 7.2)
        d = np.zeros(A.shape); i = own; uv = skin.uv[skin.T[f[i]]].mean(1); d[i] = sample(dark, uv); d[~own] = 1; d[~own & (D[..., 1] < -.3)] = 0; y, z = P[..., 1] - E[1], P[..., 2] - E[2]
        d *= np.where(z > -9, smooth(-1.6, .4, y), smooth(-4.9, -3.2, y)); d = np.where(z > -7.5, d * smooth(.4, 1.6, y + 2.2 * smooth(-3, -7, z)), d); s.mask = smooth(.35, .75, nd.gaussian_filter(d, (1.0, 1.2), mode=('nearest', 'wrap')))
        s.r = nd.gaussian_filter(np.where(own, np.nan_to_num(r), np.minimum(np.nan_to_num(q, nan=11), 12.4) - .75), (1.2, 1.2), mode=('nearest', 'wrap'))
        up = D[..., 1]; front = D[..., 2]; s.r -= np.where(own, 0, .50) * smooth(.85, .15, up) * smooth(.75, .45, front); top = smooth(.45, .92, up); s.up = up
        x = D[..., 0]; crown = smooth(.06, .70, up + .08 * x); vol = .06 + 1.00 * crown + 1.30 * crown * smooth(-.25, .55, front) * (1 + .22 * x) - .35 * crown * smooth(-.2, -.8, front); s.mask = s.mask * np.maximum(smooth(-.10, .22, up), smooth(-.45, -.75, front) * smooth(-.42, -.12, up))
        lift = nd.gaussian_filter(np.random.default_rng(4).normal(size=(s.NB, s.NA)), (5, 1.6), mode=('nearest', 'wrap')); lift = np.column_stack([lift, lift[:, :1]]); vol = vol * (1 + (.55 * lift * crown)); s.vol = nd.gaussian_filter(vol, 1.5, mode=('nearest', 'wrap')) * s.mask ** 1.5
        lean = np.stack([.34 * crown, np.ones_like(up), .28 * smooth(.2, .7, front) - .25 * smooth(0, -.6, front)], -1); s.way = unit(D * (1 - .62 * top[..., None]) + lean * .62 * top[..., None]); s.P = s.C + D * (s.r - .10 - .75 * (1 - s.mask))[..., None] + s.way * s.vol[..., None]; s.S = s.C + D * (s.r - .1)[..., None]
    def at(s, X, a, b): u = (a + np.pi) / (2 * np.pi) * s.NA; v = (b - .004) / (np.pi - .008) * (s.NB - 1); return np.stack([nd.map_coordinates(X[..., k], [v, u], order=1, mode='nearest') for k in range(X.shape[-1])], -1) if X.ndim == 3 else nd.map_coordinates(X, [v, u], order=1, mode='nearest')
    def shell(s, step=1):
        """The closed body of the hair under the strands."""
        P, K = s.P[::step, ::step].copy(), s.mask[::step, ::step]; P[-1] = P[-1].mean(0); h, w = K.shape; I = np.arange(h * w).reshape(h, w); q = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4); keep = (K.ravel()[q] > .12).any(1); V4 = P.reshape(-1, 3)[q]; keep &= np.linalg.norm(V4 - np.roll(V4, 1, 1), axis=2).max(1) < (2.2 if step < 4 else 3.4); q = q[keep]; T = np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); V = P.reshape(-1, 3); A, B = s.a[::step, ::step], s.b[::step, ::step]
        uv = np.stack([.02 + .70 * ((A / np.pi * 1.0 + 1) / 2), .02 + .44 * (B / np.pi)], -1).reshape(-1, 2); n = soft_normals(V, T, weld(V)); n = np.where(((V - s.C) * n).sum(1, keepdims=True) < 0, -n, n); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; flip = (np.cross(b - a, c - a) * n[T[:, 0]]).sum(1) < 0; T[flip] = T[flip][:, ::-1]; ao = (.55 + .33 * smooth(.3, 2.0, s.vol[::step, ::step])) * (1 - .4 * smooth(1.5, 2.3, B)); ao = ao.ravel(); return strip(V, n, uv, T, ao)


class Cards:
    def __init__(s): s.V, s.N, s.uv, s.T, s.ao, s.n = [], [], [], [], [], 0
    def add(s, line, side, normal, wide, tile, v0, v1, ao0, ao1, taper=.55):
        """One ribbon. line = points from the root to the tip, side = across, tile = u from, u to."""
        k = len(line); t = np.linspace(0, 1, k); w = wide * (1 - taper * t ** 1.6)[:, None] / 2; bow = normal * (wide * .10); s.V.append(np.concatenate([line - side * w, line + bow, line + side * w])); n = np.concatenate([unit(normal - side * .45), normal, unit(normal + side * .45)]); s.N.append(n)
        for u in (tile[0], (tile[0] + tile[1]) / 2, tile[1]): s.uv.append(np.column_stack([np.full(k, u), v0 + (v1 - v0) * t]))
        i = np.arange(k - 1) + s.n; s.T += [np.vstack([np.column_stack([i + a * k, i + (a + 1) * k, i + (a + 1) * k + 1]), np.column_stack([i + a * k, i + (a + 1) * k + 1, i + a * k + 1])]) for a in (0, 1)]; s.ao.append(np.tile(ao0 + (ao1 - ao0) * t, 3)); s.n += 3 * k
    def mesh(s): return strip(np.vstack(s.V), np.vstack(s.N), np.vstack(s.uv), np.vstack(s.T), np.concatenate(s.ao))


def strip(V, n, uv, T, ao): W = np.zeros((len(V), len(N))); W[:, N.index('head')] = 1; m = Mesh(V, unit(n), uv, W, T, np.zeros(len(T), int), {}); m.ao = ao; return m
def both(*q): o = 0; T = []; [T.append(m.T + sum(len(p.V) for p in q[:i])) for i, m in enumerate(q)]; ks = set().union(*[m.D for m in q]); r = Mesh(np.vstack([m.V for m in q]), np.vstack([m.N for m in q]), np.vstack([m.uv for m in q]), np.vstack([m.W for m in q]), np.vstack(T), np.concatenate([m.m for m in q]), {k: np.vstack([m.D.get(k, np.zeros_like(m.V)) for m in q]) for k in ks}); r.ao = np.concatenate([m.ao for m in q]); return r


LONG = [(i * .125 + .004, (i + 1) * .125 - .004) for i in range(8)]  # upper half of the picture, eight locks
SHORT_ = [(.75 + i * .0625 + .004, .75 + (i + 1) * .0625 - .004) for i in range(4)]  # lower right corner, four rows of short hair
def locks(s, count, seg=7, seed=1):
    """Long hair on the top: rooted at the skull, up out of the forehead and back over the head."""
    r = np.random.default_rng(seed); c = Cards(); tries = 0; done = 0
    while done < count and tries < count * 40:
        tries += 1; b0 = r.uniform(.30, 2.0) if done % 6 < 3 else r.uniform(1.8, 2.75) if done % 6 == 3 else r.uniform(.22, .62); a0 = r.normal(0, .62 if b0 > .5 else 1.); a0 = float(np.clip(a0, -1.35, 1.35)); m = float(s.at(s.mask, np.array([a0]), np.array([b0]))[0]); up = float(s.at(s.up, np.array([a0]), np.array([b0]))[0])
        if m < .35 or up < .30: continue
        long = r.uniform(.55, .95) * (1 - .25 * smooth(1.2, 2.3, b0)); t = np.linspace(0, 1, seg); b = np.minimum(b0 + long * t, 3.05); a = a0 * (1 - .10 * t) + (.30 + r.normal(0, .10)) * t; lay = r.uniform(.72, 1.06); root = np.clip(smooth(0, .34, t), 0, 1); P = s.at(s.P, a, b); Q = s.at(s.S, a, b); W = unit(s.at(s.way, a, b)); L = Q + (P - Q) * (root * lay)[:, None] + W * (r.uniform(-.08, .42) * np.sin(np.pi * np.clip(t * 1.05, 0, 1)) + .16 * (r.random() < .12) * t)[:, None]
        L[-1] -= W[-1] * .12; d = np.gradient(L, axis=0); side = unit(np.cross(d, W)); c.add(L, side, unit(np.cross(side, d)), r.uniform(1.0, 1.9) * (1 if count > 200 else 1.35), LONG[r.integers(8)], .505, .995, .52, r.uniform(.88, 1.)); done += 1
    return c.mesh()


def crop(s, count, seed=2):
    """Short hair at the sides and the back, combed back and down, and the edge at the temples and the forehead."""
    r = np.random.default_rng(seed); c = Cards(); done = tries = 0
    while done < count and tries < count * 60:
        tries += 1; b0 = r.uniform(.35, 2.9); a0 = r.uniform(-np.pi, np.pi); m, up = (float(s.at(q, np.array([a0]), np.array([b0]))[0]) for q in (s.mask, s.up)); n0 = float(s.at(s.D[..., 2], np.array([a0]), np.array([b0]))[0])
        if m < .45 or up < -.05 and n0 > -.5 or up > .60 or m > .97 and up < .12 and n0 > -.6: continue
        n = unit(s.at(s.D, np.array([a0]), np.array([b0])))[0]; o = s.at(s.P, np.array([a0]), np.array([b0]))[0] - n * .10; w = np.array([0, -.35 - .9 * smooth(-.2, -.8, n[2]), -1.]) + r.normal(0, .16, 3); w = unit(w - n * (w @ n)); long = r.uniform(.55, .95) * (.62 + 1.1 * smooth(.0, .5, up)) * (1 - .45 * smooth(-.35, -.6, up)); t = np.linspace(0, 1, 3)[:, None]; L = o + w * long * t + n * (.09 * t - .07 * t * t); side = unit(np.cross(w, n)); c.add(L, np.tile(side, (3, 1)), np.tile(n, (3, 1)), r.uniform(.5, .95), SHORT_[r.integers(4)], .02, .48, .5, .8, .2); done += 1
    return c.mesh()


def beard(skin, mask, count, seed=3, long=(.16, .30), brow=False):
    """Short hair on the skin itself. It keeps the bones and the shapes of the face at its root."""
    r = np.random.default_rng(seed); T = skin.T; c0 = skin.V[T].mean(1); k = mask[T].mean(1); area = np.linalg.norm(np.cross(skin.V[T[:, 1]] - skin.V[T[:, 0]], skin.V[T[:, 2]] - skin.V[T[:, 0]]), axis=1); p = area * smooth(.72, .97, k); f = r.choice(len(T), count, p=p / p.sum()); w = r.dirichlet((1, 1, 1), count); o = np.einsum('ic,icd->id', w, skin.V[T[f]]); n = unit(np.einsum('ic,icd->id', w, skin.N[T[f]])); c = Cards(); own = []
    for i in range(count):
        x, y, z = o[i] - E
        if brow: d = np.array([np.sign(x) * 1., .55 * smooth(3.4, 1.4, abs(x)) - .10, -.35 * smooth(2.5, 5, abs(x))])
        else: d = np.array([.10 * np.sign(x), -1., .32 * smooth(-9.0, -11., y) - .10]) if y > -5.4 or abs(x) > 2.6 else np.array([.55 * np.sign(x) * smooth(.1, 1.2, abs(x)), -1., .05])
        d = d + r.normal(0, .13, 3); d = unit(d - n[i] * (d @ n[i])); l = r.uniform(*long) * (.75 + .55 * smooth(-8, -10.5, y) * (not brow)); t = np.linspace(0, 1, 3)[:, None]; L = o[i] - n[i] * .03 + d * l * t + n[i] * ((.13 if not brow else .10) * t - .12 * t * t * (not brow)); side = unit(np.cross(d, n[i])); c.add(L, np.tile(side, (3, 1)), np.tile(n[i], (3, 1)), r.uniform(.16, .30) * (1 if count > 500 else 1.5) if not brow else r.uniform(.22, .36), SHORT_[r.integers(4)], .02, .48, .62, 1., .3); own += [f[i]] * 9
    m = c.mesh(); own = np.array(own); q = T[own, np.argmin(np.linalg.norm(skin.V[T[own]] - m.V[:, None], axis=2), axis=1)]; m.W = skin.W[q]; m.D = {s: d[q] for s, d in skin.D.items()}; return m


def grows(P):
    """Where the beard grows, 0..1, by the place on the face (cm from the middle between the eyes): full on chin and jaw, a clean line over the cheek, joined to the moustache, free lips and throat."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; line = np.interp(x, [0, 1.2, 2.6, 3.4, 4.6, 5.6, 6.3, 7.5], [-4.35, -4.45, -5.0, -5.7, -6.2, -6.2, -6.2, -6.2]); edge = np.interp(z, [-5.6, -4.6, -3.6, -2.4, -.8, 1.2, 3.5], [1.5, .8, -2.6, -5.4, -6.6, -6.7, -6.0]); j = smooth(2.9, 4.2, x); line = line * (1 - j) + edge * j; k = smooth(.55, -.85, y - line); throat = np.interp(x, [0, 3, 6, 8], [-11.8, -11.3, -9.2, -7.3]); k = k * smooth(throat - .7, throat + 1.0, y) * smooth(-6.6, -3.6, z) * (1 - .45 * smooth(4.6, 6.4, x) * smooth(-8.5, -5., y))
    lip = np.exp(-(np.abs(x / 2.55) ** 3.2 + np.abs((y + 6.32) / 1.12) ** 3.2)); soul = 1 - .75 * np.exp(-(((x - 1.25) / .55) ** 2 + ((y + 7.35) / .42) ** 2)); return k * (1 - smooth(.25, .6, lip)) * soul
def bearded(skin, dark): return grows(skin.V - E)


def head():
    a = Avatar(RB, FACE); m = a.split()[0]; isl = mk.by_uv(m); u = m.uv[m.T]; cap = ((u[..., 0] > .125) & (u[..., 1] < .34) & (u[..., 1] > .25)).all(1) | ((u[..., 0] > .70) & (u[..., 1] < .30)).all(1); bad = np.unique(isl[cap]); skin = m.part(~np.isin(isl, bad)); skin.V = shape_head(skin.V)
    img = pic.read(a.pic['head_color'], 2048)[..., :3]; t = mk.tone(a, skin, img); dark = smooth(.52, .26, nd.gaussian_filter(img, (2, 2, 0)) @ LUM / float(t @ LUM)); soft = nd.gaussian_filter(dark, 9); tl = lin(np.asarray(t)); tab = dict(tone=[round(float(v), 4) for v in tl], hair=.0105, neck=mk.neck_of(a, skin, pic.read(a.pic['head_color'], 1024, True)[..., :3], t)); s = Scalp(skin, soft)
    solid = (skin.V, skin.T); out = {}; shapes = list(skin.D)
    for tier, (nl, nc, nb, nw, st) in dict(high=(205, 325, 700, 0, 2), medium=(120, 160, 270, 0, 3), low=(80, 70, 110, 0, 4)).items():
        q = skin; q = q.part(~((np.abs(q.V[q.T][..., 0]).max(1) > 7) & (q.V[q.T][..., 1].mean(1) < E[1] - 11) & mk.pale(a, q)))
        if tier != 'low': q = q.finer() if tier == 'high' else q.finer((q.V[q.T].mean(1)[:, 1] > E[1] - 12) & (q.V[q.T].mean(1)[:, 2] > 1))
        k = bearded(q, soft); P = q.V - E; deep = .02 + .10 * smooth(-6.8, -10, P[:, 1]); q.V = q.V + soft_normals(q.V, q.T, weld(q.V)) * (k * deep)[:, None]; k3 = bearded(q, soft)
        # brows: straight and strong
        L = nd.gaussian_filter(dark, 3); br = sample(L, q.uv) * smooth(.8, 1.5, P[:, 1]) * smooth(3.6, 2.6, P[:, 1]) * smooth(5.8, 5.0, np.abs(P[:, 0])) * smooth(-2.5, -.5, P[:, 2])
        parts = [s.shell(st), locks(s, nl, 7 if tier != 'low' else 5), crop(s, nc), beard(q, k3, nb)] + ([beard(q, br, nw, 6, (.45, .75), True)] if nw else []); [p.D.pop(b, None) for p in parts for b in ('blinkL', 'blinkR')]; hair = both(*parts); g = Glb(TMP); z = mk.head_zones(a, q); ao = sky(q.V, q.T, q.N, (np.vstack([solid[0], parts[0].V]), np.vstack([solid[1], parts[0].T + len(solid[0])])), 40 if tier == 'high' else 24)
        ao = ao + (.95 - ao) * smooth(10, 14, E[1] - q.V[:, 1]) * (np.abs(q.V[:, 0]) < 9); near = smooth(3.4, 1.8, np.abs(P[:, 1] - .4)) * smooth(-3, -1, P[:, 2]); ao = ao + (.92 - ao) * .55 * near; x = np.column_stack([ao, z]); b = mk.bust(a, q); b.V = shape_head(b.V) - b.N * (.75 * smooth(-14.5, -11, b.V[:, 1] - E[1]))[:, None]; b = b.part(b.V[b.T][..., 1].mean(1) < E[1] - 9.5) ; x = np.vstack([x, np.column_stack([.95 - .2 * smooth(13, 9, E[1] - b.V[:, 1]), np.zeros((len(b.V), 3))])]); q = mk.joined(q, b); n = mk.put(g, 'skin_0', 'h_hero', q, x, shapes); hx = np.column_stack([hair.ao, np.ones(len(hair.ao))]); n += mk.put(g, 'hair_0', 'o_hero', hair, hx, [d for d in shapes if d in hair.D]); far = s.shell(3); mk.put(g, 'hair_1', 'o_hero', far, np.column_stack([np.ones(len(far.V)) * .8, np.ones(len(far.V))])); g.write(f'{TMP}/h_hero_{tier}_raw.glb'); out[tier] = n; print('head', tier, n, {i: len(p.T) for i, p in enumerate(parts)}, len(q.T))
        if tier == 'high': np.savez(f'{TMP}/hero_head.npz', V=q.V, T=q.T, uv=q.uv, hV=hair.V, hT=hair.T, huv=hair.uv, hN=hair.N, hao=hair.ao)
    tab['tris'] = out; tab['mats'] = ['head', 'opacity']; json.dump(tab, open(f'{TMP}/h_hero.json', 'w')); print(tab)


def hair_picture(size=2048):
    """Locks with an alpha edge in the upper half, closed hair below on the left, short hair below on the right."""
    from PIL import Image, ImageDraw
    k = 2; S = size * k; r = np.random.default_rng(8); im = Image.new('L', (S, S), 0); al = Image.new('L', (S, S), 0); d, da = ImageDraw.Draw(im), ImageDraw.Draw(al)
    def hair(x0, x1, y0, y1, cx, spread, wide, tone):  # y0 = root (below), y1 = tip
        t = np.linspace(0, 1, 26); a = cx + (r.normal(0, spread)) ; bend = r.normal(0, .10); tip = r.normal(0, .06); x = (x0 + x1) / 2 + (x1 - x0) * np.clip(a + bend * np.sin(np.pi * t) + tip * t ** 2, -.485, .485); end = r.uniform(.62, 1.); y = y0 + (y1 - y0) * t * end; w = wide * (1 - t ** 3 * .8)
        for i in range(25): p = [(x[i], y[i]), (x[i + 1], y[i + 1])]; v = int(tone * (.75 + .25 * np.sin(t[i] * 5 + a * 9))); d.line(p, fill=v, width=max(1, round(w[i]))); da.line(p, fill=255, width=max(1, round(w[i])))
    H = S // 2
    for i in range(8):
        x0, x1 = i * S / 8 + 10, (i + 1) * S / 8 - 10; n = [250, 230, 200, 170, 140, 120, 90, 60][i]
        for j in range(n): c = r.choice([-.30, -.1, .12, .3], p=[.2, .3, .3, .2]) if i > 2 else 0; hair(x0, x1, H - 4, 14, c, .10 if i > 2 else .22, r.uniform(3, 7), r.uniform(60, 150) * (.55 + .45 * j / n))
    for i in range(4):
        x0, x1 = (.75 + i * .0625) * S + 8, (.75 + (i + 1) * .0625) * S - 8
        for j in range([70, 60, 48, 38][i]): hair(x0, x1, S - 6, H + 24, 0, .25, r.uniform(3, 6), r.uniform(60, 140))
    L = np.asarray(im.resize((size, size), Image.BOX), np.float32) / 255; A = np.asarray(al.resize((size, size), Image.BOX), np.float32) / 255; h = size // 2; wv = int(size * .74); n = nd.gaussian_filter(r.normal(size=(h, wv)), (60, .9), mode='wrap'); n /= n.std(); m = nd.gaussian_filter(r.normal(size=(h, wv)), (110, 7), mode='wrap'); m /= m.std(); body = np.clip(.34 + .085 * n + .10 * m, .08, .9); fine = r.normal(size=(h, wv)); fine = nd.gaussian_filter(fine, (30, .5), mode='wrap'); fine /= fine.std(); body = np.clip(.27 + .07 * n + .05 * m + .055 * fine, .05, .9); L = L.copy(); A = A.copy(); L[h:, :wv] = body; A[h:, :wv] = 1
    i = nd.distance_transform_edt(A < .4, return_distances=False, return_indices=True); L = L[i[0], i[1]]; g = L[..., None] ** 1.15; c = np.array([.40, .335, .30]) * g * .92; rel = pic.slope(np.tile(np.float32([.5, .5, 1]), (size, size, 1)), nd.gaussian_filter(L, .8), 1.6); return np.dstack([np.clip(c, 0, 1), A]).astype(np.float32), rel


# ---- body --------------------------------------------------------------------------------------------------------
def shape_body(V, W, trousers):
    """Longer legs, wider shoulders, a slim waist, slim trousers."""
    V = V.copy(); arm = W[:, [i for i, n in enumerate(N) if n[:3] in ('arm', 'for', 'twi', 'han', 'thu', 'ind', 'res')]].sum(1); clav = W[:, [N.index('clavL'), N.index('clavR')]].sum(1); side = np.sign(V[:, 0]); V[:, 0] += side * SHOULDER * np.clip(arm + clav * .75, 0, 1)
    for s in 'LR':  # the sleeves follow the arm, no puff at the shoulder
        o = J['arm' + s][1] + [SHOULDER * (1 if s == 'L' else -1), 0, 0]; e = J['fore' + s][1] + [SHOULDER * (1 if s == 'L' else -1), 0, 0]; up = W[:, [i for i, n in enumerate(N) if n in ('arm' + s, 'fore' + s, 'twist' + s)]].sum(1); d = e - o; t = ((V - o) @ d) / (d @ d); c = o + np.clip(t, 0, 1)[:, None] * d; off = V - c; off -= np.clip(t, 0, 1)[:, None] * 0; k = .20 * np.interp(t, [-.15, .05, .30, .7, 1.1, 1.5], [0, .8, 1., .75, .45, .2]) * smooth(.35, .9, up); V -= off * k[:, None]
    x, y, z = V.T; torso = 1 - arm; w = np.exp(-((y - 108) / 13.) ** 2); V[:, 0] *= 1 - .085 * w * torso; mid = -1.5; V[:, 2] = mid + (z - mid) * (1 - .06 * w * torso)
    for s, sg in (('L', 1), ('R', -1)):
        on = trousers * (V[:, 0] * sg > 0) * (V[:, 1] < 97); hip, knee, foot = J['leg' + s][1], J['shin' + s][1], J['foot' + s][1]; y = V[:, 1]; up = np.clip((y - knee[1]) / (hip[1] - knee[1]), 0, 1); lo = np.clip((knee[1] - y) / (knee[1] - foot[1]), 0, 1); c = np.where((y > knee[1])[:, None], knee + (hip - knee) * up[:, None], knee + (foot - knee) * lo[:, None]); d = V - c; k = np.interp(y, [2, 9, 16, 30, 40, 48, 60, 74, 84, 92], [.66, .61, .60, .66, .69, .72, .79, .88, .96, 1.]); k = 1 + (k - 1) * on; V[:, 0] = np.where(on > 0, c[:, 0] + d[:, 0] * k, V[:, 0]); V[:, 2] = np.where(on > 0, c[:, 2] + (d[:, 2]) * (1 + (k - 1) * .92), V[:, 2])
    hip = J['legL'][1][1]; y = V[:, 1]; hand = np.abs(V[:, 0]) > 24; V[:, 1] = np.where(hand, y, y - LEG * np.clip((hip - y) / (hip - J['footL'][1][1]), 0, 1)); return V


def wear():
    a = Avatar(RB, WEAR); m = a.split()[1]; info = mk.CAST[WEAR]; R, rows, mean = mk.regions(a, m, {'islands': {'3': 'inner', '4': 'inner', '8': 'inner', '13': 'bottom', '14': 'bottom'}}); return a, m, R


def body():
    a, m, R = wear(); e = np.zeros(len(m.V)); e[m.T] = R[:, None]; m.D = {}; m.reg = e; m.V = shape_body(m.V, m.W, e == 2); out = {}; solid = (m.V, m.T)
    for tier in mk.TIERS:
        g = Glb(TMP); q = m.part(np.ones(len(m.T), bool)); q.D = {'reg': np.repeat(m.reg[np.unique(m.T)][:, None], 3, 1)}; q.N = soft_normals(q.V, q.T, weld(q.V)) if False else q.N
        if tier == 'high': q = q.finer(); q = q.finer(q.V[q.T].mean(1)[:, 1] > E[1] - 48)
        ao = sky(q.V, q.T, q.N, solid, 40 if tier == 'high' else 24); r = np.round(q.D['reg'][:, 0]); q.D = {}; out[tier] = mk.put(g, 'body_0', 'b_hero', q, np.column_stack([ao, r / 8])); g.write(f'{TMP}/b_hero_{tier}_raw.glb')
        if tier == 'high': np.savez(f'{TMP}/hero_body.npz', V=q.V, T=q.T, uv=q.uv)
    c, _ = body_picture(a, m, R, 1024); l = lin(c[..., :3]); mean = []
    for k in range(6): s = R == k; q = np.stack([sample(l[..., i], m.uv[m.T[s]].mean(1)) for i in range(3)], -1) if s.any() else np.full((1, 3), .5); mean.append([round(float(v), 4) for v in q.mean(0)])
    json.dump(dict(mean=mean, chest=None, legs=None, cm=round(mk.cm_per_uv(m, (R > 0) & (R != 3)), 1), tris=out, mats=['body']), open(f'{TMP}/b_hero.json', 'w')); print('body', out, mean)


def body_picture(a, m, R, size=2048):
    """Blue denim, grey jersey sleeves, a plain light grey shirt, black jeans, dark shoes. The folds of the source stay."""
    from PIL import Image, ImageDraw
    c, n, _ = pic.body(a.pic, size); reg = Image.new('L', (size, size), 0); d = ImageDraw.Draw(reg); uv = m.uv * [size, -size] + [0, size]
    for t, k in zip(m.T, R): d.polygon([tuple(q) for q in uv[t]], fill=int(k) + 1, outline=int(k) + 1)
    reg = np.asarray(reg).astype(int); i = nd.distance_transform_edt(reg == 0, return_distances=False, return_indices=True); reg = reg[i[0], i[1]] - 1; rgb = c[..., :3]; L = rgb @ LUM; f = size / 2048; g = lambda q, s: nd.gaussian_filter(q, s * f); rnd = np.random.default_rng(2); noise = rnd.normal(size=(size, size)); out = rgb.copy(); y, x = np.mgrid[0:size, 0:size] / size; v = 1 - y
    put = lambda k, q: out.__setitem__(k, np.clip(q, 0, 1)[k])
    # denim: one clear blue with worn edges. Seams and buttons of the source stay
    top = reg == 1; big = g(L, 14); fine = L - g(L, 5); warm = rgb[..., 0] - rgb[..., 2]; D = np.array([.300, .405, .530]) * (.86 + .9 * (big - .22) + 2.3 * fine)[..., None]; gold = smooth(.0, .09, warm)[..., None]; put(top, D * (1 - gold) + (np.array([.80, .62, .40]) * (.55 + 1.2 * L[..., None])) * gold)
    # sleeves: grey jersey with single darker threads, folds only from the relief
    tee = (v > .90) & (x > .3) & (x < .66); sl = (reg == 4) & ~tee; heather = g(noise, 1.1) / .18 * .018 + nd.gaussian_filter(rnd.normal(size=(size, size)), (.6 * f + .01, 3 * f)) / .12 * .012; put(sl, np.array([.640, .645, .655]) * (1 + .75 * (g(L, 10) - g(L, 60)) + .45 * (g(L, 2.5) - g(L, 10)) + heather)[..., None])
    put(tee & (reg == 4), np.array([.775, .775, .78]) * (1 + .45 * (g(L, 60) - .82) + heather * .5)[..., None])
    # jeans: black with a little life on the thighs
    bot = reg == 2; put(bot, np.array([.090, .093, .102]) * (.86 + .75 * (g(L, 30) - .38) + .9 * (g(L, 2) - g(L, 22)) + .35 * (L - g(L, 2)))[..., None])
    sh = reg == 3; put(sh, np.array([.115, .112, .112]) * (.72 + .55 * g(L, 1.2) + .3 * (L - g(L, 3)))[..., None]); sole = sh & (v < .36) & (v > .235); put(sole, np.ones_like(out) * .10); rough = c[..., 3].copy(); rough = np.where(sh, .48, rough); rough = np.where(top | bot | sl, np.maximum(rough, .82), rough)
    sk = reg == 0; w = g(sk.astype(np.float32), 26) + 1e-4; wide = np.stack([g(rgb[..., i] * sk, 26) / w for i in range(3)], -1); H = np.array([.66, .47, .36]); put(sk, H * np.clip(rgb / np.maximum(wide, .04), .45, 1.6) ** .8)  # one tone on both sides of the hand
    # nothing printed on the shirt: its relief there is calm
    n = n.copy(); k = (tee & (reg == 4))[..., None]; n = np.where(k, nd.gaussian_filter(n, (5 * f, 5 * f, 0)), n); return np.dstack([out, rough]).astype(np.float32), n


def save(name, c, r, sizes):
    from PIL import Image
    for s in sizes:
        os.makedirs(f'{TMP}/{s}', exist_ok=True)
        for suf, q in (('_c', c), ('_n', r)):
            if s != q.shape[0]: q = np.stack([np.asarray(Image.fromarray(q[..., k].astype(np.float32)).resize((s, s), Image.BOX)) for k in range(q.shape[2])], -1)
            if suf == '_n': v = q[..., :3] * 2 - 1; v /= np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6); q = v * .5 + .5
            pic.write(q, f'{TMP}/{s}/{name}{suf}.png')


def painted(c, skin):
    """The skin under the beard is dark, the cheek over it is clean, the brows are straight and full."""
    q = skin.part(np.ones(len(skin.T), bool)); q.V = shape_head(q.V); u = q.uv[q.T]; P = mk.where(q, u[..., 1].min(1) > .345, c.shape[0]) - E; bad = np.isnan(P[..., 0]); P = np.nan_to_num(P, nan=99.); k = grows(P) * ~bad; S = c.shape[0]; f = S / 2048; r = np.random.default_rng(6); g = lambda a, s: nd.gaussian_filter(a, s); k = g(k, 5 * f); L = c[..., :3] @ LUM; x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    sun = np.exp(-(((x) / 4.6) ** 2 + ((y - 4.4) / 2.6) ** 2)) * (z > -4) + .9 * np.exp(-((x / 1.1) ** 2 + ((y + 1.6) / 2.6) ** 2)) * (z > -1) + .45 * np.exp(-(((x - 3.9) / 1.6) ** 2 + ((y + 3.2) / 1.5) ** 2)); sun = g(np.clip(sun, 0, 1) * ~bad, 8 * f)[..., None]; under = g(np.exp(-(((x - 3.0) / 1.9) ** 2 + ((y - .55) / .75) ** 2)) * (z > -3) * ~bad, 6 * f)[..., None]; lit = c[..., :3] * (1 + sun * [.105, .080, .035]) ; wide = np.stack([g(lit[..., i], 14 * f) for i in range(3)], -1); target = np.array([.80, .60, .45]); lift = under * .5 * smooth(.62, .30, wide @ LUM)[..., None]; c = c.copy(); c[..., :3] = np.clip(lit * (1 - lift) + target * .82 * lift, 0, 1); L = c[..., :3] @ LUM
    face = (z > -5) & (y < -1.5) & (y > -13) & ~bad & (k < .5) & ~((x < 2.7) & (np.abs(y + 6.2) < 1.1)); w = g(((face) & (L > .30)).astype(np.float32), 40 * f) + 1e-3; clean = np.stack([g(c[..., i] * (face & (L > .30)), 40 * f) / w for i in range(3)], -1); m = g((face & (L < .36)).astype(np.float32), 4 * f)[..., None] * smooth(.01, .05, w)[..., None]; c = c.copy(); c[..., :3] = c[..., :3] * (1 - m) + clean * m
    hair = g(r.normal(size=(S, S)), (3.2 * f, .8 * f)); hair /= hair.std(); fine = g(r.normal(size=(S, S)), (2.0 * f, .55 * f)); fine /= fine.std(); hairs = smooth(1.25, -.35, fine + 2.6 * (1 - k) ** 1.4 - .55 * k); shade = .34 * smooth(0, .6, k); edge = np.clip(np.maximum(hairs * smooth(.02, .30, k) * (.62 + .30 * k), shade + .42 * k), 0, .93)[..., None]; dark = np.array([.135, .098, .078]) * (1 + .26 * fine)[..., None]; c[..., :3] = c[..., :3] * (1 - edge) + dark * edge; c[..., 3] = c[..., 3] * (1 - edge[..., 0]) + .6 * edge[..., 0]
    nape = (z < -5.4) * ~bad * smooth(-3.6, -6.6, y + .8 * g(r.normal(size=(S, S)), (7 * f, 1.4 * f)) * 6 * f) * smooth(-5.4, -6.8, z); nape = g(nape, 1.5 * f)[..., None]; low = np.median(c[..., :3][(z < -4) & (y < -11) & ~bad], 0); c[..., :3] = c[..., :3] * (1 - nape) + low * (.9 + .1 * hair[..., None] * .5) * nape
    L = c[..., :3] @ LUM; zone = (np.abs(y - 1.75) < 1.5) & (x < 6.3) & (z > -4) & ~bad; good = (((np.abs(y - 1.9) < 2.3) & (y > .5) & (x < 6.9) & (z > -4) & ~bad) & (L > .46)).astype(np.float32); w = g(good, 16 * f) + 1e-3; skinny = np.stack([g(c[..., i] * good, 16 * f) / w for i in range(3)], -1); m = (g((zone & (y > np.interp(x, [3.2, 4.4], [.95, .30])) & (L < .50)).astype(np.float32), 5 * f) * smooth(.004, .03, w))[..., None]; m = np.clip(m * 1.5, 0, 1); c[..., :3] = c[..., :3] * (1 - m) + skinny * m  # the brows of the source go, thinner ones come
    line = np.interp(x, [1.1, 2.0, 4.0, 5.8], [1.26, 1.38, 1.60, 1.02]); half = np.interp(x, [1.1, 1.7, 3.8, 5.8], [.25, .34, .28, .08]); h2 = g(r.normal(size=(S, S)), (.7 * f, 3.4 * f)); h2 = np.clip(h2 / h2.std(), -1.6, 1.6); brow = smooth(1.25, .60, np.abs(y - line) / half + .16 * h2) * smooth(.95, 1.45, x) * smooth(5.7, 5.0, x) * (z > -4) * ~bad; b = g(brow, .9 * f); b = np.clip(b * (.80 + .07 * h2), 0, .90)[..., None]; c[..., :3] = c[..., :3] * (1 - b) + np.array([.10, .078, .068]) * (1 + .25 * h2[..., None]) * b; return c.astype(np.float32)


def pictures():
    if 'nohead' not in DO:
        a = Avatar(RB, FACE); skin = a.split()[0]; t = mk.tone(a, skin, pic.read(a.pic['head_color'], 1024, True)[..., :3]); z = mk.zone_picture(a, skin); z = nd.zoom(nd.gaussian_filter(z, 2), 2, order=1); c, n = pic.head(a.pic, t, z, 2048, .45); c = painted(c, skin); c, n = mk.grown(skin, (c, n)); save('h_hero', c, n, (2048, 1024, 512))
    c, n = hair_picture(); save('o_hero', c, n, (2048, 1024, 512)); a, m, R = wear(); c, n = body_picture(a, m, R); c, n = mk.grown(m, (c, n)); save('b_hero', c, n, (2048, 1024, 512)); print('pictures')


if __name__ == '__main__': [globals()[k]() for k in ('head', 'body', 'pictures') if k in DO]
