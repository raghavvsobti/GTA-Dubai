"""The icons of Dubai, second build. The kit is in art/blender/landmarks.py and pipeline/blender/landmarks_city.py.

  python pipeline/blender/sights_icons.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far
  python pipeline/blender/sights_icons.py --look <png> <id> <level> "<az>,<el>,<dist>,<x>,<y>,<z>,<fov>" ...     quick pictures without the game

Plans come from OpenStreetMap (ODbL). sights_icons.json holds the tiers of the Burj Khalifa with their mapped heights. No photo is traced and no foreign model is used.
Facade kinds 100 to 109 are in src/render/models/sights/icons.ts: 100 Burj curtain wall with the light show (none where u is beyond 500), 101 light lines of the wheel, 102 sail fabric, 103 sail tower side,
104 beach hotel glass with white floor bands, 105 white wall with punched windows, 106 Atlantis rooms, 107 gold shell of the Frame, 108 white steel washed with light, 109 steel skin with script, 110 the lit entrance glass of the museum.
"""
import os, sys, time, json
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from landmarks_city import *
import sights_icons_ring as RING

DATA = json.load(open(os.path.splitext(os.path.abspath(__file__))[0] + '.json'))
V2 = lambda p: Vector((p[0], p[1]))


def strip(m, P, z0, z1, style, N=None, u0=0.0, z1b=None):
    """Upright strip along an open line, seen from its right hand side, with smooth normals N per point. z0 and z1 are numbers or one value per point."""
    n = len(P); z0 = z0 if hasattr(z0, '__len__') else [z0] * n; z1 = z1 if hasattr(z1, '__len__') else [z1] * n; u = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(P, P[1:])])]) + u0
    if N is None: N = normals(P)
    V = [(*p, z) for p, z in zip(P, z0)] + [(*p, z) for p, z in zip(P, z1)]; F = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    m.add((V, F), style, nrm=[(*q, 0) for q in N] * 2, uv=[[(u[i], z0[i]), (u[i + 1], z0[i + 1]), (u[i + 1], z1[i + 1]), (u[i], z1[i])] for i in range(n - 1)])


def normals(P, closed=False, limit=42):
    """Outward normals of a line that runs anticlockwise. Corners sharper than limit keep the normal of the edge that follows."""
    n = len(P); o = []; c = math.cos(math.radians(limit))
    e = [(lambda d: (d[1], -d[0]))((V2(P[(i + 1) % n]) - V2(P[i])).normalized()) for i in range(n if closed else n - 1)]
    for i in range(n):
        a, b = (e[i - 1], e[i % len(e)]) if closed else (e[max(i - 1, 0)], e[min(i, len(e) - 1)]); s = V2(a) + V2(b); o.append(tuple(s.normalized()) if a[0] * b[0] + a[1] * b[1] > c else b)
    return o


