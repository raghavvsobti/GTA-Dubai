"""Shapes for the nature sights: the ground of the map, soft cloth, mud houses, animals, flowers, sand and stone. The kit under it is art/blender/landmarks.py.

Each sight has a frame: x along `rot`, y to its left, z up, metres, z 0 at the terrain under its middle. `Site.g` gives the ground of the finished
map tiles there, on the same triangles as the game, so nothing floats or sinks. Outlines come from sights_nature_plans.json (OpenStreetMap and Overture).

Facade kinds 90 to 99, drawn in src/render/models/sights/nature.ts: 90 wind blown sand, 91 flowers, 92 loose stones and stone walls,
93 mosaic of the dam, 94 mud plaster, 95 palm leaf mats, 96 woven cloth, 97 bare Hajar rock, 98 white letters in floodlight, 99 still water in a basin.
Kinds 90, 91, 92, 95 and 96 read the wall coordinates as metres.
"""
import functools, gzip, json, os, shapely, sys
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from landmarks_city import *
HERE = os.path.dirname(os.path.abspath(__file__))  # the import above brings its own
from mathutils import noise
from mathutils.geometry import delaunay_2d_cdt
ROOT = os.path.normpath(os.path.join(HERE, '../..')); PLANS = json.load(open(os.path.join(HERE, 'sights_nature_plans.json'), encoding='utf8'))


@functools.lru_cache(None)
def tile(tx, ty):
    d = json.load(gzip.open(f'{ROOT}/public/world/t/{tx}_{ty}.json.gz')); n, k = d['hn'], d['hm']; w = n + 2 * k; h = np.array(d['h'], float).reshape(w, w); h[:, 0] = np.cumsum(h[:, 0]); return n, k, np.cumsum(h, 1) / 10


def ground(x, y):
    """Terrain height on the triangles of the game (terrainAt in src/core/world.ts)."""
    tx, ty = math.floor(x / 1000), math.floor(y / 1000); n, k, h = tile(tx, ty); c = 1000 / (n - 1); w = len(h); u = min(w - 1.0001, max(0, (x - tx * 1000) / c + k)); v = min(w - 1.0001, max(0, (y - ty * 1000) / c + k)); i, j = int(u), int(v); p, q = u - i, v - j
    a, b, d, e = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]; return float(a + (b - a) * p + (e - b) * q if p >= q else a + (d - a) * q + (e - d) * p)


@functools.lru_cache(None)
def pavements(tx, ty):
    """Pavement outlines of a map tile, in world metres."""
    out = []
    for rings in json.load(gzip.open(f'{ROOT}/public/world/t/{tx}_{ty}.json.gz')).get('sw', []):
        R = [np.cumsum(np.array(r, float).reshape(-1, 2), 0) / 10 + (tx * 1000, ty * 1000) for r in rings]; g = shapely.make_valid(shapely.Polygon(R[0], [q for q in R[1:] if len(q) > 2])); out += [q for q in getattr(g, 'geoms', [g]) if q.area > .05]
    return out


@functools.lru_cache(None)
def picture(tx, ty):
    from PIL import Image
    f = f'{ROOT}/public/world/sat/{tx}_{ty}.webp'; a = np.asarray(Image.open(f).convert('RGB'), float) / 255; return np.where(a < .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def soil(x, y):
    """Colour of the open ground in the map there, linear (Sentinel-2)."""
    try: a = picture(math.floor(x / 1000), math.floor(y / 1000))
    except OSError: return lin(0xc9a77c)
    n = len(a); i = min(n - 1, max(0, int((x % 1000) / 1000 * n))); j = min(n - 1, max(0, int((1 - (y % 1000) / 1000) * n))); return tuple(a[max(0, j - 1):j + 2, max(0, i - 1):i + 2].reshape(-1, 3).mean(0))


class Site:
    def __init__(s, plan, x, y, rot): s.x, s.y, s.a = x, y, math.radians(rot); s.z = ground(x, y); s.plan = PLANS.get(plan, {})
    def L(s, p): return rot((p[0] - s.x, p[1] - s.y), -s.a)
    def W(s, p): q = rot((p[0], p[1]), s.a); return q[0] + s.x, q[1] + s.y
    def g(s, x, y): return ground(*s.W((x, y))) - s.z
    def soil(s, x, y): return soil(*s.W((x, y)))
    def rows(s, layer, cls=None, shape=None): return [(r[0], r[1], r[2], [[s.L(p) for p in q] for q in r[3:]]) for r in s.plan.get(layer, []) if (cls is None or r[0] in cls) and (shape is None or r[2] == shape)]
    def roads(s): return [(c, hw, [s.L(p) for p in P], o) for c, hw, P, o in s.plan.get('road', [])]
    @functools.cached_property
    def _segs(s): return np.array([[*a, *b, hw] for _, hw, P, _ in s.roads() for a, b in zip(P, P[1:])]).reshape(-1, 5)
    @functools.cached_property
    def _walks(s):
        x, y = math.floor(s.x / 1000), math.floor(s.y / 1000); return shapely.STRtree([g for i in (-1, 0, 1) for j in (-1, 0, 1) if os.path.exists(f'{ROOT}/public/world/t/{x + i}_{y + j}.json.gz') for g in pavements(x + i, y + j)])
    def road(s, x, y, walk=True):
        """Distance to the edge of the nearest road or pavement, below 0 on it."""
        q = s._segs
        if walk and len(s._walks.geometries): p = shapely.Point(s.W((x, y))); i, d = s._walks.query_nearest(p, return_distance=True); return min(s.road(x, y, False), float(d[0]) if d[0] > 0 else -float(s._walks.geometries[i[0]].exterior.distance(p)))
        if not len(q): return 1e9
        d = q[:, 2:4] - q[:, :2]; r = np.array([x, y]) - q[:, :2]; t = np.clip((r * d).sum(1) / np.maximum((d * d).sum(1), 1e-9), 0, 1); return float((np.linalg.norm(r - d * t[:, None], axis=1) - q[:, 4]).min())


# ---------------------------------------------------------------- plane geometry
def inside(P, x, y):
    c = False; j = len(P) - 1
    for i in range(len(P)):
        a, b = P[i], P[j]
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]: c = not c
        j = i
    return c


