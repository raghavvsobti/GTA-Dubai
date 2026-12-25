"""Beaches: Kite Beach, Jumeirah Public Beach, J1 Beach and La Mer. The rows of umbrellas, palms, kites and waves are instanced by src/render/models/sights/coast.ts."""
from coast_kit import *

SANDY = st(0xdccba8, .99, 0, 77); TIM, TIMD, TIML = st(0x9a7146, .75), st(0x5a3b24, .75), st(0xc29a68, .7); WHI, WHIL = st(0xf2efe7, .6), st(0xf2efe7, .6, 0, 75); TRK, TRKL = st(0x7f959c, .9), st(0xf2f0e8, .8); RED_, YEL, TEAL, NAVY = st(0xd2382c, .5), st(0xf2bd2e, .5), st(0x2aa3ad, .5), st(0x24405e, .5); REED = st(0xb69a62, .95)
OUT = lambda a: (cos(a), sin(a))


def shore(m, L, D, w=34):
    """The sand: patches that round the steps of the map outline, and a slope from the beach into the water."""
    P = np.array(D['_shore'])[:: (1, 2, 6)[L]]; t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; N = np.stack([t[:, 1], -t[:, 0]], 1); g = np.random.default_rng(2); wob = np.interp(np.arange(len(P)), np.arange(0, len(P) + 6, 6), g.uniform(-1.2, 1.2, len(np.arange(0, len(P) + 6, 6))))
    prof = [(-1.2, .035), (0, .02), (2.4, -.12), (6.2, -.66), (10.4, -1.42), (16, -2.6)] if L < 2 else [(0, .03), (12, -1.9)]; V = [(*(p + n * (s + (wob[i] if 1 < s < 11 else 0))), z) for i, (p, n) in enumerate(zip(P, N)) for s, z in prof]; k = len(prof)
    F = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(len(P) - 1) for j in range(k - 1)]; m.add((V, F), SANDY, angle=60, solid=False, uv=[[V[i][:2] for i in f] for f in F])
    for q in [D[k] for k in D if k.startswith('_fill')]:
        q = ccw(q); m.add((at(q, .025), [tuple(range(len(q)))]), SANDY, solid=False, uv=[[p[:2] for p in q]])
def ribbon(m, P, w, z, style, off_=0.0):
    P = np.array([p[:2] for p in P], float); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; n = np.stack([-t[:, 1], t[:, 0]], 1); V = [(*(p + n[i] * (off_ + s * w / 2)), z) for i, p in enumerate(P) for s in (-1, 1)]; m.add((V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)[::-1] for i in range(len(P) - 1)]), style, angle=40, solid=False)
def track(m, L, D):
    """Soft running track with white lines, and a low timber edge with lamps."""
    P = np.array(D['_track']); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); n = int(s[-1] / (5, 14, 60)[L]); T = np.arange(n + 1) * s[-1] / n; P = np.stack([np.interp(T, s, P[:, 0]), np.interp(T, s, P[:, 1])], 1)
    for _ in range(2 if L < 2 else 0): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    ribbon(m, P, 4.4, .05, TRK)
    if L == 2: return
    for o in (-2.05, 0, 2.05): ribbon(m, P, .09, .065, TRKL, o)
    if L == 0:
        t = np.gradient(P, axis=0)
        for i in range(3, len(P) - 2, 7): a = math.atan2(t[i][1], t[i][0]); q = P[i] + np.array([-sin(a), cos(a)]) * 2.9; bar(m, (*q, 0), (*q, 3.6), .07, st(0x3b4246, .4, .6), 6); m.add(cyl((*q, 3.6), (*q, 3.75), .28, n=8), LITW, angle=40, solid=False)
def mast(m, x, y, h, L, flag=None, r=.09):
    bar(m, (x, y, 0), (x, y, h), r if L < 2 else .3, STEELW, 6 if L == 0 else 3, cap=True)
    if flag and L < 2: m.add(([(x, y, h - .1), (x + 1.5, y + .5, h - .25), (x + 1.45, y + .5, h - 1.1), (x, y, h - 1.0)], [(0, 1, 2, 3)]), flag, solid=False); m.add(([(x, y, h - .1), (x + 1.5, y + .5, h - .25), (x + 1.45, y + .5, h - 1.1), (x, y, h - 1.0)], [(3, 2, 1, 0)]), flag, solid=False)
