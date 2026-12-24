"""Dubai landmarks in true size, modelled directly in Blender with the kit from props.py.

  python art/blender/landmarks.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far

Plans follow the OpenStreetMap footprints: x runs along the footprint's long axis, y is to its left, z is up.
`part` is the facade kind that the shader in landmarks.ts draws: 0 plain, 1 Burj curtain wall, 2 metal bands, 3 deep grid,
4 hotel windows, 5 balconies, 6 sail tower wall, 7 clear glass, 8 sail fabric, 9 gold rings, 10 steel with script, 11 light, 12 panels.
"""
import json, os, sys, time
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from props import *

STEELF, ROOF = st(0xc3cace, .32, .75), st(0xa9a59b, .9)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
def lerpt(tab, x):
    """Piecewise linear table [(x, y)...]."""
    return float(np.interp(x, [t[0] for t in tab], [t[1] for t in tab]))


def skin(m, rings, style, u=None, v=None, closed=True, angle=35, cap0=None, cap1=None):
    """Surface through rings (anticlockwise seen from above, bottom to top) with wall coordinates in metres. Caps take their own style."""
    n = len(rings[0]); R = np.array(rings, float); k = n if closed else n - 1
    if u is None: q = np.concatenate([R, R[:, :1]], 1); u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=1), axis=2).mean(0))]); u -= u[k] / 2
    if v is None: v = [float(r[:, 2].mean()) for r in R]
    V, F = loft(rings, False, False, closed); uv = []
    for i in range(len(rings) - 1):
        for j in range(k): uv.append([(u[j], v[i]), (u[j + 1], v[i]), (u[j + 1], v[i + 1]), (u[j], v[i + 1])])
    m.add((V, F), style, angle=angle, solid=False, uv=uv)
    if cap1: m.add(([tuple(p) for p in rings[-1]], [tuple(range(n))]), cap1, solid=False)
    if cap0: m.add(([tuple(p) for p in rings[0]], [tuple(range(n - 1, -1, -1))]), cap0, solid=False)


def prism(m, plan, z0, z1, style, roof=ROOF, **k): skin(m, [[(x, y, z) for x, y in plan] for z in (z0, z1)], style, cap1=roof, **k)
def rot(p, a): return (p[0] * cos(a) - p[1] * sin(a), p[0] * sin(a) + p[1] * cos(a))
def oblong(c, a, l, w, z0, z1, m, style, roof=ROOF): prism(m, [(c[0] + q[0], c[1] + q[1]) for q in (rot(p, a) for p in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)))], z0, z1, style, roof)
def bar(m, a, b, r, style, n=6, r1=None, cap=False): m.add(cyl(a, b, r, r1, n, cap, cap), style, angle=100 if n < 6 else 65, solid=False)
def ell(a, b, n, c=(0, 0)): return [(c[0] + a * cos(2 * pi * i / n), c[1] + b * sin(2 * pi * i / n)) for i in range(n)]


# ---------------------------------------------------------------- Burj Khalifa, 828 m
def burj_khalifa(m, L):
    wall, fin, mech = st(0xd3dbe0, .34, .45, 1), st(0xe6ebee, .30, .5), st(0x4b5358, .5, .6); A = [math.radians(a) for a in (30, 150, 270)]
    def wing(L_, w, near):  # open outline: flank, rounded shoulder, round nose, and back
        rn = w * .29; s = 3.2; a = [(6, -w / 2), (L_ - rn - s, -w / 2)]
        if near == 2: a += [(L_ - rn, -w / 2 + s), (L_, -rn * .4)]
        else:
            k = 3 if near == 0 else 2; a += [(L_ - rn - s + s * sin(pi / 2 * i / k), -w / 2 + s * (1 - cos(pi / 2 * i / k)) * .9) for i in range(1, k + 1)]
            k = 6 if near == 0 else 3; a += [(L_ - rn + rn * sin(pi / 2 * i / k), -rn * cos(pi / 2 * i / k)) for i in range(0, k)] + [(L_, 0)]
        return a + [(x, -y) for x, y in reversed(a if a[-1][1] else a[:-1])]
    first, last = 78, 586; H = [first + (last - first) * i / 26 for i in range(27)]
    for w, a in enumerate(A):
        tops = [(80, 27, 13), (70, 25, 32)] + [(61 - 5.75 * j, 22.5 - .55 * j, H[3 * j + w]) for j in range(9)]; z0 = 0
        if L == 2: tops = [(74, 25, 32), (59, 22, H[6 + w] * .62)] + [(61 - 5.75 * j, 21.5 - .55 * j, H[3 * j + w]) for j in (3, 5, 7, 8)]
        for l, wd, z1 in tops:
            P = [rot(p, a) for p in wing(l, wd, L)]; R = [[(x, y, z) for x, y in P] for z in (z0, z1)]; skin(m, R, wall, closed=False, cap1=st(0x9aa0a2, .7, .2), angle=28)
            if L < 2:  # dark plant floors, parapet
                for zm in (74, 150, 247, 344, 441, 538):
                    if z0 <= zm < z1 - 4: skin(m, [[(*rot((x * 1.004, y * 1.012), a), z) for x, y in wing(l + .12, wd + .2, L)] for z in (zm, zm + 6.5)], mech, closed=False, angle=28)
            if L == 0:  # standing steel fins on every second mullion
                Q = [np.array(p) for p in P]; run = 0; step = 2.9; nxt = 1.4
                for p, q in zip(Q, Q[1:]):
                    d = np.linalg.norm(q - p)
                    if d < 1e-6: continue
                    t = (q - p) / d; nn = np.array([t[1], -t[0]])
                    while nxt <= run + d:
                        c = p + t * (nxt - run); e = [c - t * .16, c + nn * .55, c + t * .16]; nxt += step
                        V = [(*g, z) for z in (z0, z1 + .9) for g in e]; m.add((V, [(0, 1, 4, 3), (1, 2, 5, 4)]), fin, angle=60, solid=False)
                    run += d
            z0 = z1
    n = (18, 12, 6)[L]; core = [(13.2, 0), (13.2, 596), (11.2, 596), (11.2, 624), (9.4, 624), (9.4, 648), (7.2, 648), (7.2, 672)]
    for (r, a), (_, b) in zip(core[::2], core[1::2]): prism(m, ell(r, r, n), a, b, wall, st(0x9aa0a2, .6, .4), angle=65)
    sp = [(5.4, 672, 700), (4.3, 700, 728), (3.2, 728, 754), (2.3, 754, 780), (1.5, 780, 803), (.75, 803, 828)]; k = (12, 8, 5)[L]
    for r, a, b in sp:
        m.add(lathe([(r, a), (r, b - 1), (r * .8, b)] if L == 0 else [(r, a), (r, b)], k, cap0=False), fin, angle=50, solid=False)
        if L == 0 and r > 1.4: [m.add(cyl((cos(t) * r * .95, sin(t) * r * .95, a), (cos(t) * r * .95, sin(t) * r * .95, b - 5), r * .34, n=6), fin, angle=60, solid=False) for t in A]
    for z in (596, 672, 754): m.add(lathe([(1.0, 0), (1.0, .8)], 6), st(0xff2a18, .4, 0, 11)) if z < 0 else None
    m.add(lathe([(.5, 826.5), (.9, 827.2), (.4, 828)], 6), st(0xff3020, .4, 0, 11), solid=False)
    for a in (pi / 2, pi * 7 / 6, pi * 11 / 6): prism(m, [(rot((14, 0), a)[0] + x, rot((14, 0), a)[1] + y) for x, y in ell(21, 21, (24, 14, 8)[L])], 0, 9, st(0xb9c3ca, .3, .6, 7), st(0xb7b2a6, .8), angle=60)  # entrance pavilions


