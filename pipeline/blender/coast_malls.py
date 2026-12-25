"""Mall of the Emirates with Ski Dubai and its hotels, Ibn Battuta Mall and its gate, Dubai Hills Mall, Alserkal Avenue with Concrete, 3D World."""
from coast_kit import *

from coast_madinat import spline
ROSE, ROSEP, ROSED = st(0xe2b79a, .9, 0, 75), st(0xe2b79a, .9, 0, 71), st(0xc28a6e, .9, 0, 75); CRM, CRMF = st(0xeadbc0, .85, 0, 75), st(0xeadbc0, .85, 0, 17)
GREEN = st(0x2f6b58, .45, .3); VAULT = st(0x3b7a66, .4, .3, 79); BLUET = st(0x2a6f9e, .25, 0, 78); GOLDL = st(0xd8b061, .35, .5); GREYR = st(0xb7b2a6, .95); PANELB = st(0x1c2a44, .15, .4)
simple = lambda P, t: outer(max(parts(shapely.simplify(shapely.make_valid(Polygon(P)), t)), key=lambda q: q.area))
def clean(g): return outer(max(parts(g.buffer(-3, join_style='mitre').buffer(3, join_style='mitre')), key=lambda q: q.area))
def cut(P, *G): return [outer(q) for q in parts(shapely.make_valid(Polygon(P)).difference(shapely.union_all(G)))]


def vault(m, a, b, w, z, rise, L, style=VAULT, frame=GREEN, base=1.2, wall_=CRM):
    """Glass barrel roof from a to b on low walls, with ribs and glazed ends."""
    a, b = Vector(a), Vector(b); l = (b - a).length; t = (b - a) / l; n = Vector((-t.y, t.x)); k = (12, 6, 3)[L]; A = [pi * i / k for i in range(k + 1)]; P = lambda s, q, o=0: (*(a + t * s + n * (-(w / 2 + o) * cos(q))), z + base + (rise + o) * sin(q)); arc = [w * .5 * q for q in A]
    seg = max(1, round(l / (14, 60, 999)[L])); V = [P(l * i / seg, q) for i in range(seg + 1) for q in A]; N = k + 1; F = [(i * N + j, i * N + j + 1, (i + 1) * N + j + 1, (i + 1) * N + j) for i in range(seg) for j in range(k)]; uv = [[(l * i / seg, arc[j]), (l * i / seg, arc[j + 1]), (l * (i + 1) / seg, arc[j + 1]), (l * (i + 1) / seg, arc[j])] for i in range(seg) for j in range(k)]
    m.add((V, [f[::-1] for f in F]), style, angle=40, solid=False, uv=[u[::-1] for u in uv]); R = [tuple(a - n * w / 2), tuple(b - n * w / 2), tuple(b + n * w / 2), tuple(a + n * w / 2)]; skin(m, [at(R, z - .5), at(R, z + base)], wall_, angle=20)
    for s, r in ((0, 1), (l, -1)): m.add(([P(s, q) for q in A], [tuple(range(N))[::r]]), style, solid=False, uv=[[(arc[i], rise * sin(A[i])) for i in range(N)[::r]]])
    if L == 0:
        for i in range(0, seg + 1): m.add(tube([P(l * i / seg, q, .12) for q in A[::1]], .16, 4), frame, angle=60, solid=False)
    elif L == 1:
        for s in (0, l): m.add(tube([P(s, q, .12) for q in A], .22, 3), frame, angle=60, solid=False)
def star(m, c, n, z, r, L, col, ring_=GOLDL):
    """A round window with an eight-pointed star of tiles."""
    if L == 2: return
    t = (-n[1], n[0]); F = lambda a, q, o: (c[0] + t[0] * q * cos(a) + n[0] * o, c[1] + t[1] * q * cos(a) + n[1] * o, z + q * sin(a)); k = (24, 12)[L]
    m.add(([F(2 * pi * i / k, r, .1) for i in range(k)], [tuple(range(k))]), GLASSF, solid=False, uv=[[(r * cos(2 * pi * i / k), r * sin(2 * pi * i / k)) for i in range(k)]]); m.add(loft([[F(2 * pi * i / k, q, o) for i in range(k)] for q, o in ((r, .1), (r, .45), (r * 1.18, .45), (r * 1.18, 0))], False, False), ring_, angle=40, solid=False)
    if L == 0:
        for i in range(8):
            a = i * pi / 4; m.add(([F(a, r * .97, .22), F(a + pi / 8, r * .52, .22), F(a, r * .2, .22), F(a - pi / 8, r * .52, .22)], [(0, 1, 2, 3)]), st(col[i % len(col)], .3, 0, 11), solid=False)
def spans(P, keep=None, minl=8):
    for a, b, l, t, n in edges(ccw(P)):
        if l >= minl and (keep is None or keep(a, b, n)): yield a, b, l, t, n


# ---------------------------------------------------------------- Mall of the Emirates
def mall_emirates(m, L, D, to, r):
    P = ccw(D['mall']); lane = LineString([to(-9768, -14062), to(-9769, -14031), to(-9772, -14001), to(-9756, -13993), to(-9738, -14010)]).buffer(4.5); park = shapely.make_valid(Polygon(D['_park'])); S = shapely.make_valid(Polygon(P)); main = max(parts(S.difference(park.buffer(.2))), key=lambda q: q.area); M = outer(shapely.simplify(main, (.1, 1.5, 7)[L])); K = outer(shapely.simplify(park.intersection(S), (.5, 2, 8)[L]))
    if L < 2:
        for q in cut(M, lane): skin(m, [at(q, -.5), at(q, 6)], ROSE, angle=25)
        skin(m, [at(M, 6), at(M, 20)], ROSE, cap0=SHADE_, angle=25); ledge(m, M, -.5, 1.7, .35, CRMF); ledge(m, M, 6, .8, .45, CRMF); ledge(m, M, 17.6, 1.5, .8, CRMF); body(m, M, 19.9, 21.3, ROSED, GREYR, 1.6, None, L)
    else: skin(m, [at(M, -.5), at(M, 21.3)], ROSE, cap1=GREYR, angle=25)
    # the open car park on the south side, with sun roofs on its top deck
    dark = st(0x2c2a28, .9); skin(m, [at(off(K, -1.2) if L < 2 else K, -.5), at(off(K, -1.2) if L < 2 else K, 15)], dark if L < 2 else CRM, cap1=GREYR, angle=25)
    if L < 2:
        for i in range(5): ledge(m, off(K, -1.3), 3.2 * i + (.1 if i else -.4), 1.25, 1.3, CRM if i % 4 else ROSE)
        for x in (-9950, -9905, -9860, -9815):
            for y in range(-14210, -14080, 21 if L == 0 else 42):
                c = to(x + (y + 14150) * -.05, y); q = turned(c, DEG(5.7), 34, (15 if L == 0 else 34))
                if park.contains(Polygon([(a[0], a[1]) for a in q])): m.add((at(q, 18.4), [(0, 1, 2, 3)]), PANELB, solid=False); m.add((at(q, 18.2), [(3, 2, 1, 0)]), STEELW, solid=False); [m.add(cyl((*on(c, rot((1, 0), DEG(5.7)), s), 15), (*on(c, rot((1, 0), DEG(5.7)), s), 18.3), .22, n=5, cap0=False, cap1=False), STEELW, solid=False) for s in ((-12, 12) if L == 0 else ())]
    # blind niches along the walls
    for a, b, l, t, n in spans(M, lambda a, b, n: not park.distance(Point(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))) < 3, 9):
        if L == 2: break
        k = int(l / (8.5 if L == 0 else 13))
        for i in range(k):
            c = on(a, t, (i + .5) * l / k); arch(m, c, n, 4.2, 9.4, 1.9, ROSED if (i % 3) else BLUET, CRMF if L == 0 else None, 7.2, d=.4, band=.45, k=(4, 2)[L])
            if L == 0 and i % 2 == 0: doors(m, c, n, 5.6, 3.6, 1)
    # galleries under glass, seen on the roof from the air
    for a, b, w in (((-10075, -13898), (-10072, -14015), 18), ((-10200, -13985), (-10092, -13995), 14), ((-10058, -13998), (-9800, -13975), 14), ((-9880, -13880), (-9872, -13962), 16), ((-9742, -13935), (-9750, -14040), 13)): vault(m, to(*a), to(*b), w, 20, w * .45, L)
    for x, y, w, l, a in ((-10190, -13955, 34, 52, 5.7), (-10130, -14060, 44, 60, 5.7), (-9935, -13920, 40, 46, 5.7), (-9820, -14020, 30, 64, 5.7), (-9985, -14060, 40, 36, 5.7), (-9720, -13985, 20, 34, 8)): q = turned(to(x, y), DEG(a), l, w); body(m, q, 20, 25.5, CRM, st(0xe4dfd4, .9), .8, None, L)
    if L == 0:
        g = np.random.default_rng(3)
        for i in range(60):
            x, y = g.uniform(-10190, -9740), g.uniform(-14060, -13890); p = Point(to(x, y))
            if main.buffer(-8).contains(p): m.add(box((p.x, p.y, 21.4), (g.uniform(3, 7), g.uniform(2, 4), 2.4), DEG(5.7)), STEELW, solid=False)
    # gates: a tall arch with a star window between towers with a band of blue tiles
    for i, (x, y, big) in enumerate(((-10086, -13874, 1), (-9900, -13848, 1), (-9672, -13968, 1), (-9980, -13862, 0), (-10195, -13924, 0))):
        c, t, n, l = nearest(M, *to(x, y)); an = math.atan2(t[1], t[0]); w, h = (27, 27) if big else (17, 23); body(m, turned(on(c, n, .5), an, w, 5.5), -.5, h, ROSE, GREYR, 1, CRMF, L); f = on(c, n, 3.25)
        arch(m, f, n, w * .52, h * .42, h * .23, GLASSF, CRMF if L < 2 else None, d=1.0, band=1.2, k=(10, 5, 2)[L], kind='round'); star(m, f, n, h - 4.6, 2.3 if big else 1.7, L, (0xc8452f, 0xe0a53a, 0x2f7fa8, 0x3b8f6a)); canopy(m, f, n, w * .6, 4.5, 4.4, GREEN, L, 4)
        if L == 0:
            for s in np.linspace(-.24, .24, 5): m.add(box((*on(on(f, n, .16), t, s * w), h * .24), (.16, .2, h * .48), an), GREEN, solid=False)
            for z in (4.6, h * .3, h * .42): m.add(box((*on(f, n, .16), z), (w * .5, .2, .18), an), GREEN, solid=False)
        for s in (-1, 1):
            q = on(on(c, n, .6), t, s * (w / 2 + 3.4)); T = turned(q, an, 6.8, 6.8); H = h + (6 if big else 3); skin(m, [at(T, -.5), at(T, H)], ROSEP, cap1=CRM, angle=20)
            if L < 2: ledge(m, T, H - 4.8, 3.0, .12, BLUET); ledge(m, T, H - 5.4, .6, .4, CRMF); ledge(m, T, H - 1.6, .9, .55, CRMF)
            hip(m, turned(q, an, 6.4, 6.4), H, 3.6 if big else 2.6, GREEN, L, .5)
        if big: sign(m, 'MALL OF THE EMIRATES', f, n, h - 9.7, 1.25, LITW, L, 'Sans-Bold', o=.5, width=w - 3); sign(m, 'مول الإمارات', f, n, h - 1.9, 1.0, LITW, L, 'Sans-Bold', True, o=.5)
    c = to(-9945, -13985); T = turned(c, DEG(5.7), 11, 11); body(m, T, 20, 31, ROSEP, GREYR, .5, CRMF, L); m.add(lathe([(5.2, 31), (5.2, 33), (4.6, 34.6), (3, 36.6), (.2, 38)], (24, 12, 6)[L], c, False, True), VAULT if L < 2 else GREEN, angle=50, solid=False)
