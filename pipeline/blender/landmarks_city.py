"""Ten more Dubai landmarks in true size. The kit is in art/blender/landmarks.py, the first ten are in sights_icons.py.

  python pipeline/blender/landmarks_city.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far

Plans follow the map footprints: x runs along `rot` in data/landmarks.json, y is to its left, z is up. Heights come from the map too,
the rows in data/landmarks.json say where they do not. No photo is traced and no foreign model is used.
Facade kinds 1 to 12 are listed in art/blender/landmarks.py. Added here: 13 lit concrete lattice with round openings, 14 blue glass,
15 warm hall glass, 16 dark glass with close mullions, 17 lit stone, 18 stone with small windows, 19 white bands with glass between them,
20 dark blue glass of the JW towers, 21 pale wall with punched windows.
"""
import os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.normpath(os.path.join(HERE, '../../art/blender')))
from landmarks import *

DEG = math.radians


# ---------------------------------------------------------------- outlines and strips
def ccw(P): return P if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) > 0 else P[::-1]
def off(P, d):
    """Outline moved outwards by d, corners stay corners."""
    o = []
    for i, p in enumerate(P):
        a, b, c = Vector(P[i - 1]), Vector(p), Vector(P[(i + 1) % len(P)]); u, v = (b - a).normalized(), (c - b).normalized(); n0, n1 = Vector((u.y, -u.x)), Vector((v.y, -v.x)); n = n0 + n1; k = max(.35, 1 + n0.dot(n1)); o.append(tuple(b + n * d / k))
    return o


def round_(P, n, k=3):
    """Smooth closed curve near the outline, n points evenly spaced."""
    P = [Vector(p) for p in ccw(P)]
    for _ in range(k): P = [q for a, b in zip(P, P[1:] + P[:1]) for q in (a.lerp(b, .25), a.lerp(b, .75))]
    d = np.concatenate([[0], np.cumsum([(b - a).length for a, b in zip(P, P[1:] + P[:1])])]); X, Y = np.array([[*p] for p in P + P[:1]]).T; s = np.arange(n) * d[-1] / n
    return list(zip(np.interp(s, d, X).tolist(), np.interp(s, d, Y).tolist()))


def scale(P, k, c=None, ky=None): c = c or centre(P); return [(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * (k if ky is None else ky)) for x, y in P]
def centre(P): return (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P))
def at(P, z): return [(x, y, z) for x, y in P]


def shell(m, P, z0, z1, style, roof=None, angle=35, taper=None, **k): skin(m, [at(P, z0), at(taper or P, z1)], style, cap1=roof, angle=angle, **k)
def ledge(m, P, z, h, out, style, top=True, angle=35):
    """A slab edge around the outline: underside, face, top."""
    Q = off(P, out); R = [at(P, z), at(Q, z), at(Q, z + h)] + ([at(P, z + h)] if top else []); m.add(loft(R, False, False), style, angle=angle, solid=False)


def part_ledge(m, P, z, h, out, style, keep):
    """The same, only on the edges i where keep(i) holds."""
    Q = off(P, out); n = len(P); V = at(P, z) + at(Q, z) + at(Q, z + h) + at(P, z + h); F = []
    for i in range(n):
        j = (i + 1) % n
        if keep(i): F += [(i, j, n + j, n + i), (n + i, n + j, 2 * n + j, 2 * n + i), (2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i)]
    if F: m.add((V, F), style, angle=35, solid=False)


def fin(m, p, n, z0, z1, d, w, style, back=0.1, top=True, z2=None):
    """Upright blade at p, d deep along the outward normal n, w wide."""
    p, n = Vector(p[:2]), Vector(n).normalized(); t = Vector((-n.y, n.x)) * w / 2; a, b = p - n * back, p + n * d; q = [a - t, b - t, b + t, a + t]
    V = at([tuple(v) for v in q], z0) + at([tuple(v) for v in q], z1); F = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)] + ([(4, 5, 6, 7)] if top else []) + ([(3, 2, 1, 0)] if z0 > 6 else []); m.add((V, F), style, angle=20, solid=False)


def fins(m, P, step, z0, z1, d, w, style, start=0.0, keep=None, top=True):
    """Blades at even steps along the outline."""
    run = 0.0; nxt = start; n = len(P)
    for i in range(n):
        a, b = Vector(P[i]), Vector(P[(i + 1) % n]); l = (b - a).length
        if l < 1e-6: continue
        t = (b - a) / l
        while nxt < run + l - 1e-6:
            if keep is None or keep(i): fin(m, a + t * (nxt - run), (t.y, -t.x), z0, z1, d, w, style, top=top)
            nxt += step
        run += l


def quad(m, q, style, uv=None): m.add((q, [tuple(range(len(q)))]), style, solid=False, uv=[uv] if uv else None)
def wall(m, a, b, z0, z1, style, u0=None):
    """Upright wall from a to b, seen from its right hand side."""
    l = math.dist(a, b); u0 = -l / 2 if u0 is None else u0; quad(m, [(*a, z0), (*b, z0), (*b, z1), (*a, z1)], style, [(u0, z0), (u0 + l, z0), (u0 + l, z1), (u0, z1)])


def slab(m, P, z0, z1, style, under=True): m.add(loft([at(P, z0), at(P, z1)], under, True), style, angle=30, solid=False)
def dome(m, r, z, h, n, style, c=(0, 0), k=6, r1=0.02, e=1.0): m.add(lathe([(max(r1, r * cos(pi / 2 * i / k) ** e), z + h * sin(pi / 2 * i / k)) for i in range(k + 1)], n, c, False, True), style, angle=50, solid=False)


RED = st(0xff3020, .4, 0, 11)


# ---------------------------------------------------------------- Sheikh Rashid Tower, World Trade Centre: 149 m roof, 184 m mast
def dwtc(m, L):
    FL, B = 3.65, 3.1; hx, hy, ax, ay = 24.9, 22.8, 6.5 * B, 6 * B; top = 37 * FL; in_ = 1.25
    lattice, stone, pale, dark, glass = st(0xcbbfa6, .85, 0, 13), st(0xd8cdb6, .85, 0, 17), st(0xe2d9c6, .8, 0, 17), st(0x2b2c2a, .5, .1), st(0x9a927f, .4, .2, 7)
    face = [((0, -1), hy, ax), ((1, 0), hx, ay), ((0, 1), hy, ax), ((-1, 0), hx, ay)]
    P = lambda n, o, s: (n[0] * o - n[1] * s, n[1] * o + n[0] * s)
    for (n, o, a), (n2, o2, a2) in zip(face, face[1:] + face[:1]):
        i = in_ if L < 2 else 0; wall(m, P(n, o - i, -a), P(n, o - i, a), 2 * FL, top, lattice, 0); wall(m, P(n, o - 3.2, -a), P(n, o - 3.2, a), 0, 2 * FL, glass)
        c0, c1 = P(n, o - i, a), P(n2, o2 - i, -a2); d = Vector((n[0] + n2[0], n[1] + n2[1])).normalized()
        if L < 2:  # the open ladder in each cut corner
            q0, q1 = [tuple(Vector(c) - d * 1.2) for c in (c0, c1)]; wall(m, q0, q1, 0, top, dark); wall(m, c0, q0, 0, top, stone); wall(m, q1, c1, 0, top, stone)
            for k in range(1, 38): z = k * FL; e = [tuple(Vector(c) + d * .5) for c in (c0, c1)]; V = [(*q0, z - 1.35), (*q1, z - 1.35), (*e[1], z - 1.1), (*e[0], z - 1.1), (*e[1], z - .25), (*e[0], z - .25), (*q1, z), (*q0, z)]; m.add((V, [(0, 3, 2, 1)[::-1], (3, 2, 4, 5), (5, 4, 6, 7)]), stone, solid=False)
        else: wall(m, c0, c1, 0, top, st(0xb9ae98, .85, 0, 13), 0)
        if L < 2:
            for k in range(round(2 * a / B) + 1): s = -a + k * B; e = k in (0, round(2 * a / B)); fin(m, P(n, o - i, s), n, 0 if k % 2 == 0 or e else 2 * FL, top + 1.0, in_, 1.15 if e else .74, stone)
            for k in range(2, 38):  # sloped sun breakers on every floor
                z = k * FL; q = [(0, -.55), (1.0, -.1), (1.0, .55), (0, .95)]; V = [(*P(n, o - i + d_, s), z + h) for s in (-a, a) for d_, h in q]; m.add((V, [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3)]), stone, angle=20, solid=False)
        else: wall(m, P(n, o, -a), P(n, o, a), top - 1.5, top + 1, stone)
    out = [P(n, o - .2, s) for n, o, a in face for s in (-a, a)]; slab(m, scale(out, .985), top - .6, top, st(0x9c9484, .9), False)
    if L < 2: slab(m, off(out, -.3), 2 * FL - .8, 2 * FL - .3, stone); ledge(m, off(out, -.2), 2 * FL - 1.0, 1.2, .5, pale)
    # crown: dark neck, struts that lean out, a gallery with openings and an open concrete frame on top
    oct_ = lambda r, k=1.0: [(r * cos(DEG(22.5 + 45 * i)) * 1.06, r * sin(DEG(22.5 + 45 * i)) * k) for i in range(8)]
    slab(m, oct_(16.5), top, top + 4.2, st(0x4b4a44, .7), False); g = [oct_(18.6), oct_(20.4), oct_(20.4)]
    skin(m, [at(g[0], top + 3.8), at(g[1], top + 5.2), at(g[2], top + 9.0)], pale, cap0=st(0x8d8572, .9), cap1=st(0x9c9484, .9), angle=20)
    if L < 2:
        for i in range(8):
            a, b = Vector(g[1][i]), Vector(g[1][(i + 1) % 8]); t = (b - a).normalized(); nn = (t.y, -t.x); k = 5
            for j in range(k):
                c = a.lerp(b, (j + .5) / k); w = 1.0; q = off([tuple(c + t * w * x + Vector((0, 0))) for x in (-1, 1)] + [tuple(c - Vector(nn))], 0)
                V = [(*(c + t * x + Vector(nn) * .06), top + 7.1 + y) for x, y in ell(1.25, 1.1, 10 if L == 0 else 6)]; m.add((V, [tuple(range(len(V)))]), dark, solid=False)
            if L == 0: [fin(m, a.lerp(b, j / k), nn, top + 5.1, top + 9.2, .45, .5, stone) for j in range(k)]
            c = Vector(oct_(16.5)[i]); d = Vector(g[1][i]); bar(m, (*c, top + .2), (*d, top + 5.0), .55, stone, 4); bar(m, (*d, top + 9), (*(d * 1.0), top + 13), .55, stone, 4)
            e, f = Vector(oct_(20.7)[i]), Vector(oct_(20.7)[(i + 1) % 8]); bar(m, (*e, top + 13), (*f, top + 13), .62, stone, 4); e, f = Vector(oct_(15.5)[i]), Vector(oct_(15.5)[(i + 1) % 8]); bar(m, (*e, top + 13), (*f, top + 13), .45, stone, 4); bar(m, (*e, top + 9), (*e, top + 13), .4, stone, 4); bar(m, (*e, top + 13), (*Vector(oct_(20.7)[i]), top + 13), .4, stone, 4)
        rr = np.random.default_rng(3); [bar(m, (x, y, top + 9), (x, y, top + 13 + h), .11, st(0xd0d0cc, .5), 3) for x, y, h in ((float(rr.uniform(-13, 13)), float(rr.uniform(-13, 13)), float(rr.uniform(2, 7))) for _ in range(12 if L == 0 else 4))]
    slab(m, oct_(8), top + 9, top + 14, st(0xb9ae98, .85), False)
    k = (16, 9, 5)[L]; m.add(lathe([(2.5, top + 14), (2.5, 171), (1.5, 171.6), (1.35, 179), (.55, 179.3), (.3, 184)], k), pale, angle=40, solid=False); m.add(lathe([(.35, 183), (.5, 183.4), (.3, 184)], 6), RED, solid=False)
    if L == 0: [m.add(lathe([(2.5, z), (2.75, z + .1), (2.75, z + .6), (2.5, z + .7)], k, cap0=False, cap1=False), stone, solid=False) for z in (154, 159.5, 165)]


