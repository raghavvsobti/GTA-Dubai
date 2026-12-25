"""Gardens, lakes, desert and Hatta: Miracle Garden, Butterfly Garden, Al Qudra Lakes, Love Lake, the Desert Conservation Reserve, a desert camp, Hatta Dam, Hatta Heritage Village and the Hatta Sign.

  python sights_nature.py <out folder> [ids...]   writes one file per sight with near, mid and far, the rows of data/sights/nature.json
                                                  and the places of the plants in src/render/models/sights/nature_plants.json
Outlines are from OpenStreetMap and Overture (sights_nature_plans.json), heights of the ground from the map tiles. The planting inside the outlines,
the arches, the pattern of the mosaic and the animals are our own drawing. Shapes and facade kinds: sights_nature_kit.py.
"""
from sights_nature_kit import *
N, PLANT = {}, {}
WHITE, CONC, STEEL, GALV, GREEN, GOLD = st(0xeeeae0, .7), st(0xb9b1a3, .88), st(0x6d7276, .4, .7), st(0x9a9fa3, .45, .6), st(0x2f6b45, .5, .2), st(0xd2a24a, .4, .5)
ROCK, SAND = st(0x5a4b42, .93, 0, 97), st(0xffffff, .96, 0, 90)


def sight(i, plan, x, y, rot, **row):
    def put(f): N[i] = dict(f=f, s=Site(plan, x, y, rot), row=dict(id=i, x=x, y=y, rot=rot, **row)); return f
    return put
def plant(i, kind, x, y, z, k=1.0): PLANT.setdefault(i, []).append([('datePalm', 'washingtonia', 'ghaf', 'neem', 'bougainvillea', 'hedge', 'shrub', 'flowers').index(kind), round(x, 2), round(y, 2), round(z, 2), round(k, 2), round((x * 1.7 + y * 2.3) % 6.28, 2)])
def rough(P, a, seed=0): q = np.random.default_rng(seed); return [(p[0] + float(q.uniform(-a, a)), p[1] + float(q.uniform(-a, a))) for p in P]