# ---------------------------------------------------------------- Burj Khalifa: 27 tiers in the mapped plan, 828 m
def burj(m, L):
    LED, WALL, fin_, dark, deck, rail = st(0xc9ced2, .30, .55, 100), st(0xc9ced2, .30, .55, 100), st(0xe4e8ea, .24, .85), st(0x33393d, .5, .5), st(0xa7a69f, .85), st(0xd7dbdd, .25, .85)
    cells = [(h, [(c[i], c[i + 1]) for i in range(0, len(c), 2)]) for h, c in DATA['burj_khalifa'] if h <= 710]; own = {}
    for i, (h, P) in enumerate(cells):
        for p, q in zip(P, P[1:] + P[:1]): own[p, q] = i
    other = lambda p, q: own.get((q, p), -1); mids = {}
    for i, (h, P) in enumerate(cells):  # one extra point per edge, on the curve through its neighbours; both cells get the same one
        n = len(P)
        for k in range(n):
            a, p, q, b = (P[(k + d) % n] for d in (-1, 0, 1, 2)); j = other(p, q); a = a if other(a, p) == j else None; b = b if other(q, b) == j else None; d1 = V2(q) - V2(p)
            if (d1.length < 1.6 if L == 0 else True): continue
            a = 2 * V2(p) - V2(q) if a is None or (V2(p) - V2(a)).angle(d1, 9) > .7 else V2(a); b = 2 * V2(q) - V2(p) if b is None or (V2(b) - V2(q)).angle(d1, 9) > .7 else V2(b); mids[frozenset((p, q))] = tuple((-a + 9 * V2(p) + 9 * V2(q) - b) / 16)
    plant = [(66, 76), (146, 156), (258, 268), (378, 388), (478, 488), (556, 566)]
    for i, (h, P) in enumerate(cells):
        n = len(P); pod = h == 15; jn = [other(P[k], P[(k + 1) % n]) for k in range(n)]; low = [0 if j < 0 else cells[j][0] for j in jn]; start = next((k for k in range(n) if jn[k] != jn[k - 1]), 0); cap = []; runs = []
        for d in range(n):
            k = (start + d) % n; p, q = P[k], P[(k + 1) % n]; mid = mids.get(frozenset((p, q))); seg = [p] + ([mid] if mid else []) + [q]; cap += seg[:-1]
            if low[k] < h:
                if runs and runs[-1][0] == jn[k] and runs[-1][1][-1] == p: runs[-1][1].extend(seg[1:])
                else: runs.append([jn[k], list(seg)])
        if L == 2: runs = [[j, [Q[0], *(Q[int(round(f * (len(Q) - 1)))] for f in ((.5,) if len(Q) > 4 else ())), Q[-1]]] for j, Q in runs]
        cap = cap[::2] if L == 2 and len(cap) > 9 else cap; m.add((at(cap, h), [tuple(range(len(cap)))]), deck, solid=False)
        for j, Q in runs:
            z0 = 0 if j < 0 else cells[j][0]; N = normals(Q); c = N[len(N) // 2]; style = LED if c[1] > -.3 and not pod else WALL
            if pod: style = st(0xc9ced2, .3, .5, 7)
            strip(m, Q, z0, h, style, N, 1000 if style is WALL else 0)
            if L == 2: continue
            if pod:  # podium: glass behind stone piers, a deep steel brim
                for z, hh, o in ((13.2, 1.8, 1.4), (6.8, .7, .5)): edge_(m, Q, N, z, hh, o, rail)
                for p, q in zip(Q, Q[1:]) if L == 0 else ():
                    d = V2(q) - V2(p); c = max(1, round(d.length / 4.4)); nn = (d.y, -d.x)
                    for k in range(c): fin(m, V2(p) + d * (k + .5) / c, nn, 0, 13.4, .9, .7, st(0xd8d1c2, .65), top=False)
                continue
            top = h + 1.5
            if L == 0:
                for p, nn in zip(Q, N): t = Vector((-nn[1], nn[0])) * .13; a = V2(p); V = [(*v, z) for z in (z0, top + (.9 if h < 600 else .2)) for v in (a - t, a + Vector(nn) * .42, a + t)]; m.add((V, [(0, 1, 4, 3), (1, 2, 5, 4)]), fin_, angle=60, solid=False)
                edge_(m, Q, N, h - .3, .7, .5, rail); edge_(m, Q, N, h + 1.3, .22, .34, rail)
            else: edge_(m, Q, N, h - .4, 1.5, .4, rail)
            for a, b in plant:  # plant floors: dark louvres behind stacked steel pipes
                if z0 <= a and b < h - 6:
                    off_ = [tuple(V2(p) + Vector(nn) * .06) for p, nn in zip(Q, N)]; strip(m, off_, a, b, dark, N)
                    if L == 0: [edge_(m, Q, N, z, 1.0, .62, rail, False) for z in np.arange(a + .4, b - .5, 2.4)]
    if L < 2:
        for x, y, a in ((31, -15, -28), (-31, -15, 208), (0, 34, 90)):  # canopies over the three entrances
            d = Vector((cos(DEG(a)), sin(DEG(a)))); c = Vector((x, y)) + d * 5; q = [tuple(c + d * p[0] + Vector((-d.y, d.x)) * p[1]) for p in ell(6.5, 8.5, 24 if L == 0 else 12)]; slab(m, q, 5.6, 6.2, rail); ledge(m, q, 5.3, .22, -.3, st(0xffe2b8, .4, 0, 11), False)
            for s in (-1, 1): p = c + d * 4 + Vector((-d.y, d.x)) * s * 4; m.add(cyl((*p, 0), (*p, 5.6), .22, n=8), rail, angle=60, solid=False)
    # spire: bundled pipes that end one after the other, then the pinnacle
    k = (16, 9, 5)[L]
    for (x, y), r, z in (((1.2, -2.4), 2.2, 760), ((-.8, 1.9), 2.3, 740), ((-3.1, -1.8), 2.2, 720), ((0, -.6), 3.1, 736)): m.add(lathe([(r, 690), (r, z - 1.2), (r * .7, z)], k, (x, y)), LED if L else fin_, angle=50, solid=False)
    m.add(lathe([(2.3, 730), (2.2, 768), (1.7, 770), (1.6, 790), (1.15, 792), (1.05, 808), (.7, 810), (.55, 822), (.12, 828)] if L < 2 else [(2.2, 730), (1.4, 790), (.3, 828)], k), fin_, angle=40, solid=False)
    if L == 0:
        for z in np.arange(700, 768, 6.8): m.add(lathe([(3.3 if z < 736 else 2.4, z), (3.6 if z < 736 else 2.7, z + .15), (3.6 if z < 736 else 2.7, z + .6), (3.3 if z < 736 else 2.4, z + .75)], k, (0, -.6) if z < 736 else (0, 0), False, False), rail, angle=40, solid=False)
    m.add(lathe([(.5, 826), (.75, 826.6), (.3, 827.4)], 6), RED, solid=False)


def edge_(m, Q, N, z, h, o, style, top=True):
    """A slab edge that stands out by o from an open line."""
    n = len(Q); O = [tuple(V2(p) + Vector(q) * o) for p, q in zip(Q, N)]; V = at(Q, z) + at(O, z) + at(O, z + h) + at(Q, z + h); m.add((V, [f for i in range(n - 1) for f in ((i + 1, i, n + i, n + i + 1)[::-1], (n + i, n + i + 1, 2 * n + i + 1, 2 * n + i), (2 * n + i, 2 * n + i + 1, 3 * n + i + 1, 3 * n + i))[:3 if top else 2]]), style, angle=40, solid=False)


# ---------------------------------------------------------------- Burj Al Arab, 321 m: two wings from the mast, the fabric sail between their ends, a white frame outside
def burj_al_arab_(m, L):
    A, H = DEG(202.6), DEG(22.6); O = Vector((63.7, 26.4)); T = lambda p, q, z: (O.x + p * cos(A) - q * sin(A), O.y + p * sin(A) + q * cos(A), z)  # p: from the mast to the sail, q: sideways
    white, side, sail, dark, deck = st(0xf1f2f0, .38, .1), st(0xeef0ef, .42, .1, 103), st(0xf4f3ee, .6, 0, 102), st(0x26333b, .1, .3, 7), st(0xc9c6bd, .8); lit = st(0xf1f2f0, .4, .1, 108)
    tab = lambda t: (lambda z: lerpt(t, z)); tip = tab([(0, 95), (30, 98), (60, 99.5), (90, 98.5), (122, 95.5), (165, 87), (203, 73), (214, 68)]); leg = tab([(0, 80), (30, 82.5), (63, 83), (95, 81.5), (122, 78.5), (145, 75), (165, 70), (185, 64), (203, 57), (225, 44), (245, 30), (260, 17), (272, 4)]); col = tab([(0, 21), (60, 18), (200, 13), (272, 8)])
    roof = lambda d: 200 + 10 * d / 70; TH = 12.5; W = lambda s, d, o=0.0: (d * cos(H) - o * sin(H), s * (d * sin(H) + o * cos(H)))  # along the wing, o: outwards
    n = (30, 14, 6)[L]; Z = [203 * i / (n - 1) for i in range(n)]
    for s in (-1, 1):
        # outer glass wall with its floor bands, then the rounded bedroom end that faces the sail side
        cols = (0, .5, 1) if L < 2 else (0, 1); R = [[T(*W(s, 6 + (tip(z) - 1.5 - 6) * c), min(z, roof(6 + (tip(z) - 7.5) * c))) for c in cols][::s] for z in Z]; u = [100 * c for c in cols]; skin(m, R, side, u=u[::s] if s > 0 else [-x for x in u[::-1]], closed=False, angle=40)
        e = [(-1.5, 0), (-.35, -1.2), (0, -3), (0, -TH + 2.4), (-1.2, -TH + .4), (-4.5, -TH)] if L < 2 else [(-1.5, 0), (0, -2), (0, -TH)]
        R = [[T(*W(s, tip(z) + a, o), min(z, roof(tip(z)))) for a, o in e][::s] for z in Z]; skin(m, R, side, closed=False, angle=50); zt = 203
        q = [T(*W(s, d, o), roof(d) - .3) for d, o in ((0, 0), (tip(zt), 0), (tip(zt), -TH), (0, -TH))][::s]; m.add((q, [(0, 1, 2, 3)]), deck, solid=False); ps = [T(*W(s, d, o), roof(d) + b) for b in (-1.2, 1.6) for d, o in ((4, .5), (tip(zt) + .5, .5), (tip(zt) + .5, -TH - .5))]; m.add((ps, [(0, 1, 4, 3)[::s], (1, 2, 5, 4)[::s]]), white, solid=False)
        # the white frame: a broad column along the mast and the bow, standing off the wall
        K = np.linspace(0, 272, (26, 12, 6)[L]); g = 5.0; w2 = lambda z: 4.6 - 2.0 * z / 272; t = 1.5
        def beam(f0, f1, zz, o0, o1, sty=white):  # flat box between two distances along the wing, from o0 to o1 off the wall
            m.add(loft([[T(*W(s, d, o), z) for d, o in ((f0(z), o0(z)), (f1(z), o0(z)), (f1(z), o1(z)), (f0(z), o1(z)))][::-s] for z in zz], True, True), sty, .0, angle=30, solid=False)
        oo = lambda z: g * (1 - .75 * max(0, z - 205) / 67); beam(lambda z: leg(z) - w2(z), lambda z: leg(z) + w2(z), K, lambda z: oo(z) - t, lambda z: oo(z) + t, lit); beam(lambda z: 1.0, col, np.linspace(0, 270, (8, 5, 3)[L]), lambda z: .5, lambda z: oo(z) + t - .4, lit)
        if L < 2: K2 = np.linspace(202, 262, 9 if L == 0 else 5); beam(lambda z: max(5, leg(z) - 17 * (1 - ((z - 202) / 62) ** 2) - 2.4), lambda z: max(8, leg(z) - 17 * (1 - ((z - 202) / 62) ** 2)), K2, lambda z: oo(z) - 1, lambda z: oo(z) + .8, lit)
        for a, b in ((60, 57), (122, 118), (191, 187)):  # storey-high trusses, a little lower at the mast
            V = [T(*W(s, d, o), z + h) for d, z in ((col(b) - 1, b), (leg(a), a)) for h in (-2.3, 2.3) for o in (1.0, oo(a) + .9)]; m.add((V, [f[::s] for f in ((1, 5, 7, 3), (2, 3, 7, 6), (0, 4, 5, 1))]), lit, solid=False)
            if L == 0:
                for d in np.arange(26, leg(a) - 6, 9.5): bar(m, T(*W(s, d, oo(a)), a - 2), T(*W(s, d, .2), a - 2), .45, white, 4)
        for z0, z1 in ((4, 56), (62, 117), (124, 186)):  # one lattice diagonal in each field, up towards the sail
            p0, p1 = (col(z0) + 1, z0), (leg(z1) - 5, z1); r = (.55, .7, 1.6)[L]
            for h in ((-2.4, 2.4) if L < 2 else (0,)): bar(m, T(*W(s, p0[0], oo(z0) - .6), p0[1] + h), T(*W(s, p1[0], oo(z1) - .6), p1[1] + h), r, white, 5 if L == 0 else 4)
            if L == 0:
                k = 11
                for i in range(k): f = lambda j: (p0[0] + (p1[0] - p0[0]) * j / k, p0[1] + (p1[1] - p0[1]) * j / k); a_, b_ = f(i), f(i + 1); sg = 1 if i % 2 else -1; bar(m, T(*W(s, a_[0], oo(z0) - .6), a_[1] - 2.4 * sg), T(*W(s, b_[0], oo(z0) - .6), b_[1] + 2.4 * sg), .32, white, 4)
        if L == 0:  # struts that hold the bow
            for z in (28, 90, 152): bar(m, T(*W(s, leg(z), oo(z))), T(*W(s, leg(z) + 5, .1), z - 5) if 0 else T(*W(s, leg(z) - 3, .1), z), .6, white, 6) if 0 else None
    # the sail: twelve taut fields, each bows out, with a tight seam between them
    seg = 12; sub = (6, 3, 1)[L]; nb = (21, 11, 5)[L]; R = []; vs = []; zs = [11 + (201 - 11) * i / (seg * sub) for i in range(seg * sub + 1)] if L < 2 else [11, 60, 110, 160, 201]
    for i, z in enumerate(zs):
        p1, q1 = W(1, tip(z) - 4, -TH + .1); f = (i % sub) / sub if L < 2 else 0; puff = 1.0 * (4 * f * (1 - f)) ** .8; belly = 10.5 * (q1 / 27) + puff; vs.append(i / sub if L < 2 else z / 16); R.append([T(p1 + belly * (1 - abs(2 * k / (nb - 1) - 1) ** 2.2), q1 * (2 * k / (nb - 1) - 1), z) for k in range(nb)])
    skin(m, R, sail, u=[(k / (nb - 1) - .5) * 50 for k in range(nb)], v=vs, closed=False, angle=50); top = R[-1]; m.add(([*top, T(*W(-1, tip(201) - 4, -TH), 201), T(tip(201) * .7, 0, 201), T(*W(1, tip(201) - 4, -TH), 201)][:len(top) + 3], [tuple(range(len(top) + 3))]), deck, solid=False)
    # glazed head of the atrium above the sail, lobby below it
    hd = [T(*W(1, 72, -TH), 0)[:2], T(*W(1, 40, -TH), 0)[:2], T(*W(-1, 40, -TH), 0)[:2], T(*W(-1, 72, -TH), 0)[:2]]; shell(m, ccw(hd), 198, 209, dark, white); lob = [T(p, q, 0)[:2] for p, q in ((80, -25), (97, -24), (104, -10), (105.5, 0), (104, 10), (97, 24), (80, 25))]; shell(m, ccw(lob), 0, 11.4, dark, white, angle=60)
    for z in ((203, 211, 1.6),) : w_ = [T(*W(1, 60, -2), 0)[:2], T(*W(-1, 60, -2), 0)[:2], T(8, -4, 0)[:2], T(8, 4, 0)[:2]]; shell(m, ccw(w_), 199, 207, dark, deck)
    # mast: a tall blade with two tubes and rungs, then the needle
    k = (14, 8, 4)[L]; c = T(-1.5, 0, 0)[:2]; m.add(lathe([(5.2, 0), (5.0, 180), (4.2, 262), (2.6, 274), (1.5, 280), (1.2, 300), (.25, 321)], k, c), lit, angle=50, solid=False)
    if L < 2:
        for s in (-1, 1): m.add(cyl(T(3.6, s * 3.0, 196), T(2.4, s * 1.5, 276), 1.0, .7, 8 if L == 0 else 5), white, angle=60, solid=False)
        [m.add(cyl(T(3.3, -2.6 + (z - 200) * .015, z), T(3.3, 2.6 - (z - 200) * .015, z), .4, n=5), white, angle=60, solid=False) for z in np.arange(206, 272, 7.0 if L == 0 else 16)]
    # restaurant: a winged deck across the mast, deep in the middle, slim at the ends
    sec = lambda q: (lambda e: [(-10.5 + 1.5 * e, 196.5), (-7 + 1 * e, 199.4), (7, 199.4), (10.5 - 1.5 * e, 196.5), (8.5 - 2 * e, 192.8 + 1.4 * e), (3, 178 + 15 * e), (-3, 178 + 15 * e), (-8.5 + 2 * e, 192.8 + 1.4 * e)])(min(1, abs(q) / 29) ** .75); qq = np.linspace(-29, 29, 13 if L == 0 else 7 if L == 1 else 3)
    m.add(loft([[T(p - 3, float(q), z) for p, z in sec(q)][::-1] for q in qq], True, True), white, angle=40, solid=True)
    if L < 2:
        for s in (-1, 1): pl = [T(p - 3, float(q), z)for q in qq for p, z in ((s * (10.62 - 1.5 * min(1, abs(q) / 29) ** .75), 196.3), (s * (7.6 - 1 * min(1, abs(q) / 29) ** .75), 199.0))]; k = len(qq); m.add((pl, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)[::-s] for i in range(k - 1)]), dark, solid=False)
    # helipad on its stalk, with the safety net around it
    c = T(76, 0, 0)[:2]; hz = 212.0; n = (36, 16, 8)[L]; m.add(lathe([(1.6, 201), (2.2, hz - 4.6), (6.5, hz - 2.4), (12.0, hz - .7), (12.2, hz)], n, c, False, False), white, angle=40, solid=False); m.add(lathe([(12.2, hz), (.01, hz + .02)], n, c, False, False), st(0x3d7a55, .85), solid=False)
    if L < 2:
        for r0, r1, z, sty in ((11.2, 10.8, .08, st(0xf2f2ee, .7)), (5.6, 5.2, .08, st(0xf2f2ee, .7))): m.add(lathe([(r0, hz + z), (r1, hz + z)], n, c, False, False), sty, solid=False)
        m.add(lathe([(12.2, hz - .3), (13.8, hz + .5), (13.9, hz + .75), (12.2, hz - .1)], n, c, False, False), white, angle=30, solid=False); m.add(lathe([(12.25, hz - .55), (12.4, hz - .4), (12.25, hz - .25)], n, c, False, False), st(0xcfe6ff, .3, 0, 11), solid=False)
        for s in (-1, 1): bar(m, (c[0], c[1], hz - 4), T(*W(s, 66, -3), 203), .9, white, 6); bar(m, T(83, s * 3, hz - 2.6), T(66, s * 9, 203), .55, white, 6)
        for x, y, w_, l_ in ((-2.1, 0, .7, 5.4), (2.1, 0, .7, 5.4), (0, 0, 3.6, .7)): m.add(([(c[0] + a, c[1] + b, hz + .1) for a, b in ((x - w_ / 2, y - l_ / 2), (x + w_ / 2, y - l_ / 2), (x + w_ / 2, y + l_ / 2), (x - w_ / 2, y + l_ / 2))], [(0, 1, 2, 3)]), st(0xf2f2ee, .7), solid=False)
    # plinth, entrance canopy and the two water steps in front of the door
    base = [T(p, q, 0)[:2] for p, q in ((-9, -8), (20, -20), (90, -46), (104, -38), (108, -20), (109.5, 0), (108, 20), (104, 38), (90, 46), (20, 20), (-9, 8))]; prism(m, base, -1, 1.1, st(0xd9d4c6, .7, 0, 12), st(0xcfc7b4, .85)); prism(m, scale(base, .985), 1.1, 5.4, st(0x5d6a70, .2, .3, 7) if L < 2 else white, deck)
    if L < 2:
        can = [T(p, q, 0)[:2] for p, q in ((100, -9), (112, -7), (114.5, 0), (112, 7), (100, 9))]; slab(m, can, 5.6, 6.4, white); ledge(m, off(can, -.6), 5.3, .25, -.3, st(0xffe2b8, .4, 0, 11), False)
        for s in (-1, 1): m.add(cyl(T(111, s * 5.6, 0), T(111, s * 5.6, 5.6), .3, n=10), white, angle=60, solid=False); f_ = [T(p, s * q, 0)[:2] for p, q in ((108.6, 12), (109.6, 13), (107.5, 24), (106.3, 23.5))]; slab(m, ccw(f_), 0, 1.0, st(0xd9d4c6, .6)); slab(m, ccw(off(ccw(f_), -.25)), 1.0, 1.05, st(0x3a8fa0, .06, .1), False)