SHADE_ = st(0x6b5647, .9)


SILVER = st(0xc9ced2, .34, .75, 72)
def ski_dubai(m, L, D, to, r):
    T = [(-10327, -14047, 78, 13, 33), (-10312, -14068, 82, 13, 36), (-10291, -14096, 80, 14, 40), (-10271, -14124, 76, 17, 45), (-10249, -14156, 72, 22, 51), (-10226, -14182, 72, 28, 57), (-10196, -14194, 74, 35, 63), (-10160, -14192, 74, 42.5, 70), (-10128, -14188, 72, 49.5, 77), (-10106, -14185, 69, 55, 83.4)]
    C = spline([(*to(x, y), 0) for x, y, *_ in T], (4, 2, 1)[L]); k = (4, 2, 1)[L]; G = lambda i, j: float(np.interp(i / k, range(len(T)), [q[j] for q in T])); n = (28, 16, 8)[L]; A = [2 * pi * (j + .5) / n - pi / 2 for j in range(n)]; R = []; run_ = [0]
    def ring(p, t, w, z0, z1): s = (t[1], -t[0]); e = lambda v, q: math.copysign(abs(v) ** q, v); return [(p[0] + s[0] * w / 2 * e(cos(a), .55), p[1] + s[1] * w / 2 * e(cos(a), .55), (z0 + z1) / 2 + (z1 - z0) / 2 * e(sin(a), .62 if sin(a) > 0 else .35)) for a in A]
    N = len(C); tn = []
    for i, p in enumerate(C):
        t = Vector(C[min(i + 1, N - 1)]) - Vector(C[max(i - 1, 0)]); t.z = 0; t.normalize(); tn.append(t); R.append(ring(p, t, G(i, 2), G(i, 3), G(i, 4)))
        if i: run_.append(run_[-1] + (Vector(p) - Vector(C[i - 1])).length)
    t = tn[-1]; p = Vector(C[-1])
    for d, kw, kz, up in ((8, .97, .97, 1.2), (14, .86, .88, 1.9), (18, .66, .70, 1.8), (20, .34, .38, 1.2)) if L < 2 else ((11, .9, .9, 1.6), (19, .5, .55, 1.6)):
        zc, zh = (55 + 83.4) / 2 + up, (83.4 - 55) / 2 * kz; R.append(ring(p + t * d, t, 69 * kw, zc - zh, zc + zh)); run_.append(run_[-1] + 5)
    W = [math.dist(R[0][j], R[0][(j + 1) % n]) for j in range(n)]; U = np.concatenate([[0], np.cumsum(W)]); V, F = loft(R, True, True); uv = [[(run_[i], U[j]), (run_[i], U[j + 1]), (run_[i + 1], U[j + 1]), (run_[i + 1], U[j])] for i in range(len(R) - 1) for j in range(n)]
    m.add((V, [f[::-1] for f in F[:len(uv)]] + [f[::-1] for f in F[len(uv):]]), SILVER, angle=60, solid=False, uv=[u[::-1] for u in uv] + [None] * (len(F) - len(uv)))
    if L == 0: # ribs that stand out, a walkway and lights along the ridge
        for i in range(2, N, 3): q = [Vector(v) for v in R[i]]; c = sum(q, Vector((0, 0, 0))) / n; m.add(tube([tuple(v + (v - c).normalized() * .15) for v in q[2:-1]], .45, 5), st(0xaeb5ba, .4, .6), angle=60, solid=False)
        top = [max(q, key=lambda v: v[2]) for q in R[:N]]; m.add(tube([(C[i][0], C[i][1], top[i][2] + .5) for i in range(N)], .3, 5), STEELW, angle=60, solid=False)
    # legs under the raised part, and the shaft with the lifts at the high end
    LEG = st(0xd2cdc2, .8, 0, 17)
    for x, y in ((-10214, -14190), (-10178, -14195), (-10146, -14191)):
        i = min(range(N), key=lambda i: math.dist(C[i][:2], to(x, y))); s = (tn[i].y, -tn[i].x); z = G(i, 3) + 1.5
        for q in (-22, 22): b = on(C[i][:2], s, q); m.add(cyl((*b, -.5), (*b, z), 2.0, 1.7, (12, 7, 4)[L], False, False), LEG, angle=60, solid=False); L == 0 and [bar(m, (*b, z - 11), (*on(on(b, s, 0), tn[i][:2], e), z + .5), .8, LEG, 7) for e in (-9, 9)]
        if L < 2: m.add(box((*C[i][:2], z - 1.2), (3, 50, 2.4), math.atan2(tn[i].y, tn[i].x)), LEG, solid=False)
    e = on(C[-1][:2], tn[-1][:2], -4); prism(m, turned(e, math.atan2(t.y, t.x), 15, 24), -.5, 58, st(0xcfc9bd, .7, .1, 12), None)
    if L == 0: q = turned(e, math.atan2(t.y, t.x), 15.4, 9); wall(m, q[1], q[2], 16, 54, GLASSF); wall(m, q[3], q[0], 16, 54, GLASSF)
    i = N - 1 - (3, 2, 1)[L]
    for s, o in (((t.y, -t.x), 1), ((-t.y, t.x), 1)): b = on(C[i][:2], s, G(i, 2) / 2 + .2); z = (G(i, 3) + G(i, 4)) / 2; sign(m, 'SKI DUBAI', b, s, z - 3.6, 7.2, st(0x2f7fe0, .4, 0, 11), L, 'Sans-Bold', o=.7, thick=.5)