# ---------------------------------------------------------------- 62 Dubai Miracle Garden
@sight('miracle_plane', 'garden', -5555, -20430.5, 45, name='Flower Aircraft, Dubai Miracle Garden', ar='طائرة الزهور، حديقة المعجزة دبي', hi='फूलों का विमान, दुबई मिरेकल गार्डन', clear=0, height_note='No published height. The tail of the real aircraft type is 24.1 m above the ground on its wheels; here the body rests lower, as on photos.')
def plane(m, L, s):
    # Outline of the map: 73 m long, nose to the south east. The body is white, flowers cover it in bands.
    P = [s.L(p) for p in PLANS['garden']['building'][25][3]]; A = np.array(P); c = A.mean(0); w, v = np.linalg.eigh(np.cov((A - c).T)); ax = v[:, 1]
    s.nose = None; a = math.atan2(ax[1], ax[0]); tip = max(P, key=lambda p: (Vector(p) - Vector(c)).dot(Vector(ax))); n = (26, 14, 7)[L]
    U = lambda x, y: tuple(Vector(c) + Vector(rot((x, y), a)))
    X = [Vector(p) - Vector(c) for p in P]; t = [q.dot(Vector(ax)) for q in X]; lo, hi = min(t), max(t); wide = [abs(q.dot(Vector((-ax[1], ax[0])))) for q in X]; k = t[int(np.argmax(wide))]; d = 1 if k < (lo + hi) / 2 + 3 else -1  # wing tips sweep back from the nose
    l = hi - lo; o = (lo + hi) / 2; M = lambda x, y, z: (*U(o + d * (x - l / 2), d * y), z); f = l / 72.7; W = max(wide)
    st_ = [(0, 4.6, .25, .3), (1.2, 4.7, 1.5, 1.7), (3.5, 5.0, 2.6, 3.0), (7, 5.4, 3.35, 3.95), (12, 5.6, 3.57, 4.2), (24, 5.6, 3.57, 4.2), (36, 5.6, 3.57, 4.2), (47, 5.65, 3.57, 4.2), (54, 6.1, 3.2, 3.65), (61, 6.9, 2.4, 2.7), (67, 7.7, 1.5, 1.6), (71.6, 8.3, .55, .6)]
    if L == 0: st_ = [tuple(np.interp(x, [q[0] for q in st_], [q[j] for q in st_]) for j in range(4)) for x in sorted({*[q[0] for q in st_], *np.arange(9, 70, 2.6)})]
    R = [[M(x * f, w_ * sin(2 * pi * j / n), z + h * cos(2 * pi * j / n)) for j in range(n)] for x, z, w_, h in st_]; V, F = loft(R)
    pal = [WHI, WHI, PINK, WHI, WHI, RED_, WHI, WHI, LILAC, WHI]; g = {}
    for fa in F:
        q = np.mean([V[i] for i in fa], 0); x = st_[min(min(fa) // n, len(st_) - 1)][0]; b = 0x3f7a2e if q[2] < 2.7 else pal[int(x / 4.0) % len(pal)] if q[2] < 8.4 else WHI if (int(x / 7) % 3) else PINK; g.setdefault(b, []).append(fa)
    for b, fs in g.items(): m.add((V, fs), flower(b), angle=80, solid=False, uv=[[(math.dist(V[i][:2], U(o - d * l / 2, 0)), (V[i][2] + (V[i][0] + V[i][1]) * .3)) for i in fa] for fa in fs])
    def foil(root, tip_, c0, c1, z0, z1, th, col, up=False):
        E = [(0, 0), (.12, .55), (.4, .62), (.75, .3), (1, 0), (.7, -.2), (.35, -.35), (.1, -.3)] if L == 0 else [(0, 0), (.3, .6), (1, 0), (.3, -.35)] if L == 1 else [(0, 0), (.35, .5), (1, 0), (.35, -.3)]; k_ = (8, 3, 1)[L]; R = []
        for i in range(k_ + 1):
            u = i / k_; x, y, z, ch = (root[0] + (tip_[0] - root[0]) * u, root[1] + (tip_[1] - root[1]) * u, z0 + (z1 - z0) * u, c0 + (c1 - c0) * u); R.append([M((x + e[0] * ch) * f, y + (e[1] * th * ch if up else 0), z + (0 if up else e[1] * th * ch)) for e in E])
        V, F = loft(R); m.add((V, F), flower(col), angle=60, uv=[[(V[i][0] * .7 + V[i][2], V[i][1] + V[i][0] * .7) for i in fa] for fa in F])
    for y in (-1, 1): foil((23, y * 3.0), (45.5, y * W), 17, 4.2, 4.4, 8.0, .13, 0x4c8a35); foil((61, y * 1.6), (69.5, y * 14.6), 9.5, 3.2, 8.6, 9.9, .10, WHI)
    foil((55, 0), (68, 0), 13.5, 5.2, 9.2, 20.6, .08, MAG, True)
    for y, x in ((-1, 27), (1, 27), (-1, 35), (1, 35)):
        yy = y * (14.8 if x == 27 else 25.7); zz = 3.1 if x == 27 else 4.4; k_ = (18, 10, 6)[L]; R = [[M((x + dx) * f, yy + r * sin(2 * pi * j / k_), zz + r * cos(2 * pi * j / k_)) for j in range(k_)] for dx, r in ((-2.4, 1.55), (-1.9, 1.85), (0, 1.9), (2.6, 1.45), (4.2, .8))]; V, F = loft(R, False, True); m.add((V, F), flower(YEL if x == 27 else ORA), angle=60, uv=[[(V[i][0] + V[i][2], V[i][1]) for i in fa] for fa in F])
        m.add(([M((x - 1.9) * f, yy + 1.55 * sin(2 * pi * j / k_), zz + 1.55 * cos(2 * pi * j / k_)) for j in range(k_)], [tuple(range(k_)), tuple(range(k_))[::-1]]), SHADE, solid=False)
        if L < 2: m.add(tube([M((x + 1) * f, yy, zz + 1.5), M((x + 3.5) * f, yy, zz + 3.0)], .5, 6), flower(0x4c8a35), solid=False); bar(m, M(x * f, yy, -.3), M(x * f, yy, zz - 1.6), .35, STEEL, 8)
    if L == 0:  # cockpit glass and cabin windows peep out of the flowers
        for y in (-1, 1): m.add(([M(2.4 * f, y * 2.05, 6.6), M(3.9 * f, y * 2.72, 6.9), M(3.7 * f, y * 2.35, 7.5), M(2.7 * f, y * 1.75, 7.15)], [(0, 1, 2, 3), (3, 2, 1, 0)]), st(0x10161c, .08, .2), solid=False)
        for i in range(44): x = 9 + i * 1.02; w_, z, h = (float(np.interp(x, [q[0] for q in st_], [q[j] for q in st_])) for j in (2, 1, 3)); [m.add(box(M(x * f, y * (w_ * .985 + .02), z + .5), (.3, .12, .42), a), st(0x1b2228, .12, .2), solid=False) for y in (-1, 1) if i % 9]; [m.add(box(M(x * f, y * (w_ * .86 + .02), z + h * .52), (.3, .12, .40), a), st(0x1b2228, .12, .2), solid=False) for y in (-1, 1) if i % 9 and x < 48]
    for x in (8, 30, 50): bar(m, M(x * f, 0, -.3), M(x * f, 0, 2.2), .8 if x > 8 else .5, STEEL, (10, 6, 4)[L]) if L < 2 else None


def umbrella(m, c, r, h, col, L, seed=0):
    n = (12, 8, 5)[L]; a = seed * .7; R = [[(c[0] + rr * cos(a + 2 * pi * i / n), c[1] + rr * sin(a + 2 * pi * i / n), c[2] + h - dz - (.10 * r * (i % 2) if rr > r * .9 else 0)) for i in range(n)] for rr, dz in ((r, r * .34), (r * .6, r * .10), (.05, 0))]
    m.add(loft(R, False, True), st(col, .7), angle=80, solid=False); m.add((R[0] + [(c[0], c[1], c[2] + h - .05)], [((i + 1) % n, i, n) for i in range(n)]), st(col, .8), solid=False)
    if L == 0: bar(m, (c[0], c[1], c[2] + h - r * .9), (c[0], c[1], c[2] + h + .15), .03, WOODD, 4)


@sight('miracle_castle', 'garden', -5648, -20490, 0, name='Flower Castle, Dubai Miracle Garden', ar='قلعة الزهور، حديقة المعجزة دبي', hi='फूलों का किला, दुबई मिरेकल गार्डन', clear=4, height_note='No published height. 15.5 m is an estimate from photos; the outline is from the map.')
def castle(m, L, s):
    P = ccw([s.L(p) for p in PLANS['garden']['building'][3][3]]); c = centre(P); r = min(math.dist(p, c) for p in P) * .92; CREAM = st(0xe8dcc4, .8); ROOF = [0x8d3f8f, 0x3c6fae, 0xb8335f]
    n = (24, 14, 8)[L]; O = lambda q, r_, z, k=n: [(q[0] + r_ * cos(2 * pi * i / k), q[1] + r_ * sin(2 * pi * i / k), z) for i in range(k)]
    skin(m, [O(c, r * .78, -.6), O(c, r * .78, 1.6)], RUB, v=[0, 2.2]); skin(m, [O(c, r * .77, 1.5), O(c, r * .74, 6.2)], CREAM, v=[0, 5]); skin(m, [O(c, r * .80, 6.2), O(c, r * .80, 6.7), O(c, r * .70, 6.7)], CREAM, angle=30); m.add((O(c, r * .70, 6.6), [tuple(range(n))]), CREAM, solid=False)
    def turret(q, rr, h, hr, col, k):
        k_ = (16, 10, 6)[L]; skin(m, [O(q, rr * 1.06, -.5, k_), O(q, rr, 1.4, k_), O(q, rr * .94, h, k_), O(q, rr * 1.16, h + .5, k_), O(q, rr * 1.16, h + 1.0, k_)], CREAM, v=[0, 2, h, h + .5, h + 1], angle=35)
        R = [O(q, rr * 1.34, h + .95, k_), O(q, rr * .62, h + .95 + hr * .5, k_), O(q, .06, h + .95 + hr, k_)]; V, F = loft(R); m.add((V, F), flower(col), angle=70, uv=[[(V[i][0] + V[i][1], V[i][2]) for i in f] for f in F])
        if L == 0:
            for i in range(6): t = 2 * pi * i / 6 + k; m.add(box((q[0] + rr * .955 * cos(t), q[1] + rr * .955 * sin(t), h * .68), (.16, .5, 1.1), t), SHADE, solid=False)
            bar(m, (*q, h + .9 + hr), (*q, h + 2.1 + hr), .03, GOLD, 4); m.add(([(*q, h + 2.1 + hr), (q[0] + .9, q[1] + .2, h + 1.9 + hr), (*q, h + 1.6 + hr)], [(0, 1, 2), (2, 1, 0)]), st(YEL, .8), solid=False)
    for i in range(5): t = 2 * pi * i / 5 + .3; turret((c[0] + r * .80 * cos(t), c[1] + r * .80 * sin(t)), r * .20, 5.4 + (i * 1.7) % 2.4, 3.0, ROOF[i % 3], i)
    turret(c, r * .30, 10.0, 4.4 if L == 0 else 5.6, 0xc03f86, 9)
    for i in range(5):  # flower skirts and gates between the towers
        t = 2 * pi * (i + .5) / 5 + .3; q = (c[0] + r * .86 * cos(t), c[1] + r * .86 * sin(t)); V, F = lathe([(r * .30, 0.0), (r * .28, 1.0), (r * .18, 1.9), (.02, 2.2)], (10, 7, 4)[L], q, False, False); m.add((V, F), flower((RED_, YEL, PINK, LILAC, ORA)[i]), angle=80, uv=[[(V[j][0] + V[j][2], V[j][1]) for j in f] for f in F])
        if L == 0: R = Vector((-sin(t), cos(t))); a_ = Vector(c) + Vector((cos(t), sin(t))) * (r * .775 + .05); pts = [(*(a_ + R * (.9 * cos(u))), 3.0 + 1.7 * sin(u)) for u in np.linspace(0, pi, 9)]; m.add((pts, [tuple(range(9))]), SHADE, solid=False)


GATE = (-5705.6, -20411.5); ROUND = (0, 1, 2, 4, 26, 27, 29, 30, 31, 32, 33, 34, 35, 36, 37)
@sight('miracle_garden', 'garden', -5600, -20500, 0, name='Dubai Miracle Garden', ar='حديقة المعجزة دبي', hi='दुबई मिरेकल गार्डन', clear=0, height_note='No published height. 9 m is the top of our flower arches.')
def garden(m, L, s):
    pal = [(PINK, WHI, MAG), (RED_, YEL, RED_), (VIO, WHI, LILAC), (ORA, YEL, RED_), (MAG, PINK, WHI), (WHI, RED_, PINK), (YEL, VIO, YEL), (LILAC, MAG, PINK)]; keep = [P for _, _, _, [P, *_] in s.rows('building', shape='poly')]; q = np.random.default_rng(5)
    G = [r for r in s.rows('land_use', ('garden',), 'poly')]; big = []
    for i, (_, _, _, [P, *_]) in enumerate(G):
        c = centre(P); a = abs(sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(P, P[1:] + P[:1]))) / 2
        if a > 9000 or a < 12: continue
        if min(s.road(*p) for p in P) < .4: continue
        P = P if len(P) < 24 or L == 0 else P[::(2, 4)[L - 1]] if len(P) > (24, 12)[L - 1] else P
        if L == 2 and a < 700 or L == 1 and a < 90: continue
        h = [k for k in keep if inside(P, *centre(k))]
        try: bed(m, s, P, pal[i % 8], L, .55 if a > 60 else .9, 1.9 if a < 900 else 3.6, i, step=None if not h else None)
        except Exception as e: print('bed', i, e)
        if a > 300: big.append((c, a, P))
    # flower arches in a row over the way from the gate to the aircraft
    def arch(c, a, w, h, r, cols, k):
        n = (15, 9, 5)[L]; d = (cos(a), sin(a)); z = s.g(*c); pts = [(c[0] + d[0] * w * cos(t), c[1] + d[1] * w * cos(t), z - .3 + (h - r) * sin(t) ** .8 if 0 < t < pi else z - .3) for t in np.linspace(0, pi, n)]; bush_tube(m, pts, r, cols, L, k)
    way = smooth_line([s.L(p) for p in ((-5697, -20409), (-5684, -20414), (-5672, -20410), (-5662, -20408))], 1); Q = even(way, 4.6 if L < 2 else 14)
    for i, (a, b) in enumerate(zip(Q, Q[1:])): arch(a, math.atan2(b[1] - a[1], b[0] - a[0]) + pi / 2, 3.4, 5.4, .62, pal[i % 8], i)
    # hearts over the middle walk
    for i, (x, y, ang) in enumerate(((-5629, -20478, .4), (-5622, -20478.5, .4), (-5601, -20498, 1.2), (-5598, -20505, 1.2), (-5545, -20480, .9))):
        c = s.L((x, y)); z = s.g(*c); d = (cos(ang), sin(ang)); n = (24, 14, 8)[L]; pts = [(c[0] + d[0] * hx, c[1] + d[1] * hx, z - .5 + hz) for hx, hz in (heart(t, 3.3) for t in np.linspace(0, 2 * pi, n + 1)[:-1])]; pts = pts[n // 2:] + pts[:n // 2]; bush_tube(m, pts + pts[:1], .50, [(RED_,), (PINK, WHI), (MAG,), (RED_, WHI), (PINK,)][i], L, i)
    # giant flower heads and peacock fans on the large beds
    for i, (c, a, P) in enumerate(big[::3] if L == 2 else big):
        if not inside(P, *c) or any(edge(k, *c) < 8 or inside(k, *c) for k in keep): c = max(((float(q.uniform(min(p[0] for p in P), max(p[0] for p in P))), float(q.uniform(min(p[1] for p in P), max(p[1] for p in P)))) for _ in range(60)), key=lambda c: (edge(P, *c) if inside(P, *c) else -1) + min(0, min(edge(k, *c) if not inside(k, *c) else -9 for k in keep) - 8))
        if edge(P, *c) < 3 or not inside(P, *c): continue
        z = s.g(*c); k = i % 3
        if k == 0:  # mound with a spiral of colours
            r = min(7, edge(P, *c) * .8); prof = [(r, 0), (r * .8, r * .25), (r * .52, r * .5), (r * .28, r * .72), (.05, r * .86)]
            for j in range(4): V, F = lathe([prof[j], prof[j + 1]], (20, 10, 6)[L], c, False, False); V = [(x, y, z + .4 + h) for x, y, h in V]; m.add((V, F), flower(pal[i % 8][j % 3]), angle=80, uv=[[(V[u][0] + V[u][2], V[u][1]) for u in f] for f in F])
        elif k == 1:  # standing blossom with petals
            h = 6.2; bar(m, (*c, z), (*c, z + h), .22, flower(0x3f7a2e), (8, 5, 3)[L]); a0 = float(q.uniform(0, 6)); r1, r2 = Vector((cos(a0), sin(a0), .25)).normalized(), None; nrm = Vector((-sin(a0), cos(a0), .7)).normalized(); r1 = Vector((cos(a0), sin(a0), 0)); r2 = nrm.cross(r1)
            for j in range(7): t = 2 * pi * j / 7; o_ = Vector((*c, z + h)); D = r1 * cos(t) + r2 * sin(t); T = -r1 * sin(t) + r2 * cos(t); V = [o_ + D * .5 - T * .35, o_ + D * .5 + T * .35, o_ + D * 1.7 + T * .85 + nrm * .25, o_ + D * 2.5 + nrm * .1, o_ + D * 1.7 - T * .85 + nrm * .25]; m.add(([tuple(v) for v in V], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)]), flower(pal[i % 8][0]), solid=False, uv=[[(t_, u_) for t_, u_ in ((0, 0), (.7, 0), (1.2, 1.2), (.3, 2), (-.5, 1.2))], [(-.5, 1.2), (.3, 2), (1.2, 1.2), (.7, 0), (0, 0)]])
            V, F = lathe([(.9, 0), (.75, .35), (.02, .55)], (12, 8, 5)[L], (0, 0), False, False); m.add(([tuple(o_ + r1 * x + r2 * y + nrm * zz) for x, y, zz in V], F), flower(YEL), angle=80, uv=[[(V[u][0], V[u][1]) for u in f] for f in F])
        else:  # peacock with its fan open
            a0 = float(q.uniform(0, 6)); D = Vector((cos(a0), sin(a0))); n = (13, 9, 5)[L]
            for j, (r0, r1, c_) in enumerate(((1.0, 2.7, 0x2f7f58), (2.7, 4.2, VIO), (4.2, 5.4, 0x2d9a86))): A = [(c[0] + D.x * r1 * cos(t), c[1] + D.y * r1 * cos(t), z + .5 + r1 * sin(t)) for t in np.linspace(.12, pi - .12, n)]; B = [(c[0] + D.x * r0 * cos(t), c[1] + D.y * r0 * cos(t), z + .5 + r0 * sin(t)) for t in np.linspace(.12, pi - .12, n)]; V = A + B; F = [(i_, i_ + 1, n + i_ + 1, n + i_) for i_ in range(n - 1)]; uv = [((V[i_][0] - c[0]) * D.x + (V[i_][1] - c[1]) * D.y, V[i_][2]) for i_ in range(2 * n)]; surf(m, V, F, flower(c_), uv=uv, two=True)
            nn = Vector((-D.y, D.x)); b = Vector(c) + nn * 1.0; bush_tube(m, [(*b, z + .3), (*(b + nn * .3), z + 1.6), (*(b + nn * .9), z + 2.4), (*(b + nn * .8), z + 3.4), (*(b + nn * 1.4), z + 3.6)], .5 if L else .55, (0x2459a8,), L, 3)
    for i in ROUND if L < 2 else ():  # small round pavilions of the map: a dome of flowers on posts
        P = s.L(centre(PLANS['garden']['building'][i][3])), min(3.0, edge(PLANS['garden']['building'][i][3], *centre(PLANS['garden']['building'][i][3])) * 1.0); c, r = P; z = s.g(*c); n = (12, 6, 4)[L]; V, F = lathe([(r, 2.5), (r * .97, 3.0), (r * .62, 4.0), (.02, 4.6)] if L == 0 else [(r, 2.5), (r * .8, 3.7), (.02, 4.6)][:(3, 3, 3)[L]], n, c, False, False); m.add(([(x, y, z + h) for x, y, h in V], F), flower(pal[i % 8][i % 3]), angle=80, uv=[[(V[j][0] + V[j][2], V[j][1]) for j in f] for f in F]); ap = [(c[0] + r * .95 * cos(2 * pi * j / 6), c[1] + r * .95 * sin(2 * pi * j / 6)) for j in range(6)]; [bar(m, (*p, z - .2), (*p, z + 2.7), .07, WHITE, 5) for p in ap] if L == 0 else None
    # umbrellas over the walk by the round domes
    U = even(smooth_line([s.L(p) for p in ((-5611, -20444), (-5612, -20430), (-5604, -20413), (-5605, -20402))], 1), (2.0, 6.0, 12.0)[L]); cols = (0xd8372f, 0xe8a51c, 0x2f8fc0, 0x3c9a4a, 0xd0468f, 0xe9e2d2, 0x7a4fa0, 0xe2702a)
    for i, p in enumerate(U):
        for j in (-1, 0, 1): umbrella(m, (p[0] + j * 2.0, p[1] + .5 * (j % 2), s.g(*p) + 3.3 + .35 * n2(i * .8, j)), 1.15 * (1, 1.7, 3)[L], .9, cols[(i * 3 + j) % 8], L, i + j) if L == 0 or j == 0 else None
        if L == 0 and i % 3 == 0: [bar(m, (p[0] + x, p[1], s.g(*p) - .3), (p[0] + x, p[1], s.g(*p) + 4.6), .06, WHITE, 5) for x in (-3.3, 3.3)]; bar(m, (p[0] - 3.3, p[1], s.g(*p) + 4.6), (p[0] + 3.3, p[1], s.g(*p) + 4.6), .05, WHITE, 5)
    # flower clock on a white stone wall
    c = s.L((-5693, -20470)); z = s.g(*c); a = 0.0; n = (30, 16, 8)[L]; nn = Vector((1, 0, .45)).normalized(); r1, r2 = Vector((0, 1, 0)), nn.cross(Vector((0, 1, 0))); o_ = Vector((*c, z + 3.9)); T = lambda r, t, d=0.0: tuple(o_ + r1 * (r * cos(t)) - r2 * (r * sin(t)) * -1 + nn * d)
    for r0, r1_, c_ in ((0, 1.6, WHI), (1.6, 3.3, RED_), (3.3, 4.3, GRN)): V = [T(r1_, 2 * pi * i / n) for i in range(n)] + [T(max(r0, .01), 2 * pi * i / n) for i in range(n)]; F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; V2 = [((Vector(v) - o_).dot(r1), (Vector(v) - o_).dot(r2)) for v in V]; F = F if (V2[F[0][1]][0] - V2[F[0][0]][0]) * (V2[F[0][2]][1] - V2[F[0][0]][1]) - (V2[F[0][2]][0] - V2[F[0][0]][0]) * (V2[F[0][1]][1] - V2[F[0][0]][1]) > 0 else [f[::-1] for f in F]; surf(m, V, F, flower(c_), uv=V2)
    if L < 2:
        for i in range(12): t = 2 * pi * i / 12; bar(m, T(3.5, t, .15), T(4.1, t, .15), .07, WHITE, 4)
        for r, t in ((2.4, 1.0), (3.3, -1.2)): bar(m, T(0, 0, .3), T(r, t, .3), .10, WOODD, 5)
    wallz(m, (c[0] - 1.9, c[1] - 5), (c[0] - 1.9, c[1] + 5), z - .5, z + 5.6, .8, st(0xe9e4d8, .85, 0, 92))
    # basins with jets, outline from the map
    for _, _, _, [P, *_] in s.rows('infrastructure', ('fountain',), 'poly'):
        P = ccw(P); P = P if L == 0 else P[::(3, 6)[L - 1]]; z = max(s.g(*p) for p in P); I = off(P, -.45); m.add(loft([at(P, z - .5), at(P, z + .5), at(I, z + .5), at(I, z + .1)], False, False), st(0xdfd8c8, .7), angle=30, solid=False); V, F, _ = fill(I, 30); surf(m, [(*v, z + .32) for v in V], F, st(0x2f7f88, .05, 0, 99))
    # gate, ticket front and the name
    a = math.radians(-32); g0 = s.L(GATE); z = s.g(*g0)
    d = Vector((cos(a + pi / 2), sin(a + pi / 2)))
    for k in (-1, 1): c = Vector(g0) + d * k * 5.2; bush_tube(m, [(*c, z - .3), (*c, z + 3), (*(c + d * -k * .8), z + 5.2)], 1.05, pal[(k + 1)], L, k + 4); V, F = lathe([(1.7, 0), (1.6, .7), (.02, .9)], (12, 7, 4)[L], tuple(c), False, False); m.add(([(x, y, z + h) for x, y, h in V], F), flower(GRN), angle=80, uv=[[(V[j][0], V[j][1]) for j in f] for f in F])
    P = [Vector(g0) + d * t for t in np.linspace(-4.6, 4.6, (11, 7, 4)[L])]; bush_tube(m, [(*p, z + 5.4 + 1.6 * cos((p - Vector(g0)).length / 4.6 * pi / 2)) for p in P], .8, (PINK, MAG, WHI, RED_), L, 7)
    if L < 2:
        nf = Vector((-cos(a), -sin(a))); R = (d.x, d.y, 0) if Vector((d.x, d.y, 0)).cross(Vector((0, 0, 1))).dot(Vector((*nf, 0))) > 0 else (-d.x, -d.y, 0); b = Vector(g0) + nf * .9; m.add(box((*(b), z + 5.4), (.14, 8.4, 1.6), a), WHITE, .04 if L == 0 else 0); text(m, 'DUBAI MIRACLE GARDEN', (*(b + nf * .10), z + 5.05), R, .52, st(0xb3226b, .5, 0, 11), .04, 1)
    for _, _, _, [P, *_] in s.rows('infrastructure', ('hedge',), 'line'):  # hedge round the garden
        Q = even(P, (4, 24, 60)[L])
        for i, (a_, b) in enumerate(zip(Q, Q[1:])):
            if min(s.road(*a_), s.road(*b)) < 1.0 or any(inside(k, *a_) or edge(k, *a_) < 1 for k in keep): continue
            n_ = Vector((b[1] - a_[1], a_[0] - b[0])).normalized() * .5; V = [(*(Vector(p) + n_ * o_), s.g(*p) + h) for p in (a_, b) for o_, h in ((1, -.2), (.9, 1.5), (-.9, 1.5), (-1, -.2))]; surf(m, V, [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3)], flower(0x3f6b2a if i % 5 else PINK), uv=[(math.dist(a_, p[:2]) + p[2] * .1, p[2] + (j % 4) * .5) for j, p in enumerate(V)])
    # crown that sets the height in every level
    c = s.L((-5652, -20446)); z = s.g(*c); arch(c, .7, 6.5, 9.3 - z - (0 if L == 0 else 0), 1.0, (MAG, WHI, PINK, WHI), 77)
    if L == 0:
        for x, y in ((-5700, -20440), (-5690, -20520), (-5660, -20560), (-5625, -20600), (-5560, -20560), (-5530, -20530), (-5500, -20470), (-5520, -20590), (-5470, -20560), (-5605, -20520), (-5575, -20630), (-5470, -20600), (-5480, -20450)):
            p = s.L((x, y))
            if s.road(*p) > 3 and not any(inside(k, *p) or edge(k, *p) < 3 for k in keep): plant('miracle_garden', 'datePalm', *p, s.g(*p) - .1, 1.0); plant('miracle_garden', 'bougainvillea', p[0] + 2.6, p[1] + 1, s.g(*p), 1.2)


