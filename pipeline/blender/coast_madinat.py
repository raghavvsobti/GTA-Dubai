"""Madinat Jumeirah (souk, hotels, theatre, conference centre, summer houses) and Wild Wadi."""
from coast_kit import *

SAND, SANDP, SANDT = st(0xd8b98a, .92, 0, 70), st(0xd8b98a, .92, 0, 71), st(0xe9d3a9, .9, 0, 71)
PEACH, PEACHP, CREAM = st(0xdcb48c, .92, 0, 70), st(0xdcb48c, .92, 0, 71), st(0xecdcbc, .9, 0, 71)
ROOFS, SHADE = st(0xc9ad80, .95), st(0x2b2119, .8)
SCREEN = st(0x54371f, .75)


def town(m, L, P, seed, ang, wall, plain, trim, *, h=8.5, lo=(11, 22), hi=(9, 14), n=24, up=(3, 8), towers=20, top=24, tw=(4.2, 5.6), g=4.0, step=5.2, arc=(2.9, 2.0, 1.2), inset=2.2, teeth=True, seedt=1):
    """A block of the Madinat: arcades on the ground, windows above, smaller houses with crenels and wind towers on the roof."""
    P = ccw(P); S = shapely.make_valid(Polygon(P)); Q = P if L < 2 else outer(max(parts(shapely.simplify(S, 3)), key=lambda q: q.area)); r = np.random.default_rng(seed)
    skin(m, [at(Q, -.6), at(Q, g)], plain, angle=25); body(m, Q, g, h, wall, ROOFS, .9, trim, L)
    if L < 2: ledge(m, Q, g - .2, .4, .25, trim)
    arcade(m, P, 0, step * (1 if L == 0 else 1.5), *arc, SHADE, trim, L) if L < 2 else None
    if L == 0 and teeth: crenels(m, P, h, plain, 2.1, 1.1, .8)
    H = pack(S.buffer(-inset, join_style='mitre'), ang, n, lo, hi, seed, 1.5)
    for i, (c, a, l, w, q) in enumerate(H[:(99, 40, 16)[L]]):
        z = h + r.uniform(*up); body(m, q, h - .9, z, wall, ROOFS, .7, trim, L)
        if L == 0 and i < 14: crenels(m, q, z, plain, 1.9, 1.05, .7)
        if L == 0 and i % 4 == 1: pergola(m, c, a, l * .55, w * .6, 2.6, L, SCREEN, z - .7)
    for i, (c, a, l, w, q) in enumerate(H[:(towers, min(towers, 18), min(towers, 14))[L]]):
        t = r.uniform(*tw); s = (r.choice((-1, 1)) * (l / 2 - t * .5), r.choice((-1, 1)) * (w / 2 - t * .5)); p = rot(s, a); windtower(m, c[0] + p[0], c[1] + p[1], h - .9, top * (r.uniform(.78, .97) if i else 1), t, a, plain, trim, L)
    return H


def souk_madinat(m, L, D, to, r):
    P = ccw(D['souk']); a = DEG(-9.9); town(m, L, P, 11, a, SAND, SANDP, SANDT, h=8.3, n=50, up=(2.4, 7.5), towers=22, top=26.6, tw=(4.0, 5.4))
    c, t, n, l = nearest(P, *to(-11440, -12368)); an = math.atan2(t[1], t[0]); g = on(c, n, -1.5) # east gate to the round court
    body(m, turned(g, an, 13, 7), -.5, 14.5, SANDP, ROOFS, .8, SANDT, L); f = on(g, n, 3.5)
    arch(m, f, n, 5.4, 4.2, 2.8, SHADE, SANDT if L < 2 else None, d=.7, band=.7, k=(8, 4, 2)[L]); sign(m, 'SOUK MADINAT JUMEIRAH', f, n, 9.6, .62, st(0x3a2a1c, .5, .4), L, 'Serif-Bold', o=.2, width=11.5); sign(m, 'سوق مدينة جميرا', f, n, 11.0, .95, st(0x3a2a1c, .5, .4), L, 'Sans-Bold', True, o=.2, width=9)
    if L == 0: crenels(m, turned(g, an, 13, 7), 14.5, SANDP, 1.6, .9, .8)
    for s in (-1, 1): q = on(g, t, s * 9.5); windtower(m, *q, -.5, 21.5, 5.2, an, SANDP, SANDT, L)
    c, t, n, l = nearest(P, *to(-11594, -12337)); an = math.atan2(t[1], t[0]) # Theatre of Digital Art, by the water
    body(m, turned(on(c, n, -.6), an, min(l, 10), 2.4), -.5, 9.8, SANDP, ROOFS, .6, SANDT, L); f = on(c, n, .6); arch(m, f, n, 3.4, 3.0, 1.9, st(0x1a1c40, .3), SANDT if L < 2 else None, d=.6, band=.55, k=(7, 4, 2)[L]); sign(m, 'THEATRE OF DIGITAL ART', f, n, 6.3, .46, LITW, L, 'Sans-Bold', o=.18, width=8.6); sign(m, 'TODA', f, n, 7.2, 1.1, LITW, L, 'Sans-Bold', o=.18)