# ---------------------------------------------------------------- the two hotels
HP, HPL = st(0xe4b99e, .9, 0, 4), st(0xe4b99e, .9, 0, 75)
def kempinski_moe(m, L, D, to, r):
    P = ccw(D['hotel']); S = shapely.make_valid(Polygon(P)); drive = LineString([to(-10364, -13998), to(-10296, -13946)]).buffer(6.5, cap_style='flat'); a = DEG(36.5); Q = P if L < 2 else simple(P, 5)
    if L < 2:
        for q in cut(P, drive): skin(m, [at(q, -.5), at(q, 6.2)], HPL, angle=25); arcade(m, q, 0, 7, 3.6, 2.6, 1.4, GLASSF, CRMF, L, keep=lambda a, b, n: n[1] > -.2, minl=8)
        skin(m, [at(P, 6.2), at(P, 14)], HP, cap0=SHADE_, angle=25)
    else: skin(m, [at(Q, -.5), at(Q, 14)], HP, angle=25)
    body(m, Q, 14, 15.2, HPL, GREYR, 1, CRMF, L); I = parts(S.buffer(-5, join_style='mitre'))[0]; I = simple(I, 1.5 if L < 2 else 6); body(m, I, 14, 54, HP, GREYR, 1.2, CRMF, L); c = centre(turned(to(-10314.7, -14008.6), 0, 1, 1)); mid = shapely.make_valid(Polygon(I)); u = (cos(a), sin(a))
    if L < 2:
        for z in (25, 36, 47): ledge(m, I, z, .7, .45, CRMF)
        arcade(m, I, 47.6, 7.4, 3.0, 2.6, 1.4, GLASSF, CRMF, L, minl=8, d=.4); arcade(m, I, 15.6, 7.4, 3.4, 5.6, 1.7, GLASSF, CRMF, L, minl=8, d=.4)
        if L == 0: balconies(m, I, 25.7, 46, 3.6, 8.8, 4.2, 1.2, None, CRMF, L, minl=9)
    block = mid.intersection(Polygon(turned(c, a, 74, 90))).buffer(-2, join_style='mitre'); B = simple(max(parts(block), key=lambda q: q.area), 1.5 if L < 2 else 5); body(m, B, 54, 66, HP, GREYR, 1.2, CRMF, L); T = turned(c, a, 26, 24); body(m, T, 54, 74, HP, GREYR, .8, CRMF, L)
    if L < 2:
        for x, y, l, t, n in spans(T, minl=5): e = on(x, t, l / 2); arch(m, e, n, 9, 5.2, 3.6, GLASSF, CRMF, 63, d=.7, band=.8, k=(8, 4)[L]); [arch(m, on(e, t, s * 8.6), n, 3.2, 4.2, 1.5, GLASSF, CRMF, 63.5, d=.5, band=.4, k=4) for s in (-1, 1)]
    hip(m, T, 74, 8, st(0x3f7d6c, .5, .2), L, .8)
    for s in (-31, 31): q = on(c, u, s); W = turned(q, a, 13, 15); body(m, W, 64, 70, HP, GREYR, .6, CRMF, L); hip(m, W, 70, 5, st(0x3f7d6c, .5, .2), L, .6)
    # the front gate over the drive
    k, t, n, l = nearest(P, *to(-10331, -13964)); g = on(k, n, .4); an = math.atan2(t[1], t[0]); m.add(box((*on(g, n, -1), 11.2), (34, 4, 9), an), HPL, solid=False); f = on(g, n, 1); sign(m, 'KEMPINSKI HOTEL', f, n, 11.6, 1.5, LITW, L, 'Serif', o=.2, width=26); sign(m, 'فندق كمبينسكي', f, n, 8.6, 1.4, LITW, L, 'Sans', True, o=.2)
    if L < 2: m.add(box((*g, 15.9), (35, 6.6, .8), an), CRMF, solid=False); [m.add(box((*on(on(g, t, s), n, .4), 3.2), (2.2, 2.2, 7), an), CRMF, solid=False) for s in (-16, 16)]


def sheraton_moe(m, L, D, to, r):
    P = ccw(D['hotel']); Q = P if L < 2 else simple(P, 2); TAN, TAN2 = st(0xd9c3a0, .85, 0, 4), st(0xd9c3a0, .85, 0, 75); body(m, Q, -.5, 21, TAN2, GREYR, 1, CRMF, L); I = outer(max(parts(Polygon(P).buffer(-2.5, join_style='mitre')), key=lambda q: q.area)); I = I if L < 2 else simple(I, 2); body(m, I, 20, 88, TAN, GREYR, 1.2, CRMF, L)
    if L < 2: arcade(m, P, 1, 6, 3.4, 4.2, 1.6, GLASSF, CRMF, L); [ledge(m, I, z, .6, .4, CRMF) for z in (31, 42, 53, 64, 75, 81)]
    c = centre(turned((0, 0), 0, 1, 1)); T = turned(c, DEG(r['rot']), 30, 22); body(m, T, 86, 95.5, TAN2, GREYR, 1, CRMF, L)
    for a, b, l, t, n in spans(T, minl=20): e = on(a, t, l / 2); sign(m, 'SHERATON', e, n, 89.2, 2.6, LITW, L, 'Serif-Bold', o=.4); L < 2 and wall(m, on(on(e, n, .1), t, -9), on(on(e, n, .1), t, 9), 21, 86, GLASSF)
    m.add(box((*c, 96.6), (12, 8, 3), DEG(r['rot'])), CRMF, solid=False)


# ---------------------------------------------------------------- Ibn Battuta Mall
BEI, BEID, BEIR = st(0xdcc8a4, .9, 0, 75), st(0xc4a67c, .9, 0, 75), st(0xc8bda6, .95)
def ibn_wall(m, L, P, bodies, h, band, style=BEI, trim=CRMF, panel=None, step=9.5):
    Q = P if L < 2 else simple(P, 8); body(m, Q, -2.6, h, style, BEIR, 1.1, None, L)
    if L < 2:
        ledge(m, Q, -2.6, 3.8, .3, BEID); ledge(m, Q, h - 2.6, .7, .45, trim); ledge(m, Q, h - 1.8, 1.0, .1, band)
        for a, b, l, t, n in spans(Q, minl=10):
            k = int(l / step)
            for i in range(k): arch(m, on(a, t, (i + .5) * l / k), n, 3.6, 5.2, 1.9, panel or BEID, trim if L == 0 else None, 2.6, d=.35, band=.4, k=(4, 2)[L])
    if L < 2: plant_room(m, L, Q, h, int(h * 10) + len(P))
    return Q
def plant_room(m, L, Q, h, seed, n=46, rot_=DEG(53.8)):
    """Roof of a mall from the air: raised shop roofs, skylights and air handlers."""
    S = shapely.make_valid(Polygon(Q)).buffer(-7); U = pack(S, rot_, (9, 5, 0)[L], (24, 44), (16, 28), seed, 8)
    for i, (c, a, l, w, q) in enumerate(U):
        if i % 3 == 0: vault(m, on(c, (cos(a), sin(a)), -l / 2), on(c, (cos(a), sin(a)), l / 2), min(w, 13), h - 1.1, 4.2, L)
        else: body(m, q, h - 1.2, h + 2.2, BEI, st(0xded7c8, .95), .6, None, L)
    if L == 0: used = shapely.union_all([Polygon(u[4]).buffer(2) for u in U]); [m.add(box((*c, h - .1), (l, w, 2.2), a), STEELW, solid=False) for c, a, l, w, q in pack(S.difference(used), rot_, n, (3, 7), (2, 4), seed + 1, 5)]