# ---------------------------------------------------------------- 63 Dubai Butterfly Garden
WINGC = st(0x1d1a1a, .6)
def wing(m, o, r, u, k, cols, L, res=2):
    """Pair of butterfly wings on a flat front: o is the body, r runs right, u up."""
    o, r, u = Vector(o), Vector(r).normalized(), Vector(u).normalized(); n = r.cross(u); up = [(0, .1), (.35, .75), (.95, 1.35), (1.55, 1.45), (1.75, 1.05), (1.45, .45), (.8, .02)]; lo = [(0, 0), (.75, -.05), (1.25, -.35), (1.2, -.85), (.75, -1.15), (.35, -.8), (.08, -.3)]
    for d in (-1, 1):
        for W, c in ((up, cols[0]), (lo, cols[1])):
            S = smooth_line(W, 2, True) if L == 0 else W; g = centre(W)
            for sc, st_, dz in ((1.0, WINGC, .10), (.84, st(c, .45, .1), .16), *(((.42, st(cols[2], .45, .1), .20),) if L < 2 else ())): V = [tuple(o + r * (d * (g[0] + (x - g[0]) * sc) * k) + u * ((g[1] + (y - g[1]) * sc) * k) + n * (dz * k * .6 + abs(x) * .16 * k)) for x, y in S]; m.add((V, [tuple(range(len(V)))[::d] if False else tuple(range(len(V)))[::-d]]), st_, solid=False)
    if L < 2: m.add(tube([tuple(o - u * .7 * k + n * .12 * k), tuple(o + n * .2 * k), tuple(o + u * .55 * k + n * .12 * k)], [.05 * k, .11 * k, .06 * k], 6), WINGC, angle=80); [bar(m, tuple(o + u * .5 * k + n * .12 * k), tuple(o + u * 1.05 * k + r * d * .3 * k + n * .2 * k), .018 * k, WINGC, 4) for d in (-1, 1)] if L == 0 else None


@sight('butterfly_garden', 'butterfly', -5400, -20300, 0, name='Dubai Butterfly Garden', ar='حديقة الفراشات بدبي', hi='दुबई बटरफ़्लाई गार्डन', height_note='No published height. 11.5 m for the domes is an estimate from photos.')
def butterfly(m, L, s):
    B = s.rows('building', shape='poly'); SHELL = st(0xe9e6dc, .5, 0, 12); TINT = [0x3d8f6d, 0x4a9bbf, 0xc98b2c, 0xa2508f, 0x7fae3a, 0xcf5a3a, 0x3d6fae]; Z = lambda P: min(s.g(*p) for p in P); k = 0
    for i in (1, 2, 3, 7, 8, 6):  # domes: ribbed shells with a clear crown for the daylight inside
        P = ccw(B[i][3][0]); c = centre(P); n = (28, 14, 8)[L]; r = [math.dist(p, c) for p in P]; r = float(np.median(r)) * .97 if i != 7 else 11.2; x, y = c; z = Z(P); hd = 11.2 if i == 1 else 8.0 + (i * 1.3) % 2.6; prof = [(r, -.4), (r, 1.8)] + [(r * cos(t), 1.8 + (hd - 1.8) * sin(t)) for t in np.linspace(.12, pi / 2 - .5, (6, 3, 2)[L])]
        V, F = lathe(prof, n, c, False, False); m.add(([(a, b, z + h) for a, b, h in V], F), SHELL, angle=50); rt, ht = prof[-1]; V, F = lathe([(rt, ht), (rt * .55, ht + (hd - ht) * .78), (.02, hd)], n, c, False, False); m.add(([(a, b, z + h) for a, b, h in V], F), st(0x9cc4c0, .12, .1, 7 if L == 0 else 12), angle=60)
        if L < 2:
            for j in range(0, n, 2 if L == 0 else 4): t = 2 * pi * j / n; bush = [(x + (a + .12) * cos(t), y + (a + .12) * sin(t), z + h) for a, h in prof[1:] + [(rt * .55, ht + (hd - ht) * .78), (.1, hd + .1)]]; m.add(tube(bush, .16, 5 if L == 0 else 3), st(TINT[k % 7], .45), angle=70, solid=False)
            m.add([(0, 0, 0)] and lathe([(r + .25, z + 1.65), (r + .25, z + 2.1), (r - .1, z + 2.1)], n, c, False, False), st(TINT[k % 7], .45), angle=30, solid=False)
        k += 1
    P = ccw(B[0][3][0]); z = Z(P); P = P if L == 0 else P[::(2, 5)[L - 1]]; T = off(P, -.4); skin(m, [at(P, z - .5), at(P, z + 5.4)], st(0xf0ece2, .7), v=[0, 5.9], angle=30); skin(m, [at(P, z + 5.4), at(off(P, .35), z + 5.6), at(off(P, .35), z + 6.4), at(T, z + 6.4)], st(0x3d8f6d, .5), angle=30); m.add((at(T, z + 6.2), [tuple(range(len(T)))]), CONC, solid=False)
    # wings on the entrance front, which looks at the road in the south west, and on the ground beside the walk
    lo = min(range(len(P)), key=lambda i: s.road(*((Vector(P[i]) + Vector(P[(i + 1) % len(P)])) / 2)) - math.dist(P[i], P[(i + 1) % len(P)]) * .8); a, b = Vector(P[lo]), Vector(P[(lo + 1) % len(P)]); d = (b - a).normalized(); nn = Vector((d.y, -d.x)); c = (a + b) / 2
    wing(m, (*(c + nn * .5), z + 6.3), (*d, 0), (0, 0, 1), 2.3, (0xe07b1f, 0xe0a21f, 0xf4e2b0), L)
    if L < 2:
        m.add(box((*(c + nn * .45), z + 3.3), (8.2, .2, .95), math.atan2(d.y, d.x)), st(0x2f6f57, .5)); text(m, 'DUBAI BUTTERFLY GARDEN', (*(c + nn * .58), z + 3.1), (*d, 0), .44, st(0xfff2d0, .4, 0, 11), .04, 1); m.add(box((*(c + nn * .04), z + 1.3), (4.6, .16, 2.6), math.atan2(d.y, d.x)), st(0x1c2a2c, .1, .3), solid=False)
    for i, (x, y) in enumerate(((-5466, -20333), (-5476, -20327), (-5486, -20321))):
        p = s.L((x, y)); 
        if s.road(*p) < 1.6: continue
        zz = s.g(*p); bar(m, (*p, zz - .3), (*p, zz + 1.6), .12, WINGC, (8, 5, 3)[L]); wing(m, (*p, zz + 2.7), (.72, -.69, 0), (0, 0, 1), 1.25, [(0x2f7fc4, 0x57b0dd, 0xe8f0f4), (0xc6322e, 0xe6852a, 0xf6d66a), (0x6b3fa0, 0xc05aa8, 0xf0c8e0)][i], L)
        V, F = lathe([(1.5, 0), (1.35, .5), (.02, .7)], (12, 7, 4)[L], p, False, False); m.add(([(a_, b_, zz + h) for a_, b_, h in V], F), flower((PINK, YEL, MAG)[i]), angle=80, uv=[[(V[j][0], V[j][1]) for j in f] for f in F])
    if L == 0:
        for i, p in enumerate(even([s.L(q) for q in ((-5492, -20312), (-5478, -20320), (-5464, -20328))], 5)): plant('butterfly_garden', 'bougainvillea', p[0] - 3, p[1] + 3, s.g(*p), .9) if s.road(p[0] - 3, p[1] + 3) > 1.5 else None
        for x, y in ((-5365, -20262), (-5345, -20300), (-5352, -20318), (-5395, -20256), (-5436, -20276)): p = s.L((x, y)); plant('butterfly_garden', 'datePalm', *p, s.g(*p) - .1, 1.0) if s.road(*p) > 2 and not any(inside(r[3][0], *p) or edge(r[3][0], *p) < 2.5 for r in B) else None