# ---------------------------------------------------------------- The Gate, DIFC, 60 m
def gate(m, L):
    X, Y, H = 31.2, 31.2, 60; w = 15.2; z1, z2 = 40.5, 48.5
    stone, plain, dark, glass, white = st(0xc3c1bb, .75, .05, 18), st(0xcbc9c3, .7, .05, 17), st(0x23282c, .15, .4, 16), st(0x8fa0a8, .3, .4, 7), st(0xd6d5d0, .6, .1, 17); soffit = st(0xb2b0aa, .6, .1, 17)
    for s in (-1, 1):  # legs: stone with rows of small square windows outside, glass towards the arch
        x0, x1 = sorted((s * X, s * (X - w))); q = [(x0, -Y), (x1, -Y), (x1, Y), (x0, Y)]
        for i in range(4):
            a, b = q[i], q[(i + 1) % 4]; inner = abs(abs(a[0]) - (X - w)) < .01 and abs(a[0] - b[0]) < .01; l = math.dist(a, b)
            wall(m, a, b, 0, z1, glass if inner else stone, 0); n = Vector((b[1] - a[1], a[0] - b[0])).normalized()
            if L < 2:
                for t in (0, 1): c = Vector(a).lerp(Vector(b), (.55 + t * (l - 1.1)) / l); fin(m, c, n, 0, z1, .35, 1.1, white)
                if inner: [fin(m, Vector(a).lerp(Vector(b), k / 9), n, 0, z1, .5, .5, white) for k in range(1, 9)]
                elif L == 0: [fin(m, Vector(a).lerp(Vector(b), k * 3.8 / l), n, 7.6, z1, .22, .5, white) for k in range(1, int(l / 3.8) + 1) if k * 3.8 < l - 1.2]
                for z in ((7.6, 22.8) if L else (3.8, 7.6, 11.4, 15.2, 19, 22.8, 26.6, 30.4, 34.2, 38)): e = Vector(a).lerp(Vector(b), .5); m.add(box((e.x + n.x * .1, e.y + n.y * .1, z), (l, .4, .45), math.atan2(b[1] - a[1], b[0] - a[0])), white, solid=False)
    # belt of dark glass set back behind crossed struts, then the solid lintel with its row of slits
    i = 2.6; R = lambda d: [(-X + d, -Y + d), (X - d, -Y + d), (X - d, Y - d), (-X + d, Y - d)]
    shell(m, R(i), z1, z2, dark, angle=20); m.add(([(-X, -Y, z1), (-X, Y, z1), (X, Y, z1), (X, -Y, z1)], [(0, 1, 2, 3)]), soffit, solid=False); m.add((at(R(0), z1 + .01), [(0, 1, 2, 3)]), white, solid=False)
    m.add(([(p[0], p[1], z2) for p in R(0)], [(3, 2, 1, 0)]), soffit, solid=False)
    for k in range(4):
        a, b = Vector(R(.5)[k]), Vector(R(.5)[(k + 1) % 4]); t = (b - a).normalized(); n = Vector((t.y, -t.x)); c = 8
        wall(m, R(0)[k], R(0)[(k + 1) % 4], z2, H - 1.6, white if L == 2 else plain, 0)
        for j in range(c if L < 2 else 4):
            c_ = c if L < 2 else 4; p, q = a.lerp(b, j / c_), a.lerp(b, (j + 1) / c_); mid = p.lerp(q, .5); bar(m, (*p, z2), (*mid, z1), .42 if L < 2 else .7, white, 4); bar(m, (*mid, z1), (*q, z2), .42 if L < 2 else .7, white, 4)
        if L < 2:
            o = Vector(R(0)[k]); l = 2 * X; g = 26 if L == 0 else 13
            for j in range(g): p = o + t * (l * (j + .5) / g) + n * .04; u = t * (.45 if L == 0 else .7); quad(m, [(*(p - u), H - 7.0), (*(p + u), H - 7.0), (*(p + u), H - 3.0), (*(p - u), H - 3.0)], st(0x20262a, .15, .4, 7), [(0, 1), (.9, 1), (.9, 3), (0, 3)])
            if L == 0: [fin(m, o + t * (l * j / g), n, H - 8.0, H - 2.2, .4, .5, white) for j in range(g + 1)]
            for z, h in ((z2, .9), (H - 9.0, .6), (H - 2.4, .8)): e = o + t * l / 2; m.add(box((e.x + n.x * .15, e.y + n.y * .15, z + h / 2), (l + .6, .6, h), math.atan2(t.y, t.x)), white, solid=False)
    skin(m, [at(R(0), H - 1.6), at(R(-.4), H - 1.6), at(R(-.4), H), at(R(.6), H), at(R(.6), H - 1.2)], white, cap1=st(0x9d9a92, .9), angle=20)
    if L < 2:  # roof: glazed court in the middle, plant rooms
        shell(m, [(-9, -12), (9, -12), (9, 12), (-9, 12)], H - 1.2, H - .3, st(0x8fa0a8, .2, .4, 7), st(0x5b6a72, .15, .4)); [m.add(box((x, y, H - .75), (7, 11, .9)), st(0xbab7af, .8), solid=False) for x in (-21, 21) for y in (-17, 0, 17)]
        for s in (-1, 1):  # steps and planters in front of the arch
            for j in range(4): m.add(box((0, s * (Y + 3.6 - j * .9), .12 + j * .25), (2 * (X - w) - 1, 1.0, .3 + j * .0)), st(0xb8b4aa, .8), solid=False)
        m.add(box((0, 0, .5), (2 * (X - w), 2 * Y + 1, 1.0)), st(0xc6c2b8, .55, 0, 12), solid=False)
    m.add(([(-X + w, -Y + .6, z1 - .05), (-X + w, Y - .6, z1 - .05), (X - w, Y - .6, z1 - .05), (X - w, -Y + .6, z1 - .05)], [(0, 1, 2, 3)]), st(0xd9c8a4, .5, 0, 17), solid=False)