def hotel(m, L, P, seed, ang, wall, plain, trim, floors, top, up, n, towers, front, name, ar, porch=True, tw=(5, 6.6)):
    """A resort palace of the Madinat: storeys with screens and balconies, a roofscape of houses and wind towers, a gate with a portico."""
    P = ccw(P); h = 4.0 + 3.7 * floors + .4; town(m, L, P, seed, ang, wall, plain, trim, h=h, lo=(14, 26), hi=(10, 16), n=n, up=up, towers=towers, top=top, tw=tw, step=6.4, arc=(3.4, 2.2, 1.3), inset=1.0)
    if L < 2:
        for a, b, l, t, nn in edges(P):
            if l < 11: continue
            k = int(l / 7); an = math.atan2(t[1], t[0])
            for i in range(k):
                p = on(on(a, t, (i + .5) * l / k), nn, .65)
                for f in range(floors):
                    if (i + f) % (2 if L == 0 else 4): continue
                    m.add(box((*p, 4.0 + 3.7 * f + .75), (3.6, 1.3, 1.1), an), trim, solid=False)
                    if L == 0 and f == floors - 1: hip(m, turned(on(on(a, t, (i + .5) * l / k), nn, .6), an, 3.8, 1.4), 4.0 + 3.7 * f + 3.1, .7, SCREEN, L, .25)
    c, t, nn, l = nearest(P, *front); an = math.atan2(t[1], t[0]); g = on(c, nn, 1.2); body(m, turned(g, an, 19, 5), -.5, h + 2.4, plain, ROOFS, .8, trim, L); f = on(g, nn, 2.5)
    arch(m, f, nn, 7, 6.2, 3.6, SHADE, trim if L < 2 else None, d=.8, band=.9, k=(9, 4, 2)[L]); sign(m, name, f, nn, h - 1.4, .85, st(0x4a3420, .5, .4), L, 'Serif-Bold', o=.2, width=16.5); sign(m, ar, f, nn, h + .1, 1.1, st(0x4a3420, .5, .4), L, 'Sans-Bold', True, o=.2, width=12)
    for s in (-1, 1): windtower(m, *on(g, t, s * 12.5), -.5, h + 11, 6, an, plain, trim, L)
    if L == 0: crenels(m, turned(g, an, 19, 5), h + 2.4, plain, 1.8, 1.0, .85)


def mina_salam(m, L, D, to, r):
    P = ccw(D['foyer']); c = centre(P); a = math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]); Q = turned(c, a, 21, 14); skin(m, [at(Q, 5.8), at(Q, 7.4)], SANDP, cap0=st(0x8a6340, .7), cap1=ROOFS, angle=20) # roof over the drive
    for x in (-9.6, -3.2, 3.2, 9.6):
        for y in (-6.4, 6.4): p = rot((x, y), a); L < 2 and m.add(box((c[0] + p[0], c[1] + p[1], 2.9), (.9, .9, 5.9), a), SANDT, solid=False)
    if L == 0: crenels(m, Q, 7.4, SANDP, 1.7, .95, .7, full=True)
    hotel(m, L, D['hotel'], 21, DEG(76.8), SAND, SANDP, SANDT, 5, 43, (3.4, 8.6), 22, 11, to(-11478, -12166), 'MINA A\'SALAM', 'ميناء السلام')
def al_qasr(m, L, D, to, r): hotel(m, L, D['hotel'], 31, DEG(35), PEACH, PEACHP, CREAM, 6, 43, (3.4, 7.5), 22, 11, to(-11625, -12480), 'JUMEIRAH AL QASR', 'جميرا القصر')


