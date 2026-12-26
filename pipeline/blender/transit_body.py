"""Body kit for buses, trucks and vans: a shell whose sides, front and back are painted with 2D shapes, plus wheels, seats, lamps and people.

A shell has a cross section (half width over height) and a front and a back surface x = f(y, z). Shapes are cut by later shapes, glass goes to its own mesh, holes stay open.
Blender space: x forward, y left, z up, ground at 0, origin under the centre of the box. Parts as in src/render/models/fleet.ts:
0 fixed, 1 body paint, 2 glass, 3 head lamp, 4 tail and brake lamp, 5 left indicator, 6 right indicator, 7 wheel, 8 beacon, 9 lit face, 10 driver or rider (hidden on parked vehicles).
"""
from transit_kit import *
from shapely.geometry import box as rect, Polygon, LineString, Point

PAINT = st(0xffffff, .28, .1, 1); WHITE = st(0xf0f1ef, .3, .05); BLACK = st(0x121416, .3, .1); PLASTIC = st(0x1d1f21, .7); RUB = st(0x18181a, .92); STEEL = st(0x9a9fa2, .4, .7); CHROME = st(0xc9cdd0, .18, .9); FRAME = st(0x2b2d30, .7, .3)
GLASS = st(0x9fb0b4, .05, 0, 2); DARKGLASS = st(0x0e1316, .06, .1, 2); HEAD = st(0xeef4f8, .1, .1, 3); TAIL = st(0x8e0d10, .2, 0, 4); INDL, INDR = st(0xd9731a, .25, 0, 5), st(0xd9731a, .25, 0, 6); REV = st(0xe6e8e8, .25)
TRIM, SEAT, SEATR, FLOOR, YELLOW = st(0xb9bab6, .8), st(0x2c3f66, .85), st(0x7a2328, .85), st(0x55575a, .85), st(0xe0a81a, .5); PLATE, INK = st(0xf2f2ee, .4), st(0x15171a, .5); AMBER, BOARD = st(0xffa02c, .5, 0, 9), st(0x0b0c0d, .3)
SKIN, HAIR, SHIRT, TROUSER, HIVIS = st(0x9c6b4c, .7), st(0x1a1512, .8), st(0xd5d8da, .8), st(0x2b2f38, .85), st(0xd8e23a, .7)
RED, GREEN, BLUE, CREAM = st(0xc4161c, .3, .05), st(0x0a6b3c, .3, .05), st(0x1f4f9c, .3, .05), st(0xe8dcb8, .3, .05)
BLUEB, REDB = st(0x2448ff, .2, 0, 8), st(0xff1a14, .2, 0, 8)
sg_ = lambda v: -1 if v < 0 else 1
shapely_ = shapely


class Veh(Model):
    """A model with a second mesh for the glass and wheel hubs in the uv channel."""
    def __init__(s, L): super().__init__(); s.L = L; s.glass = Model(); s.cut = L == 0; s.round = 28 # sides of a wheel
    def wheelpart(s, vf, style, x, z, angle=45): V, F = vf; s.add(vf, (*style[:5], 7), angle=angle, solid=False, uv=[[(x, z)] * len(f) for f in F])


def split(g, us, vs):
    """Pieces of a shape between the lines u = us and v = vs."""
    if g.is_empty: return
    a, b, c, d = g.bounds; U = [a - 1] + [u for u in sorted(us) if a < u < c] + [c + 1]; W = [b - 1] + [v for v in sorted(vs) if b < v < d] + [d + 1]
    for i in range(len(W) - 1):
        r = g.intersection(rect(a - 1, W[i], c + 1, W[i + 1])) if len(W) > 2 else g
        for j in range(len(U) - 1):
            q = r.intersection(rect(U[j], W[i], U[j + 1], W[i + 1])) if len(U) > 2 else r
            if q.area > 1e-6: yield q, (W[i] + W[i + 1]) / 2 if 0 < i < len(W) - 2 else max(b, min(d, (W[i] + W[i + 1]) / 2)) if len(W) > 2 else (b + d) / 2