# ---------------------------------------------------------------- 65 Al Qudra Lakes, 66 Love Lake
def picnic(m, p, s, L, seed): 
    z = s.g(*p) + .04; a = seed * 1.3; rug(m, p, a, 3.2, 2.2, z + .02, (0x9c2f2a, 0x2f5f7a, 0x7a4a26)[seed % 3])
    if L == 0: [cushion(m, (p[0] + 1.2 * cos(a + k), p[1] + .8 * sin(a + k), z), a, (.55, .5, .22), (0xb0402f, 0x3a6a50, 0xc69a4a)[k % 3]) for k in range(3)]
def firepit(m, c, z, r, L, seed=0, fire=True):
    n = (13, 8, 5)[L]; [stone(m, (c[0] + r * cos(2 * pi * i / n), c[1] + r * sin(2 * pi * i / n), z + .12), .34, st(0x7d7265, .95), seed + i, rich=L == 0) for i in range(n)]
    q = np.random.default_rng(seed); m.add(disc(r * .8, n, z + .06, c) if False else ([(c[0] + r * .85 * cos(2 * pi * i / n), c[1] + r * .85 * sin(2 * pi * i / n), z + .07) for i in range(n)], [tuple(range(n))]), st(0x241d18, .98), solid=False)
    if L < 2: [bar(m, (c[0] + r * .6 * cos(t), c[1] + r * .6 * sin(t), z + .1), (c[0] - r * .15 * cos(t), c[1] - r * .15 * sin(t), z + .5), .07, st(0x2a1d14, .95), 6, cap=True) for t in q.uniform(0, 6.28, 7)]


Q1 = 93.2
@sight('qudra_lakes', 'qudra', 7270, -45330, 0, name='Al Qudra Lakes', ar='بحيرات القدرة', hi='अल कुदरा झीलें', clear=0, height_note='Height of our timber lookout, an estimate.')
def qudra(m, L, s):
    w = Q1 - s.z; lake = [r for r in s.rows('water', ('pond',)) if r[1] and r[1].endswith('1')][0][3]; O, H = lake[0], lake[1:]; box_ = (-300, -440, 295, 190)
    inb = lambda p: box_[0] < p[0] < box_[2] and box_[1] < p[1] < box_[3]
    bank(m, s, O, w, L, 8, 4.5, seed=2, stones=.5, step=(7, 20, 60)[L])
    for i, h in enumerate(H): island(m, s, h, w, L, i)
    q = np.random.default_rng(3); E = even(O, 7.0, True); k = 0
    for i, p in enumerate(E):  # reed belts and shrubs on the shore
        if n2(p[0] * .02, p[1] * .02, 4) < .5: continue
        d = Vector(centre(O)) - Vector(p); 
        for _ in range(1):
            t = Vector((float(q.uniform(-2, 2)), float(q.uniform(-2, 2)))); pp = tuple(Vector(p) + t)
            if s.road(*pp) > 1.2: reeds(m, pp, w - .1, 1.8, 9, L, i, 2.3) if L < 2 or i % 9 == 0 else None
        if L == 0 and i % 4 == 0:
            o = Vector(p) - d.normalized() * 9; ok = s.road(*o) > 3 and not inside(O, *o); plant('qudra_lakes', 'ghaf' if i % 12 else 'datePalm', *o, s.g(*o) - .1, float(q.uniform(.7, 1.05))) if ok else None; o = Vector(p) - d.normalized() * 6; plant('qudra_lakes', 'shrub', *o, s.g(*o) - .1, 1.2) if s.road(*o) > 2 else None
    for i in range((14, 8, 3)[L]): p = Vector(O[(i * 17 + 5) % len(O)]).lerp(Vector(centre(O)), .10 + .08 * (i % 3)); bird(m, (*p, w), i * 1.1, L, 'flamingo' if i % 2 else 'swan', 1.0) if inside(O, *p) and not any(inside(h, *p) for h in H) else None
    # lookout and picnic places by the entrance road in the north
    c = next((p for p in (tuple(Vector(e) + (Vector(e) - Vector(centre(O))).normalized() * 12) for e in sorted(E, key=lambda e: math.dist(e, s.L((7250, -45175))))) if s.road(*p) > 5 and not inside(O, *p)), E[0]); z = s.g(*c); a = math.atan2(c[1] - centre(O)[1], c[0] - centre(O)[0]); PW = st(0x8a6a48, .85)
    P = lambda x, y, h: (*(Vector(c) + Vector(rot((x, y), a))), z + h)
    for x in (-2, 2):
        for y in (-2, 2): bar(m, P(x, y, -.8), P(x, y, 5.0), .12, PW, (8, 5, 3)[L])
    m.add(box(P(0, 0, 2.5), (4.6, 4.6, .16), a), PW); m.add(loft([[P(x, y, 4.9) for x, y in ((-3, -3), (3, -3), (3, 3), (-3, 3))], [P(x * .02, y * .02, 6.4) for x, y in ((-3, -3), (3, -3), (3, 3), (-3, 3))]]), ARISH, angle=30)
    if L < 2:
        for x0, y0, x1, y1 in ((-2, -2, -2, 2), (-2, 2, 2, 2), (-2, -2, 2, -2)): [bar(m, P(x0, y0, 2.6 + h), P(x1, y1, 2.6 + h), .05, PW, 4) for h in (.5, 1.05)]
        for i in range(9): m.add(box(P(2.5 + i * .3, 0, 2.4 - i * .28), (.32, 1.2, .06), a), PW, solid=False)
        [bar(m, P(2.4, y, 2.5), P(5.2, y, -.2), .06, PW, 4) for y in (-.6, .6)]
    e = [p for p in E if s.road(*(Vector(p) + (Vector(p) - Vector(centre(O))).normalized() * 9)) > 4]
    for i in range((6, 4, 0)[L]): p = Vector(sorted(e, key=lambda e_: math.dist(e_, c))[4 + i * 4]); p += (p - Vector(centre(O))).normalized() * 10; picnic(m, tuple(p), s, L, i) if s.road(*p) > 3 else None; firepit(m, (p.x + 3, p.y + 1), s.g(p.x + 3, p.y + 1), .7, L, i) if i % 2 and s.road(p.x + 3, p.y + 1) > 2 else None


def island(m, s, h, w, L, seed):
    """A low sandy island: the outline of the map with a soft top and a bank below the water."""
    P = ccw(even(h, (6.0, 16, 45)[L], True)) if len(h) > 3 else ccw(h)
    if len(P) < 4: return
    o, r = off(P, 3.0) if len(P) > 5 else P, off(P, -.0); c = centre(P); z = max(s.g(*c), w + .8); R = [[(*p, w - .8) for p in o], [(*p, w + .15) for p in P], [(*(Vector(p).lerp(Vector(c), .25)), (w + z) / 2 + .15) for p in P], [(*(Vector(p).lerp(Vector(c), .6)), z + .2) for p in P], [(*(Vector(p).lerp(Vector(c), .98)), z + .35) for p in P]]; V, F = loft(R, False, True); co = [tuple(x * (.5 if v[2] < w + .3 else .9) for x in s.soil(v[0], v[1])) if v[2] < w + .3 else lin(0xb99a70) for v in V]; m.add((V, F), SAND, angle=80, solid=False, col=co, uv=[[(V[i][0], V[i][1]) for i in f] for f in F])


LOVE = 102.6
@sight('love_lake', 'love', 10565, -45060, 0, name='Love Lake', ar='بحيرة الحب', hi='लव लेक', clear=0, height_note='Height of the heart frame at the lookout, an estimate from photos.')
def love(m, L, s):
    w = LOVE - s.z; O, *H = [r for r in s.rows('water', ('water',), 'poly')][0][3]; bank(m, s, O, w, L, 5.5, 3.2, seed=5, stones=.7, step=(4.5, 14, 75)[L])
    q = np.random.default_rng(8)
    for i, h in enumerate(H): P = ccw(h); inner(m, s, P, w, L, i)
    E = even(O, 7.0, True); C = Vector(centre(O))
    for i, p in enumerate(E):
        if n2(p[0] * .025, p[1] * .025, 2) > .50 and s.road(*p) > 1.2: reeds(m, p, w - .1, 1.6, 8, L, i, 1.9) if L < 2 or i % 8 == 0 else None
        if L == 0 and i % 16 == 0: o = Vector(p) + (Vector(p) - C).normalized() * 11; plant('love_lake', 'datePalm', *o, s.g(*o) - .1, float(q.uniform(.6, .95))) if s.road(*o) > 3 and not inside(O, *o) else None
        if L == 0 and i % 4 == 1: o = Vector(p) + (Vector(p) - C).normalized() * 6; plant('love_lake', 'bougainvillea' if i % 8 == 1 else 'shrub', *o, s.g(*o) - .1, 1.1) if s.road(*o) > 2 and not inside(O, *o) else None
    # lookout with a heart frame to look through, over the lake
    v = s.L((10485, -45077)); z = s.g(*v); lo_ = Vector(s.L((10560, -45050))); d = (lo_ - Vector(v)).normalized(); a = math.atan2(d.y, d.x); D = st(0x8c6a49, .85); P = lambda x, y, h: (*(Vector(v) + Vector(rot((x, y), a))), z + h)
    m.add(box(P(0, 0, .35), (9, 9, .16), a), D); n = (28, 16, 9)[L]; T = [P(3.6, x, .55 + h) for x, h in (heart(t, 2.35) for t in np.linspace(0, 2 * pi, n + 1)[:-1])]; m.add(tube(T + T[:1], .22, (8, 5, 4)[L]), st(0xb4152a, .35), angle=70)
    bar(m, P(3.6, 0, -.3), P(3.6, 0, .7), .2, st(0xb4152a, .35), 6)
    if L < 2:
        for x0, y0, x1, y1 in ((-4.4, -4.4, 4.4, -4.4), (4.4, -4.4, 4.4, 4.4), (4.4, 4.4, -4.4, 4.4)):
            k = 5; [bar(m, P(x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k, -.4), P(x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k, 1.45), .06, D, 5) for i in range(k + 1)]; [bar(m, P(x0, y0, h), P(x1, y1, h), .045, D, 4) for h in (.9, 1.4)]
    # letters of clipped plants between the car park and the water
    c = Vector(s.L((10790, -45235))); d = Vector((.52, .85)).normalized(); cz = s.g(*c)
    for i, ch in enumerate('LOVE'):
        p = c + d * (i - 1.5) * 3.1
        if s.road(*p) > 2: V, F = glyphs(ch, 1.0 / (3.0 / .73), (2, 1, 0)[L]); k = 3.0 / .73; r = d; nn = Vector((d.y, -d.x)); V = [(*(p + r * a_[0] * k + nn * a_[2] * k), s.g(*p) + .1 + a_[1] * k) for a_ in V]; m.add((V, F), flower(0xc4202f), angle=30, solid=False, uv=[[((Vector(V[j][:2]) - p).dot(d), V[j][2]) for j in f] for f in F])
    for i in range((12, 7, 3)[L]):
        p = Vector(E[(i * 13 + 4) % len(E)]).lerp(C, .06); [bird(m, (p.x + 1.4 * j, p.y + .6 * j, w), i * .9 + j * .3, L, 'swan', 1.0) for j in (0, 1)] if inside(O, *p) and not any(inside(h, *p) for h in H) else None
    for i, (x, y) in enumerate(((10470, -45040), (10452, -45078), (10520, -45120))): p = s.L((x, y)); picnic(m, p, s, L, i) if L < 2 and s.road(*p) > 2 and not inside(O, *p) else None


