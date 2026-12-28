"""Old Dubai in true size: the creek, Al Fahidi, Al Shindagha, Al Seef, the souks, the fort, three mosques and the Infinity Bridge.

  python pipeline/blender/sights_oldtown.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far

Building outlines, courtyards and ground heights come from sights_oldtown.json, cut from the map data (OpenStreetMap, Overture).
The map has no heights for the old quarters: one floor counts 4.3 m, two floors 8 m. Which wall has which window is our own design
in the style of the quarter, no photo is traced. The kinds are described in src/render/models/sights/oldtown.ts, the relief behind them comes from heritage_parts.py.
Frames: x runs along `rot` of the row, y is to its left, z is up, 0 is the ground height `base` of the row.
"""
import json, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from landmarks_city import *; HERE = os.path.dirname(os.path.abspath(__file__))
from mathutils.geometry import tessellate_polygon
FT = json.load(open(os.path.join(HERE, 'sights_oldtown.json')))
PL, STONE, LAT, DOOR, _, _, TILE, STAR, WOOD, WIN = range(40, 50); ROOM, HER, FACE, GRAIN = 126, 127, 128, 129
# name: place in heritage.ktx2, width, height in metres. The order of CELLS in heritage_parts.py
CELL = {n: (i, w, h) for i, (n, w, h) in enumerate((('coral', 2.56, 2.56), ('star', .84, .84), ('leaf', .72, .72), ('mash', .92, .92), ('boards', 1.52, 2.6), ('win', 1.12, 1.5), ('closed', 1.12, 1.5), ('tall', 1.9, 2.35), ('small', .72, .65), ('door', 1.7, 2.75), ('plank', 1.5, 2.5), ('shutter', 2.74, 3.05), ('lamp', .24, .38), ('spice', 2.6, 2.7), ('dates', 2.6, 2.7), ('lamps', 2.6, 2.7), ('brass', 2.6, 2.7), ('plates', 2.6, 2.7), ('cloth', 2.6, 2.7), ('gold', 1.5, 2.53), ('perfume', 1.5, 2.53)))}
SIZE_OF = {i: (w, h) for i, w, h in CELL.values()}; PERIOD = {STONE: 2.56, WOOD: 1.52, WIN: 1.12, STAR: 1.05}
def her(n, c=0xffffff, glow=0., mirror=False):
    """One picture of heritage.ktx2. glow 0 to 1 is the light behind a window at night."""
    return st(c, CELL[n][0] / 32, glow * .46 + (.5 if mirror else 0), HER)
def goods(s): return s[5] == HER and round(s[3] * 32) >= CELL['spice'][0]
LAMP = her('lamp'); BLACKM = st(0x1c1a18, .5, .5); DARKW = st(0x3a2618, .75, 0, WOOD); POLE = st(0x75593f, .85, 0, WOOD)
def P2(p): return (float(p[0]), float(p[1]))


# ---------------------------------------------------------------- faces with wall coordinates
class Q:
    """Collects flat faces per style. uv: metres along the wall and metres above zg."""
    def __init__(s, m): s.m = m; s.d = {}
    def f(s, P, style, zg=0.0, uv=None):
        if uv is None:
            a, b, c = (Vector(P[i]) for i in (0, 1, 2)); n = (b - a).cross(c - a)
            if n.length < 1e-9 and len(P) > 3: n = (Vector(P[2]) - a).cross(Vector(P[3]) - a)
            if n.length < 1e-9: return
            n.normalize()
            if abs(n.z) > .75: uv = [(p[0], p[1]) for p in P]
            else: t = Vector((-n.y, n.x)).normalized(); uv = [(p[0] * t.x + p[1] * t.y, p[2] - zg) for p in P]
            k = PERIOD.get(style[5]) or (LAT == style[5] and (.92 if style[4] > .6 else .72 if style[4] > .2 else .84))
            if k: o = math.floor(min(u for u, _ in uv) / k) * k; uv = [(u - o, v) for u, v in uv]  # small numbers keep their precision in the file
        V, F, U = s.d.setdefault(style, ([], [], [])); o = len(V); V.extend(tuple(map(float, p)) for p in P); F.append(tuple(range(o, o + len(P)))); U.append(uv)
    def flush(s, angle=30):
        for k, (V, F, U) in s.d.items(): s.m.add((V, F), k, solid=False, uv=U, angle=angle)
        s.d = {}
    def box(s, c, size, a, style, zg=0.0, bottom=False, top=True):
        """Box on c (middle of its foot), turned by a."""
        x, y, z = (v / 2 for v in size); V = [(c[0] + rot(p, a)[0], c[1] + rot(p, a)[1]) for p in ((-x, -y), (x, -y), (x, y), (-x, y))]; z0, z1 = c[2], c[2] + size[2]
        for i in range(4): p, q = V[i], V[(i + 1) % 4]; s.f([(*p, z0), (*q, z0), (*q, z1), (*p, z1)], style, zg)
        if top: s.f([(*p, z1) for p in V], style, zg)
        if bottom: s.f([(*p, z0) for p in V[::-1]], style, zg)
    def beam(s, a, b, w, h, style, up=(0, 0, 1), ends=True):
        """Square bar from a to b, w wide and h high."""
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); r = d.cross(Vector(up)); r = (r if r.length > 1e-3 else d.cross(Vector((1, 0, 0)))).normalized() * w / 2; u = r.cross(d).normalized() * h / 2; R = [[p - r - u, p + r - u, p + r + u, p - r + u] for p in (a, b)]; l = (b - a).length
        for i in range(4): j = (i + 1) % 4; s.f([R[0][j], R[0][i], R[1][i], R[1][j]][::-1], style, uv=[(.03, 0), (.03, l), (.17, l), (.17, 0)] if style[5] == WOOD else None)
        if ends: s.f(R[0], style); s.f(R[1][::-1], style)
    def poly(s, P, z, style, holes=(), up=True):
        rings = [[Vector((*p, 0)) for p in r] for r in (P, *holes)]; flat = [p for r in rings for p in r]
        for t in tessellate_polygon(rings):
            a, b, c = (flat[i] for i in t); k = (b - a).cross(c - a).z > 0; s.f([(p.x, p.y, z) for p in ((a, b, c) if k == up else (a, c, b))], style)


class W:
    """A wall from a to b seen from outside, which is to the right of a to b. pt(along, height, outwards)."""
    def __init__(s, a, b, zg): s.a, s.b = Vector(a), Vector(b); s.l = (s.b - s.a).length; s.t = (s.b - s.a) / max(s.l, 1e-6); s.n = Vector((s.t.y, -s.t.x)); s.zg = zg; s.ang = math.atan2(s.t.y, s.t.x)
    def pt(s, u, z, d=0.0): p = s.a + s.t * u + s.n * d; return (p.x, p.y, s.zg + z)
    def quad(s, q, u0, u1, z0, z1, d, style, top=None):
        """top: height of the edge above, rain runs down from it."""
        uv = None; k = style[5]; w, h = u1 - u0, z1 - z0; x, y = s.pt((u0 + u1) / 2, 0)[:2]; r = math.sin(x * 12.9898 + y * 78.233 + z0 * 3.1) * 43758.5453 % 1
        if k == WIN and h > 3.2 or k == DOOR and h > 4.6: uv = [(0, 0), (w, 0), (w, h), (0, h)]  # tall front: rows of small panes
        elif k == WIN: style = (*style[:3], *her('tall' if h > 1.9 else 'small' if w < .9 else 'win' if r < .72 else 'closed', glow=0 if r > .55 else round(.35 + r, 1))[3:])
        elif k == DOOR: style = (*style[:3], *her('door' if w > 1.6 else 'plank')[3:])
        if style[5] == HER: n = max(1, round(w / SIZE_OF[round(style[3] * 32)][0])); uv = [(.001, .001), (n - .001, .001), (n - .001, .999), (.001, .999)]
        elif top is not None and k == PL: style = (*style[:5], FACE); uv = [(z0, min(9, top - z0))] * 2 + [(z1, min(9, top - z1))] * 2
        q.f([s.pt(u0, z0, d), s.pt(u1, z0, d), s.pt(u1, z1, d), s.pt(u0, z1, d)], style, s.zg, uv)