# ---------------------------------------------------------------- Museum of the Future, 77 m
def museum_future(m, L):
    N, K = ((128, 40), (64, 22), (28, 10))[L]; body = st(0xc4c8ca, .26, 1, 10); rings = []; us = [0]; vs = None; prev = None
    for i in range(N + 1):  # sections around the ring; the eye sits high and off centre
        t = 2 * pi * i / N; o = Vector((41 * cos(t), 0, 43.5 + 33.5 * sin(t))); q = Vector((2.5 + 24.5 * cos(t), 0, 47.5 + 14.8 * sin(t))); mid, half = (o + q) / 2, (o - q) / 2; dep = 12.6 - 2.6 * sin(t); r = []
        for k in range(K): a = -2 * pi * k / K; e = 2 / 2.35; r.append(tuple(mid + half * (math.copysign(abs(cos(a)) ** e, cos(a))) + Vector((0, dep * math.copysign(abs(sin(a)) ** e, sin(a)), 0))))
        rings.append(r); us.append(us[-1] + (mid - prev).length if prev is not None else 0) if i else None; prev = mid
    per = np.concatenate([[0], np.cumsum([math.dist(rings[0][k], rings[0][(k + 1) % K]) for k in range(K)])]) * 1.05; V, F = loft(rings[:-1], False, False); F = F + [((N - 1) * K + j, (N - 1) * K + (j + 1) % K, (j + 1) % K, j) for j in range(K)]
    uv = [[(us[i], per[j]), (us[i], per[j + 1]), (us[i + 1], per[j + 1]), (us[i + 1], per[j])] for i in range(N) for j in range(K)]; m.add((V, F), body, angle=80, uv=uv, solid=True)
    g, g2 = lin(0x6c8a45), lin(0x55713a); prof = [(1, 0), (.97, 2.2), (.86, 6.2), (.70, 10.2), (.52, 13.2), (.34, 14.6), (.02, 15)] if L < 2 else [(1, 0), (.86, 6.2), (.5, 13.4), (.02, 15)]; n = (48, 28, 12)[L]
    Rr = [[(51.5 * a * cos(2 * pi * j / n), 30 * a * sin(2 * pi * j / n), z) for j in range(n)] for a, z in prof]; V, F = loft(Rr, False, True); m.add((V, F), st(0x6c8a45, .95), angle=80, solid=False, col=[mix(g, g2, .5 + .5 * sin(p[0] * .31 + p[2]) * cos(p[1] * .27)) for p in V])
    if L < 2:
        for s in (-1, 1): skin(m, [[(x, s * (30 * math.sqrt(max(0, 1 - (x / 51.5) ** 2)) + .5) * (.985 if z else 1.0), z) for x in (np.linspace(-14, 14, 9) * -s)][::-1] for z in (0, 4.6)], st(0x9fb0b6, .3, .5, 7), closed=False, angle=60)
        prism(m, [(x * 1.0, y) for x, y in rrect(37, 11, 5, 4)], 13.5, 16.2, st(0xb8c0c2, .3, .6, 7), angle=60)