# ---------------------------------------------------------------- Index Tower, 326 m
def index(m, L):
    conc, glass, louv, slabc, dark = st(0xcdbfa9, .8, 0, 12), st(0x6c747a, .3, .4, 16), st(0xd9dcdc, .45, .3), st(0xaeb3b5, .4, .5), st(0x24292d, .3, .4)
    cx, cy, hx, hy = 3.3, -3.5, 38.4, 12.2; R = lambda d, dy=None: [(cx - hx - d, cy - hy - (d if dy is None else dy)), (cx + hx + d, cy - hy - (d if dy is None else dy)), (cx + hx + d, cy + hy + (d if dy is None else dy)), (cx - hx - d, cy + hy + (d if dy is None else dy))]
    shell(m, R(0), 16, 126, glass); shell(m, R(-1.5), 126, 134, st(0x97a2a8, .2, .3, 7)); shell(m, R(0), 134, 318, glass, st(0x8d8f8f, .8)); m.add((at(R(0), 126), [(0, 1, 2, 3)]), slabc, solid=False); m.add((at(R(0), 134), [(3, 2, 1, 0)]), slabc, solid=False); m.add((at(R(0), 16), [(3, 2, 1, 0)]), slabc, solid=False)
    shell(m, R(-3), 0, 16, st(0x97a2a8, .2, .3, 7))
    P4 = (-36.7, -9.0, 17.3, 43.4)
    for x in P4:  # four piers of concrete that step out towards the ground
        a, b = cy - 14.9, cy + 14.9; o = 2.9
        for y0, y1, s in ((a, a - o, -1), (b, b + o, 1)):
            q = [(x - 1.65, y0), (x + 1.65, y0)]; V = [(x - 1.65, y1, 0), (x + 1.65, y1, 0), (x + 1.65, y0, 300), (x - 1.65, y0, 300), (x - 1.65, cy, 0), (x + 1.65, cy, 0), (x + 1.65, cy, 300), (x - 1.65, cy, 300)]; F = [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7), (3, 2, 6, 7)]; m.add((V, F if s < 0 else [f[::-1] for f in F]), conc, solid=False, angle=20)
    for s, x0, x1, xb in ((-1, -38.4, -46.8, -59.9), (1, 45.1, 53.6, 66.8)):  # the leaning end walls, two on each side, tied together at the top
        for y in (cy - 10.1, cy + 9.8):
            q = lambda x, t: [(x, y - 1.6 * t), (x, y + 1.6 * t)]; V = [(x0, y - 1.6, 0), (xb, y - 1.6, 0), (x1, y - 1.6, 300), (x0, y - 1.6, 300), (x0, y + 1.6, 0), (xb, y + 1.6, 0), (x1, y + 1.6, 300), (x0, y + 1.6, 300)]; F = [(0, 1, 2, 3), (1, 5, 6, 2), (5, 4, 7, 6), (3, 2, 6, 7)]; m.add((V, F if s > 0 else [f[::-1] for f in F]), conc, solid=False, angle=20)
        a, b = sorted((x0, x1)); m.add(box(((a + b) / 2, cy, 298.4), (b - a, 23, 3.2)), conc, solid=False); m.add(box(((a + b) / 2, cy, 130), (b - a + 2.4, 17, 3)), conc, solid=False)
        wall(m, *(((a + 1, cy + 9), (a + 1, cy - 9)) if s < 0 else ((b - 1, cy - 9), (b - 1, cy + 9))), 0, 297, st(0x59636a, .3, .4, 16))
    for i, x in enumerate((-29.7, -16.0, -2.7, 10.9, 23.8, 37.1)):  # raised bays with pale louvres at the top
        w = 5.6; q = [(x - w / 2, cy - hy - .6), (x + w / 2, cy - hy - .6), (x + w / 2, cy + hy + .6), (x - w / 2, cy + hy + .6)]; shell(m, q, 134 if L < 2 else 16, 326, glass, st(0xa7abab, .7)); shell(m, q, 16, 126, glass) if L < 2 else None
        if L < 2:
            ledge(m, q, 325.2, .9, .25, louv)
            for z in np.arange(306, 325, 1.55 if L == 0 else 3.1): ledge(m, q, float(z), .62 if L == 0 else 1.2, .35, louv)
        else: shell(m, off(q, .3), 306, 326, st(0xa9acac, .5, .3))
        for s in (-1, 1):
            for e in ((-1, 1) if L == 0 else ()): fin(m, (x + e * w / 2, cy + s * (hy + .6)), (0, s), 16, 326, .55, .35, slabc)
    if L == 0:  # sun blades on the south side, one per floor, and thin slab edges on the north side
        for z in np.arange(19.5, 305, 3.9):
            if 125 < z < 134: continue
            for x0, x1 in zip((-35, -7.3, 19.0), (-10.7, 15.6, 41.7)): m.add(([(x0, cy - hy, z), (x1, cy - hy, z), (x1, cy - hy - 1.5, z - .25), (x0, cy - hy - 1.5, z - .25), (x1, cy - hy - 1.5, z + .05), (x0, cy - hy - 1.5, z + .05), (x1, cy - hy, z + .3), (x0, cy - hy, z + .3)], [(0, 3, 2, 1)[::-1], (3, 2, 4, 5), (5, 4, 6, 7)]), slabc, solid=False, angle=20)
            for x0, x1 in zip((-35, -7.3, 19.0), (-10.7, 15.6, 41.7)): m.add(([(x1, cy + hy + .75, z), (x0, cy + hy + .75, z), (x0, cy + hy + .75, z + .35), (x1, cy + hy + .75, z + .35), (x1, cy + hy, z), (x0, cy + hy, z)], [(0, 1, 2, 3), (4, 5, 1, 0)]), slabc, solid=False, angle=20)
    if L < 2:
        for z in (16.0, 125.4, 134.0): ledge(m, R(0), z, 1.1, .9, slabc)
        for x in np.arange(-33, 42, 5.4): [m.add(cyl((float(x), y, 0), (float(x), y, 16), .7, n=(10, 6)[L]), conc, angle=60, solid=False) for y in (cy - hy + .8, cy + hy - .8)]
        b = [(66.7, -21.3), (66.8, 21.2), (-67, 21), (-67.1, -20.8)]; b = ccw(b); slab(m, b, -1, 1.2, st(0xbdb7ab, .8, 0, 12), False)
        for x in (-52, 58): slab(m, [(x - 6, -19), (x + 6, -19), (x + 6, -15.8), (x - 6, -15.8)], 1.2, 2.2, st(0x4f7f86, .15, .1), False)
    else: slab(m, [(-67, -21), (66.7, -21), (66.7, 21), (-67, 21)], -1, 1.2, st(0xbdb7ab, .8), False)


