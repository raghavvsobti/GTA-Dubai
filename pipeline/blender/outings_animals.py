"""Camel and falcon for the desert outing, made of clay like the people (people_sculpt.py). Units are cm: x = left, y = up, z = forward."""
import numpy as np
from people_sculpt import Clay, grad, nets, rot, sample, smin
F = np.float32

STAND = dict(dy=0, F=[(17, 150, 50), (18, 113, 42), (16.5, 62, 50), (16.5, 17, 47), (17, 5.5, 53)], H=[(15, 150, -56), (20, 111, -40), (16.5, 69, -66), (16.5, 17, -60), (17, 5.5, -54)],
             neck=[(0, 132, 62), (0, 122, 86), (0, 128, 108), (0, 150, 126), (0, 178, 136), (0, 198, 146)], head=(0, 203, 150), nod=16)
KNEEL = dict(dy=-94, F=[(17, 56, 50), (21, 24, 40), (20, 9, 86), (20, 7, 46), (20, 6, 38)], H=[(16, 56, -52), (30, 34, -14), (27, 10, -72), (27, 8, -26), (27, 6, -18)],
             neck=[(0, 40, 62), (0, 34, 88), (0, 44, 110), (0, 70, 124), (0, 98, 132), (0, 116, 141)], head=(0, 121, 145), nod=12)