# ---------------------------------------------------------------- Museum of the Future, 77 m: a ring that is thick in the north east and slim in the south west, on a planted hill
MUSEUM_UV = (320, 128)  # metres written into uv for once around the ring and once around the tube; icons.ts divides by the same numbers
ARCHES = {1: [(-13.0, 0), (-9.5, 3.4), (-5.5, 6.9), (-1.0, 9.2), (3.5, 10.1), (8.0, 9.6), (12.0, 7.6), (16.5, 4.4), (22.0, 0)],  # outline of the entrance towards the road, seen in KartaView 5178793 (May 2022), x and height
          -1: [(-34.0, 0), (-24.0, 4.0), (-14.5, 8.4), (-7.5, 11.0), (-2.5, 11.6), (1.2, 9.9), (2.6, 6.2), (3.8, 2.8), (6.2, 0)]}  # and of the one towards the forecourt, seen in Commons 178220739


def curve(P, n):  # n points on a smooth line through P, at even distances
    P = np.array(P, float); k = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); t = np.linspace(0, k[-1], 400); Q = np.stack([np.interp(t, k, P[:, i]) for i in range(P.shape[1])], 1)
    for _ in range(3): R = np.pad(Q, ((12, 12), (0, 0)), 'edge'); w = np.hanning(25); w /= w.sum(); R = np.stack([np.convolve(R[:, i], w, 'valid') for i in range(P.shape[1])], 1); R[0], R[-1] = Q[0], Q[-1]; Q = R
    k = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); t = np.linspace(0, k[-1], n); return np.stack([np.interp(t, k, Q[:, i]) for i in range(P.shape[1])], 1)


def museum(m, L):
    N, K = ((192, 80), (80, 32), (32, 14))[L]; G = RING.grid(N, K); nr = RING.normals(G); V = G.reshape(-1, 3); q = lambda i, j: i * (K + 1) + j
    F = [(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)) for i in range(N) for j in range(K)]; U = lambda i, j: (i / N * MUSEUM_UV[0], j / K * MUSEUM_UV[1]); f0 = F[N * K // 8]; a, b, c = (Vector(V[k]) for k in f0[:3]); flip = (b - a).cross(c - a).dot(Vector(nr.reshape(-1, 3)[f0[0]])) < 0
    uv = [(U(i, j), U(i, j + 1), U(i + 1, j + 1), U(i + 1, j)) for i in range(N) for j in range(K)]
    if flip: F, uv = [f[::-1] for f in F], [u[::-1] for u in uv]
    m.add(([tuple(p) for p in V], F), st(0xc9cdd0, .12, 1, 109), solid=False, uv=[list(u) for u in uv], nrm=[tuple(n) for n in nr.reshape(-1, 3)])
    # the hill: the mapped outline, steep sides, a flat back that carries the ring. Its edge rises over both entrances.
    P = [(-13.3, 20.7), (-65.5, 22.3), (-70.1, 20.6), (-72.8, 16.4), (-72.4, 11.5), (-69.4, 7.6), (-58.7, -1.7), (-46.7, -9.0), (-33.6, -14.0), (-17.2, -17.0), (26.7, -23.1), (46.2, -25.5), (54.6, -23.2), (61.2, -17.5), (64.6, -9.5), (64.2, -.7), (60.0, 7.0), (52.9, 12.1), (44.4, 13.7)]
    n = (168, 72, 24)[L]; P = resample(ccw(P), n); crest = lambda x: float(np.interp(x, [-73, -64, -54, -42, -28, 0, 26, 38, 47, 56, 65], [2.5, 6.5, 10, 13, 16, 18.4, 18.4, 16, 11.5, 6.5, 2.5])); mid = lambda x: float(np.interp(x, [-73, -45, 0, 45, 65], [14, 8, 1, -5, -8]))
    arch = lambda x, s: float(np.interp(x, [p[0] for p in ARCHES[s]], [p[1] for p in ARCHES[s]], 0, 0)); g, g2, g3 = lin(0x5f7440), lin(0x4c6134), lin(0x83904f); f = lambda a, b: .5 + .5 * sin(a * .47 + 1.3 * sin(b * .31)) * cos(b * .53 + .9 * sin(a * .23))
    steps = [0, .10, .22, .36, .52, .70, 1] if L < 2 else [0, .3, 1]; R = []
    if L == 0: steps = [0, .05, .11, .18, .26, .35, .46, .60, .78, 1]
    for k in steps:
        r = []
        for x, y in P:
            cx = min(max(x, -60), 52); cy = mid(cx); s = 1 if y > mid(x) else -1; a = arch(x, s) if -60 < x < 52 else 0; h = crest(x + (cx - x) * k); w = 1 - (1 - min(k / .62, 1)) ** 2.3; z = a + (max(h, a + .3) - a) * w; e = (.5 * f(x * 1.9 + k * 9, y * 1.7 + k * 31) if L == 0 and 0 < k < 1 else 0); r.append((x + (cx - x) * k, y + (cy - y) * k, z + e if k else a - (.3 if a < .05 else 0)))
        R.append(r)
    V, F = loft(R, False, False); m.add((V, F), st(0x54693a, .97), angle=80, solid=False, col=[mix(mix(g2, g, f(p[0] * 1.3, p[1] * 1.2 + p[2])), g3, .5 * f(p[1] * 2.3 + 4, p[0] * 1.7) * min(1, p[2] / 9)) for p in V])
    m.add(([(x, y, z - .02) for x, y, z in R[-1]], [tuple(range(n))]), st(0x54693a, .97), solid=False)
    # entrances: a white lip along the lawn, a white funnel, glass in thin black frames, a line of light under the lip
    white, glass, lit = st(0xecebe6, .42, 0, 17), st(0xb9c3c6, .2, .2, 110), st(0xffd9a0, .4, 0, 11); edge = lambda x, s: max((s * y for a, b in zip(P, P[1:] + P[:1]) for y in ([a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])] if (a[0] - x) * (b[0] - x) <= 0 and a[0] != b[0] else [])), default=16)
    for s, A in ARCHES.items():
        C = curve(A, (40, 18, 7)[L]); c = np.array([C[:, 0].mean(), 0]); y0 = [edge(x, s) for x, _ in C]; rows = []; prof = [(-.9, 1.03, .55), (.9, 1.03, .55), (1.0, 1.0, 0), (.4, .985, -.15), (-5.2, .80, -.6)] if L < 2 else [(-.9, 1.03, .55), (.9, 1.0, 0), (-5.2, .80, -.6)]
        for d, k, up in prof: rows.append([(c[0] + (x - c[0]) * k, s * (y + d), max(z * (k if k < 1 else 1) + up * min(1, z / 1.5), 0)) for (x, z), y in zip(C, y0)])
        V = [p for r in rows for p in r]; w = len(C); F = [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(len(rows) - 1) for j in range(w - 1)]; F = F if s > 0 else [q[::-1] for q in F]; m.add((V, F), white, angle=50, solid=False); back = rows[-1]
        V = [(x, y, 0) for x, y, _ in back] + list(back); F = [(j, j + 1, w + j + 1, w + j)[::-s] for j in range(w - 1)]; m.add((V, F), glass, solid=False, uv=[[(V[k][0], V[k][2]) for k in q] for q in F])
        if L < 2:
            line = [(x, y - s * .25, z - .10) for x, y, z in rows[3]]; V = line + [(x, y - s * .22, z - .02) for x, y, z in line]; m.add((V, [(j, j + 1, w + j + 1, w + j)[::s] for j in range(w - 1)]), lit, solid=False)
            m.add(([(x, s * (y + d), .06) for d in (-5.2, 1.0) for (x, _), y in zip(C, y0)], [(j, j + 1, w + j + 1, w + j)[::-s] for j in range(w - 1)]), st(0xd6d3cb, .5), solid=False)
        if L == 0:  # revolving door
            x = (6.0, -1.8)[s < 0]; y = s * (edge(x, s) - 3.6); V, F = lathe([(1.9, 0), (1.9, 3.2)], 20, (x, y), False, False); m.add((V, F), st(0xb9c3c6, .15, .2, 110), angle=60, solid=False, uv=[[(1.45 + .75 * (V[k][0] - x), V[k][2]) for k in q] for q in F]); m.add(lathe([(1.95, 3.2), (2.05, 3.25), (2.05, 3.6), (.01, 3.62)], 20, (x, y), False, False), st(0xc9ccce, .25, .9), angle=40, solid=False)
    if L < 2:  # the paved forecourt with its curved white lines and the pool, outline as PAVED in src/render/streetLayout.ts
        ring_ = lambda cx, cy, a, b, z, n=36, w=0: [(cx + (a - w) * cos(2 * pi * i / n), cy + (b - w) * sin(2 * pi * i / n), z) for i in range(n)]
        Q = [(-70, 3), (-50, -12), (-15, -20), (28, -26), (30, -42), (12, -60), (-18, -70), (-48, -62), (-70, -38)]; Q = ccw(Q); m.add(([(x, y, .05) for x, y in Q], [tuple(range(len(Q)))]), st(0xbdb6a8, .7), solid=False)
        for a in (13, 17, 25): V = ring_(-18, -46, a * 1.25, a * .8, .07) + ring_(-18, -46, a * 1.25, a * .8, .07, w=.3); m.add((V, [(i, (i + 1) % 36, 36 + (i + 1) % 36, 36 + i) for i in range(36)]), st(0xe9e6de, .6), solid=False)
        m.add((ring_(-18, -46, 11, 6.5, .08), [tuple(range(36))]), st(0x12181c, .05, .1), solid=False)
    if L == 0:  # shrubs that break the outline of the hill
        r = np.random.default_rng(5); B = lathe([(.02, -.5), (.75, -.25), (1, .25), (.7, .75), (.02, 1)], 6, (0, 0), False, False)
        for _ in range(138):
            i = int(r.integers(n)); k = float(r.choice(steps[3:8])) + float(r.uniform(-.03, .03)); x, y = P[i]; cx = min(max(x, -60), 52); cy = mid(cx); px, py = x + (cx - x) * k, y + (cy - y) * k; j = min(range(len(steps)), key=lambda t: abs(steps[t] - k)); z = R[j][i][2]; h = float(r.uniform(.5, 1.15))
            if np.linalg.norm(G[:, :, :2] - np.array([px, py]), axis=2).min() < 2 and z > 13: continue
            m.add(([(px + a * h * 1.3, py + b * h * 1.3, z + c * h - .1) for a, b, c in B[0]], B[1]), st([0x5d7340, 0x6d7f45, 0x4b6236, 0x7b8a55][int(r.integers(4))], .95), angle=80, solid=False)