SHUT = []  # middles of the fronts that cover the shops of a wall
def shut(w, u, r): return any(math.dist(w.pt(u, 0)[:2], c) < r for c in SHUT)
def op(z0, z1, style, depth=.16, arch=0): return (z0, z1, style, depth, arch)
def wall(q, w, z0, z1, cols, style, L, seg=0, sill=None):
    """cols: (from, to, [openings from bottom to top]). Near: real recesses. Mid: dark faces a little in front."""
    if L: w.quad(q, 0, w.l, z0, z1, 0, style, z1); [w.quad(q, a, b, o[0], o[1], .10, o[2]) for a, b, O in cols for o in O if o[2][5] != PL]; return
    u = 0.0
    for a, b, O in cols:
        if a - u > .01: w.quad(q, u, a, z0, z1, 0, style, z1)
        z = z0
        for i, (o0, o1, s, d, arch) in enumerate(O):
            if o0 - z > .01: w.quad(q, a, b, z, o0, 0, style, o0)
            T = O[i + 1][0] if i + 1 < len(O) else z1; plain = (*style[:5], FACE) if style[5] == PL else style; fuv = lambda P_: [(z_, min(9, T - z_)) for z_ in P_] if style[5] == PL else None
            w.quad(q, a, b, o0, o1, -d, s); P = w.pt; zg = w.zg
            if arch:
                r = (b - a) / 2; c = (a + b) / 2; seg = (24 if r > .7 else 14 if r > .5 else 8) if o0 < 3.4 else 12 if r > .7 else 6; k = r * (1.0 if arch == 1 else 1.35 if arch == 2 else .55); k = min(k, (o1 - o0) * .8); sp = o1 - k
                curve = [(c - r * cos(pi * i / seg), sp + k * (sin(pi * i / seg) if arch != 2 else 1 - abs(cos(pi * i / seg)) ** 1.6)) for i in range(seg + 1)]
                q.f([P(a, o1 + .001), P(c, curve[seg // 2][1]), P(b, o1 + .001)], plain, zg, fuv([o1, o1, o1])) if o1 - curve[seg // 2][1] > .02 else None
                for j, ((x0, y0), (x1, y1)) in enumerate(zip(curve, curve[1:])):
                    q.f([P(x0, y0), P(x1, y1), P(a if j < seg // 2 else b, o1 + .001)], plain, zg, fuv([y0, y1, o1]))
                for (x0, y0), (x1, y1), (x2, y2) in zip(curve[::2], curve[1::2], curve[2::2]) if d > .06 else (): q.f([P(x1, y1), P(x0, y0), P(x0, y0, -d), P(x2, y2, -d), P(x2, y2)], style, zg)  # the edge at the back needs half the points
            else: sp = o1; q.f([P(a, o1), P(a, o1, -d), P(b, o1, -d), P(b, o1)], style, zg)
            q.f([P(a, o0), P(a, o0, -d), P(a, sp, -d), P(a, sp)], style, zg); q.f([P(b, o0, -d), P(b, o0), P(b, sp), P(b, sp, -d)], style, zg)
            if s[5] == WIN and sill and o0 < 5.5:  # stone sill with a drip edge
                A, B, e = a - .07, b + .07, .075; q.f([P(A, o0 - .055, e), P(B, o0 - .055, e), P(B, o0 + .01, e), P(A, o0 + .01, e)], sill, zg); q.f([P(A, o0 + .01, e), P(B, o0 + .01, e), P(B, o0 + .03, -d), P(A, o0 + .03, -d)], sill, zg); q.f([P(B, o0 - .055, e), P(A, o0 - .055, e), P(A, o0 - .055), P(B, o0 - .055)], sill, zg)
                q.f([P(A, o0 - .055), P(A, o0 - .055, e), P(A, o0 + .01, e), P(A, o0 + .03)], sill, zg); q.f([P(B, o0 - .055, e), P(B, o0 - .055), P(B, o0 + .03), P(B, o0 + .01, e)], sill, zg)
            elif o0 > z0 + .4 and o0 < 5.5: q.f([P(a, o0, -d), P(a, o0), P(b, o0), P(b, o0, -d)], style, zg)
            z = o1
        if z1 - z > .01: w.quad(q, a, b, z, z1, 0, style, z1)
        u = b
    if w.l - u > .01: w.quad(q, u, w.l, z0, z1, 0, style, z1)


def lantern(q, p, a=0.0, s=1.0, arm=0.0, drop=2.05):
    """Hanging lantern with four glass sides. arm: length of the bracket to the wall behind it, drop: height above the ground. Its place goes into the file, the shader lights the walls from there."""
    x, y, z = p; T = lambda u, v, h: (x + rot((u * s, v * s), a)[0], y + rot((u * s, v * s), a)[1], z + h * s); k = .12; C = [(-k, -k), (k, -k), (k, k), (-k, k)]
    for i in range(4): c, d = C[i], C[(i + 1) % 4]; q.f([T(*c, 0), T(*d, 0), T(*d, .38), T(*c, .38)], LAMP, uv=[(.001, .001), (.999, .001), (.999, .999), (.001, .999)]); q.f([T(c[0] * 1.42, c[1] * 1.42, .38), T(d[0] * 1.42, d[1] * 1.42, .38), T(d[0] * .3, d[1] * .3, .56), T(c[0] * .3, c[1] * .3, .56)], BLACKM)
    q.f([T(*c, 0) for c in C[::-1]], BLACKM); q.f([T(c[0] * .3, c[1] * .3, .56) for c in C], BLACKM)
    if arm: q.beam(T(0, 0, .60), T(0, arm / s, .60), .03, .03, BLACKM, ends=False); q.beam(T(0, arm * .35 / s, .60), T(0, arm / s, .32), .025, .025, BLACKM, ends=False)
    q.m.lamps.append((x, y, z + .19 * s, z - drop))


def spout(q, w, u, z, l=.62): q.beam(w.pt(u, z, -.05), w.pt(u, z - .10, l), .15, .13, POLE)


# ---------------------------------------------------------------- wind tower
def barjeel(q, c, a, z0, s, H, S, L, n=3, zg=0.0, poles=True):
    """Square tower on a roof: closed foot, blind panels, then tall slots on all sides with crossing walls inside that glow at night."""
    wallc, trim = S['wall'], S['trim']; k = s / 2; C = [(c[0] + rot(p, a)[0], c[1] + rot(p, a)[1]) for p in ((-k, -k), (k, -k), (k, k), (-k, k))]; zb = z0 + H * .30; zm = z0 + H * .52; zt = z0 + H - .55; inner = (*wallc[:3], .9, 1, PL); dark = st(0x2a211a, .95)
    if L == 2: q.box((*c, z0 - .4), (s, s, H + .4), a, wallc, zg); return
    for i in range(4):
        w = W(C[i], C[(i + 1) % 4], z0); pw = .26 if n > 2 else .32; gap = (s - pw) / n - pw; cols = [(pw + j * (gap + pw), (j + 1) * (gap + pw)) for j in range(n)]
        if L == 1:
            w.quad(q, 0, s, -.4, H, 0, wallc); [w.quad(q, u0, u1, zm - z0 + .1, zt - z0 - .1, .08, (*dark[:5], 0)) for u0, u1 in cols]; continue
        wall(q, w, -.4, zb - z0, [], wallc, 0); wall(q, w, zb - z0, zm - z0, [(u0, u1, [op(zb - z0 + .1, zm - z0 - .12, wallc, .10)]) for u0, u1 in cols], wallc, 0)
        for j in range(n + 1): u = j * (gap + pw); w.quad(q, u, u + pw, zm - z0, zt - z0, 0, wallc)
        for u0, u1 in cols:  # slots: sides, arched head, low screen
            P = w.pt; d = .32; h0, h1 = zm - z0, zt - z0; r = (u1 - u0) / 2; m = (u0 + u1) / 2; q.f([P(u0, h0), P(u0, h0, -d), P(u0, h1, -d), P(u0, h1)], wallc, zg); q.f([P(u1, h0, -d), P(u1, h0), P(u1, h1), P(u1, h1, -d)], wallc, zg)
            cv = [(m - r * cos(pi * t / 10), h1 - r * 1.5 + r * 1.38 * (1 - abs(cos(pi * t / 10)) ** 1.7)) for t in range(11)]
            for (x0, y0), (x1, y1) in zip(cv, cv[1:]): q.f([P(x0, y0, -.03), P(x1, y1, -.03), P(x1, h1, -.03), P(x0, h1, -.03)], trim, zg)
            w.quad(q, u0, u1, h0, h0 + .42, -.10, (*trim[:5], LAT))
        w.quad(q, 0, s, zt - z0, H, 0, wallc)
    if L == 1: q.f([(*p, z0 + H) for p in C], wallc, zg); return
    for i in (0, 1):  # crossing walls, both sides
        p, r = Vector(C[i]), Vector(C[i + 2]); m = (p + r) / 2; p, r = m + (p - m) * .88, m + (r - m) * .88; q.f([(*p, zm), (*r, zm), (*r, zt + .1), (*p, zt + .1)], inner, zg); q.f([(*r, zm), (*p, zm), (*p, zt + .1), (*r, zt + .1)], inner, zg)
    q.f([(*p, zm) for p in C], wallc, zg); O = off(C, .16); T = z0 + H
    for i in range(4):
        j = (i + 1) % 4; q.f([(*C[i], T - .34), (*C[j], T - .34), (*O[j], T - .22), (*O[i], T - .22)], trim, zg); q.f([(*O[i], T - .22), (*O[j], T - .22), (*O[j], T), (*O[i], T)], trim, zg); w = W(C[i], C[j], T); e = max(4, round(s / .55))
        for g in range(e): u = (g + .5) * s / e; q.f([w.pt(u - .13, 0, .1), w.pt(u + .13, 0, .1), w.pt(u, .34, .02)], trim, zg); q.f([w.pt(u + .13, 0, -.06), w.pt(u - .13, 0, -.06), w.pt(u, .34, .02)], trim, zg)
    q.f([(*p, T) for p in O], S['roof'], zg)
    if poles:  # poles that stick out of the tower, for the masons
        for z, off_ in ((zm + .15, .0), (zt - .25, .12)):
            for ax in (0, 1):
                for v in ((-.26 * s, .26 * s) if s < 3.6 else (-.32 * s, 0, .32 * s)):
                    e = s / 2 + .75; p, r = ((-e, v), (e, v)) if ax == 0 else ((v, -e), (v, e)); p, r = rot(p, a), rot(r, a); zz = z + .11 * ax
                    for g, (u, o) in enumerate(((p, rot((-s / 2 + .02, v) if ax == 0 else (v, -s / 2 + .02), a)), (r, rot((s / 2 - .02, v) if ax == 0 else (v, s / 2 - .02), a)))): q.beam((c[0] + o[0], c[1] + o[1], zz), (c[0] + u[0], c[1] + u[1], zz), .09, .09, POLE, ends=False)


# ---------------------------------------------------------------- houses
def inside(p, P):
    c = False; n = len(P)
    for i in range(n):
        (a, b), (d, e) = P[i], P[i - 1]
        if (b > p[1]) != (e > p[1]) and p[0] < (d - a) * (p[1] - b) / (e - b) + a: c = not c
    return c
def area(P): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) / 2
def edge_dist(p, P): return min((lambda a, b: (lambda t: (a + (b - a) * t - Vector(p)).length)(max(0, min(1, (Vector(p) - a).dot(b - a) / max((b - a).length_squared, 1e-9)))))(Vector(a), Vector(b)) for a, b in zip(P, P[1:] + P[:1]))
def rect(P):
    """Smallest box of the same area around an outline, for the far view."""
    best = None
    for a, b in zip(P, P[1:] + P[:1]):
        t = math.atan2(b[1] - a[1], b[0] - a[0]); K = [rot(p, -t) for p in P]; x0, x1, y0, y1 = min(p[0] for p in K), max(p[0] for p in K), min(p[1] for p in K), max(p[1] for p in K); s = (x1 - x0) * (y1 - y0)
        if best is None or s < best[0]: best = (s, t, x0, x1, y0, y1)
    s, t, x0, x1, y0, y1 = best; k = (1 - math.sqrt(min(1, abs(area(P)) / max(s, 1e-6)))) / 2; dx, dy = (x1 - x0) * k, (y1 - y0) * k; return [rot(p, t) for p in ((x0 + dx, y0 + dy), (x1 - dx, y0 + dy), (x1 - dx, y1 - dy), (x0 + dx, y1 - dy))]
def palette(wallh, trimh=None, woodh=0x5a3a24, rough=.92): t = trimh or wallh; return dict(wall=st(wallh, rough, 0, PL), trim=st(t, rough, 0, PL), lat=st(t, .8, 0, LAT), roof=st(mulh(wallh, .93), .95), wood=st(woodh, .7, 0, WOOD), win=st(woodh, .6, 0, WIN), door=st(mulh(woodh, .85), .6, 0, DOOR), wlat=st(woodh, .7, 1, LAT))
def mulh(h, k): return sum(min(255, int((h >> s & 255) * k)) << s for s in (16, 8, 0))


def awning(q, w, a, b, z, d, col, style=None):
    s = style or st(col, .8); P = w.pt; q.f([P(a, z - .45, d), P(b, z - .45, d), P(b, z, .02), P(a, z, .02)], s, w.zg); q.f([P(b, z - .47, d), P(a, z - .47, d), P(a, z - .02, .02), P(b, z - .02, .02)], s, w.zg); q.f([P(a, z - .68, d), P(b, z - .68, d), P(b, z - .45, d), P(a, z - .45, d)], s, w.zg)


def facade(q, w, h, two, S, L, R, tpl, door, shops=None, dens=1.0, para=0):
    """Fill one outer wall. tpl: 0 closed wall with small openings, 1 arched niches, 2 rows of windows, 3 shops."""
    top = h + .95; bw = {0: 3.1, 1: 2.7, 2: 2.3, 3: 3.3}[tpl]; n = int((w.l - .9) // bw); lat, win, dr, pl = S['lat'], S['win'], S['door'], S['wall']
    if n < 1:
        cols = [(w.l / 2 - .75, w.l / 2 + .75, [op(0, 2.5, dr, .28)])] if door and w.l > 2.4 else []; wall(q, w, -1, top, cols, pl, L); return
    m = (w.l - n * bw) / 2; cols = []; dj = n // 2 if door else -1
    for j in range(n):
        c = m + (j + .5) * bw; O = []; e = .5; r = R.random()
        if j == dj: O = [op(0, 2.75, dr, .34, 3)]; e = .85
        elif tpl == 3: g = shops[int(R.random() * len(shops))]; O = [op(.12, 2.85, g, .5 if g[5] != DOOR else .2)]; e = bw * .40
        elif tpl == 1: O = [op(.45, 3.2, (*S['trim'][:5], PL), .13, 1 if S.get('round', 1) else 2)]; e = bw * .33
        elif tpl == 2: O = [op(.85, 2.35, win, .17), op(2.65, 3.35, lat, .10, 1)]; e = .56
        elif r < .45 * dens: O = [op(2.1, 2.75, win, .20)]; e = .36
        elif r < .70 * dens: O = [op(3.0, 3.5, lat, .08)]; e = .42
        if two:
            f = h - 3.75; r = R.random()
            if tpl or r < .55 * dens:
                if O and O[-1][1] > f + .3: O = O[:-1]
                O = O + ([op(f + .55, f + 2.15, win, .17), op(f + 2.4, f + 3.1, lat, .10, 1)] if e < .7 else [op(f + .55, f + 2.9, win, .18, 1)]); e = min(e, .62 if e < .7 else .95)
        if para == 1 and L == 0: O = O + [op(h + .22, h + .72, lat, .07)]; e = max(e, bw * .36) if not O[:-1] else e
        if O: cols.append((c - e, c + e, O))
    if tpl == 3: cols = [(a, b, O[1:] if goods(O[0][2]) and shut(w, (a + b) / 2, 4.3) else O) for a, b, O in cols]; cols = [c for c in cols if c[2]]
    wall(q, w, -1, top, cols, pl, L, sill=S['trim'])
    if L: return
    if door:  # frame, step, lamps
        c = m + (dj + .5) * bw; T = S['trim']
        for u in (c - 1.02, c + 1.02): p = w.pt(u, -1, .06); q.box((p[0], p[1], p[2]), (.30, .22, 4.05), w.ang, T, w.zg)
        p = w.pt(c, 3.0, .08); q.box((p[0], p[1], p[2]), (2.5, .30, .34), w.ang, T, w.zg, True); [lantern(q, w.pt(u, 2.05, .30), w.ang, 1, .28) for u in (c - 1.32, c + 1.32)]
    if tpl == 3:
        for a, b, O in cols:
            if goods(O[0][2]) and R.random() < .75: awning(q, w, a - .15, b + .15, 3.35, 1.15, R.choice(S['awn']))
    for j in range(max(1, round(w.l / 5.5))):
        u = (j + .5) * w.l / max(1, round(w.l / 5.5)); 
        if w.l > 4: spout(q, w, u, h - .22)
    if two and S.get('bal') and w.l > 9 and R.random() < S['bal'] and not shut(w, c := m + (R.randrange(n) + .5) * bw, 5.6):  # wooden bay window on brackets
        f = h - 3.75; P = w.pt; a, b = c - 1.35, c + 1.35; d = .95; wl = S['wlat']; wd = S['wood']
        for F in ([P(a, f, d), P(b, f, d), P(b, f + 1.1, d), P(a, f + 1.1, d)], [P(b, f, d), P(b, f, 0), P(b, f + 1.1, 0), P(b, f + 1.1, d)], [P(a, f, 0), P(a, f, d), P(a, f + 1.1, d), P(a, f + 1.1, 0)]): q.f(F, wl, w.zg); q.f(F[::-1], wd, w.zg)
        for g in ((a, d), (b, d), (c, d)): q.beam(P(g[0], f, d), P(g[0], f + 2.7, d), .11, .11, wd)
        q.f([P(a - .2, f + 2.65, d + .25), P(b + .2, f + 2.65, d + .25), P(b + .2, f + 3.05, 0), P(a - .2, f + 3.05, 0)], wd, w.zg); q.f([P(b + .2, f + 2.62, d + .25), P(a - .2, f + 2.62, d + .25), P(a - .2, f + 3.0, 0), P(b + .2, f + 3.0, 0)], wd, w.zg); q.f([P(b, f, d), P(a, f, d), P(a, f, 0), P(b, f, 0)], wd, w.zg)
        for g in (a + .1, c, b - .1): q.beam(P(g, f - .75, .02), P(g, f - .05, d - .05), .10, .12, wd)


def house(q, P, holes, zg, h, S, L, R, tpl=0, others=(), door=True, shops=None, dens=1.0, para=0, front=None, two=None):
    """One building on its outline. others: outlines next door, shared walls stay plain. front: points the shops look at."""
    v, g, e = R.uniform(.90, 1.07), R.uniform(-.035, .035), R.random(); hue = lambda c, k: tuple(min(1, x * v * t) for x, t in zip(c[:3], (1 + k, 1, 1 - k)))  # every house has a tint and an age of its own
    S = dict(S, wall=(*hue(S['wall'], g), .06 + .40 * R.random() ** 1.5, e * .45, PL), trim=(*hue(S['trim'], g * .5), .05, e * .45, PL), roof=(*hue(S['roof'], g), .2, e * .45, PL), lat=(*hue(S['lat'], g * .5), .8, .3 if e > .5 else 0, LAT))
    P = [P2(p) for p in P]; P = P if area(P) > 0 else P[::-1]; n = len(P); two = h > 6.4 if two is None else two; E = []; top = h + .95
    if L == 2:
        if len(P) > 5: P = rect(P)
        for a, b in zip(P, P[1:] + P[:1]): q.f([(*a, zg - 1), (*b, zg - 1), (*b, zg + top), (*a, zg + top)], S['wall'], zg)
        q.poly(P, zg + top - .3, S['roof']); return
    for i in range(n):
        w = W(P[i], P[(i + 1) % n], zg); mid = [w.pt(w.l * g, 0, 1.0)[:2] for g in (.25, .5, .75)]; party = sum(any(inside(p, o) for o in others) for p in mid) > 1; E.append((w, party))
    free = [i for i, (w, p) in enumerate(E) if not p]
    if front: free.sort(key=lambda i: min(math.dist(E[i][0].pt(E[i][0].l / 2, 0)[:2], f) for f in front) - (3 if E[i][0].l > 6 else 0))
    else: free.sort(key=lambda i: -E[i][0].l)
    for i, (w, party) in enumerate(E):
        if party or w.l < 1.2: wall(q, w, -1, top, [], S['wall'], 1); continue
        k = free.index(i); facade(q, w, h, two, S, L, R, tpl if tpl != 3 or k < 2 else 0, door and k == 0 and tpl != 3, shops, dens, para)
    q.poly(P, zg + h, S['roof'], holes)
    if L == 0 or len(P) < 9:
        I = off(P, -.28)
        for i in range(n):
            j = (i + 1) % n; q.f([(*I[j], zg + h), (*I[i], zg + h), (*I[i], zg + top), (*I[j], zg + top)], S['wall'], zg); q.f([(*P[i], zg + top), (*P[j], zg + top), (*I[j], zg + top), (*I[i], zg + top)], S['trim'], zg)
    for H in holes:
        H = [P2(p) for p in H]; H = H if area(H) < 0 else H[::-1]; g = zg - .1
        for a, b in zip(H, H[1:] + H[:1]):
            w = W(a, b, zg)
            if L == 0 and w.l > 4: k = max(1, int(w.l // 3.2)); bw = w.l / k; wall(q, w, -1, h + .5, [((j + .5) * bw - 1.0, (j + .5) * bw + 1.0, [op(0, 3.1, st(0x3b3026, .9, 0, PL), .6, 1)] + ([op(h - 3.0, h - 1.0, S['win'], .2)] if two else [])) for j in range(k)], S['wall'], 0)
            else: wall(q, w, -1, h + .5, [], S['wall'], 1)
    if para == 2 and L == 0:  # low fins on the parapet
        for w, party in E:
            if party or w.l < 5: continue
            k = max(2, round(w.l / 1.5))
            for j in range(k): u = (j + .5) * w.l / k; p = w.pt(u, top, -.14); q.box(p, (.42, .22, .30), w.ang, S['trim'], zg, top=False); q.f([w.pt(u - .21, top + .3, -.03), w.pt(u + .21, top + .3, -.03), w.pt(u, top + .62, -.14)], S['trim'], zg); q.f([w.pt(u + .21, top + .3, -.25), w.pt(u - .21, top + .3, -.25), w.pt(u, top + .62, -.14)], S['trim'], zg)


def tower_spot(P, holes, s, R):
    """A place for a wind tower near a corner of the outline: (middle, angle) or None."""
    n = len(P); best = []
    for i in range(n):
        a, b, c = Vector(P[i - 1]), Vector(P[i]), Vector(P[(i + 1) % n]); u, v = (a - b), (c - b)
        if u.length < s + .6 or v.length < s + .6: continue
        t = v.normalized(); k = Vector((-t.y, t.x)); m = b + t * (s / 2 + .5) + k * (s / 2 + .5); ang = math.atan2(t.y, t.x); C = [m + t * x + k * y for x in (-s / 2, s / 2) for y in (-s / 2, s / 2)]
        if all(inside(p, P) and edge_dist(p, P) > .3 and not any(inside(p, h) or edge_dist(p, h) < .2 for h in holes) for p in C): best.append((tuple(m), ang))
    return R.choice(best) if best else None


def quarter(key, L, q, F, S, spec, R):
    """All buildings of one part of the old town. spec(i, area, R) -> dict(h, tpl, tower, pal, ...)."""
    rows = [(b, [F(p) for p in b['p']], [[F(p) for p in h] for h in b['h']]) for b in FT[key]['b']]; out = [r[1] for r in rows]
    import random
    for b, P, H in rows:
        r = random.Random(b['i']); A = abs(area(P)); s = spec(b, A, r)
        if s is None: continue
        pal = S[s.get('pal', 0)]; zg = b['z'][1] - F.base; me = [o for o in out if o is not P and math.dist(centre(o), centre(P)) < 60]
        if not H and A > 330 and s.get('court', True): H = court(P)
        l = s.get('lod', [0, 1, 2])[L]
        if l > 2: continue
        h = s['h']; house(q, P, H, zg, h, pal, l, r, s.get('tpl', 0), me, s.get('door', A > 60), s.get('shops'), s.get('dens', 1.0), s.get('para', 0), s.get('front') and [F(p) for p in s['front']])
        for _ in range(s.get('tower', 0)):
            z = s.get('ts', 3.3); t = tower_spot(P, H, z, r)
            if t: barjeel(q, t[0], t[1], zg + h, z, s.get('th', 5.6), pal if s.get('tpal') is None else S[s['tpal']], l, s.get('tn', 3 if z > 3.4 else 2), zg)


def court(P):
    """A courtyard for a big outline that has none in the map."""
    c = centre(P); K = off(P if area(P) > 0 else P[::-1], -6.2)
    if len(P) > 7 or area(K) < 45 or not all(inside(p, P) and edge_dist(p, P) > 4 for p in K): 
        a = math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]); K = [(c[0] + rot(p, a)[0], c[1] + rot(p, a)[1]) for p in ((-4, -4), (4, -4), (4, 4), (-4, 4))]
        if not all(inside(p, P) and edge_dist(p, P) > 3.2 for p in K): return []
    return [K]


class Frame:
    """Map metres to the frame of a row."""
    def __init__(s, row): s.x, s.y, s.a, s.base = row['x'], row['y'], DEG(row['rot']), row['base']
    def __call__(s, p): return rot((p[0] - s.x, p[1] - s.y), -s.a)


# ---------------------------------------------------------------- shared parts of the big models
def text(q, s, at_, ang, h, style, depth=.05, step=1, font=None):
    """Raised letters, middle of the line on `at_`, facing to the right of the direction `ang`."""
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = h * 1.38; c.align_x = 'CENTER'; c.resolution_u = step; c.font = font or c.font; o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d); me = e.to_mesh(); t = (cos(ang), sin(ang)); n = (sin(ang), -cos(ang))
    V = [(at_[0] + t[0] * v.co.x + n[0] * depth, at_[1] + t[1] * v.co.x + n[1] * depth, at_[2] + v.co.y) for v in me.vertices]
    for p in me.polygons:
        P = [V[i] for i in p.vertices]; k = (Vector(P[1]) - Vector(P[0])).cross(Vector(P[2]) - Vector(P[0])); q.f(P if k.x * n[0] + k.y * n[1] > 0 else P[::-1], style)
    e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.curves.remove(c)


def onion(m, c, z, r, h, style, n, k, bulge=1.0, drum=0.0, dstyle=None, fin=None, fh=0.0, sharp=.0):
    """Dome of radius r and height h on a drum. bulge above 1 makes it swell above its foot, sharp pulls the top to a point."""
    if drum: skin(m, [[(c[0] + r * cos(2 * pi * j / n), c[1] + r * sin(2 * pi * j / n), zz) for j in range(n)] for zz in (z, z + drum)], dstyle or style, angle=70, v=[0, drum]); z += drum
    R = []; vs = []
    for i in range(k + 1):
        t = pi / 2 * i / k; rr = r * (cos(t) + (bulge - 1) * sin(2 * t) * 1.15); zz = h * ((1 - sharp) * sin(t) + sharp * (i / k) ** 2.2); R.append([(c[0] + max(rr, .015) * cos(2 * pi * j / n), c[1] + max(rr, .015) * sin(2 * pi * j / n), z + zz) for j in range(n)]); vs.append(1.2 * r * t)
    skin(m, R, style, u=[2 * pi * r * j / n for j in range(n + 1)], v=vs, angle=80)
    if fin: m.add(lathe([(.10 * fh, z + h - .1 * fh), (.045 * fh, z + h + .12 * fh), (.11 * fh, z + h + .28 * fh), (.035 * fh, z + h + .42 * fh), (.07 * fh, z + h + .52 * fh), (.02 * fh, z + h + .64 * fh), (.012 * fh, z + h + fh)], max(5, n // 4), c, False, False), fin, angle=60, solid=False)


def ngon(m, c, prof, n, style, phase=0.0, cap=None, angle=20, uvz=True):
    """Turned shaft: profile [(radius, z)...] with n sides, wall coordinates in metres."""
    R = [[(c[0] + r * cos(phase + 2 * pi * j / n), c[1] + r * sin(phase + 2 * pi * j / n), z) for j in range(n)] for r, z in prof]; r0 = max(p[0] for p in prof); skin(m, R, style, u=[2 * pi * r0 * j / n for j in range(n + 1)], v=[p[1] for p in prof], angle=angle, cap1=cap)


def merlons(q, a, b, z, step, w, h, d, style, zg=0.0, kind=0):
    """Crenels along a to b. kind 0 stepped, 1 rounded, 2 pointed."""
    W_ = W(a, b, z); k = max(1, int(W_.l // step)); s = W_.l / k; P = W_.pt
    for i in range(k):
        u = (i + .5) * s; prof = {0: [(-w / 2, 0), (w / 2, 0), (w / 2, h * .5), (w * .24, h * .5), (w * .24, h), (-w * .24, h), (-w * .24, h * .5), (-w / 2, h * .5)], 1: [(-w / 2, 0), (w / 2, 0), (w / 2, h * .55), (w * .3, h * .88), (0, h), (-w * .3, h * .88), (-w / 2, h * .55)], 2: [(-w / 2, 0), (w / 2, 0), (w / 2, h * .45), (0, h), (-w / 2, h * .45)]}[kind]
        F = [P(u + x, y, 0) for x, y in prof]; B = [P(u + x, y, -d) for x, y in prof]; n = len(prof)
        if kind == 0: [q.f([X[j] for j in I], style, z0) for X, I, z0 in ((F, (0, 1, 2, 7), zg), (F, (6, 3, 4, 5), zg), (B, (7, 2, 1, 0), zg), (B, (5, 4, 3, 6), zg))]
        else: q.f(F, style, zg); q.f(B[::-1], style, zg)
        for j in range(1, n): g = (j + 1) % n; q.f([F[j], B[j], B[g], F[g]] if j else [], style, zg)


def dhow(q, c, a, l, S, L, R, z=0.0, cargo=True, stand=False):
    """Wooden trading dhow of length l, bow along a, z is the waterline. S: hull, band, cabin, deck colours."""
    m = q.m; b = l * .135; hull, band, cab, deck = S; n = (13, 7, 3)[L]; T = lambda x, y, zz: (c[0] + rot((x, y), a)[0], c[1] + rot((x, y), a)[1], z + zz); sheer = lambda t: l * (.088 + .115 * max(0, t - .35) ** 2 * 1.6 + .135 * max(0, -t - .1) ** 2 * 1.4); keel = -l * .035 if not stand else -l * .055
    def ring(i):
        t = -1 + 2 * i / (n - 1); x = t * l / 2; wd = b * (1 - max(0, t) ** 2.6 * .97) * (1 - max(0, -t - .45) ** 2 * .9); H = sheer(t); k = keel * (1 - max(0, t - .5) ** 2 * 3) * (1 - max(0, -t - .7) * 1.5); rake = max(0, t) ** 3 * l * .10; g = lambda f: x + rake * f
        return [T(g(0), 0, k), T(g(.3), wd * .62, k * .25 + H * .05), T(g(.6), wd * .92, H * .42), T(g(.9), wd, H * .80), T(g(1), wd * 1.015, H)], [T(g(0), 0, k), T(g(.3), -wd * .62, k * .25 + H * .05), T(g(.6), -wd * .92, H * .42), T(g(.9), -wd, H * .80), T(g(1), -wd * 1.015, H)]
    K = [ring(i) for i in range(n)]; low = st(0x5b2018, .8) if not stand else hull
    for i in range(n - 1):
        for s in (0, 1):
            A, B = K[i][s], K[i + 1][s]
            for j in range(4): F = [B[j], A[j], A[j + 1], B[j + 1]]; q.f(F if s == 0 else F[::-1], (low, hull, hull, band)[j])
        A, B = K[i], K[i + 1]; dz = l * .03; dp = lambda p: (p[0], p[1], p[2] - dz); q.f([dp(A[1][4]), dp(B[1][4]), dp(B[0][4]), dp(A[0][4])], deck)
        if L == 0:
            for s in (0, 1): F = [A[s][4], B[s][4], dp(B[s][4]), dp(A[s][4])]; q.f(F if s == 0 else F[::-1], band)
    q.f([K[0][0][j] for j in range(5)] + [K[0][1][j] for j in range(4, 0, -1)], band)
    H0 = sheer(-1); dz = l * .03
    if L < 2 or l > 20:  # stern castle: two decks with windows, roof, rails
        w1 = b * 1.7; x0, x1 = -l * .48, -l * .17; zd = sheer(-.6) - dz
        for lev, (xa, xb, hh, ww) in enumerate(((x0, x1, 2.3 if L < 2 else 4.7, w1), (x0 + .6, x1 - l * .06, 2.1, w1 * .86))):
            if lev and (stand or L == 2): break
            p = T((xa + xb) / 2, 0, zd); q.box(p, (xb - xa, ww, hh), a, cab[lev] if L else (*cab[lev][:5], 0), top=False)
            if L == 0:
                for sd in (-1, 1):
                    for g in range(int((xb - xa) / 1.15)): u = xa + .7 + g * 1.15; y = sd * (ww / 2 + .02); F = [T(u - .36, y, zd + .95), T(u + .36, y, zd + .95), T(u + .36, y, zd + 1.75), T(u - .36, y, zd + 1.75)]; q.f(F if sd < 0 else F[::-1], st(0x2a3338, .2, 0, WIN))
            q.box(T((xa + xb) / 2, 0, zd + hh), (xb - xa + .7, ww + .6, .16), a, band, bottom=L < 2)
            zd += hh + .16
            if L == 0:  # rail
                for sd in (-1, 1):
                    q.beam(T(xa, sd * ww / 2, zd + .75), T(xb, sd * ww / 2, zd + .75), .07, .07, cab[1], ends=False)
                    for g in range(6): u = xa + (xb - xa) * g / 5; q.beam(T(u, sd * ww / 2, zd), T(u, sd * ww / 2, zd + .75), .06, .06, cab[1], ends=False)
    if L < 2:
        mast = [(.12, l * .42), (-.22, l * .33)] if stand else [(.16, l * .34)]
        for t, mh in mast:
            q.beam(T(t * l / 2, 0, sheer(t) - dz), T(t * l / 2 + .02 * l, 0, sheer(t) + mh), .24, .24, st(0x8a5a30, .7)); top = T(t * l / 2 + .02 * l, 0, sheer(t) + mh * .96)
            if L == 0:
                for e, y in ((.92, 0), (-.7, 1), (-.7, -1), (t, 1.0), (t, -1.0)): q.beam(top, T(e * l / 2, y * b * .8, sheer(e)), .035, .035, POLE, ends=False)
        if not stand: q.beam(T(.16 * l / 2, 0, sheer(.1) + 1), T(.16 * l / 2 + l * .22, 0, sheer(.1) + l * .19), .16, .16, st(0x8a5a30, .7))
    if cargo and L < 2:  # crates, bales and drums under tarpaulin
        for g in range(9 if L == 0 else 3):
            s = R.uniform(1.1, 2.3); u = R.uniform(-.10, .52) * l / 2; y = R.uniform(-.5, .5) * b; q.box(T(u, y, sheer(u * 2 / l) - dz), (s, R.uniform(1, 1.9), R.uniform(.7, 1.9)), a + R.uniform(-.2, .2), st(R.choice((0x3f6d94, 0xc9c2ae, 0x9c7a4a, 0x7f8f63, 0xb8b4aa, 0x5a5f63, 0xa8563a)), .85))
    q.beam(K[-1][0][0], T(l * .625, 0, sheer(1) + l * .035), .30, .55, band)  # stem post


def pavilion(q, c, a, zd, lx, ly, L, hall=2.7):
    """Abra station: timber deck on piles, hipped wooden roof on posts, rails and lamps. zd: deck above the water."""
    T = lambda x, y, z=0.0: (c[0] + rot((x, y), a)[0], c[1] + rot((x, y), a)[1], zd + z); timber = st(0x6e4a30, .8, 0, WOOD); post = st(0x54331f, .7, 0, WOOD); deck = st(0x8d7355, .85, 0, WOOD); roof = st(0x7a5238, .8, 0, WOOD)
    q.box(T(0, 0, -.35), (lx, ly, .35), a, deck, bottom=True)
    if L < 2:
        for x in np.arange(-lx / 2 + .4, lx / 2, 4.2):
            for y in (-ly / 2 + .1, ly / 2 - .1): q.box((*T(x, y)[:2], -2.0), (.42, .42, zd + 2.0 + (1.15 if L == 0 and y > 0 else 0)), a, st(0x2c2a28, .7))
    e = .9; hx, hy = lx * .36, ly * .36; z0, z1 = hall, hall + 1.0; z2 = z1 + 1.15; A = [(-hx - e, -hy - e), (hx + e, -hy - e), (hx + e, hy + e), (-hx - e, hy + e)]; B = [(-hx * .72, -.9), (hx * .72, -.9), (hx * .72, .9), (-hx * .72, .9)]
    for i in range(4):
        j = (i + 1) % 4; q.f([T(*A[i], z0), T(*A[j], z0), T(*B[j], z1), T(*B[i], z1)], roof, zd); q.f([T(*A[j], z0 - .02), T(*A[i], z0 - .02), T(*B[i], z1 - .05), T(*B[j], z1 - .05)], timber, zd)
        if L < 2: q.f([T(*A[i], z0 - .28), T(*A[j], z0 - .28), T(*A[j], z0), T(*A[i], z0)], timber, zd)
        C = [(x * 1.12, y * 1.35) for x, y in B]; q.f([T(*B[i], z1 + (.0)), T(*B[j], z1), T(*B[j], z1 + .45), T(*B[i], z1 + .45)], st(0x8a5a30, .5, 1, LAT) if L == 0 else timber, zd); q.f([T(*C[i], z1 + .42), T(*C[j], z1 + .42), T(hx * .62 * (1 if j in (1, 2) else -1), 0, z2), T(hx * .62 * (1 if i in (1, 2) else -1), 0, z2)], roof, zd)
    if L < 2:
        nx = max(2, round(2 * hx / 3.4))
        for g in range(nx + 1):
            for y in (-hy, hy):
                x = -hx + 2 * hx * g / nx; q.box(T(x, y), (.22, .22, z0 + .1), a, post)
                if L == 0:
                    if g < nx and y > 0: lantern(q, T(x + hx / nx, y, z0 - .75), a, 1, 0, z0 - .75)
                    for s in (-1, 1): q.beam(T(x, y, z0 - .75), T(x + s * .7, y, z0 - .05), .09, .11, post, ends=False)
    if L == 0:
        for y, x0, x1 in ((-ly / 2 + .15, -lx / 2, -1.6), (-ly / 2 + .15, 1.6, lx / 2)):  # rail on the land side
            for z in (.95, .55, .15): q.beam(T(x0, y, z), T(x1, y, z), .06, .06, BLACKM, ends=False)
            for x in np.arange(x0, x1 + .1, 1.4): q.beam(T(x, y, 0), T(x, y, 1.0), .07, .07, BLACKM, ends=False)
        for g in range(3): q.box(T(-hx + 1.6 + g * 2.6, -hy + .5, .0), (1.8, .45, .45), a, timber)


def arcade(q, path, half, eave, S, L, zg=lambda p: 0.0, step=4.4, lamps=True, blocked=()):
    """Timber roof over a lane: posts, tie beams, two boarded slopes and a raised pointed skylight with ribs. half: half width."""
    post, beam, board, light = S[:4]; P = [Vector(p) for p in path]; ln = [0]
    for a, b in zip(P, P[1:]): ln.append(ln[-1] + (b - a).length)
    def on(s):
        i = max(0, min(len(P) - 2, int(np.searchsorted(ln, s, side='right')) - 1)); t = (P[i + 1] - P[i]).normalized(); return P[i] + t * (s - ln[i]), t
    n = max(1, round(ln[-1] / (step if L < 2 else 22))); K = []; wide = (lambda s: float(np.interp(s, ln, half))) if hasattr(half, '__len__') else (lambda s: half)
    for i in range(n + 1):
        c, t = on(ln[-1] * i / n); lo = on(max(0, ln[-1] * i / n - .5))[1]; t = (t + lo).normalized(); K.append((c, t, Vector((-t.y, t.x)), zg(c), wide(ln[-1] * i / n)))
    X = lambda k, y, z: (*(k[0] + k[2] * y), k[3] + z); mean = sum(k[4] for k in K) / len(K); u, e1 = mean * .40, eave + mean * .34; arch = [(-u, e1 + .55), (-u * .62, e1 + .55 + u * .75), (0, e1 + .55 + u * 1.2), (u * .62, e1 + .55 + u * .75), (u, e1 + .55)]
    for g, (A, B) in enumerate(zip(K, K[1:])):
        for s in (-1, 1):
            F = [X(A, s * (A[4] + .35), eave - .1), X(B, s * (B[4] + .35), eave - .1), X(B, s * u, e1), X(A, s * u, e1)]; up = F if s < 0 else F[::-1]; l = (B[0] - A[0]).length; uv = [(0, 0), (l, 0), (l, 2.4), (0, 2.4)]; uv = uv if s < 0 else uv[::-1]
            q.f(up, board, uv=uv); q.f([(p[0], p[1], p[2] - .07) for p in up[::-1]], beam, uv=uv[::-1])
            if L < 2: F = [X(A, s * u, e1), X(B, s * u, e1), X(B, s * u, e1 + .55), X(A, s * u, e1 + .55)]; q.f(F if s < 0 else F[::-1], S[4]); q.f(F[::-1] if s < 0 else F, S[4]); q.beam(X(A, s * A[4], eave - .12), X(B, s * B[4], eave - .12), .16, .26, beam, ends=False)
        a = arch if L < 2 else [arch[0], arch[2], arch[4]]
        for (y0, z0), (y1, z1) in zip(a, a[1:]): F = [X(A, y0, z0), X(B, y0, z0), X(B, y1, z1), X(A, y1, z1)]; q.f(F, light); q.f([(p[0], p[1], p[2] - .05) for p in F[::-1]], light)
    if L == 2: return
    for g, k in enumerate(K):
        for s in (-1, 1):
            p = X(k, s * k[4], 0)
            if not any(inside(p, o) for o in blocked): q.box(X(k, s * k[4], -.6), (.24, .24, eave + .5), math.atan2(k[1].y, k[1].x), post); (q.box(X(k, s * k[4], -.6), (.42, .42, 1.45), math.atan2(k[1].y, k[1].x), post) if L == 0 else None)
            if L == 0: q.beam(X(k, s * k[4], eave - 1.1), X(k, s * (k[4] - 1.0), eave - .2), .10, .14, beam, ends=False)
        q.beam(X(k, -k[4] - .3, eave - .02), X(k, k[4] + .3, eave - .02), .16, .24, beam)
        if L == 0:
            q.beam(X(k, -u, e1 + .08), X(k, u, e1 + .08), .12, .18, beam, ends=False)
            for (y0, z0), (y1, z1) in zip(arch, arch[1:]): q.beam(X(k, y0, z0 - .06), X(k, y1, z1 - .06), .13, .15, beam, ends=False)
            for y0, (y1, z1) in ((-.12, arch[1]), (0, arch[2]), (.12, arch[3])): q.beam(X(k, y0, e1 + .1), X(k, y1, z1 - .08), .08, .10, beam, ends=False)
            if lamps and g % 2 == 0: q.beam(X(k, 0, e1), X(k, 0, e1 - .5), .04, .04, BLACKM, ends=False); lantern(q, X(k, 0, e1 - 1.25), 0, 1.35, 0, e1 - 1.25)
    return K


# ---------------------------------------------------------------- lanes between houses
def shades(q, F, keys, base, R, most, lo=2.4, hi=5.2, cols=(0xe9e0cc, 0xdccfb2, 0xc9b48e), lamps=True):
    """Canvas over the lanes: hung between two outer walls that face each other."""
    out = [[F(p) for p in b['p']] for k in keys for b in FT[k]['b']]; first = len(FT[keys[0]]['b']); zs = [b['z'][1] - base for k in keys for b in FT[k]['b']]; done = []
    for i, P in enumerate(out[:first]):
        for a, b in zip(P, P[1:] + P[:1]):
            w = W(a, b, zs[i])
            for u in np.arange(2.4, w.l - 2.2, 5.6):
                o = w.pt(u, 0, .05); hit = None
                for d in np.arange(.6, hi, .2):
                    p = w.pt(u, 0, d)[:2]; h = [j for j, O in enumerate(out) if math.dist(centre(O), p) < 60 and inside(p, O)]
                    if h: hit = (d, h[0]); break
                if not hit or hit[0] < lo or hit[1] == i or any(math.dist(o[:2], e) < 5 for e in done) or len(done) >= most: continue
                if not (inside(w.pt(u - 1.6, 0, hit[0] + .5)[:2], out[hit[1]]) and inside(w.pt(u + 1.6, 0, hit[0] + .5)[:2], out[hit[1]])): continue
                done.append(o[:2]); d = hit[0]; z = 3.55 + R.random() * .5; s = st(R.choice(cols), .9); g = 4; dip = lambda t: z - .55 * 4 * t * (1 - t)
                for k in range(g): t0, t1 = k / g, (k + 1) / g; T = [w.pt(u - 1.7, dip(t0), d * t0), w.pt(u + 1.7, dip(t0), d * t0), w.pt(u + 1.7, dip(t1), d * t1), w.pt(u - 1.7, dip(t1), d * t1)]; q.f(T, s); q.f([(x, y, c - .02) for x, y, c in T[::-1]], s)
                if lamps: lantern(q, w.pt(u + 2.3, 2.6, .30), w.ang, 1, .28, 2.6)
    return done




# ---------------------------------------------------------------- Al Fahidi
SAND, PINK, WHITE_, CORAL = palette(0xd9c4a2, 0xe4d3b4), palette(0xd4b291, 0xe0c4a4), palette(0xe6dfd0, 0xf0ebdf), palette(0xcdb28c, 0xdcc6a2, 0x4d3222)
for p_ in (SAND, PINK, WHITE_, CORAL): p_['awn'] = [0xd8caa8, 0xb9a27c, 0x8c3b2c]
FAH = [SAND, PINK, WHITE_, CORAL]
def fahidi(b, A, r):
    s = dict(pal=r.choice((0, 0, 1, 1, 1, 3)), h=7.7 + r.random() * .7 if A > 170 or r.random() < .45 else 4.3 + r.random() * .4, tpl=1 if A > 150 and r.random() < .7 else 0, para=r.choice((0, 1, 1, 2)) if A > 90 else 0, tower=1 if A > 190 else 0, ts=3.1 + r.random() * .9, th=5.4 + r.random() * 1.1)
    if A > 620: s['tower'] = 2
    if r.random() < .25: s['tpal'] = 2
    return s
def farooq(q, P, zg, L):
    """The small white mosque of the quarter: arcade, ribbed dome, slim minaret."""
    import random
    S = WHITE_; r = random.Random(3); house(q, P, [], zg, 5.4, S, L, r, 1, (), True, None, 1, 2, None, False); m = q.m; n = (28, 14, 8)[L]; c = centre(P); wh = st(0xf1ede2, .85, 0, PL)
    R = []; k = (9, 5, 3)[L]
    for i in range(k + 1):
        t = pi / 2 * i / k; R.append([(c[0] + 5.0 * cos(t) * (1 + (.035 if j % 2 else -.02) * (L == 0)) * cos(2 * pi * j / n) + .001 * cos(j), c[1] + 5.0 * cos(t) * (1 + (.035 if j % 2 else -.02) * (L == 0)) * sin(2 * pi * j / n) + .001 * sin(j), zg + 7.6 + 5.4 * sin(t)) for j in range(n)])
    ngon(m, c, [(5.5, zg + 5.2), (5.5, zg + 7.3), (5.75, zg + 7.35), (5.75, zg + 7.6), (5.0, zg + 7.6)], n, wh, angle=40); skin(m, R, wh, angle=25)
    if L == 0:
        for j in range(12): a = 2 * pi * j / 12; w = W((c[0] + 5.53 * cos(a) + .5 * sin(a), c[1] + 5.53 * sin(a) - .5 * cos(a)), (c[0] + 5.53 * cos(a) - .5 * sin(a), c[1] + 5.53 * sin(a) + .5 * cos(a)), zg); w.quad(q, .15, .85, 5.75, 6.95, .04, S['win'])
    bar(m, (*c, zg + 12.9), (*c, zg + 14.6), .05, st(0xb58a3a, .35, .8), 5)
    a = min(P, key=lambda p: p[0] * .3 + p[1]) if 0 else P[0]; t = (c[0] + (a[0] - c[0]) * .82, c[1] + (a[1] - c[1]) * .82); s = (16, 10, 6)[L]
    ngon(m, t, [(1.55, zg + 4), (1.55, zg + 8.2), (1.25, zg + 8.7), (1.15, zg + 17.2), (1.9, zg + 18.2), (1.95, zg + 18.3), (1.95, zg + 19.2), (1.8, zg + 19.2), (1.8, zg + 18.35), (.95, zg + 18.35), (.95, zg + 21.8), (1.25, zg + 22.0), (1.25, zg + 22.25), (.95, zg + 22.3), (.8, zg + 23.2), (.35, zg + 24.0), (.04, zg + 24.7)] if L < 2 else [(1.55, zg + 4), (1.15, zg + 17.5), (1.9, zg + 18.3), (.95, zg + 19.2), (.95, zg + 22), (.04, zg + 24.7)], s, wh, angle=30)
    if L == 0:
        for j in range(8): b = 2 * pi * j / 8; p = (t[0] + .97 * cos(b), t[1] + .97 * sin(b)); q.box((*p, zg + 18.9), (.05, .5, 1.9), b, st(0x3a2d20, .8, 1, PL))
    bar(m, (*t, zg + 24.6), (*t, zg + 25.7), .04, st(0xb58a3a, .35, .8), 5)


FAHIDI = ('al_fahidi_mosque', 'al_fahidi_west', 'al_fahidi_south', 'al_fahidi_north', 'al_fahidi_mid', 'al_fahidi_gate', 'coffee_museum')
def fahidi_part(key, seed):
    def f(m, L, F):
        import random
        q = Q(m); R = random.Random(seed); quarter(key, L, q, F, FAH, lambda b, A, r: None if b['i'] == 18594 else fahidi(b, A, r), R)
        if key == 'al_fahidi_mosque': b = next(b for b in FT[key]['b'] if b['i'] == 18594); farooq(q, [F(p) for p in b['p']], b['z'][1] - F.base, L)
        if L == 0: shades(q, F, (key, *FAHIDI[FAHIDI.index(key) + 1:]), F.base + .15, R, 7)
        q.flush()
    return f
al_fahidi_mosque = fahidi_part('al_fahidi_mosque', 27)
def coffee_museum(m, L, F):
    """A courtyard house of the quarter with the sign of the museum and a big coffee pot at the door."""
    import random
    q = Q(m); b = FT['coffee_museum']['b'][0]; P = [F(p) for p in b['p']]; zg = b['z'][1] - F.base; r = random.Random(5); S = PINK; H = b['h'] and [[F(p) for p in h] for h in b['h']] or court(P)
    if not H: c = centre(P); a = math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]); H = [[(c[0] + rot(p, a)[0], c[1] + rot(p, a)[1]) for p in ((-3, -3), (3, -3), (3, 3), (-3, 3))]]
    house(q, P, H, zg, 7.9, S, L, r, 1, (), True, None, 1, 1, [F((40, 2060))]); t = tower_spot(P, H, 3.5, r)
    if t: barjeel(q, t[0], t[1], zg + 7.9, 3.5, 5.8, S, L, 3, zg)
    P = P if area(P) > 0 else P[::-1]; w = min((W(a, c, zg) for a, c in zip(P, P[1:] + P[:1])), key=lambda w: math.dist(w.pt(w.l / 2, 0)[:2], F((40, 2060))) - (3 if w.l > 6 else 0))
    if L < 2: q.box((*w.pt(w.l / 2, 0, .05)[:2], zg + 3.45), (5.4, .12, .85), w.ang, st(0x3b2415, .6, 0, WOOD), bottom=True)
    if L == 0:
        text(q, 'COFFEE MUSEUM', w.pt(w.l / 2, 3.68, .10), w.ang, .42, st(0xf3e3c0, .5, 0, 11)); c = w.pt(w.l / 2 + 2.3, 0, .8); br = st(0xb98a3c, .32, .85)
        m.add(lathe([(.02, c[2]), (.40, c[2]), (.42, c[2] + .1), (.30, c[2] + .5), (.16, c[2] + .82), (.20, c[2] + 1.0), (.21, c[2] + 1.05), (.10, c[2] + 1.25), (.03, c[2] + 1.4), (.05, c[2] + 1.5), (.01, c[2] + 1.56)], 16, c[:2], False, False), br, angle=40, solid=False)
        d = w.t; m.add(tube([(c[0] + d.x * .28, c[1] + d.y * .28, c[2] + .62), (c[0] + d.x * .62, c[1] + d.y * .62, c[2] + .98), (c[0] + d.x * .80, c[1] + d.y * .80, c[2] + .90)], [.09, .06, .02], 6, True, True), br, angle=60); m.add(tube([(c[0] - d.x * .18, c[1] - d.y * .18, c[2] + .95), (c[0] - d.x * .55, c[1] - d.y * .55, c[2] + .85), (c[0] - d.x * .34, c[1] - d.y * .34, c[2] + .35)], [.04, .04, .04], 6), br, angle=60)
    q.flush()


# ---------------------------------------------------------------- Al Fahidi Fort
def fort(m, L, F):
    """Coral stone walls around a courtyard, one big round tower, one on a cone, one square; dhow and cannons on the forecourt."""
    import random
    q = Q(m); b = FT['al_fahidi_fort']['b'][0]; g = b['z'][1] - F.base; R = random.Random(4); sto, pla, cap = st(0xb9a078, .95, 0, STONE), st(0xcdb792, .95, 0, PL), st(0xd8c6a4, .95); S = palette(0xc8b189, 0xd8c6a4, 0x4a3222); n = (36, 18, 8)[L]
    P = [F(p) for p in ((-289.4, 2032.8), (-260.6, 2043.0), (-268.4, 2077.0), (-304.3, 2066.5), (-295.6, 2031.0))]; H = [F(p) for p in ((-286.6, 2040.2), (-268.0, 2046.4), (-273.6, 2069.6), (-295.6, 2063.2))]; h = 6.2
    if L == 2:
        for a, c in zip(P, P[1:] + P[:1]): q.f([(*a, g - 1), (*c, g - 1), (*c, g + h), (*a, g + h)], sto, g)
        q.poly(P, g + h, cap)
    else:
        q.poly(P, g + h - .9, cap, [H]); I = off(P, -.75); HO = off(H, .0)
        for i, (a, c) in enumerate(zip(P, P[1:] + P[:1])):
            w = W(a, c, g); cols = []
            if i == 0: cols = [(w.l / 2 - 1.5, w.l / 2 + 1.5, [op(.0, 3.5, S['door'], .7)])]
            wall(q, w, -1, h, cols, sto, L); j = (i + 1) % len(P); q.f([(*I[j], g + h - .9), (*I[i], g + h - .9), (*I[i], g + h), (*I[j], g + h)], pla, g); q.f([(*a, g + h), (*c, g + h), (*I[j], g + h), (*I[i], g + h)], cap, g)
            if L == 0: merlons(q, a, c, g + h, 1.25, .85, .95, .5, sto, g, 1); [spout(q, w, u, h - 1.1, 1.1) for u in np.arange(3, w.l - 2, 4.6)]; [w.quad(q, u - .11, u + .11, 3.7, 4.5, .015, st(0x1d1712, .95)) for u in np.arange(2.2, w.l - 1.5, 3.4) if not cols or abs(u - w.l / 2) > 2.4]
            if i == 0 and L == 0:  # gate: timber frame, lintel, sign
                wd = S['wood']; [q.box(w.pt(w.l / 2 + s * 1.75, -.4, .12), (.5, .34, 4.6), w.ang, wd, g) for s in (-1, 1)]; q.box(w.pt(w.l / 2, 3.55, .14), (4.4, .42, .55), w.ang, wd, g, True); q.box(w.pt(w.l / 2, 4.35, .10), (6.2, .14, .82), w.ang, st(0x33231a, .7, 0, WOOD), g, True)
                text(q, 'AL FAHIDI FORT', w.pt(w.l / 2, 4.55, .18), w.ang, .48, st(0xf1dfb8, .5, 0, 11)); [lantern(q, w.pt(w.l / 2 + s * 2.4, 2.4, .30), w.ang, 1.5, .25, 2.4) for s in (-1, 1)]
        C = H if area(H) < 0 else H[::-1]
        for a, c in zip(C, C[1:] + C[:1]): w = W(a, c, g); k = max(1, int(w.l // 3.4)); bw = w.l / k; wall(q, w, -1, h - .9, [((j + .5) * bw - 1.05, (j + .5) * bw + 1.05, [op(0, 3.2, st(0x3b3026, .9, 0, PL), .9, 1)]) for j in range(k)], pla, L)
        if L == 0:  # palm frond hut in the courtyard
            c = centre(H); q.box((*c, g), (4.6, 3.4, 2.3), DEG(20), st(0x9a7b4c, .95, 0, WOOD), g); A = [(c[0] + rot(p, DEG(20))[0], c[1] + rot(p, DEG(20))[1]) for p in ((-2.6, -2), (2.6, -2), (2.6, 2), (-2.6, 2))]; ri = [(c[0] + rot((s * 2.4, 0), DEG(20))[0], c[1] + rot((s * 2.4, 0), DEG(20))[1], g + 3.5) for s in (-1, 1)]; th = st(0x8a6b3e, .95); q.f([(*A[0], g + 2.2), (*A[1], g + 2.2), ri[1], ri[0]], th); q.f([(*A[2], g + 2.2), (*A[3], g + 2.2), ri[0], ri[1]], th); q.f([(*A[1], g + 2.2), (*A[2], g + 2.2), ri[1]], th); q.f([(*A[3], g + 2.2), (*A[0], g + 2.2), ri[0]], th)
    def crown(c, r, z, h=1.0):
        if L: return
        k = max(8, round(2 * pi * r / 1.35))
        for j in range(k): a0, a1 = 2 * pi * (j - .32) / k, 2 * pi * (j + .32) / k; merlons(q, (c[0] + r * cos(a0), c[1] + r * sin(a0)), (c[0] + r * cos(a1), c[1] + r * sin(a1)), z, 9, 2 * r * sin(pi * .32 / k), h, .42, sto, g, 1)
    # north east: the big drum, two steps
    c = F((-266.1, 2076.2)); ngon(m, c, [(5.35, g - 1), (5.2, g + 3.2), (5.0, g + 3.25), (4.75, g + 8.3)] if L < 2 else [(5.3, g - 1), (4.8, g + 8.3)], n, sto, angle=50, cap=cap); ngon(m, c, [(4.75, g + 8.3), (4.65, g + 9.4), (4.2, g + 9.4), (4.2, g + 8.6)], n, pla, angle=30, cap=cap); crown(c, 4.65, g + 9.4)
    ngon(m, c, [(2.7, g + 8.4), (2.6, g + 11.6), (2.25, g + 11.6), (2.25, g + 11.0)], n, sto, angle=30, cap=cap); crown(c, 2.6, g + 11.6, .85)
    # south west: slim tower on a cone, roof on posts, flag
    c = F((-292.6, 2030.9)); ngon(m, c, [(4.3, g - 1), (3.9, g + .8), (2.75, g + 5.4), (2.65, g + 5.6)], n, pla, angle=50); ngon(m, c, [(2.6, g + 5.6), (2.4, g + 11.2), (2.55, g + 11.3), (2.55, g + 11.5), (2.4, g + 11.5), (2.35, g + 12.2), (2.0, g + 12.2), (2.0, g + 11.4)], n, sto, angle=30, cap=cap); crown(c, 2.35, g + 12.2, .75)
    if L < 2:
        for a in range(4): t = pi / 4 + a * pi / 2; q.beam((c[0] + 1.5 * cos(t), c[1] + 1.5 * sin(t), g + 11.4), (c[0] + 1.5 * cos(t), c[1] + 1.5 * sin(t), g + 14.0), .13, .13, POLE)
    m.add(lathe([(2.75, g + 13.7), (2.8, g + 13.85), (1.5, g + 14.6), (.05, g + 15.1)], (14, 8, 5)[L], c, False, False), st(0x8a6b3e, .95), angle=50, solid=False)
    # north west: square tower
    c = F((-301.4, 2063.8)); a = math.atan2(P[3][1] - P[2][1], P[3][0] - P[2][0]); q.box((*c, g - 1), (6.4, 6.4, 9.8), a, sto, g)
    if L < 2:
        K = [(c[0] + rot(p, a)[0], c[1] + rot(p, a)[1]) for p in ((-3.2, -3.2), (3.2, -3.2), (3.2, 3.2), (-3.2, 3.2))]
        for x, y in zip(K, K[1:] + K[:1]):
            w = W(x, y, g); w.quad(q, 0, 6.4, 7.0, 7.25, .10, cap)
            if L == 0: merlons(q, x, y, g + 8.8, 1.25, .85, .95, .45, sto, g, 1); [w.quad(q, u - .1, u + .1, 5.2, 6.0, .015, st(0x1d1712, .95)) for u in (1.4, 3.2, 5.0)]
    # forecourt over the underground halls: low coral wall, steps, dhow on a cradle, two cannons, flag poles
    Y = [F(p) for p in ((-262.6, 2028.6), (-299.2, 2018.6), (-290.0, 1984.6), (-286.2, 1977.4), (-281.0, 1975.0), (-256.4, 1981.2), (-261.2, 1994.6), (-258.0, 1996.4))]; Y = Y if area(Y) > 0 else Y[::-1]; z = g + .35; pave = st(0xbfae8c, .9, 0, 0)
    for a, c in zip(Y, Y[1:] + Y[:1]): q.f([(*a, g - 1.2), (*c, g - 1.2), (*c, z), (*a, z)], sto, g)
    q.poly(Y, z, pave)
    if L < 2:
        for a, c in zip(Y, Y[1:] + Y[:1]):
            w = W(a, c, z); gate_ = math.dist(w.pt(w.l / 2, 0)[:2], centre(P)) < 34 and w.l > 25
            for u0, u1 in (((0, w.l / 2 - 5), (w.l / 2 + 5, w.l)) if gate_ else ((0, w.l),)):
                if u1 - u0 > .5: e = w.pt((u0 + u1) / 2, 0, -.25); q.box(e, (u1 - u0, .42, .75), w.ang, sto, z); q.box((e[0], e[1], z + .75), (u1 - u0 + .1, .56, .12), w.ang, cap, z)
                if L == 0:
                    for u in np.arange(u0 + .3, u1, 4.2): e = w.pt(u, 0, -.25); q.box(e, (.6, .6, 1.25), w.ang, pla, z); (lantern(q, (e[0], e[1], z + 1.25), w.ang, 1.4, 0, 1.25) if int(u / 4.2) % 2 == 0 else None)
    c = F((-279.5, 1999.5)); a = DEG(200) - F.a; q.box((*c, z), (17, 4.4, .55), a, pla, z)
    if L == 0: [q.box((c[0] + rot((u, s * 1.5), a)[0], c[1] + rot((u, s * 1.5), a)[1], z + .5), (.3, .5, 1.5), a, POLE) for u in (-6, -2, 2, 6) for s in (-1, 1)]
    dhow(q, c, a, 23, (st(0x7d6044, .8, 0, WOOD), st(0x5a4330, .8), (st(0x86684a, .8), st(0x66503a, .8)), st(0x9a7f5c, .85, 0, WOOD)), L, R, z + 1.75, False, True)
    if L < 2:
        w = W(P[0], P[1], g)
        for s in (-1, 1):
            c = w.pt(w.l / 2 + s * 4.6, .0, 2.0); d = w.n; iron = st(0x25282a, .5, .6); q.box((c[0], c[1], c[2]), (.7, 1.5, .55), w.ang, S['wood']); m.add(cyl((c[0] - d.x * .8, c[1] - d.y * .8, c[2] + .72), (c[0] + d.x * 1.3, c[1] + d.y * 1.3, c[2] + 1.0), .24, .15, 10 if L == 0 else 5), iron, angle=50, solid=False)
            if L == 0:
                for v in (-.4, .4):
                    for o in (-.45, .45): p = (c[0] + d.x * v + w.t.x * o, c[1] + d.y * v + w.t.y * o, c[2] + .3); m.add(cyl(p, (p[0] + w.t.x * .1 * (1 if o > 0 else -1), p[1] + w.t.y * .1 * (1 if o > 0 else -1), p[2]), .32, .32, 12), st(0x3a2618, .75), angle=50, solid=False)
        for p in FLAGS['al_fahidi_fort']: x = F(p[:2]); bar(m, (*x, g + p[2]), (*x, g + p[2] + p[3]), .07, st(0xe4e2dc, .4, .3), 6, .045, True)
    q.flush()


# ---------------------------------------------------------------- the creek
WATER = 0.6  # height of the water in the map
def abra(q, c, a, L, z, k=0):
    """Wooden passenger ferry, 10.4 m: open double ended hull, one long bench box in the middle, canopy on posts."""
    T = lambda x, y, zz=0.0: (c[0] + rot((x, y), a)[0], c[1] + rot((x, y), a)[1], z + zz); hull, rail, bench, top = st(0x4a3020, .7, 0, WOOD), st(0x7b5433, .7), st((0x8c2f22, 0x2f5f8a, 0x3a6d4c)[k % 3], .7), st((0xe8e4d8, 0xb8352a, 0xe8e4d8)[k % 3], .8); n = (9, 5, 3)[L]; S = []
    for i in range(n): t = -1 + 2 * i / (n - 1); w = 1.45 * (1 - abs(t) ** 2.6 * .93); up = .75 + .75 * abs(t) ** 2.4; x = t * 5.2; S.append([T(x * .86, 0, -.35), T(x * .95, w * .8, .1), T(x, w, up), T(x * .95, -w * .8, .1), T(x, -w, up)])
    for A, B in zip(S, S[1:]):
        for F in ([B[0], A[0], A[1], B[1]], [B[1], A[1], A[2], B[2]], [A[0], B[0], B[3], A[3]], [A[3], B[3], B[4], A[4]]): q.f(F, hull)
        l = lambda p: (p[0], p[1], p[2] - .12); q.f([l(A[4]), l(B[4]), l(B[2]), l(A[2])], rail)
        if L == 0: q.beam(A[2], B[2], .12, .10, rail, ends=False); q.beam(A[4], B[4], .12, .10, rail, ends=False)
    if L < 2:
        q.box(T(0, 0, .62), (5.6, 1.0, .55), a, bench); q.box(T(-.9, 0, 1.17), (1.5, .7, .35), a, rail)
        for x in (-2.9, -1.0, 1.0, 2.9) if L == 0 else (-2.9, 2.9):
            for y in (-.95, .95): q.beam(T(x, y, .6), T(x, y, 2.55), .07, .07, rail, ends=False)
        if L == 0: q.box(T(3.6, .0, .66), (.7, .5, .7), a, rail); m = q.m; m.add(tube([(*T(-2.95, .3 * cos(j * pi / 4), 1.7 + .3 * sin(j * pi / 4)),) for j in range(9)], [.07] * 9, 5, False, False), st(0xe0552a, .6), angle=60, solid=False)
    A = [T(x, y, 2.55 + (0 if abs(y) > 1 else .28)) for x, y in ((-3.4, -1.25), (3.4, -1.25), (3.4, 0), (3.4, 1.25), (-3.4, 1.25), (-3.4, 0))]
    for F in ([A[0], A[1], A[2], A[5]], [A[5], A[2], A[3], A[4]]): q.f(F, top); q.f([(x, y, h - .05) for x, y, h in F[::-1]], rail)
    if L == 0:
        for i, j in ((0, 1), (3, 4)): q.f([(A[i][0], A[i][1], A[i][2] - .22), (A[j][0], A[j][1], A[j][2] - .22), A[j], A[i]], top); q.f([A[i], A[j], (A[j][0], A[j][1], A[j][2] - .22), (A[i][0], A[i][1], A[i][2] - .22)], top)
        lantern(q, T(0, 0, 2.05), a, .8)


def abra_station(m, L, F, shore, name, boats=5, ar=None):
    """Quay deck with a timber pavilion, stairs down to a floating pontoon and moored abras. x along the bank, y over the water."""
    import random
    q = Q(m); R = random.Random(len(name)); z = shore; lx = 26 if boats > 4 else 20; pavilion(q, (0, 6.4), 0, z, lx, 11, L); deck, dark, wall_ = st(0x8d7355, .85, 0, WOOD), st(0x2c2a28, .7), st(0xb8ab92, .95, 0, STONE); po = WATER + .55
    w = W((lx / 2 + 14, .15), (-lx / 2 - 14, .15), 0); w.quad(q, 0, w.l, -1.5, z - .05, 0, wall_); q.box((0, -.2, z - .35), (w.l, .9, .37), 0, st(0xcfc4ac, .9))  # quay wall and coping
    q.box((0, 15.4, po - .5), (lx + 12, 4.0, .5), 0, deck)
    if L < 2:
        for x in np.arange(-lx / 2 - 5, lx / 2 + 5.1, (lx + 10) / 4): q.box((x, 17.6, -2), (.4, .4, z + 3.0), 0, dark); q.box((x, 17.6, z + 1.0), (.5, .5, .1), 0, st(0xe9e4d8, .6))
        n = max(4, round((z - po) / .19)) if L == 0 else 4
        for s in (-1, 1):  # stairs along the front of the deck
            for i in range(n): h0 = z - (i + 1) * (z - po) / (n + 1); q.box((s * (lx / 2 - 1 - i * (5.2 / n) - 2.6 / n), 12.7, h0 - .12), (5.2 / n + .03, 1.7, .12), 0, deck, bottom=True)
            if L == 0:
                for y in (11.9, 13.5): q.beam((s * (lx / 2 - 1), y, z + 1.0), (s * (lx / 2 - 6.2), y, po + 1.05), .07, .07, dark, ends=False); [q.beam((s * (lx / 2 - 1 - 5.2 * t), y, z + (po - z) * t), (s * (lx / 2 - 1 - 5.2 * t), y, z + (po - z) * t + 1.0), .06, .06, dark, ends=False) for t in (0, .33, .67, 1)]
    # name board on the land side
    if L < 2:
        q.box((0, -.4 + 1.6, z + 3.0), (7.6, .16, 1.15), 0, st(0x23424c, .5), bottom=True)
        for x in (-3.5, 3.5): q.box((x, 1.2, z - .2), (.18, .18, 3.4), 0, dark)
    if L == 0: text(q, name.upper(), (0, 1.12, z + 3.30), 0, .42, st(0xf4efe2, .5, 0, 11)); arabic(q, ar or 'station', (0, 1.12, z + 3.76), 0, .34, st(0xf4efe2, .5, 0, 11))
    for i in range(boats): x = (i - (boats - 1) / 2) * 4.3; abra(q, (x + R.uniform(-.2, .2), 23.4 + R.uniform(-.4, .4)), DEG(90) + R.uniform(-.05, .05), L if L else (0 if i % 2 == 0 or boats < 5 else 1), WATER + .05, i + len(name))
    q.flush()


# Arabic lettering: joined forms, right to left, set by hand for the few words needed here
AR = dict(station='\uFEE3\uFEA4\uFEC4\uFE94 \uFEFB\uFECC\uFE92\uFEAE\uFE93', dubai='\uFEA9\uFE91\uFEF2', gold='\uFEE3\uFEAA\uFEF3\uFEE8\uFE94 \uFE8D\uFEDF\uFEAC\uFEEB\uFE90', souk='\uFEB3\uFEEE\uFED5')
def shaped(t):
    """Plain Arabic text in joined letter forms, from the tables of Unicode."""
    import unicodedata; T = {}
    for c in range(0xFE80, 0xFEFD): d = unicodedata.decomposition(chr(c)).split(); T[(''.join(chr(int(x, 16)) for x in d[1:]), d[0][1:-1])] = chr(c)
    o = ''; t = t.replace('\u0644\u0627', '\u0644\u0627|') ; k = 0; U = []
    while k < len(t):
        if t[k:k + 2] == '\u0644\u0627': U.append(t[k:k + 2]); k += 3
        else: U.append(t[k]); k += 1
    left = lambda u: (u, 'initial') in T; right = lambda u: (u, 'final') in T
    for i, u in enumerate(U): a = i > 0 and left(U[i - 1]) and right(u); b = left(u) and i + 1 < len(U) and right(U[i + 1]); o += T.get((u, 'medial' if a and b else 'final' if a else 'initial' if b else 'isolated'), u)
    return o
def arabic(q, key, at_, ang, h, style):
    p = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    if not os.path.exists(p): return
    text(q, ' '.join(w[::-1] for w in (AR[key] if key in AR else shaped(key)).split(' ')[::-1]), at_, ang, h, style, font=bpy.data.fonts.load(p, check_existing=True))


def st_bur(m, L, F): abra_station(m, L, F, 5.1 - F.base, 'Bur Dubai Abra Station', 6)
def st_old(m, L, F): abra_station(m, L, F, 5.2 - F.base, 'Dubai Old Souk', 4)
def st_deira(m, L, F): abra_station(m, L, F, 4.35 - F.base, 'Deira Old Souk', 6)
def st_sabkha(m, L, F): abra_station(m, L, F, 4.8 - F.base, 'Al Sabkha', 4)


def dhow_wharf(m, L, F):
    """The trading dhows along Baniyas Road, side by side, with cargo waiting on the quay."""
    import random
    q = Q(m); R = random.Random(12); wood = ((0x7a5c42, 0x4a3828), (0x86684a, 0x2f5a78), (0x6b523c, 0x54402e), (0x8c7150, 0x35604a)); cab = ((0xe6e2d6, 0xdcd8cc), (0xcfe0e4, 0xe8e6de), (0xd9c79c, 0xe6e2d6))
    for i, (x, y, a, z, l, row) in enumerate(FT['souk']['wharf']):
        if row and L == 2: continue
        c = F((x, y)); h, b = wood[i % 4]; k = cab[i % 3]; lod = L if row == 0 else min(2, L + (1 if L == 0 else 0)); dhow(q, c, DEG(a) - F.a + (pi if i % 3 == 0 else 0), l, (st(h, .75, 0, WOOD), st(b, .7), (st(k[0], .7), st(k[1], .7)), st(0x9a7a52, .85, 0, WOOD)), lod, R, WATER)
        if row or L == 2: continue
        for g in range(8 if L == 0 else 3):  # cargo on the quay
            u = R.uniform(-.42, .42) * l; d = l * .135 + 1.4 + R.uniform(1.0, 3.6); p = rot((u, -d), DEG(a)); s = (R.uniform(1, 2.6), R.uniform(1, 1.8), R.uniform(.8, 2.2)); col = R.choice((0x3f6d94, 0xc9c2ae, 0x9c7a4a, 0xb08a58, 0xb8b4aa, 0x5a5f63, 0xa8563a, 0xd8d4c8)); f = F((x + p[0], y + p[1])); q.box((*f, z - F.base - .05), s, DEG(a) - F.a + R.uniform(-.15, .15), st(col, .85))
    q.flush()


# ---------------------------------------------------------------- souks
GOODS = dict(gold=[her('gold'), her('gold', mirror=True)], perfume=[her('perfume'), her('perfume', mirror=True)], spice=[her('spice'), her('dates'), her('spice', mirror=True)], tourist=[her('cloth'), her('cloth', mirror=True), her('plates'), her('lamps'), her('brass'), her('dates'), her('spice')])
def fronts(q, key, F, L, goods, frame, signs, names, awn=(), most=999, top=4.2, sel=lambda r: True):
    """Shop fronts, 28 cm deep, on the walls of map buildings along a lane. names: (English, Arabic), all of them invented."""
    ink, trim, pane, bag = st(0xffe2a0, .4, 0, 11), st(0xb08a3c, .35, .8), st(0xffffff, .1, 0, ROOM), list(names)
    import random
    R = random.Random(9)
    for w_ in [r for r in FT['souk'][key]['walls'] if not r['own'] and not r.get('road') and sel(r)][:most]:
        a, b = F(w_['a']), F(w_['b']); w = W(a, b, w_['z'] - F.base); n = max(1, round(w.l / 4.0)); bw = w.l / n; g = R.choice(goods); sg = R.choice(signs)
        if L == 2: w.quad(q, 0, w.l, .3, 3, .28, g); w.quad(q, 0, w.l, 3, top, .28, sg); continue
        if L == 1: w.quad(q, 0, w.l, -.8, .4, .28, frame); w.quad(q, 0, w.l, .4, 3, .28, g); w.quad(q, 0, w.l, 3, top, .28, sg); continue
        for j in range(n):
            u0, u1 = j * bw, (j + 1) * bw; g = R.choice(goods); sg = R.choice(signs); door = (u0 + bw * .36, u0 + bw * .64); f = W(w.pt(0, 0, .28)[:2], w.pt(w.l, 0, .28)[:2], w.zg)
            for x0, x1, z0, z1, s_, d in ((u0 + .16, door[0], .42, 2.95, g, -.13), (door[1], u1 - .16, .42, 2.95, g, -.13), (door[0] + .08, door[1] - .08, 0.0, 2.6, pane, -.14)): f.quad(q, x0, x1, z0, z1, d, s_)
            for x, s_ in ((door[0] + .08, 1), (door[1] - .08, -1)): P = [f.pt(x, 0), f.pt(x, 0, -.14), f.pt(x, 2.6, -.14), f.pt(x, 2.6)]; q.f(P if s_ > 0 else P[::-1], frame)
            q.beam(f.pt(door[1] - .2, .75, -.08), f.pt(door[1] - .2, 1.75, -.08), .035, .035, trim)
            f.quad(q, u0, u1, 2.95, 3.12, 0, frame); f.quad(q, u0, u1, 3.12, top, 0, sg)
            for x0, x1, z0, z1 in ((u0, u0 + .16, -.8, 2.95), (u1 - .16, u1, -.8, 2.95), (u0 + .16, door[0], -.8, .42), (door[1], u1 - .16, -.8, .42), (door[0], door[0] + .08, 0, 2.95), (door[1] - .08, door[1], 0, 2.95), (door[0], door[1], 2.6, 2.95), (door[0], door[1], -.8, 0)): f.quad(q, x0, x1, z0, z1, 0, frame)
            for x, s_ in ((u0 + .16, 1), (door[0], -1), (door[1], 1), (u1 - .16, -1)): P = [f.pt(x, .42), f.pt(x, .42, -.13), f.pt(x, 2.95, -.13), f.pt(x, 2.95)]; q.f(P if s_ > 0 else P[::-1], frame)
            q.f([f.pt(u0, .42, -.13), f.pt(u0, .42), f.pt(u1, .42), f.pt(u1, .42, -.13)], frame); q.f([f.pt(u0, 2.95, -.13), f.pt(u0, 2.95), f.pt(u1, 2.95), f.pt(u1, 2.95, -.13)][::-1], frame); q.f([f.pt(door[0], 2.6, -.14), f.pt(door[0], 2.6), f.pt(door[1], 2.6), f.pt(door[1], 2.6, -.14)][::-1], frame); q.f([f.pt(u0, top), f.pt(u1, top), f.pt(u1, top, -.28), f.pt(u0, top, -.28)], frame)
            for z in (3.12, top - .06): f.quad(q, u0 + .04, u1 - .04, z, z + .06, .015, trim)
            if names and bw > 2.6 and R.random() < .88:
                if not bag: bag = list(names)
                en, ar = bag.pop(R.randrange(len(bag))); h = min(.27, (bw - .5) / (len(en) * .82)); text(q, en, f.pt((u0 + u1) / 2, 3.27), w.ang, h, ink, .03); arabic(q, ar, f.pt((u0 + u1) / 2, 3.74), w.ang, .27, ink)
            if awn and R.random() < .5: awning(q, f, u0 + .1, u1 - .1, 3.14, 1.0, R.choice(awn))
        for u, s_ in ((0, 1), (w.l, -1)): P = [w.pt(u, -.8, .28), w.pt(u, -.8, 0), w.pt(u, top, 0), w.pt(u, top, .28)]; q.f(P[::-1] if s_ > 0 else P, frame)


def spindles(q, w, u0, u1, z0, z1, d, S, step=.24):
    """Panel of turned spindles between two rails."""
    for z in (z0, (z0 + z1) / 2, z1): q.beam(w.pt(u0, z, d), w.pt(u1, z, d), .10, .12, S, ends=False)
    for u in np.arange(u0 + step / 2, u1, step): q.beam(w.pt(u, z0, d), w.pt(u, z1, d), .07, .07, S, ends=False)


def portal(q, c, a, width, L, zg, line1, ar, wood=0x5b3a24, clearh=4.6):
    """Timber gate over a lane: two lattice piers, a deep carved beam with the name, a small pointed gable. Seen from both sides."""
    S = st(wood, .7, 0, WOOD); D = st(mulh(wood, .72), .7, 0, WOOD); B = st(mulh(wood, 1.2), .7, 0, STAR); h = clearh
    for s in (-1, 1):
        x = s * (width / 2 + .55); p = (c[0] + rot((x, 0), a)[0], c[1] + rot((x, 0), a)[1]); 
        if L: q.box((*p, zg - .6), (1.1, 1.1, h + 2.6), a, S); continue
        for ox in (-.45, .45):
            for oy in (-.45, .45): e = (p[0] + rot((ox, oy), a)[0], p[1] + rot((ox, oy), a)[1]); q.box((*e, zg - .6), (.2, .2, h + 2.4), a, S)
        q.box((*p, zg - .6), (1.16, 1.16, 1.5), a, D); q.box((*p, zg + h + 1.75), (1.3, 1.3, .16), a, D, bottom=True); q.box((*p, zg + h + 1.9), (.7, .7, .35), a, S); lantern(q, (*p, zg + h + 2.25), a, 1.5, 0, h + 2.25)
        for f in range(4): t = a + f * pi / 2; w = W((p[0] + rot((-.45, -.45), t)[0], p[1] + rot((-.45, -.45), t)[1]), (p[0] + rot((.45, -.45), t)[0], p[1] + rot((.45, -.45), t)[1]), zg); spindles(q, w, .1, .8, 1.1, 2.5, 0, S, .18); spindles(q, w, .1, .8, 2.7, 4.2, 0, S, .18)
    T = lambda x, y, z: (c[0] + rot((x, y), a)[0], c[1] + rot((x, y), a)[1], zg + z); q.box(T(0, 0, h), (width + .4, .70, 1.45), a, B, zg, bottom=True); q.box(T(0, 0, h + 1.45), (width + .8, 1.0, .16), a, D, bottom=True); q.box(T(0, 0, h - .12), (width + .2, .85, .12), a, D, bottom=True)
    g = [(-width * .32, h + 1.6), (width * .32, h + 1.6), (width * .16, h + 2.5), (0, h + 3.1), (-width * .16, h + 2.5)]; q.f([T(x, -.18, z) for x, z in g], B, zg); q.f([T(x, .18, z) for x, z in g[::-1]], B, zg); [q.f([T(g[i][0], -.18, g[i][1]), T(g[i][0], .18, g[i][1]), T(g[j][0], .18, g[j][1]), T(g[j][0], -.18, g[j][1])][::-1], D) for i, j in ((1, 2), (2, 3), (3, 4), (4, 0))]
    if L == 0:
        for s in (-1, 1):  # both faces carry the name, brackets under the beam
            an = a if s < 0 else a + pi; text(q, line1, T(0, s * .36, h + .22), an, .44, st(0xffd884, .4, 0, 11)); arabic(q, ar, T(0, s * .36, h + .86), an, .46, st(0xffd884, .4, 0, 11)) if ar else None
        for s in (-1, 1): q.beam(T(s * width / 2, 0, h - 1.2), T(s * (width / 2 - 1.1), 0, h - .1), .16, .20, S)


def lane(key, F): P = FT['souk'][key]['mid']; pts = [F(p[:2]) for p in P]; zs = [p[2] - F.base for p in P]; return pts, [p[3] for p in P], lambda c: zs[min(range(len(pts)), key=lambda i: math.dist(pts[i], c))]


NAMES = dict(gold=[('RIMAL GOLD', 'رمال للذهب'), ('NAJMAT GOLD', 'نجمة الذهب'), ('QAMAR JEWELS', 'قمر للمجوهرات'), ('TAWOOS JEWELS', 'طاووس للمجوهرات'), ('LAYLAT GOLD', 'ليلة الذهب'), ('MAWJ PEARLS', 'موج للؤلؤ'), ('SIDRA GOLD', 'سدرة للذهب'), ('BARQ DIAMONDS', 'برق للماس')],
    perfume=[('NASEEM OUD', 'نسيم العود'), ('RAWDA ATTAR', 'روضة العطور'), ('DUKHAN OUD', 'دخان العود'), ('ZAHRAT MISK', 'زهرة المسك'), ('SAHAR SCENTS', 'سحر العطور'), ('WARD & MISK', 'ورد ومسك')])
def bench(q, p, a, z): w = st(0x6e4a30, .7, 0, WOOD); k = st(0x2a2624, .5, .6); T = lambda x, y: (p[0] + rot((x, y), a)[0], p[1] + rot((x, y), a)[1]); [q.box((*T(0, y), z + .42), (2.0, .13, .05), a, w, bottom=True) for y in (-.2, -.05, .1)]; [q.box((*T(0, .26), z + h), (2.0, .04, .12), a, w, bottom=True) for h in (.6, .8)]; [(q.box((*T(x, -.02), z - .1), (.07, .46, .52), a, k), q.box((*T(x, .29), z - .1), (.07, .05, 1.05), a, k)) for x in (-.8, .8)]
def planter(q, p, a, z, R):
    q.box((*p, z - .1), (1.5, .62, .66), a, st(0x5b3a24, .75, 0, WOOD)); q.box((*p, z + .5), (1.58, .7, .07), a, st(0x3a2417, .7), bottom=True); T = lambda x, y: (p[0] + rot((x, y), a)[0], p[1] + rot((x, y), a)[1])
    q.box((*p, z + .54), (1.40, .52, .05), a, st(0x3b2a1c, 1, 0, GRAIN), z)  # soil; the plants of the game grow in it, streetLayout.ts TUB
def gold_souk(m, L, F):
    """Roofed lane between lit jewellery windows; the timber gate stands at the west end."""
    q = Q(m); P, H, zg = lane('gold_souk', F); S = (st(0x5a3320, .7, 0, WOOD), st(0x6b3e26, .7, 0, WOOD), st(0x8a5a3a, .8, 0, WOOD), st(0xd8cdb2, .5, 0, PL), st(0x4a2c1c, .7, 1, LAT)); P1, H1 = P[3:-1], [min(3.75, h - .22) for h in H[3:-1]]
    arcade(q, P1, H1, 5.0, S, L, zg, 5.2); t = P[2][0] - P[1][0], P[2][1] - P[1][1]; a = math.atan2(t[1], t[0]) - pi / 2; portal(q, P[2], a, 5.9, L, zg(P[2]), 'DUBAI CITY OF GOLD', 'gold')
    fronts(q, 'gold_souk', F, L, GOODS['gold'], st(0x3a2417, .5, 0, WOOD), tuple(st(c, .5, 0, WOOD) for c in (0x2a1a12, 0x5b1f1a, 0x1d2c26, 0x4a3218, 0x1c2440)), NAMES['gold'], sel=lambda r: not (r['i'] == 18376 and r['d'] > 8))
    if L == 0:  # benches and flower boxes in the middle of the lane, clear ways on both sides
        import random; R = random.Random(32)
        for n, i in enumerate(range(4, len(P) - 3, 3)): d = Vector(P[i + 1]) - Vector(P[i]); a = math.atan2(d.y, d.x); z = zg(P[i]); bench(q, P[i], a + (pi if n % 4 == 0 else 0), z) if n % 2 == 0 else planter(q, P[i], a, z, R)
    q.flush()


def perfume_souk(m, L, F):
    """Perfume shops on both sides of Sikkat Al Khail Road: fronts and signs on the walls of the map buildings, nothing on the pavement."""
    q = Q(m); fronts(q, 'perfume_souk', F, L, GOODS['perfume'], st(0x2f2622, .4, 0, WOOD), tuple(st(c, .4, 0, WOOD) for c in (0x3b1d33, 0x1e2a3c, 0x5a3a1c, 0x274038, 0x6e1f2a)), NAMES['perfume'], (0x7a2c34, 0x2f5148, 0xc9b48e, 0x334a6b)); q.flush()


def old_house(b, A, r, shops, pals=(0, 0, 1, 3), front=None, two=.6, lod=None):
    return dict(pal=r.choice(pals), h=7.6 + r.random() * .8 if A > 60 and r.random() < two else 4.6, tpl=3 if A > 40 else 0, shops=shops, para=r.choice((0, 1, 2)) if A > 90 else 0, tower=1 if A > 260 and r.random() < .75 else 0, ts=3.0 + r.random() * .6, th=5.2, court=A > 600, front=front, lod=[0, 1, 2] if A > 45 else [1, 1, 2])
def sacks(q, key, F, R, most):
    """Open sacks of spices in front of the shops."""
    cols = (0xc8641c, 0xa8321c, 0xd8a82c, 0x6b7a2c, 0x7a4a2a, 0xe2d2a0, 0x8a2a3c, 0x4a5a2c); k = 0
    for r in FT['souk'][key]['walls']:
        w = W(F(r['a']), F(r['b']), r['z'] - F.base)
        if r['d'] < 1.7 or w.l < 3 or k > most: continue
        for j in range(min(5, int(w.l / .72))):
            p = w.pt(.6 + j * .68, 0, .42); c = R.choice(cols); q.m.add(lathe([(.27, p[2]), (.31, p[2] + .35), (.33, p[2] + .62), (.27, p[2] + .62)], 9, p[:2], False, False), st(0xb79a6a, .95, 0, GRAIN), angle=50, solid=False); q.m.add(lathe([(.30, p[2] + .60), (.17, p[2] + .74), (.02, p[2] + .82)], 9, p[:2], False, False), st(c, .95, 0, GRAIN), angle=50, solid=False); k += 1


def spice_souk(m, L, F):
    """Low houses with open spice shops; timber roof over the main lane."""
    import random
    q = Q(m); R = random.Random(33); P, H, zg = lane('spice_souk', F); fr = [p[:2] for p in FT['souk']['spice_souk']['mid']]
    quarter('spice_souk', L, q, F, FAH, lambda b, A, r: old_house(b, A, r, GOODS['spice'], front=fr, two=.45) if b['i'] != 18618 else None, R)
    S = (st(0x6a4529, .8, 0, WOOD), st(0x7a5232, .8, 0, WOOD), st(0x9a7a50, .85, 0, WOOD), st(0xe2d6b8, .6, 0, PL), st(0x5a3a22, .7, 1, LAT)); arcade(q, P[2:-1], [max(1.3, h - .12) for h in H[2:-1]], 3.75, S, L, zg, 4.6)
    if L == 0: sacks(q, 'spice_souk', F, R, 90); shades(q, F, ('spice_souk',), F.base + .1, R, 8, 2.2, 6)
    t = P[1][0] - P[0][0], P[1][1] - P[0][1]; portal(q, P[1], math.atan2(t[1], t[0]) - pi / 2, 3.0, L, zg(P[1]), 'SPICE SOUK', None, 0x6a4529, 4.2); q.flush()


def textile_souk(m, L, F):
    """Bur Dubai's covered lane: tall timber arcade between old merchants' houses, cloth in every shop."""
    import random
    q = Q(m); R = random.Random(35); P, H, zg = lane('textile_souk', F); fr = [p[:2] for p in FT['souk']['textile_souk']['mid']]
    quarter('textile_souk', L, q, F, FAH, lambda b, A, r: old_house(b, A, r, GOODS['tourist'], front=fr, two=.85), R)
    S = (st(0x55331f, .75, 0, WOOD), st(0x6b4327, .8, 0, WOOD), st(0x8c623c, .85, 0, WOOD), st(0xe6d8b6, .6, 0, PL), st(0x4a2c1c, .7, 1, LAT)); e = sum(p[0] < -457 for p in FT['souk']['textile_souk']['mid']); arcade(q, P[1:e], [max(1.5, h - .12) for h in H[1:e]], 4.6, S, L, zg, 5.6)
    t = P[1][0] - P[0][0], P[1][1] - P[0][1]; portal(q, P[0], math.atan2(t[1], t[0]) - pi / 2, 4.6, L, zg(P[0]), 'OLD SOUK', 'souk', 0x6b4327, 4.4)
    if L == 0: shades(q, F, ('textile_souk',), F.base + .1, R, 6, 2.2, 6)
    q.flush()


# ---------------------------------------------------------------- Al Seef
SEEF = [palette(0xd2b48c, 0xdcc4a0), palette(0xc6a57c, 0xd6bc96, 0x4a2e1c), palette(0xdcc8a6, 0xe6d6ba, 0x6b4428), palette(0xbf9a70, 0xd0b088)]
for p_ in SEEF: p_['awn'] = [0xd8caa8, 0x9c3b2a, 0x2f6a72, 0xc98a3a, 0xe6dcc4]; p_['bal'] = .8
# The way with the most room between the mapped houses: x, y, metres to the nearest wall. The stalls beside it are an estimate.
WAY = [(337.0, 2174.2, 5.4), (349.0, 2170.2, 5.5), (361.0, 2170.2, 5.4), (373.0, 2165.2, 5.4), (385.0, 2162.2, 4.6), (397.0, 2159.2, 4.8), (409.0, 2159.2, 7.6), (421.0, 2157.2, 5.0), (430.0, 2149.2, 7.6), (439.0, 2140.2, 2.2), (450.0, 2134.2, 4.1), (462.0, 2129.2, 3.7), (474.0, 2128.2, 7.5), (484.0, 2121.2, 3.9), (495.0, 2116.2, 3.5), (506.0, 2111.2, 3.0), (518.0, 2108.2, 3.8), (528.0, 2100.2, 6.6), (537.0, 2092.2, 3.3), (548.0, 2087.2, 3.2), (560.0, 2083.2, 3.8), (571.0, 2078.2, 3.0), (583.0, 2074.2, 3.4), (593.0, 2067.2, 2.4), (602.0, 2058.2, 5.4), (613.0, 2051.2, 5.9), (620.0, 2040.2, 1.8), (631.0, 2034.2, 8.7), (640.0, 2025.2, 7.2), (651.0, 2019.2, 5.2), (663.0, 2019.2, 5.4), (675.0, 2017.2, 10.2), (684.0, 2008.2, 5.3), (687.0, 1996.2, 2.9), (698.0, 1990.2, 2.4), (709.0, 1984.2, 3.1), (721.0, 1984.2, 8.8), (733.0, 1982.2, 5.4)]
def seef(b, A, r): d = old_house(b, A, r, GOODS['tourist'], (0, 1, 2, 3), None, .75); d.update(tower=1 if A > 150 and r.random() < .8 else 0, dens=1.3); d['tower'] += A > 700; d['lod'] = [0, 1, 2] if A > 95 else [1, 1, 2]; return d
def closed_museum(q, L, F):
    """Place 73, building w1111928281: the Museum of Illusions left it in August 2026. Shutters down, marks of the letters on the board, a notice. The outline is mapped, the front is an estimate."""
    w = W(F((690.31, 1971.04)), F((705.87, 1961.96)), 2.0 - F.base); c = w.l / 2; P = w.pt; frame, board, dark = st(0xe9dfc8, .85, 0, PL), st(0x23262b, .5), st(0x15171a, .3, .1)
    def bx(u, z, d, su, sd, sz, s_, top=True): p = P(u, z, d); q.box(p, (su, sd, sz), w.ang, s_, w.zg, True, top)
    if L == 2: w.quad(q, c - 3.6, c + 3.6, 0, 4.3, .3, dark); return
    bx(c, 3.05, .3, 8.0, .7, 1.45, frame); [bx(c + u, 0, .3, 1.0, .7, 3.05, frame) for u in (-3.5, 3.5)]; bx(c, 0, .3, .5, .7, 3.05, frame)
    w.quad(q, c - 3.0, c + 3.0, 3.25, 4.25, .68, board); [w.quad(q, c + a, c + b, 0, 3.05, .12, her('shutter')) for a, b in (((-3.0, -.25), (.25, 3.0)) if L else ())]
    if L: return
    ghost, hole = st(0x34393d, .75), st(0x0e1012, .9)  # what the letters left behind: paler paint and the holes of their pins
    text(q, 'MUSEUM', P(c, 3.42, .685), w.ang, .34, ghost, .004); arabic(q, 'متحف', P(c, 3.95, .685), w.ang, .30, ghost)
    for i in range(12): bx(c - 1.0 + i * .18, 3.47 + .24 * (i % 2), .69, .025, .01, .025, hole)
    for a in (-1.625, 1.625):
        w.quad(q, c + a - 1.37, c + a + 1.37, 0, 3.05, .24, her('shutter'))
    red = st(0xa3241c, .6); bx(c + 1.625, 1.10, .27, 1.62, .03, 1.02, st(0xf4f2ea, .7)); text(q, 'PERMANENTLY', P(c + 1.625, 1.44, .29), w.ang, .135, red, .012); text(q, 'CLOSED', P(c + 1.625, 1.21, .29), w.ang, .16, red, .012); arabic(q, 'مغلق نهائياً', P(c + 1.625, 1.86, .29), w.ang, .24, red)
    for u in (-3.5, 3.5): lantern(q, P(c + u, 2.1, .88), w.ang, 1, .23, 2.1)
    for u in (-5.2, 5.2): bx(c + u, 0, .75, 1.1, 1.1, .55, frame); q.box(P(c + u, .52, .75), (.96, .96, .06), w.ang, st(0x5a4632, 1, 0, GRAIN), w.zg)  # dry soil, nobody waters the tubs any more
def stall(q, p, a, z, L, R):
    """A trader's table with trays of goods under a striped cloth roof. The front looks along -y of its own frame."""
    T = lambda x, y: (p[0] + rot((x, y), a)[0], p[1] + rot((x, y), a)[1]); w = st(0x6e4a30, .75, 0, WOOD); c1, c2 = [(st(c, .92), st(0xefe6d2, .92)) for c in (0x9c3b2a, 0x2f6a72, 0xb9772c, 0x4f6a3a)][R.randrange(4)]
    q.box((*p, z), (2.1, .95, .80), a, w, z)
    if L == 0:
        for x in (-.98, .98): [q.beam((*T(x, y), z), (*T(x, y), z + h), .06, .06, w) for y, h in ((-.55, 2.15), (.55, 2.56))]
        for i in range(6):
            g = (0xb5552a, 0xd9a441, 0x7c2f2a, 0x5d6f35, 0xe0cda4, 0x3f7f86, 0x8c5a34)[R.randrange(7)]; x, y = -.68 + i % 3 * .68, -.24 + i // 3 * .46; c = (*T(x, y), z + .80); q.box(c, (.60, .40, .12), a, w, z); V = [[(*T(x + cos(k * pi / 4) * .28 * e, y + sin(k * pi / 4) * .18 * e), z + h) for k in range(8)] for e, h in ((1, .915), (.72, 1.0), (.3, 1.05))]; s = st(g, .9, 0, GRAIN)
            for A, B in zip(V, V[1:]):
                for k in range(8): q.f([A[k], A[(k + 1) % 8], B[(k + 1) % 8], B[k]], s, z)
            q.f(V[2], s, z)
        lantern(q, (*T(.6, -.45), z + 1.72), a, .8, 0, 1.72)
    for x in (-1.2, 1.2) if L == 0 else ():  # the cloth hangs down at the sides
        G = [(*T(x, -.85), z + 1.90), (*T(x, .55), z + 2.38), (*T(x, .55), z + 2.62), (*T(x, -.85), z + 2.10)]; q.f(G, c1, z); q.f(G[::-1], c1, z)
    for k in range(6 if L == 0 else 1):
        n = 6 if L == 0 else 1; x0, x1 = -1.2 + 2.4 * k / n, -1.2 + 2.4 * (k + 1) / n; s = c1 if k % 2 == 0 else c2
        E = [(*T(x0, -.85), z + 2.10), (*T(x1, -.85), z + 2.10), (*T(x1, .55), z + 2.62), (*T(x0, .55), z + 2.62)]; q.f(E, s, z); q.f([(x, y, h - .02) for x, y, h in E[::-1]], s, z)
        if L == 0: q.f([(*T(x0, -.85), z + 1.90), (*T(x1, -.85), z + 1.90), E[1], E[0]], s, z); q.f([E[0], E[1], (*T(x1, -.85), z + 1.90), (*T(x0, -.85), z + 1.90)], s, z)
def bazaar(q, key, L, F, R, most=5):
    """Stalls along the way, on the side of the nearer wall, each in the model of the house behind it."""
    houses = [(k, b, [Vector(p) for p in b['p']]) for k in FT if k.startswith('al_seef_') and k != 'al_seef_marina' for b in FT[k]['b']]; n = 0
    for (x0, y0, d0), (x, y, d) in zip(WAY, WAY[1:]):
        if d < 3 or d > 6 or n >= most: continue
        c = Vector((x, y)); best = None
        for k, b, P in houses:
            for i in range(len(P)):
                e = P[(i + 1) % len(P)] - P[i]; t = max(0, min(1, (c - P[i]).dot(e) / max(e.length_squared, 1e-9))); o = P[i] + e * t; g = (o - c).length
                if best is None or g < best[0]: best = (g, k, b, o, e)
        g, k, b, o, e = best
        if k != key or e.length < 3 or g < 2.7: continue
        v = (o - c) / g; p = F(tuple(o - v * 1.0)); stall(q, p, math.atan2(v.y, v.x) - pi / 2 - F.a, b['z'][1] - F.base, L, R); n += 1
def seef_part(key, seed, n, dhows=()):
    def f(m, L, F):
        import random
        q = Q(m); R = random.Random(seed); SHUT[:] = [F((698.09, 1966.5))] if key == 'al_seef_east2' else []; quarter(key, L, q, F, SEEF, seef, R); SHUT.clear()
        if L == 0: shades(q, F, (key,), F.base + .15, R, n + 5, 2.2, 11, (0xe9e0cc, 0xc98a3a, 0x9c3b2a, 0xdccfb2))
        if L < 2: bazaar(q, key, L, F, random.Random(seed))
        if key == 'al_seef_east2': closed_museum(q, L, F)
        for x, y, a, l in dhows: dhow(q, F((x, y)), DEG(a) - F.a, l, (st(0x6d472b, .75, 0, WOOD), st(0x3f2a1b, .7), (st(0x8a6038, .7), st(0x6b4628, .7)), st(0x9a7a52, .85, 0, WOOD)), L, R, WATER - F.base, False)
        q.flush()
    return f


MODERN = [palette(0xe4e0d6, 0xf0ede6, 0x3a3d40, .7), palette(0xc9b79a, 0xe4e0d6, 0x4a3b30, .8), palette(0x9aa3a5, 0xe4e0d6, 0x2f3336, .6)]
for p_ in MODERN: p_['awn'] = [0xe6e2d8, 0x2f6a72]; p_['win'] = st(0x2a2d30, .3, 0, WIN); p_['lat'] = st(0xb08a5a, .7, 1, LAT)
def al_seef_marina(m, L, F):
    """The contemporary end of Al Seef: plain white and sand blocks, wide shop windows, deep flat canopies."""
    import random
    q = Q(m); R = random.Random(31)
    def spec(b, A, r): return dict(pal=r.choice((0, 0, 1, 2)), h=8.2 if A > 120 and r.random() < .7 else 4.6, tpl=3, shops=[her('cloth'), her('perfume'), her('plates'), her('cloth', mirror=True)], para=0, tower=0, court=False)
    quarter('al_seef_marina', L, q, F, MODERN, spec, R)
    for b in FT['al_seef_marina']['b']:  # canopy slab around each block
        P = [F(p) for p in b['p']]; P = P if area(P) > 0 else P[::-1]
        if abs(area(P)) < 60 or L == 2: continue
        z = b['z'][1] - F.base + 3.75; O = off(P, 1.5) if len(P) < 9 else off(P, .8); w_ = st(0xf0ede6, .6)
        for i in range(len(P)): j = (i + 1) % len(P); q.f([(*O[i], z), (*O[j], z), (*O[j], z + .28), (*O[i], z + .28)], w_); q.f([(*O[i], z + .28), (*O[j], z + .28), (*P[j], z + .28), (*P[i], z + .28)], w_); q.f([(*O[j], z), (*O[i], z), (*P[i], z), (*P[j], z)], st(0xffe2b0, .5, 0, 11 if L == 0 and i % 2 == 0 else 0))
    q.flush()


# ---------------------------------------------------------------- Al Shindagha
SHIN = [palette(0xd3b594, 0xe0c8a8), palette(0xdcc3a0, 0xe8d6b8), palette(0xe6dfd0, 0xf0ebdf), palette(0xc8a884, 0xd8be9c)]
for p_ in SHIN: p_['awn'] = [0xd8caa8]
def shin(b, A, r, big):
    lod = [0, 1, 2] if A > big else [1, 2, 2] if A > big * .35 else [1, 2, 2 if A > 32 else 3]
    return dict(pal=r.choice((0, 0, 1, 1, 3)), h=7.8 + r.random() * .5 if A > 230 or r.random() < .3 else 4.2 + r.random() * .5, tpl=1 if A > 180 and r.random() < .7 else 0, para=r.choice((1, 2)) if A > 150 else 0, tower=(1 if A > 230 else 0) + (A > 900), ts=3.4 + r.random() * .8, th=6 + r.random(), lod=lod, dens=.8)
def shin_part(keys, seed, big, sel, extra=None):
    def f(m, L, F):
        import random
        q = Q(m); R = random.Random(seed)
        for key in keys: quarter(key, L, q, F, SHIN, lambda b, A, r: shin(b, A, r, big) if sel(b) else None, R)
        if extra: extra(q, L, F, R)
        q.flush()
    return f
def visitor(q, L, F, R):
    """Name on the visitor centre of the museum, and the stone watch tower by the creek."""
    b = next((b for b in FT['shindagha_south']['b'] if b['i'] == 18816), None)
    if b: c = F(centre(b['p'])); g = b['z'][1] - F.base; q.box((*c, g + 4), (5.4, 5.0, 5.6), DEG(2) - F.a, st(0xb79a72, .95, 0, STONE), g); (merlon_box(q, c, 5.4, 5.0, DEG(2) - F.a, g + 9.6, st(0xb79a72, .95, 0, STONE), g) if L == 0 else None)
def merlon_box(q, c, lx, ly, a, z, s, zg):
    K = [(c[0] + rot(p, a)[0], c[1] + rot(p, a)[1]) for p in ((-lx / 2, -ly / 2), (lx / 2, -ly / 2), (lx / 2, ly / 2), (-lx / 2, ly / 2))]; [merlons(q, x, y, z, 1.2, .8, .85, .4, s, zg, 1) for x, y in zip(K, K[1:] + K[:1])]


# ---------------------------------------------------------------- mosques
GOLDEN = st(0xc89a3c, .3, .85); GLOW = st(0xffd9a0, .5, 0, 11)
def minaret(q, c, z, secs, S, L, top=None):
    """Slender tower from sections (radius below, radius above, height, sides, style). Each section but the last ends in a gallery on a carved flare."""
    m = q.m
    for i, (r0, r1, h, n, sty) in enumerate(secs):
        n = n if L == 0 else max(4, min(n, 8)) if L == 1 else 4 if n == 4 else 5; k = math.sqrt(2) if n == 4 else 1; ph = pi / 4 if n == 4 else pi / n; ngon(m, c, [(r0 * k, z), (r1 * k, z + h)], n, sty, ph, angle=25); z += h
        if L == 0 and n > 4 and h > 5:  # slim raised frames on the shaft and a light behind narrow slots
            for j in range(0, n, max(1, n // 4)): a = ph + 2 * pi * (j + .5) / n; e = (c[0] + (r0 * .5 + r1 * .5) * cos(a) * cos(pi / n), c[1] + (r0 * .5 + r1 * .5) * sin(a) * cos(pi / n)); q.box((*e, z - h * .55), (.12, .34, min(2.2, h * .3)), a, S['slot'])
        if i == len(secs) - 1: break
        g = r1 * 1.55 + .25; N = (16, 8, 5)[L]; ngon(m, c, [(r1, z - .1), (r1 * 1.12, z + .25), (r1 * 1.22, z + .3), (r1 * 1.36, z + .65), (g * .93, z + .75), (g, z + 1.05), (g, z + 1.2), (r1 * .6, z + 1.2)] if L < 2 else [(r1, z), (g, z + 1.1), (r1 * .6, z + 1.2)], N, S['trim'], angle=30); z += 1.2
        if L < 2: ngon(m, c, [(g - .06, z), (g - .06, z + .95)], N, S['rail'], angle=30); ngon(m, c, [(g - .14, z + .95), (g - .14, z)], N, S['rail'], angle=30); ngon(m, c, [(g, z + .92), (g + .02, z + 1.05), (g - .2, z + 1.05), (g - .2, z + .92)], N, S['trim'], angle=30)
        z -= .02
    t = top or S['cap']; r = secs[-1][1]; N = (16, 8, 5)[L]; ngon(m, c, [(r, z), (r * 1.35, z + .3), (r * 1.35, z + .5), (r * .95, z + .55)], N, S['trim'], angle=30); onion(m, c, z + .5, r * 1.0, r * 2.4, t, N, (7, 4, 2)[L], 1.12, fin=GOLDEN if L < 2 else None, fh=r * 2.2, sharp=.35); return z + .5 + r * 2.4 + (r * 2.2)


def arches(q, w, n, z0, z1, wid, sill, head, glass, S, L, sty, frame=None, m0=0.0, depth=.30, screens=True):
    """Wall with n pointed arches; each holds a window with a lattice above."""
    bw = (w.l - 2 * m0) / max(n, 1); cols = [(m0 + (j + .5) * bw - wid / 2, m0 + (j + .5) * bw + wid / 2, [op(sill, head, glass, depth, 2)]) for j in range(n)]; wall(q, w, z0, z1, cols, sty, L)
    if L or not n: return
    for a, b, O in cols:
        c = (a + b) / 2; k = wid / 2 * 1.35; P = lambda x, y, d: w.pt(x, y, d); sp = head - k
        if screens: w.quad(q, a, b, sp - .1, sp + .06, -depth + .08, S['trim']); w.quad(q, a, b, sp + .06, head, -depth + .05, S['lat']); [w.quad(q, c + s * wid * .5 - .07, c + s * wid * .5 + .07, sill, sp, -depth + .06, S['trim']) for s in (0,)]
        if frame:  # raised moulding round the arch
            N = 24 if wid > 1.4 else 16
            cv = [(a - .16, sill)] + [(c - (wid / 2 + .16) * cos(pi * i / N), sp + (k + .22) * (1 - abs(cos(pi * i / N)) ** 1.6)) for i in range(N + 1)] + [(b + .16, sill)]; iv = [(a, sill)] + [(c - wid / 2 * cos(pi * i / N), sp + k * (1 - abs(cos(pi * i / N)) ** 1.6)) for i in range(N + 1)] + [(b, sill)]
            for (x0, y0), (x1, y1), (u0, v0), (u1, v1) in zip(cv, cv[1:], iv, iv[1:]): q.f([P(x0, y0, .09), P(x1, y1, .09), P(u1, v1, .09), P(u0, v0, .09)][::-1], frame, w.zg); q.f([P(x1, y1, 0), P(x0, y0, 0), P(x0, y0, .09), P(x1, y1, .09)][::-1], frame, w.zg)


def frieze(q, w, z0, z1, d, sty): w.quad(q, 0, w.l, z0, z1, d, sty); q.f([w.pt(0, z1, d), w.pt(w.l, z1, d), w.pt(w.l, z1, 0), w.pt(0, z1, 0)], sty, w.zg); q.f([w.pt(w.l, z0, d), w.pt(0, z0, d), w.pt(0, z0, 0), w.pt(w.l, z0, 0)], sty, w.zg)
def ring(c, r, n, ph=0.0): return [(c[0] + r * cos(ph + 2 * pi * j / n), c[1] + r * sin(ph + 2 * pi * j / n)) for j in range(n)]


def jumeirah_mosque(m, L, F):
    """Carved cream stone in Fatimid style: hall with a ribbed main dome and four small ones, portal between two minarets."""
    q = Q(m); g = 2.55 - F.base; cream, pale, base = st(0xdcc9a4, .9, 0, PL), st(0xe8dabb, .88, 0, PL), st(0x8a5f4a, .85, 0, PL); S = dict(trim=pale, lat=st(0xe4d4b2, .8, 0, LAT), rail=st(0xe4d4b2, .8, 0, LAT), cap=st(0xe2d2ae, .85, 0, STAR), slot=st(0xffc880, .5, 0, 11)); star = st(0xdfcca6, .9, 0, STAR); win = st(0x5a4630, .5, 0, WIN); roof = st(0xcdbd9c, .95)
    A = [(-16.1, 24.5), (-16.1, 11.2), (-20.6, 11.1), (-20.6, -1.1), (-16.3, -1.1), (-16.3, -10.8), (5.3, -10.8), (5.3, 24.5)]; A = A if area(A) > 0 else A[::-1]; h = 10.2
    for a, b in zip(A, A[1:] + A[:1]):
        w = W(a, b, g); n = max(0, round(w.l / 4.4)) if w.l > 3 else 0; front = abs(a[0] + 20.6) < .1 and abs(b[0] + 20.6) < .1; hh = h + (2.2 if front or (w.l < 6 and min(a[0], b[0]) < -20) else 0)
        if front: arches(q, w, 3, -1, hh, 2.7, .5, 8.6, win, S, L, cream, pale, .9, .55)
        else: arches(q, w, n, -1, hh, 1.9, 1.5, 7.0, win, S, L, cream, pale, .5, .4)
        if L < 2: w.quad(q, 0, w.l, -1, 1.15, .10, base); frieze(q, w, hh - 1.75, hh - .55, .09, star); frieze(q, w, hh - .2, hh, .22, pale)
        if L == 0: merlons(q, a, b, g + hh, .95, .72, .95, .3, pale, g, 0); [w.quad(q, (j + .5) * w.l / n - .95, (j + .5) * w.l / n + .95, 7.45, 8.1, .06, star) for j in range(n)] if n and not front else None
    q.poly(A, g + h - .3, roof); q.poly([(-20.6, -1.1), (-16.1, -1.1), (-16.1, 11.1), (-20.6, 11.1)], g + h + 1.9, roof)
    for B, hb in (([(-8.7, -23.8), (.5, -23.8), (.5, -10.8), (-8.7, -10.8)], 5.6), ([(5.3, -4.4), (11.4, -4.4), (11.4, 9.5), (5.3, 9.5)], 5.6), ([(15.7, -8.1), (21.3, -7.7), (19.9, 13.6), (14.4, 13.3)], 4.4)):
        for a, b in zip(B, B[1:] + B[:1]):
            w = W(a, b, g); arches(q, w, max(1, round(w.l / 3.4)), -1, hb, 1.5, 1.1, 4.0, win, S, L, cream, None, .4, .3)
            if L == 0: merlons(q, a, b, g + hb, .95, .72, .7, .3, pale, g, 0); w.quad(q, 0, w.l, -1, 1.0, .08, base)
        q.poly(B, g + hb - .2, roof)
    c = (-6.6, 6.0); k = 7.2; K = [(c[0] - k, c[1] - k), (c[0] + k, c[1] - k), (c[0] + k, c[1] + k), (c[0] - k, c[1] + k)]; z = g + h  # raised square, drum with windows, dome
    for a, b in zip(K, K[1:] + K[:1]):
        w = W(a, b, z - .5); arches(q, w, 5, 0, 3.6, 1.3, .8, 3.0, win, S, L, cream, None, .6, .3)
        if L == 0: merlons(q, a, b, z + 3.1, .9, .68, .7, .3, pale, g, 0)
    q.poly(K, z + 3.1, roof); n = (48, 20, 9)[L]; r = 5.9; zd = z + 3.1; ngon(m, c, [(r + .45, zd - .2), (r + .45, zd + .5), (r, zd + .55), (r, zd + 3.5), (r + .5, zd + 3.75), (r + .5, zd + 4.05), (r, zd + 4.1)], n, cream, angle=30)
    if L < 2:
        for j in range(16 if L == 0 else 8):
            a = 2 * pi * j / (16 if L == 0 else 8); t = (-sin(a), cos(a)); e = (c[0] + (r + .02) * cos(a), c[1] + (r + .02) * sin(a)); w = W((e[0] - t[0] * .62, e[1] - t[1] * .62), (e[0] + t[0] * .62, e[1] + t[1] * .62), zd); w.quad(q, 0, 1.24, 1.0, 2.5, .05, win); q.f([w.pt(0, 2.5, .05), w.pt(1.24, 2.5, .05), w.pt(.62, 3.25, .05)], win)
    onion(m, c, zd + 4.1, r, 7.0, st(0xdac69e, .85, 0, STAR), n, (12, 6, 3)[L], 1.03, fin=GOLDEN if L < 2 else None, fh=2.6, sharp=.18)
    if L == 0:  # ribs that meet at the top
        for j in range(16): a = 2 * pi * j / 16; m.add(tube([(c[0] + (r * (cos(t) + .03 * sin(2 * t) * 1.15) + .03) * cos(a), c[1] + (r * (cos(t) + .03 * sin(2 * t) * 1.15) + .03) * sin(a), zd + 4.1 + 7.0 * (.82 * sin(t) + .18 * (t / (pi / 2)) ** 2.2)) for t in np.linspace(0, 1.5, 10)], [.13] * 8 + [.09, .05], 4, False, False), pale, angle=60, solid=False)
    for x, y in ((-13.0, 20.6), (1.9, 20.6), (-12.6, -7.4), (1.9, -7.4)): ngon(m, (x, y), [(2.5, z - .4), (2.5, z + 1.5), (2.75, z + 1.6), (2.75, z + 1.8), (2.4, z + 1.8)], (20, 10, 6)[L], cream, angle=30); onion(m, (x, y), z + 1.8, 2.4, 2.9, S['cap'], (24, 10, 6)[L], (8, 4, 2)[L], 1.03, fin=GOLDEN if L == 0 else None, fh=1.3, sharp=.15)
    for y in (22.2, -8.6): c2 = (-14.6, y); q.box((*c2, g - 1), (4.6, 4.6, h + 3.6), 0, cream, g); [frieze(q, W(a, b, g), h + 1.0, h + 2.2, .08, star) for a, b in zip(*(lambda K: (K, K[1:] + K[:1]))([(c2[0] + x * 2.3, c2[1] + v * 2.3) for x, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))] if L == 0 else None; minaret(q, c2, g + h + 2.6, [(1.75, 1.6, 7.4, 8, cream), (1.35, 1.22, 5.6, 16, star), (.85, .8, 2.7, 8, cream)], S, L)
    if L == 0:  # steps and lamps at the portal
        for i in range(4): q.box((-21.0 - .32 * (3 - i) / 2 - .4, 5.0, g - .8), (.8 + .32 * (3 - i), 11 - i * .2, .86 + .16 * i), 0, st(0xcfc2a6, .8))
        [lantern(q, (-20.95, y, g + 4.2), 0, 1.6, 0, 4.2) for y in (3.1, 6.9)]
    q.flush()


def grand_mosque(m, L, F):
    """Sand coloured walls with arcades, 45 small domes and 9 large ones, one 70 m minaret at the north east corner."""
    q = Q(m); g = 5.8 - F.base; sand, pale = st(0xd8bd8e, .9, 0, PL), st(0xe6d2ac, .88, 0, PL); S = dict(trim=pale, lat=st(0xe0caa0, .8, 0, LAT), rail=st(0x4a3a2a, .6, 0, LAT), cap=st(0xd8a83c, .5, 0, 11), slot=st(0xffc880, .5, 0, 11)); wood = st(0x5a3d28, .6, 0, WIN); star = st(0xdcc497, .9, 0, STAR); roof = st(0xcdb68e, .95); h = 9.4
    P = [(-30.6, -15.0), (30.0, -15.0), (30.0, 12.0), (29.9, 13.9), (-29.8, 16.5)]  # the north side gives way to the pavement of the map
    for a, b in zip(P, P[1:] + P[:1]):
        w = W(a, b, g); n = round(w.l / 4.05) if w.l > 5 else 0; hh = h; arches(q, w, n, -1, hh, 2.5, .15, 6.3, wood, S, L, sand, pale, .4, .75)
        if L < 2: frieze(q, w, 7.2, 8.2, .08, star); frieze(q, w, hh - .22, hh, .24, pale)
        if L == 0: merlons(q, a, b, g + hh, 1.0, .74, .85, .3, pale, g, 0)
        if n > 12 and L < 2 and w.t.x > 0:  # raised portal in the middle of the south side
            u = w.l / 2; e = w.pt(u, 0, .35); q.box((e[0], e[1], g - 1), (9.0, .9, h + 3.6), w.ang, sand, g); f = W(w.pt(u - 4.5, 0, .81)[:2], w.pt(u + 4.5, 0, .81)[:2], g); arches(q, f, 1, -.9, h + 2.55, 4.4, .1, 8.6, st(0x5a3a22, .6, 0, DOOR), S, L, sand, pale, 1.2, .8, False); frieze(q, f, h + .6, h + 2.0, .08, star); (merlons(q, f.pt(0, 0)[:2], f.pt(9, 0)[:2], g + h + 2.6, 1.0, .74, .85, .3, pale, g, 0), [lantern(q, f.pt(4.5 + s * 3, 3.0, .28), f.ang, 1.6) for s in (-1, 1)]) if L == 0 else None
    q.poly(P, g + h - .3, roof); c = (-32.0, .3); ngon(m, c, [(2.7, g - 1), (2.7, g + h), (2.95, g + h + .1), (2.95, g + h + .4), (2.5, g + h + .4)], (20, 10, 6)[L], sand, angle=30); onion(m, c, g + h + .4, 2.5, 2.7, pale, (20, 10, 6)[L], (7, 4, 2)[L], fin=GOLDEN if L == 0 else None, fh=1.2)
    z = g + h - .3; big = [(x, y) for x in (-7.4, 0, 7.4) for y in (-6.6, .8, 8.2)]; small = [(x, y) for s in (-1, 1) for x in (13.6 * s, 18.2 * s, 22.8 * s, 27.4 * s) for y in (-12.0, -7.2, -2.4, 2.4, 7.2, 11.9)]; small = [p for p in small if not (p[0] > 26 and p[1] > 10) and not (p[0] < -26 and p[1] in (-2.4, 2.4))]
    if L < 2: q.box((0, .8, z), (23.6, 23.0, 1.9), 0, sand, g)
    for p in big: zz = z + 1.9; ngon(m, p, [(3.1, zz - .3), (3.1, zz + 1.1), (3.35, zz + 1.2), (3.35, zz + 1.45), (3.0, zz + 1.45)], (20, 9, 5)[L], sand, angle=30); onion(m, p, zz + 1.45, 3.0, 3.3, pale, (20, 9, 5)[L], (6, 3, 1)[L], 1.03, fin=GOLDEN if L == 0 else None, fh=1.2, sharp=.12); ([q.box((p[0] + 3.1 * cos(a), p[1] + 3.1 * sin(a), zz + .15), (.12, .7, .8), a, st(0xffc880, .5, 0, 11)) for a in np.arange(8) * pi / 4] if L == 0 else None)
    for p in small[:45]:
        if L < 2: ngon(m, p, [(1.75, z), (1.75, z + .7), (1.5, z + .75)], (12, 6)[L], sand, angle=30)
        onion(m, p, z + .7, 1.55, 1.75, pale, (12, 6, 4)[L], (4, 2, 1)[L])
    c = (27.5, 11.5); q.box((*c, g - 1), (4.5, 4.5, 17.5), 0, sand, g); ([frieze(q, W(a, b, g), z0, z1, .08, star) for a, b in zip(*(lambda K: (K, K[1:] + K[:1]))([(c[0] + x * 2.25, c[1] + v * 2.25) for x, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])) for z0, z1 in ((10.8, 12.4), (14.6, 15.8))] if L < 2 else None)
    top = minaret(q, c, g + 16.5, [(2.0, 1.72, 31.5, 8, sand), (1.45, 1.35, 9.0, 8, sand), (.95, .9, 3.6, 8, pale)], S, L); m.top = top; q.flush()


def iranian_mosque(m, L, F):
    """Imam Hussein Mosque: every wall in blue tiles between buff brick ribs, a deep pointed portal between two minarets with turquoise caps."""
    q = Q(m); g = 3.25 - F.base; tile, brick, turq = st(0x1c4aa0, .3, 0, TILE), st(0xd2b684, .85, 0, PL), st(0x1f9a94, .35, 0, LAT); deep = st(0x15357e, .3, 0, TILE); tq = st(0x189a96, .28, 0, 0); brown = st(0x4a1f14, .5, 0, WIN); S = dict(trim=brick, lat=st(0x5a2418, .5, 0, WIN), rail=turq, cap=st(0x1794a0, .25, 0, TILE), slot=st(0xffd9a0, .5, 0, 11)); roof = st(0xc9b48e, .95); h = 9.0
    A = [(-18.7, -11.1), (1.7, -11.1), (1.7, -14.0), (10.0, -14.0), (10.0, 11.3), (2.9, 11.3), (2.9, 8.6), (-3.1, 8.6), (-3.1, 15.6), (-18.7, 15.6)]
    for a, b in zip(A, A[1:] + A[:1]):
        w = W(a, b, g); n = max(1, round(w.l / 3.3)); bw = w.l / n
        if L == 2: w.quad(q, 0, w.l, -1, h, 0, tile); continue
        cols = [((j + .5) * bw - .72, (j + .5) * bw + .72, [op(.9, 2.9, turq, .16), op(3.3, 6.4, brown, .28, 2)]) for j in range(n)] if w.l > 2.9 else []; wall(q, w, -1, h, cols, tile, L)
        if L == 0:
            for a0, b0, O in cols:  # buff brick frames
                for u in (a0 - .11, b0 + .11): w.quad(q, u - .11, u + .11, .7, 6.75, .06, brick)
                w.quad(q, a0 - .22, b0 + .22, 6.45, 6.75, .061, brick); w.quad(q, a0, b0, 2.92, 3.28, .06, brick); w.quad(q, a0, b0, .7, .9, .06, brick)
        for u in ([j * bw for j in range(n + 1)] if L == 0 else (0, w.l)): u = min(max(u, .15), w.l - .15); e = w.pt(u, -1, 0); ngon(m, e[:2], [(.21, g - 1), (.21, g + h - .9)], 8 if L == 0 else 4, st(0xb9c4c4, .35, 0, TILE), angle=60)
        w.quad(q, 0, w.l, 7.05, 8.0, .07, deep); frieze(q, w, 8.0, 8.25, .16, brick); frieze(q, w, h - .3, h, .28, tq); w.quad(q, 0, w.l, -1, .5, .10, st(0x6d6a62, .6))
        if L == 0: merlons(q, a, b, g + h, .8, .6, .8, .25, tq, g, 2)
    q.poly(A, g + h - .25, roof)
    # portal towards Al Wasl Road
    y0, y1, x1, hp = -9.9, 4.8, 17.5, 14.6; c = (y0 + y1) / 2; B = [(10.0, y0), (x1, y0), (x1, y1), (10.0, y1)]
    for i, (a, b) in enumerate(zip(B[:3], B[1:])):
        w = W(a, b, g)
        if i != 1: wall(q, w, -1, 11.0, [(w.l / 2 - 1.1, w.l / 2 + 1.1, [op(1.0, 6.6, turq, .2, 2)])] if L < 2 else [], tile, L); frieze(q, w, 10.7, 11, .2, tq); continue
        wd = 6.0; u0, u1 = w.l / 2 - wd / 2, w.l / 2 + wd / 2; dp = 3.2; hd = 10.6; k = 4.6; n = (14, 8, 4)[L]; sp = hd - k; cv = [(w.l / 2 - wd / 2 * cos(pi * j / n), sp + k * (1 - abs(cos(pi * j / n)) ** 1.55)) for j in range(n + 1)]; full = [(u0, 0.0)] + cv + [(u1, 0.0)]; P = w.pt
        w.quad(q, 0, u0, -1, hp, 0, tile); w.quad(q, u1, w.l, -1, hp, 0, tile)
        for (a0, z0), (a1, z1) in zip(cv, cv[1:]): q.f([P(a0, z0), P(a1, z1), P(a1, hp), P(a0, hp)], tile, g)
        for (a0, z0), (a1, z1) in zip(full, full[1:]): q.f([P(a0, z0), P(a0 * .8 + w.l / 2 * .2, z0 * .93, -dp), P(a1 * .8 + w.l / 2 * .2, z1 * .93, -dp), P(a1, z1)], deep, g)
        back = [(a0 * .8 + w.l / 2 * .2, z0 * .93) for a0, z0 in full]; q.f([P(a0, z0, -dp) for a0, z0 in back][::-1], tile, g)
        if L < 2:
            C = w.l / 2; w.quad(q, C - 1.5, C + 1.5, 0, 3.7, -dp + .05, st(0x4a2a18, .5, 0, DOOR)); w.quad(q, C - 1.75, C + 1.75, 3.7, 4.1, -dp + .06, tq); w.quad(q, C - 1.3, C + 1.3, 4.4, 6.3, -dp + .05, turq); [w.quad(q, C + s * 1.63 - .13, C + s * 1.63 + .13, 0, 3.7, -dp + .06, tq) for s in (-1, 1)]
            m.add(tube([P(a0, z0, .08) for a0, z0 in full], [.24] * len(full), 6 if L == 0 else 4, False, False), tq, angle=60, solid=False)
            for x, r in ((u0 - .75, .30), (u1 + .75, .30)): ngon(m, P(x, 0, .1)[:2], [(r * 1.5, g - .5), (r * 1.5, g + .8), (r, g + .9), (r, g + 11.4), (r * 1.6, g + 12.0), (r * 1.6, g + 12.2)], 10 if L == 0 else 5, st(0xb9c4c4, .35, 0, TILE), angle=40, cap=tq)
            frieze(q, w, 12.4, 13.7, .10, deep); frieze(q, w, 13.7, 13.95, .2, brick); frieze(q, w, hp - .3, hp, .3, tq)
        if L == 0:  # honeycomb of small niches in the head of the portal
            for lev in range(5):
                zz = 6.3 + lev * .72; wide = 2.35 * (1 - lev / 5.4); e = -dp + .15 + lev * .42
                for j in range(-3 + lev // 2, 4 - lev // 2): u = C + j * wide / 3; q.f([P(u - .3, zz, e), P(u, zz - .28, e + .34), P(u, zz + .55, e + .40), P(u - .3, zz + .7, e + .1)], brick if (j + lev) % 2 else tq, g); q.f([P(u, zz - .28, e + .34), P(u + .3, zz, e), P(u + .3, zz + .7, e + .1), P(u, zz + .55, e + .40)], tq if (j + lev) % 2 else brick, g)
            merlons(q, w.a, w.b, g + hp, .8, .6, .8, .25, tq, g, 2)
        q.box((x1 - 1.6, c, g + 10.8), (3.2, y1 - y0, hp - 10.85), 0, tile, g)
    q.poly(B, g + 10.8, roof)
    for y in (y0 + .4, y1 - .4): minaret(q, (x1 - 2.4, y), g + 10.4, [(1.25, 1.15, 9.2, 12, tile), (.95, .88, 3.0, 12, tile)], S, L)
    c = (-8.6, 1.4); n = (40, 18, 9)[L]; z = g + h; r = 5.2; ngon(m, c, [(r + .3, z - .4), (r + .3, z + .5), (r, z + .55), (r, z + 3.6), (r + .35, z + 3.8), (r + .35, z + 4.1), (r * .97, z + 4.1)], n, tile, angle=30); onion(m, c, z + 4.1, r * .97, 7.4, S['cap'], n, (12, 6, 3)[L], 1.1, fin=GOLDEN if L < 2 else None, fh=2.4, sharp=.28)
    if L < 2:
        for j in range(12): a = 2 * pi * (j + .5) / 12; t = (-sin(a), cos(a)); e = (c[0] + (r + .02) * cos(a), c[1] + (r + .02) * sin(a)); w = W((e[0] - t[0] * .5, e[1] - t[1] * .5), (e[0] + t[0] * .5, e[1] + t[1] * .5), z); w.quad(q, 0, 1, 1.0, 2.6, .06, turq); q.f([w.pt(0, 2.6, .06), w.pt(1, 2.6, .06), w.pt(.5, 3.2, .06)], turq)
    if L == 0:  # black street lanterns before the portal
        for y in (-13.0, 8.0):
            p = (19.0, y); m.add(lathe([(.22, g - .5), (.22, g + .3), (.1, g + .45), (.07, g + 3.0), (.10, g + 3.1), (.05, g + 3.7)], 8, p, False, True), BLACKM, angle=40, solid=False)
            for a in (0, 2 * pi / 3, 4 * pi / 3): e = (p[0] + .62 * cos(a), p[1] + .62 * sin(a)); m.add(tube([(p[0], p[1], g + 2.7), (p[0] + .4 * cos(a), p[1] + .4 * sin(a), g + 2.6), (*e, g + 2.95)], [.04, .035, .03], 5), BLACKM, angle=60, solid=False); lantern(q, (*e, g + 2.95), a, 1.5, 0, 2.95)
            lantern(q, (*p, g + 3.6), 0, 1.6, 0, 3.6)
    # side building by the road
    D = [(35.9, -1.6), (36.1, 5.1), (20.4, 5.5), (20.2, -1.2)]; D = D if area(D) > 0 else D[::-1]
    for a, b in zip(D, D[1:] + D[:1]): w = W(a, b, g); n = max(1, round(w.l / 3.4)); arches(q, w, n, -1, 4.6, 1.4, .8, 3.4, brown, S, L, brick, None, .3, .25, False); frieze(q, w, 3.75, 4.3, .06, tile) if L < 2 else None; (merlons(q, a, b, g + 4.6, .8, .6, .6, .25, tq, g, 2) if L == 0 else None)
    q.poly(D, g + 4.5, roof); q.flush()


# ---------------------------------------------------------------- Infinity Bridge
def infinity_bridge(m, L, F):
    """Two white steel arches that cross over the road: each springs from one side and lands on the other. The road itself belongs to the map."""
    white, joint, foot = st(0xf1f3f2, .28, .15, 12), st(0xdfe3e4, .3, .2), st(0xc9c6bd, .8); n = (56, 24, 10)[L]; X, Y, z0, H = 67.5, 30.5, -1.6, FT['souk'].get('arch', 44.0) - F.base
    for s in (-1, 1):
        R = []; r2 = []
        for i in range(n + 1):
            t = -1 + 2 * i / n; u = X * t; zz = z0 + (H - z0) * (1 - abs(t) ** 2.15); y = s * Y * (t * 1.18 - .18 * t ** 3) ; dt = .001; f = lambda t: Vector((X * t, s * Y * (t * 1.18 - .18 * t ** 3), z0 + (H - z0) * (1 - abs(t) ** 2.15))); d = (f(min(1, t + dt)) - f(max(-1, t - dt))).normalized(); p = f(t); side = d.cross(Vector((0, 0, 1))); side.z = 0; side.normalize(); up = side.cross(d).normalized(); a = 1.35 + 1.0 * abs(t) ** 1.5; b = 1.15 + .85 * abs(t) ** 1.5
            prof = ((-a, -b * .35), (-a * .45, -b), (a * .45, -b), (a, -b * .35), (a * .62, b), (-a * .62, b)) if L < 2 else ((-a, -b), (a, -b), (a, b), (-a, b)); R.append([tuple(p + side * x + up * y_) for x, y_ in prof]); r2.append((p, side, up, a, b))
        k = len(R[0])
        lens = [0]; [lens.append(lens[-1] + (r2[i + 1][0] - r2[i][0]).length) for i in range(n)]
        for j in range(k):
            g = (j + 1) % k; VV = [R[i][x] for i in range(n + 1) for x in (j, g)]; m.add((VV, [(2 * i + 1, 2 * i, 2 * i + 2, 2 * i + 3) for i in range(n)]), white, angle=40, solid=False, uv=[[(2, lens[i]), (0, lens[i]), (0, lens[i + 1]), (2, lens[i + 1])] for i in range(n)])
        if L < 2:  # line of light under each arch edge, coloured by oldtown.ts at night
            for sd in (-1, 1): m.add(tube([tuple(p + side * sd * a * .96 - up * b * .30) for p, side, up, a, b in r2], [.07] * (n + 1), 4, False, False), st(0xcfe6ff, .4, 0, 11), angle=60, solid=False)
        for e in (0, -1):
            p = r2[e][0]; q = Q(m); q.box((p.x, p.y, -3), (9.5, 7.0, 3.4), math.atan2(s * Y, X), foot, bottom=False); q.box((p.x, p.y, .4), (7.6, 5.4, .7), math.atan2(s * Y, X), foot); q.flush()
    if L < 2:
        q = Q(m); q.box((0, 0, H - 1.5), (6.0, 5.2, 2.5), 0, joint, bottom=True); q.flush()


# flag poles: map x, y, foot above the ground of the row's fort, length of the pole. oldtown.ts hangs the cloth on them
FLAGS = dict(al_fahidi_fort=[(-292.6, 2030.9, 11.4, 6.2), (-271.0, 2034.6, 0, 11.0), (-283.0, 2030.4, 0, 11.0)])
BUILD = dict(infinity_bridge=infinity_bridge, jumeirah_mosque=jumeirah_mosque, grand_mosque=grand_mosque, iranian_mosque=iranian_mosque,
    al_fahidi_mosque=al_fahidi_mosque, al_fahidi_west=fahidi_part('al_fahidi_west', 28), al_fahidi_south=fahidi_part('al_fahidi_south', 30), al_fahidi_north=fahidi_part('al_fahidi_north', 31), al_fahidi_mid=fahidi_part('al_fahidi_mid', 29), al_fahidi_gate=fahidi_part('al_fahidi_gate', 32), coffee_museum=coffee_museum, al_fahidi_fort=fort,
    abra_station_bur_dubai=st_bur, abra_station_old_souk=st_old, abra_station_deira=st_deira, abra_station_sabkha=st_sabkha, dhow_wharf=dhow_wharf, gold_souk=gold_souk, spice_souk=spice_souk, perfume_souk=perfume_souk, textile_souk=textile_souk,
    **{k: seef_part(k, 51 + j, 6) for j, k in enumerate(('al_seef_west', 'al_seef_west2', 'al_seef_mid2', 'al_seef_mid', 'al_seef_east2', 'al_seef_east', 'al_seef_end'))}, al_seef_marina=al_seef_marina,
    shindagha_south=shin_part(['shindagha_south'], 61, 260, lambda b: b['i'] != 18816, visitor), shindagha_visitor=shin_part(['shindagha_visitor'], 60, 330, lambda b: True), shindagha_saeed=shin_part(['shindagha_saeed'], 62, 260, lambda b: True), shindagha_north=shin_part(['shindagha_north'], 63, 260, lambda b: True), shindagha_far=shin_part(['shindagha_far'], 64, 260, lambda b: True))


def fit(m):
    """Plain surfaces need no wall coordinates, plaster takes its place from the model."""
    for a, items in m.group.items(): m._flush(items, 0, 0, a)
    m.group = {}
    for _, _, d in m.out: k = d['part'][:, 0].round(); u = d['uv']; u[np.isin(k, (0, 11, 12, GRAIN))] = 0; p = k == PL; u[p] = np.stack([0 * u[p, 0], np.clip(u[p, 1], -1, 4)], 1)  # plaster keeps the height above the ground
def hang(f, lamps):
    """Write the lanterns into the node near: x, height, z, ground below, in the axes of the file."""
    import struct
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); node = next(q for q in j['nodes'] if q['name'] == 'near'); node['extras'] = dict(lamps=[round(v, 2) for x, y, z, g in lamps for v in (x, z, -y, g)]); t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); r = b[20 + n:]
    open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 20 + len(t) + len(r)) + struct.pack('<I4s', len(t), b'JSON') + t + r)


def main():
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); rows = {r['id']: r for r in json.load(open(os.path.join(HERE, '../../data/sights/oldtown.json')))['landmarks']}; size = {}
    for i in ids or BUILD:
        t0 = time.time(); reset(); n = []; ext = []; F = Frame(rows[i])
        for L, name in enumerate(('near', 'mid', 'far')):
            m = Model(); m.lamps = []; BUILD[i](m, L, F); V = np.concatenate([np.asarray(it[0], float).reshape(-1, 3) for g in m.group.values() for it in g]); j = V[V[:, 2].argmax()]
            if L == 0: top = j; lamps = m.lamps
            elif j[2] < top[2] * .985: x, y, z = top; m.add(([(x - .12, y, z * .8), (x + .12, y, z * .8), (x, y, z), (x, y - .12, z * .8), (x, y + .12, z * .8)], [(0, 1, 2), (1, 0, 2), (3, 4, 2), (4, 3, 2)]), st(0x9a8a6a, .6), solid=False)  # mast or finial, so the top stays where it is
            fit(m); ob, t = to_object(name, m, 5, (40, 40, 64)[L], True, .5, True, 30); n.append(t); c = np.array([v.co for v in ob.data.vertices]); ext.append((c.min(0), c.max(0)))
        f = os.path.join(out, f'landmarks_{i}.glb'); export(f); hang(f, lamps); a, b = ext[0]; size[i] = dict(size=[round(float(b[0] - a[0]), 1), round(float(b[1] - a[1]), 1)], mid=[round(float(a[0] + b[0]) / 2, 2), round(float(a[1] + b[1]) / 2, 2)], height=round(float(b[2]), 1))
        print(f'[landmarks] {i:18s} near {n[0]:6d} mid {n[1]:5d} far {n[2]:5d}  {time.time() - t0:.1f}s  ' + json.dumps(size[i]) + ' z ' + ' '.join(f'{e[1][2] / ext[0][1][2]:.3f}' for e in ext) + ' x ' + ' '.join(f'{(e[1][0] - e[0][0]) / (b[0] - a[0]):.2f}' for e in ext), flush=True)


if __name__ == '__main__': main()