def stairs(m, p, a, h, style, w=1.0):
    n = int(h / .28); u = OUT(a)
    for i in range(n): m.add(box((p[0] + u[0] * i * .28, p[1] + u[1] * i * .28, h - (i + .5) * h / n), (.3, w, .07), a), style, solid=False)


def guard(m, x, y, a, L, wood=False, col=RED_):
    """Lifeguard tower: a cabin on legs with a deck, a ramp, a roof and a flag."""
    F = lambda u, v: (x + rot((u, v), a)[0], y + rot((u, v), a)[1]); B, R, H = (TIM, TIMD, 2.2) if wood else (WHI, col, 2.4)
    if L == 2: m.add(box((x, y, H + 1.6), (2.4, 2.4, 3.2), a), B, solid=False); return
    for u in (-1.5, 1.5):
        for v in (-1.3, 1.3): q = F(u, v); m.add(box((*q, H / 2), (.18, .18, H), a), TIMD if wood else STEELW, solid=False)
    m.add(box((*F(.35, 0), H), (4.2, 3.2, .16), a), TIML, solid=False); m.add(box((*F(-.4, 0), H + 1.25), (2.2, 2.3, 2.3), a), B, solid=False)
    for (u, v, w, d) in ((.72, 0, .06, 1.9), (-.4, 1.17, 1.7, .06), (-.4, -1.17, 1.7, .06)): m.add(box((*F(u, v), H + 1.55), (w, d, 1.0), a), GLASSF, solid=False)
    m.add((loft([[(*F(u, v), H + 2.45) for u, v in ((-2, -1.8), (2.2, -1.8), (2.2, 1.8), (-2, 1.8))], [(*F(u, v), H + (3.5 if wood else 2.95)) for u, v in ((-.5, -.3), (.6, -.3), (.6, .3), (-.5, .3))]], True, True)), REED if wood else R, angle=20, solid=False)
    if L == 0:
        for v in (-1.55, 1.55): m.add(box((*F(1.0, v), H + 1.0), (2.8, .06, .08), a), TIML if wood else R, solid=False); [m.add(box((*F(u, v), H + .5), (.07, .07, 1.0), a), TIML if wood else R, solid=False) for u in (.9, 2.35)]
        m.add(box((*F(2.38, .8), H + 1.0), (.06, 1.5, .08), a), TIML if wood else R, solid=False); stairs(m, F(2.4, -.8), a, H, TIML); mast(m, *F(-1.6, 1.4), H + 4.6, L, YEL)


KC = [0xf2efe7, 0xe9b44c, 0x2aa3ad, 0xd96f4b, 0x24405e, 0x86a873]
def kiosk(m, x, y, a, L, k):
    """A food kiosk made of a box with a serving window, an awning, a deck with stools and a sign board."""
    F = lambda u, v: (x + rot((u, v), a)[0], y + rot((u, v), a)[1]); W, l = st(KC[k % 6], .6, .1, 73), 6.2; m.add(box((*F(0, 0), 1.45), (2.6, l, 2.9), a), W, solid=False)
    if L == 2: return
    m.add(box((*F(0, 0), 3.0), (3.1, l + .5, .2), a), WHI, solid=False); m.add(box((*F(1.31, .6), 1.75), (.06, 3.2, 1.1), a), GLASSF, solid=False); m.add(box((*F(1.55, .6), 1.12), (.55, 3.4, .08), a), TIM, solid=False); m.add(box((*F(2.7, 0), .10), (3.6, l + 1.4, .2), a), TIML, solid=False)
    A = [(*F(1.3, -1.4), 2.75), (*F(1.3, 2.6), 2.75), (*F(3.0, 2.6), 2.35), (*F(3.0, -1.4), 2.35)]; s = st(KC[(k + 1) % 6], .7); m.add((A, [(3, 2, 1, 0)]), s, solid=False); m.add((A, [(0, 1, 2, 3)]), s, solid=False); m.add(box((*F(1.0, 0), 3.7), (.12, 3.4, 1.0), a), TIMD, solid=False)
    if L == 0:
        m.add(box((*F(1.08, 0), 3.7), (.05, 3.1, .75), a), st(0xffe2b0, .5, 0, 11), solid=False)
        for v in (-.8, .3, 1.4, 2.3): q = F(2.3, v); m.add(cyl((*q, .2), (*q, .95), .05, n=5, cap0=False, cap1=False), STEELW, solid=False, angle=60); m.add(cyl((*q, .95), (*q, 1.03), .19, n=9), TIM, angle=40, solid=False)
        for v in (-2.7,): q = F(3.4, v); umbrella(m, *q, 1.3, 2.3, st(KC[(k + 2) % 6], .7), L); m.add(cyl((*q, .72), (*q, .78), .5, n=10), WHI, angle=40, solid=False)