def resample(P, n):
    """n points at even distances along a closed line."""
    Q = np.array(P + P[:1], float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); t = np.linspace(0, s[-1], n, endpoint=False); return [(float(np.interp(a, s, Q[:, 0])), float(np.interp(a, s, Q[:, 1]))) for a in t]


# ---------------------------------------------------------------- Dubai Frame, 150 m: two legs of 18 m, a bridge of 10 m, rings cut into gold sheets
def frame(m, L):
    gold, plain, glass, dark = st(0xf0cd80, .36, .55, 107), st(0xf3d592, .32, .55), st(0xb08a45, .2, .6, 7), st(0x4a4032, .5, .3); X, x, H, B, y0, y1 = 46.2, 28.2, 150.0, 10.0, -7.4, 7.6; hb = 13.0
    def face(a0, a1, z0, z1, y, d, sty):  # upright sheet, d 1 looks to -y
        f = [(a0, y, z0), (a1, y, z0), (a1, y, z1), (a0, y, z1)][::d]; m.add((f, [(0, 1, 2, 3)]), sty, solid=False, uv=[[(p[0], p[2]) for p in f]])
    def side(a, z0, z1, d, sty):  # sheet across the depth, d 1 looks to +x
        f = [(a, y0, z0), (a, y1, z0), (a, y1, z1), (a, y0, z1)][::d]; m.add((f, [(0, 1, 2, 3)]), sty, solid=False, uv=[[(p[1], p[2]) for p in f]])
    for y, d in ((y0, 1), (y1, -1)):
        for s in (-1, 1): face(*sorted((s * x, s * X)), 0, H, y, d, gold)
        face(-x, x, H - hb, H, y, d, gold)
    side(X, 0, H, 1, gold); side(-X, 0, H, -1, gold); side(x, 0, H - hb, -1, gold); side(-x, 0, H - hb, 1, gold)
    m.add(([(-x, y0, H - hb), (-x, y1, H - hb), (x, y1, H - hb), (x, y0, H - hb)], [(0, 1, 2, 3)]), plain, solid=False); m.add(([(-X, y0, H - .6), (X, y0, H - .6), (X, y1, H - .6), (-X, y1, H - .6)], [(0, 1, 2, 3)]), dark, solid=False)
    # raised borders along both edges, flat bars that cast a line of shadow
    for y, d in ((y0, -1), (y1, 1)):
        o = .7; t = 1.7 if L < 2 else 2.4
        def rim(a0, a1, z0, z1): V, F = box(((a0 + a1) / 2, y + d * o / 2, (z0 + z1) / 2), (a1 - a0, o, z1 - z0)); m.add((V, F), plain, solid=False)
        for s in (-1, 1): rim(*sorted((s * X, s * (X - t))), 0, H); rim(*sorted((s * x, s * (x + t))), B, H - hb + t)
        rim(-X + t, X - t, H - t, H); rim(-x, x, H - hb, H - hb + t)
        if L < 2:  # glazed strip up the lifts, sky deck windows
            for s in (-1, 1):
                c = s * (x + X) / 2; face(c - 1.7, c + 1.7, B, H - hb, y + d * .12, -d, glass)
                for k in (-1, 1): rim(c + k * 1.9 - .22, c + k * 1.9 + .22, B, H - hb)
            face(-X + 3, X - 3, H - 8.6, H - 4.2, y + d * .16, -d, glass); rim(-X + 3, X - 3, H - 9.0, H - 8.6); rim(-X + 3, X - 3, H - 4.2, H - 3.8)
            if L == 0: [rim(a - .1, a + .1, H - 8.6, H - 4.2) for a in np.arange(-X + 6, X - 4, 3.6)]
    # museum hall between the legs, with the entrance in front
    shell(m, [(-x, y0 + .4), (x, y0 + .4), (x, y1 - .4), (-x, y1 - .4)], 0, B - 1, glass, st(0xb7b2a6, .8)); ledge(m, [(-x, y0 + .4), (x, y0 + .4), (x, y1 - .4), (-x, y1 - .4)], B - 1.6, 1.7, .5, plain); prism(m, [(-5.4, -11.2), (5.4, -11.2), (5.4, -7), (-5.4, -7)], 0, 5, glass, plain)
    if L < 2:
        slab(m, [(-7, -13.2), (7, -13.2), (7, -7), (-7, -7)], 5, 5.6, plain); ledge(m, [(-6.6, -12.8), (6.6, -12.8), (6.6, -7), (-6.6, -7)], 4.75, .22, -.2, st(0xffdf9a, .4, 0, 11), False)
        fins(m, [(-x, y0 + .4), (x, y0 + .4)], 3.5, 0, B - 1.6, .5, .3, plain); fins(m, [(x, y1 - .4), (-x, y1 - .4)], 3.5, 0, B - 1.6, .5, .3, plain)
        for s in (-1, 1):  # dark plinth of the legs
            for y, d in ((y0, -1), (y1, 1)): m.add(box((s * (x + X) / 2, y + d * .5, .6), (X - x + 1.2, 1.2, 1.2)), dark, solid=False)
    for s in (-1, 1): m.add(lathe([(.35, H - .6), (.35, H - .1), (.05, H)], 6, (s * (X - 2), 0)), st(0xff3020, .4, 0, 11), solid=False)