def court(m, c, w, z, h, L, style, glass=VAULT, a=DEG(53.8)): q = turned(c, a, w, w); body(m, q, z, z + h, style, BEIR, .8, CRMF, L); return q
def pagoda(m, c, a, w, d, z, tiers, L, wall_=st(0xb03427, .7, 0, 17), tile=st(0x2f7a55, .45), gold=st(0xd9a93c, .35, .5)):
    """Chinese roofs in tiers with curled eaves on red walls."""
    for i in range(tiers):
        k = 1 - .24 * i; h = 4.6 - .5 * i; W, G = turned(c, a, w * k, d * k), turned(c, a, w * k * .72, d * k * .60); skin(m, [at(W, z), at(W, z + h)], wall_, angle=20)
        if L == 0:
            for q, b, l, t, n in edges(ccw(W)): [m.add(cyl((*on(on(q, t, (j + .5) * l / max(1, int(l / 3.4))), n, .25), z), (*on(on(q, t, (j + .5) * l / max(1, int(l / 3.4))), n, .25), z + h), .26, n=8, cap0=False, cap1=False), st(0xc23a2a, .5), angle=60, solid=False) for j in range(max(1, int(l / 3.4)))]
        n = (6, 3, 1)[L]; E = off(ccw(W), 2.2); I = ccw(G); H = 2.8 - .3 * i; R = []
        for s in range(n + 1): # concave sweep, corners turned up
            u = s / n; ring = []
            for j in range(4):
                p, q = E[j], E[(j + 1) % 4]; pi_, qi = I[j], I[(j + 1) % 4]
                for v in (np.linspace(0, 1, 7)[:-1] if L == 0 else (0, .5) if L == 1 else (0,)): o = (p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v); n_ = (pi_[0] + (qi[0] - pi_[0]) * v, pi_[1] + (qi[1] - pi_[1]) * v); lift = (1 - u) ** 2 * (abs(2 * v - 1) ** 3) * 1.1; ring.append((o[0] + (n_[0] - o[0]) * u, o[1] + (n_[1] - o[1]) * u, z + h - .1 + H * u ** 1.5 + lift))
            R.append(ring)
        m.add(loft(R, True, True), tile, angle=30, solid=False)
        if L == 0: m.add(tube(R[0] + R[0][:1], .16, 5), gold, angle=60, solid=False)
        z += h + H - .3
    if L < 2: b = turned(c, a, w * k * .7, .5); m.add(box((*c, z + .5), (w * k * .74, .7, .9), a), gold, solid=False)
    return z


def ibn_china(m, L, D, to, r):
    P = ccw(D['mall']); RED_ = st(0xa8382b, .8, 0, 17); GRN = st(0x2f7a55, .45); s0 = to(-17975, -21975); Q = ibn_wall(m, L, P, None, 15, GRN); a = DEG(53.8)
    # China: red gate to the north-east car park and a palace roof over the court
    c = to(-17907, -21839); q = turned(c, a, 46, 34); body(m, q, 14, 18.5, st(0xb03427, .7, 0, 17), BEIR, .5, None, L); pagoda(m, c, a, 34, 25, 18, 2, L)
    for x, y, big in ((-17786, -21790, 1), (-17866, -21765, 1), (-18045, -21800, 1), (-17753, -21840, 0), (-18098, -21895, 0)):
        c, t, n, l = nearest(Q, *to(x, y)); an = math.atan2(t[1], t[0]); w = 19 if big else 12; e = on(c, n, .6); body(m, turned(e, an, w, 5), -2.6, 15.5, RED_, BEIR, .5, st(0xd9a93c, .35, .5), L); f = on(e, n, 2.5); z = pagoda(m, on(c, n, -.2), an, w + 1, 7.5, 15.5, 2 if big else 1, L)
        arch(m, f, n, w * .34, 5.0, w * .17, GLASSF, st(0xd9a93c, .35, .5) if L < 2 else None, d=.6, band=.7, k=(7, 4, 2)[L], kind='round')
        if L < 2: [arch(m, on(f, t, s * w * .33), n, w * .17, 3.6, 1.4, SHADE_, st(0xd9a93c, .35, .5) if L == 0 else None, d=.5, band=.4, k=4, kind='round') for s in (-1, 1)]
        if big: sign(m, 'IBN BATTUTA MALL', f, n, 11.2, 1.15, LITW, L, 'Sans-Bold', o=.4, width=w - 2); sign(m, 'ابن بطوطة مول', f, n, 13.2, 1.1, LITW, L, 'Sans-Bold', True, o=.4)
    # India: sandstone gate, white dome and four chhatris
    SST, WHT = st(0xc98f5e, .85, 0, 71), st(0xf0ece2, .4, 0, 17); c = to(-17983, -22049); q = turned(c, a, 40, 40); body(m, q, 14, 20, SST, BEIR, .8, WHT, L); m.add(cyl((*c, 19), (*c, 23), 11, n=(32, 16, 8)[L], cap0=False), WHT, angle=40, solid=False); onion(m, c, 22.8, 10.4, WHT, L, .92, .72)
    for u in turned(c, a, 31, 31):
        if L < 2: [m.add(cyl((u[0] + 1.9 * cos(i * pi / 3), u[1] + 1.9 * sin(i * pi / 3), 20), (u[0] + 1.9 * cos(i * pi / 3), u[1] + 1.9 * sin(i * pi / 3), 23), .22, n=6, cap0=False, cap1=False), SST, angle=60, solid=False) for i in range(6 if L == 0 else 0)]; m.add(cyl((*u, 23), (*u, 23.4), 2.6, n=10), SST, angle=40, solid=False)
        onion(m, u, 23.2, 2.1, WHT, L, .95, 1.0)
    for x, y in ((-17925, -22046), (-18000, -22118)):
        c, t, n, l = nearest(Q, *to(x, y)); an = math.atan2(t[1], t[0]); e = on(c, n, .6); body(m, turned(e, an, 21, 5), -2.6, 19, SST, BEIR, .8, WHT, L); f = on(e, n, 2.5); arch(m, f, n, 7.6, 7.2, 4.2, GLASSF, WHT if L < 2 else None, d=.7, band=.8, k=(8, 4, 2)[L])
        if L < 2: [arch(m, on(f, t, s * 7.4), n, 3, z1, 1.6, SHADE_, WHT if L == 0 else None, z, d=.5, band=.35, k=4) for s in (-1, 1) for z, z1 in ((0, 3), (7.6, 3))]
        for s in (-1, 1): w = on(e, t, s * 11.5); m.add(cyl((*w, -2.6), (*w, 22), 1.7, 1.4, (12, 8, 5)[L], False, True), SST, angle=40, solid=False); onion(m, w, 22, 1.9, WHT, L, .8, 1.1)
        if L == 0: crenels(m, turned(e, an, 21, 5), 19, SST, 1.6, .9, .9)