def camel(p=STAND, step=1.5):
    """Returns a dict of (points, triangles) per part, and the clay of the body for cloth on top."""
    dy = p['dy']; hx, hy, hz = p['head']; c = Clay((0, 0, -120), (46, 230, 215), step); Y = lambda y: y + dy
    # trunk: deep chest, narrow waist, one hump
    c.ell((0, Y(140), 44), (25, 34, 34), 0); c.ell((0, Y(143), 2), (29, 30, 48), 16); c.ell((0, Y(146), -46), (25, 27, 30), 14); c.ell((0, Y(170), -4), (17, 24, 36), 13); c.ell((0, Y(186), -6), (9.5, 18, 20), 12); c.ell((0, Y(158), 50), (13, 14, 28), 12); c.ell((0, Y(107), 40), (9, 6, 13), 6)
    # legs
    for J, r in ((p['F'], (13, 8.2, 5.6, 3.9, 4.6)), (p['H'], (16, 9.6, 5.2, 3.8, 4.6))):
        a, b, k, f, t = [np.array(q, float) for q in J]; c.ell((a + b) / 2, (10.5, 24, 15) if J is p['F'] else (12, 26, 19), 9, _along(a, b)); c.tube([a, b, (b + k) / 2, k, (k + f) / 2, f], [r[0] * .8, r[1], r[1] * .74, r[2], r[3], r[3] * 1.08], 5); c.ell(k, (6.0, 7.2, 6.4), 3); c.ell(f, (5.0, 5.4, 5.4), 3)
        d = t - f; d[1] = 0; d = d / (np.linalg.norm(d) + 1e-6); c.ell(t + d * 2.5 - (0, 1.2, 0), (8.2, 4.4, 10.5), 3.5, rot(0, np.degrees(np.arctan2(d[0], d[2])), 0)); c.tube([f, t + (0, 1.5, 0)], [r[3] * 1.05, 4.6], 3); c.brush([t + d * 13 + (0, 3, 0), t + d * 7 + (0, 5, 0)], 1.6, -1.5)
    N = p['neck']; c.tube(N, [15.5, 13.5, 11.8, 10, 8.6, 8], 9, n=6); c.tube([np.array(q) - (0, r * .75, -r * .2) for q, r in zip(N[1:5], (13, 11, 9, 7))], [5, 5, 4.4, 3], 5, n=5)
    # head: skull, long muzzle, soft lips
    R = rot(p['nod']); P = lambda x, y, z: np.array([hx, hy, hz]) + R @ np.array([x, y, z], float); c.ell(P(0, 2, 6), (8.2, 9.6, 13), 6, R); c.ell(P(0, -2, 24), (6.2, 7.2, 17), 6, R); c.ell(P(0, -3.6, 38), (5.6, 6.2, 8), 4, R); c.ell(P(0, -9.5, 30), (4.0, 3.4, 11), 3, R); c.ell(P(0, -8.4, 41), (4.4, 3.0, 4.6), 2, R)
    c.ell(P(6.2, 5.6, 9), (3.4, 2.4, 5), 3, R); c.brush([P(7.6, 2.4, 11)], 2.2, -1.6); c.brush([P(5.6, .2, 41), P(4.6, 1.8, 37)], 1.05, -1.9); c.brush([P(0, -4, 46.5), P(0, -7, 45.6)], .9, -1.3); c.brush([P(5.8, -7.0, 24), P(5.6, -6.4, 34), P(4.2, -6.0, 43)], .8, -1.2); c.brush([P(6.4, -2, 16), P(7, -5, 12)], 3.5, 1.2)
    c.tube([P(6.6, 9.2, -1), P(9.6, 13.2, -3.5), P(10.6, 16.6, -4)], [2.4, 2.6, .9], 1.6); c.brush([P(10.4, 13, -1.4), P(11.2, 16, -2.4)], 1.2, -1.4); c.ell(P(0, 12, 0), (5, 4, 6), 4, R)
    # tail
    tz = -76; c.tube([(0, Y(158), tz + 4), (0, Y(146), tz - 6), (0, Y(118) if dy == 0 else 34, tz - 8), (0, Y(98) if dy == 0 else 16, tz - 9)], [3.4, 2.4, 2.0, 3.8], 3, n=4)
    # short curls: strong on hump, neck and shoulders, none on the legs
    d, o = c.full(); o = np.array(o); V, T = nets(d, o, step); g = grad(d, o, step, V); w = np.clip((V[:, 1] - Y(120)) / 40, 0, 1) * np.clip((150 - V[:, 2]) / 30, 0, 1); V = V + g * (w * (fbm(V * .09) * 1.5 + fbm(V * .24 + 9) * .8) + fbm(V * .2 + 4) * .25)[:, None]
    eyes = [_ball(P(s * 6.9, 2.6, 11.2), 2.2) for s in (1, -1)]; E = _merge(eyes)
    # blanket and saddle: a layer over the back
    def layer(off, z0, z1, y0): q = Clay((0, 0, -120), (46, 230, 215), step); q.d = c.d - F(off); q.used = True; b = lambda X, YY, Z: np.maximum(np.maximum(z0 - Z, Z - z1), y0 - YY); X, YY, Z = np.meshgrid(*q.ax, indexing='ij', sparse=True); q.d = np.maximum(q.d, b(X, YY, Z).astype(F)); return q.mesh()
    out = dict(body=(V, T), eyes=E, rug=layer(2.2, -44, 34, Y(122)), pad=layer(4.4, -34, 27, Y(150)))
    halter = []; ring = lambda z, r, y=0, n=26, w=.55: _torus([P(np.cos(a) * r[0], y + np.sin(a) * r[1], z) for a in np.linspace(0, 2 * np.pi, n, False)], w); halter += [ring(27, (6.9, 8.6), -3), ring(3, (9.2, 11.6), 1)] + [_tube([P(s * 7.3, -3, 27), P(s * 8.3, 0, 14), P(s * 9.3, 1, 3)], .55) for s in (1, -1)]; out['halter'] = _merge(halter); out['clay'] = c; out['mouth'] = P(0, -10, 28); return out