# ---------------------------------------------------------------- Atlantis The Palm, 90 m
def atlantis_(m, L):
    pink, plain, trim, roof, cream, copper, teal = st(0xe3a98a, .8, 0, 106), st(0xe3a98a, .8, 0, 17), st(0xf0c4a6, .75, 0, 17), st(0xb98a70, .85), st(0xf6e2c8, .7, 0, 17), st(0x6f8f7c, .5, .35, 17), st(0x5b8f86, .2, .4, 7); cx, F5 = 4.0, 3.45
    def rect(a, b, c, d): return [(a, c), (b, c), (b, d), (a, d)]
    def body(P, z1, arc=True):  # rooms, cornices and a parapet
        shell(m, P, 0, z1, pink, roof)
        if L < 2: ledge(m, P, z1 - .2, 1.6, .9, trim); ledge(m, P, 8.3, 1.0, .7, trim)
        if L == 0: ledge(m, off(P, -2.2), z1 + .4, 2.2, 0, plain); [ledge(m, P, z, .5, .45, trim) for z in (z1 - 4.6, z1 * .55)]
    def turret(x, y, z0, r, top):  # square lantern, bell of green copper and a finial
        n = (12, 8, 3)[L]; h = top - z0
        if L < 2:
            shell(m, [(x + a * r * 1.05, y + b * r * 1.05) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], z0, z0 + h * .34, plain, trim); ledge(m, [(x + a * r * 1.05, y + b * r * 1.05) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], z0 + h * .30, h * .06, r * .16, trim)
            if L == 0:
                for a, b in ((0, -1), (1, 0), (0, 1), (-1, 0)): c = Vector((x + a * r * 1.07, y + b * r * 1.07)); t = Vector((-b, a)) * r * .42; m.add(([(*(c - t), z0 + .4), (*(c + t), z0 + .4), (*(c + t), z0 + h * .19), (*c, z0 + h * .27), (*(c - t), z0 + h * .19)], [(0, 1, 2, 3, 4)]), st(0x3a2b22, .6), solid=False)
        z = z0 + h * (.36 if L < 2 else 0); k = top - z; m.add(lathe([(r * 1.12, z), (r * 1.12, z + k * .05), (r * .98, z + k * .10), (r * .94, z + k * .24), (r * .72, z + k * .40), (r * .34, z + k * .52), (r * .16, z + k * .62), (r * .26, z + k * .70), (r * .10, z + k * .78), (.05, top)] if L == 0 else [(r * 1.1, z), (r * .9, z + k * .3), (r * .2, z + k * .6), (.05, top)], n, (x, y)), copper, angle=50, solid=False)
    def pylon(x, y0, y1, w, z1, rel=True):
        P = rect(x - w, x + w, y0, y1); shell(m, P, 0, z1, plain, roof)
        if L < 2: ledge(m, P, z1 - 1.2, 2.0, .9, trim); ledge(m, P, z1 - 6.5, .8, .5, trim); ledge(m, P, 8.3, 1.0, .7, trim)
        if L == 0 and rel:  # a ladder of diamonds in relief on both faces
            for y, d in ((y0, -1), (y1, 1)):
                for z in np.arange(13, z1 - 10, 5.6):
                    for r in (2.6, 1.5): o = [(x + a * r * .92, z + b * r) for a, b in ((-1, 0), (0, -1), (1, 0), (0, 1))]; q = [(x + a * (r - .42) * .92, z + b * (r - .42)) for a, b in ((-1, 0), (0, -1), (1, 0), (0, 1))]; m.add(([(a, y + d * .28, b) for a, b in o + q], [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k)[::-d] for k in range(4)]), cream, solid=False)
                for s in (-1, 1): m.add(box((x + s * (w - 1.0), y + d * .15, z1 / 2), (.7, .5, z1 - 16)), trim, solid=False)
    # gate: two tall pylons and between them a wall with an ogee eye, high above the domed lobby
    hw, ya, yb, top = 18.0, -7.5, 16.5, 71.0; eye = [(0, 24.0), (6, 24.4), (10.0, 26.6), (12.6, 30.5), (13.8, 35.5), (13.4, 41), (11.4, 46.5), (8.2, 51.5), (4.6, 56), (1.8, 59.6), (0, 62.5)]; eye = eye if L < 2 else [eye[i] for i in (0, 2, 4, 6, 8, 10)]
    big = [(a * 1.22 + (0 if a else 0), 24 + (b - 24) * 1.10 - (1.6 if b < 30 else 0) + .0) for a, b in eye]; n = len(eye)
    for y, d in ((ya, 1), (yb, -1)):
        yi = y + d * 5.0
        for s in (-1, 1):
            for (a, b), (c, e) in zip(big, big[1:]): f = [(cx + s * a, y, b), (cx + s * hw, y, b), (cx + s * hw, y, e), (cx + s * c, y, e)][::d * s]; m.add((f, [(0, 1, 2, 3)]), plain, solid=False, uv=[[(p[0], p[2]) for p in f]])
            R = [[(cx + s * a, y, b) for a, b in big], [(cx + s * a, yi, b) for a, b in eye]][::d * s]; V = R[0] + R[1]; m.add((V, [(i, i + 1, n + i + 1, n + i)[::-1] for i in range(n - 1)]), cream, angle=50, solid=False)
            if L < 2:  # moulding around the eye
                w2 = [(a * 1.10 + (.0 if a == 0 else .3), b + (1.3 if b > 40 else -1.0 if b < 28 else 0)) for a, b in big]; V = [(cx + s * a, y - d * .7, b) for a, b in big] + [(cx + s * a, y - d * .7, b) for a, b in w2] + [(cx + s * a, y, b) for a, b in w2]; m.add((V, [q[::-d * s] for i in range(n - 1) for q in ((i, i + 1, n + i + 1, n + i), (n + i, n + i + 1, 2 * n + i + 1, 2 * n + i))]), trim, solid=False)
        for z0, z1 in ((0, big[0][1]), (big[-1][1], top)): f = [(cx - hw, y, z0), (cx + hw, y, z0), (cx + hw, y, z1), (cx - hw, y, z1)][::d]; m.add((f, [(0, 1, 2, 3)]), plain, solid=False, uv=[[(p[0], p[2]) for p in f]])
    for s in (-1, 1): m.add(([(cx + s * a, y, b) for y in (ya + 5, yb - 5) for a, b in eye], [(i, i + 1, n + i + 1, n + i)[::s] for i in range(n - 1)]), cream, angle=50, solid=False)
    G = rect(cx - hw, cx + hw, ya, yb); m.add((at(G, top), [(0, 1, 2, 3)]), roof, solid=False)
    if L < 2:
        ledge(m, G, top - 3.6, 1.0, 1.4, trim); ledge(m, G, top - .4, 1.6, 1.2, trim); k = (16, 8)[L]
        for y in (ya + 4, yb - 4): m.add(lathe([(4.4, top), (4.4, top + 3.6), (4.9, top + 3.8), (4.4, top + 4.6), (3.6, top + 6.4), (1.6, top + 7.8), (.5, top + 8.4), (.05, top + 10.6)], k, (cx, y)), copper, angle=45, solid=False)
        if L == 0:  # arcade below the roof of the gate
            for y, d in ((ya, -1), (yb, 1)):
                for i in range(9): x = cx - 14 + i * 3.5; m.add(([(x - 1.1, y + d * .1, top - 2.2), (x + 1.1, y + d * .1, top - 2.2), (x + 1.1, y + d * .1, top - 1.0), (x, y + d * .1, top - .5), (x - 1.1, y + d * .1, top - 1.0)][::-d], [(0, 1, 2, 3, 4)]), st(0xffc98a, .5, 0, 11), solid=False)
    for s in (-1, 1): x = cx + s * (hw + 6.3); pylon(x, -11.5, 20.5, 6.6, 76.0); [turret(x, y, 76.8, 3.9, 90.2 if y < 5 else 89.0) for y in (-6.0, 15.0)]
    # room wings, end pylons and the four arms that turn outwards
    for x0, x1, e in ((-73, cx - hw - 12.5, -78), (cx + hw + 12.5, 81, 87)):
        body(rect(x0, x1, -8, 17), 55.2); pylon(e, -11, 20, 6, 63.0); [turret(e, y, 63.8, 3.2, 75.5) for y in (-6.5, 15.5)]
    arms = [[(-80.6, 18.7), (-102.0, 57.6), (-123.1, 44.2), (-106.1, 14.4)], [(-105.7, -7.7), (-128.4, -48), (-110.5, -63), (-75.8, -8.0)], [(110.7, 1.5), (136.3, 44.1), (115.4, 57.6), (91.0, 17.5)], [(88.7, -10.7), (95.9, -23.3), (126.6, -29.1), (110.7, 1.5)]]
    for i, (a, b, c, d) in enumerate(arms):
        q = lambda t: (tuple(V2(a).lerp(V2(b), t)), tuple(V2(d).lerp(V2(c), t))); p0, p1, p2 = q(0), q(.56), q(1); lo = 38.0 if i != 3 else 45.0
        if i == 3: body(ccw([p0[0], p2[0], p2[1], p0[1]]), 45.0)
        else: body(ccw([p0[0], p1[0], p1[1], p0[1]]), 48.3); body(ccw([p1[0], p2[0], p2[1], p1[1]]), lo)
        for w in p2: v = V2(w).lerp((V2(p2[0]) + V2(p2[1])) / 2, .22); v = v.lerp((V2(p1[0]) + V2(p1[1])) / 2, .10); P = [(v.x + x, v.y + y) for x, y in ((-4, -4), (4, -4), (4, 4), (-4, 4))]; shell(m, P, 0, lo + 4, plain, roof); L < 2 and ledge(m, P, lo + 3.4, 1.2, .7, trim); turret(v.x, v.y, lo + 4.6, 2.5, lo + 14)
        if i != 3: v = (V2(p1[0]) + V2(p1[1])) / 2; turret(v.x, v.y, 48.3, 3.0, 60)
    hall = rect(-106, 111, -7.5, 14.5); body([(-106, -7.5), (-83, -7.8), (-83, 17), (-106, 14.4)], 48.3); body([(92, -10), (110.7, 1.5), (92, 17)], 48.3)
    # lobby under the eye: a drum with tall green windows and a copper dome, facing the sea; arcade of the ground floors
    n = (28, 14, 8)[L]; c = (cx, 13.0); shell(m, ell(11.5, 11.5, n, c), 0, 13.5, teal, trim, angle=50); m.add(lathe([(12.2, 13.0), (12.2, 14.6), (11, 15.2), (10.6, 17.2), (8.6, 20.0), (5.2, 22.0), (2.0, 22.9), (1.6, 24.6), (.05, 27)], n, c), copper, angle=50, solid=False)
    if L < 2: fins(m, ell(11.5, 11.5, n, c), 5.16, 0, 13.2, .7, .9, trim)
    if L == 0:
        for y, d in ((-8.0, -1), (17.0, 1)):
            for x in np.arange(-70, 80, 5.6):
                if abs(x - cx) < 32: continue
                a = [(x - 1.8, 0), (x + 1.8, 0), (x + 1.8, 4.6)] + [(x + 1.8 * cos(t), 4.6 + 1.9 * sin(t)) for t in (pi * .25, pi * .5, pi * .75)] + [(x - 1.8, 4.6)]; o = [(x + (p - x) * 1.22, z * 1.07) for p, z in a[2:]]; m.add(([(p, y + d * .16, z) for p, z in a][::-d], [tuple(range(len(a)))]), teal, solid=False, uv=[[(p, z) for p, z in a][::-d]]); k = len(o); m.add(([(p, y + d * .4, z) for p, z in a[2:]] + [(p, y + d * .4, z) for p, z in o], [(j, j + 1, k + j + 1, k + j)[::d] for j in range(k - 1)]), trim, solid=False)
    # entrance side: covered walk and a porte cochere over the drive, 6 m clear
    shell(m, rect(-.8, 8.9, -41, -9), 0, 7.0, plain, roof); R = [(-11.3, -65.8), (-6.4, -70.8), (-3.7, -68.3), (10.6, -68.5), (13.4, -71.1), (19.3, -65.7), (16.9, -63.0), (16.8, -47.5), (20.8, -43.9), (15.3, -37.5), (11.1, -41.3), (-3.3, -41.5), (-7.0, -37.8), (-12.5, -43.4), (-9.1, -47.2), (-8.8, -63.3)]; R = ccw(R)
    slab(m, R, 6.2, 8.0, plain); m.add(lathe([(7.5, 8.0), (7.5, 10), (7, 10.6), (5.6, 13), (2.6, 14.8), (.6, 15.4), (.05, 18)], n, (cx, -55)), copper, angle=50, solid=False)
    if L < 2:
        ledge(m, R, 7.4, 1.2, .6, trim); ledge(m, off(R, -.5), 6.0, .2, -.3, st(0xffd9a0, .4, 0, 11), False)
        for x, y in ((-8.6, -66.6), (-6.6, -68.4), (13.4, -68.6), (16.6, -66.0), (-9.6, -43.4), (-7.0, -40.6), (15.3, -40.4), (18.0, -43.8), (-7.6, -50), (15.5, -50)): m.add(lathe([(.9, 0), (.9, .8), (.6, 1.0), (.55, 5.4), (.95, 6.2)], (12, 6)[L], (x, y)), cream, angle=45, solid=False)