def madinat_arena(m, L, D, to, r):
    P = ccw(D['hall']); town(m, L, P, 41, DEG(-69.8), SANDP, SANDP, SANDT, h=13.5, lo=(26, 44), hi=(20, 30), n=9, up=(2.5, 5), towers=9, top=25.6, tw=(5.4, 6.6), step=8.2, arc=(4.6, 3.4, 2.2), inset=3)
    if L < 2: arcade(m, P, 6.6, 8.2, 2.6, 2.6, 1.3, SCREEN, SANDT, L, minl=9)
    c, t, n, l = nearest(P, *to(-11318, -12245)); an = math.atan2(t[1], t[0]); body(m, turned(on(c, n, .5), an, 24, 5), -.5, 17, SANDP, ROOFS, .8, SANDT, L); f = on(c, n, 3)
    for s in (-7.2, 0, 7.2): arch(m, on(f, t, s), n, 5, 5.2, 3.0, SHADE, SANDT if L < 2 else None, d=.7, band=.7, k=(8, 4, 2)[L])
    sign(m, 'MADINAT JUMEIRAH', f, n, 11.4, 1.0, st(0x3a2a1c, .5, .4), L, 'Serif-Bold', o=.2, width=20); sign(m, 'مدينة جميرا', f, n, 13.3, 1.3, st(0x3a2a1c, .5, .4), L, 'Sans-Bold', True, o=.2)


def dar_al_masyaf(m, L, D, to, r):
    for i in range(8):
        P = ccw(D[f'v{i}']); town(m, L, P, 60 + i, math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]), SAND, SANDP, SANDT, h=8.0, lo=(8, 12), hi=(6, 9), n=3, up=(1.6, 3), towers=2, top=14.8, tw=(3.0, 3.6), step=4.4, arc=(2.3, 1.7, .9), inset=1)


# ---------------------------------------------------------------- Wild Wadi
SLIDE = [0xe2452f, 0xf3b62a, 0x25a7b4, 0x2f6fc4, 0xe0559a, 0x6bb344]
def flume(m, path, r, style, L, legs=st(0xe8e4da, .6), open_=True, ground=0.0, every=7):
    """A slide: a half pipe on posts, or a closed tube."""
    p = [Vector(q) for q in path]; n = (7, 5, 3)[L]
    if open_:
        R = []
        for i, q in enumerate(p):
            t = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]); s = Vector((t.y, -t.x, 0)).normalized(); R.append([tuple(q + s * r * cos(a) + Vector((0, 0, r * .9 * (1 + sin(a))))) for a in np.linspace(pi, 2 * pi, n)])
        V, F = loft(R, False, False, False); k = len(V); m.add((V + V, F + [tuple(j + k for j in f[::-1]) for f in F]), style, angle=50, solid=False)
    else: m.add(tube([tuple(q + Vector((0, 0, r))) for q in p], r, (10, 7, 4)[L], L < 2, L < 2), style, angle=60, solid=False)
    if L == 0:
        d = 0
        for a, b in zip(p, p[1:]):
            d += (b - a).length
            if d > every and b.z > ground + 1.6: d = 0; bar(m, (b.x, b.y, ground), (b.x, b.y, b.z + .1), .16, legs, 6)