def ibn_persia(m, L, D, to, r):
    P = ccw(D['mall']); a = DEG(53.8); TUR, TURG = st(0x1f8fa3, .25, 0, 78), st(0x1f8fa3, .3, 0, 17); BR = st(0xcba878, .9, 0, 71); S = shapely.make_valid(Polygon(P)); deck = Polygon([to(*p) for p in ((-18438, -22222), (-18470, -22262), (-18352, -22355), (-18320, -22313))]); arm = Polygon([to(*p) for p in ((-18380, -21925), (-18412, -21978), (-18310, -22058), (-18270, -22004))]); core = clean(S.difference(deck.buffer(2)).difference(arm))
    Q = ibn_wall(m, L, core, None, 15, TUR)
    d = outer(max(parts(deck.intersection(S)), key=lambda q: q.area)); body(m, d, -2.6, 4.6, st(0x8d857a, .9), GREYR, 0, None, L)
    # the link to the metro, above both roads
    A = outer(shapely.simplify(max(parts(arm.intersection(S)), key=lambda q: q.area), .5)); skin(m, [at(A, 6.4), at(A, 14)], BEI, cap0=SHADE_, cap1=BEIR, angle=25)
    if L < 2:
        ledge(m, A, 6.2, .9, .4, CRMF); ledge(m, A, 13, 1, .4, CRMF); X = shapely.make_valid(Polygon(A))
        for a_, b_, l, t, n in spans(A, minl=20):
            if L == 0: [arch(m, on(a_, t, (i + .5) * l / int(l / 5)), n, 3.6, 3, 1.3, GLASSF, CRMF, 7.8, d=.3, band=.3, k=4) for i in range(int(l / 5))]
        for p in ((-18262 - 42, -22047), (-18286, -22020)): w = to(*p); m.add(cyl((*w, -1), (*w, 6.6), 1.0, n=10, cap0=False, cap1=False), CONCF, angle=60, solid=False)
    # Persia: the tiled dome and the iwan
    c = centre(ccw(D['_dome'])); body(m, turned(c, a, 44, 44), 14, 18, BR, BEIR, .8, TURG, L); n = (40, 20, 10)[L]; m.add(cyl((*c, 17.5), (*c, 22.5), 15.8, n=n, cap0=False), TUR, angle=40, solid=False); dp = [(15.6, 22.5), (15.9, 24.2), (14.8, 27), (11.6, 30.0), (6.6, 32.2), (.1, 33.4)]
    k = len(dp); V = [(c[0] + q * cos(2 * pi * j / n), c[1] + q * sin(2 * pi * j / n), z) for q, z in dp for j in range(n)]; F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]; m.add((V, F), TUR, angle=60, solid=False, uv=[[(j * 100 / n, i * 6), ((j + 1) * 100 / n, i * 6), ((j + 1) * 100 / n, i * 6 + 6), (j * 100 / n, i * 6 + 6)] for i in range(k - 1) for j in range(n)])
    if L < 2:
        for i in range(16): u = 2 * pi * i / 16; nn = (cos(u), sin(u)); arch(m, on(c, nn, 15.75), nn, 2.4, 2, 1.2, GLASSF, TURG if L == 0 else None, 18.4, d=.35, band=.3, k=4)
    for x, y, big in ((-18062, -22245, 1), (-18170, -22300, 0), (-18225, -22190, 1)):
        c, t, n, l = nearest(Q, *to(x, y)); an = math.atan2(t[1], t[0]); w, h = (24, 23) if big else (15, 18); e = on(c, n, .6); body(m, turned(e, an, w, 5), -2.6, h, TUR, BEIR, .8, TURG, L); f = on(e, n, 2.5); arch(m, f, n, w * .5, h * .42, h * .28, BR, st(0xe8dfc4, .5, 0, 17) if L < 2 else None, d=.9, band=1.1, k=(9, 4, 2)[L]); arch(m, on(f, n, .06), n, w * .24, 4.4, 1.6, GLASSF, TURG if L < 2 else None, d=.6, band=.4, k=(6, 3, 2)[L])
        for s in (-1, 1): q = on(e, t, s * (w / 2 + 1)); m.add(cyl((*q, -2.6), (*q, h + 5), 1.5, 1.15, (14, 8, 5)[L], False, True), TURG, angle=40, solid=False); m.add(cyl((*q, h + 5), (*q, h + 6), 1.9, n=(14, 8, 5)[L]), BR, angle=40, solid=False); onion(m, q, h + 6, 1.3, TURG, L, .9, 1.15)
        if big: sign(m, 'IBN BATTUTA MALL', f, n, h - 3.2, 1.2, LITW, L, 'Sans-Bold', o=.5, width=w - 4)
    # Egypt: battered pylons with round columns
    EG, EGT = st(0xcfa368, .92, 0, 71), st(0xe0bd86, .9, 0, 17)
    c = to(-18192, -22246); q = turned(c, a, 38, 38); body(m, q, 14, 20.5, EG, BEIR, .8, EGT, L); vault(m, on(c, (cos(a), sin(a)), -15), on(c, (cos(a), sin(a)), 15), 15, 19.6, 5, L)
    for x, y in ((-18240, -22385), (-18262, -22240)):
        c, t, n, l = nearest(Q, *to(x, y)); an = math.atan2(t[1], t[0]); e = on(c, n, 1.2)
        for s in (-1, 1):
            q = on(e, t, s * 9.4); B, T = turned(q, an, 11, 6), turned(q, an, 8.4, 3.6); skin(m, [at(B, -2.6), at(T, 19)], EG, angle=20)
            if L < 2: Z = off(ccw(T), .9); skin(m, [at(ccw(T), 19), at(Z, 20.4), at(Z, 20.8)], EGT, cap1=EGT, angle=20); L == 0 and [m.add(box((*on(on(q, n, 3.1 - z * .064), t, u), z), (1.1, .35, 1.7), an), EGT, solid=False) for z in (4, 8, 12, 15.6) for u in (-2.6, 0, 2.6)]
            else: m.add((at(ccw(T), 20.4), [(0, 1, 2, 3)]), EGT, solid=False)
        m.add(box((*e, 11.6), (8.4, 4, 3.4), an), EGT, solid=False); f = on(e, n, 1.6); doors(m, on(e, n, 1.0), n, 8, 8, L)
        if L == 0: [m.add(lathe([(.95, -2.6), (.95, 0), (.8, .4), (.86, 6.4), (.7, 7), (1.25, 8.6), (1.25, 9.9)], 12, on(on(e, n, 2.2), t, s), False), EGT, angle=40, solid=False) for s in (-3.2, 3.2)]


def ibn_andalusia(m, L, D, to, r):
    P = ccw(D['mall']); a = DEG(53.8); S = shapely.make_valid(Polygon(P)); WHT, BLU = st(0xf1ebdd, .88, 0, 75), st(0x2b64a8, .5); TER, SA = st(0xa8583a, .8), st(0xd9b27f, .9, 0, 71); deck = Polygon([to(*p) for p in ((-18461, -22252), (-18514, -22319), (-18397, -22410), (-18352, -22355))]); core = clean(S.difference(deck.buffer(1))); Q = ibn_wall(m, L, core, None, 14.5, BLU)
    d = outer(max(parts(deck.intersection(S)), key=lambda q: q.area)); body(m, d, -2.6, 4.6, st(0x8d857a, .9), GREYR, 0, None, L)
    vault(m, to(-18300, -22590), to(-18300, -22440), 15, 14, 6.5, L); vault(m, to(-18345, -22590), to(-18345, -22460), 11, 14, 5, L)
    # Tunisia: white fortress walls with teeth and blue doors
    for x, y, w in ((-18480, -22510, 34), (-18440, -22534, 26), (-18407, -22420, 22)):
        c, t, n, l = nearest(Q, *to(x, y)); an = math.atan2(t[1], t[0]); e = on(c, n, .6); W = turned(e, an, w, 4.6); body(m, W, -2.6, 17, WHT, BEIR, .8, None, L); f = on(e, n, 2.3); arch(m, f, n, 5.6, 5.2, 3.0, BLU, SA if L < 2 else None, d=.7, band=.8, k=(8, 4, 2)[L], kind='horse')
        for s in (-1, 1): q = on(e, t, s * w / 2); m.add(cyl((*q, -2.6), (*q, 20), 3.4, 3.1, (18, 10, 6)[L], False, True), WHT, angle=40, solid=False); L == 0 and [m.add(box((q[0] + 2.9 * cos(u), q[1] + 2.9 * sin(u), 20.5), (.5, 1.1, 1.2), u), WHT, solid=False) for u in np.arange(0, 6.2, pi / 5)]
        if L == 0: crenels(m, W, 17, WHT, 2, 1.1, 1.0); [arch(m, on(f, t, s * w * .3), n, 2, 2, 1.1, BLU, SA, 7, d=.4, band=.35, k=5, kind='horse') for s in (-1, 1)]
    # Andalusia: towers with tiled roofs and paired horseshoe windows
    for x, y, h in ((-18402, -22622, 24), (-18262, -22600, 22), (-18352, -22622, 19), (-18262, -22505, 20)):
        c, t, n, l = nearest(Q, *to(x, y)); an = math.atan2(t[1], t[0]); e = on(c, n, -2); T = turned(e, an, 11, 11); body(m, T, -2.6, h, SA, BEIR, .5, CRMF, L); hip(m, T, h, 5.6, TER, L, 1.0)
        if L < 2:
            for u, v, l, tt, nn in spans(T, minl=5): g = on(u, tt, l / 2); [arch(m, on(g, tt, s), nn, 2.1, 2.4, 1.3, SHADE_, CRMF if L == 0 else None, h - 6.4, d=.35, band=.35, k=5, kind='horse') for s in (-1.8, 1.8)]
    c, t, n, l = nearest(Q, *to(-18352, -22622)); an = math.atan2(t[1], t[0]); e = on(c, n, .6); body(m, turned(e, an, 52, 5), -2.6, 13, SA, BEIR, .6, CRMF, L); hip(m, turned(e, an, 52, 6), 13.2, 2.4, TER, L, .7); f = on(e, n, 2.5)
    for i in range(7):
        if L < 2: arch(m, on(f, t, (i - 3) * 6.8), n, 4.6, 4.6, 2.6, GLASSF if i % 2 else SHADE_, CRMF if L == 0 else None, d=.5, band=.6, k=(7, 3)[L], kind='horse')
    sign(m, 'IBN BATTUTA MALL', f, n, 10.0, 1.3, LITW, L, 'Sans-Bold', o=.5); sign(m, 'ابن بطوطة مول', on(f, t, 18), n, 10.0, 1.3, LITW, L, 'Sans-Bold', True, o=.5)
    c = to(-18370, -22500); m.add(cyl((*c, 14), (*c, 20), 12, n=(28, 14, 7)[L], cap0=False), SA, angle=40, solid=False); m.add(lathe([(12.6, 20), (12.4, 20.6), (9.6, 24.4), (5, 27.2), (.1, 28.4)], (28, 14, 7)[L], c, False, True), TER, angle=50, solid=False); m.add(cyl((*c, 28.2), (*c, 30), .35, .05, 6), GOLDL, angle=50, solid=False)