# ---------------------------------------------------------------- Ain Dubai, 250 m: rim on 192 cables, 48 cabins, four legs
def ain(m, L):
    white, steel, cable, led, glass = st(0xeef0f0, .35, .25, 108), st(0xe4e7e8, .4, .3), st(0x9aa2a6, .35, .7), st(0xc4d4dc, .4, .1, 101), st(0x4d5a62, .1, .3, 7); C, R0, R1 = 128.6, 103.0, 111.0; n = (96, 48, 20)[L]; W = 4.4
    P = lambda r, i, y: (r * sin(2 * pi * i / n), y, C + r * cos(2 * pi * i / n))
    def hoop(r, y, w, h, s, uv=None):  # rectangular box rail round the wheel
        pr = [(-w, -h), (w, -h), (w, h), (-w, h)]; V = [(lambda a: ((r + b) * sin(a), y + q, C + (r + b) * cos(a)))(2 * pi * i / n) for i in range(n) for q, b in pr]; F = [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) % n * 4 + (j + 1) % 4, (i + 1) % n * 4 + j) for i in range(n) for j in range(4)]; m.add((V, F), s, angle=30, solid=False, uv=uv and [uv(i) for i in range(n) for j in range(4)])
    for y in (-W, W): hoop(R1, y, .75 if L < 2 else 1.6, 1.15, steel)
    hoop(R0, 0, 1.1 if L < 2 else 2, 1.3, steel); hoop(R1 + 1.25, 0, .5 if L < 2 else 1.4, .16, led, lambda i: [(112, i)] * 4)
    for i in range(n) if L < 2 else ():
        bar(m, P(R1, i, -W), P(R1, i, W), .45, steel, 4)
        for s in (-1, 1): bar(m, P(R1, i, s * W), P(R0, i + .5, 0), .42, steel, 4 if L == 0 else 3); bar(m, P(R0, i + .5, 0), P(R1, i + 1, s * W), .42, steel, 4 if L == 0 else 3)
        if L == 0: bar(m, P(R1, i, -W * (1 if i % 2 else -1)), P(R1, i + 1, W * (1 if i % 2 else -1)), .28, steel, 3)
    c = (192, 64, 24)[L]
    for i in range(c):  # cables, each with a line of light
        a = 2 * pi * i / c; s = 1 if i % 2 else -1; d = Vector((sin(a), 0, cos(a))); p, q = Vector((0, s * 12.5, C)) + d * 5.0, Vector((0, 0, C)) + d * R0; t = Vector((cos(a), 0, -sin(a))) * (.15, .22, .5)[L]; e = (q - p).cross(t).normalized() * t.length
        for k, sty in ((t, led),) if L else ((t, led), (e, cable)):
            f = [p - k, p + k, q + k, q - k]; m.add(([tuple(v) for v in f] * 2, [(0, 1, 2, 3), (7, 6, 5, 4)]), sty, solid=False, uv=[[(5, i), (5, i), (R0, i), (R0, i)], [(R0, i), (R0, i), (5, i), (5, i)]])
    k = (32, 14, 8)[L]; m.add(tube([(0, y, C) for y in (-21, -20.4, -15.6, -15.5, -11, -10.9, 10.9, 11, 15.5, 15.6, 20.4, 21)] if L < 2 else [(0, -21, C), (0, 21, C)], [3.2, 4.2, 4.2, 6.4, 6.4, 3.6, 3.6, 6.4, 6.4, 4.2, 4.2, 3.2] if L < 2 else 4.6, k), white, angle=40, solid=False)
    for x, y in ((-35, 39), (36, 39), (-35, -36), (36, -37)):  # legs: slim at the ground, thick in the middle, closed at the hub
        s = 1 if y > 0 else -1; a, b = Vector((x, y, 0)), Vector((x * .05, s * 17.6, C)); tt = (0, .06, .25, .5, .78, .95, 1) if L < 2 else (0, .5, 1); rr = [lerpt([(0, 2.6), (.06, 3.0), (.3, 3.9), (.6, 3.9), (.9, 3.2), (1, 2.9)], t) for t in tt]; m.add(tube([tuple(a.lerp(b, t)) for t in tt], rr, (20, 10, 5)[L], False, True), white, angle=50, solid=False)
        if L < 2: m.add(lathe([(6.2, 0), (6.2, 1.2), (4.4, 2.2), (3.6, 4.4), (2.9, 4.6)], (20, 10)[L], (x, y)), steel, angle=40, solid=False)
    if L < 2:
        for s in (-1, 1): m.add(lathe([(4.6, 0)], 3), steel) if 0 else bar(m, (-2.0, s * 17.8, C - 7.5), (2.0, s * 17.8, C - 7.5), 1.2, white, 8, cap=True)
    v = (14, 8, 4)[L]
    for i in range(48 if L < 2 else 24):  # cabins on the outer rim, always level
        a = 2 * pi * i / (48 if L < 2 else 24); x, z = (R1 + 6.4) * sin(a), C + (R1 + 6.4) * cos(a)
        if L == 2: m.add(box((x, 0, z), (4.6, 7.4, 4.4)), st(0xdfe6ea, .2, .3), solid=False); continue
        E_ = lambda r, h: [(x + r * 2.3 * cos(2 * pi * j / v), r * 3.9 * sin(2 * pi * j / v), z + h) for j in range(v)]
        m.add(loft([E_(.50, -2.45), E_(.86, -1.9), E_(.98, -1.15)] if L == 0 else [E_(.6, -2.4), E_(.98, -1.15)], True, False), steel, angle=60, solid=False); skin(m, [E_(.98, -1.15), E_(1, .2), E_(.93, 1.35)] if L == 0 else [E_(.98, -1.15), E_(.93, 1.35)], glass, angle=70); m.add(loft([E_(.93, 1.35), E_(.70, 1.95), E_(.35, 2.2)] if L == 0 else [E_(.93, 1.35), E_(.4, 2.2)], False, True), steel, angle=60, solid=False)
        if L == 0: o = [(x + r * 2.38 * cos(2 * pi * j / v), r * 3.98 * sin(2 * pi * j / v), z + h) for h, r in ((-1.25, 1), (-1.0, 1)) for j in range(v)]; m.add((o, [(j, (j + 1) % v, v + (j + 1) % v, v + j) for j in range(v)]), st(0xdff0ff, .3, 0, 11), solid=False); [bar(m, P(R1 + .6, i * n / 48, s * W), (x * 1.0, s * 3.0, z), .34, steel, 4) for s in (-1, 1)]
        elif L == 1: bar(m, P(R1, i * n / 48, 0), (x, 0, z), .6, steel, 3)
    # boarding deck below the lowest cabin, clear of it by a metre
    if L < 2:
        deck = [(-58, -22), (50, -22), (60, -10), (60, 10), (50, 22), (-58, 22), (-64, 0)]; prism(m, deck, 0, 1.2, st(0xd9d6cc, .7, 0, 12), st(0xc9c4b6, .85))
        for s in (-1, 1):  # station: folded white shells on both sides of the rim, glass between them
            f = lambda P: [(x, s * y, z) for x, y, z in P]; V = f([(-52, 6.5, 1), (10, 6.5, 1), (4, 6.5, 9), (-20, 6.5, 13), (-44, 6.5, 25), (-56, 6.5, 14), (-50, 19, 1), (14, 17, 1), (2, 13, 8), (-22, 14, 11), (-46, 12, 21)]); F = [(0, 1, 2, 3, 4, 5)[::-1], (6, 7, 8, 9, 10), (1, 7, 8, 2)[::-1], (2, 8, 9, 3)[::-1], (3, 9, 10, 4)[::-1], (4, 10, 5)[::-1], (5, 10, 6, 0)[::-1]]; m.add((V, F), white, angle=10, solid=True)
            q = ccw([(16, s * 7), (48, s * 7), (44, s * 17), (18, s * 17)]); shell(m, q, 1, 5.6, glass); slab(m, off(q, 1.0), 5.6, 6.4, steel)


def rect_(x, y, a, b): return [(x - a, y - b), (x + a, y - b), (x + a, y + b), (x - a, y + b)]