def spline(P, n=6):
    """Smooth path through points."""
    P = [Vector(p) for p in P]; o = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(n): t = k / n; o.append(tuple(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o + [tuple(P[-1])]


def dhow(m, c, a, l, L, hull=st(0x6b4326, .7), deck=st(0x9a7448, .7), z=0.0, sail=None):
    """Wooden dhow with a raked bow, a high stern and a mast with a slanting yard."""
    n = (13, 7, 4)[L]; R = []; ca, sa = cos(a), sin(a); G = lambda x, y, h: (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, z + h); w = l * .15
    for i in range(n):
        u = i / (n - 1); x = (u - .5) * l; b = w * max(.03, math.sin(pi * min(1, u * .96 + .16)) ** .75) * (1 if u > .1 else .9); top = l * (.10 + .13 * abs(u - .42) ** 1.7 * 3.2); keel = l * .09 * max(0, (u - .72) / .28) ** 2 + l * .02 * max(0, (.1 - u) / .1); R.append([G(x + (top * .5 if u > .9 else 0), -b, top), G(x, -b * .8, keel + top * .35), G(x, 0, keel - .3), G(x, b * .8, keel + top * .35), G(x + (top * .5 if u > .9 else 0), b, top)])
    m.add(loft(R, False, False, False), hull, angle=40, solid=False); m.add(([R[i][j] for i in range(n) for j in (0, 4)], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n - 1)]), deck, angle=40, solid=False); m.add((R[0], [(4, 3, 2, 1, 0)]), hull, solid=False)
    if L < 2:
        for s in (0, 4): m.add(tube([Vector(R[i][s]) + Vector((0, 0, .12)) for i in range(n)], .16 * l / 24, 5), st(0xc9a066, .6), solid=False, angle=60)
        m.add(box(G(-l * .36, 0, l * .21), (l * .2, w * 1.35, l * .10), a), hull, solid=False); m.add(box(G(-l * .36, 0, l * .265), (l * .23, w * 1.6, .16), a), deck, solid=False)
        mt = l * .62; bar(m, G(l * .05, 0, l * .08), G(l * .09, 0, mt), .14 * l / 20, hull, 7, .09 * l / 20); bar(m, G(-l * .30, 0, l * .30), G(l * .42, 0, mt * 1.12), .10 * l / 20, hull, 6, .05 * l / 20)
        if L == 0:
            for q in ((-.46, 0, .27), (.48, 0, .25), (.02, .14, .14), (.02, -.14, .14)): bar(m, G(q[0] * l, q[1] * l * .9, q[2] * l * .9), G(l * .09, 0, mt), .03, st(0x3a3026, .8), 3)
    if sail: m.add(([G(-l * .28, .05, l * .31), G(l * .40, .05, mt * 1.09 if L < 2 else l * .69), G(l * .02, l * .04, l * .24)] * 1, [(0, 1, 2)]), sail, solid=False); m.add(([G(-l * .28, .03, l * .31), G(l * .40, .03, l * .69), G(l * .02, l * .04 - .02, l * .24)], [(2, 1, 0)]), sail, solid=False)