def ibn_gate(m, L, D, to, r):
    """Two courts of rooms and offices with a tall gate over the road between them."""
    W, W2, T = st(0xddc6a0, .88, 0, 4), st(0xddc6a0, .88, 0, 75), CRMF; O, F = ccw(D['oaks']), ccw(D['offices'])
    for P in (O, F):
        Q = P if L < 2 else simple(P, 3); body(m, Q, -1.5, 46, W, BEIR, 1.2, T, L)
        if L < 2: ledge(m, Q, 9.4, .8, .5, T); ledge(m, Q, 37, .8, .5, T); arcade(m, P, 0, 6.6, 3.6, 5.4, 2, GLASSF, T, L, minl=9); arcade(m, P, 38.4, 7.6, 3, 3, 1.5, GLASSF, T, L, minl=9)
        if L == 0: balconies(m, P, 14, 36, 7.2, 7.6, 4, 1.2, None, T, L, minl=10)
        for p in P:
            if L < 2 and min(math.dist(p, q) for q in P if q != p) > 13: windtower(m, *[p[i] * .97 + centre(P)[i] * .03 for i in (0, 1)], 44, 55, 6, DEG(r['rot']), W2, T, L)
    # the gate: two broad piers on the pavement side, a vaulted passage 16 m high, and a pavilion on top
    A = ccw(D['arch']); c = centre(A); u = Vector(to(-18599, -22570)) - Vector(to(-18581, -22584)); u.normalize(); ax = (u.x, u.y); road = (-ax[1], ax[0]); an = math.atan2(ax[1], ax[0]); G = turned(c, an, 34, 19); skin(m, [at(G, 24), at(G, 50)], W, cap0=SHADE_, angle=20); body(m, G, 50, 51.5, W2, BEIR, 1, T, L)
    for s in (road, (-road[0], -road[1])):
        f = on(c, s, 9.5); t = (-s[1], s[0]); k = (10, 5, 3)[L]; w = 22; q = [(-w / 2, 13)] + [(w / 2 * -cos(pi * i / (2 * k)), 13 + 11.5 * sin(pi * i / (2 * k)) ** .9) for i in range(1, 2 * k)] + [(w / 2, 13)]; Z = lambda x, z, o=0: (*on(on(f, t, x), s, o), z)
        V = [Z(x, z) for x, z in q] + [Z(x, 25) for x, z in q]; N = len(q); m.add((V, [(i, i + 1, N + i + 1, N + i)[::1] for i in range(N - 1)]), W2, solid=False)
        if L < 2:
            V = [Z(x, z, .7) for x, z in q] + [Z(x * 1.07, 13 + (z - 13) * 1.09 if z > 13 else 13, .7) for x, z in q] + [Z(x, z, -.4) for x, z in q]; m.add((V, [(i, i + 1, N + i + 1, N + i) for i in range(N - 1)] + [(2 * N + i, 2 * N + i + 1, i + 1, i) for i in range(N - 1)]), T, angle=30, solid=False)
            for x in (-10.5, -3.5, 3.5, 10.5): arch(m, on(f, t, x), s, 4.4, 6, 2.2, GLASSF, T, 27, d=.5, band=.5, k=(6, 3)[L])
            for x in (-12, -6, 0, 6, 12): arch(m, on(f, t, x), s, 3, 3.2, 1.5, GLASSF, T, 41, d=.45, band=.4, k=(5, 3)[L])
        sign(m, 'IBN BATTUTA GATE', f, s, 37.4, 1.7, LITW, L, 'Serif-Bold', o=.5, width=28)
    S_ = [on(on(c, road, y), ax, x) for x, y in ((-11, -9.5), (11, -9.5), (11, 9.5), (-11, 9.5))]; k = (10, 5, 3)[L]; arc = [(11 * -cos(pi * i / (2 * k)), 13 + 11.5 * sin(pi * i / (2 * k)) ** .9) for i in range(2 * k + 1)]; V = [(*on(on(c, road, y), ax, x), z) for y in (-9.5, 9.5) for x, z in arc]; N = len(arc); m.add((V + V, [(i, i + 1, N + i + 1, N + i) for i in range(N - 1)] + [(2 * N + i, 3 * N + i, 3 * N + i + 1, 2 * N + i + 1) for i in range(N - 1)]), W2, angle=40, solid=False)
    B = turned(c, an, 20, 14); body(m, B, 51, 56, W2, BEIR, .5, T, L)
    if L < 2: arcade(m, B, 51.4, 4.6, 2.6, 2, 1.2, GLASSF, T, L, minl=6)
    onion(m, c, 55.6, 4.7, st(0x2b7f8f, .4, .2), L, .9, 1.0)
    for q in turned(c, an, 30, 15): m.add(cyl((*q, 51), (*q, 55), 1.5, n=(12, 8, 5)[L]), T, angle=40, solid=False); onion(m, q, 55, 1.5, st(0x2b7f8f, .4, .2), L, .9, 1.1)


