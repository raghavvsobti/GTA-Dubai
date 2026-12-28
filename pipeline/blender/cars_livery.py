"""Private cars with a livery: taxi, driving school, police. Bands, words and roof signs lie on the panels of the car, no logos. Words come from src/render/models/lettering.json, cut from a free font."""
import json, os
from cars_suv import *

LETTERS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/render/models/lettering.json')))
CREAM = st(0xe6d9b2, .26); WHITE = st(0xf0f1ef, .24); INK = st(0x15171a, .5); RED = st(0xc4161c, .3); GREEN = st(0x0a6b3c, .3); LIME = st(0x7fb23a, .3); YELLOW = st(0xf2c417, .35); BASE = st(0x17191b, .6)
LIT = st(0xf6c81c, .4); BLUE = st(0x2448ff, .2); REDB = st(0xff1a14, .2); CARD = st(0xf6f6f3, .4)


def some(m, keep):
    u, i = np.unique(m.F[keep], return_inverse=True); return Mesh(m.P[u], m.N[u], i.reshape(-1, 3))


def recolour(C, sty, roof=None):
    """Gives the panels a fixed colour. With `roof` the roof panel (all above that height on average) stays in the colour of the vehicle, on the far skin the faces above it."""
    L = C.nodes.pop('paint', [])
    for m, y, i in L:
        h = m.P[m.F].mean(1)[:, 1]; k = np.zeros(len(h), bool) if roof is None else h > roof - .05 if C.q == 4 else np.full(len(h), h.mean() > roof)
        for w, node, s in ((k, 'paint', y), (~k, 'trim', sty)):
            if w.any(): C.nodes.setdefault(node, []).append((some(m, w), s, i))


def base(CAR, q):
    """The car at a level. The far one is the closed skin over the level before it."""
    B = build(CAR, min(q, 3)); C = hull(B) if q == 4 else B; C.c = B.c; C.q = q; return C


def put(C, node, m, sty): C.nodes.setdefault(node, []).append((m, sty, C.isl)); C.isl += 1


def band(C, lo, hi, x0, x1, sty, lift=.0012):
    """Stripe along the side. lo and hi are heights as functions of x. It keeps the gaps of the panels."""
    c = C.c; s = c.s; fl, fh = fn(lo), fn(hi)
    if C.q == 4:
        X = np.linspace(x1, x0, 5); z = [c.B.at(*c.side(x, (fl(x) + fh(x)) / 2))[0][2] + .016 for x in X]; m = loft([[(x, fl(x), w), (x, fh(x), w)] for x, w in zip(X, z)], closed=False, deg=60); m = m if m.N[:, 2].sum() > 0 else m.flip(); put(C, 'trim', m, sty); put(C, 'trim', m.flipz(), sty); return
    X = np.linspace(x1, x0, 25 if C.q == 0 else 9); g = Polygon([c.side(x, fl(x)) for x in X] + [c.side(x, fh(x)) for x in X[::-1]]).buffer(0)
    for p in C.skins: # the painted panels of the side
        w = p.intersection(g)
        for e in getattr(w, 'geoms', [w]):
            if e.geom_type == 'Polygon' and e.area > 1e-4: m = Cut(c.B, e, lift).mesh; put(C, 'trim', m, sty); put(C, 'trim', m.flipz(), sty)


def lettering(C, w, h): L = LETTERS[w]['hi' if C.q < 2 else 'lo']; return A(L['p'], float).reshape(-1, 2) * h, A(L['i'], int).reshape(-1, 3)


def fine_(p, F, d):
    """Splits long edges, so that a letter follows the curve of a door."""
    p = [tuple(q) for q in p]; F = [tuple(f) for f in F]; key = {}
    for _ in range(6):
        out, more = [], False
        for f in F:
            l = [math.dist(p[f[i]], p[f[(i + 1) % 3]]) for i in range(3)]; i = int(np.argmax(l))
            if l[i] <= d: out.append(f); continue
            a, b, c = f[i], f[(i + 1) % 3], f[(i + 2) % 3]; k = (min(a, b), max(a, b)); more = True
            if k not in key: key[k] = len(p); p.append(((p[a][0] + p[b][0]) / 2, (p[a][1] + p[b][1]) / 2))
            out += [(a, key[k], c), (key[k], b, c)]
        F = out
        if not more: break
    return A(p), A(F)


def word(C, w, h, x, y, sty, lift=.0022):
    """A word on both sides, its middle at x and y. It reads from outside on either side."""
    if C.q > 3: return
    c = C.c; p, F = lettering(C, w, h); p, F = fine_(p, F, .06) if C.q < 2 else (p, F); lift = lift if C.q < 2 else max(lift, .008)
    for e in (1, -1):
        P, N = [], []
        for u, v in p: a, n = c.B.at(*c.side(x + e * u, y + v)); a = a + n * lift; P.append((a[0], a[1], e * a[2])); N.append((n[0], n[1], e * n[2]))
        put(C, 'trim', Mesh(P, N, F).fix(), sty)


def rear_word(C, w, h, y, sty):
    if C.q > 2: return
    c = C.c; p, F = lettering(C, w, h); q = [c.B.at(*c.rear(abs(u), y + v)) for u, v in p]; P = [tuple((a + n * .003) * A([1, 1, 1 if u >= 0 else -1])) for (a, n), (u, v) in zip(q, p)]; put(C, 'trim', Mesh(P, [tuple(n * A([1, 1, 1 if u >= 0 else -1])) for (a, n), (u, v) in zip(q, p)], F).fix(), sty)


def board(C, w, h, at, d, sty):
    """A word on a flat upright board that looks along +x (d = 1) or -x."""
    if C.q > 3: return
    p, F = lettering(C, w, h); put(C, 'trim', Mesh([(at[0], at[1] + v, at[2] - d * u) for u, v in p], [(d, 0, 0)] * len(p), F).fix(), sty)


def roof_y(C, x): c = C.c; return float(c.T.at(c.rp.at(0, x), 0.)[0][1])


def box_(C, node, l, h, w, r, at, sty): put(C, node, rbox(l, h, w, r, at, n=3 if C.q == 0 else 1) if C.q < 3 else rbox(l, h, w, .002, at, n=1), sty)


def light_bar(C, x, w):
    y = roof_y(C, x); h = w / 2 - .08; box_(C, 'trim', .20, .05, w, .01, (x, y + .035, 0), BASE)
    for s, col in ((-1, REDB), (1, BLUE)): box_(C, 'beacon', .24, .09, h, .025, (x, y + .10, s * (h / 2 + .08)), col)
    box_(C, 'trim', .20, .08, .15, .01, (x, y + .10, 0), WHITE)


def card(C, at, u, v, h, sty=RED):
    """Flat white card with a red L. u is the reading direction, v points up on the card."""
    if C.q > 2: return
    at, u, v = A(at, float), unit(A(u, float)), unit(A(v, float)); n = np.cross(u, v); w = h * .86; P = [at + u * a * w / 2 + v * b * h / 2 + n * e for e in (-.012, .004) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    put(C, 'trim', facet(P, [(4, 5, 6, 7), (0, 3, 2, 1)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], 30), CARD); p, F = lettering(C, 'L', h * .7); put(C, 'trim', Mesh([at + u * a + v * (b - h * .35) + n * .006 for a, b in p], [n] * len(p), F).fix(), sty)