# ---------------------------------------------------------------- Jumeirah Beach Hotel, 104 m: a wave that rises from the ground in the east, breaks at the lift core and runs out in steps
def beach(m, L):
    glass, white, punch, steel, roof, dark = st(0xeef0f0, .5, .05, 104), st(0xf0f1ef, .55), st(0xf0f0ec, .7, 0, 105), st(0xc9cfd3, .28, .85), st(0xb9b6ad, .85), st(0x2a3a48, .12, .4, 7); FL = 3.72
    sea = [(-144.2, 3.8), (-132.2, 9.5), (-117.9, 15.2), (-105, 18), (-92.2, 20.0), (-75.1, 21.2), (-58.4, 20.0), (-44.9, 17.7), (-33.3, 14.0), (-19.7, 8.5), (-9.6, 5.4), (0, 1.6), (7.5, -1.1), (18.3, -3.3), (36.2, -4.7), (52.2, -4.0), (67.5, -2.7), (86.2, 1.5), (102.3, 7.0), (121.3, 15.7), (131.5, 20.6)]
    land = [(-140.8, -8.0), (-126.8, -3.9), (-112, 0), (-103.3, 3.2), (-86.4, 6.3), (-75.0, 7.0), (-58.9, 6.2), (-42.2, 4.8), (-35.4, 3.0), (-11.5, -5.5), (-6.3, -8.0), (6, -14.5), (16.7, -18), (31.5, -20.5), (52.2, -19.6), (68.7, -16.8), (84.7, -14.0), (97.2, -10.0), (108.7, -4.8), (121.5, 1.5), (136.5, 10.2)]
    H = [(139, 5), (134, 12), (126, 23), (114, 36), (98, 50), (80, 63), (60, 76), (40, 87), (20, 96), (4, 102.4), (-8, 104)]; fall = [(-8, 104), (-14, 96), (-24, 84), (-38, 70), (-54, 57), (-72, 46), (-92, 37), (-112, 30), (-130, 25), (-146, 22)]
    ys, yl = (lambda x: lerpt(sea, x)), (lambda x: lerpt(land, x)); st_ = (4.05, 8.1, 24.3)[L]
    # rising part: smooth, white rim
    X = list(np.arange(-8, 134.1, (142 / 35, 142 / 18, 142 / 6)[L])); h = [lerpt(H, x) for x in X]; S_, L_ = [(x, ys(x)) for x in X], [(min(x + 1.5, 136.5) if x > 120 else x, yl(x)) for x in X]
    strip(m, L_, 0, h, glass, u0=0); strip(m, S_[::-1], 0, h[::-1], glass, u0=0); n = len(X); m.add(([(*p, z) for p, z in zip(L_, h)] + [(*p, z) for p, z in zip(S_, h)], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]), white, angle=40, solid=False); quad(m, [(*L_[-1], 0), (*S_[-1], 0), (*S_[-1], h[-1]), (*L_[-1], h[-1])], white)
    def rim(Q, z, s, w=1.1, hh=1.5):  # rail that follows a sloping edge, s 1 stands out to the right of the line
        k = len(Q); N = normals(Q) if s > 0 else [(-a, -b) for a, b in normals(Q)]; O = [(p[0] + n[0] * w, p[1] + n[1] * w) for p, n in zip(Q, N)]; V = [(*p, c - hh) for p, c in zip(O, z)] + [(*p, c + .5) for p, c in zip(O, z)] + [(*p, c + .5) for p, c in zip(Q, z)] + [(*p, c - hh) for p, c in zip(Q, z)]
        m.add((V, [f[::s] for i in range(k - 1) for f in ((i, i + 1, k + i + 1, k + i), (k + i, k + i + 1, 2 * k + i + 1, 2 * k + i), (3 * k + i, 3 * k + i + 1, i + 1, i))]), white, angle=40, solid=False)
    if L < 2: rim(L_, h, 1); rim(S_, h, -1)
    # falling part: steps of whole floors, each with a parapet
    X = list(np.arange(-8, -144, -(136 / 17 if L < 2 else 136 / 6))) + [-144]
    for a, b in zip(X, X[1:]):
        z = round(lerpt(fall[::-1], (a + b) / 2) / FL) * FL; P = ccw([(b, yl(b)), (a, yl(a)), (a, ys(a)), (b, ys(b))]); shell(m, P, 0, z, glass, roof, angle=20)
        if L < 2: ledge(m, P, z - .3, 1.5, .5, white)
        if L == 0: ledge(m, P, z + 1.25, .12, .56, st(0x6f9dff, .4, 0, 11), False)
    # white wall with small windows at the foot of the crest, on the sea side; a low one towards the land
    X = list(np.linspace(-62, 58, (31, 13, 7)[L])); Q = [(x, ys(x) + 1.0) for x in X][::-1]; z = [max(.5, 37 * (1 - (abs(x + 4) / 62) ** 1.6)) for x in X][::-1]; strip(m, Q, 0, z, punch); rim(Q, z, 1, .5, .6) if L < 2 else None; k = len(Q); m.add(([(*p, c) for p, c in zip(Q, z)] + [(p[0], p[1] - 1.4, c) for p, c in zip(Q, z)], [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]), white, solid=False)
    # lift core that stands proud of the crest: dark glass between two white half drums, a steel cylinder above, a braced panel and two masts
    c = (-8, (ys(-8) + yl(-8)) / 2); n = (20, 10, 6)[L]
    for y, s in ((ys(-8), 1), (yl(-8), -1)):
        for x in (-13.5, -2.5): m.add(lathe([(3.3, 0), (3.3, 101 if x > -8 else 94), (.01, 101.2 if x > -8 else 94.2)], n, (x, (ys(x) if s > 0 else yl(x)) - s * .6)), white, angle=50, solid=False)
        quad(m, [(-10.8, y + s * 2.0, 0), (-5.2, y + s * 2.0, 0), (-5.2, y + s * 2.0, 99), (-10.8, y + s * 2.0, 99)][::-s], dark, [(0, 0), (5.6, 0), (5.6, 99), (0, 99)][::-s]); m.add(([(-10.8, y + s * 2, 99), (-5.2, y + s * 2, 99), (-5.2, y - s * 2, 99), (-10.8, y - s * 2, 99)][::-s], [(0, 1, 2, 3)]), white, solid=False)
    m.add(lathe([(4.6, 90), (4.6, 103.0), (4.2, 103.8), (.01, 104)], n, c), steel, angle=50, solid=False)
    if L < 2:
        for s in (-1, 1): bar(m, (c[0] + 2.0 * s, c[1], 100), (c[0] + 2.0 * s, c[1], 107), .16, white, 5)
        if L == 0:
            for y in (ys(8) + .4, yl(8) - .4):
                for x0, x1 in ((2, 9), (9, 16)): bar(m, (x0, y, 88), (x1, y, 96 if x0 < 9 else 93), .35, white, 4); bar(m, (x0, y, 97 if x0 < 9 else 94), (x1, y, 86), .35, white, 4)
    # low buildings: terrace along the beach, round restaurant, entrance hall with its canopy, pavilion at the tail
    low = [(121.3, 15.7), (114.5, 16.2), (101.6, 15.6), (89.7, 13.6), (74.7, 9.2), (62.4, 8.5), (51.6, 9.7), (35.5, 7.5), (23.6, 11.5), (12.6, 11.7), (-20, 21.3), (-40, 24.6), (-51, 25.8), (-72, 23.5), (-90, 20.4), (-60, 15), (-20, 5), (20, -6), (60, -6), (100, 4)]; shell(m, ccw(low), 0, 5.6, punch if L else dark, roof); ledge(m, ccw(low), 5.0, 1.2, .8, white) if L < 2 else None
    n = (32, 16, 8)[L]; shell(m, ell(16, 16, n, (-2.5, 20)), 0, 10.2, dark, roof, angle=50); m.add(lathe([(17.2, 9.6), (17.4, 10.8), (15, 11.4), (6, 13), (.01, 13.4)], n, (-2.5, 20)), white, angle=40, solid=False); shell(m, ell(13.4, 13.4, n, (136, 15.5)), 0, 6, dark, roof, angle=50); m.add(lathe([(14.2, 5.6), (14.2, 6.6), (.01, 8.8)], n, (136, 15.5)), white, angle=40, solid=False)
    ent = [(-42.2, 4.8), (-34.0, -6.2), (-21.1, -17.6), (-1.7, -26.4), (9.5, -28.7), (23.2, -28.4), (16.7, -16), (-6.3, -8.0), (-35.4, 3.0)]; shell(m, ccw(ent), 0, 7.4, dark, roof); slab(m, off(ccw(ent), 1.2), 7.4, 8.6, white)
    if L < 2: ledge(m, off(ccw(ent), .4), 7.2, .2, -.2, st(0xfff0d0, .4, 0, 11), False); fins(m, ccw(ent), 4.4, 0, 7.4, .8, .4, white); fins(m, ell(16, 16, n, (-2.5, 20)), 4.2, 0, 9.8, .7, .35, white)


# ---------------------------------------------------------------- Emirates Towers, 355 m and 309 m: a triangle whose sharp corner holds a mast; below the head that corner is cut away around a copper drum
def emirates_(m, L, base, c0, c1, low, high, neck, top):
    panel, bands, glass, copper, blade, roof, dark = st(0xdfe2e3, .34, .35, 12), st(0xe2e5e6, .34, .3, 2), st(0xb4bfc4, .3, .4, 7), st(0xb9764a, .32, .8), st(0x9a7a5c, .35, .7), st(0x9aa0a2, .5, .4), st(0x20282d, .3, .3)
    A, B, C = Vector((-.2, -31.2)), Vector((27.0, 15.6)), Vector((-26.8, 15.6)); ln = (A - B).length
    for V_, s in ((A, 1), (C, -1)):  # the two faces that meet at the mast, t 0 there and 1 at the far corner
        d = V_ - B; o = Vector((-d.y, d.x)).normalized(); o = o if o.dot(B) > 0 else -o; W = lambda t, w=0: B + d * t + o * w
        def sheet(t0, t1, z0, z1, sty, w=0, z1b=None):  # upright panel from t0 to t1, z1b is the height at t1
            f = [(*W(t0, w), z0), (*W(t1, w), z0), (*W(t1, w), z1 if z1b is None else z1b), (*W(t0, w), z1)][::-s]; m.add((f, [(0, 1, 2, 3)]), sty, solid=False, uv=[[(t0 * ln, z0), (t1 * ln, z0), (t1 * ln, z1), (t0 * ln, z1)][::-s]])
        def rib(t0, t1, z, h, w, sty): V = [(*W(t, k), y) for t in (t0, t1) for k, y in ((0, z), (w, z), (w, z + h), (0, z + h))]; m.add((V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (0, 3, 2, 1), (4, 5, 6, 7)]), sty, angle=20, solid=True)
        z0, z1 = base + 7, c0 - 4; sheet(0, .22, 0, base, panel); sheet(.80, 1, 0, base, panel); sheet(0, 1, base, z0, panel); sheet(0, .20, z0, z1, glass); sheet(.20, .74, z0, z1, bands); sheet(.74, 1, z0, z1, panel); sheet(0, 1, z1, c0, panel)
        for a, b in ((.22, -.0), (.80, 0)) if L < 2 else ():  # depth of the portal
            f = [(*W(a), 0), (*W(a, -5), 0), (*W(a, -5), base), (*W(a), base)]; m.add((f, [(0, 1, 2, 3)][:: 1] if (a < .5) == (s < 0) else [(3, 2, 1, 0)]), panel, solid=False)
        slots = [(.42 + .062 * i, .42 + .062 * i + .026) for i in range(5)]; t = .22
        if L < 2:
            for a, b in slots: sheet(t, a, c0, c1, panel); sheet(a, b, c0, c0 + 3, panel); sheet(a, b, c0 + 3, c1 - 2, dark, -1.4); sheet(a, b, c1 - 2, c1, panel); t = b
        sheet(t, 1, c0, c1, panel); lo = lambda t: high + (low - high) * t; sheet(0, 1, c1, high, panel, 0, low)
        if L == 0:
            for z in np.arange(z0 + 2.2, z1 - 1, 4.35): rib(-.005, .19, float(z), .55, 1.5, blade)
            for i in range(5): rib(.06, .20, c1 + 14 + i * 1.7, .7, .12, dark)
        elif L == 1: [rib(-.005, .19, float(z), 1.0, 1.4, blade) for z in np.arange(z0 + 2.2, z1 - 1, 13)]
        if L < 2: [rib(.20, .80, z, .35, .25, roof) for z in (base - .4, )]
    # back face: panels with a glazed lift shaft in a slot
    d = A - C; f = lambda t, w=0: C + d * t + Vector((d.y, -d.x)).normalized() * w
    for t0, t1, z0, z1, sty, w in ((0, .42, 0, low, panel, 0), (.58, 1, 0, low, panel, 0), (.42, .58, 0, c1, glass, -2.5), (.42, .58, c1, low, panel, 0)): q = [(*f(t0, w), z0), (*f(t1, w), z0), (*f(t1, w), z1), (*f(t0, w), z1)]; m.add((q, [(0, 1, 2, 3)]), sty, solid=False, uv=[[(t0 * ln, z0), (t1 * ln, z0), (t1 * ln, z1), (t0 * ln, z1)]])
    if L < 2:
        for t, s in ((.42, 1), (.58, -1)): q = [(*f(t), 0), (*f(t, -2.5), 0), (*f(t, -2.5), c1), (*f(t), c1)][::s]; m.add((q, [(3, 2, 1, 0)]), panel, solid=False)
    m.add(([(*A, low), (*B, high), (*C, low)], [(0, 1, 2)]), roof, solid=False)
    p, q = B + (A - B) * .22, B + (C - B) * .22; m.add(([(*p, c0), (*B, c0), (*q, c0)], [(0, 1, 2)]), roof, solid=False); m.add(([(*p, c1), (*B, c1), (*q, c1)], [(2, 1, 0)]), panel, solid=False); m.add(([(*p, c0), (*q, c0), (*q, c1), (*p, c1)], [(0, 1, 2, 3)]), dark, solid=False); m.add(([(*(B + (A - B) * .0), base), (*A, base), (*C, base)], [(0, 1, 2)]), panel, solid=False)
    c = B * .62; k = (22, 12, 6)[L]; m.add(cyl((*c, c0), (*c, c1), 4.6, n=k), copper, angle=60, solid=False); L < 2 and [m.add(lathe([(4.6, z), (4.75, z + .1), (4.75, z + .5), (4.6, z + .6)], k, tuple(c), False, False), blade, angle=30, solid=False) for z in np.arange(c0 + 3, c1, 4.0)]
    n = (32, 18, 8)[L]; e = ell(13.7, 13.7, n, (2.0, 1.6)); shell(m, e, 0, base, glass, roof, angle=60); L < 2 and [ledge(m, e, float(z), .6, .45, blade if z > base - 5 else panel) for z in np.arange(4.4, base - 1, 4.4 if L == 0 else 13)]
    # mast on the sharp corner: a flat blade, then a thinner one
    u = B.normalized(); w = Vector((-u.y, u.x)); g = lambda a, b, z: [(*(B + u * (x - .4) + w * y), z) for x, y in ((-a, -b), (.6, 0), (-a, b))]
    m.add(loft([g(4.6, 2.5, c1 + 6), g(4.2, 2.2, neck)], False, True), panel, angle=20, solid=False); m.add(loft([g(1.9, .95, neck), g(1.5, .7, top)], False, True), st(0xd5d9da, .25, .9), angle=20, solid=False)