# ---------------------------------------------------------------- Dubai Frame, 150 m
def dubai_frame(m, L):
    gold, gp = st(0xe3b758, .34, .5, 9), st(0xe6bd68, .32, .55); X, H, t = 46.4, 150, 14.0
    def ring(x0, x1, z0, z1, i, y0, y1, s):  # rectangular ring: x0..x1 by z0..z1, band width i
        o = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]; q = [(x0 + i, z0 + i), (x1 - i, z0 + i), (x1 - i, z1 - i), (x0 + i, z1 - i)]
        for y, d in ((y0, 1), (y1, -1)):
            for k in range(4):
                a, b, c, e = o[k], o[(k + 1) % 4], q[(k + 1) % 4], q[k]; f = [a, b, c, e][::d]; m.add(([(p[0], y, p[1]) for p in f], [(0, 1, 2, 3)]), s, solid=False, uv=[[(p[0], p[1]) for p in f]])
        for P, d in ((o, 1), (q, -1)):
            for k in range(4):
                a, b = P[k], P[(k + 1) % 4]; f = [(a[0], y0, a[1]), (a[0], y1, a[1]), (b[0], y1, b[1]), (b[0], y0, b[1])][::d]; vert = abs(a[0] - b[0]) < 1e-6; m.add((f, [(0, 1, 2, 3)]), s, solid=False, uv=[[(p[1], p[2]) if vert else (p[0], p[1]) for p in f]])
    ring(-X + .6, X - .6, -5.6, H - .6, t - 1.2, -6.2, 6.2, gold)
    if L < 2:
        for a, b in ((0, 2.1), (t - 2.1, t)): ring(-X + a, X - a, -5.6 + a, H - a, b - a, -7.2, 7.2, gp)
        for a in (4.6, t - 5.4): ring(-X + a, X - a, -5.6 + a, H - a, .8, -6.6, 6.6, gp)
        for s in (-1, 1):  # sky deck windows
            y = s * 6.35; f = [(-X + 3, y, H - 9.6), (X - 3, y, H - 9.6), (X - 3, y, H - 5.6), (-X + 3, y, H - 5.6)][::-s]; m.add((f, [(0, 1, 2, 3)]), st(0xb99a55, .3, .7, 7), solid=False, uv=[[(p[0], p[2]) for p in f]])
        if L == 0:
            for s in (-1, 1):
                for z in np.arange(12, 132, 12.0):
                    for x in (-X + t / 2, X - t / 2): m.add(box((x, s * 6.45, z), (t - 4.2, .5, .7)), gp, .08)
                for x in np.arange(-X + 10, X - 9, 5.55): m.add(box((x, s * 6.55, H - 7.6), (.4, .5, 4.4)), gp)
    prism(m, [(-X + 3, -7.6), (X - 3, -7.6), (X - 3, 7.6), (-X + 3, 7.6)], 0, 8.5, st(0xcaa455, .35, .7, 7), st(0xb7b2a6, .8)); prism(m, [(-5, -11), (5, -11), (5, -7), (-5, -7)], 0, 6, st(0xcaa455, .35, .7, 7))