class Shell:
    def __init__(s, sec, front, back, ys=None):
        """sec: [(half width, z)...] from the sill to the ridge. front, back: x over (|y|, z)."""
        s.sec = sec; s.front, s.back = front, back; P = np.array(sec, float); s.arc = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; s.P = P; s.hw = lambda z: float(np.interp(z, P[:, 1], P[:, 0])); s.z0, s.z1 = sec[0][1], sec[-1][1]; w = P[:, 0].max(); s.w = w
        d = np.diff(P, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); s.sn = np.c_[d[:, 1], -d[:, 0]] # outward normal (y, z) of every segment
        s.ys = ys or [w - .32, w - .2, w - .11, w - .05, w - .015]; s.fz = []; s.rows = []; # rows: more heights where the side meets a curved nose
    def v(s, z): return float(np.interp(z, s.P[:, 1], s.arc))
    # --- the four surfaces: (u, v) -> point, normal
    def side(s, e, lift=0.0):
        def f(x, v, vm):
            i = max(0, min(len(s.arc) - 2, int(np.searchsorted(s.arc, vm)) - 1)); t = (v - s.arc[i]) / (s.arc[i + 1] - s.arc[i]); y, z = s.P[i] + (s.P[i + 1] - s.P[i]) * t; n = s.sn[i]
            for k, q in ((i - 1, 1 - t), (i + 1, t)):
                if 0 <= k < len(s.sn) and s.sn[k] @ s.sn[i] > .5 and q > .999: n = s.sn[i] + s.sn[k]; n = n / np.linalg.norm(n)
            x = min(s.front(y, z), max(s.back(y, z), x)); return (x, e * (y + n[0] * lift), z + n[1] * lift), (0, e * n[0], n[1])
        return f
    def end(s, d, lift=0.0):
        g = s.front if d > 0 else s.back
        def f(u, z, zm):
            y = u * d; h = 1e-3; a = abs(y); hw = s.hw(z); a = min(a, hw); X = g(a, z); gy = (g(a, z) - g(max(0, a - h), z)) / h * sg_(y) if a > h else 0; gz = (g(a, min(s.z1, z + h)) - g(a, max(s.z0, z - h))) / (2 * h); n = np.array([d, -gy * d, -gz * d]) if d > 0 else np.array([-1, gy, gz]); n = n / np.linalg.norm(n)
            return (X + n[0] * lift, y + n[1] * lift, z + n[2] * lift), tuple(n)
        return f
    def outline(s, d): z = [p[1] for p in s.sec]; return Polygon([(p[0], p[1]) for p in s.sec] + [(-p[0], p[1]) for p in reversed(s.sec) if p[0] > 1e-6]).buffer(0)


def skinned(m, f, g, us, vs, style, flip, lin=None):
    """Triangles of a shape on a surface."""
    V, N, F = [], [], []; ids = {}
    for q, vm in split(g, us, vs):
        for t in shapely.get_parts(shapely.constrained_delaunay_triangles(q)):
            c = list(t.exterior.coords)[:3]; a = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[2][0] - c[0][0]) * (c[1][1] - c[0][1])
            if abs(a) < 2e-7: continue
            c = c if (a > 0) ^ flip else c[::-1]; r = []
            for u, v in c:
                p, n = f(u, v, vm); k = tuple(round(w, 4) for w in (*p, *n))
                if k not in ids: ids[k] = len(V); V.append(p); N.append(n)
                r.append(ids[k])
            if len(set(r)) == 3: F.append(tuple(r))
    if F: m.add((V, F), style, nrm=N)