def wild_wadi(m, L, D, to, r):
    rockw, rockt = st(0xc39a6b, .95, 0, 77), st(0xb58754, .95, 0, 77); deck = st(0xd9c49c, .9); blue = 0x2fb7cf
    pool(m, D['_wave'], L, 0x2bb0d2); pool(m, D['_dhow'], L, blue); pool(m, D['_lagoon'], L, blue); pool(m, D['_flood'], L, blue)
    for k, c in (('_wipe', 0x3fc0de), ('_rip', 0x3fc0de)): # Flowriders: a sheet of water up a padded slope
        P = ccw(D[k]); c_ = centre(P); pool(m, P, L, c)
        a0, b0, l, t, n = max(edges(P), key=lambda e: e[2]); w = l * .6; mid = on(a0, t, l / 2); G = lambda s, d, z: (*on(on(mid, t, s), n, -d), z); m.add(([G(-w / 2, .5, 2.6), G(-w / 2, 7, .45), G(w / 2, 7, .45), G(w / 2, .5, 2.6)], [(0, 1, 2, 3)]), st(0x9fe3ef, .1, 0, 76), solid=False)
        m.add(box((*on(mid, n, -.1), 1.4), (w + 1.5, 1.2, 2.8), math.atan2(t[1], t[0])), rockw, solid=False)
    # the lazy river that joins the pools
    riv = spline([(*to(x, y), .12) for x, y in ((-11150, -11630), (-11128, -11642), (-11124, -11664), (-11146, -11676), (-11166, -11690), (-11176, -11712), (-11160, -11722), (-11140, -11706), (-11124, -11692), (-11110, -11662), (-11108, -11636), (-11124, -11612))], (4, 2, 1)[L]); R = []
    for i, q in enumerate(riv): t = Vector(riv[min(i + 1, len(riv) - 1)]) - Vector(riv[max(i - 1, 0)]); s = Vector((t.y, -t.x, 0)).normalized() * 2.6; e = s * 1.3; q = Vector(q); R.append([tuple(q - e), tuple(q - s + Vector((0, 0, .25))), tuple(q - s), tuple(q + s), tuple(q + s + Vector((0, 0, .25))), tuple(q + e)])
    N = len(R); V = [(x, y, z) for q in R for x, y, z in q]; m.add((V, [(6 * i + 2, 6 * i + 8, 6 * i + 9, 6 * i + 3)[::-1] for i in range(N - 1)]), st(blue, .06, 0, 76), solid=False, uv=[[(V[j][0], V[j][1]) for j in (6 * i + 2, 6 * i + 8, 6 * i + 9, 6 * i + 3)[::-1]] for i in range(N - 1)])
    if L < 2: m.add((V, [(6 * i + a, 6 * i + 6 + a, 6 * i + 7 + a, 6 * i + 1 + a)[::-1] for i in range(N - 1) for a in (0, 1, 3, 4)]), deck, angle=30, solid=False)
    # the rock mountain with the tower of the two big slides
    c = to(-11107, -11681); g = np.random.default_rng(4)
    for i in range((30, 14, 4)[L]): a = g.uniform(0, 6.28); d = g.uniform(3, 17); rock(m, c[0] + d * cos(a), c[1] + d * sin(a), g.uniform(4, 7), max(3, 17 - d * .75 + g.uniform(-2, 2)), L, i, rockw)
    P = turned(c, DEG(52), 9, 9); body(m, P, 0, 25, SANDP, ROOFS, .8, SANDT, L)
    for q in P: m.add(box((*[c[k] + (q[k] - c[k]) * .82 for k in (0, 1)], 27.2), (.6, .6, 4.6), DEG(52)), SANDT, solid=False)
    hip(m, P, 29.3, 3.4, SCREEN, L, .9)
    if L == 0: crenels(m, P, 25, SANDP, 1.5, .8, .7); arcade(m, P, 14, 4, 2, 2, 1, SHADE, SANDT, L); [arch(m, on(p, n, 0), n, 1.6, 1.8, .9, SHADE, SANDT, 20) for a, b, l, t, n in edges(ccw(P)) for p in (on(a, t, l * .3), on(a, t, l * .7))]
    k = (9, 4, 2)[L]; T = lambda *Q: spline([(*to(x, y), z) for x, y, z in Q], k)
    flume(m, T((-11110, -11676, 25), (-11117, -11668, 20), (-11126, -11656, 8), (-11134, -11646, 2.4), (-11146, -11632, .6)), 1.0, st(0xf4f1e8, .35), L, open_=False) # the steep one
    flume(m, T((-11102, -11677, 24), (-11090, -11664, 21), (-11098, -11646, 18), (-11112, -11652, 14), (-11106, -11668, 10.5), (-11093, -11656, 7), (-11099, -11640, 3), (-11112, -11630, .4)), 1.25, st(SLIDE[1], .35), L)
    flume(m, T((-11111, -11686, 22), (-11125, -11696, 18), (-11137, -11686, 14), (-11130, -11674, 10), (-11142, -11666, 6), (-11156, -11672, .5)), 1.5, st(SLIDE[2], .35), L)
    if L < 2: # the bowl of Tantrum Alley
        b = to(-11140, -11700); m.add(lathe([(1.2, 4.2), (4, 6.2), (6.8, 9.6), (7.6, 12), (7.8, 12.1), (7, 9.4), (4.2, 5.8), (1.2, 3.8)], (22, 12)[L], b, False, False), st(SLIDE[4], .35), angle=60, solid=False)
        for i in range(6): a = i * pi / 3; bar(m, (b[0] + 6.4 * cos(a), b[1] + 6.4 * sin(a), 0), (b[0] + 6.9 * cos(a), b[1] + 6.9 * sin(a), 10), .22, st(0xe8e4da, .6), 6)
        flume(m, T((-11112, -11688, 20), (-11126, -11704, 16), (-11134, -11702, 12)), 1.4, st(SLIDE[4], .35), L); flume(m, T((-11140, -11700, 3.4), (-11150, -11694, 2.2), (-11164, -11690, .4)), 1.4, st(SLIDE[4], .35), L)
    # Juha's Dhow: the play ship in the lagoon
    s = centre(ccw(D['_dhow'])); a = DEG(50); dhow(m, s, a, 30, L, z=.3); F = lambda x, y: (s[0] + rot((x, y), a)[0], s[1] + rot((x, y), a)[1])
    for i, (x, y, X, Y, z) in enumerate(((-6, 4, -12, 15, 5), (0, 4.2, 2, 17, 5), (6, 4, 14, 13, 5), (-6, -4, -10, -15, 5), (1, -4.2, 0, -17, 5), (7, -4, 14, -12, 5))): flume(m, spline([(*F(x, y), z), (*F(x + (X - x) * .35, y + (Y - y) * .3), z * .72), (*F(X, Y), .4)], (6, 3, 1)[L]), .75, st(SLIDE[i], .35), L, every=4)
    if L == 0:
        for i, (x, y) in enumerate(((-13, 9), (11, -13), (-3, 19), (9, 18), (17, 3))): q = F(x, y); umbrella(m, *q, 1.8, 3.4, st(SLIDE[i], .5), L); bar(m, (*q, 0), (*q, 3.6), .12, STEELW, 6)
    # the wave pool: a rock wall on the deep side with waterfalls
    W_ = ccw(D['_wave']); wc = centre(W_)
    for i, (a_, b_, l, t, n) in enumerate(edges(W_)):
        mid = on(a_, t, l / 2)
        if mid[1] - wc[1] > 8 and l > 1:
            for q in range(max(1, int(l / (5 if L == 0 else 9)))): p = on(on(a_, t, (q + .5) * l / max(1, int(l / 5))), n, 3.6); L < 2 and rock(m, *p, 3.8, 2.4 + 2.6 * ((i * 7 + q * 3) % 5) / 4, L, i * 9 + q, rockw)
    # houses at the gate and along the edge
    for i, b in enumerate(('b1', 'b2', 'b3')): P = ccw(D[b]); town(m, L, P, 80 + i, 0, SANDP, SANDP, SANDT, h=5.8, lo=(6, 9), hi=(5, 7), n=2, up=(1.4, 2.6), towers=1, top=12.5, tw=(3.0, 3.6), step=4.6, arc=(2.4, 1.8, 1), inset=.6)
    e = to(-11228, -11776); an = DEG(52); body(m, turned(e, an, 21, 6), -.4, 8, SANDP, ROOFS, .7, SANDT, L); n = (sin(an), -cos(an)); f = on(e, n, 3)
    for w in (n, (-n[0], -n[1])): arch(m, on(e, w, 3), w, 5, 3.6, 2.3, SHADE, SANDT if L < 2 else None, d=.6, band=.6, k=(7, 4, 2)[L])
    for q in (-13, 13): windtower(m, *on(e, (cos(an), sin(an)), q), -.4, 15, 4.6, an, SANDP, SANDT, L)
    best = min((n, (-n[0], -n[1])), key=lambda w: w[1]); sign(m, 'WILD WADI', on(e, best, 3), best, 6.4, 1.0, st(0x1d6f8a, .5), L, 'Sans-Bold', o=.25); sign(m, 'وايلد وادي', on(on(e, best, 3), (cos(an), sin(an)), 7), best, 4.2, .8, st(0x1d6f8a, .5), L, 'Sans-Bold', True, o=.25)
    g = np.random.default_rng(9); park = shapely.make_valid(Polygon(D['_park'])).buffer(-5); wet = shapely.union_all([Polygon(D[k]).buffer(4) for k in ('_wave', '_dhow', '_lagoon', '_flood', '_wipe', '_rip')] + [LineString([q[:2] for q in riv]).buffer(5)] + [Polygon(D[b]).buffer(3) for b in ('b0', 'b1', 'b2', 'b3')]); free = park.difference(wet).difference(Point(c).buffer(26)); x0, y0, x1, y1 = free.bounds; k = 0
    while k < (46, 20, 0)[L]:
        p = Point(g.uniform(x0, x1), g.uniform(y0, y1))
        if not free.contains(p): continue
        k += 1
        if k % 3 == 0: rock(m, p.x, p.y, g.uniform(1.2, 2.8), g.uniform(1, 2.6), max(L, 1), k, rockt)
        else: umbrella(m, p.x, p.y, 1.7, 2.3, st(0xb99a5e, .95), L)


MODELS = dict(souk_madinat=souk_madinat, mina_salam=mina_salam, al_qasr=al_qasr, madinat_arena=madinat_arena, dar_al_masyaf=dar_al_masyaf, wild_wadi=wild_wadi)
if __name__ == '__main__': run(MODELS, sys.argv[1:])