# ---------------------------------------------------------------- Burj Al Arab, 321 m
def burj_al_arab(m, L):
    A = math.radians(201); half = math.radians(21); T = lambda p, q, z: (64 + p * cos(A) - q * sin(A), 26 + p * sin(A) + q * cos(A), z)  # p: from the mast to the sail, q: sideways
    white, wall, sail, dark = st(0xf0f1ef, .38, .15), st(0xe9ebea, .45, .1, 6), st(0xf3f2ec, .62, 0, 8), st(0x26333b, .12, .3, 7)
    edge = [(0, 97), (25, 101.5), (50, 103), (80, 101), (110, 96), (140, 88), (170, 77), (200, 63), (225, 49), (250, 33), (270, 18), (282, 8)]; D = lambda z: lerpt(edge, z)
    Z = [np.linspace(0, 282, 27), np.linspace(0, 282, 12), [0, 60, 130, 200, 250, 282]][L]; sm = lambda z: sum(D(z + d) for d in (-6, 0, 6)) / 3 if 6 < z < 276 else D(z)
    W = lambda d: (d * cos(half), d * sin(half))
    for s in (-1, 1):  # the two wings: outer walls from the mast to the bow
        n = (5, 3, 2)[L]; R = [[T(*(lambda w: (w[0], s * w[1]))(W(4 + (sm(z) - 4) * i / (n - 1))), z) for i in range(n)][::s] for z in Z]; u = [(4 + 97 * i / (n - 1)) for i in range(n)]; u = u[::s] if s > 0 else [-x for x in u[::-1]]; skin(m, R, wall, u=u, closed=False, angle=40)
        if L < 2: R = [[T(w[0], s * (w[1] - q), z) for w, q in ((W(sm(z)), 0), (W(sm(z) - .4), 5.5 if z < 240 else 2))][::-s] for z in Z]; skin(m, R, white, closed=False, angle=60)
    nb = (13, 7, 4)[L]; R = []; vs = []
    for z in Z:  # the sail: full bellied across the atrium, tight at the top
        p, q = W(sm(z) - 1.2); q -= 3.5 if z < 240 else 1.2; q = max(q, .3); belly = 15 * (q / 34); R.append([T(p + belly * (1 - (2 * i / (nb - 1) - 1) ** 2), q * (2 * i / (nb - 1) - 1), z) for i in range(nb)]); vs.append(z / 282 * 12)
    skin(m, R[:], sail, u=[(i / (nb - 1) - .5) * 72 for i in range(nb)], v=vs, closed=False, angle=70)
    r, k = (1.55, 8, 0)[:2] if L == 0 else (1.7, 5) if L == 1 else (2.2, 3); off = 5.5
    def E(d, s, z, o=off): p, q = W(d); return T(p - o * sin(half) * 0 , s * (q + o), z)
    for s in (-1, 1):  # exoskeleton: bow, back leg and crossed trusses standing off each wing
        zz = [np.linspace(0, 276, 22), np.linspace(0, 276, 10), [0, 60, 130, 200, 276]][L]; m.add(tube([E(sm(z) + 2, s, z, off * (1 - z / 420)) for z in zz], [2.3 * (1 - z / 560) for z in zz], (10, 6, 4)[L], False, True), white, angle=70)
        if L < 2: m.add(tube([E(5, s, z, off) for z in (0, 262)], 1.5, k, False, True), white, angle=80)
        for i, (a, b) in enumerate(((8, 92), (92, 166), (166, 232))):
            da, db = sm(a) - 1, sm(b) - 1
            for p, q in ((E(6, s, a), E(db, s, b)), (E(da, s, a), E(6, s, b))): bar(m, p, q, r, white, k)
            if L < 2: bar(m, E(5, s, b), E(db, s, b), r * .7, white, k)
            if L == 0:
                for t in np.linspace(.12, .88, 6): p, q = Vector(E(6, s, a)).lerp(Vector(E(db, s, b)), t), Vector(E(da, s, a)).lerp(Vector(E(6, s, b)), t); [bar(m, tuple(c), tuple(Vector((c.x, c.y, c.z)) + Vector(T(0, -s * off * .95, 0)) - Vector(T(0, 0, 0))), .5, white, 4) for c in (p, q)]
    n = (14, 8, 5)[L]; mast = [(5.5, 0), (5.2, 120), (4.6, 230), (3.6, 282), (2.2, 296), (1.3, 306), (.5, 321)]; c = T(-1, 0, 0); m.add(lathe(mast, n, c[:2], False, True), white, angle=60, solid=False)
    if L < 2: m.add(lathe([(3.4, 292), (3.9, 293), (3.9, 294.5), (3.0, 295.5)], n, c[:2]), white, angle=40, solid=False)
    plan = [(-9, -27), (-3, -30), (6, -27), (9, -10), (9, 10), (6, 27), (-3, 30), (-9, 27), (-13, 10), (-13, -10)]; plan = plan if L < 2 else [(-9, -28), (7, -28), (7, 28), (-9, 28)]  # the restaurant crossing the mast
    f = lambda k, z: [T(p * k, q * k, z) for p, q in plan]; skin(m, [f(.80, 194), f(1, 197.5)], white, cap0=white, angle=30); skin(m, [f(1, 197.5), f(1, 202.5)], dark, angle=30); skin(m, [f(1.03, 202.5), f(.9, 205.5)], white, cap1=white, angle=30)
    hp, hz = sm(212) + 4, 212.0; c = T(hp, 0, 0)[:2]; n = (32, 16, 8)[L]; m.add(lathe([(3, hz - 3.6), (10.5, hz - 1.4), (12.2, hz - .9), (12.2, hz)], n, c), white, angle=35, solid=False)  # helipad
    m.add(lathe([(11.9, hz + .06), (.01, hz + .06)], n, c, False, False), st(0x4f7f68, .8), solid=False)
    if L < 2:
        m.add(lathe([(7.0, hz + .1), (6.2, hz + .1)], n, c, False, False), st(0xf0d060, .7), solid=False); m.add(lathe([(12.25, hz - .5), (12.4, hz - .3), (12.25, hz - .1)], n, c, False, False), st(0xbfe8ff, .3, 0, 11), solid=False)
        for s in (-1, 1): bar(m, T(hp + 6, s * 5, hz - 2), T(sm(180) * cos(half) + 9, s * 5, 183), .8, white, 6); bar(m, T(hp - 6, s * 7, hz - 2), T(sm(195) * cos(half) + 2, s * 9, 193), .7, white, 6)
    base = [T(p, q, 0)[:2] for p, q in ((-14, -9), (30, -24), (92, -47), (106, -32), (113, 0), (106, 32), (92, 47), (30, 24), (-14, 9))]; prism(m, base, 0, 5.5, st(0xd9d4c6, .7, 0, 12), st(0xc5bda8, .9))