def edge(P, x, y, closed=True):
    A = np.array(P, float); B = np.roll(A, -1, 0) if closed else A[1:]; A = A if closed else A[:-1]; d = B - A; r = np.array([x, y]) - A; t = np.clip((r * d).sum(1) / np.maximum((d * d).sum(1), 1e-9), 0, 1); return float(np.linalg.norm(r - d * t[:, None], axis=1).min())


def even(P, step, closed=False):
    """Points every `step` metres along a line."""
    P = [tuple(p) for p in P] + ([tuple(P[0])] if closed else []); d = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(P, P[1:])])]); n = max(1, round(d[-1] / step)); s = np.linspace(0, d[-1], n + 1); X, Y = np.array(P).T[:2]; Q = list(zip(np.interp(s, d, X).tolist(), np.interp(s, d, Y).tolist())); return Q[:-1] if closed else Q


def smooth_line(P, k=2, closed=False):
    for _ in range(k): P = [q for a, b in zip(P, P[1:] + (P[:1] if closed else [])) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))]
    return P


def fill(P, step, holes=(), band=0):
    """Triangles over an outline with extra points inside: vertices, faces and the distance of each vertex from the edge."""
    P = ccw([tuple(p) for p in P]); V = list(P); loops = [list(range(len(P)))]
    for h in holes: k = len(V); h = ccw([tuple(p) for p in h])[::-1]; V += h; loops.append(list(range(k, k + len(h))))
    x0, y0 = min(p[0] for p in P), min(p[1] for p in P); x1, y1 = max(p[0] for p in P), max(p[1] for p in P); r = np.random.default_rng(len(P))
    for i, x in enumerate(np.arange(x0 + step / 2, x1, step)):
        for y in np.arange(y0 + step * (.5 if i % 2 else .25), y1, step):
            q = (x + float(r.uniform(-.2, .2)) * step, y + float(r.uniform(-.2, .2)) * step)
            if band and inside(P, *q):  # move to the nearest line at a whole number of bands from the edge
                for _ in range(3): d = edge(P, *q); e = .05; gx, gy = edge(P, q[0] + e, q[1]) - d, edge(P, q[0], q[1] + e) - d; l = math.hypot(gx, gy); q = (q[0] + gx / l * (max(1, round(d / band)) * band - d), q[1] + gy / l * (max(1, round(d / band)) * band - d)) if l > e * .7 else q
            if inside(P, *q) and edge(P, *q) > step * (.25 if band else .45) and (not band or all((q[0] - v[0]) ** 2 + (q[1] - v[1]) ** 2 > step * step * .16 for v in V[-260:])) and not any(inside(h, *q) or edge(h, *q) < step * .45 for h in holes): V.append(q)
    R = delaunay_2d_cdt([Vector(v) for v in V], [], loops, 1 if not holes else 2, 1e-4); V = [tuple(v) for v in R[0]]; F = [tuple(f) for f in R[2] if len(f) == 3]; F = [f if (V[f[1]][0] - V[f[0]][0]) * (V[f[2]][1] - V[f[0]][1]) - (V[f[2]][0] - V[f[0]][0]) * (V[f[1]][1] - V[f[0]][1]) > 0 else f[::-1] for f in F]
    if holes: F = [f for f in F if inside(P, *np.mean([V[i] for i in f], 0)) and not any(inside(h, *np.mean([V[i] for i in f], 0)) for h in holes)]
    return V, F, [min([edge(P, *v)] + [edge(h, *v) for h in holes]) for v in V]


def surf(m, V, F, style, col=None, uv=None, angle=60, two=False):
    """Free triangles or quads with coordinates in metres. two adds the back."""
    U = [[(V[i][0], V[i][1]) for i in f] for f in F] if uv is None else [[uv[i] for i in f] for f in F]; m.add((V, F), style, angle=angle, solid=False, uv=U, col=col)
    if two: m.add((V, [f[::-1] for f in F]), style, angle=angle, solid=False, uv=[u[::-1] for u in U], col=col)


def sheet(m, f, nu, nv, style, col=None, uv=None, angle=60, two=False):
    """Bent sheet through f(u, v), u and v from 0 to 1. The front looks along du x dv."""
    V = [tuple(f(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]; w = nu + 1; F = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    U = None if uv is None else [uv(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; surf(m, V, F, style, [col(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)] if col else None, U, angle, two)


def strip(m, A, B, style, col=None, uv=None, gap=()):
    """Band between two lines with the same number of points, seen from above when A lies right of B."""
    n = len(A); V = [tuple(p) for p in A] + [tuple(p) for p in B]; surf(m, V, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1) if i not in gap and i + 1 not in gap], style, col, uv)


def n2(x, y, s=0.0): return .5 + .5 * noise.noise(Vector((x, y, s)))


def stone(m, c, r, style, seed, flat=.75, rich=True, col=None):
    """A broken block: a bent icosahedron, 20 triangles, or 8 when small."""
    q = np.random.default_rng(seed); t = (1 + 5 ** .5) / 2
    if rich: V = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]; F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]; k = 1.9
    else: V = [(1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]; F = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]; k = 1.0
    a = float(q.uniform(0, 6.28)); s = q.uniform(.72, 1.28, (len(V), 3)); e = q.uniform(.8, 1.25, 2); W = []
    for v, w in zip(V, s): x, y = rot((v[0] * w[0] * e[0], v[1] * w[1] * e[1]), a); W.append((c[0] + x * r / k, c[1] + y * r / k, c[2] + v[2] * w[2] * r / k * flat))
    b = float(q.uniform(.72, 1.18)); cc = tuple(x * b for x in (col or style[:3])); m.add((W, F), (*cc, *style[3:]), angle=22, solid=False, uv=[[(W[i][0] + W[i][2] * .5, W[i][1] + W[i][2]) for i in f] for f in F])