class Body:
    """Collects painted shapes for the sides (x, z along the wall), the front and the back (reader's right, z), then builds the shell."""
    def __init__(s, m, shell, base=PAINT, x=(-99, 99)): s.m, s.s, s.base = m, shell, base; s.layers = {k: [] for k in ('l', 'r', 'f', 'b')}; s.top = shell.v(shell.z1); s.roof = base; s.after = [] # things that stand on the finished skin
    def zv(s, g): # shapes are given in metres of height, the wall runs along its arc
        return shapely.transform(g, lambda c: np.c_[c[:, 0], np.interp(c[:, 1], s.s.P[:, 1], s.s.arc)])
    def add(s, where, g, style, lvl=2):
        """where: l r f b, several letters at once. style None = open hole. lvl: last level of detail that shows it."""
        if s.m.L <= lvl:
            for k in where: s.layers[k].append((g, style))
    def wall(s, g, style, lvl=2): s.add('lr', g, style, lvl)
    def text(s, where, t, h, u, z, style=INK, lvl=0):
        if s.m.L <= lvl:
            g = letters(t, h, True, 1 if s.m.L else 2).simplify(h * (.04 if s.m.L else .012))
            for k in where: q = shapely.affinity.scale(g, -1 if k == 'l' else 1, 1, origin=(0, 0)); s.decal(k, shapely.affinity.translate(q, u, z), style)
    def decal(s, k, g, style, lift=.006):
        w = s.s
        if k in 'lr': skinned(s.m, w.side(1 if k == 'l' else -1, lift), s.zv(g), [], sorted({*w.arc[1:-1], *map(w.v, w.rows)}), style, k == 'l')
        else: skinned(s.m, w.end(1 if k == 'f' else -1, lift), g, [], [], style, False)
    def build(s, *a, **k): s.shell(*a, **k); [f() for f in s.after]; s.after = []
    def shell(s, lining=None, inset=.045, belly=PLASTIC, fine=True):
        w, L = s.s, s.m.L; X = [w.front(y, z) for y, z in w.sec] + [w.back(y, z) for y, z in w.sec]; a, b = min(X) - .5, max(X) + .5; vs = sorted({*w.arc[1:-1], *(w.v(z) for z in (w.rows if L == 0 else w.rows[::2] if L == 1 else ()))})
        for k in 'lrfb':
            f = w.side(1 if k == 'l' else -1) if k in 'lr' else w.end(1 if k == 'f' else -1); full = rect(a, 0, b, w.arc[-1]) if k in 'lr' else w.outline(1); rest = full; done = []
            for g, style in reversed(s.layers[k]):
                g = s.zv(g) if k in 'lr' else g; q = g.intersection(rest); rest = rest.difference(g); q = q.buffer(0)
                if q.area > 1e-6: done.append((q, style))
            done.append((rest, s.base)); ys = ([] if L == 2 else [e * y for y in (w.ys if L == 0 else w.ys[1::2]) for e in (-1, 1)] + ([-.5, .5, 0] if L == 0 else [0])) if k in 'fb' else []; zs = (w.fz if L < 2 else w.fz[::2]) if k in 'fb' else vs
            if k in 'fb': zs = sorted({round(z, 4) for z in list(zs) + [p[1] for p in w.sec[1:-1]]})
            for q, style in done:
                if style is None: continue
                clear = style[5] == 2 and s.m.cut; skinned(s.m.glass if clear else s.m, f, q, ys, zs, style if L == 0 else DARKGLASS if style[5] == 2 else style, k == 'l')
            if lining and L == 0: # the inside of everything that is not open or glass
                solid = shapely.union_all([q for q, t in done if t is None or t[5] != 2]).simplify(.01); fi = w.side(1 if k == 'l' else -1, -inset) if k in 'lr' else w.end(1 if k == 'f' else -1, -inset); g = (lambda *q, h=fi: (lambda p, n: (p, tuple(-v for v in n)))(*h(*q))); lo = w.v(lining[1]) if k in 'lr' else lining[1]
                skinned(s.m, g, solid.intersection(rect(-99, lo, 99, 99)), [], zs, lining[0], k != 'l')
        if belly: q = max(.3, w.sec[0][0] - .60); r = [(w.front(q, w.z0) - .02, q), (w.back(q, w.z0) + .02, q)]; V = [(r[0][0], r[0][1], w.z0 + .01), (r[1][0], r[1][1], w.z0 + .01), (r[1][0], -r[1][1], w.z0 + .01), (r[0][0], -r[0][1], w.z0 + .01)]; s.m.add((V, [(0, 1, 2, 3)]), belly, solid=False)