# ---------------------------------------------------------------- Atlantis The Palm, 90 m
def atlantis(m, L):
    pink, trim, roof, plain = st(0xf0c8ae, .8, 0, 4), st(0xf8dcc6, .75), st(0xcf9f86, .75), st(0xf0c8ae, .8, 0, 12); b = .35 if L == 0 else 0
    def block(c, a, l, w, h, z0=0):
        oblong(c, a, l, w, z0, h, m, pink, roof)
        if L < 2: m.add(box((*c, h + .7), (l + 1.6, w + 1.6, 1.6), a), trim, b); m.add(box((*c, h + 2.4), (l - 5, w - 5, 2.2), a), plain)
        if L == 0: [m.add(box((*c, z), (l + .9, w + .9, .8), a), trim) for z in (8.5, h * .5, h - 8)]
    def turret(x, y, z0, h, r):
        n = (12, 8, 4)[L]; m.add(lathe([(r, z0), (r, z0 + h)], n, (x, y), False, True), plain, angle=50, solid=False); m.add(lathe([(r * 1.18, z0 + h), (r * 1.18, z0 + h + .8), (r * 1.0, z0 + h + 1), (r * .95, z0 + h + r * .7), (r * .62, z0 + h + r * 1.35), (r * .1, z0 + h + r * 1.9), (.05, z0 + h + r * 2.9)] if L == 0 else [(r * 1.15, z0 + h), (r * .9, z0 + h + r * .7), (.05, z0 + h + r * 2.6)], n, (x, y)), st(0xc8916a, .5, .25), angle=50, solid=False)
    cx, y0, y1 = 6, -13, 23; Hc = 80  # gate block with the pointed arch through it
    w, spring, top = 11.5, 26, 53; k = (12, 6, 3)[L]; arch = [(w, 0), (w, spring)] + [(w * cos(pi / 2 * i / k) ** .8, spring + (top - spring) * sin(pi / 2 * i / k) ** .92) for i in range(1, k)] + [(0, top)]; arch += [(-x, z) for x, z in reversed(arch[:-1])]; W = 36
    for y, d in ((y0, 1), (y1, -1)):
        for s in (-1, 1):  # wall halves beside and above the opening
            hal = [p for p in arch if p[0] * s >= -1e-6]; hal = hal if s > 0 else hal[::-1]; hal = sorted(set((round(x, 4), round(z, 4)) for x, z in hal), key=lambda p: (p[1], -abs(p[0])))
            for a, c in zip(hal, hal[1:]): q = [(a[0], a[1]), (s * W, a[1]), (s * W, c[1]), (c[0], c[1])][::d * s]; m.add(([(cx + x, y, z) for x, z in q], [(0, 1, 2, 3)]), pink, solid=False, uv=[[(x, z) for x, z in q]])
            q = [(0, top), (s * W, top), (s * W, Hc), (0, Hc)][::d * s]; m.add(([(cx + x, y, z) for x, z in q], [(0, 1, 2, 3)]), pink, solid=False, uv=[[(x, z) for x, z in q]])
        if L < 2:  # moulding around the arch
            q = [(x * 1.0, z) for x, z in arch]; o = [(x * 1.16, z * 1.035 if z > 1 else z) for x, z in arch]; yy = y - d * .9; n = len(q); V = [(cx + x, yy, z) for x, z in q] + [(cx + x, yy, z) for x, z in o] + [(cx + x, y, z) for x, z in o]; F = [f[::-d] for i in range(n - 1) for f in ((i, i + 1, n + i + 1, n + i), (n + i, n + i + 1, 2 * n + i + 1, 2 * n + i))]; m.add((V, F), trim, solid=False)
    skin(m, [[(cx + x, y, z) for x, z in arch] for y in (y0 - (.9 if L < 2 else 0), y1 + (.9 if L < 2 else 0))], st(0xe6bda4, .8, 0, 0), closed=False, angle=50)
    for s in (-1, 1): q = [(y0, 0), (y1, 0), (y1, Hc), (y0, Hc)][::s]; m.add(([(cx + s * W, y, z) for y, z in q], [(0, 1, 2, 3)]), pink, solid=False, uv=[[(y, z) for y, z in q]])
    m.add(([(cx - W, y0, Hc), (cx + W, y0, Hc), (cx + W, y1, Hc), (cx - W, y1, Hc)], [(0, 1, 2, 3)]), roof, solid=False)
    if L < 2: m.add(box((cx, 5, Hc + .8), (2 * W + 2, y1 - y0 + 2, 1.8)), trim, b); m.add(box((cx, 5, top + 14), (30, y1 - y0 + 1.6, 1.2)), trim)
    for s in (-1, 1):
        for y in (y0 + 2.5, y1 - 2.5):
            for x in (W - 3, 15): turret(cx + s * x, y, Hc * .0 + (Hc - 2 if L else Hc - 26), (2 if L else 26) + 1.5, 4.2 if x > 20 else 3.4)
    if L < 2: m.add(lathe([(9, Hc + 1.5), (9, Hc + 3), (8.4, Hc + 4), (6.5, Hc + 6.6), (3, Hc + 8.2), (.05, Hc + 9)], (20, 10, 6)[L], (cx, 5)), st(0xc8916a, .5, .25), angle=50, solid=False)
    for c, a, l, w_, h in (((-46, 5), 0, 34, 27, 64), ((-74, 5), 0, 28, 27, 56), ((59, 5), 0, 36, 27, 64), ((87, 5), 0, 26, 27, 56)): block(c, a, l, w_, h)
    for (x0, yy0), (x1, yy1), h0, h1 in (((-93, 2), (-122, -60), 54, 42), ((-92, 6), (-115, 52), 54, 42), ((100, 0), (124, 48), 54, 42), ((99, 0), (78, -44), 54, 42)):
        a = math.atan2(yy1 - yy0, x1 - x0); l = math.hypot(x1 - x0, yy1 - yy0); P = lambda t: (x0 + (x1 - x0) * t, yy0 + (yy1 - yy0) * t); block(P(.27), a, l * .56, 25, h0); block(P(.77), a, l * .46, 23, h1)
        if L < 2: e = P(.98); turret(e[0], e[1], h1 - 6, 12, 4.4); e = P(.52); turret(e[0], e[1], h0 - 6, 12, 4)
    oblong((6, -36), 0, 12, 46, 0, 8, m, st(0xe0b096, .8, 0, 12), roof)