# ---------------------------------------------------------------- Address Downtown, 306 m
POD_A = [(80.3, -1.8), (82.4, -1.2), (76.0, 6.2), (71.2, 14.2), (66.4, 31.3), (54.5, 41.9), (41.0, 47.4), (27.9, 48.2), (6.1, 50.1), (-19.6, 46.0), (-50.8, 31.5), (-65.8, 18.2), (-75.3, 26.4), (-85.6, 14.4), (-88.6, .6), (-88.5, -9.6), (-83.9, -22.6), (-76.1, -31.2), (-66.9, -35.8), (-41.0, -40.9), (59.9, -40.9), (67.2, -38.9), (70.6, -35.8), (76.8, -26.3), (80.5, -20), (81.5, -14.1)]
TOW_A = [(23.2, 38.0), (19.3, 35.0), (18.1, 27.7), (19.1, 7.6), (20.1, .1), (24.1, -8.3), (33.8, -22.7), (38.4, -30.9), (44.2, -35.1), (51.3, -36.6), (58.4, -35.5), (66.2, -31.5), (70.3, -26.7), (71.6, -18.9), (68.7, -6.6), (64.1, 5.5), (58.3, 14.8), (51.8, 21.7), (46.1, 26.0), (30.1, 35.4)]
def address_downtown(m, L):
    white, slabw, glass, punch, stonew, blue = st(0xe4e6e6, .45, .1), st(0xeff0ee, .4, .1), st(0xd9dedf, .45, .1, 19), st(0xdfe2e2, .5, .1, 4), st(0xd8d4ca, .7, 0, 12), st(0x8fa3ae, .2, .4, 7); FH = 3.7; crown = st(0xeceae4, .55, 0, 17)
    n = (42, 22, 12)[L]; T = round_(TOW_A, n, 2); c = centre(T); ax = Vector((55, -30)) - Vector((24, 32)); ax.normalize(); al = lambda p: (Vector(p) - Vector(c)).dot(ax); lim = 24
    lobe = lambda P: (lambda i: abs(al((Vector(P[i]) + Vector(P[(i + 1) % len(P)])) / 2)) > 17)
    pod = POD_A if L < 2 else POD_A[::2]; shell(m, off(pod, -1.5) if L < 2 else pod, -1, 15.5, st(0xd8d4ca, .5, .1, 7), angle=30)
    slab(m, pod, 15.5, 20, stonew); shell(m, pod, -1, 4.8, stonew) if L == 2 else None
    if L < 2:
        ledge(m, pod, 19.2, 1.4, .8, white); ledge(m, pod, 14.8, .8, .9, slabw); ledge(m, off(pod, -1.5), 7.4, .9, 1.3, slabw); fins(m, off(pod, -1.5), 7.4 if L == 0 else 14.8, 0, 15.5, .9, .9, stonew, keep=None, top=False)
        pool = round_([(-60, -18), (-30, -30), (-8, -30), (0, -22), (-14, -16), (-40, -8), (-62, -2), (-70, -8)], 28 if L == 0 else 14); slab(m, pool, 20, 20.35, st(0x2f9fb4, .06, .1), False); g = round_([(-60, 6), (-20, 0), (4, -10), (10, 10), (0, 34), (-24, 34), (-50, 20)], 24 if L == 0 else 12); slab(m, g, 20, 20.7, st(0x5b7244, .95), False)
    # terraces: round plates that pile up at the north end, each smaller than the one below
    C = Vector((20, 27))
    for i in range(7 if L < 2 else 3):
        k = i if L < 2 else i * 2.5; r = 27 - 1.9 * k; o = C + Vector((-.32, .1)) * (6 - k) + ax * .5 * k; z = 20 + k * 5.3; h = 5.3 if L < 2 else 13.2; q = ell(r, r * .92, (36, 20, 10)[L], tuple(o)); shell(m, off(q, -2.2), z, z + h, blue, st(0xc9c3b5, .85) if L == 2 else None, angle=60); slab(m, q, z + h - 1.2, z + h, slabw)
        if L < 2: ledge(m, q, z + h, .95, .12, st(0xaebcc2, .15, .2), False); ledge(m, off(q, -2.1), z + h - 1.5, .28, .12, st(0xffd9a0, .4, 0, 11), False)
    shell(m, scale(T, 1.05), 20, 50, blue, angle=40); q = scale(T, 1.12)
    for i in range(8 if L < 2 else 4): z = 23.5 + i * (3.7 if L < 2 else 7.4); slab(m, scale(T, 1.16 - i * .016 * (1 if L < 2 else 2)), z, z + 1.1, slabw)
    if L < 2:  # raking ribs in front of the lower floors, on the pool side
        for i in range(n):
            p, q = Vector(T[i]), Vector(T[(i + 1) % n])
            if (i % (2 if L == 0 else 1)) or abs(al(p)) > 19 or (p - Vector(c)).x > 0: continue
            t = (q - p).normalized(); nn = Vector((t.y, -t.x)); a, b = p + nn * 13, p + nn * 1.2; tt = t * .45; V = [(*(v + s * tt + nn * o), z) for v, z in ((a, 20), (b, 54)) for s, o in ((-1, 0), (1, 0), (1, 2.2), (-1, 2.2))]; m.add((V, [(0, 1, 5, 4)[::-1], (1, 2, 6, 5)[::-1], (2, 3, 7, 6)[::-1], (3, 0, 4, 7)[::-1]]), white, angle=20)
    # shaft: balconies around both rounded ends, a flat field of small windows between them
    def shaft(P, z0, z1, roof):
        k = lobe(P); q = at(P, z0) + at(P, z1); N = len(P); u = np.concatenate([[0], np.cumsum([math.dist(P[i], P[(i + 1) % N]) for i in range(N)])]) - 80
        for s, f in ((glass, k), (punch, lambda i: not k(i))): F = [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N) if f(i)]; m.add((q, F), s, angle=40, solid=False, uv=[[(u[i], z0), (u[i + 1], z0), (u[i + 1], z1), (u[i], z1)] for i in range(N) if f(i)])
        m.add((at(P, z1), [tuple(range(N))]), roof, solid=False)
        if L < 2:
            for z in np.arange(math.ceil(z0 / FH) * FH, z1 - 2, FH if L == 0 else 3 * FH): part_ledge(m, P, float(z), .95 if L == 0 else 1.4, 1.5, slabw, k)
            for i in range(N):
                if k(i) != k(i - 1): p, q_ = Vector(P[i]), Vector(P[(i + 1) % N]); t = (q_ - p).normalized(); fin(m, p, (t.y, -t.x), z0, z1, 1.9, .8, white)
    T2 = scale([(p[0], p[1]) for p in T], .86, (c[0] + ax.x * -3, c[1] + ax.y * -3)); T3 = scale(T, .74, (c[0] + ax.x * -5, c[1] + ax.y * -5)); r = st(0xb9b9b4, .85)
    shaft(T, 50, 203.5, r); shaft(T2, 203.5, 251.6, r); shell(m, T3, 251.6, 268, blue, angle=40)
    if L < 2: ledge(m, T, 202.4, 1.6, 2.6, white); ledge(m, T2, 250.6, 1.6, 2.2, white); ledge(m, T, 128, 1.2, 1.7, white); [ledge(m, T3, z, .8, .8, slabw) for z in (256, 260.5, 265)]
    # crown: a white shell that stands high at the north end and curves down to the south
    lo, hi = min(al(p) for p in T3), max(al(p) for p in T3); top = lambda p: (lambda t: 266 + 24 * math.sqrt(max(0, 1 - max(0, (t - .10) / .90) ** 2.1)))((al(p) - lo) / (hi - lo)); O = off(T3, 1.0); I = off(T3, -.6)
    skin(m, [at(O, 264), [(x, y, top((x, y))) for x, y in O], [(x, y, top((x, y))) for x, y in I], at(I, 262)], crown, angle=35)
    cap = [(x, y, top((x, y)) - 2.2) for x, y in off(T3, -.4)]; e = [Vector(p) for p in cap]; ce = Vector((*centre([(p.x, p.y) for p in e]), 0)); V = [tuple(p) for p in e]; pairs = []; i0 = int(np.argmin([al(p) for p in T3])); N = len(T3); seq = [((i0 + j) % N, (i0 - j) % N) for j in range(N // 2 + 1)]
    F = [(a0, a1, b1, b0) if a0 != b0 else (a0, a1, b1) for (a0, b0), (a1, b1) in zip(seq, seq[1:])]; F = [tuple(dict.fromkeys(f)) for f in F]; m.add((V, [f for f in F if len(f) > 2]), crown, angle=50, solid=False)
    for s, h in ((-1, 306.2), (1, 303)): p = Vector(c) + ax * (lo - 1.5) + Vector((-ax.y, ax.x)) * s * 3.2 + ax * 3; m.add(lathe([(1.0, 262), (.9, 288), (.55, 292), (.4, h)], (10, 6, 4)[L], tuple(p)), st(0xe9ebeb, .3, .5), angle=60, solid=False)


# ---------------------------------------------------------------- Address Sky View, 264 m and 236 m with the sky bridge
POD_S = [(-33.8, 45.8), (-84.1, 51.9), (-84.5, 44.3), (-81.9, 29.5), (-80.4, 5.0), (-81.5, -8.8), (-83.8, -18.5), (-82.9, -31.5), (-78.9, -38.8), (-71.5, -43.1), (-56.9, -43.8), (-42.9, -38.0), (-29.1, -34.3), (-16.2, -32.8), (-1.4, -33.3), (20.0, -36.2), (41.4, -41.0), (71.2, -43.7), (82.8, -39.2), (88.9, -34.3), (92.6, -29.4), (95.6, -20.0), (95.5, -10.6), (93.3, -1.2), (88.1, 11.1), (79.0, 22.5), (64.4, 29.7)]
PIECES = [[(-19.9, 43.5), (-84.1, 51.9), (-84.5, 44.3), (-81.9, 29.5), (-80.8, -.2), (-58.7, .4), (-58.5, -7.8), (-78.6, -8.4), (-80.6, -35.8), (-78.9, -38.8), (-74.3, -41.5), (-74.7, -38.3), (-73.2, -32.9), (-69.7, -28.6), (-54.5, -20.1), (-38.8, -14.8), (-22.4, -12.4), (-1.7, -13.6), (14.7, -18.0), (19.3, -21.1), (22.5, -25.9), (23.6, -31.6), (22.5, -37.1), (27.6, -32.7), (35.0, -28.9), (69.8, -24.7), (84.8, -25.1), (90.4, -27.9), (92.2, -30.7), (93.2, -27.6), (92.5, -8.8), (90.2, 2.9), (84.8, 13.5), (78.8, 20.2), (74.1, 23.9), (64.3, 28.9), (60.1, 21.4), (57.0, 18.3), (49.3, 13.8), (35.0, 11.9), (19.9, 13.4), (5.4, 18.2), (-7.7, 26.0), (-16.9, 34.3), (-19.5, 37.9)],
          [(17.4, -35.9), (18.3, -31.6), (17.6, -27.9), (15.5, -24.8), (12.3, -22.7), (-6.5, -18.2), (-22.1, -17.6), (-37.6, -19.9), (-52.4, -24.9), (-66.2, -32.5), (-68.5, -35.3), (-69.4, -38.7), (-68.1, -43.2), (-56.9, -43.8), (-42.9, -38.0), (-29.1, -34.3), (-16.2, -32.8), (-1.4, -33.3)], [(-12.6, 42.3), (-4.8, 34.2), (4.0, 28.1), (13.8, 23.6), (24.2, 21.0), (34.9, 20.1), (46.5, 21.6), (51.7, 24.6), (56.3, 31.0)]]
def sky_view(m, L):
    white, glass, dark, band, roof = st(0xe9e7e1, .4, .1), st(0xd8d9d6, .4, .1, 19), st(0x39434a, .12, .4, 7), st(0xf0eee9, .35, .1), st(0xb7b3aa, .85); FH = 3.7; n = (44, 24, 12)[L]
    for p in PIECES if L < 2 else PIECES[:1]: shell(m, ccw(p), -1, 8.4, st(0xc9c4b8, .5, .1, 7), angle=20)
    slab(m, ccw(POD_S if L < 2 else POD_S[::2]), 8.4, 10, white); ledge(m, ccw(POD_S), 9.2, 1.6, .7, band) if L < 2 else None
    if L < 2:
        g = round_([(-20, 30), (10, 22), (40, 14), (70, 20), (60, 26), (0, 40), (-20, 40)], 24 if L == 0 else 12); slab(m, g, 10, 10.8, st(0x5b7244, .95), False); g = round_([(-60, -8), (-30, -10), (0, -14), (10, -28), (-20, -30), (-40, -32)], 24 if L == 0 else 12); slab(m, g, 10, 10.4, st(0x2f9fb4, .06, .1), False)
        slab(m, round_([(-64.2, -34.0), (-55.2, -36.0), (-48.3, -31.4), (-44.9, -22.4), (-50.4, -12.8), (-57.5, -12.0), (-65.6, -18.2), (-67.9, -24.8)], 24 if L == 0 else 12, 2), 10, 15, st(0xd8d9d6, .4, .1, 7), False)
    def fan(c, a, b, th): return [(c[0] + x * cos(th) - y * sin(th), c[1] + x * sin(th) + y * cos(th)) for x, y in ell(a, b, n)]
    def tower(c, a, b, th, steps, z0, nose):
        """steps: (roof height, growth of the oval to the nose side). Each lower shell wraps a little further around that end."""
        d = Vector((cos(th), sin(th))) * nose
        for i, (h, g) in enumerate(steps):
            o = Vector(c) + d * g * .5; P = fan(tuple(o), a + g * .5, b + g * .12, th)
            if i and L == 2 and i != len(steps) - 1: continue
            shell(m, P, z0, h, glass, None, angle=50); zz = at(P, h); m.add((zz, [tuple(range(n))]), roof, solid=False)
            if L < 2: ledge(m, P, h - .9, 2.0, 1.5, band)
        if L < 2:
            hs = [h for h, _ in steps]
            for z in np.arange(math.ceil(z0 / FH) * FH, hs[0] - 2, FH if L == 0 else 4 * FH):
                i = max(j for j, h in enumerate(hs) if h > z + 1); o = Vector(c) + d * steps[i][1] * .5; P = fan(tuple(o), a + steps[i][1] * .5, b + steps[i][1] * .12, th)
                ledge(m, P, float(z), .95 if L == 0 else 1.6, 1.35, band, L > 0)
        q = Vector((-sin(th), cos(th)))
        for s in (-1, 1): p = Vector(c) + q * s * (b + .2); fin(m, p - Vector((cos(th), sin(th))) * nose * 2, q * s, z0, steps[0][0] + 2, 2.1, 2.6, white) if L < 2 else None
    A = DEG(-21.5)  # both ovals lie at the same angle to the site
    tower((-47.6, 27.6), 24.2, 14.0, A, [(264, 0), (257, 3.4), (251, 6), (246, 8.4), (241, 10.8), (236, 13), (231, 14.8), (226, 16.4)] if L == 0 else [(264, 0), (251, 6), (241, 10.8), (226, 16.4)], 10, 1); tower((48.3, -17.6), 18.4, 9.6, A - DEG(6), [(236, 0), (228, 10), (221, 17)], 10, -1)
    # the bridge: a lens three floors high with a pool deck on its roof, and the long tongue past the second tower
    top_ = [(-21.8, 27.7), (-6, 19.5), (12, 11), (31.9, 1.4)]; bot = [(31.4, -26.2), (16, -17.5), (-6, -7), (-35.6, 3.3)]; B = ccw(round_(top_ + bot, (40, 24, 10)[L], 1)); i_ = off(B, -1.6)
    skin(m, [at(scale(B, .55), 193.2), at(scale(B, .86), 194.6), at(B, 197.2)], white, cap0=white, angle=50); shell(m, i_, 197.2, 216.5, dark, angle=50); [slab(m, B if k < 2 else off(B, .8), z, z + 1.3, band) for k, z in enumerate((202.2, 208.0, 214.6))]
    ledge(m, off(B, .8), 215.9, 1.5, .1, st(0xb7c6cc, .12, .25));
    if L < 2: slab(m, round_([(-10, 14), (8, 4), (22, -8), (18, -12), (0, -3), (-14, 6)], 24 if L == 0 else 12), 215.9, 216.3, st(0x2f9fb4, .06, .1), False); shell(m, scale(B, .45), 215.9, 219.6, dark, white, angle=50)
    if L < 2:  # Sky Views: the glass slide on the outside of the bridge, one floor down, and the edge walk with its hoops
        p, q = Vector((19.0, -19.6)), Vector((5.5, -12.6)); d = (q - p).normalized(); o = Vector((-d.y, d.x)); o = o if o.y < 0 else -o; tube_, steel_ = st(0xcfe3ea, .06, .1, 7), st(0xdfe4e6, .3, .7); zz = lambda t: 214.4 - 4.2 * t; k = 10 if L == 0 else 4
        for a, b, sty in ((1.0, 2.4, tube_),):
            V = [(*(p.lerp(q, i / k) + o * w), zz(i / k) + h) for i in range(k + 1) for w, h in ((a, 0), (b, 0), (b, 1.5), (a, 1.5))]; m.add((V, [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(k) for j in range(4)]), sty, angle=20, solid=False)
        for i in range(k + 1): c = p.lerp(q, i / k); [bar(m, (*(c + o * u), zz(i / k) + h), (*(c + o * v), zz(i / k) + g), .07, steel_, 4) for u, h, v, g in ((.9, 0, 2.5, 0), (2.5, 0, 2.5, 1.6), (.9, 1.6, 2.5, 1.6))] if L == 0 else None
        for t, e in ((0, 1.9), (1, -.3)): c = p.lerp(q, t) + o * .9; slab(m, ccw([tuple(c + d * a + o * b) for a, b in ((-1.5, -1.2), (1.5, -1.2), (1.5, 1.8), (-1.5, 1.8))]), zz(t) - .3, zz(t) + 2.0, st(0xf0eee9, .35, .1))
        W_ = off(B, 2.6); slab(m, W_, 219.0 - 3.1, 219.0 - 2.8, band); n_ = len(W_)
        for i in range(0, n_, 2) if L == 0 else (): a, b = Vector(W_[i]), Vector(i_[i]); a = a.lerp(b, .08); bar(m, (*a, 216.2), (*a, 219.4), .09, steel_, 4); bar(m, (*a, 219.4), (*b, 219.8), .07, steel_, 4)
        if L == 0: Q_ = off(B, 2.3); [bar(m, (*Q_[i], 219.4), (*Q_[(i + 1) % n_], 219.4), .07, steel_, 4) for i in range(n_)]
    tip = [(60, -30), (69.6, -40.8), (88.3, -43.7), (93.5, -42), (95, -39.5), (92.5, -34.5), (84.7, -27.4), (70, -17)]; T = ccw(round_(tip, (30, 18, 8)[L], 1)); skin(m, [at(scale(T, .7), 209.6), at(scale(T, .95), 211), at(T, 212.4)], white, cap0=white, angle=50); shell(m, off(T, -.9), 212.4, 217, dark, angle=50); slab(m, off(T, .5), 217, 218.6, band); ledge(m, off(T, .4), 218.6, 1.5, .1, st(0xb7c6cc, .12, .25))


# ---------------------------------------------------------------- Dubai Opera, 44 m
def opera(m, L):
    n = (84, 40, 16)[L]; foot = [(64.7, 19.9), (40.8, 29.3), (18.7, 34.8), (7.4, 36.3), (-15.3, 37.1), (-26.6, 36.3), (-37.9, 34.7), (-52.2, 30.9), (-56.5, 26), (-58.4, 12.2), (-58.6, -5.8), (-55.6, -23.5), (-54, -30), (-49, -34), (-42.5, -36.2), (-34.2, -38.2), (-17.1, -40.2), (.1, -39.4), (16.8, -35.6), (35.7, -27.5), (53.3, -16.9), (61.5, -10.7), (70.8, -.9), (73, 6.8), (70.8, 14.6)]
    P = round_(foot, n, 2); c = (4, 0); t = lambda x: min(1, max(0, (x + 59) / 132)); rim = lambda x: 15.5 + 21.5 * t(x) ** 1.55; th = lambda x: 2.4 + 4.6 * t(x) ** 1.3
    B = [(c[0] + (x - c[0]) * .87, c[1] + (y - c[1]) * .86) for x, y in P]  # the glass leans out from here to the brim
    glass, shellc, lip, frame, deck = st(0x6a5f55, .3, .5, 15), st(0xd9cdb4, .42, .25, 17), st(0xe6dcc6, .38, .25, 17), st(0x4a4038, .5, .5), st(0xcfc5ae, .55, .1, 17)
    W = [(c[0] + (x - c[0]) * .95, c[1] + (y - c[1]) * .935) for x, y in P]; Z = (0, .33, .66, 1.0) if L < 2 else (0, 1.0)
    u = np.concatenate([[0], np.cumsum([math.dist(B[i], B[(i + 1) % n]) for i in range(n)])]); u -= u[-1] / 2
    skin(m, [[(b[0] + (w[0] - b[0]) * k ** 1.25, b[1] + (w[1] - b[1]) * k ** 1.25, rim(w[0]) * k) for b, w in zip(B, W)] for k in Z], glass, u=u, angle=60)
    # brim: sharp lower edge, round lip, then a roof that dips in the middle
    O = [(c[0] + (x - c[0]) * (1.03 + .02 * t(x)), c[1] + (y - c[1]) * 1.05) for x, y in P]; rr = lambda Q, dz, k=1.0: [(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k, rim(x0) + dz(x0)) for (x, y), (x0, _) in zip(Q, P)]
    skin(m, [rr(W, lambda x: -.6, .99), rr(P, lambda x: -.1), rr(O, lambda x: th(x) * .30), rr(O, lambda x: th(x) * .62, 1.004), rr(P, lambda x: th(x) * .92), rr(P, lambda x: th(x), .95), rr(P, lambda x: th(x) * .86, .86)], shellc, angle=60)
    ro = [[(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k, rim(c[0] + (x - c[0]) * (.55 + .45 * k)) + th(x) * .86 - d) for x, y in P] for k, d in ((.86, 0), (.6, .8), (.3, 1.2))]; skin(m, ro, deck, cap1=deck, angle=50)
    if L < 2:
        nx = (lambda i: (Vector(B[(i + 1) % n]) - Vector(B[i - 1])).normalized()); step = 2 if L == 0 else 4
        for i in range(0, n, step):  # slim steel ribs, with heavy leaning columns between them
            b, w = Vector(B[i]), Vector(W[i]); r = .16 if i % (step * 3) else .52; nn = (w - Vector(c)).normalized() * (.25 if r < .3 else .1); bar(m, (*(b + nn), 0), (*(w + nn), rim(P[i][0]) - .3), r, frame, 4 if r < .3 else (10, 6)[L])
        for k in (np.arange(.12, 1, .11) if L == 0 else (.33, .66)):  # level transoms
            pts = [(b[0] + (w[0] - b[0]) * k ** 1.25, b[1] + (w[1] - b[1]) * k ** 1.25, rim(w[0]) * float(k)) for b, w in zip(B, W)]; q = off([p[:2] for p in pts], .22); V = pts + [(a[0], a[1], p[2]) for a, p in zip(q, pts)] + [(a[0], a[1], p[2] + .22) for a, p in zip(q, pts)]; m.add((V, [f for i in range(n) for j in ((i + 1) % n,) for f in ((i, j, n + j, n + i), (n + i, n + j, 2 * n + j, 2 * n + i))]), frame, angle=40, solid=False)
        # lower foyer: bright ribbon and entrance canopies
        ledge(m, [(c[0] + (x - c[0]) * .88, c[1] + (y - c[1]) * .87) for x, y in P], 6.2, .8, 1.3, lip); ledge(m, [(c[0] + (x - c[0]) * .885, c[1] + (y - c[1]) * .875) for x, y in P], 5.9, .25, .5, st(0xffc37a, .4, 0, 11), False)
        ledge(m, [(c[0] + (x - c[0]) * .85, c[1] + (y - c[1]) * .84) for x, y in P], -.6, 1.1, 5, st(0xb9b1a0, .7, 0, 12)); fly = [(-34, -17), (2, -19), (2, 19), (-34, 17)]
        slab(m, fly, 22, 30, st(0xd2c7b0, .6, .1, 12), False); ledge(m, fly, 29.2, 1.0, .5, lip); terrace = [(8, -16), (40, -9), (44, 6), (38, 16), (8, 20)]; slab(m, terrace, 30, 36, st(0x9fb0b6, .2, .3, 7), False); slab(m, off(terrace, 1.6), 36, 36.7, lip)
    else: slab(m, [(-34, -17), (2, -19), (2, 19), (-34, 17)], 20, 30, shellc, False)


# ---------------------------------------------------------------- JW Marriott Marquis, two towers, 355 m with spires
POD_J = [(-64.5, -18.6), (-51.6, -22.3), (-49.1, -19.5), (-41.1, -14.9), (7.0, -14.2), (11.5, -15.5), (18.6, -22.8), (30.4, -22.8), (65.3, -18.5), (65.7, -12.5), (68.7, -8.2), (75.4, -5.3), (71.5, 1.8), (61.0, 13.3), (53.2, 19.0), (45.0, 22.6), (38.6, 24.0), (-37.6, 23.9), (-52.2, 18.8), (-60.5, 13.8), (-67.0, 7.7), (-70.8, 2.4), (-73.9, -4.9), (-68.3, -7.1), (-65.2, -11.4)]
def jw_marquis(m, L):
    glass, frame, pale, lite, roof = st(0x5d6a74, .3, .4, 20), st(0xb9c2c6, .32, .6), st(0xcfd6d8, .35, .4), st(0x9fc4e8, .3, 0, 11), st(0x6f767a, .7, .2); FH = 4.1
    pod = POD_J; shell(m, pod, -1, 36, st(0xb4bcc0, .35, .4, 1), roof, angle=25)
    if L < 2:
        for z in (6.5, 21, 35.2): ledge(m, pod, z, .9, .7, pale)
        slab(m, [(-45.5, -23.2), (15, -23.2), (12, -14.8), (7, -13.6), (-41, -14.4)], 7.2, 8.4, pale); [m.add(cyl((x, -22.2, 0), (x, -22.2, 7.2), .45, n=8), pale, angle=60, solid=False) for x in (-42, -28, -14, 0, 11)]
        slab(m, round_([(-22, -6), (12, -8), (14, 10), (0, 18), (-20, 14)], 20 if L == 0 else 10), 36, 36.5, st(0x2f9fb4, .06, .1), False)
    # tower plan in its own axes: x from the heel to the prow, a leaf with a bowed front and a stepped back
    def tower(c, a, flip):
        s = -1 if flip else 1; R = lambda P: ccw([(c[0] + s * (x * cos(a) - y * sin(a)), c[1] + x * sin(a) + y * cos(a)) for x, y in P])
        leaf = lambda k, w=1.0: [(29 * k, -1.5), (24 * k, 6.5 * w), (13 * k, 11.5 * w), (0, 13 * w), (-13 * k, 11.5 * w), (-24 * k, 7 * w), (-29.5 * k, 1.5), (-27 * k, -5.5 * w), (-14 * k, -11 * w), (0, -12.8 * w), (14 * k, -11.2 * w), (25 * k, -7 * w)]
        lv = [(36, 1.0), (118, .985), (200, .95), (272, .9), (292, .885)]
        skin(m, [at(R(leaf(k, .5 + .5 * k)), z) for z, k in lv], glass, cap1=roof, angle=24)
        k_at = lambda z: lerpt(lv, z)
        if L < 2:
            for z in ([57, 98, 139, 180, 221, 262] if L == 0 else [98, 180, 262]): ledge(m, R(leaf(k_at(z), .5 + .5 * k_at(z))), z, 1.1, .35, frame)
            if L == 0: [ledge(m, R(leaf(k_at(z), .5 + .5 * k_at(z))), z, .3, .28, frame, False) for z in (float(v) for v in np.arange(45.1, 285, 2 * FH))]
        # scales of the palm trunk: pale stepped frames climb the two broad flanks, and the narrow ends flare out again and again
        E = leaf(1); g = lambda x, y: Vector((c[0] + s * (x * cos(a) - y * sin(a)), c[1] + x * sin(a) + y * cos(a)))
        def spot(side, x, z):
            k = k_at(z); ww = .5 + .5 * k; Q = sorted((p[0] * k, p[1] * ww) for p in (E[1:6] if side else E[7:12])); y = lerpt(Q, x); n_ = Vector((x * .014, 1 if side else -1)).normalized(); o = g(x, y); return o, (g(x + n_.x, y + n_.y) - o).normalized()
        for side in (0, 1):
            for j in range((14, 7, 0)[L]):
                x = -19 + 38 * ((j * 3) % 7) / 6; z0 = 42 + j * (15 if L == 0 else 30); z1 = min(286, z0 + 54); h = 2.5; zm = (z0 + z1) / 2
                for e, up in ((-1, 0), (1, 9)): o, nn = spot(side, x + e * h, zm); fin(m, o, nn, z0 + up, min(288, z1 + up), 1.5, 1.0, frame)
                o, nn = spot(side, x, zm); t_ = Vector((-nn.y, nn.x))
                for zz in (np.arange(z0 + 9, z1 + .1, 9) if L == 0 else (z0 + 9, z1)): m.add(box((*(o + nn * .55), float(zz)), (2 * h, 1.5, 1.2), math.atan2(t_.y, t_.x)), frame, solid=False)
        for i in (0, 1, 5, 6, 7, 11) if L < 2 else ():
            for z0 in np.arange(36, 270, 41):
                z0 = float(z0); z1 = min(291, z0 + 41.6); A, B = [g(E[i][0] * k_at(z), E[i][1] * (.5 + .5 * k_at(z))) for z in (z0, z1)]; d = (A - Vector(c)).normalized(); t = Vector((-d.y, d.x)); w = 1.5
                V = [(*(A - t * w), z0), (*(A + d * .5), z0), (*(A + t * w), z0), (*(B - t * w * 1.5 + d * .4), z1), (*(B + d * 2.6), z1), (*(B + t * w * 1.5 + d * .4), z1)]; m.add((V, [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 5)]), pale, angle=20, solid=False)
        # crown: two flaring tiers like cut palm fronds, a lantern, a small dome and the spire
        def tier(z0, z1, k0, k1, w0, w1):
            A, B = R(leaf(k0, w0)), R(leaf(k1, w1)); skin(m, [at(A, z0), at(B, z1)], glass, angle=20); N = len(A)
            if L < 2: skin(m, [at(B, z1), at(off(B, .5), z1), at(off(B, .5), z1 + .9), at(off(B, -.6), z1 + .9), at(off(B, -.6), z1 - 1.6)], pale, cap1=roof, angle=20)
            else: m.add((at(B, z1), [tuple(range(N))]), roof, solid=False)
            if L < 2:
                for i in range(N): p, q = Vector(A[i]), Vector(B[i]); d = (q - Vector(centre(B))).normalized(); bar(m, (*p, z0), (*(q + d * 1.6), z1 + 3.4), .42, pale, 4, .12)
        tier(290, 303, .84, .95, .9, 1.0); tier(303, 313, .60, .64, .72, .78); tier(313, 324, .46, .56, .66, .8)
        k = (20, 12, 6)[L]; cc = c; m.add(lathe([(6.2, 324), (6.2, 329)], k, cc, False, False), st(0x9fb0b6, .2, .4, 7), angle=60, solid=False); dome(m, 6.4, 329, 5.2, k, frame, cc, 4)
        if L < 2: [bar(m, (cc[0] + 6.4 * cos(t), cc[1] + 6.4 * sin(t), 324), (cc[0] + 1.0 * cos(t), cc[1] + 1.0 * sin(t), 339), .25, pale, 4) for t in (2 * pi * i / 8 for i in range(8))]; m.add(lathe([(6.7, 328.6), (7.0, 328.9), (6.7, 329.4)], k, cc, False, False), lite, solid=False)
        m.add(lathe([(.95, 333), (.8, 342), (.45, 343), (.2, 355)], (8, 6, 4)[L], cc), pale, angle=60, solid=False); m.add(lathe([(.35, 353.8), (.55, 354.4), (.3, 355)], 6, cc), RED, solid=False) if L < 2 else None
    tower((46.5, 2.8), DEG(-33), False); tower((-50.5, 2.2), DEG(-33), True)


# ---------------------------------------------------------------- Rose Rayhaan, 315 m, sphere and finial to 333 m
def rose(m, L):
    blue, silver, rib, gold, roof = st(0x8fb0c4, .3, .4, 14), st(0xdfe4e6, .3, .45), st(0xeef0ef, .35, .1, 17), st(0xb98f4a, .35, .6), st(0x777c80, .7); X, Y = 13.2, 11.9; z1, z2, z3 = 254, 306, 311.2
    def plan(k=1.0, n=None, kx=None, bow=1.0):  # bowed faces between a flat bay in the middle of each side
        n = n or (7, 4, 2)[L]; o = []
        for sx, sy, f in ((1, -1, 0), (1, 1, 1), (-1, 1, 0), (-1, -1, 1)):
            a = [(sx * X, sy * Y * .30), (sx * X, sy * Y * .98)] if f == 0 else [(sx * X * .30, sy * Y), (sx * X * .98, sy * Y)]
            q = [(sx * (X * cos(t) ** .62), sy * (Y * sin(t) ** .62)) for t in (np.linspace(.16, pi / 2 - .16, n) if sx * sy > 0 else np.linspace(pi / 2 - .16, .16, n))]; o += q
        return [(x * k, y * k) for x, y in o]
    P = plan(); shell(m, P, 14, z1, blue, roof, angle=40); base = [(-13.3, -12), (13.3, -12), (13.3, 12), (-13.3, 12)]; shell(m, base, 0, 14, st(0xc9ced0, .4, .3, 7), roof)
    N = len(P); q = N // 4; edges = [(i * q - 1) % N for i in range(4)]  # flat bays sit between the bowed quarters
    if L < 2:
        for i in edges:
            a, b = Vector(P[i]), Vector(P[(i + 1) % N]); t = (b - a).normalized(); nn = Vector((t.y, -t.x)); l = (b - a).length
            for f in (0.02, .98): fin(m, a.lerp(b, f), nn, 14, z1 + 2, 1.0, .7, silver)
            for f in (.34, .66): fin(m, a.lerp(b, f), nn, 14, z1, .35, .22, silver)
            wall(m, tuple(a.lerp(b, .06) - nn * -.12), tuple(a.lerp(b, .94) + nn * .12), 14, z1, st(0xc9d6dc, .25, .5, 1))
        for z in np.arange(17.6, z1, 11.7 if L == 0 else 23.4): ledge(m, P, float(z), .55, .3, silver)
        ledge(m, base, 13.2, 1.4, .8, silver); ledge(m, base, 4.6, .6, 1.8, silver); fins(m, base, 5.3, 0, 13.2, .6, .7, silver, 0.4)
    # bronze collar under the crown
    for z, o, h in ((z1 - 5.5, .8, 1.0), (z1 - 2.6, 1.3, 1.0), (z1 + .2, 1.8, 1.4)) if L < 2 else ((z1 - 4, 1.2, 5.4),): ledge(m, P, z, h, o, gold)
    # crown: pointed bud of white louvres over dark glass, with a smooth white leaf on each side
    prof = lambda z: (lambda t: 1.06 * math.cos(t * pi / 2) ** .62 if t < 1 else 0)((z - z1) / (z2 + 9 - z1)); zz = np.linspace(z1 + 1, z2, (15, 8, 4)[L]); skin(m, [at(plan(prof(float(z)) * .955), float(z)) for z in zz], st(0x39464e, .15, .4, 7), cap1=roof, angle=50)
    if L < 2:
        for z in np.arange(z1 + 2.2, z2 - 1, 2.45 if L == 0 else 4.9):
            z = float(z); a, b = plan(prof(z) * 1.0), plan(prof(z + 1.2) * 1.0); c0, c1 = plan(prof(z) * .94), plan(prof(z + 1.2) * .94); m.add(loft([at(c0, z), at(a, z), at(b, z + (1.25 if L == 0 else 2.4)), at(c1, z + (1.25 if L == 0 else 2.4))], False, False), rib, angle=30, solid=False)
    for ax in range(4):  # leaves: narrow at the collar, widest at half height, closed at the tip
        nn = Vector((cos(ax * pi / 2), sin(ax * pi / 2))); t = Vector((-nn.y, nn.x)); hw = X if ax % 2 == 0 else Y; kk = (14, 8, 4)[L]; rows = []
        for i in range(kk + 1):
            f = i / kk; z = z1 + 3 + (z2 + 3.5 - z1 - 3) * f; r = hw * prof(z) + .55 * (1 - f) + .35; w = 5.4 * math.sin(pi * min(1, f * .93 + .035)) ** .85 + .05; rows.append([(*(nn * (r - .9) - t * w), z), (*(nn * r - t * w), z), (*(nn * (r + .9 * sin(pi * f)) + t * 0), z), (*(nn * r + t * w), z), (*(nn * (r - .9) + t * w), z)])
        m.add(loft(rows, False, True, False), rib, angle=50, solid=False)
    k = (20, 12, 6)[L]; m.add(lathe([(4.6, z2 - 1), (4.8, z2 + .8), (3.4, z2 + 1.6), (2.6, z2 + 3.0)], k), gold, angle=30, solid=False); m.add(lathe([(max(.3, 3.4 * sin(pi * i / 8)), z3 - 3.4 * cos(pi * i / 8)) for i in range(9)], k, cap0=False), st(0xbcc8cd, .15, .5, 7), angle=60, solid=False)
    if L < 2: [m.add(tube([(3.5 * sin(e) * cos(t), 3.5 * sin(e) * sin(t), z3 - 3.5 * cos(e)) for e in np.linspace(.3, pi - .1, 9)], .16, 4, False, False), gold, solid=False) for t in (2 * pi * i / 8 for i in range(8))]
    m.add(lathe([(.5, z3 + 3.2), (.4, 326), (.16, 333)], (8, 6, 4)[L]), silver, angle=60, solid=False); m.add(lathe([(.3, 331.8), (.5, 332.4), (.25, 333)], 6), RED, solid=False)


# ---------------------------------------------------------------- Princess Tower, 414 m with the spire
def princess(m, L):
    wall_, trim, glass, bal, roof, gold = st(0xc6c4c0, .7, .05, 21), st(0xdcdad6, .55, .05, 17), st(0xc2c6c8, .35, .3, 19), st(0xd6d4d0, .5, .05), st(0x8c8a86, .85), st(0xc9a55c, .35, .7); X, Y = 20, 18.8; FH = 3.6
    def body(k, z0, z1, c):  # square with cut corners and a shallow bay on each side
        P = [(X * k - c, -Y * k), (X * k, -Y * k + c), (X * k, Y * k - c), (X * k - c, Y * k), (-X * k + c, Y * k), (-X * k, Y * k - c), (-X * k, -Y * k + c), (-X * k + c, -Y * k)]; P = ccw(P); shell(m, P, z0, z1, wall_, roof, angle=20)
        for s, n, hw, o in ((0, (1, 0), Y * k, X * k), (1, (0, 1), X * k, Y * k), (2, (-1, 0), Y * k, X * k), (3, (0, -1), X * k, Y * k)):
            n = Vector(n); t = Vector((-n.y, n.x)); w = hw * .40; d = 1.5; arc = [tuple(n * (o + d * (1 - (2 * i / 6 - 1) ** 2) ** .5 * .9 - .05) + t * w * (2 * i / 6 - 1)) for i in range(7)] if L < 2 else [tuple(n * (o + .5) + t * w * f) for f in (-1, 1)]
            u = [math.dist(arc[0], p) - w for p in arc]; skin(m, [at(arc, z0), at(arc, z1 - 6)], glass, u=u, closed=False, angle=60)
            if L < 2:
                N = len(arc); ar2 = [tuple(Vector(p) + n * 1.1) for p in arc]
                for z in np.arange(math.ceil(z0 / 3.7) * 3.7, z1 - 7, 3.7 if L == 0 else 11.1): V = at(arc, float(z)) + at(ar2, float(z)) + at(ar2, float(z) + (.95 if L == 0 else 1.6)); m.add((V, [f for i in range(N - 1) for f in ((i, N + i, N + i + 1, i + 1)[::-1], (N + i, N + i + 1, 2 * N + i + 1, 2 * N + i))]), bal, angle=40, solid=False)
                for f in (-1.06, 1.06): fin(m, n * o + t * w * f, n, z0, z1 - 2, 2.0, 1.1, trim)
                fin(m, n * (o + d), n, z0, z1 - 5, .7, .6, trim); m.add(box((*(n * (o + .4)), z1 - 4.5), (3.4, w * 2.3, 1.6) if s % 2 == 0 else (w * 2.3, 3.4, 1.6)), trim, .2 if L == 0 else 0)
                for f in (-.72, .72): fin(m, n * o + t * hw * f, n, z0, z1, .45, .8, trim)
        if L < 2: ledge(m, P, z1 - 1.2, 2.2, 1.1, trim); ledge(m, P, z1 - 9, .8, .5, trim); ledge(m, P, z0 + .2, .9, .6, trim)
        return P
    body(1.0, 0, 128, 4.2); body(.955, 128, 238, 4.4); body(.91, 238, 312, 5.0); base = [(20.1, -18.8), (19.8, 18.8), (-20.1, 18.8), (-19.9, -18.8)]
    if L < 2: q = off(ccw(base), -.2); ledge(m, q, 14.2, 1.6, .9, trim); fins(m, q, 6.4, 0, 14, .8, 1.2, trim, 1.2); ledge(m, q, 5, .6, 2.2, trim)
    n = (36, 20, 10)[L]; C = lambda r: ell(r, r, n)  # the round head
    sq = body(.82, 312, 340, 7.0); shell(m, C(16.4), 340, 357, st(0xbfc3c4, .3, .3, 19), roof, angle=60); shell(m, C(18.0), 357, 370, st(0xb7bfc2, .25, .4, 7), roof, angle=60); shell(m, C(16.3), 370, 374, st(0xb7bfc2, .25, .4, 7), None, angle=60)
    m.add(lathe([(16.4, 353.5), (18.6, 357), (18.6, 358.2)], n, cap0=False, cap1=False), trim, angle=30, solid=False)
    if L < 2:
        for z, r, o in ((344, 16.4, 1.0), (348, 16.4, 1.0), (352, 16.4, 1.2), (361.6, 18.0, .9), (365.6, 18.0, .9), (369.4, 18.0, 1.6), (373.4, 16.3, .9)): ledge(m, C(r), z, .9, o, trim)
        for i in range(24 if L == 0 else 12): t = 2 * pi * i / (24 if L == 0 else 12); d = (cos(t), sin(t)); fin(m, (18 * d[0], 18 * d[1]), d, 357, 370, 1.0, .5, trim)
        for i in range(16 if L == 0 else 8): t = 2 * pi * i / (16 if L == 0 else 8); d = (cos(t), sin(t)); fin(m, (18.4 * d[0], 18.4 * d[1]), d, 370, 372.5, .5, .5, gold); bar(m, (18.6 * d[0], 18.6 * d[1], 372.4), (18.6 * d[0], 18.6 * d[1], 374.6), .5, gold, 4, .05)
    dome(m, 15.6, 374, 13.0, n, st(0xb9c1c4, .3, .45), k=(8, 5, 3)[L])
    if L < 2:
        for i in range(16 if L == 0 else 8): t = 2 * pi * i / (16 if L == 0 else 8); m.add(tube([(15.75 * cos(e) * cos(t), 15.75 * cos(e) * sin(t), 374 + 13.15 * sin(e)) for e in np.linspace(0, 1.42, 7)], .28, 4, False, False), trim, solid=False)
    m.add(lathe([(2.6, 386), (2.8, 388), (1.5, 390.5), (1.2, 391), (1.1, 398), (.6, 399), (.5, 407), (.18, 414)], (12, 8, 4)[L]), gold, angle=40, solid=False); m.add(lathe([(.35, 412.8), (.6, 413.4), (.3, 414)], 6), RED, solid=False)


# ---------------------------------------------------------------- Deira Clocktower, 20 m
def clocktower(m, L):
    white, cream, edge, water, green = st(0xeae6da, .6, 0, 17), st(0xd8c9a6, .65, 0, 17), st(0xf3f0e8, .5, 0, 17), st(0x4f8f96, .06, .1, 123), st(0x4d6033, .95, 0, 122); n = (48, 28, 14)[L]; k = (18, 9, 4)[L]
    O = lambda a, b: ell(a, b, n); skin(m, [at(O(14.8, 11.4), 0), at(O(14.8, 11.4), .55), at(O(14.3, 10.9), .6), at(O(14.3, 10.9), .3)], cream, angle=30); m.add((at(O(14.3, 10.9), .32), [tuple(range(n))]), green, solid=False)
    skin(m, [at(O(10.2, 8.6), .3), at(O(10.2, 8.6), 1.0), at(O(9.6, 8.0), 1.05), at(O(9.6, 8.0), .5)], edge, angle=30); m.add((at(O(9.6, 8.0), .78), [tuple(range(n))]), water, solid=False)
    skin(m, [at(O(5.0, 5.0), .3), at(O(5.0, 5.0), 1.5), at(O(4.4, 4.4), 1.9)], cream, cap1=edge, angle=30)
    # four legs that rise, close in under the clock, and part again into a crown
    path = [(4.55, 1.0), (4.5, 2.6), (4.25, 4.4), (3.8, 6.2), (3.15, 7.9), (2.45, 9.4), (1.95, 10.8), (1.85, 12.6), (2.1, 14.2), (2.35, 15.3), (2.0, 16.4), (1.1, 17.4), (.35, 18.2)]; d = [0]
    rz = lambda z: lerpt([(p[1], p[0]) for p in path], z); zs = np.linspace(1.0, 18.2, (26, 13, 6)[L]); wid = lambda z: lerpt([(1, .62), (8, .55), (12, .48), (15.3, .42), (18.2, .16)], z); dep = lambda z: lerpt([(1, 1.05), (6, .85), (10.8, .62), (15.3, .55), (18.2, .2)], z)
    for i in range(4):
        a = pi / 4 + i * pi / 2; e = Vector((cos(a), sin(a))); t = Vector((-e.y, e.x)); R = []
        for z in zs: z = float(z); r, w, q = rz(z), wid(z), dep(z); R.append([(*(e * (r - q) - t * w), z), (*(e * (r + q * .55) - t * w), z), (*(e * (r + q) - t * w * .35), z), (*(e * (r + q) + t * w * .35), z), (*(e * (r + q * .55) + t * w), z), (*(e * (r - q) + t * w), z)])
        m.add(loft(R, False, True), white, angle=30, solid=False)
        # pointed arch between this leg and the next, filled above
        f = Vector((cos(a + pi / 4), sin(a + pi / 4))); s = Vector((-f.y, f.x)); hw = lambda z: rz(z) * sin(pi / 4) - .1; ap = lambda x: 9.3 - 5.2 * (abs(x) / 3.1) ** 1.6 if abs(x) < 3.1 else 0; m0 = 9 if L == 0 else 5 if L == 1 else 3; V = []; F = []
        for side in (0, 1):
            for j in range(m0):
                x = -1 + 2 * j / (m0 - 1); zb = 9.3 - 4.6 * abs(x) ** 1.7; xb = x * hw(zb); zt = 11.0; xt = x * hw(zt); o = -.28 if side else .28
                rr = lambda z: rz(z) * cos(pi / 4) + .15; V += [(*(f * (rr(zb) + o) + s * xb), zb), (*(f * (rr(zt) + o) + s * xt), zt)]
        for j in range(m0 - 1): p = 2 * j; F += [(p, p + 2, p + 3, p + 1), (2 * m0 + p + 1, 2 * m0 + p + 3, 2 * m0 + p + 2, 2 * m0 + p), (2 * m0 + p, 2 * m0 + p + 2, p + 2, p)]
        m.add((V, F), edge, angle=30, solid=False)
        # clock face
        c = f * 1.72; r = 1.22; z = 12.7; fc = lambda x, y, o: (*(f * (1.66 + o) + s * x), z + y); g = (28, 16, 8)[L]
        m.add(loft([[fc((r + .16) * cos(2 * pi * j / g), (r + .16) * sin(2 * pi * j / g), o) for j in range(g)] for o in (-.1, .14)], False, False), cream, angle=50); m.add(([fc(r * 1.13 * cos(2 * pi * j / g), r * 1.13 * sin(2 * pi * j / g), .13) for j in range(g)], [tuple(range(g))]), st(0x1c2a3c, .4), solid=False); m.add(([fc(r * cos(2 * pi * j / g), r * sin(2 * pi * j / g), .16) for j in range(g)], [tuple(range(g))]), st(0xf4f1e6, .4, 0, 11), solid=False)
        if L < 2:
            ink = st(0x15181c, .4); hand = lambda t, l, w, o, b=0.0: m.add(([fc(sin(t) * b + cos(t) * w, cos(t) * b - sin(t) * w, o), fc(sin(t) * l, cos(t) * l, o), fc(sin(t) * b - cos(t) * w, cos(t) * b + sin(t) * w, o), fc(-sin(t) * .18 * (b == 0), -cos(t) * .18 * (b == 0), o)], [(0, 1, 2, 3)]), ink, solid=False)
            [hand(2 * pi * j / 12, r * .97, .085 if j % 3 == 0 else .05, .19, r * (.70 if j % 3 == 0 else .82)) for j in range(12)] if L == 0 else None  # the hands turn in the game: src/render/models/sights/oldtown.ts
    skin(m, [at([(x * 1.0, y) for x, y in ccw([(1.62, -1.62), (1.62, 1.62), (-1.62, 1.62), (-1.62, -1.62)])], h) for h in (10.9, 14.5)], white, cap0=edge, cap1=edge, angle=20)
    for t in (DEG(-52),):  # one paved way from the kerb over the lawn, an estimate
        d, s = Vector((cos(t), sin(t))), Vector((-sin(t), cos(t))) * 1.15; A, B = d * 12.6, d * 31.0; m.add((([(*(A - s), .07), (*(B - s), .07), (*(B + s), .07), (*(A + s), .07)]), [(0, 1, 2, 3)]), cream, solid=False)
    if L < 2:
        for h, o in ((10.8, .3), (14.3, .35)): ledge(m, [(1.62, -1.62), (1.62, 1.62), (-1.62, 1.62), (-1.62, -1.62)], h, .32, o, cream)
        R = np.random.default_rng(22)  # flower beds in the ring of grass, an estimate
        for i in range(8):
            for j in range(-3, 4):
                t = 2 * pi * (i + .5) / 8 + j * .062; k = 1 + .035 * (j % 2 * 2 - 1); x, y, r = 12.35 * k * cos(t), 9.8 * k * sin(t), .42 + .12 * float(R.random())
                m.add(lathe([(r, .30), (r * .92, .30 + r * .45), (r * .5, .30 + r * .8), (.02, .30 + r * .9)], 8 if L == 0 else 5, (x, y), False, False), st((0xb8326a, 0xe6dfd2, 0xd9a12e, 0xb8326a)[(i + j // 2) % 4], .9, 0, 124), angle=80, solid=False)
    m.add(lathe([(.42, 17.6), (.55, 18.0), (.42, 18.5), (.16, 18.8), (.1, 19.4), (.03, 20)], (12, 8, 4)[L]), edge, angle=40, solid=False)


CITY = dict(dwtc=dwtc, difc_gate=gate, index_tower=index, address_downtown=address_downtown, address_sky_view=sky_view, dubai_opera=opera, jw_marquis=jw_marquis, rose_rayhaan=rose, princess_tower=princess, deira_clocktower=clocktower)

if __name__ == '__main__':
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
    for i in ids or CITY:
        t0 = time.time(); reset(); n = []; small = i == 'deira_clocktower'
        for L, name in enumerate(('near', 'mid', 'far')): m = Model(); CITY[i](m, L); _, t = to_object(name, m, 4 if small else 22, (40, 40, 64)[L], True, .5, True, 30); n.append(t)
        export(os.path.join(out, f'landmarks_{i}.glb')); print(f'[landmarks] {i:18s} near {n[0]:6d} mid {n[1]:5d} far {n[2]:5d}  {time.time() - t0:.1f}s', flush=True)