def rr(x0, z0, x1, z1, r=.06, n=2):
    """Rounded rectangle."""
    r = min(r, (x1 - x0) / 2 - 1e-3, (z1 - z0) / 2 - 1e-3); return rect(x0 + r, z0 + r, x1 - r, z1 - r).buffer(r, quad_segs=n) if r > 0 else rect(x0, z0, x1, z1)
def arch(x, r, z=None, n=10): return Point(x, r * .92).buffer(r, quad_segs=n // 2).union(rect(x - r, -1, x + r, r * .92))
def poly(*p): return Polygon(p).buffer(0)
def line(*p, w=.012): return LineString(p).buffer(w / 2, cap_style='flat', join_style='mitre')
def flipx(g): return shapely.affinity.scale(g, -1, 1, origin=(0, 0))
def both(g): return g.union(flipx(g))
def quadd(m, V, style): m.add((V, [tuple(range(len(V)))]), style, solid=False)


# ---------------------------------------------------------------- parts
def wheel(m, x, y, r, w, rim=STEEL, dual=False, holes=8, turn=0.0, hub=.0):
    """Wheel with its outer face at |y|, w wide: tread with two grooves, side wall with a step, rim with a lip, hand holes, nuts and a hub."""
    L = m.L; e = sg_(y); n = (m.round, 10, 6)[L]; A = [2 * pi * k / n for k in range(n)]; rr_ = r * (.60 if r > .4 else .66); ring = lambda R, o: [(x + R * cos(a), e * (abs(y) - o), r + R * sin(a)) for a in A]
    def lo(P, style, ang=40):
        V, F = loft([ring(*p) for p in P], False, False); m.wheelpart((V, F if e < 0 else [f[::-1] for f in F]), style, x, r, ang)
    def dk(R, o, style): V = ring(R, o); m.wheelpart((V, [tuple(range(n))[::-1] if e < 0 else tuple(range(n))]), style, x, r)
    if L == 2: lo([(r, w), (r, 0)], RUB); dk(r * .99, 0, RUB); dk(rr_, -.01, rim); return
    if L == 1: lo([(r, w), (r, 0), (rr_, .0)], RUB, 60); dk(rr_, .03, rim); return
    g = min(.014, w * .05); lo([(r * .96, w), (r, w - .03), *[(r - q, w * k + o) for k in (.66, .34) for o, q in ((g, 0), (0, .012), (-g, 0))], (r, .035), (r * .985, .012), (r * .93, .0), (r * .90, -.005), (r * .885, .002), (rr_ * 1.12, -.014), (rr_ * 1.02, .004)], RUB, 34); dk(r * .96, w, RUB)
    dish = .10 if not dual else .16; face = -.0 if dual else dish - .075; lo([(rr_ * 1.03, .012), (rr_ * 1.015, -.012), (rr_ * .985, -.012), (rr_ * .95, .02), (rr_ * .87, dish), (rr_ * .48, dish - (.03 if not dual else .0)), (rr_ * .43, .01 if dual else dish - .06), (rr_ * .20, face), (rr_ * .17, face - .02)], rim, 32); dk(rr_ * .17, face - .02, PLASTIC)
    def dots(c, k0, k1, count, style, o, sides=6, up=0.0):
        for k in range(count):
            a = 2 * pi * (k + .5) / count; P = [(x + c * cos(a) + k0 * cos(b) * -sin(a) + k1 * sin(b) * cos(a), r + c * sin(a) + k0 * cos(b) * cos(a) + k1 * sin(b) * sin(a)) for b in (2 * pi * j / sides for j in range(sides))]
            if up: V, F = loft([[(p, e * (abs(y) - o + q), z) for p, z in P] for q in (0, up)], False, True); m.wheelpart((V, F if e < 0 else [f[::-1] for f in F]), style, x, r, 30)
            else: m.wheelpart(([(p, e * (abs(y) - o), z) for p, z in P], [tuple(range(sides)) if e < 0 else tuple(range(sides))[::-1]]), style, x, r)
    q = rr_ * .115; o = dish - (.016 if not dual else .002); dots(rr_ * .69, q * 1.12, q * .92, holes, rim, o - .002, 8); dots(rr_ * .69, q, q * .8, holes, BLACK, o - .006, 8)
    dots(rr_ * .335, rr_ * .035, rr_ * .035, 8 if r < .48 else 10, CHROME, (.005 if dual else dish - .068), 5, .016)
def axle(m, x, w, r=.5, t=.30, dual=False, **k):
    for e in (1, -1):
        wheel(m, x, e * w / 2, r, t, dual=dual, **k)
        if dual and m.L < 2: V, F = loft([[(x + r * cos(a), e * (w / 2 - o), r + r * sin(a)) for a in (2 * pi * j / 12 for j in range(12))] for o in (t + .04, t * 2)], True, True); m.wheelpart((V, F), RUB, x, r)
def well(m, x, r, hw, d=.62, style=PLASTIC):
    """Dark inside of a wheel arch."""
    if m.L > 0: return
    for e in (1, -1):
        A = [pi * j / 8 for j in range(9)]; V = [(x + r * cos(a), e * y, r * .92 + r * sin(a)) for y in (hw, hw - d) for a in A] ; F = [(j, j + 1, 9 + j + 1, 9 + j) for j in range(8)]; m.add((V, F if e < 0 else [f[::-1] for f in F]), style, solid=False); quadd(m, [(x + r * cos(a), e * (hw - d), max(.0, r * .92 + r * sin(a))) for a in A][::(1 if e < 0 else -1)], style)
def seat(m, x, y, z, w=.9, style=SEAT, h=.68):
    m.add(box((x, y, z + .42), (.44, w, .14)), style); m.add(box((x - .24, y, z + .42 + h / 2), (.12, w, h), ry=-.12), style); m.add(box((x, y, z + .18), (.12, w * .3, .36)), FRAME)
drv = lambda q: (*q[:5], 10)
WHO = ('m_a02_m_a02', 'm_a09_m_a11', 'm_a15_m_a15', 'm_a07_m_a07', 'business_m05_business_m06', 'm_a21_m_a20')
def shellpart(m, at, R, c, r, el, az, style, skip=lambda a, e: False, grow=1.0):
    """Piece of an egg round the head: el and az are lists of degrees, 0 looks forward."""
    f = lambda a, e: at(c[0] + r[0] * grow * cos(e) * cos(a), c[1] + r[1] * grow * cos(e) * sin(a), c[2] + r[2] * grow * sin(e)); q = [[f(np.radians(a), np.radians(e)) for a in az] for e in el]; V = [tuple(p) for l in q for p in l]; w = len(az); o = np.array(at(*c)); N = [tuple(R @ (((R.T @ (np.array(p) - o)) / np.square(np.array(r))) / np.linalg.norm((R.T @ (np.array(p) - o)) / np.square(np.array(r))))) for p in V]
    m.add((V, [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(len(el) - 1) for j in range(w - 1) if not skip((az[j] + az[j + 1]) / 2, (el[i] + el[i + 1]) / 2)]), style, solid=False, nrm=N); return f
def helmet_moto(m, at, R, style, visor):
    """Full face helmet: chin bar, opening with a rim, and a visor that is shut (dark) or raised."""
    c, r = (-.078, 0, .012), (.158, .127, .150); E = [-46, -34, -20, -6, 8, 22, 36, 52, 70, 88]; Z = [-180, -150, -120, -90, -64, -44, -22, 0, 22, 44, 64, 90, 120, 150, 180]; hole = lambda a, e: abs(a) < 64 and -20 < e < 22; f = shellpart(m, at, R, c, r, E, Z, style, hole)
    loop = [f(np.radians(a), np.radians(e)) for a, e in [(k, -20) for k in (-58, -44, -22, 0, 22, 44, 58)] + [(64, -13), (64, 15)] + [(k, 22) for k in (58, 44, 22, 0, -22, -44, -58)] + [(-64, 15), (-64, -13)]]; m.add(tube([tuple(p) for p in loop + loop[:1]], .0075, 5, False, False), drv(BLACK), angle=80, solid=False)
    V = [-68, -44, -22, 0, 22, 44, 68]; shellpart(m, at, R, c, r, [-21, -6, 8, 23] if visor else [27, 38, 50, 61], V, drv(st(0x0b0d10, .06, .1)), grow=1.012 if visor else 1.05); g = [f(np.radians(a), np.radians(-46)) for a in Z]; m.add(tube([tuple(p) for p in g], .009, 5, False, False), drv(BLACK), angle=80, solid=False)
def helmet_bike(m, at, R, style):
    """Bicycle helmet: five ribs over a dark shell, a rim, straps under the chin."""
    c, r = (-.078, 0, .030), (.140, .104, .112); Z = [-180, -140, -100, -60, -20, 20, 60, 100, 140, 180]; shellpart(m, at, R, c, r, [2, 24, 48, 70, 88], Z, drv(BLACK))
    for b in (-62, -31, 0, 31, 62): # each rib runs from the brow to the neck
        P, U = [], []; bb = np.radians(b)
        for t in np.linspace(8, 172, 9): a = np.radians(t); d = np.array([cos(a), sin(a) * sin(bb), sin(a) * cos(bb)]); P.append(tuple(at(*(np.array(c) + d * np.array(r) * 1.02)))); U.append(d)
        m.add(tube(P, [.008, .015, .0175, .0185, .0185, .0185, .0175, .015, .008], 6), style, angle=80, solid=False)
    g = [tuple(at(c[0] + r[0] * 1.03 * cos(a), c[1] + r[1] * 1.03 * sin(a), c[2] + .004 + .012 * cos(a))) for a in np.linspace(0, 2 * pi, 17)]; m.add(tube(g, .012, 6, False, False), style, angle=80, solid=False)
    for e in (1, -1): m.add(tube([tuple(at(*q)) for q in ((-.045, e * .100, .030), (-.050, e * .088, -.045), (-.012, 0, -.128))], .004, 4, False, False), drv(BLACK), solid=False)
def figure_(m, x, y, z, sit, shirt, lean, helmet, arms, limbs, kind, grips):
    """Driver or rider of the near level."""
    import transit_people as T
    c, s = cos(lean), sin(lean); at = lambda f, u, h: (x + f * c + h * s, y + u, z + h * c - f * s); who = WHO[int(abs(x * 7.3 + z * 31 + arms * 91 + lean * 13) * 10) % len(WHO)]; H = [(grips[0] - .085, y + e * grips[1], grips[2] + .018) for e in (1, -1)] if limbs else grips
    feet, knees = ([l[1] for l in limbs], [l[0] for l in limbs]) if limbs else ([(x + .60, y + e * .11, z - .36) for e in (1, -1)], [(x + .42, y + e * .16, z + .20) for e in (1, -1)]); own = shirt is SHIRT
    V, F, N, C, K, h, eyes, R = T.figure(who, (x, y, z), lean, H, feet, knees, 'bar' if limbs else 'wheel', tint=None if own else shirt, sleeves=not own and shirt is not HIVIS, trousers=limbs[0][2] if limbs and limbs[0][2] is not TROUSER else None, hair=not helmet, cut=not limbs)
    for k, rough in ((0, .55), (2, .85), (3, .85)):
        q = [tuple(f) for f in F if K[f[0]] == k]
        if q: m.add((V, q), drv(st(0xffffff, rough)), solid=False, col=C, nrm=N)
    for e in eyes: v, f, n, col = T.ball(e, .0125, R); m.add(([tuple(p) for p in v], f), drv(st(0xffffff, .12)), solid=False, col=col, nrm=n)
    if helmet: (helmet_bike if kind == 'bike' else lambda *a: helmet_moto(*a, helmet is BLACK))(m, h, R, drv(helmet))
    return at
def person(m, x, y, z, sit=True, shirt=SHIRT, lean=0.0, helmet=None, arms=.38, limbs=None, kind='moto', grips=None):
    """limbs: for riders [(knee, foot, style) left, right]. grips: (x, half width, z) of a handlebar. The near level gets a real figure, the levels below a plain one."""
    if m.L == 0:
        go = lambda g: figure_(m, x, y, z, sit, shirt, lean, helmet, arms, limbs, kind, g)
        if limbs: go(grips)
        else: m.driver = go # sits down when steering() says where the rim is
        return
    for l in limbs or (): legs(m, (x, y + (.09 if l is limbs[0] else -.09), z), *l)
    """A plain figure: hips at x, y, z. Sits or stands, looks along x."""
    shirt = drv(shirt); helmet = helmet and drv(helmet); SKIN, HAIR, BLACK = map(drv, (globals()['SKIN'], globals()['HAIR'], globals()['BLACK'])); c, s = cos(lean), sin(lean); at = lambda f, u, h: (x + f * c + h * s, y + u, z + h * c - f * s); n = 8
    m.add(loft([[at(f * k + o, u * k2, h) for f, u in ((.11, -.1), (.11, .1), (.02, .2), (-.1, .15), (-.1, -.15), (.02, -.2))] for h, k, k2, o in ((0, 1, .85, 0), (.22, 1, .82, 0), (.46, 1.08, 1.05, -.02), (.54, .55, .5, -.02))]), shirt, angle=70, solid=False)
    h0 = at(.02, 0, .72); m.add(cyl(at(-.01, 0, .5), at(0, 0, .62), .055, n=6), SKIN, angle=70, solid=False); R = .125 if helmet else .1; m.add(lathe_(h0, R, n), helmet or SKIN, angle=80, solid=False)
    if not helmet: m.add(lathe_((h0[0] - .02, h0[1], h0[2] + .035), .103, n), HAIR, angle=80, solid=False)
    else: q = [(h0[0] + R * 1.07 * cos(a) * cos(b), h0[1] + R * 1.07 * sin(a), h0[2] + .01 + R * sin(b)) for b in (-.25, .35) for a in (-.9, -.3, .3, .9)]; m.add((q, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)]), BLACK, solid=False)
    for e in (1, -1):
        sh = at(-.01, e * .19, .46); hand = at(arms, e * .2, .26 if sit else .02); el = tuple((a + b) / 2 + d for a, b, d in zip(sh, hand, (0, e * .04, -.09))); m.add(tube([sh, el, hand], [.052, .043, .034], 5), shirt, angle=80, solid=False); m.add(lathe_(hand, .042, 5), SKIN, angle=80, solid=False)
    return at