# ---------------------------------------------------------------- Ain Dubai, 250 m
def ain_dubai(m, L):
    white, cab, lit = st(0xeceeee, .4, .2), st(0x9aa2a6, .35, .7), st(0x8fc8ff, .4, 0, 11); C = 129; n = (96, 48, 24)[L]; P = lambda r, i, y: (r * sin(2 * pi * i / n), y, C + r * cos(2 * pi * i / n))
    def hoop(r, y, t, k, s): V, F = loft([[(lambda R, Y: (R * sin(a), Y, C + R * cos(a)))(r + t * cos(2 * pi * j / k), y + t * sin(2 * pi * j / k)) for j in range(k)] for a in (2 * pi * i / n for i in range(n))], False, False); m.add((V, F + [((n - 1) * k + j, (n - 1) * k + (j + 1) % k, (j + 1) % k, j) for j in range(k)]), s, angle=100, solid=False)
    k = (7, 5, 3)[L]
    for y in (-4.6, 4.6): hoop(110.5, y, 1.25 if L < 2 else 2, k, white)
    hoop(103.5, 0, 1.25 if L < 2 else 2, k, white)
    if L < 2: hoop(107, 0, .5, 4, lit)
    for i in range(n) if L < 2 else ():
        bar(m, P(110.5, i, -4.6), P(110.5, i, 4.6), .42, white, 4)
        for s in (-1, 1): bar(m, P(110.5, i, s * 4.6), P(103.5, i + .5, 0), .42, white, 3); bar(m, P(103.5, i + .5, 0), P(110.5, i + 1, s * 4.6), .42, white, 3)
        if L == 0: bar(m, P(110.5, i, -4.6), P(110.5, i + 1, 4.6), .3, white, 3)
    c = (96, 48, 16)[L]
    for i in range(c):  # spokes: pairs of cables from the rim to the hub ends
        a = 2 * pi * i / c; s = 1 if i % 2 else -1; bar(m, (4.5 * sin(a), s * 13, C + 4.5 * cos(a)), (103.5 * sin(a), 0, C + 103.5 * cos(a)), (.16, .22, .4)[L], cab, 3)
    m.add(tube([(0, y, C) for y in (-20, -15, -14, 14, 15, 20)], [4.2, 4.2, 5.4, 5.4, 4.2, 4.2], (28, 14, 8)[L]), white, angle=40, solid=False)
    if L == 0: [m.add(tube([(0, y - .8, C), (0, y + .8, C)], 6.6, 28), white, .2) for y in (-13, 13)]
    for x, y in ((-35, 39), (36, 39), (-35, -37), (36, -37)): m.add(tube([(x, y, 0), (x * .93, y * .965, 9), (x * .08, 18 * (1 if y > 0 else -1), C)], [3.9, 3.3, 2.7], (18, 10, 5)[L], False, True), white, angle=50, solid=False); m.add(lathe([(6.5, 0), (6.5, 1.6), (4.6, 2.4)], (18, 10, 5)[L], (x, y)), CONC, angle=40, solid=False)
    k = 48 if L < 2 else 24; v = 10 if L == 0 else 6
    for i in range(k):  # cabins outside the rim, always upright
        a = 2 * pi * i / k; x, z = 116.4 * sin(a), C + 116.4 * cos(a)
        if L == 2: m.add(box((x, 0, z), (4.6, 7, 4.2)), st(0xdfe6ea, .2, .3), solid=False); continue
        E_ = lambda r, h: [(x + r * 2.35 * cos(2 * pi * j / v), r * 3.9 * sin(2 * pi * j / v), z + h) for j in range(v)]
        m.add(loft([E_(.55, -2.3), E_(.92, -1.5)], True, False), white, angle=60, solid=False); skin(m, [E_(.92, -1.5), E_(1, 0), E_(.88, 1.4)], st(0x4d5a62, .1, .3, 7), angle=70); m.add(loft([E_(.88, 1.4), E_(.45, 2.15)], False, True), white, angle=60, solid=False)
    if L < 2: m.add(tube([(0, -20.4, C), (0, -20.7, C)], 3.4, 20), lit, solid=False); m.add(tube([(0, 20.4, C), (0, 20.7, C)], 3.4, 20), lit, solid=False)


# ---------------------------------------------------------------- Emirates Towers, 355 m and 309 m
def emirates(m, L, roof0, roof1, top, hotel):
    metal, bands, glass = st(0xd5d9db, .32, .45, 12), st(0xd2d8db, .34, .45, 2), st(0xb4bfc4, .3, .4, 7); C = [(0, -31), (27, 16), (-27, 16)]; ch = 4.2; pts = []; tag = []
    for i in range(3):  # triangle with clipped corners, and a narrow slot in the middle of each face
        p, a, b = Vector(C[i]), Vector(C[i - 1]), Vector(C[(i + 1) % 3]); q0, q1 = p + (a - p).normalized() * ch, p + (b - p).normalized() * ch; n0 = b + (p - b).normalized() * ch
        pts += [q0, q1]; tag += ['corner', 'face']
        if L < 2: d = (n0 - q1); nn = Vector((d.y, -d.x)).normalized(); f = [.44, .44, .56, .56]; pts += [q1 + d * f[j] - nn * (1.6 if j in (1, 2) else 0) for j in range(4)]; tag += ['corner', 'slot', 'corner', 'face']
    lift = lambda p: roof0 + (roof1 - roof0) * smooth(16, -31, p[1]); n = len(pts); z0 = 16
    for i in range(n):
        p, q = pts[i], pts[(i + 1) % n]; d = (q - p).length; s = {'corner': metal, 'face': bands, 'slot': glass}[tag[i]]
        if hotel and tag[i] == 'face' and p.y > 10 and q.y > 10: s = glass
        f = [(*p, z0), (*q, z0), (*q, lift(q)), (*p, lift(p))]; m.add((f, [(0, 1, 2, 3)]), s, solid=False, uv=[[(-d / 2, z0), (d / 2, z0), (d / 2, 300), (-d / 2, 300)]])
    m.add(([(p.x * .97, p.y * .97, lift(p) - 3.5) for p in pts], [tuple(range(n))]), st(0x8f9698, .5, .5), solid=False)
    if L < 2:
        for i in range(n): p, q = pts[i], pts[(i + 1) % n]; f = [(p.x * .97, p.y * .97, lift(p) - 3.5), (p.x, p.y, lift(p)), (q.x, q.y, lift(q)), (q.x * .97, q.y * .97, lift(q) - 3.5)]; m.add((f, [(0, 1, 2, 3)]), metal, solid=False)
        # bright edge blades on the corners, and rings at the plant floors
        for i, c in enumerate(C): c = Vector(c) * .965; m.add(tube([(c.x, c.y, 0), (c.x, c.y, lift(c) + (3 if i else 8))], 1.5, (10, 6)[L]), st(0xd5d9da, .22, .95), angle=60, solid=False)
        for z in (62, 128, 198, 262):
            if z < roof0 - 20: skin(m, [[(p.x * 1.008, p.y * 1.008, h) for p in pts] for h in (z, z + 5)], st(0x59626a, .45, .7), angle=20)
    if L == 0:  # horizontal sun blades, every second floor
        for z in np.arange(z0 + 7.9, roof0 - 2, 7.9):
            for i in range(n):
                if tag[i] == 'face' and not (hotel and pts[i].y > 10 and pts[(i + 1) % n].y > 10): p, q = pts[i], pts[(i + 1) % n]; d = (q - p).normalized(); nn = Vector((d.y, -d.x)) * .55; m.add(([(*p, z), (*q, z), (*(q + nn), z + .15), (*(p + nn), z + .15), (*p, z + .7), (*q, z + .7)], [(1, 0, 3, 2), (3, 4, 5, 2)][:2]), st(0xd5d9da, .25, .9), angle=20, solid=False)
    k = (14, 8, 5)[L]; prism(m, ell(12.5, 12.5, (28, 16, 8)[L], (0, 0)), 0, roof0 + 7, glass, st(0x9aa0a2, .5, .5), angle=60)
    m.add(lathe([(2.2, roof1 - 40), (1.7, roof1 + 4), (1.0, roof1 + (top - roof1) * .45), (.8, roof1 + (top - roof1) * .46), (.25, top)], k, (0, -28.6)), st(0xd5d9da, .25, .95), angle=60, solid=False)
    if L < 2:
        for c in C: c = Vector(c) * .86; m.add(cyl((c.x, c.y, 0), (c.x, c.y, z0), 2.4, n=(14, 8)[L]), metal, angle=60, solid=False)
    m.add(([(p.x, p.y, z0) for p in pts], [tuple(range(n - 1, -1, -1))]), metal, solid=False); prism(m, ell(24, 21, (32, 18, 8)[L], (0, 0)), 0, 9, st(0xb9b4a8, .5, .2, 7), st(0xa9a59b, .85), angle=60)