# ---------------------------------------------------------------- Cayan Tower, 306 m: 73 floors, each turned by 1.2 degrees, white panels with shifted windows, an open frame on top
def cayan_(m, L):
    stone, grid, slab_ = st(0xe9e7e1, .45, .15), st(0xe4e2dc, .45, .1, 3), st(0xefede7, .5, .1); F = 73; h = 294 / F; plan = [(-13, -13.5), (13, -13.5), (18.5, -7.5), (18.5, 7.5), (13, 13.5), (-13, 13.5), (-18.5, 7.5), (-18.5, -7.5)]; tw = lambda z: -math.radians(90) * z / 306
    fl = lambda z, a, k=1.0: [(*rot((x * k, y * k), a), z) for x, y in plan]; ln = [math.dist(plan[i], plan[(i + 1) % 8]) for i in range(8)]; u = np.concatenate([[0], np.cumsum(ln)]) - sum(ln) / 2
    if L: Z = np.linspace(0, 294, (0, 38, 9)[L]); skin(m, [fl(z, tw(z)) for z in Z], grid, u=u, cap1=ROOF, angle=40)
    if L == 1: [m.add(loft([fl(z, tw(z), 1.018), fl(z + .8, tw(z), 1.018)]), slab_, solid=False) for z in Z[1:-1:2]]
    if L == 0:
        for i in range(F):
            z = i * h; a = tw(z + h / 2); V = fl(z, a, .965) + fl(z + h, a, .965); m.add((V, [(j, (j + 1) % 8, 8 + (j + 1) % 8, 8 + j) for j in range(8)]), st(0x4a565c, .10, .3, 7), solid=False, uv=[[(u[j], z), (u[j + 1], z), (u[j + 1], z + h), (u[j], z + h)] for j in range(8)]); m.add(loft([fl(z, a), fl(z + 1.15, a)]), slab_, solid=False)
            for j in range(8):
                p, q = Vector(plan[j]), Vector(plan[(j + 1) % 8]); d = (q - p).normalized(); nn = Vector((d.y, -d.x)); c = max(2, round(ln[j] / 3.7))
                for k in range(c + 1 if j % 2 == 0 else c):
                    if j % 2 and k == 0: continue
                    e = p + (q - p) * k / c; w = .62 if k in (0, c) else .62 + .42 * ((i * 5 + k * 3 + j) % 4 == 0); o = [rot(t, a) for t in (e - d * w - nn * .6, e - d * w + nn * .03, e + d * w + nn * .03, e + d * w - nn * .6)]; m.add(([(*t, zz) for zz in (z + 1.15, z + h) for t in o], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)]), stone, solid=False)
        m.add(loft([fl(294, tw(294)), fl(295, tw(294))]), slab_, solid=False)
    if L < 2:  # the crown: posts and rails with sky between them
        for i in range(3):
            z = 295 + i * 3.67; a = tw(z + 1.8)
            for j in range(8):
                p, q = Vector(plan[j]), Vector(plan[(j + 1) % 8]); c = max(2, round(ln[j] / 3.7)); bar(m, (*rot(p, a), z + 3.4), (*rot(q, a), z + 3.4), .34, stone, 4)
                for k in range(c) if L == 0 else (0,): e = p + (q - p) * k / c; bar(m, (*rot(e, a), z), (*rot(e, a), z + 3.4), .32, stone, 4)
        shell(m, [p[:2] for p in fl(0, tw(300), .55)], 294, 301, stone, ROOF)
    else: prism(m, [p[:2] for p in fl(0, tw(300))], 294, 306, st(0xe4e2dc, .5), ROOF)
    prism(m, [(-20, -18.5), (20, -18.5), (20, 18.5), (-20, 18.5)], 0, 9, st(0xc6c2b8, .5, .2, 7), ROOF)
    if L < 2: ledge(m, [(-20, -18.5), (20, -18.5), (20, 18.5), (-20, 18.5)], 8.2, 1.6, .9, stone); fins(m, [(-20, -18.5), (20, -18.5), (20, 18.5), (-20, 18.5)], 5, 0, 8.2, .8, .5, stone)


ICONS = dict(burj_khalifa=burj, burj_al_arab=burj_al_arab_, museum_future=museum, dubai_frame=frame, atlantis=atlantis_, ain_dubai=ain, jumeirah_beach=beach,
             emirates_office=lambda m, L: emirates_(m, L, 57, 240, 271, 283, 317, 336, 355), emirates_hotel=lambda m, L: emirates_(m, L, 57, 197, 230, 243, 276, 293, 309), cayan=cayan_)


def look(path, name, level, *views):
    """A small Cycles picture of one level, colours and glass only."""
    reset(); m = Model(); (CITY | ICONS)[name](m, int(level)); co, no, t, a = m.finish(); print(f'[look] {name} {level}: {len(t)} triangles, x {co[:, 0].min():.1f} {co[:, 0].max():.1f} y {co[:, 1].min():.1f} {co[:, 1].max():.1f} z {co[:, 2].min():.1f} {co[:, 2].max():.1f}', flush=True)
    me = new_mesh('m', co, t); me.shade_smooth(); me.normals_split_custom_set_from_vertices((no / np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-9)).tolist()); me.materials.append(mat := bpy.data.materials.new('l')); kind = np.round(a['part'][:, 0]); g = np.isin(kind, [1, 2, 3, 4, 5, 6, 7, 14, 15, 16, 18, 19, 20, 21, 100, 101, 103, 104, 106])
    col = np.c_[a['color'], np.ones(len(co))]; z = co[:, 2]; col[g, :3] = col[g, :3] * .25 + np.array([.03, .06, .10]); col[kind == 11, :3] *= 2; me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', col.astype(np.float32).ravel()); rm = np.c_[np.where(g, .12, a['orm'][:, 1]), np.where(g, .6, a['orm'][:, 2]), g * 1.0, np.ones(len(co))]; me.color_attributes.new('r', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', rm.astype(np.float32).ravel())
    mat.use_nodes = True; T = mat.node_tree; b = next(n for n in T.nodes if n.type == 'BSDF_PRINCIPLED'); c = T.nodes.new('ShaderNodeAttribute'); c.attribute_name = 'c'; r = T.nodes.new('ShaderNodeAttribute'); r.attribute_name = 'r'; s = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(c.outputs['Color'], b.inputs['Base Color']); T.links.new(r.outputs['Color'], s.inputs[0]); T.links.new(s.outputs[0], b.inputs['Roughness']); T.links.new(s.outputs[1], b.inputs['Metallic'])
    ob = bpy.data.objects.new('m', me); S = bpy.context.scene; S.collection.objects.link(ob); R = 4000; go = bpy.data.objects.new('g', new_mesh('g', np.array([[-R, -R, -.05], [R, -R, -.05], [R, R, -.05], [-R, R, -.05]], float), np.array([[0, 1, 2], [0, 2, 3]]))); gm = bpy.data.materials.new('g'); gm.use_nodes = True; next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.28, .24, .19, 1); go.data.materials.append(gm); S.collection.objects.link(go)
    w = S.world; w.use_nodes = True; N = w.node_tree; bg = next(n for n in N.nodes if n.type == 'BACKGROUND'); tc = N.nodes.new('ShaderNodeTexCoord'); sp = N.nodes.new('ShaderNodeSeparateXYZ'); ra = N.nodes.new('ShaderNodeValToRGB'); N.links.new(tc.outputs['Generated'], sp.inputs[0]); N.links.new(sp.outputs[2], ra.inputs[0]); N.links.new(ra.outputs[0], bg.inputs[0]); ra.color_ramp.elements[0].color = (.75, .78, .78, 1); ra.color_ramp.elements[1].color = (.12, .28, .62, 1); ra.color_ramp.elements[1].position = .7
    su = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); su.data.energy = 4; su.data.angle = .01; su.rotation_euler = (math.radians(48), 0, math.radians(35)); S.collection.objects.link(su); ca = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(ca); S.camera = ca; S.render.engine = 'CYCLES'; S.cycles.samples = 12; S.cycles.use_denoising = False; S.render.threads_mode = 'FIXED'; S.render.threads = 3; S.view_settings.view_transform = 'Standard'; ca.data.clip_end = 20000
    W = int(os.environ.get('LW', '560')); H = int(os.environ.get('LH', '640')); S.render.resolution_x, S.render.resolution_y = W, H; ims = []
    for i, v in enumerate(views):
        az, el, d, x, y, z, fov = map(float, v.split(',')); c = Vector((x, y, z)); az, el = DEG(az), DEG(el); p = c + Vector((cos(az) * cos(el), sin(az) * cos(el), sin(el))) * d; p.z = max(p.z, 1.6); ca.location = p; ca.rotation_euler = (c - p).to_track_quat('-Z', 'Y').to_euler(); ca.data.angle = DEG(fov); S.render.filepath = f'{path}.{i}.png'; S.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f'{path}.{i}.png'); buf = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(buf); ims.append(buf.reshape(H, W, 4)); os.remove(f'{path}.{i}.png')
    A = np.concatenate(ims, 1); o = bpy.data.images.new('o', A.shape[1], H); o.pixels.foreach_set(A.ravel()); o.filepath_raw = path; o.file_format = 'PNG'; o.save()


if __name__ == '__main__':
    if sys.argv[1] == '--look': look(*sys.argv[2:]); sys.exit()
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
    for i in ids or ICONS:
        t0 = time.time(); reset(); n = []
        for L, name in enumerate(('near', 'mid', 'far')): m = Model(); ICONS[i](m, L); _, t = to_object(name, m, 22, (40, 40, 64)[L], True, .5, True, 30); n.append(t)
        export(os.path.join(out, f'landmarks_{i}.glb')); print(f'[landmarks] {i:18s} near {n[0]:6d} mid {n[1]:5d} far {n[2]:5d}  {time.time() - t0:.1f}s', flush=True)