def lathe_(c, r, n): return lathe([(max(.01, r * sin(a)), c[2] - r * 1.12 * cos(a)) for a in (pi * k / 6 for k in range(7))], n, (c[0], c[1]), False, False)
def legs(m, hip, knee, foot, style=TROUSER, r=.075, shoe=BLACK):
    style, shoe = drv(style), drv(shoe); m.add(tube([hip, knee, foot], [r, r * .8, r * .6], 6), style, angle=80, solid=False); m.add(box((foot[0] + .06, foot[1], foot[2] - .02), (.24, .09, .08)), shoe)
def steering(m, x, y, z, r=.2, tilt=.6, col=PLASTIC):
    go = m.__dict__.pop('driver', None)
    if go: go([(x - r * cos(a) * sin(tilt) - .080, y + r * sin(a) * 1.04, z + r * cos(a) * cos(tilt) - .030) for a in (1.25, -1.25)])
    P = [(x - r * cos(a) * sin(tilt), y + r * sin(a), z + r * cos(a) * cos(tilt)) for a in (2 * pi * k / 12 for k in range(13))]; m.add(tube(P, .014, 4, False, False), col, angle=80, solid=False); m.add(cyl((x, y, z), (x + .25, y, z - .22), .03, n=5), col)
PLATEFACE = st(0xf4f4f0, .4, 0, 9)
def plate(m, x, z, d, y=0.0, wide=.52, high=.11):
    """Dubai plate in a dark frame. The game picks a number for every vehicle from its sheet of plates (src/render/plates.ts)."""
    if m.L > 1: return
    w, h = wide / 2, high / 2; m.add(box((x - d * .004, y, z), (.012, wide + .022, high + .022)), PLASTIC)
    m.add(([(x + d * .004, y + d * u, z + v) for u, v in ((-w, -h), (w, -h), (w, h), (-w, h))], [(0, 1, 2, 3)]), PLATEFACE, solid=False, uv=[[(1, 1), (2, 1), (2, 2), (1, 2)]])