# ---------------------------------------------------------------- Cayan Tower, 306 m, 90 degrees of twist
def cayan(m, L):
    stone, grid, slab = st(0xdedad0, .55, .1), st(0xdad6cc, .5, .1, 3), st(0xebe7de, .6); F = 73; h = 296 / F; plan = [(-13, -13.5), (13, -13.5), (18.5, -7.5), (18.5, 7.5), (13, 13.5), (-13, 13.5), (-18.5, 7.5), (-18.5, -7.5)]; tw = lambda z: -math.radians(90) * z / 306
    fl = lambda z, a, k=1.0: [(*rot((x * k, y * k), a), z) for x, y in plan]; ln = [math.dist(plan[i], plan[(i + 1) % 8]) for i in range(8)]; u = np.concatenate([[0], np.cumsum(ln)]) - sum(ln) / 2
    if L == 2:
        Z = np.linspace(0, 306, 10); return skin(m, [fl(z, tw(z)) for z in Z], grid, u=u, cap1=ROOF, angle=40)
    if L == 1: Z = np.linspace(0, 296, 38); skin(m, [fl(z, tw(z)) for z in Z], grid, u=u, cap1=ROOF, angle=40); [m.add(loft([fl(z, tw(z), 1.018), fl(z + .8, tw(z), 1.018)]), slab, solid=False) for z in Z[1:-1:2]]
    else:
        for i in range(F):  # every floor is turned against the one below: dark glass set back, slab edge and piers in front
            z = i * h; a = tw(z + h / 2); V = fl(z, a, .955) + fl(z + h, a, .955); m.add((V, [(j, (j + 1) % 8, 8 + (j + 1) % 8, 8 + j) for j in range(8)]), st(0x39444a, .10, .3, 7), solid=False, uv=[[(u[j], z), (u[j + 1], z), (u[j + 1], z + h), (u[j], z + h)] for j in range(8)])
            m.add(loft([fl(z, a), fl(z + .95, a)]), slab, solid=False)
            for j in range(8):
                p, q = Vector(plan[j]), Vector(plan[(j + 1) % 8]); d = (q - p).normalized(); nn = Vector((d.y, -d.x)); c = max(2, round(ln[j] / 4.2))
                for k in range(c + 1 if j % 2 == 0 else c):
                    if j % 2 and k == 0: continue
                    e = p + (q - p) * k / c; w = .62; o = [e - d * w - nn * .9, e - d * w + nn * .02, e + d * w + nn * .02, e + d * w - nn * .9]; o = [rot(t, a) for t in o]; m.add(([(*t, zz) for zz in (z + .95, z + h) for t in o], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)]), stone, solid=False)
    n = 296; a = tw(300); m.add(loft([fl(296, a), fl(297, a)]), slab, solid=False); V = [fl(z, a, k) for z, k in ((297, .97), (306, .97), (306, .93), (298, .93))]; skin(m, V, st(0xb9b5aa, .5, .3, 0), angle=25); m.add(([p for p in fl(298, a, .93)], [tuple(range(8))]), ROOF, solid=False)
    prism(m, [(-21, -19), (21, -19), (21, 19), (-21, 19)], 0, 9, st(0xc6c2b8, .5, .2, 7), ROOF)