# ---------------------------------------------------------------- Dubai Hills Mall
def hills_mall(m, L, D, to, r):
    WH, WHF, BRZ, STO = st(0xe9e6df, .7, 0, 75), st(0xeeebe4, .5, 0, 17), st(0x9a7650, .4, .6), st(0xcbbfa8, .85, 0, 75); P = ccw(D['mall']); Q = P if L == 0 else simple(P, 2.5 if L == 1 else 9); S = shapely.make_valid(Polygon(P)); a = DEG(-39.6); front = lambda p, q, n: n[0] * cos(DEG(50)) + n[1] * sin(DEG(50)) > .6; SKY = st(0xd9dcdc, .4, .3, 79)
    skin(m, [at(Q, -.5), at(Q, 17)], STO, angle=25); W_ = off(Q, 1.6) if L < 2 else Q; skin(m, [at(W_, 17), at(off(Q, 2.2) if L < 2 else Q, 24)], WH, cap0=WHF, angle=25); body(m, W_, 23.2, 24.4, WHF, st(0xc9c6be, .9), 1.4, None, L)
    if L < 2:
        ledge(m, Q, 6.2, .7, 1.4, WHF); ledge(m, W_, 16.6, .5, .5, BRZ); ledge(m, off(Q, 2.2), 23.6, .5, .3, LIT)
        for x, y, l, t, n in spans(Q, front, 7): wall(m, on(on(x, n, .12), t, .4), on(on(x, n, .12), t, l - .4), 0, 6.2, GLASSF); wall(m, on(on(x, n, .12), t, .4), on(on(x, n, .12), t, l - .4), 7, 16.6, GLASSF)
        for x, y, l, t, n in spans(Q, front, 5): k = int(l / (1.9 if L == 0 else 7)); [fin(m, on(x, t, (i + .5) * l / k), n, 7, 16.6, 1.1, .22 if L == 0 else .5, BRZ) for i in range(k)]
        for x, y, l, t, n in spans(Q, lambda p, q, n: not front(p, q, n), 14): k = int(l / 13); [doors(m, on(x, t, (i + .5) * l / k), n, 8, 5.6, 1) for i in range(k)]; [m.add(box((*on(on(x, t, (i + .5) * l / k), n, .1), 11.6), (9, .5, 6.4), math.atan2(t[1], t[0])), BRZ, solid=False) for i in range(k)]
    # skylights over the galleries and the sun panels between them
    c0 = to(-6075, -15879); u, v = rot((1, 0), a), rot((0, 1), a); G = lambda x, y: on(on(c0, u, x), v, y)
    for p, q, w in (((-215, 40), (215, 40), 16), ((-215, -55), (175, -55), 16), ((-120, -110), (-120, 105), 14), ((20, -130), (20, 118), 16), ((140, -100), (140, 95), 14)): vault(m, G(*p), G(*q), w, 23.6, 4.2, L, SKY, STEELW, .8, WHF)
    for x in range(-200, 200, 24 if L == 0 else 48):
        for y in (-118, -92, -28, -6, 14, 70, 92) if L < 2 else ():
            q = turned(G(x, y), a, 20 if L == 0 else 42, 15)
            if S.buffer(-3).contains(Polygon(q)) and min(abs(y - 40), abs(y + 55)) > 15 and min(abs(x - e) for e in (-120, 20, 140)) > (19 if L == 0 else 30): m.add((at(q, 26.4), [(0, 1, 2, 3)]), PANELB, solid=False); m.add((at(q, 26.2), [(3, 2, 1, 0)]), STEELW, solid=False)
    # three glass halls with wide canopies on the north-east front
    for x, y, w in ((-5905, -15835, 38), (-6040, -15725, 30), (-6150, -15632, 28)):
        c, t, n, l = nearest(P, *to(x, y)); n = v; t = (-n[1], n[0]); an = math.atan2(t[1], t[0]); e = on(c, n, 2); B = turned(e, an, w, 12); skin(m, [at(B, -.5), at(B, 27)], GLASSF, cap1=WHF, angle=20); f = on(e, n, 6)
        m.add(box((*on(e, n, 2), 27.6), (w + 5, 18, 1.4), an), WHF, solid=False); canopy(m, f, n, w * .8, 9, 6.6, WHF, L, 4, .8)
        if L == 0: [m.add(box((*on(on(f, n, .1), t, s), 13.5), (.3, .5, 27), an), BRZ, solid=False) for s in np.linspace(-w / 2, w / 2, int(w / 3) + 1)]; m.add(box((*on(e, n, 11), 26.85), (w + 4.4, .12, .12), an), LIT, solid=False)
        if w > 28: sign(m, 'DUBAI HILLS MALL', on(f, n, 4), n, 28.5, 2.3, LITW, L, 'Sans-Bold', o=.3, width=w); sign(m, 'دبي هيلز مول', on(f, n, .2), n, 21.5, 2.1, LITW, L, 'Sans-Bold', True, o=.5)
    # the Storm coaster: a launch shaft through the roof with the track around it
    c = to(-5862, -15993); q = turned(c, a, 13, 13); REDT = st(0xd23a2c, .4, .2); STG = st(0x5b6770, .5, .5)
    body(m, turned(c, a, 46, 40), 23, 30, st(0x4d5a66, .5, .3, 12), st(0x8d9296, .8), .8, BRZ, L)
    for p in q: bar(m, (*p, 29), (*p, 49), .45, STG, 6 if L == 0 else 4)
    if L < 2:
        for i in range(5):
            z = 30 + i * 4.75
            for j in range(4): a_, b_ = q[j], q[(j + 1) % 4]; bar(m, (*a_, z), (*b_, z), .22, STG, 4); L == 0 and i < 4 and bar(m, (*a_, z), (*b_, z + 4.75), .18, STG, 4)
        top = [(c[0], c[1], 30), (c[0], c[1], 42), (*on(c, u, 2.5), 49.6), (*on(c, u, 8), 50.4), (*on(c, u, 12), 46), (*on(c, u, 13), 30)]; pth = spline(top, (8, 4)[L])
        for s in (-.6, .6): m.add(tube([tuple(Vector(p) + Vector((v[0] * s, v[1] * s, 0))) for p in pth], .2, 6 if L == 0 else 4), REDT, angle=60, solid=False)
        m.add(tube([(p[0] - u[0] * .5, p[1] - u[1] * .5, p[2]) for p in pth], .34, 6 if L == 0 else 4), REDT, angle=60, solid=False)
    else: m.add(box((*c, 40), (6, 6, 22), a), STG, solid=False)
    for p in q: m.add(cyl((*p, 48.8), (*p, 51.8), .3, .05, 5), STG, angle=60, solid=False)
    # round pavilion by the drop-off, and the decks of the car park
    C = ccw(D['pavilion']); c = centre(C); n = (36, 18, 8)[L]; m.add(cyl((*c, -.5), (*c, 9.5), 19.5, n=n, cap0=False, cap1=False), STO if L else GLASSF, angle=40, solid=False); R = [ell(q, q, n, c) for q in (19.5, 22.2, 22.2, 15, 14)]; skin(m, [at(p, z) for p, z in zip(R, (9.2, 9.5, 11, 11.4, 13.5))], WHF, cap1=SKY, angle=40)
    if L == 0: [fin(m, (c[0] + 19.4 * cos(i * pi / 24), c[1] + 19.4 * sin(i * pi / 24)), (cos(i * pi / 24), sin(i * pi / 24)), 0, 9.4, 1.2, .25, BRZ) for i in range(48)]
    K = ccw(D['park']); K = K if L < 2 else simple(K, 8); skin(m, [at(off(K, -1.2) if L < 2 else K, -.5), at(off(K, -1.2) if L < 2 else K, 13)], st(0x2c2d2e, .9) if L < 2 else STO, cap1=GREYR, angle=25)
    if L < 2: [ledge(m, off(K, -1.3), 3.3 * i + (.1 if i else -.4), 1.2, 1.3, WHF) for i in range(5)]


# ---------------------------------------------------------------- Alserkal Avenue, Concrete, 3D World
def shed(m, L, P, h, col, roofc, seed, step=12.0):
    """A row of Al Quoz warehouses: corrugated walls, twin pitched roofs with gutters, roller doors, canopies and big windows."""
    r = np.random.default_rng(seed); P = ccw(P); g = shapely.minimum_rotated_rectangle(Polygon(P)); q = ccw([tuple(p) for p in list(g.exterior.coords)[:-1]])
    if math.dist(q[0], q[1]) < math.dist(q[1], q[2]): q = q[1:] + q[:1]
    W = st(col, .7, .25, 73); T = st(0x3c4043, .6, .3); RF = st(roofc, .55, .4, 73); Q = P if L < 2 else q; skin(m, [at(Q, -.5), at(Q, h)], W, angle=25); a, b, c, d = [Vector(p) for p in q]; w = (d - a).length; k = 2 if w > 24 else 1; e = (d - a) / w
    for i in range(k):
        x0, x1 = a + e * w * i / k, a + e * w * (i + 1) / k; xm = (x0 + x1) / 2; o = b - a; z1 = h + w / k * .13; V = [(*x0, h), (*xm, z1), (*x1, h), (*(x0 + o), h), (*(xm + o), z1), (*(x1 + o), h)]; l = o.length; s = w / k / 2
        m.add((V, [(0, 3, 4, 1), (1, 4, 5, 2)]), RF, solid=False, uv=[[(0, 0), (l, 0), (l, s), (0, s)], [(0, s), (l, s), (l, 0), (0, 0)]]); m.add((V, [(0, 1, 2), (5, 4, 3)]), W, solid=False)
        if L < 2: m.add(box((*((xm + xm + o) / 2), z1 + .15), (l, .8, .35), math.atan2(o.y, o.x)), T, solid=False)
        if L == 0:
            for j in range(int(l / 14)): p = xm + o * (j + .5) / int(l / 14); m.add(cyl((*p, z1), (*p, z1 + .55), .55, n=8), STEELW, angle=40, solid=False)
    if L == 2: return
    ledge(m, Q, h - .5, .6, .18, T)
    for x, y, l, t, n in spans(P, minl=10):
        c_ = max(1, int(l / step)); an = math.atan2(t[1], t[0])
        for i in range(c_):
            p = on(x, t, (i + .5) * l / c_); u = r.random(); s = l / c_
            if u < .45: m.add(box((*on(p, n, .02), 2.3), (4.6, .18, 4.6), an), st([0x5b6166, 0x8f979c, 0x2f3a40, 0xa9482f, 0x2e5f73][int(r.integers(5))], .55, .3, 73), solid=False)
            elif u < .8: doors(m, p, n, 5.6, 4.4, L)
            else: doors(m, on(p, t, -1.6), n, 2.4, 2.8, L); wall(m, on(on(p, n, .1), t, .6), on(on(p, n, .1), t, 4.2), 1, 4.2, GLASSF)
            if L == 0:
                if u < .8: canopy(m, p, n, 6.2, 1.5, 4.9, T, 1)
                m.add(box((*on(on(p, t, s * .40), n, .14), h - 1.7), (1.5, .16, .9), an), STEELW, solid=False); wall(m, on(on(p, n, .08), t, -2.6), on(on(p, n, .08), t, 2.6), h - 2.0, h - .9, GLASSF)
                bar(m, (*on(on(x, t, i * s + .4), n, .12), 0), (*on(on(x, t, i * s + .4), n, .12), h - .4), .09, T, 5)