def inner(m, s, P, w, L, seed):
    """Bank of the land inside a lake ring: out into the water, not into the land."""
    Q = even(P, (4.5, 14, 75)[L], True); n = len(Q); A, B, C, D = [], [], [], []
    for i, p in enumerate(Q):
        a, b = Vector(Q[i - 1]), Vector(Q[(i + 1) % n]); t = (b - a).normalized(); nn = Vector((t.y, -t.x)); k = n2(i * .35, seed + 30) - .5; p = Vector(p); e = p - nn * 5.5 * (.8 + .7 * k); g = p - nn * 3.0; A.append((*(p + nn * 3.2 * (.8 + .8 * k)), w - .75)); B.append((*(p + nn * .35 * k), w + .10 + .16 * k)); C.append((*g, w + (s.g(*g) - w) * .72)); D.append((*e, s.g(*e) - .2))
    A, B, C, D = [x + x[:1] for x in (A, B, C, D)]; cc = lambda R, f: [tuple(v * f for v in s.soil(x, y)) for x, y, _ in R]
    for R, S_, f, g in ((A, B, .28, .55), (B, C, .55, .97), (C, D, .97, 1.0)): strip(m, R, S_, SAND, col=cc(R, f) + cc(S_, g))
    if L < 2: [reeds(m, p, w - .1, 1.4, 7, L, i + 400, 1.8) for i, p in enumerate(Q) if n2(p[0] * .03, p[1] * .03, 6) > .56]


# ---------------------------------------------------------------- 89 Dubai Desert Conservation Reserve
@sight('desert_reserve', 'ddcr', 32780, -45863, 8, name='Dubai Desert Conservation Reserve', ar='محمية دبي الصحراوية', hi='दुबई मरुस्थल संरक्षण अभयारण्य', clear=0, height_note='Height of our gate beam. No photo of this gate was free to use, so the gate is our own drawing.')
def reserve(m, L, s):
    F = [s.L(p) for p in ((32660, -45640), (32700, -45735), (32745, -45800), (32779, -45861.5), (32783, -45869), (32700, -45940), (32620, -46010))]; g0 = (0.0, 0.0); hold = [[(-14, -14), (14, -14), (14, 14), (-14, 14)]]
    dunes(m, s, (30, 26, 330, 250), L, 7.5, 64, 2.5, (4.8, 18, 72), 1, 9, 30, hold, .5); dunes(m, s, (-250, 34, -40, 250), L, 5.5, 58, 2.5, (5.7, 20, 70), 4, 9, 30, hold, .5); dunes(m, s, (40, -260, 330, -60), L, 6.5, 66, 2.5, (5.0, 18, 72), 7, 9, 30, hold, .5)
    # fence of the reserve: posts and wire net along the line of the map
    a = np.array([s._segs[:, 2] - s._segs[:, 0], s._segs[:, 3] - s._segs[:, 1]]).T; near_ = int(np.argmin([math.hypot(*((q[:2] + q[2:4]) / 2)) for q in s._segs])); d = Vector(a[near_]).normalized(); nn = Vector((-d.y, d.x)); hw = s._segs[near_, 4]; hw = next(h for h in np.arange(hw, 14, .2) if min(s.road(*(nn * k * (h + 1.9) + d * u)) for k in (1, -1) for u in (-1, 0, 1)) > 1.55)
    for side in (1, -1):
        Q = [tuple(nn * side * (hw + 2.6))] + ([p for p in F[:4][::-1] if p[1] > 8] if side > 0 else [p for p in F[4:] if p[1] < -10]); Q = even(Q, (3.0, 9.0, 40)[L]); PO = st(0x8b7a62, .8)
        for a_, b in zip(Q, Q[1:]):
            if min(s.road(*a_), s.road(*b)) < .8: continue
            za, zb = s.g(*a_), s.g(*b)
            if L < 2: bar(m, (*a_, za - .4), (*a_, za + 1.9), .06, PO, 5 if L == 0 else 3); [bar(m, (*a_, za + h), (*b, zb + h), .014 if L == 0 else .03, GALV, 3) for h in ((.25, .6, .95, 1.3, 1.65) if L == 0 else (.5, 1.6))]
            else: surf(m, [(*a_, za), (*b, zb), (*b, zb + 1.2), (*a_, za + 1.2)], [(0, 1, 2, 3)], PO, two=True)
    # gate: two mud coloured towers and a timber beam 6.2 m above the road
    for side in (1, -1):
        c = nn * side * (hw + 1.9); z = s.g(*c); tower(m, tuple(c), z, 1.35, 6.0, L, 3, 1.1)
    z = s.g(0, 0); e = hw + 1.9; [bar(m, (*(nn * e + d * k), z + 6.45), (*(-nn * e + d * k), z + 6.45), .2, WOODD, (8, 5, 3)[L], cap=True) for k in (-.45, .45)]
    if L < 2: m.add(box((*(-d * .75), z + 6.9), (.12, 7.8, 1.1), math.atan2(d.y, d.x)), WOOD); [text(m, 'DUBAI DESERT CONSERVATION RESERVE', (*(d * k), z + 6.75), (*(nn * (-1 if k < 0 else 1)), 0), .34, st(0xf2e4c4, .6), .03, 1) for k in (-.83,) if L == 0]
    fp = nn * (hw + 6); bar(m, (*fp, s.g(*fp) - .4), (*fp, 11.4), .09, STEEL, (8, 5, 3)[L]); sheet(m, lambda u, v: (fp.x + .1 + u * 3.4, fp.y + .35 * sin(u * 5) * u, 9.2 + v * 2.0 - .2 * u), 6 if L == 0 else 2, 1, st(0xd8c08a, .85), two=True)
    # low rail that stands open beside the road
    for side in (1, -1): p = nn * side * (hw + .7); [bar(m, (*(p + d * 1.2), s.g(*p) + h), (*(p + d * 6.2), s.g(*(p + d * 6.2)) + h), .05, st(0x7d8a5a, .6), 5 if L == 0 else 3) for h in (.35, .8, 1.25)] if L < 2 else None
    # visitor board, the herd and the trees
    p = Vector((-26, 0)) + nn * 9; 
    q = np.random.default_rng(4); free = lambda x, y, k=4: s.road(x, y) > k
    H = [(62, 22), (66, 17), (71, 25), (78, 19), (59, 30), (84, 28), (74, 34), (-52, 24), (-58, 29), (-49, 32), (58, -34), (64, -39), (70, -33)]
    for i, (x, y) in enumerate(H): antelope(m, (x, y, s.g(x, y) - .05), float(q.uniform(0, 6.28)), L, i, 'oryx', i % 3 == 0) if free(x, y) and (L == 0 or i < (0, 9, 2)[L]) else None
    for i in range((14, 5, 0)[L]): x, y = 40 + (i * 7.3) % 34, -19 - (i * 5.7) % 16; antelope(m, (x, y, s.g(x, y)), float(q.uniform(0, 6.28)), L, i + 50, 'gazelle', i % 3 == 1) if free(x, y) else None
    if L == 0:
        for i in range(46):
            x, y = float(q.uniform(-230, 310)), float(q.uniform(-240, 240)); 
            if free(x, y, 7) and math.hypot(x, y) > 24 and abs(y) > 16: plant('desert_reserve', 'ghaf' if i % 3 else 'shrub', x, y, s.g(x, y) + .1, float(q.uniform(.7, 1.15)))