# ---------------------------------------------------------------- Jumeirah Beach Hotel, 104 m
def jumeirah_beach(m, L):
    path = [(-143, -2), (-130, 3), (-115, 8), (-100, 11.5), (-85, 13.5), (-65, 14), (-42, 11), (-16, 2), (5, -5), (20, -9), (36, -12), (54, -12.5), (68, -10), (95, -3), (115, 6), (138, 15)]; X, Y = zip(*path); n = (72, 30, 10)[L]
    xs = np.linspace(-143, 138, n + 1); H = [(-143, 33), (-120, 38), (-90, 50), (-55, 67), (-15, 86), (20, 98), (55, 104), (85, 101), (110, 90), (128, 74), (138, 62)]; ker = np.linspace(-14, 14, 9); f = lambda T_X, T_Y, x: float(np.mean(np.interp(np.clip(x + ker, -143, 138), T_X, T_Y))); hx, hy = zip(*H)
    c = [Vector((x, f(X, Y, x))) for x in xs]; hh = [f(hx, hy, x) for x in xs]; nr = [(lambda d: Vector((-d.y, d.x)).normalized())(c[min(i + 1, n)] - c[max(i - 1, 0)]) for i in range(n + 1)]; T_ = [7.4 * (1 - .55 * smooth(-122, -143, x) - .3 * smooth(122, 138, x)) for x in xs]; ac = np.concatenate([[0], np.cumsum([(c[i + 1] - c[i]).length for i in range(n)])]) - 145
    wall, white, roof = st(0xe9ecec, .45, .05, 5), st(0xf1f2ef, .4), st(0xdfe3e3, .5, .2)
    side = lambda s, o=0: [c[i] + nr[i] * s * (T_[i] + o) for i in range(n + 1)]
    for s in (-1, 1):
        P = side(s); R = [[(*P[i], z(i)) for i in range(n + 1)][::-s] for z in (lambda i: 0, lambda i: hh[i])]; skin(m, R, wall, u=list(ac[::-s]) if s > 0 else list(ac), closed=False, angle=50)
    for e in (0, n): a, b = c[e] - nr[e] * T_[e], c[e] + nr[e] * T_[e]; q = [(*a, 0), (*b, 0), (*b, hh[e]), (*a, hh[e])]; m.add((q if e else [q[1], q[0], q[3], q[2]], [(0, 1, 2, 3)]), white, solid=False)
    o, th = (1.5, 2.2) if L < 2 else (.0, .8); a, b = side(-1, o), side(1, o); R = [[(*a[i], hh[i] - .3), (*b[i], hh[i] - .3), (*b[i], hh[i] + th), (*a[i], hh[i] + th)] for i in range(n + 1)]; m.add(loft(R), white, angle=30, solid=True)  # the crest of the wave
    if L < 2:
        for x in np.linspace(-118, 118, 11):  # white blades between the bays
            i = int(np.argmin(abs(xs - x))); d = Vector((nr[i].y, -nr[i].x))
            for s in (-1, 1): p = c[i] + nr[i] * s * (T_[i] + .6); m.add(box((p.x, p.y, hh[i] / 2), (1.1, 2.6, hh[i]), math.atan2(d.y, d.x)), white, .12 if L == 0 else 0)
        if L == 0:
            for z in np.arange(7.4, 100, 3.7):  # balcony slabs follow the wave
                for s in (-1, 1):
                    P, Q = side(s, -.1), side(s, 1.0); run = []
                    for i in range(0, n + 1, 2):
                        if hh[i] > z + 2: run.append(i)
                    for i, j in zip(run, run[1:]): q = [(*P[i], z), (*P[j], z), (*Q[j], z), (*Q[i], z), (*Q[i], z + .9), (*Q[j], z + .9)]; m.add((q, [(3, 2, 1, 0), (2, 3, 4, 5)] if s < 0 else [(0, 1, 2, 3), (5, 4, 3, 2)]), white, angle=20, solid=False)
    i = int(np.argmin(abs(xs + 5))); p = c[i] + nr[i] * 10; prism(m, ell(7.5, 7.5, (20, 12, 6)[L], tuple(p)), 0, hh[i] + 7, st(0xb7c3c8, .25, .5, 7), white, angle=60)
    prism(m, [(-35, 1), (-21, -18), (-2, -26), (16, -24), (38, -27), (54, -27), (66, -21), (72, -14), (36, -8), (0, 2)], 0, 13, st(0xe9ecec, .5, 0, 5), ROOF, angle=20); prism(m, ell(17, 15, (24, 14, 8)[L], (-3, 20)), 0, 9, st(0xb7c3c8, .3, .4, 7), white, angle=60); prism(m, [(28, 10), (112, 14), (95, 0), (36, -4)][::-1], 0, 11, st(0xe9ecec, .5, 0, 5), ROOF)


ALL = dict(burj_khalifa=burj_khalifa, museum_future=museum_future, dubai_frame=dubai_frame, burj_al_arab=burj_al_arab, atlantis=atlantis, ain_dubai=ain_dubai, emirates_office=lambda m, L: emirates(m, L, 285, 312, 355, False), emirates_hotel=lambda m, L: emirates(m, L, 240, 264, 309, True), cayan=cayan, jumeirah_beach=jumeirah_beach)

if __name__ == '__main__':
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
    for i in ids or ALL:
        t0 = time.time(); reset(); n = []
        for L, name in enumerate(('near', 'mid', 'far')): m = Model(); ALL[i](m, L); _, t = to_object(name, m, 22, (40, 40, 64)[L], True, .9 if i == 'dubai_frame' else .5, True, 30); n.append(t)
        export(os.path.join(out, f'landmarks_{i}.glb')); print(f'[landmarks] {i:16s} near {n[0]:6d} mid {n[1]:5d} far {n[2]:5d}  {time.time() - t0:.1f}s', flush=True)