def shade(m, x, y, a, L):
    """White pyramid shade over a round picnic table with four benches."""
    P = turned((x, y), a, 3.6, 3.6); m.add((at(P, 2.75) + [(x, y, 4.1)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), WHI, angle=20, solid=False); L < 2 and m.add((at(P, 2.74) + [(x, y, 4.08)], [(1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)]), st(0xd9d4c8, .8), angle=20, solid=False); bar(m, (x, y, 0), (x, y, 4), .07, STEELW, 6 if L == 0 else 3)
    if L == 0:
        m.add(cyl((x, y, .68), (x, y, .78), .85, n=12), TIM, angle=40, solid=False)
        for i in range(4): u = OUT(a + i * pi / 2); m.add(box((x + u[0] * 1.45, y + u[1] * 1.45, .42), (.36, 1.3, .08), a + i * pi / 2), TIM, solid=False); m.add(box((x + u[0] * 1.3, y + u[1] * 1.3, .2), (.5, .1, .4), a + i * pi / 2), TIMD, solid=False)
def net(m, x, y, a, L):
    if L == 2: return
    F = lambda u, v: (x + rot((u, v), a)[0], y + rot((u, v), a)[1]); [bar(m, (*F(0, v), 0), (*F(0, v), 2.6), .06, YEL, 6) for v in (-4.6, 4.6)]
    for z in (2.43, 1.45): m.add(box((*F(0, 0), z), (.03, 9.1, .07), a), WHI, solid=False)
    if L == 0: [m.add(box((*F(0, v), 1.94), (.015, .02, .95), a), WHI, solid=False) for v in np.arange(-4.3, 4.4, .5)]; [m.add(box((*F(u, v), .04), (l, w, .02), a), NAVY, solid=False) for u, v, l, w in ((8, 0, .07, 8), (-8, 0, .07, 8), (0, 4, 16, .07), (0, -4, 16, .07))]
def rack(m, x, y, a, L, k):
    """Boards for hire, upright in a timber frame."""
    F = lambda u, v: (x + rot((u, v), a)[0], y + rot((u, v), a)[1]); m.add(box((*F(0, 0), 1.0), (.12, 4.4, .12), a), TIM, solid=False)
    if L == 2: return
    for i in range(7 if L == 0 else 4):
        v = -1.95 + i * (.65 if L == 0 else 1.3); c = st([0xf3b62a, 0x25a7b4, 0xf2efe7, 0xe2452f, 0x2f6fc4][(i + k) % 5], .3); q = [(0, .25, .05), (.24, .9, .05), (.27, 1.7, .05), (.17, 2.4, .05), (0, 2.75, .05)]; pts = [(s * w, z) for w, z, _ in q for s in (1,)] + [(-w, z) for w, z, _ in q[::-1][1:-1]]
        for o, r in ((.18, 1), (.12, -1)): m.add(([(*F(o + (1 - z / 2.75) * .25, v + w), z) for w, z in pts][::r], [tuple(range(len(pts)))]), c, solid=False)
def letters(m, text, x, y, a, h, style, L, z=.35):
    """Free-standing letters on a low plinth, readable from both sides."""
    n = OUT(a); w = len(text) * h * .74; m.add(box((x, y, z / 2), (.9, w + 1, z), a), TIML, solid=False)
    if L == 2: m.add(box((x, y, z + h / 2), (.4, w * .9, h * .8), a), style, solid=False); return
    sign(m, text, (x, y), n, z, h, style, L, 'Sans-Bold', o=.22, thick=.44); sign(m, text, (x, y), (-n[0], -n[1]), z, h, style, L, 'Sans-Bold', o=.22, thick=0)


def spots(m, L, D, wood=False):
    for i, (x, y, a) in enumerate(D.get('_tower', [])): guard(m, x, y, a, L, wood, [RED_, YEL, TEAL][i % 3])
    for i, (x, y, a) in enumerate(D.get('_kiosk', [])): kiosk(m, x, y, a, L, i)
    for i, (x, y, a) in enumerate(D.get('_shade', [])): shade(m, x, y, a, L)
    for i, (x, y, a) in enumerate(D.get('_net', [])): net(m, x, y, a + pi / 2, L)
    for i, (x, y, a) in enumerate(D.get('_rack', [])): rack(m, x, y, a, L, i)
    for x, y, a in D.get('_shower', []) if L == 0 else []: m.add(box((x, y, 1.15), (.16, .16, 2.3), a), TEAL, solid=False); m.add(box((x + .2 * cos(a), y + .2 * sin(a), 2.28), (.5, .1, .08), a), STEELW, solid=False); m.add(box((x, y, .06), (1.8, 1.8, .12), a), PAVE, solid=False)


def kite_beach(m, L, D, to, r):
    shore(m, L, D); track(m, L, D); huts(m, L, D); spots(m, L, D); P = np.array(D['_shore']); k = D['_kiosk'][len(D['_kiosk']) // 2]; a = k[2]; u = OUT(a); v = (-u[1], u[0]); c = (k[0] + u[0] * 9 + v[0] * 2, k[1] + u[1] * 9 + v[1] * 2); letters(m, 'KITE BEACH', c[0], c[1], a, 2.0, st(0x18a0b8, .4, 0, 17), L)
    for i, s in enumerate((-8, 8)): q = (c[0] + v[0] * s * 1.3, c[1] + v[1] * s * 1.3); mast(m, *q, 9, L, (YEL, TEAL)[i])


def public_beach(m, L, D, to, r):
    shore(m, L, D); track(m, L, D); huts(m, L, D); spots(m, L, D, True); k = D['_kiosk'][len(D['_kiosk']) // 2]; a = k[2]; u = OUT(a); v = (-u[1], u[0]); c = (k[0] + v[0] * 12, k[1] + v[1] * 12)
    # gate over the sand path: two posts, a beam with the name, a reed roof
    for s in (-4.2, 4.2): m.add(box((c[0] + v[0] * s, c[1] + v[1] * s, 2.4), (.6, .6, 4.8), a), WHI, solid=False)
    m.add(box((*c, 5.0), (.8, 10.4, .9), a), TIM, solid=False); f = (c[0] + u[0] * .41, c[1] + u[1] * .41)
    for w in (u, (-u[0], -u[1])): sign(m, 'JUMEIRAH PUBLIC BEACH', (c[0] + w[0] * .4, c[1] + w[1] * .4), w, 4.78, .46, WHI, L, 'Sans-Bold', o=.06, width=9.8)
    for i, s in enumerate((-6, 6)): mast(m, c[0] + v[0] * s, c[1] + v[1] * s, 8, L, (YEL, RED_)[i])


def huts(m, L, D, h=4.4):
    """Low houses on the sand: showers, clubs, shops. White or sand walls, a flat roof with an edge, awnings over doors and windows."""
    for i, k in enumerate(sorted(k for k in D if k[0] == 'h' and k[1:].isdigit())):
        P = ccw(D[k]); z = h + (i * 7 % 4) * .3; T = [TIM, TEAL, WHI, NAVY][i % 4]; body(m, P if L < 2 else outer(shapely.simplify(Polygon(P), 2)), -.3, z, [WHIL, st(0xe3cfae, .9, 0, 75), st(0xf0e2c6, .9, 0, 75)][i % 3], st(0xd9d0bf, .9), .5, None, L)
        if L == 2: continue
        if L == 0: ledge(m, P, z - .35, .35, .35, T)
        for a, b, l, t, n in edges(P) if L == 0 else ():
            if l < 4: continue
            an = math.atan2(t[1], t[0]); c = int(l / 4)
            for j in range(c):
                p = on(a, t, (j + .5) * l / c); door = j % 3 == 0; m.add(box((*on(p, n, .03), 1.25 if door else 1.75), (1.5 if door else 2.0, .14, 2.5 if door else 1.3), an), GLASSF, solid=False); m.add(box((*on(p, n, .6), 2.8), (2.6, 1.2, .1), an), T, solid=False)


def club(m, L, P, i, seaward, h):
    """A beach restaurant: low rooms, a big shaded terrace, a roof deck. Six looks in turn."""
    k = i % 6; P = ccw(P); Q = P if L < 2 else outer(shapely.simplify(Polygon(P), 2)); W = [WHIL, st(0xe3cfae, .9, 0, 75), st(0xb98560, .85, 0, 75), WHIL, st(0xd9b48e, .9, 0, 75), st(0xf0e2c6, .9, 0, 75)][k]; T = [TIM, WHI, TIMD, st(0x2f6f86, .5), st(0x7d8f5c, .6), TIM][k]; body(m, Q, -.3, h, W, st(0xd9d0bf, .9), .9, None, L); c = centre(P)
    if L < 2:
        ledge(m, Q, h - .5, .5, .5, T)
        for a_, b_, l, t, n in edges(Q):
            if l < 4: continue
            if n[0] * seaward[0] + n[1] * seaward[1] > .35: doors(m, on(a_, t, l / 2), n, l - 1.2, 3.1, L, TIMD); L == 0 and l > 7 and [arch(m, on(a_, t, (j + .5) * l / int(l / 3.6)), n, 2.5, 2.1, .9, GLASSF, T, o=.2, d=.5, band=.25, k=4, kind='round') for j in range(int(l / 3.6))] if k in (0, 2, 4) else None
            else:
                for j in range(int(l / 5) if L == 0 else 0): m.add(box((*on(on(a_, t, (j + .5) * l / int(l / 5)), n, .05), 2.0), (1.7, .16, 1.7), math.atan2(t[1], t[0])), GLASSF, solid=False); q = on(on(a_, t, (j + .5) * l / int(l / 5)), n, .55); an = math.atan2(t[1], t[0]); m.add(box((*q, 3.05), (2.3, 1.1, .1), an), T, solid=False); m.add(box((*q, .35), (1.9, .7, .7), an), TIMD, solid=False)
    g = shapely.minimum_rotated_rectangle(Polygon(P)); q = list(g.exterior.coords); a = math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]); l, w = math.dist(q[0], q[1]), math.dist(q[1], q[2])
    if L < 2 and min(l, w) > 12: B = turned(c, a, l * .45, w * .42); body(m, B, h - .9, h + 3.4, W, st(0xd9d0bf, .9), .5, T, L); [pergola(m, on(c, OUT(a), s * l * .34), a, l * .2, w * .7, 2.7, L, T if k != 3 else WHI, h - .9) for s in (-1, 1)]
    sd = max((e for e in edges(P) if e[2] > 6), key=lambda e: e[2] * (e[4][0] * seaward[0] + e[4][1] * seaward[1]), default=None)
    if sd and L < 2: # timber terrace towards the sea
        a_, b_, l, t, n = sd; an = math.atan2(t[1], t[0]); p = on(on(a_, t, l / 2), n, 4.2); m.add(box((*p, .15), (l + 1, 8, .3), an), TIML, solid=False); pergola(m, on(on(a_, t, l / 2), n, 2.8), an, l * .9, 4.6, 3.0, L, T, .3)
        if L == 0: [m.add(cyl((*on(on(p, t, s), n, 1.6), .95), (*on(on(p, t, s), n, 1.6), 1.02), .5, n=9), WHI, angle=40, solid=False) for s in np.arange(-l / 2 + 1, l / 2, 2.4)]; [bar(m, (*on(on(p, t, s), n, 1.6), .3), (*on(on(p, t, s), n, 1.6), .95), .05, TIMD, 5) for s in np.arange(-l / 2 + 1, l / 2, 2.4)]; m.add(box((*on(p, n, 3.9), .75), (l + 1, .05, .9), an), st(0xbfd6da, .1, .2), solid=False)


def j1_beach(m, L, D, to, r):
    shore(m, L, D); huts(m, L, D); spots(m, L, D); sea = to(-4430, -1880)
    for i in range(14):
        P = D[f'c{i}']; c = centre(P); s = (sea[0] - c[0], sea[1] - c[1]); d = math.hypot(*s); club(m, L, P, i, (s[0] / d, s[1] / d), [7.5, 6.4, 6.8, 5.2, 5.4, 5.6, 6.6, 6.2, 5.4, 6.0, 6.4, 6.2, 5.6, 6.4][i])
    c = to(-4392, -2137); a = DEG(-34); u = OUT(a); v = (-u[1], u[0]) # the entrance on the road side
    for s in (-7, 7): m.add(box((c[0] + v[0] * s, c[1] + v[1] * s, 5), (1.2, 1.2, 10), a), WHIL, solid=False)
    m.add(box((*c, 10.6), (1.6, 17, 1.5), a), TIM, solid=False)
    for w in (u, (-u[0], -u[1])): sign(m, 'J1 BEACH', (c[0] + w[0] * .8, c[1] + w[1] * .8), w, 10.1, 1.1, LITW, L, 'Sans-Bold', o=.12)
    for s in (-7, 7): mast(m, c[0] + v[0] * s, c[1] + v[1] * s, 13, L)


def la_mer(m, L, D, to, r):
    """The part that is closed: the north beach with its letters, shut kiosks, and a hoarding round the old water park."""
    shore(m, L, D); huts(m, L, D); spots(m, L, D); P = np.array(D['_shore']); i = int(len(P) * .42); t = P[i + 1] - P[i]; t /= np.linalg.norm(t); n = (t[1], -t[0]); c = (P[i][0] - n[0] * 34, P[i][1] - n[1] * 34); letters(m, 'LA MER', c[0], c[1], math.atan2(n[1], n[0]), 3.0, st(0xf2efe7, .5, 0, 17), L)
    H = [to(*p) for p in ((-4478, -1740), (-4492, -1660), (-4470, -1590), (-4412, -1552), (-4352, -1562), (-4322, -1622), (-4306, -1688), (-4338, -1712), (-4400, -1722))]; board = st(0xe9e6de, .7); band = TEAL
    for a, b in zip(H, H[1:] + H[:1]):
        l = math.dist(a, b); an = math.atan2(b[1] - a[1], b[0] - a[0]); mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); m.add(box((*mid, 1.2), (l, .12, 2.4), an), board, solid=False); L < 2 and m.add(box((*mid, 2.15), (l + .02, .16, .3), an), band, solid=False)
        if L == 0: [m.add(box((*on(a, OUT(an), s), 1.2), (.1, .3, 2.5), an), STEELW, solid=False) for s in np.arange(2.4, l, 4.8)]
    T = to(-4436, -1640); B = turned(T, .4, 5, 5) # the old slide tower, without its slides
    for q in B: bar(m, (*q, 0), (*q, 13), .22 if L < 2 else .5, TIM, 6 if L == 0 else 3)
    if L < 2: [m.add(box((*T, z), (5.6, 5.6, .25), .4), TIML, solid=False) for z in (4, 7.5, 11)]
    if L == 0:
        for z in (0, 4, 7.5): [bar(m, (*B[j], z), (*B[(j + 1) % 4], z + 3.5), .08, STEELW, 4) for j in range(4)]
    m.add((at(turned(T, .4, 7, 7), 12.6) + [(*T, 14)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), REED, angle=20, solid=False)


MODELS = dict(kite_beach=kite_beach, public_beach=public_beach, j1_beach=j1_beach, la_mer=la_mer)
if __name__ == '__main__': run(MODELS, sys.argv[1:])