# ---------------------------------------------------------------- 90 Desert safari camp
@sight('desert_camp', 'camp', 33248.5, -7884, 0, name='Desert Safari Camp', ar='مخيم سفاري الصحراء', hi='डेज़र्ट सफ़ारी कैंप', clear=0, height_note='Estimate: flag masts of a typical camp.')
def camp(m, L, s):
    W = s.rows('infrastructure', ('wall',), 'poly')[0][3][0] if s.rows('infrastructure', ('wall',), 'poly') else s.rows('land_use')[0][3][0]; W = ccw(W); q = np.random.default_rng(6); ok = lambda x, y, k=1.2: s.road(x, y) > k; g = s.g
    dunes(m, s, (-190, 52, 190, 210), L, 9.0, 60, .9, (5.4, 21, 78), 2, 9, 26, [W], 1.0); dunes(m, s, (-190, -215, 190, -52), L, 8.0, 64, .9, (5.4, 21, 78), 6, 9, 26, [W], 1.0)
    n = len(W); E = [(W[i], W[(i + 1) % n]) for i in range(n)]
    for a, b in E:  # palm leaf fence with open gates where the track passes
        Q = even([a, b], 2.0); run = []
        for p in Q + [None]:
            if p and ok(*p, 1.0): run.append(p)
            else:
                if len(run) > 1: fence_arish(m, s, run, 2.3, L, seed=len(run))
                if run and L < 2 and p: [bar(m, (*r_, g(*r_) - .4), (*r_, g(*r_) + 6.4), .14, WOOD, 7 if L == 0 else 4) for r_ in run[-1:]]
                run = []
    # tents where the map has them
    B = s.rows('building', shape='poly'); col = (0x2a2320, 0x5a2420, 0x2a2320, 0x3b2d25); mid = (0.0, 0.0)
    for i, (_, _, _, [P, *_]) in enumerate(B):
        A = np.array(P); 
        if min(ok(*p, -.3) for p in P) == 0 and i != 10: pass
        c = centre(P); e = max(range(len(P)), key=lambda j: math.dist(P[j], P[(j + 1) % len(P)])); u = Vector(P[(e + 1) % len(P)]) - Vector(P[e]); a = math.atan2(u.y, u.x); r = [rot((p[0] - c[0], p[1] - c[1]), -a) for p in P]; l, w = (max(p[k] for p in r) - min(p[k] for p in r) for k in (0, 1))
        if i == 10:  # the large square tent with the show floor
            floor(m, s, c, a, l, w, L, ok); continue
        if not inside(W, *c): continue
        f = Vector(rot((0, -1), a)); a = a if f.dot(Vector(mid) - Vector(c)) > 0 else a + pi
        l, w = l * .96, max(3.2, w * .92); 
        hit = lambda: min(s.road(*(Vector(c) + Vector(rot((x, y), a)))) for x in np.linspace(-l / 2, l / 2, 7) for y in (-w / 2, 0, w / 2)) < .5
        while w > 2.8 and hit(): w -= .4; q0 = [tuple(Vector(c) + Vector(rot((0, k), a))) for k in (.2, -.2)]; c = max(q0, key=lambda p: s.road(*p))
        while l > 4 and hit(): l -= .5; c = max((tuple(Vector(c) + Vector(rot((k, 0), a))) for k in (.25, -.25)), key=lambda p: s.road(*p))
        if hit(): continue
        z = g(*c); tent(m, c, a, l, w, z, L, i, col[i % 4], max(2, round(l / 4.5)), 3.1 + min(1.0, w * .05), 1.8, free=lambda x, y: s.road(x, y) > .4)
        if L < 2:
            for k in range(max(1, int(l / 4))): x = -l / 2 + l * (k + .5) / max(1, int(l / 4)); p = Vector(c) + Vector(rot((x, .1 * w), a)); s.road(*p) > 2.2 and rug(m, p, a, 3.2, min(2.4, w * .6), z + .05, (0x8f1f22, 0x7a2a4a, 0x274a6a, 0x9a4a1c)[(i + k) % 4]); low_table(m, (*p, z + .04), a, L) if L == 0 else None; [cushion(m, (*(Vector(c) + Vector(rot((x + o, .1 * w + y), a))), z + .05), a, (.8, .5, .3), (0xa32a25, 0xc08a2e, 0x2e5d55)[(k + j) % 3], False) for j, (o, y) in enumerate(((-.9, min(.75, .4 * w - .6)), (0, min(.78, .4 * w - .57)), (.9, min(.75, .4 * w - .6)), (-.6, -.75), (.6, -.75)))] if L == 0 else None
    # fire, carpets on the sand, lamps between masts
    f = next(((x, y) for x, y in ((-10, 21), (-24, 14), (-34, 8), (-30, 20), (-38, 22)) if ok(x, y, 4) and not any(inside(b[3][0], x, y) or edge(b[3][0], x, y) < 4 for b in B)), (-32, 24)); N['desert_camp']['fire'] = [round(float(v), 2) for v in (*f, g(*f))]; firepit(m, f, g(*f), 1.3, L, 4)
    for i in range((8, 6, 0)[L]): t = 2 * pi * i / 8 + .2; p = (f[0] + 3.4 * cos(t), f[1] + 3.4 * sin(t)); (rug(m, p, t + pi / 2, 2.0, 1.2, g(*p) + .05, (0x8f1f22, 0x274a6a, 0x9a4a1c)[i % 3]), cushion(m, (*p, g(*p) + .06), t + pi / 2, (1.2, .5, .28), (0xa32a25, 0xc08a2e, 0x2e5d55)[i % 3], L == 0)) if ok(*p, .6) and not any(inside(b[3][0], *p) for b in B) else None
    fp = next((p for p in ((44, 20), (38, 30), (-40, 24), (40, -28)) if ok(*p, 1.5)), (44, 20)); bar(m, (*fp, g(*fp) - .5), (*fp, 13.6), .11, STEEL, (8, 5, 3)[L]); sheet(m, lambda u, v: (fp[0] + .1 + u * 4.2, fp[1] + .4 * sin(u * 5) * u, 10.9 + v * 2.4 - .25 * u), 7 if L == 0 else 2, 1, st(0xa32a25, .85), two=True)
    masts = [p for p in ((-44, 28), (-22, 33), (6, 33), (40, 24), (44, -22), (12, -32), (-18, -20), (-42, -18)) if ok(*p, 1.2)]
    for i, p in enumerate(masts):
        z = g(*p); H = 9.0 if i % 2 == 0 else 7.4; bar(m, (*p, z - .5), (*p, z + H), .07, WOOD, (6, 4, 3)[L])
        if L < 2 and i % 2 == 0: sheet(m, lambda u, v: (p[0] + .1 + u * 2.2, p[1] + .22 * sin(u * 5) * u, z + H - 1.3 + v * 1.2 - .12 * u), 6 if L == 0 else 2, 1, st((0xa32a25, 0xd9c79a)[i // 2 % 2], .85), two=True)
    if L < 2: [lights(m, (*a, g(*a) + 7.2), (*b, g(*b) + 7.2), L, max(4, round(math.dist(a, b) / 2.6)), .7) for a, b in zip(masts, masts[1:] + masts[:1])]
    # camels rest outside the fence, saddled and tied in a row
    for i in range((7, 7, 1)[L]): x, y = -70 - (i % 4) * 4.6 - (i // 4) * 2, 22 + (i // 4) * 7 + (i % 2) * 1.2; (camel(m, (x, y, g(x, y)), 2.2 + .25 * (i % 3), L, i, i % 3 != 1, 1.0, (0xa8322a, 0x2c5f7a, 0xb5792a)[i % 3])) if ok(x, y, 3) else None
    if L == 0:
        N['desert_camp']['cars'] = [[x, y, round(g(x, y), 2), h] for x, y, h in ((62, 12, 1.35), (66.5, 13, 1.5), (71, 12, 1.4), (76, 13.5, 1.6), (64, -14, -1.4), (69, -13, -1.65), (74, -14, -1.5)) if ok(x, y, 3.4)]
        for p in ((-47, 30), (-46, -30), (46, 32), (47, -33), (0, 36)): plant('desert_camp', 'datePalm', *p, g(*p) - .1, .9) if ok(*p, 2) else None
        for i in range(26): x, y = float(q.uniform(-180, 180)), float(q.choice([-1, 1])) * float(q.uniform(62, 200)); plant('desert_camp', 'shrub' if i % 4 else 'ghaf', x, y, g(x, y), float(q.uniform(.6, 1))) if ok(x, y, 5) else None


def floor(m, s, c, a, l, w, L, ok):
    """Open show tent: low stage on carpets, a round roof of cloth panels on masts, seats on all sides."""
    z = s.g(*c); r = min(min(l, w) / 2, s.road(*c) - .3); n = (16, 12, 8)[L]; k = 5.0; O = lambda rr, h, d=0: [(c[0] + rr * cos(2 * pi * i / n + a), c[1] + rr * sin(2 * pi * i / n + a), z + h - d * (i % 2)) for i in range(n)]; cols = (0x6b4630, 0xd9c49a)
    R = [O(r * .98, 2.9, .22), O(r * .62, 4.2), O(r * .3, 5.7), O(.12, 7.3)]
    for j in range(3):
        for i in range(n): V = [R[j][i], R[j][(i + 1) % n], R[j + 1][(i + 1) % n], R[j + 1][i]]; surf(m, V, [(0, 1, 2, 3)], cloth(cols[i % 2]), uv=[(i * .1, 0), (i * .1 + .3, 0), (i * .1 + .3, 2), (i * .1, 2)], two=L < 2)
    if L < 2: [bar(m, (R[0][i][0], R[0][i][1], z - .3), R[0][i], .06, WOOD, 6 if L == 0 else 3) for i in range(0, n, 1 if L == 0 else 2)]; [bar(m, (*(Vector(c) + Vector(rot((x, y), a))), z - .3), (*(Vector(c) + Vector(rot((x, y), a))), z + 5.5), .09, WOOD, 6 if L == 0 else 3) for x, y in ((r * .3, 0), (-r * .3, 0))]
    m.add(cyl((*c, z - .2), (*c, z + .45), r * .28, n=n), WOOD, angle=30); 
    for i in range((14, 8, 0)[L]): t = 2 * pi * i / 14; p = (c[0] + r * .62 * cos(t), c[1] + r * .62 * sin(t)); rug(m, p, t, 2.6, 2.2, z + .05, (0x8f1f22, 0x7a2a4a, 0x274a6a)[i % 3]); low_table(m, (*p, z + .05), t + pi / 2, L); [cushion(m, (p[0] + o * cos(t), p[1] + o * sin(t), z + .06), t, (.5, 1.5, .3), (0xa32a25, 0xc08a2e)[i % 2], False) for o in (-.95, .95)] if L == 0 else None
    if L < 2: V = [(c[0] + r * .25 * cos(2 * pi * i / n), c[1] + r * .25 * sin(2 * pi * i / n), z + .47) for i in range(n)]; surf(m, V, [tuple(range(n))], cloth(0x9a2a26))


# ---------------------------------------------------------------- 94 Hatta Dam
LAKE = 394.5
@sight('hatta_dam', 'dam', 82400, -50860, 0, name='Hatta Dam', ar='سد حتا', hi='हट्टा बांध', clear=0, height_note='Published height of the dam wall: 37 m. The value here runs from the ground under the middle of the model to the lamps on the crest.')
def dam(m, L, s):
    R = [(P, hw) for c, hw, P, o in s.roads()]; D = [r[3][0] for r in s.rows('infrastructure', ('dam',), 'poly')][0]; D = ccw(D); top = s.L((82517, -50935)); TX, TY = s.L((82517, -50858)), s.L((82517, -50976)); g = s.g; w = LAKE - s.z
    chute = [s.L(p) for p in ((82500, -50852), (82534, -50852), (82534, -50980), (82500, -50980))]
    # riprap on both faces: a rough skin a little above the terrain, over the outline of the dam and the slope under it
    x0, y0, x1, y1 = -225, -165, 135, 160; st_ = (5.0, 11.0, 40.0)[L]; nx, ny = round((x1 - x0) / st_), round((y1 - y0) / st_); q = np.random.default_rng(2); V, K, C = [], [], []; axis = [s.L(p) for p in ((82268, -50707), (82310, -50820), (82355, -50895), (82380, -50910), (82470, -50965), (82500, -50978))]
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny; e = edge(axis, x, y, False); r = s.road(x, y); k = smooth(74, 50, e) * smooth(12, 8.5, g(x, y)) * smooth(1.6, 6, r) * (0 if inside(chute, x, y) else smooth(0, 3, edge(chute, x, y))); V.append((x, y, g(x, y) - .35 + k * (.60 + .5 * n2(x * .22, y * .22, 3)))); K.append(k); C.append(mix(s.soil(x, y), mul(lin(0x75665b), .78 + .5 * n2(x * .05, y * .05, 1)), .2 + .7 * k))
    wd = nx + 1; F = [f for j in range(ny) for i in range(nx) for f in [(j * wd + i, j * wd + i + 1, (j + 1) * wd + i + 1, (j + 1) * wd + i)] if max(K[a] for a in f) > .02]; surf(m, V, F, RIP, col=C, angle=30)
    if L < 2:
        for i in range((520, 150)[L]):
            x, y = float(q.uniform(x0, x1)), float(q.uniform(y0, y1)); e = edge(axis, x, y, False)
            if 9 < e < 60 and s.road(x, y) > 2.5 and not inside(chute, x, y) and w - 1 < g(x, y) < 10: stone(m, (x, y, g(x, y) + .3), float(q.uniform(.6, 1.5)), st(0x73655a, .97), i, rich=L == 0 and i % 3 == 0)
    # crest: stone walls with a green rail on both sides, sun powered lamps
    crest = max((r for r in R if min(math.dist(p, axis[2]) for p in r[0]) < 40), key=lambda r: len(r[0]) * 0 + sum(math.dist(a, b) for a, b in zip(r[0], r[0][1:]))); path = [p for P, hw in R for p in P if edge(axis, *p, False) < 14 and g(*p) < 11]; path = sorted({(round(p[0], 1), round(p[1], 1)) for p in path}, key=lambda p: along(axis, p)); hw = crest[1]; Q = even(path, (3.0, 8.0, 40.0)[L]); GR = st(0x2d6a4a, .5, .2)
    for side in (1, -1):
        E = []
        for i, p in enumerate(Q): a, b = Vector(Q[max(0, i - 1)]), Vector(Q[min(len(Q) - 1, i + 1)]); t = (b - a).normalized(); n_ = Vector((-t.y, t.x)) * side; e = Vector(p) + n_ * next((h for h in np.arange(hw + .6, hw + 6, .2) if s.road(*(Vector(p) + n_ * h)) > .3), hw + 6); E.append((tuple(e), t))
        for i, ((a, ta), (b, tb)) in enumerate(zip(E, E[1:])):
            if min(s.road(*a), s.road(*b), s.road((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) < .22: continue
            za, zb = max(g(*a), g(*Q[i])), max(g(*b), g(*Q[i + 1])); wallz(m, a, b, (za - 1.5, zb - 1.5), (za + .62, zb + .62), .42, RUB) if L < 2 else wall(m, a, b, za - 1, za + 1.1, RUB, 0)
            if L < 2:
                [bar(m, (*a, za + h), (*b, zb + h), .035, GR, 5 if L == 0 else 3) for h in ((.85, 1.15) if L == 0 else (1.15,))]
                if L == 0: bar(m, (*a, za + .5), (*a, za + 1.18), .04, GR, 5)
                if i % (9 if L == 0 else 4) == 4 and side > 0: t = Vector((ta.y, -ta.x)); lamp(m, (*a, za + .4), 6.0, L, tuple(t), True, 0x3a3f42)
    # overflow chute with the mosaic, side walls and the sill above it. The slope is fixed: 418 m at the sill, 399.5 m at the toe
    zt, zb = 418.0 - s.z, 399.5 - s.z; xl, xr = s.L((82531, 0))[0], s.L((82503, 0))[0]; l = math.hypot(TX[1] - top[1], zt - zb); P = lambda u, v, o=0.0: (xl + (xr - xl) * u, TX[1] + (top[1] - TX[1]) * v, zb + (zt - zb) * v + o); nv = (10, 4, 2)[L]
    sheet(m, lambda u, v: P(u, v), (4, 2, 1)[L], nv, st(0xffffff, .34, 0, 93), uv=lambda u, v: (u * 28, v * 80))
    m.add(([P(0, 1), P(1, 1), (xr, TY[1], zt), (xl, TY[1], zt)], [(0, 1, 2, 3)]), CONC, solid=False)
    m.add(([(xl, TX[1], zb), (xl, TX[1] + 13, zb), (xr, TX[1] + 13, zb), (xr, TX[1], zb)], [(0, 1, 2, 3)]), CONC, solid=False); m.add(box(((xl + xr) / 2, TX[1] + 13, zb - 2.7), (30, .6, 6.0)), CONC)
    for x, k in ((xl, 1), (xr, -1)):
        o = x + k * .5; A = [(TX[1] + 13, zb - 5.5, zb + 1.5), (TX[1], zb - 5.5, zb + 2.4), (top[1], zt - 7, zt + 2.2), (TY[1], zt - 5, zt + 2.2)]
        for (ya, la, ha), (yb, lb, hb) in zip(A, A[1:]): Va = [(o + d, y, h) for y, lo, hi in ((ya, la, ha), (yb, lb, hb)) for d, h in ((-.5, lo), (-.5, hi), (.5, hi), (.5, lo))]; m.add((Va, [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (0, 1, 2, 3), (7, 6, 5, 4)]), CONC, angle=20, solid=False)
    for i in range((5, 3, 0)[L]): x = xl + (xr - xl) * (i + .5) / 5; m.add(box((x, top[1] - 1.5, zt + .7), (.7, 2.4, 1.6)), CONC, .06 if L == 0 else 0)
    if L < 2:  # pool and boulders at the foot, a place to stand for the picture
        for i in range((26, 10)[L]): x = float(q.uniform(xr - 8, xl + 8)); y = TX[1] + float(q.uniform(15, 24)); stone(m, (x, y, g(x, y) + .2), float(q.uniform(.7, 1.8)), st(0x6d5f55, .97), 900 + i, rich=L == 0) if s.road(x, y) > 2 else None
    N['hatta_dam']['fall'] = [round(float(v), 2) for v in (xl, xr, TX[1], top[1], zb, zt)]
    if L == 0:
        for x, y in ((82452, -50735), (82448, -50760), (82360, -50700), (82335, -50690), (82570, -50730), (82585, -50790), (82470, -50670)): p = s.L((x, y)); plant('hatta_dam', 'ghaf' if x % 2 else 'datePalm', *p, g(*p) - .1, .9) if s.road(*p) > 2.5 else None


def lake_of(s): return max((r[3][0] for r in s.rows('water', ('reservoir',), 'poly')), key=len)


def shore(m, s, P, w, L, area):
    """Rock face from the edge of the terrain down into the lake: ledges and gullies in place of a straight cut."""
    P = ccw(P); Q = even(P, (5.0, 17, 80)[L], True); n = len(Q); run = []; rows = (7, 5, 3)[L]
    def flush():
        if len(run) < 2: return
        V = [v for c in run for v in c]; C = [tuple(np.array(mix(lin(0x55473d), lin(0x8b745c), n2(v[0] * .05, v[1] * .05, v[2] * .06))) * (1.0 if v[2] > w + 1.2 else 1.5 if v[2] > w + .25 else .45)) for v in V]; F = [t for i in range(len(run) - 1) for j in range(rows - 1) for a, b, c, d in [(i * rows + j, i * rows + j + 1, (i + 1) * rows + j + 1, (i + 1) * rows + j)] for t in ((a, b, c), (a, c, d))]; surf(m, V, F, ROCK, col=C, angle=26, uv=[(v[0] + v[2] * .4, v[1] + v[2] * .8) for v in V])
    for i in range(n + 1):
        p = Vector(Q[i % n]); a, b = Vector(Q[(i - 1) % n]), Vector(Q[(i + 1) % n]); t = (b - a).normalized(); nn = Vector((t.y, -t.x))
        if not (area[0] < p.x < area[2] and area[1] < p.y < area[3]): flush(); run = []; continue
        top = s.g(*p) + .15; h = max(.6, top - w); reach = min(12.0, 1.0 + h * .8); o = p + nn * 1.0; c = [(o.x, o.y, s.g(*o) - .3)]
        for j in range(rows - 1): v = j / (rows - 2); q = p - nn * (.4 + reach * (v ** 1.4 * .85 + .15 * v)) + nn * (1.8 * (n2(p.x * .09, p.y * .09, j * 2.1) - .5) * min(1, h * .2) * (4 * v * (1 - v))); z = top - (h + .9) * v + (1.1 * (n2(p.x * .13, p.y * .13, j * 3.3 + 9) - .5) * min(1, h * .2) if 0 < j < rows - 2 else 0); c.append((q.x, q.y, z))
        run.append(c)
    flush()


@sight('hatta_lake', 'dam', 82414, -51268, 0, name='Hatta Dam Lake', ar='بحيرة سد حتا', hi='हट्टा बांध झील', clear=0, height_note='Highest point of the rock rim above the ground under the middle of the lake.')
def lake(m, L, s): shore(m, s, lake_of(s), LAKE - s.z, L, (-900, -1500, 900, 900))


def along(axis, p):
    best = (1e9, 0); t = 0
    for a, b in zip(axis, axis[1:]): d = Vector(b) - Vector(a); l = d.length; u = min(1, max(0, (Vector(p) - Vector(a)).dot(d) / l / l)); e = (Vector(a) + d * u - Vector(p)).length; best = min(best, (e, t + u * l)); t += l
    return best[1]


@sight('hatta_kayak', 'dam', 82176, -50800, 0, name='Hatta Kayak Dock', ar='رصيف قوارب الكاياك في حتا', hi='हट्टा कयाक घाट', clear=0, base=LAKE, height_note='Height of the shade roofs on the dock, an estimate. The model stands on the lake level of the map.')
def kayak(m, L, s):
    s.z = LAKE; W = lake_of(s); afloat = lambda p: inside(W, *p) and edge(W, *p) > 9; D = [r[3][0] for r in s.rows('infrastructure', ('pier',), 'poly') if s.W(centre(r[3][0]))[0] < 82300][0]; D = ccw(D); FL = st(0x8d9296, .7); OR = st(0xe06a1c, .6); P = D if L == 0 else D[::(1, 2)[L - 1]]; m.add((at(P, .42) + at(P, -.35), [tuple(range(len(P))), *[(i, len(P) + i, len(P) + (i + 1) % len(P), (i + 1) % len(P)) for i in range(len(P))]]), FL, angle=20, solid=False)
    E = even(D, 3.2, True); q = np.random.default_rng(2)
    for i, p in enumerate(E):
        n_ = Vector(p) - Vector(E[i - 1])
        if L < 2 and i % (1 if L == 0 else 3) == 0: bar(m, (*p, .3), (*p, 1.45), .055, OR, 6 if L == 0 else 3); bar(m, (*E[i - 1], 1.3), (*p, 1.3), .02, st(0xe9e4d4, .8), 3) if L == 0 and i % 7 not in (3, 4) else None
    cols = (0xe4531d, 0xf0b51c, 0x2a7fc0, 0xc92b3a, 0x3fa45a, 0xe88d22)
    def boat(c, a, col, two=True):
        l = 3.6; X = np.linspace(-1, 1, (9, 5, 3)[L]); R = [[(x * l / 2, .40 * (1 - abs(x) ** 2.6) * y, .10 + .16 * abs(x) ** 3 + z) for y, z in ((-1, .18), (-.75, .0), (0, -.14), (.75, 0), (1, .18), (.55, .24), (0, .12 if abs(x) < .6 else .26), (-.55, .24))] for x in X]; R = [[(c[0] + p[0] * cos(a) - p[1] * sin(a), c[1] + p[0] * sin(a) + p[1] * cos(a), c[2] + p[2]) for p in r] for r in R]; m.add(loft(R), st(col, .35), angle=50)
        if L == 0: [m.add(box((c[0] + x * cos(a), c[1] + x * sin(a), c[2] + .34), (.12, .5, .34), a), st(0x22262a, .8), solid=False) for x in (-.9, .35)]; b = a + .5; bar(m, (c[0] - 1.1 * cos(b), c[1] - 1.1 * sin(b), c[2] + .42), (c[0] + 1.1 * cos(b), c[1] + 1.1 * sin(b), c[2] + .46), .02, st(0x202326, .6), 4)
    n = (44, 26, 10)[L]; done = 0
    for i, p in enumerate(E * 2):
        if done >= n: break
        a, b = Vector(E[i % len(E) - 1]), Vector(p); t = (b - a)
        if t.length < 2.5: continue
        t.normalize(); o = Vector((t.y, -t.x)); c = b + o * 2.3
        if i % 5 == 4 or inside(D, *c) or edge(D, *c) < 1.6 or not afloat(c): continue
        boat((*c, 0), math.atan2(o.y, o.x), cols[i % 6]); done += 1
    for i in range((12, 8, 3)[L]): x, y = -30 - (i * 13.7) % 60, -80 - (i * 23.1) % 130; boat((x, y, 0), i * 1.7, cols[i % 6]) if afloat((x, y)) else None
    for i in range((5, 5, 2)[L]):  # pedal boats with a sun roof
        x, y = 20 + (i * 9) % 26, -72 - (i * 17) % 60
        if not afloat((x, y)): continue
        a = i * 1.1; Pp = lambda u, v, h: (x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), h); [m.add(box(Pp(0, k * .62, .15), (3.0, .5, .55), a), st(cols[i % 6], .4), .12 if L == 0 else 0) for k in (-1, 1)]; m.add(box(Pp(0, 0, .40), (2.4, 1.1, .1), a), WHITE, solid=False); umbrella(m, Pp(0, 0, 0), 1.25, 2.5, cols[(i + 2) % 6], L, i); bar(m, Pp(0, 0, .4), Pp(0, 0, 2.4), .03, STEEL, 4)
    c = Vector(centre(D)); C_ = sorted((e for e in E), key=lambda e: math.dist(e, c)); k = [v for v in (Vector(c) + Vector((dx, dy)) for dx in range(-40, 41, 4) for dy in range(-40, 41, 4)) if inside(D, *v) and edge(D, *v) > 1.7]
    for i, p in enumerate(k[:: max(1, len(k) // 4)][:4]): r = min(2.6, edge(D, *p) * .92); [bar(m, (p.x + r * .8 * a, p.y + r * .8 * b, .4), (p.x + r * .8 * a, p.y + r * .8 * b, 3.0), .06, GALV, 5 if L == 0 else 3) for a in (-1, 1) for b in (-1, 1)]; m.add(loft([[(p.x + r * a, p.y + r * b, 3.0) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(p.x + .1 * a, p.y + .1 * b, 4.2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]]), st(0xe9e2cf, .85), angle=30)
    if not k: umbrella(m, (*C_[0], 0), 1.8, 4.2, cols[0], L); bar(m, (*C_[0], .3), (*C_[0], 4.1), .05, GALV, 5)


# ---------------------------------------------------------------- 95 Hatta Heritage Village
@sight('hatta_heritage', 'village', 82782, -49470, 0, name='Hatta Heritage Village', ar='قرية حتا التراثية', hi='हट्टा धरोहर गांव', clear=0, height_note='Roof of the watch tower on its hill above the middle of the village. No published height was found; the tower is about 9 m, an estimate from photos.')
def heritage(m, L, s):
    W = [r[3][0] for r in s.rows('infrastructure', ('wall',), None) if r[1]][0]; W = ccw(W); B = s.rows('building', shape='poly'); g = s.g; q = np.random.default_rng(9); k = 0; IN = []
    for i, (_, nm, _, [P, *_]) in enumerate(B):
        c = centre(P)
        if not inside(W, *c) or nm: continue
        IN.append(P)
        if min(min(s.road(*p) for p in P), s.road(*c)) < .5: P = off(ccw(P), -max(.0, min(1.2, .6 - min(s.road(*p) for p in P))))
        if min(s.road(*p) for p in P) < .15: continue
        if L == 2 and abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) < 70: continue
        z = max(g(*p) for p in P); lo = min(g(*p) for p in P); A = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) / 2; e = max(range(len(P)), key=lambda j: math.dist(P[j], P[(j + 1) % len(P)])); u = Vector(P[(e + 1) % len(P)]) - Vector(P[e]); a = math.atan2(u.y, u.x); r = [rot((p[0] - c[0], p[1] - c[1]), -a) for p in P]; l, w = (max(p[j] for p in r) - min(p[j] for p in r) for j in (0, 1))
        z = lo + (z - lo) * .5 + .15
        if len(P) == 4 and A < 60 and k % 2 == 0: barasti(m, c, a, l * .95, w * .92, z, L, i)
        else: house(m, rough(P, .12, i) if L == 0 else P, z, 3.3 + (A > 90) * .9 + .4 * (k % 3) * .5, L, i, (MUD, MUDP, MUDL)[k % 3], .7 if k % 2 else 1.1, crown=A > 120, sink=max(1.2, z - lo + 1))
        k += 1
    # walls of loose stone round the village, open where a road passes
    Q = even(W, (3.5, 9.5, 45)[L], True); Q += Q[:1]
    for a, b in zip(Q, Q[1:]):
        if min(s.road(*a), s.road(*b), s.road(*(Vector(a) + Vector(b)) / 2)) < .9: continue
        wallz(m, a, b, (g(*a) - 1.2, g(*b) - 1.2), (g(*a) + 1.45, g(*b) + 1.45), .55, RUB) if L < 2 else wall(m, a, b, min(g(*a), g(*b)) - 1, max(g(*a), g(*b)) + 1.4, RUB, 0)
    # the two watch towers on their hills
    for i, (x, y) in enumerate(((82773.4, -49588), (82663.5, -49307))):
        c = s.L((x, y)); z = min(g(c[0] + 3.6 * a, c[1] + 3.6 * b) for a, b in ((-1, 0), (1, 0), (0, 1), (0, -1), (0, 0))); tower(m, c, z, 3.9 if i == 0 else 3.4, 9.0 if i == 0 else 8.0, L, i, 2.0)
        if L < 2:  # steps to the door and a flag
            r = 3.9 if i == 0 else 3.4; k_ = 9; a0 = max((math.atan2(-c[1], -c[0]) + d for d in np.linspace(0, 6.1, 14)), key=lambda t: min(1.6, min(s.road(c[0] + (r + 1.5) * cos(t - .9 + j * .11), c[1] + (r + 1.5) * sin(t - .9 + j * .11)) for j in range(9))) - .01 * abs(t))
            for j in range(k_): t = a0 - .9 + j * .11; m.add(box((c[0] + (r + .75) * cos(t), c[1] + (r + .75) * sin(t), z + (j + 1) * .30 / 2 - .5), (1.5, .62, (j + 1) * .30 + 1.0), t), RUB, .03 if L == 0 else 0, solid=False)
            t = a0 + .16; p, T = Vector((c[0] + r * 1.0 * cos(t), c[1] + r * 1.0 * sin(t))), Vector((-sin(t), cos(t))); opening(m, tuple(p - T * .55), tuple(p + T * .55), z + 2.75, z + 4.5, st(0x6a4a2e, .8), WOODD, L=L)
        if L == 0: q_ = [(c[0] + (4 + 7 * float(q.random())) * cos(t), c[1] + (4 + 7 * float(q.random())) * sin(t)) for t in q.uniform(0, 6.28, 16)]; [stone(m, (*p, g(*p) + .1), float(q.uniform(.5, 1.6)), st(0x7a6a58, .97), 70 + j, rich=True) for j, p in enumerate(q_) if s.road(*p) > 1.6]
    # court: stone paving, well, clay jars, an open palm leaf shade, falaj channel
    ct = s.L((82779, -49449)); free = lambda p, k_=1.0: s.road(*p) > k_ and not any(inside(P, *p) or edge(P, *p) < 1.0 for P in IN)
    spots = [p for p in (s.L((x, y)) for x in range(82725, 82860, 5) for y in range(-49500, -49400, 5)) if free(p, 3.2)]; spots.sort(key=lambda p: math.dist(p, ct)); w = spots[0]; z = g(*w); n = (18, 10, 6)[L]
    m.add(loft([[(w[0] + r * cos(2 * pi * i / n), w[1] + r * sin(2 * pi * i / n), z + h) for i in range(n)] for r, h in ((1.25, -.4), (1.2, .85), (.85, .85), (.85, -.2))], False, False), RUB, angle=30, solid=False)
    if L < 2:
        A = [(w[0] + 1.4 * cos(t), w[1] + 1.4 * sin(t), z) for t in (.3, 2.4, 4.5)]; [bar(m, a, (w[0], w[1], z + 3.0), .07, WOOD, 6 if L == 0 else 4) for a in A]; bar(m, (*w, z + 2.8), (*w, z + 1.0), .02, st(0xc9b78f, .9), 3)
        o = next((p for p in spots if math.dist(p, w) > 9 and free(p, 4.5)), None)
        if o: barasti(m, o, .3, 6.5, 4.2, g(*o), L, 77, h=2.3, open_=True); rug(m, o, .3, 5, 3, g(*o) + .08, 0x8f3a22)
        for i in range((12, 5)[L]): p = spots[(i * 3 + 2) % min(40, len(spots))]; p = (p[0] + 1.1 * (i % 2), p[1] + .7 * (i % 3)); (m.add([(p[0] + 0, p[1], g(*p))] and (lambda V_: ([(x, y, h + g(*p)) for x, y, h in V_[0]], V_[1]))(lathe([(.16, 0), (.30, .28), (.33, .5), (.17, .82), (.21, .92)], 10 if L == 0 else 6, p, False, False)), st(0xa5613a, .85), angle=60, solid=False)) if free(p, 1.4) else None
    # bare rock of the hills under the towers
    crag(m, s, s.L((82773.4, -49588)), 52, L, 11, IN); crag(m, s, s.L((82663.5, -49307)), 40, L, 12, [r[3][0] for r in B])
    if L == 0:
        j = 0
        for x in range(82695, 82910, 13):
            for y in range(-49625, -49360, 13):
                p = s.L((x + float(q.uniform(-4, 4)), y + float(q.uniform(-4, 4))))
                if inside(W, *p) and free(p, 2.4) and edge(W, *p) > 3 and math.dist(p, s.L((82773, -49588))) > 30 and q.random() < .55 and math.dist(p, w) > 6: plant('hatta_heritage', ('datePalm', 'datePalm', 'ghaf', 'datePalm', 'shrub')[j % 5], *p, g(*p) - .1, float(q.uniform(.75, 1.1))); j += 1


def crag(m, s, c, R, L, seed, holes=(), amp=2.6, cap=1e9):
    """Bare rock over a hill: ridges on top of the terrain that sink into it at the rim, at roads and at houses."""
    st_ = max((2.4, 7.0, 24.0)[L], R / (24, 9, 3)[L]); n = max(2, round(2 * R / st_)); V, K, C = [], [], []; box_ = [(min(p[0] for p in h), min(p[1] for p in h), max(p[0] for p in h), max(p[1] for p in h), h) for h in holes]
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = c[0] - R + 2 * R * i / n, c[1] - R + 2 * R * j / n; d = math.dist((x, y), c); k = smooth(R, R * .55, d + 9 * (n2(x * .08, y * .08, seed) - .5)) * smooth(3, 9, s.road(x, y)) * smooth(cap, cap - 5, s.g(x, y))
            for a, b, e, f, h in box_:
                if a - 6 < x < e + 6 and b - 6 < y < f + 6: k *= 0 if inside(h, x, y) else smooth(1, 6, edge(h, x, y))
            r1 = 1 - abs(2 * n2(x * .07 + 3, y * .05, seed) - 1); r2 = 1 - abs(2 * n2(x * .19, y * .23, seed + 2) - 1); t = smooth(4.2, 7.5, d); V.append((x, y, s.g(x, y) - .40 + k * (.62 + amp * t * (.55 * r1 * r1 + .30 * r2 * r2) + .22 * n2(x * .8, y * .8, seed)))); K.append(k); C.append(mix(s.soil(x, y), mul(mix(lin(0x5a4a40), lin(0x86705a), n2(x * .06, y * .06, seed + 4)), .8 + .45 * r1 * k), .25 + .55 * k))
    w = n + 1; F = [f for j in range(n) for i in range(n) for f in [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)] if max(K[a] for a in f) > .02 and max(V[a][2] for a in f) < cap + 3]; F = [t for i, f in enumerate(F) for t in (((f[0], f[1], f[2]), (f[0], f[2], f[3])) if i % 2 else ((f[0], f[1], f[3]), (f[1], f[2], f[3])))]; surf(m, V, F, ROCK, col=C, angle=28)


# ---------------------------------------------------------------- 96 Hatta Sign
@sight('hatta_sign', 'sign', 85774, -48576.5, 231, name='Hatta Sign', ar='لافتة حتا', hi='हट्टा साइन', clear=0, height_note='Published height of the letters: 19.28 m (Dubai Holding, 2023). The value here also holds the slope they stand on.')
def sign(m, L, s):
    H, W_ = 19.28, 60.0; LET = st(0xf4f2ec, .5, 0, 98); w = W_ / 5; crag(m, s, (0, 0), 78, L, 5, amp=5.0, cap=22); tops = []
    for i, ch in enumerate('HATTA'):  # block letters on a steel frame, each on its own footing
        x = -W_ / 2 + w * (i + .5); z = max(s.g(x + a * w * .4, b) for a in (-1, 0, 1) for b in (-1, 1)) + .9; t, b, d = 2.7, w * .43, 1.1; tops.append(z + H); K = H - t * 1.7; e = lambda q: (b - t) * (1 - q * H / K); poly = {'H': [[(-b, 0), (-b + t, 0), (-b + t, H), (-b, H)], [(b - t, 0), (b, 0), (b, H), (b - t, H)], [(-b + t, H * .43), (b - t, H * .43), (b - t, H * .57), (-b + t, H * .57)]], 'T': [[(-t / 2, 0), (t / 2, 0), (t / 2, H - t), (-t / 2, H - t)], [(-b, H - t), (b, H - t), (b, H), (-b, H)]], 'A': [[(-b, 0), (-b + t, 0), (0, K), (0, H), (-t * .62, H)], [(b - t, 0), (b, 0), (t * .62, H), (0, H), (0, K)], [(-e(.22), H * .22), (e(.22), H * .22), (e(.35), H * .35), (-e(.35), H * .35)]]}[ch]
        for P in poly:
            k = len(P); f, r = [(x + px, -d / 2, z + pz) for px, pz in P], [(x + px, d / 2, z + pz) for px, pz in P]; m.add((f + r, [tuple(range(k)), tuple(range(k, 2 * k))[::-1], *[(j, k + j, k + (j + 1) % k, (j + 1) % k) for j in range(k)]]), LET, .06 if L == 0 else 0, angle=20)
        if L < 2:
            for a in (-.36, .0, .36) if ch != 'T' else (-.05, .05): bar(m, (x + a * w, 2.6, s.g(x + a * w, 2.6) - .5), (x + a * w * (.4 if ch != 'H' else 1), .5, z + H * .62), .14, STEEL, 6 if L == 0 else 4); m.add(box((x + a * w, .2, z - 1.4), (1.4, 2.2, 3.0)), CONC, solid=False)
            m.add(box((x, -7, s.g(x, -7) + .7), (1.0, .5, .5), 0, -.5), st(0x2a2c2e, .5, .3), solid=False); m.add(box((x, -6.85, s.g(x, -7) + .95), (.8, .1, .35)), st(0xfff2dc, .3, 0, 11), solid=False)
    if L == 0: q = np.random.default_rng(1); [plant('hatta_sign', 'shrub', *p, s.g(*p) - .1, .8) for p in ((float(q.uniform(-70, 70)), float(q.uniform(-60, 60))) for _ in range(14)) if abs(p[1]) > 9 and s.road(*p) > 3]


# ---------------------------------------------------------------- rows of the places
def main():
    out = sys.argv[1]; ids = [a for a in sys.argv[2:] if a in N] or list(N); os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); info = os.path.join(out, 'sizes.json'); S = json.load(open(info)) if os.path.exists(info) else {}
    for i in ids:
        reset(); PLANT.pop(i, None); glyphs.cache_clear(); size = []
        for L, name in enumerate(('near', 'mid', 'far')): m = Model(); N[i]['f'](m, L, N[i]['s']); o, t = to_object(name, m, 12, (32, 32, 48)[L], False, .5, True, 30); b = np.array([v.co[:] for v in o.data.vertices]); size.append((*(b.max(0) - b.min(0)).round(2).tolist(), round(float(b.max(0)[2]), 2), t))
        export(os.path.join(out, f'landmarks_{i}.glb')); S[i] = dict(row=N[i]['row'], size=size, plants=PLANT.get(i, []), extra={k: N[i][k] for k in ('fall', 'fire', 'cars') if k in N[i]}); json.dump(S, open(info, 'w')); print(f'[nature] {i}', size, flush=True)
if __name__ == '__main__': main()