# ---------------------------------------------------------------- lettering
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
@functools.lru_cache(None)
def glyphs(s, depth, res):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.font = bpy.data.fonts.load(FONT, check_existing=True); c.align_x = 'CENTER'; c.extrude = depth / 2; c.resolution_u = res; o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = [tuple(v.co) for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(o); return V, F
def text(m, s, o, right, h, style, depth=.05, res=2, up=(0, 0, 1)):
    """Sign lettering, h metres high, centred at o. It faces right x up. Arabic comes as presentation forms in visual order."""
    V, F = glyphs(s, depth / (h / .73), res); k = h / .73; r = Vector(right).normalized(); u = Vector(up); n = r.cross(u); m.add(([tuple(Vector(o) + r * v[0] * k + u * v[1] * k + n * v[2] * k) for v in V], F), style, angle=30, solid=False)


# ---------------------------------------------------------------- mud, stone, palm leaf
MUD, MUDP, MUDL = st(0xc4a57c, .93, 0, 94), st(0xcfb48c, .93, 0, 94), st(0xd9c39d, .93, 0, 94); RUB, RIP = st(0x9a9284, .85, 0, 92), st(0x7b7068, .97, 0, 92); ARISH, WOOD, WOODD = st(0xb79a68, .95, 0, 95), st(0x6f4f33, .8), st(0x4a3423, .8); SHADE = st(0x17130f, .9)


def wallz(m, a, b, z0, z1, t, style, top=None, foot=0.0):
    """A thick wall between two points with a soft top. z0 and z1 for each end or one number."""
    a, b = Vector(a), Vector(b); d = (b - a); l = d.length
    if l < .05: return
    d /= l; n = Vector((d.y, -d.x)); z0 = z0 if hasattr(z0, '__len__') else (z0, z0); z1 = z1 if hasattr(z1, '__len__') else (z1, z1); R = []
    for p, lo, hi in ((a - d * t * .3, z0[0], z1[0]), (b + d * t * .3, z0[1], z1[1])): R.append([(*(p + n * (t / 2 + foot)), lo), (*(p + n * t / 2), hi - .12), (*(p + n * t * .28), hi), (*(p - n * t * .28), hi), (*(p - n * t / 2), hi - .12), (*(p - n * (t / 2 + foot)), lo)])
    V = R[0] + R[1]; k = 6; F = [(i, k + i, k + i + 1, i + 1) for i in range(k - 1)]; h = max(z1[0] - z0[0], .2); v = [0, h, h + .15, h + .5, h + .6, h * 2 + .6]; m.add((V, F), style, angle=40, solid=False, uv=[[(0, v[i]), (l, v[i]), (l, v[i + 1]), (0, v[i + 1])] for i in range(k - 1)]); m.add((V, [tuple(range(k))[::-1], tuple(range(k, 2 * k))]), style, angle=30, solid=False)


def opening(m, a, b, z0, z1, fill_, frame, deep=.22, L=0, arch=False):
    """Door or window in the wall that runs from a to b (seen from its right): reveal, leaf and a wooden frame."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); n = Vector((d.y, -d.x)); l = (b - a).length; q = lambda x, z, o: (*(a + d * x + n * o), z)
    m.add(([q(0, z0, .03), q(l, z0, .03), q(l, z1, .03), q(0, z1, .03)], [(0, 1, 2, 3)]), SHADE, solid=False)
    if L == 0:
        w = .1
        for x0, x1, y0, y1 in ((-w, 0, z0, z1 + w), (l, l + w, z0, z1 + w), (0, l, z1, z1 + w)): V = [q(x, z, o) for o in (0, .12) for x, z in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; m.add((V, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), frame, angle=20, solid=False)
        if fill_: m.add(([q(.04, z0, .06), q(l - .04, z0, .06), q(l - .04, z1 - .04, .06), q(.04, z1 - .04, .06)], [(0, 1, 2, 3)]), fill_, solid=False); [m.add(([q(l * k - .03, z0, .085), q(l * k + .03, z0, .085), q(l * k + .03, z1, .085), q(l * k - .03, z1, .085)], [(0, 1, 2, 3)]), frame, solid=False) for k in ((.25, .5, .75) if l > .8 else (.5,))]


def house(m, P, z, h, L, seed=0, style=MUD, foot=None, front=None, beams=True, crown=False, sink=1.2):
    """Mud house on an outline: battered walls, a parapet round the roof, roof beams that stick out, water spouts, a door and small windows."""
    q = np.random.default_rng(seed); P = ccw([tuple(p) for p in P]); c = centre(P); T = off(P, -.16); n = len(P)
    skin(m, [at(P, z - sink), at(P, z), at(T, z + h)], style, v=[-sink, 0, h], angle=30)
    if L == 2: m.add((at(T, z + h), [tuple(range(n))]), style, solid=False); return
    I = off(T, -.32); m.add(loft([at(T, z + h), at(off(T, -.05), z + h + .09), at(off(T, -.27), z + h + .09), at(I, z + h), at(I, z + h - .42)], False, False), style, angle=50, solid=False); m.add((at(I, z + h - .42), [tuple(range(n))]), st(0xb99f78, .96, 0, 94), solid=False)
    if foot: skin(m, [at(off(P, .05), z - sink), at(off(P, .05), z + foot), at(off(P, -.02), z + foot + .08)], RUB, v=[-sink, foot, foot + .1], angle=30)
    long_ = max(range(n), key=lambda i: math.dist(P[i], P[(i + 1) % n])); fr = long_ if front is None else front % n
    for i in range(n):
        a, b = Vector(P[i]), Vector(P[(i + 1) % n]); l = (b - a).length; d = (b - a).normalized(); nn = Vector((d.y, -d.x))
        if l < 2.2: continue
        at_ = lambda x, w: (tuple(a + d * (x - w / 2) - nn * .02), tuple(a + d * (x + w / 2) - nn * .02))
        if i == fr: opening(m, *at_(l * .5, 1.05), z, z + 1.95, st(0x6a4a2e, .8), WOODD, L=L)
        xs = [l * k / max(1, round(l / 3.2)) for k in range(1, round(l / 3.2))] if i != fr else [l * .22, l * .78] if l > 5 else []
        for x in xs: opening(m, *at_(x, .62), z + 1.15, z + 1.95, st(0x71543a, .8), WOODD, L=L)
        if crown and l > 1.5:
            k = max(2, round(l / 1.1)); [m.add(box((*(a + d * (l * (j + .5) / k) - nn * .32), z + h + .3), (l / k * .55, .28, .5), math.atan2(d.y, d.x)), style, .05 if L == 0 else 0, solid=False) for j in range(k)]
        if L == 0 and beams:
            k = max(2, round(l / .95)); [bar(m, (*(a + d * (l * (j + .5) / k) - nn * .3), z + h - .62), (*(a + d * (l * (j + .5) / k) + nn * float(q.uniform(.22, .42))), z + h - .62), .055, WOOD, 5, cap=True) for j in range(k)]
        if L == 0 and l > 4: x = l * float(q.uniform(.3, .7)); m.add(box((*(a + d * x + nn * .22), z + h - .28), (.16, .75, .12), math.atan2(d.y, d.x)), WOODD, solid=False)


def barasti(m, c, a, l, w, z, L, seed=0, stone_=1.35, h=2.1, rise=1.35, open_=False):
    """Palm leaf house: low stone walls, or posts when open, and a steep roof of leaf mats over wooden poles."""
    P = lambda x, y, z_: (*(Vector(c) + Vector(rot((x, y), a))), z + z_); q = np.random.default_rng(seed); hw, hl = w / 2, l / 2
    for s in (-1, 1):  # roof
        f = lambda u, v, s=s: P((-hl - .35 + u * (l + .7)) * s, s * -(hw + .45) * (1 - v), h - .22 + (rise + .22) * v + (.05 * n2(u * l * 1.3, v * 3, seed) if L == 0 else 0)); sheet(m, f, (10, 3, 1)[L], (3, 1, 1)[L], ARISH, uv=lambda u, v: (u * l, v * w * .7), two=L < 2)
        x = s * (hl + .02); m.add(([P(x, -hw, h - .1), P(x, hw, h - .1), P(x, 0, h + rise - .05)][::s], [(0, 1, 2)]), ARISH, solid=False, uv=[[(-hw, 0), (hw, 0), (0, rise)][::s]])
    if L < 2: [bar(m, P(-hl - .3, y, z_), P(hl + .3, y, z_), .05, WOOD, 4) for y, z_ in ((0, h + rise + .02), (-hw * .5, h + rise * .52), (hw * .5, h + rise * .52))] if L == 0 else None
    if open_:
        [bar(m, P(x, y, -.4), P(x, y, h), .07, WOOD, 6 if L == 0 else 3) for x in np.linspace(-hl, hl, max(2, round(l / 2.4) + 1)) for y in (-hw, hw)] if L < 2 else None; return
    C = [(-hl, -hw), (hl, -hw), (hl, hw), (-hl, hw)]
    for i in range(4):
        p, r = C[i], C[(i + 1) % 4]; g = (.38, .62) if i == 0 else (0, 0); A, B = P(*p, 0)[:2], P(*r, 0)[:2]; k = lambda t: tuple(Vector(A).lerp(Vector(B), t))
        for t0, t1 in ((0, g[0]), (g[1], 1)) if i == 0 else ((0, 1),): wallz(m, k(t0), k(t1), z - .8, z + stone_, .42, RUB); wall(m, k(t0), k(t1), z + stone_ - .1, z + h, ARISH, 0) if h > stone_ + .15 else None
    if L < 2: m.add(([P(-hl * .24, -hw + .1, 0), P(hl * .24, -hw + .1, 0), P(hl * .24, -hw + .1, h), P(-hl * .24, -hw + .1, h)], [(0, 1, 2, 3)]), SHADE, solid=False)


def fence_arish(m, s, P, h, L, closed=False, seed=0, tilt=.05):
    """Fence of palm leaf stems between two rails. The top is ragged."""
    q = np.random.default_rng(seed); Q = even(P, (1.5, 4.5, 14.0)[L], closed); Q = Q + Q[:1] if closed else Q; k = 0.0
    for a, b in zip(Q, Q[1:]):
        l = math.dist(a, b); za, zb = s.g(*a), s.g(*b); ha, hb = (h + float(q.uniform(-.13, .13)) if L == 0 else h for _ in range(2)); V = [(*a, za - .3), (*b, zb - .3), (*b, zb + hb), (*a, za + ha)]; surf(m, V, [(0, 1, 2, 3)], ARISH, uv=[(k, 0), (k + l, 0), (k + l, h), (k, h)], two=True); k += l
        if L == 0: [bar(m, (*a, za + z), (*b, zb + z), .035, WOOD, 4) for z in (h * .66,)]
        if L < 2: bar(m, (*a, za - .3), (*a, za + h + .2), .05, WOOD, 4)


def tower(m, c, z, r, h, L, seed=0, foot=1.5):
    """Round watch tower: rubble foot, plaster above, small loopholes and a crown."""
    n = (28, 16, 8)[L]; o = [(c[0] + cos(2 * pi * i / n), c[1] + sin(2 * pi * i / n)) for i in range(n)]; R = lambda k, z_: [(c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k, z + z_) for p in o]
    skin(m, [R(r * 1.12, -2.5), R(r * 1.1, 0), R(r * 1.05, foot)], RUB, v=[-2.5, 0, foot], angle=50); skin(m, [R(r * 1.04, foot), R(r * .97, h * .55), R(r * .9, h)], MUD, v=[foot, h * .55, h], angle=50)
    skin(m, [R(r * .9, h), R(r * .94, h + .12), R(r * .94, h + .3), R(r * .8, h + .3), R(r * .8, h - .7)], MUDP, angle=30); m.add((R(r * .8, h - .7), [tuple(range(n))]), MUD, solid=False)
    k = (14, 10, 0)[L]
    for i in range(k): t = 2 * pi * (i + .5) / k; m.add(box((c[0] + r * .87 * cos(t), c[1] + r * .87 * sin(t), z + h + .58), (.3, r * .87 * 2 * pi / k * .55, .62), t), MUDP, .05 if L == 0 else 0, solid=False)
    if L == 0:
        for i in range(9): t = 2 * pi * i / 9 + .3; rr = r * .965; p = Vector((c[0] + rr * cos(t), c[1] + rr * sin(t))); d = Vector((-sin(t), cos(t))); m.add(box((*p, z + h * .62), (.3, .16, .62), t), SHADE, solid=False)
        for i in range(10): t = 2 * pi * i / 10; bar(m, (c[0] + r * .8 * cos(t), c[1] + r * .8 * sin(t), z + h - .45), (c[0] + (r * .9 + .5) * cos(t), c[1] + (r * .9 + .5) * sin(t), z + h - .45), .06, WOOD, 5, cap=True)


# ---------------------------------------------------------------- cloth
def cloth(c, *_): return st(c, .92, 0, 96)
def tent(m, c, a, l, w, z, L, seed=0, col=0x2a2320, poles=3, h=3.0, eave=1.75, inner=0xb06a3c, free=lambda x, y: True):
    """Bedouin tent: a long roof of woven strips that hangs between its poles, closed on three sides, ropes and pegs."""
    P = lambda x, y, z_: (*(Vector(c) + Vector(rot((x, y), a))), z + z_); hl, hw = l / 2, w / 2; px = np.linspace(-hl * .72, hl * .72, poles)
    def top(x, y):
        r = max(0.0, 1 - abs(y) / hw); k = max(0, 1 - min(abs(x - p) for p in px) / (hl * 1.44 / max(1, poles - 1)) * 1.5) if poles > 1 else 1 - abs(x) / hl; e = max(0, (abs(x) - hl * .72) / (hl * .28)); return eave + (h - eave) * r ** .8 * (.80 + .20 * k) * (1 - .55 * e ** 1.5) - .12 * sin(pi * r) * (1 - k)
    nu, nv = ((20, 6), (6, 4), (4, 2))[L]; f = lambda u, v, o=0.0: P(-hl + u * l, -hw + v * w, top(-hl + u * l, -hw + v * w) - o); s = cloth(col)
    V = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; U = [(j / nv * w, i / nu * l) for j in range(nv + 1) for i in range(nu + 1)]; T = [t for j in range(nv) for i in range(nu) for q in [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i)] for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))]; surf(m, V, T, s, uv=U)
    if L < 2: surf(m, V, [t[::-1] for t in T], cloth(inner), uv=U)
    for A, B in (((hl, hw), (-hl, hw)), ((-hl, hw), (-hl, -hw * .55)), ((hl, -hw * .55), (hl, hw))):  # back and sides
        k = max(1, round(math.dist(A, B) / (1.6, 4, 20)[L])); V = []; U = []
        for i in range(k + 1):
            x, y = A[0] + (B[0] - A[0]) * i / k, A[1] + (B[1] - A[1]) * i / k; g = .1 * (i % 2) if L == 0 else 0; n = Vector((x, y)).normalized(); V += [P(x + n.x * g, y + n.y * g, -.1), P(x, y, top(x, y) - .02)]; U += [(0, i * 1.6), (eave, i * 1.6)]
        F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(k)]; surf(m, V, F, s, uv=U, two=True)
    if L == 0:
        for x in px: bar(m, P(x, 0, 0), P(x, 0, h + .12), .06, WOOD, 6)
        for x in np.linspace(-hl, hl, poles + 2): bar(m, P(x, -hw, 0), P(x, -hw, eave + .05), .045, WOOD, 5); [bar(m, P(x, y_ * hw, eave), P(x * 1.04, y_ * (hw + 2.0), .02), .012, st(0xcfc4a8, .9), 3) for y_ in (-1, 1) if free(*P(x * 1.04, y_ * (hw + 2.0), 0)[:2])]


def rug(m, c, a, l, w, z, col, L=0):
    P = lambda x, y: (*(Vector(c) + Vector(rot((x, y), a))), z); V = [P(-l / 2, -w / 2), P(l / 2, -w / 2), P(l / 2, w / 2), P(-l / 2, w / 2)]; surf(m, V, [(0, 1, 2, 3)], cloth(col), uv=[(-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)])


def cushion(m, c, a, s, col, bevel=True): m.add(box((c[0], c[1], c[2] + s[2] / 2), s, a), cloth(col), min(s) * .3 if bevel else 0, 1, solid=False)
def low_table(m, c, a, L): m.add(box((c[0], c[1], c[2] + .33), (1.5, .75, .07), a), WOOD, solid=False); [m.add(box((*(Vector(c[:2]) + Vector(rot((x, y), a))), c[2] + .15), (.07, .07, .3), a), WOODD, solid=False) for x in (-.65, .65) for y in (-.3, .3)] if L == 0 else None


# ---------------------------------------------------------------- animals
def body(m, M, rows, style, n, col=None):
    """Loft along x: rows of (x, z, half width, half height), M turns model points into the frame."""
    R = [[M((x, w * sin(2 * pi * k / n), z + h * cos(2 * pi * k / n))) for k in range(n)] for x, z, w, h in rows]; m.add(loft(R), style, angle=80, solid=True, col=None if col is None else [col(x, k, n) for x, *_ in rows for k in range(n)])


def limb(m, M, pts, r, style, n): m.add(tube([M(p) for p in pts], r, n), style, angle=80, solid=True)
def frame(c, a, k=1.0): return lambda p: (c[0] + (p[0] * cos(a) - p[1] * sin(a)) * k, c[1] + (p[0] * sin(a) + p[1] * cos(a)) * k, c[2] + p[2] * k)


def camel(m, c, a, L, seed=0, sit=False, k=1.0, saddle=0xa8322a):
    """Dromedary, 2.1 m at the hump. Sitting camels fold their legs under the body."""
    q = np.random.default_rng(seed); b = lin(int(q.choice([0xb98d5c, 0xc9a26e, 0xa57a4c, 0xd1b487]))); s = (*b, .95, 0, 0); d = (*mul(b, .72), .95, 0, 0); n = (10, 6, 4)[L]; M = frame((c[0], c[1], c[2] - (.90 * k if sit else 0)), a, k); t = float(q.uniform(-.25, .25))
    body(m, M, [(-1.02, 1.28, .10, .12), (-.90, 1.30, .28, .32), (-.55, 1.33, .36, .40), (-.18, 1.42, .39, .47), (.05, 1.50, .37, .52), (.30, 1.40, .37, .46), (.62, 1.26, .34, .42), (.90, 1.22, .24, .32), (1.02, 1.24, .12, .17)], s, n)
    body(m, M, [(-.34, 1.75, .05, .05), (-.2, 1.86, .19, .16), (.02, 1.97, .2, .2), (.22, 1.86, .19, .16), (.38, 1.74, .05, .05)], (*mul(b, .85), .97, 0, 0), max(4, n - 2))  # hump
    limb(m, M, [(.80, 0, 1.18), (1.10, t * .2, 1.02), (1.36, t * .5, 1.20), (1.52, t * .8, 1.60), (1.58, t, 1.94), (1.64, t, 2.02)], [.21, .19, .155, .125, .11, .09], s, n)
    body(m, M, [(1.50, 2.02, .07, .08), (1.62, 2.06, .12, .13), (1.80, 2.03, .10, .11), (1.98, 1.96, .075, .085), (2.08, 1.92, .05, .055)], s, max(4, n - 2))
    if L == 0: [m.add(box(M((1.54, y, 2.18)), (.05 * k, .05 * k, .11 * k), a), d, solid=False) for y in (-.09, .09)]; limb(m, M, [(-1.02, 0, 1.34), (-1.12, 0, 1.1), (-1.12, .02, .8)], [.035, .025, .04], d, 5)
    for x, y in ((.66, .2), (.66, -.2), (-.66, .21), (-.66, -.21)):
        if sit: limb(m, M, [(x, y, 1.05), (x + (.42 if x > 0 else -.1), y * 1.5, .90), (x - .3, y * 1.6, .84)], [.13, .09, .07], d, max(4, n - 4)) if L < 2 else None
        else: f = float(q.uniform(-.08, .08)); r = [.155, .10, .075, .058, .06, .09]; limb(m, M, [(x, y, 1.15), (x + (.02 if x > 0 else .10), y, .78), (x + (0 if x > 0 else -.02), y, .58), (x + f * .5, y, .30), (x + f, y, .10), (x + f + .03, y, .0)], r, d, max(4, n - 4))
    if saddle:
        sheet(m, lambda u, v: M((-.42 + u * .86, (.44 if v < .5 else .44) * sin((v - .5) * 2.7) * 1.02, 1.36 + .66 * cos((v - .5) * 2.7) + .04 * sin(pi * u))), 3 if L < 2 else 1, (8, 4, 2)[L], cloth(saddle), uv=lambda u, v: (v * 1.4, u * .9), two=False)
        if L == 0: [m.add(cyl(M((x, -.24, 2.02)), M((x, .24, 2.02)), .09 * k, n=7), cloth(0xd9a441), angle=60, solid=False) for x in (-.40, .42)]


def antelope(m, c, a, L, seed=0, kind='oryx', graze=False, k=1.0):
    """Arabian oryx: white with dark legs and two long straight horns. Gazelle: sand coloured, white below, short horns."""
    o = kind == 'oryx'; q = np.random.default_rng(seed); s = st(0xf0e9da, .9) if o else st(0xc18f5c, .9); leg = st(0x3a2c22, .9) if o else st(0xd2ab7c, .9); dark = st(0x2c231d, .85); n = (10, 6, 4)[L]; k *= 1.0 if o else .66; M = frame(c, a, k); t = float(q.uniform(-.3, .3)); up = lin(0xc18f5c); lo = lin(0xf2ead9)
    col = None if o else (lambda x, j, n_: up if cos(2 * pi * j / n_) > -.35 else lo)
    body(m, M, [(-.70, .84, .06, .08), (-.62, .84, .17, .20), (-.35, .82, .21, .24), (0, .80, .21, .25), (.32, .82, .20, .26), (.52, .87, .15, .22), (.62, .92, .09, .13)], s, n, col)
    N = [(.52, 0, .92), (.70, t * .2, .86), (.86, t * .4, .52), (.94, t * .5, .24)] if graze else [(.50, 0, .94), (.66, t * .15, 1.10), (.76, t * .4, 1.28), (.80, t * .5, 1.36)]
    limb(m, M, N, [.17, .13, .095, .085], s, n); h = Vector(N[-1]); f = Vector((.35, t * .3, -.93)).normalized() if graze else Vector((.93, t * .6, -.36)).normalized()
    m.add(tube([M(h - f * .06), M(h + f * .06), M(h + f * .20), M(h + f * .33)], [.06 * k, .092 * k, .07 * k, .042 * k], n), s, angle=80, solid=True)
    if L < 2:
        if o: m.add(tube([M(h + f * .10 + Vector((0, 0, .035))), M(h + f * .30 + Vector((0, 0, .022)))], [.062 * k, .04 * k], 6), dark, angle=80, solid=True)
        B = Vector((-.55, 0, .82)) if not graze else Vector((-.86, 0, .30)); H = .72 if o else .27
        for y in (-1, 1): b = h + Vector((-.01, y * .035, .07)); e = b + (B * H + Vector((0, y * (.10 if o else .05), 0))); mid = b + (B * H * .5 + Vector((-.03, y * .04, .02))); m.add(tube([M(b), M(mid), M(e)], [.017 * k * (1 if o else 1.2), .013 * k, .004 * k], 5 if L == 0 else 3), dark, angle=80, solid=False)
        limb(m, M, [(-.69, 0, .92), (-.76, 0, .74), (-.75, 0, .48 if o else .70)], [.03, .02, .035], dark if o else leg, 5)
    for x, y in ((.42, .11), (.42, -.11), (-.48, .12), (-.48, -.12)): d = float(q.uniform(-.07, .07)); limb(m, M, [(x, y, .76), (x + (-.0 if x > 0 else -.05), y, .42), (x + d, y, .20), (x + d + .02, y, 0)], [.10, .05, .034, .04], leg, max(3, n - 5))


# ---------------------------------------------------------------- flowers
RED_, PINK, MAG, LILAC, VIO, YEL, ORA, WHI, GRN = (0xc01526, 0xe2508c, 0xc4186c, 0xb083c8, 0x5d2f96, 0xeab515, 0xe0691a, 0xefeae2, 0x4c7a2c)
def flower(c): return st(c, .85, 0, 91)


def bed(m, s, P, cols, L, H=.55, band=1.6, seed=0, step=None):
    """A raised flower bed on an outline. Colours change in bands from the edge inwards."""
    P = ccw(P); area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) / 2; st_ = step or max((1.0, 3.9, 14)[L], area ** .5 / (15, 6, 2)[L]); V, F, D = fill(P, st_, band=band if L < 2 else 0); C = [lin(cols[int(max(0, d) / band + (.02 if d < .01 else .45)) % len(cols)]) for d in D]; X = [(*v, s.g(*v) + .05 + H * (1 - math.exp(-d / .5)) * (.8 + .5 * n2(v[0] * .35, v[1] * .35, seed))) for v, d in zip(V, D)]; surf(m, X, F, flower(0xffffff), col=C, angle=80)
    if L == 0: n = len(P); m.add(loft([[(x, y, s.g(x, y) - .3) for x, y in off(P, .12)], [(x, y, s.g(x, y) + .16) for x, y in off(P, .12)], [(x, y, s.g(x, y) + .16) for x, y in P]], False, False), st(0xe7e2d6, .8), angle=30, solid=False)


def heart(t, k=1.0):
    """Heart outline, about 2.1 k wide, point at z 0."""
    x = 16 * sin(t) ** 3; y = 13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t); return x / 15.3 * k, (y + 17) / 15.3 * k


def bush_tube(m, pts, r, cols, L, seed=0, n=None):
    """Thick flower garland along a line, its colour changes every few steps."""
    n = n or (10, 5, 4)[L]; P = [Vector(p) for p in pts]; rr = [r * (.88 + .3 * n2(i * .9, seed)) if L == 0 else r for i in range(len(P))]; V, F = tube(P, rr, n); nr = len(P); d = [0]
    for a, b in zip(P, P[1:]): d.append(d[-1] + (b - a).length)
    uv = [[(d[i] if j % n < n else 0, 0)] for i in range(1) for j in range(1)]; groups = {}
    for i in range(nr - 1):
        for j in range(n): k = (j + 1) % n; u0, u1 = 2 * pi * r * j / n, 2 * pi * r * (j + 1) / n; groups.setdefault(cols[(i // 3) % len(cols)], []).append(((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j), [(d[i], u0), (d[i], u1), (d[i + 1], u1), (d[i + 1], u0)]))
    for c, l in groups.items(): m.add((V, [f for f, _ in l]), flower(c), angle=80, solid=False, uv=[u for _, u in l])
    m.add((V, F[-2:]), flower(cols[0]), angle=80, solid=False)


# ---------------------------------------------------------------- sand and shores
def dunes(m, s, area, L, H=6.0, wave=62.0, wind=0.6, step=(4.0, 9.0, 30.0), seed=0, keep=9.0, edge_=26.0, holes=(), redder=0.0):
    """Dunes with a long windward side and a steep lee side on top of the terrain. They run out before roads, the outline and the holes."""
    x0, y0, x1, y1 = area; nx, ny = max(2, round((x1 - x0) / step[L])), max(2, round((y1 - y0) / step[L])); V = []; C = []; K = []; ca, sa = cos(wind), sin(wind)
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny; u, v = x * ca + y * sa, y * ca - x * sa; t = u / wave + 1.1 * n2(u * .006, v * .013, seed) + .35 * n2(u * .02, v * .03, seed + 3); f = t % 1; pr = smooth(0, .74, f) if f < .74 else 1 - ((f - .74) / .26) ** .9
            k = .25 + 1.15 * n2(u * .008, v * .012, seed + 7); mk = smooth(0, edge_, min(x - x0, y - y0, x1 - x, y1 - y) - 2) * smooth(keep, keep + edge_, s.road(x, y)); mk *= min([smooth(4, edge_, edge(h, x, y) if not inside(h, x, y) else 0) for h in holes] + [1]); h = H * pr * k * mk + .35 * mk * n2(x * .08, y * .08, seed + 5)
            V.append((x, y, s.g(x, y) - .22 + h)); c = np.array(s.soil(x, y)); lee = 1 if f > .74 else 0; c = c * (1 + .10 * pr - .10 * lee * mk); C.append(tuple(np.clip(c * np.array([1 + .10 * redder, 1, 1 - .16 * redder]), 0, 1))); K.append(mk)
    w = nx + 1; F = []
    for j in range(ny):
        for i in range(nx):
            q = (j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
            if max(K[a] for a in q) > .004: F.append(q)
    surf(m, V, F, st(0xffffff, .96, 0, 90), col=C, angle=80); return lambda x, y: s.g(x, y)


def bank(m, s, P, water, L, out=7.0, deep=4.0, col=None, step=None, seed=0, stones=0.0, keep=.6, closed=True, rise=.0):
    """Shore of a pond: from the open ground down into the water, so no straight edge shows. water: height in the frame. P runs round the water."""
    P = ccw([tuple(p) for p in P]); Q = even(P, step or (3.0, 9.0, 40.0)[L], closed); n = len(Q); A = []; B = []; C = []; D = []; q = np.random.default_rng(seed); ca = []
    for i, p in enumerate(Q):
        a, b = Vector(Q[i - 1] if closed or i else Q[0]), Vector(Q[(i + 1) % n] if closed or i < n - 1 else Q[-1]); t = (b - a).normalized(); nn = Vector((t.y, -t.x)); w = n2(i * .35, seed) - .5; o = out * (.8 + .7 * w); p = Vector(p)
        r = min(s.road(*(p + nn * o)), s.road(*p)); o = max(.4, min(o, o + r - keep)); e = p + nn * o; c = p + nn * .35 * w; d = p - nn * deep * (.8 + w * .8)
        A.append((*e, s.g(*e) - .2)); k = p + nn * o * .55; B.append((*k, water + (s.g(*k) - water) * .72 + rise * .5)); C.append((*c, water + .10 + .16 * w)); D.append((*d, water - .75))
    gap = {i for i, p in enumerate(Q) if s.road(*p) < .35 or s.road(*A[i][:2]) < .1}; gap |= {len(Q)} if 0 in gap else set()
    if closed: A, B, C, D = [x + x[:1] for x in (A, B, C, D)]
    cc = lambda R, f: [tuple(v * f for v in (col or s.soil(x, y))) for x, y, _ in R]; sty = st(0xffffff, .95, 0, 90)
    for R, S_, f, g in ((A, B, 1.0, .97), (B, C, .97, .55), (C, D, .55, .28)): strip(m, R, S_, sty, col=cc(R, f) + cc(S_, g), gap=gap)
    if stones and L < 2:
        for i in range(0, n, 1 if L == 0 else 4):
            for _ in range(int(stones) + (q.random() < stones % 1)): t = float(q.random()); x, y, z = Vector(C[i]).lerp(Vector(B[i]), t * .8); x, y = x + float(q.uniform(-1, 1)), y + float(q.uniform(-1, 1)); s.road(x, y) > .9 and stone(m, (x, y, z), float(q.uniform(.18, .55)), st(0x8f8474, .9), int(q.integers(1e6)), rich=False)


def reeds(m, c, z, r, n, L, seed=0, h=2.2):
    """Clump of reed: crossed blades with plumes."""
    q = np.random.default_rng(seed); g, y = lin(0x6f7f3c), lin(0xb09a5c)
    for _ in range(max(1, n // (1, 4, 12)[L])):
        a, d = float(q.uniform(0, 6.28)), r * float(q.random()) ** .5; x, y_ = c[0] + d * cos(a), c[1] + d * sin(a); b = float(q.uniform(0, 3.14)); H = h * float(q.uniform(.6, 1.15)); w = .045 * (1, 2, 4)[L]; le = float(q.uniform(-.35, .35)); dx, dy = cos(b) * w, sin(b) * w; X, Y = x + le * sin(b), y_ - le * cos(b)
        V = [(x - dx, y_ - dy, z - .3), (x + dx, y_ + dy, z - .3), (x + dx * .8 + le * .3 * sin(b), y_ + dy * .8 - le * .3 * cos(b), z + H * .6), (x - dx * .8 + le * .3 * sin(b), y_ - dy * .8 - le * .3 * cos(b), z + H * .6), (X, Y, z + H)]; c0 = mix(g, y, float(q.random()) * .5); C = [mul(c0, .5)] * 2 + [c0] * 2 + [mix(c0, y, .6)]; F = [(0, 1, 2, 3), (3, 2, 4)]; m.add((V, F), st(0xffffff, .9), angle=80, solid=False, col=C); m.add((V, [f[::-1] for f in F]), st(0xffffff, .9), angle=80, solid=False, col=C)


def bird(m, c, a, L, kind='swan', k=1.0):
    """Black swan or flamingo on the water."""
    M = frame(c, a, k)
    if kind == 'swan': s = st(0x1b1a1c, .7); body(m, M, [(-.5, .22, .03, .03), (-.3, .2, .16, .12), (0, .17, .22, .17), (.28, .2, .15, .14), (.4, .26, .05, .06)], s, 7 if L == 0 else 4); limb(m, M, [(.33, 0, .25), (.46, 0, .45), (.40, 0, .68), (.44, 0, .84), (.55, 0, .84)], [.07, .045, .035, .035, .045], s, 5 if L == 0 else 3); limb(m, M, [(.57, 0, .83), (.68, 0, .79)], [.03, .012], st(0xc22a20, .5), 4)
    else: s = st(0xe9a3a0, .8); body(m, M, [(-.42, .98, .02, .03), (-.2, .98, .12, .10), (.05, 1.0, .14, .13), (.24, 1.04, .05, .06)], s, 7 if L == 0 else 4); limb(m, M, [(.2, 0, 1.05), (.38, 0, 1.2), (.34, 0, 1.45), (.44, 0, 1.62), (.55, 0, 1.52)], [.05, .035, .03, .035, .04], s, 5 if L == 0 else 3); limb(m, M, [(.55, 0, 1.52), (.60, 0, 1.38)], [.035, .015], st(0x201a1a, .5), 4); [limb(m, M, [(0, y, .92), (.03, y, .45), (0, y, -.4)], [.018, .014, .014], st(0xd77b72, .7), 3) for y in (-.05, .05)]


def lamp(m, p, h, L, arm=None, solar=False, col=0x30353a):
    s = st(col, .45, .5); bar(m, (*p[:2], p[2] - .3), (*p[:2], p[2] + h), .07, s, 6 if L == 0 else 3)
    if arm: a = Vector(arm).normalized(); e = Vector(p[:2]) + a * 1.35; bar(m, (*p[:2], p[2] + h * .9), (*e, p[2] + h * .97), .04, s, 4); m.add(box((*(Vector(p[:2]) + a * 1.6), p[2] + h * .975), (.75, .22, .07), math.atan2(a.y, a.x)), s, solid=False); m.add(box((*(Vector(p[:2]) + a * 1.6), p[2] + h * .975 - .05), (.6, .16, .02), math.atan2(a.y, a.x)), st(0xfff0d0, .3, 0, 11), solid=False)
    if solar: m.add(box((*p[:2], p[2] + h + .15), (1.35, 1.0, .05), 0, .35), st(0x141d30, .15, .3), solid=False)


def lights(m, a, b, L, n=9, sag=.6):
    """String of small lamps between two points."""
    a, b = Vector(a), Vector(b); P = [a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    if L == 0: [bar(m, tuple(p), tuple(q), .012, st(0x222222, .8), 3) for p, q in zip(P, P[1:])]
    if L < 2: [m.add(lathe([(.02, p.z + .02), (.075, p.z - .07), (.02, p.z - .15)], 4, (p.x, p.y), False, False), st(0xffd9a0, .3, 0, 11), angle=80, solid=False) for p in P[1:-1:1 if L == 0 else 2]]