HOUSING = st(0x2a2e32, .28, .75)
def lampface(m): return HOUSING if m.L == 0 else HEAD # near: the lamps are units of their own in a dark mirror housing
def on(sh, k, u, z, off=0.0):
    """Point on the front or the back of a shell at the reader's u, the outward normal and two directions in the face."""
    p, n = sh.end(1 if k == 'f' else -1, off)(u, z, z); n = Vector(n); a = Vector((0, 1 if k == 'f' else -1, 0)); a = (a - n * a.dot(n)).normalized(); return Vector(p), n, a, n.cross(a)
def bowl(m, sh, k, u, z, r, style, ring=CHROME, deep=.03, n=14):
    """Round lamp in its housing: bright rim, reflector that goes in, and the lens in the middle."""
    if m.L: return
    p, n_, a, b = on(sh, k, u, z); R = lambda q, o: [tuple(p + n_ * o + (a * cos(t) + b * sin(t)) * q) for t in (2 * pi * j / n for j in range(n))]
    m.add(loft([R(r * 1.12, .001), R(r * 1.10, .010), R(r, .008), R(r * .55, .008 - deep * .4)], False, False), ring, angle=50, solid=False); m.add(loft([R(r * .57, .004 - deep * .4), R(r * .42, .012), R(r * .02, .017)], False, False), style, angle=80, solid=False)