def falcon(step=.35):
    """A hooded falcon on a perch. The feet are at y = 0."""
    c = Clay((0, -9, -16), (11, 40, 14), step); c.ell((0, 18, -1), (6.4, 11, 6.6), 0, rot(-14)); c.ell((0, 23, 1.4), (6.6, 7.4, 6.2), 3); c.ell((0, 31.5, 1.6), (3.9, 4.0, 4.4), 2.4); c.ell((0, 31, 5.4), (1.5, 1.5, 1.9), .8); c.tube([(0, 31.3, 6.4), (0, 30.8, 7.8), (0, 29.3, 8.3)], [1.0, .7, .25], .5)
    c.ell((5.3, 17.5, -2.6), (2.0, 12.0, 5.4), 1.4, rot(-15, 0, 5)); c.ell((3.2, 7, -6.6), (1.7, 9, 2.4), 1.0, rot(-20, 0, -8)); c.ell((1.5, 3.5, -7.4), (2.2, 9.5, .9), .8, rot(-16))
    c.tube([(2.6, 9, 1), (2.7, 5, 1.6), (2.7, 1.6, 1.4)], [3.0, 1.9, .8], 1.2)
    for a in (-24, 0, 24): c.tube([(2.7, 1.3, 1.4), (2.7 + np.sin(np.radians(a)) * 2.4, .9, 1.4 + np.cos(np.radians(a)) * 2.6), (2.7 + np.sin(np.radians(a)) * 3.2, -.5, 1.4 + np.cos(np.radians(a)) * 3.4)], [.75, .55, .2], .3)
    for i in range(9): a = i / 8; c.brush([(7.6 - a * .8, 27 - a * 22, -1 - a * 5), (6.8 - a * .6, 25 - a * 22, -6 - a * 4)], .5, .28)
    V, T = c.mesh(); hood = (V[:, 1] > 29.4 - .15 * V[:, 2]) & (V[:, 2] < 5.6); f = hood[T].all(1); return dict(body=(V, T[~f]), hood=(V, T[f]), plume=_merge([_tube([(0, 35, .5), (a * .7, 37.6, -.6), (a * 1.5, 39.4, -2.2)], .28) for a in (-1, 0, 1)]))


# ---- small helpers -----------------------------------------------------------------------------------------------------
def _along(a, b):
    """Turns y to the way from a to b."""
    y = (np.array(b, float) - a); y /= np.linalg.norm(y); y = y * np.sign(y[1] or 1); x = np.cross(y, [0, 0, 1.]); x /= np.linalg.norm(x) + 1e-9; return np.column_stack([x, y, np.cross(x, y)])
def fbm(P):
    r = np.zeros(len(P)); rng = np.random.default_rng(5); T = rng.random((32, 32, 32)); a = .55
    for o in range(3):
        q = P * 2 ** o + o * 7.3; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); s = 0
        for x in (0, 1):
            for y in (0, 1):
                for z in (0, 1): s = s + T[(i[:, 0] + x) % 32, (i[:, 1] + y) % 32, (i[:, 2] + z) % 32] * (f[:, 0] if x else 1 - f[:, 0]) * (f[:, 1] if y else 1 - f[:, 1]) * (f[:, 2] if z else 1 - f[:, 2])
        r += a * (s - .5) * 2; a *= .5
    return r
def _merge(L): V, T, n = [], [], 0; [(V.append(v), T.append(t + sum(len(q) for q in V[:-1]))) for v, t in L]; return np.vstack(V), np.vstack(T)
def _tube(P, r, seg=8, closed=False):
    P = np.array(P, float); n = len(P); D = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); D /= np.linalg.norm(D, axis=1)[:, None]; u = np.cross(D, [.31, .17, .93]); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(D, u); a = np.arange(seg) / seg * 2 * np.pi; V = (P[:, None] + r * (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * v[:, None])).reshape(-1, 3); T = []
    for i in range(n if closed else n - 1):
        for j in range(seg): A, B, C, E = i * seg + j, i * seg + (j + 1) % seg, ((i + 1) % n) * seg + (j + 1) % seg, ((i + 1) % n) * seg + j; T += [(A, B, C), (A, C, E)]
    return V, np.array(T)
def _torus(P, r): return _tube(P, r, closed=True)
def _ball(c, r, n=12):
    a = np.arange(n) / n * 2 * np.pi; b = np.linspace(-1.5, 1.5, 9); V = np.array([[np.cos(p) * np.cos(t), np.sin(p), np.cos(p) * np.sin(t)] for p in b for t in a]) * r + c; T = []
    for i in range(8):
        for j in range(n): A, B, C, D = i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j; T += [(A, C, B), (A, D, C)]
    return V, np.array(T)


if __name__ == '__main__':
    import sys
    for n, m in [('stand', camel(step=2)), ('kneel', camel(KNEEL, 2)), ('falcon', falcon(.5))]: print(n, {k: (len(v[0]), len(v[1])) for k, v in m.items() if isinstance(v, tuple)}); np.savez(f'{sys.argv[1]}/{n}.npz', **{k + s: v[i] for k, v in m.items() if isinstance(v, tuple) for i, s in enumerate(('_v', '_t'))})