def alserkal(m, L, D, to, r):
    C = [0xc7cbcc, 0xb9bfc1, 0xd4d3cd, 0xa9b0b4, 0xcfd2d2, 0xbfc3c4, 0x8f979b, 0xd9d6cf, 0xb4babd]
    for i in range(9): shed(m, L, D[f'w{i}'], (8, 8.2, 8.4, 8.2, 8.6, 8.2, 7.2, 8, 7)[i], C[i], (0xc9cdce, 0xb5babb, 0xd2d3d0)[i % 3], i)
    c, t, n, l = nearest(ccw(D['w0']), *to(-7570, -11270)); f = on(c, n, .3); an = math.atan2(t[1], t[0]); m.add(box((*f, 7.5), (24, .7, 4.6), an), st(0x24282a, .6), solid=False); g = on(f, n, .35); sign(m, 'ALSERKAL AVENUE', g, n, 6.1, 1.35, LITW, L, 'Sans-Bold', o=.2, width=22); sign(m, 'السركال أفنيو', g, n, 8.2, 1.1, LITW, L, 'Sans-Bold', True, o=.2)
    if L < 2: m.add(box((*on(f, n, -.2), 10.35), (.3, .3, 1.1), an), STEELW, solid=False)
    else: m.add(box((*on(f, n, -.2), 10.2), (.5, .5, 1.4), an), STEELW, solid=False)


def concrete(m, L, D, to, r):
    """The hall by OMA: rough concrete with bits of glass in it, and one long side of four turning walls of polycarbonate, two of them open."""
    P = ccw(D['hall']); RC = st(0x6d6a64, .95, 0, 77); PC = st(0xe6ece9, .25, 0, 74); DK = st(0x2c2e30, .5, .5); c, t, n, l = nearest(P, *to(-7561, -11395)); E = list(edges(P)); fr = max(E, key=lambda e: e[4][0] * n[0] + e[4][1] * n[1])
    a, b, l, t, n = fr; an = math.atan2(t[1], t[0]); body(m, P, 8, 10.5, RC, st(0x8c8a84, .95), .8, None, L)
    for x, y, l2, t2, n2 in E:
        if (x, y) != (a, b): wall(m, x, y, -.4, 8, RC)
    h = 7.9; w = (l - 2.4) / 4; B = on(a, n, -5); inner = [(*a, 0), (*b, 0), (*on(b, n, -9), 0), (*on(a, n, -9), 0)]; m.add((inner, [(0, 1, 2, 3)]), st(0x9d9a93, .5), solid=False); m.add(([(x, y, 7.98) for x, y, _ in inner], [(3, 2, 1, 0)]), st(0xb8b6b0, .8, 0, 17), solid=False); wall(m, on(a, n, -9), on(b, n, -9), 0, 8, st(0xe9e7e2, .8, 0, 17))
    for p, s in ((a, 1), (b, -1)): m.add(box((*on(on(p, t, s * .6), n, -.35), 4), (1.2, .7, 8), an), RC, solid=False); wall(m, *((on(p, n, -9), p) if s > 0 else (p, on(p, n, -9))), 0, 8, st(0xd9d7d0, .8, 0, 17))
    for i in range(4):
        q = on(on(a, t, 1.2 + (i + .5) * w), n, -.35); turn = DEG(82) if i in (1, 2) else 0; m.add(box((*q, h / 2 + .05), (w - .12, .26, h), an + turn), PC, solid=False, uv=None if L == 2 else [[(0, 0), (w, 0), (w, h), (0, h)]] * 6)
        if L < 2:
            d = rot((1, 0), an + turn); [m.add(box((*on(q, d, s * (w / 2 - .1)), h / 2 + .05), (.12, .32, h), an + turn), DK, solid=False) for s in (-1, 1)]; [m.add(box((*q, z), (w - .1, .32, .14), an + turn), DK, solid=False) for z in (.12, h * .5, h)]
    if L == 0:
        g = np.random.default_rng(1)
        for x, y, l2, t2, n2 in E: # glints of glass and mirror in the sprayed concrete
            for i in range(150): p = on(on(x, t2, g.uniform(.3, l2 - .3)), n2, .012); z = g.uniform(8.1 if (x, y) == (a, b) else .4, 10.3); k = g.uniform(.04, .12); m.add(([(*on(p, t2, -k), z), (*on(p, t2, k * .7), z - k * .6), (*on(p, t2, k * .3), z + k)], [(0, 1, 2)]), st([0xe8f2f2, 0xbfd8d4, 0xf4efe0][i % 3], .08, .6), solid=False)
        for i in range(3): m.add(box((*on(on(a, t, l * (i + .5) / 3), n, -7), 7.8), (8, .1, .1), an), LITW, solid=False)
    s = E[(E.index(fr) + 1) % len(E)]; p = on(on(s[0], s[3], s[2] / 2), s[4], .02); doors(m, p, s[4], 6, 3.4, L); sign(m, 'CONCRETE', on(s[0], s[3], s[2] / 2), s[4], 5.4, .9, st(0xd8d6d0, .6), L, 'Sans-Bold', o=.2)


def selfie_3d(m, L, D, to, r):
    P = ccw(D['hall']); W, T = st(0xe4e2dc, .7, .1, 73), st(0x2b2f36, .6); shed(m, L, P, 8.4, 0xdfe0dd, 0xc9cdce, 7, 13); c, t, n, l = nearest(P, *to(-6757, -9356)); an = math.atan2(t[1], t[0]); a, b, l, t, n = min((e for e in edges(P) if e[2] > 12), key=lambda e: LineString(e[:2]).distance(Point(c))); w = min(26, l - 2); f = on(on(a, t, l / 2), n, .5)
    m.add(box((*f, 5.2), (w, 1.2, 11.4), an), T, solid=False); g = on(f, n, .62); K = (0xe2452f, 0xf3b62a, 0x25a7b4, 0x7c4fb0); F = lambda x, z: (*on(g, t, x), z)
    if L < 2: # painted cubes that look solid: three tones on every face
        s = 1.5 if L == 0 else 3.0; hx = s * .866; row = 0; z = .4
        while z + s * 1.0 < 7.2:
            x = -w / 2 + hx + (hx if row % 2 else 0)
            while x + hx < w / 2 + .01:
                if abs(x) > 3.6 or z > 4.0:
                    q = [F(x, z), F(x + hx, z + s * .5), F(x + hx, z + s * 1.5), F(x, z + s * 2), F(x - hx, z + s * 1.5), F(x - hx, z + s * .5), F(x, z + s)]; k = K[(row * 2 + int((x + 40) / hx)) % 4]; sh = lambda v: st(int(((k >> 16) & 255) * v) << 16 | int(((k >> 8) & 255) * v) << 8 | int((k & 255) * v), .7, 0, 17)
                    if z + s * 2 <= 7.9: m.add((q, [(6, 2, 3, 4)]), sh(1), solid=False); m.add((q, [(0, 1, 2, 6)]), sh(.68), solid=False); m.add((q, [(5, 0, 6, 4)]), sh(.42), solid=False)
                x += 2 * hx
            z += s * 1.5; row += 1
    doors(m, g, n, 6, 3.6, L); L < 2 and canopy(m, g, n, 7, 2, 3.9, st(0xf3b62a, .6), L, 2, .3); sign(m, '3D WORLD', g, n, 8.7, 1.5, LITW, L, 'Sans-Bold', o=.25); sign(m, 'SELFIE MUSEUM DUBAI', g, n, 7.7, .62, LITW, L, 'Sans-Bold', o=.25)


MODELS = dict(mall_emirates=mall_emirates, ski_dubai=ski_dubai, kempinski_moe=kempinski_moe, sheraton_moe=sheraton_moe, ibn_china=ibn_china, ibn_persia=ibn_persia, ibn_andalusia=ibn_andalusia, ibn_gate=ibn_gate, hills_mall=hills_mall, alserkal=alserkal, concrete=concrete, selfie_3d=selfie_3d)
if __name__ == '__main__': run(MODELS, sys.argv[1:])