def cover(b, k, g, lift=.020, style=None):
    """Clear glass over a lamp of this outline, a little proud of the body."""
    if b.m.L: return
    a = np.arange(-1.3, 1.31, .08); skinned(b.m.glass, b.s.end(1 if k == 'f' else -1, lift), g, a, [], style or st(0xf4f8fa, .04, 0, 3), False)
def mirror(m, x, y, z, h=.42, arm=.22, d=.16, style=PLASTIC):
    e = sg_(y); 
    if m.L == 2: return
    m.add(box((x, y + e * arm, z), (d * .55, d, h)), style, bevel=.02 if m.L == 0 else 0)
    if m.L == 0: m.add(tube([(x - .1, y - e * .02, z + h * .42), (x, y + e * arm * .6, z + h * .5), (x, y + e * arm, z + h * .4)], .015, 4), style, angle=80, solid=False); quadd(m, [(x - d * .29, y + e * arm + u, z + v) for u, v in ((d * .42, -h * .43), (-d * .42, -h * .43), (-d * .42, h * .43), (d * .42, h * .43))], CHROME)
def lampbar(m, x, y, z, w, style, d=.12, h=.11):
    m.add(box((x, y, z + h / 2), (d, w, h)), style, bevel=.02 if m.L == 0 else 0)


def veh_object(name, model, samples=24, dist=1.1):
    """Like to_object of props.py, with _HUB: the centre of the wheel, or on a number plate 1 + u, 1 + v of the picture."""
    ob, t = to_object(name, model, dist, samples, True, .42); co, no, tr, at = model.finish(); q = at['part'][:, 0]; h = np.where(((q > 6.5) & (q < 7.5) | (q > 8.5) & (q < 9.5) & (at['uv'][:, 0] > .5))[:, None], at['uv'], 0); a = ob.data.attributes.new('_HUB', 'FLOAT2', 'POINT'); a.data.foreach_set('vector', h.astype(np.float32).ravel()); return ob, t
