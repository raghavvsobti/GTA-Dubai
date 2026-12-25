"""Shared parts of the coast group: walls, arches, wind towers, lettering, water edges. The basic kit is art/blender/landmarks.py and landmarks_city.py.

Builders work in map metres (x east, y north) from the origin of the row. The exporter turns the model by -rot at the end.
Facade kinds of src/render/models/sights/coast.ts: 70 sandstone with arched windows, 71 plain sandstone, 72 silver ski hall, 73 corrugated sheet,
74 lit polycarbonate, 75 painted render, 76 pool water, 77 rock, 78 glazed tiles, 79 glass roof.
"""
import os, sys, unicodedata
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from landmarks_city import *
import shapely
from shapely.geometry import Polygon, Point, LineString, MultiPolygon

OWN = os.path.dirname(os.path.abspath(__file__)) # the star import brings another HERE
GLASSF, DARK_, WOOD, WOODL = st(0x8fa3aa, .15, .3, 7), st(0x20262a, .3, .2), st(0x5f4029, .75), st(0x8a6340, .7)
CONCF, STEELW, PAVE = st(0xb9b4a8, .85), st(0xe9ebea, .4, .3), st(0xcdbf9f, .85)
LIT, LITW = st(0xffd9a0, .4, 0, 11), st(0xf4f6ff, .4, 0, 11)


# ---------------------------------------------------------------- plans
def poly(P): return shapely.make_valid(Polygon(P))
def outer(g): return ccw([tuple(p) for p in list(shapely.simplify(g, .05).exterior.coords)[:-1]])
def parts(g): return [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and p.area > 6]
def edges(P):
    """(a, b, length, direction, outward normal) of a closed anticlockwise outline."""
    for a, b in zip(P, P[1:] + P[:1]):
        l = math.dist(a, b)
        if l > .05: t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); yield a, b, l, t, (t[1], -t[0])
def on(a, t, s): return (a[0] + t[0] * s, a[1] + t[1] * s)
def nearest(P, x, y):
    """The edge closest to a point: point on it, direction, outward normal, length."""
    best = min(((LineString([a, b]).distance(Point(x, y)), a, b, l, t, n) for a, b, l, t, n in edges(P) if l > 4), key=lambda e: e[0]); _, a, b, l, t, n = best; s = min(l, max(0, (x - a[0]) * t[0] + (y - a[1]) * t[1])); return on(a, t, s), t, n, l
def turned(c, a, l, w): return [(c[0] + q[0], c[1] + q[1]) for q in (rot(p, a) for p in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)))]
def pack(g, ang, n, lo, hi, seed, gap=1.0):
    """n rectangles that fit into a shape without touching: the upper storeys of a town of small houses."""
    r = np.random.default_rng(seed); x0, y0, x1, y1 = g.bounds; out = []; used = []
    for k in range(6000):
        if len(out) >= n: break
        f = 1 - .5 * k / 6000; l, w = r.uniform(*lo) * f, r.uniform(*hi) * f; c = (r.uniform(x0, x1), r.uniform(y0, y1)); a = ang + (pi / 2 if r.random() < .4 else 0); q = turned(c, a, l, w); p = Polygon(q)
        if g.contains(p) and all(p.distance(u) > gap for u in used): out.append((c, a, l, w, q)); used.append(p)
    return out


# ---------------------------------------------------------------- walls
def body(m, P, z0, z1, style, roof=ROOF, parapet=.9, trim=None, L=0, out=.45, h=.6, zt=None):
    """A storey block: walls with a parapet, the roof a little lower, a moulding below the edge."""
    P = ccw(P); skin(m, [at(P, z0), at(P, z1)], style, angle=25)
    if L < 2 and parapet:
        Q = off(P, -.35); m.add(loft([at(P, z1), at(Q, z1), at(Q, z1 - parapet)], False, False), trim or style, angle=25, solid=False); m.add((at(Q, z1 - parapet), [tuple(range(len(Q)))]), roof, solid=False)
    else: m.add((at(P, z1), [tuple(range(len(P)))]), roof, solid=False)
    if trim and L < 2: ledge(m, P, (zt or z1 - parapet) - h, h, out, trim)
def crenels(m, P, z, style, step=1.7, w=.95, h=.8, d=.4, keep=None, full=False):
    """Teeth along the parapet, each with a small point."""
    for a, b, l, t, n in edges(ccw(P)):
        if l < 2.4 or (keep and not keep(a, b, n)): continue
        k = int(l / step)
        for i in range(k):
            s = (i + .5) * l / k; p, q = on(a, t, s - w / 2), on(a, t, s + w / 2); c = on(a, t, s); f = lambda v, o, y: (v[0] - n[0] * o, v[1] - n[1] * o, y)
            V = [f(p, 0, z), f(q, 0, z), f(q, 0, z + h * .7), f(c, 0, z + h), f(p, 0, z + h * .7)] + [f(p, d, z), f(q, d, z), f(q, d, z + h * .7), f(c, d, z + h), f(p, d, z + h * .7)]
            m.add((V, [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)] if full else [(0, 1, 2, 3, 4), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)]), style, angle=20, solid=False)
def curve(w, zs, rise, k, kind='point'):
    """Outline of an opening from the lower left to the lower right: (along, up)."""
    h = w / 2
    if kind == 'flat': return [(-h, 0), (-h, zs), (h, zs), (h, 0)]
    if kind == 'horse': r = h * 1.12; a0 = math.asin(min(1, rise * .16 / r)) + .32; A = [pi + a0 - (pi + 2 * a0) * i / (2 * k) for i in range(2 * k + 1)]; ry = rise / 1.0; q = [(r * cos(a), zs + ry * .24 + ry * .76 * sin(a)) for a in A]; return [(-h * .9, 0), (-h * .9, q[0][1])] + q + [(h * .9, q[0][1]), (h * .9, 0)]
    e, f = (1, 1) if kind == 'round' else (.80, .92); q = [(h * cos(pi / 2 * i / k) ** e, zs + rise * sin(pi / 2 * i / k) ** f) for i in range(k)]; return [(-h, 0)] + [(-x, z) for x, z in q] + [(0, zs + rise)] + [(x, z) for x, z in reversed(q)] + [(h, 0)]
def arch(m, c, n, w, zs, rise, panel, trim, z=0, d=.35, band=.4, k=5, kind='point', o=.06, back=None):
    """An arch on a wall: a dark panel close to the wall and a frame that stands out, so it reads as a deep opening. back: the panel lies this far behind the frame."""
    t = (-n[1], n[0]); q = curve(w, zs, rise, k, kind); F = lambda s, y, f: (c[0] + t[0] * s + n[0] * f, c[1] + t[1] * s + n[1] * f, z + y); N = len(q)
    m.add(([F(s, y, o) for s, y in q], [tuple(range(N))[::-1]]), panel, solid=False, uv=[[(s, y) for s, y in q[::-1]]])
    if not trim: return
    cz = zs * .5; Q = []
    for s, y in q: Q.append((s + (band if s > 0 else -band if s < 0 else 0) * (1 if y <= zs + .01 or kind == 'flat' else abs(s) / (w / 2)), y if y < .01 else y + band * ((1 if kind == 'flat' else min(1, (y - zs) / max(rise, .1) * 1.0)) if y > zs - .01 else 0)))
    V = [F(s, y, o) for s, y in q] + [F(s, y, d) for s, y in q] + [F(s, y, d) for s, y in Q] + [F(s, y, 0) for s, y in Q]; G = []
    for i in range(N - 1): G += [(i, i + 1, N + i + 1, N + i), (N + i, N + i + 1, 2 * N + i + 1, 2 * N + i), (2 * N + i, 2 * N + i + 1, 3 * N + i + 1, 3 * N + i)]
    m.add((V, [g[::-1] for g in G]), trim, angle=30, solid=False)
def arcade(m, P, z, step, w, zs, rise, panel, trim, L, keep=None, kind='point', minl=6, k=4, d=.35, band=.35):
    for a, b, l, t, n in edges(ccw(P)):
        if l < minl or (keep and not keep(a, b, n)): continue
        c = max(1, int((l - 1) / step))
        for i in range(c): arch(m, on(a, t, (i + .5) * l / c), n, w, zs, rise, panel, trim if L == 0 else None, z, k=k if L == 0 else 2, kind=kind, d=d, band=band)
def balconies(m, P, z0, z1, fl, step, w, dep, slab_, rail, L, keep=None, minl=9):
    """Balcony slabs with solid rails, stacked at even steps."""
    for a, b, l, t, n in edges(ccw(P)):
        if l < minl or (keep and not keep(a, b, n)): continue
        c = max(1, int(l / step)); an = math.atan2(t[1], t[0])
        for i in range(c):
            p = on(on(a, t, (i + .5) * l / c), n, dep / 2)
            for z in np.arange(z0, z1 - 1, fl): m.add(box((*p, z + .45), (w, dep, 1.1), an), rail, solid=False)


def windtower(m, x, y, z0, z1, w, a, wall, trim, L, dark=st(0x2a211a, .8)):
    """Barjeel: a square shaft whose head is open on all four sides behind slender posts."""
    S = lambda k: turned((x, y), a, w * k, w * k); hd = min(w * 1.45, (z1 - z0) * .5); zh = z1 - hd - 1.1
    skin(m, [at(S(1), z0), at(S(1), zh)], wall, angle=20)
    if L == 2: skin(m, [at(S(1), zh), at(S(1), z1)], dark, cap1=trim, angle=20); return
    skin(m, [at(S(.62), zh), at(S(.62), z1 - 1)], dark, angle=20); ledge(m, S(1), zh - .35, .45, .28, trim); m.add((at(S(1), zh + .1), [(0, 1, 2, 3)]), trim, solid=False)
    skin(m, [at(S(1.0), z1 - 1.1), at(S(1.12), z1 - .85), at(S(1.12), z1 - .15), at(S(.95), z1 - .15), at(S(.95), z1 - .6)], trim, cap0=trim, cap1=wall, angle=20)
    for p in S(.9): m.add(box((*p, (zh + z1) / 2 - .5), (w * .14, w * .14, z1 - zh - 1), a), wall, solid=False)
    if L == 0:
        for i in range(4):
            d = (cos(a + i * pi / 2), sin(a + i * pi / 2)); t = (-d[1], d[0])
            for s in (-.17, .17): p = (x + d[0] * w * .46 + t[0] * w * s, y + d[1] * w * .46 + t[1] * w * s); m.add(box((*p, (zh + z1) / 2 - .5), (w * .06, w * .06, z1 - zh - 1), a), wall, solid=False)
            p = (x + d[0] * w * .47, y + d[1] * w * .47); m.add(box((*p, zh + .1 + (z1 - zh - 1.2) * .40), (w * .06, w * .84, .22), a + i * pi / 2), trim, solid=False)
            for s in (-.38, .38): q = (x + d[0] * w * .5 + t[0] * w * s, y + d[1] * w * .5 + t[1] * w * s); bar(m, (*q, zh - 1.0), (q[0] + d[0] * .9, q[1] + d[1] * .9, zh - 1.0), .07, WOOD, 4)
        for p in S(1.02): m.add(cyl((*p, z1 - .2), (*p, z1 + .55), .22, .05, 5), trim, solid=False)
def tower(m, x, y, z0, z1, w, a, wall, trim, L, cap='teeth', taper=.94):
    """A square corner tower."""
    P, Q = turned((x, y), a, w, w), turned((x, y), a, w * taper, w * taper); skin(m, [at(P, z0), at(Q, z1)], wall, cap1=trim, angle=20)
    if L < 2:
        ledge(m, Q, z1 - 1.0, .45, .3, trim)
        if cap == 'teeth' and L == 0: crenels(m, Q, z1, wall, 1.3, .75, .75)
        if cap == 'tile': hip(m, turned((x, y), a, w * 1.12, w * 1.12), z1, w * .42, st(0xa8583a, .8), L)
def hip(m, P, z, h, style, L, eave=.5, ridge=.0):
    """Hipped tile roof over a rectangle, with an overhang."""
    a, b, c, d = [Vector(p) for p in ccw(P)]
    if (b - a).length < (c - b).length: a, b, c, d = b, c, d, a
    o = Vector(((a + b + c + d) / 4)); u = (b - a).normalized(); v = (d - a).normalized(); l, w = (b - a).length / 2 + eave, (d - a).length / 2 + eave; r = max(.05, l - w)
    E = [o - u * l - v * w, o + u * l - v * w, o + u * l + v * w, o - u * l + v * w]; T = [o - u * r, o + u * r]; V = [(*e, z) for e in E] + [(*t, z + h) for t in T] + [(*e, z - .25) for e in E]
    uv = lambda f: [((V[i][0] - o.x) * u.x + (V[i][1] - o.y) * u.y, (V[i][2] - z) * 2) for i in f]; F = [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (6, 7, 1, 0), (7, 8, 2, 1), (8, 9, 3, 2), (9, 6, 0, 3), (9, 8, 7, 6)]; m.add((V, F), style, angle=20, solid=False, uv=[uv(f) for f in F])
def onion(m, c, z, r, style, L, neck=.75, h=1.35, tip=st(0xc9a24c, .3, .7)):
    n = (20, 10, 6)[L]; pr = [(r * neck, 0), (r * .98, r * .32), (r * 1.02, r * .55), (r * .86, r * .9), (r * .5, r * 1.18), (r * .16, r * h), (.05, r * (h + .12))]; m.add(lathe([(a, z + b) for a, b in (pr if L < 2 else pr[::2])], n, c, False, True), style, angle=60, solid=False)
    if L == 0: m.add(lathe([(.12, z + r * h), (.3, z + r * h + .5), (.08, z + r * h + .8), (.22, z + r * h + 1.15), (.03, z + r * h + 1.9)], 6, c, False), tip, angle=50, solid=False)
def pergola(m, c, a, l, w, h, L, style=WOOD, z=0):
    """Timber frame with slats."""
    if L == 2: return
    for s in (-1, 1):
        for i in range(max(2, int(l / 4) + 1)):
            x = -l / 2 + l * i / max(1, int(l / 4)); p = rot((x, s * w / 2), a); m.add(box((c[0] + p[0], c[1] + p[1], z + h / 2), (.22, .22, h), a), style, solid=False)
        p = rot((0, s * w / 2), a); m.add(box((c[0] + p[0], c[1] + p[1], z + h + .12), (l + .8, .18, .28), a), style, solid=False)
    if L == 0:
        for i in range(int(l / .8) + 1): p = rot((-l / 2 + i * .8, 0), a); m.add(box((c[0] + p[0], c[1] + p[1], z + h + .34), (.10, w + 1.0, .18), a), style, solid=False)
    else: m.add(box((*c, z + h + .3), (l, w, .15), a), style, solid=False)
def canopy(m, c, n, w, d, z, style, L, posts=2, th=.35, post=STEELW):
    t = (-n[1], n[0]); a = math.atan2(t[1], t[0]); p = on(c, n, d / 2); m.add(box((*p, z), (w, d, th), a), style, solid=False)
    if L == 0:
        for i in range(posts): s = -w / 2 + .5 + (w - 1) * i / max(1, posts - 1); q = on(on(c, n, d - .5), t, s); m.add(cyl((*q, 0), (*q, z), .14, n=8, cap0=False, cap1=False), post, solid=False, angle=60)
        m.add(box((*on(c, n, d - .02), z), (w - .4, .08, .1), a), LIT, solid=False)
def doors(m, c, n, w, h, L, frame=st(0x3a3f42, .4, .5), z=0, glass=GLASSF):
    """A glazed front with frames."""
    t = (-n[1], n[0]); a = math.atan2(t[1], t[0]); e = on(c, n, .08); wall(m, on(e, t, -w / 2), on(e, t, w / 2), z, z + h, glass)
    if L == 0:
        k = max(1, round(w / 1.6))
        for i in range(k + 1): m.add(box((*on(on(c, n, .16), t, -w / 2 + w * i / k), z + h / 2), (.1, .16, h), a), frame, solid=False)
        for y in (h - .06, min(2.5, h * .7)): m.add(box((*on(c, n, .16), z + y), (w, .16, .12), a), frame, solid=False)


# ---------------------------------------------------------------- lettering
FORMS = {}
for _c in range(0xfe70, 0xfefd):
    _d = unicodedata.decomposition(chr(_c)).split()
    if _d and _d[0][0] == '<': FORMS.setdefault(''.join(chr(int(v, 16)) for v in _d[1:]), {})[_d[0][1:-1]] = chr(_c)
def arabic(s):
    """Joins the letters of an Arabic word and puts them in drawing order, because the text object of Blender does neither."""
    w = []; i = 0
    while i < len(s): l = s[i:i + 2]; l = l if len(l) == 2 and l in FORMS and l[0] == 'ل' else s[i]; w.append(l); i += len(l)
    out = []
    for k, l in enumerate(w):
        f = FORMS.get(l, {}); left = k + 1 < len(w) and any(q in FORMS.get(w[k + 1], {}) for q in ('final', 'medial')); right = k > 0 and any(q in FORMS.get(w[k - 1], {}) for q in ('initial', 'medial')); j = left and 'initial' in f
        out.append(f.get('medial' if j and right else 'initial' if j else 'final' if right else 'isolated', l))
    return ''.join(reversed(out))
FONT = '/usr/share/fonts/truetype/dejavu/DejaVu%s.ttf'
def sign(m, text, c, n, z, h, style, L, face='Sans-Bold', ar=False, o=.45, thick=.12, space=1.0, width=None):
    """Raised letters on a wall, centred at c. Plain type, no logo."""
    if L == 2: return
    cu = bpy.data.curves.new('s', 'FONT'); cu.body = arabic(text) if ar else text; cu.font = bpy.data.fonts.load(FONT % face, check_existing=True); cu.align_x = 'CENTER'; cu.size = h / .73; cu.space_character = space; cu.resolution_u = 2 if L == 0 else 1
    ob = bpy.data.objects.new('s', cu); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update(); me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = [tuple(v.co) for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; E = {}
    for f in F:
        for i, j in zip(f, f[1:] + f[:1]): E[(i, j)] = 1
    bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
    if not V: return
    x0, x1 = min(v[0] for v in V), max(v[0] for v in V); k = min(1, width / (x1 - x0)) if width else 1; mid = (x0 + x1) / 2; t = (-n[1], n[0]); G = lambda v, f: (c[0] + t[0] * (v[0] - mid) * k + n[0] * f, c[1] + t[1] * (v[0] - mid) * k + n[1] * f, z + v[1] * k)
    m.add(([G(v, o) for v in V], F), style, solid=False)
    if L == 0 and thick:
        N = len(V); rim = [e for e in E if (e[1], e[0]) not in E]; m.add(([G(v, o) for v in V] + [G(v, o - thick) for v in V], [(j, i, N + i, N + j) for i, j in rim]), st(0x4a4038, .6), angle=20, solid=False)


# ---------------------------------------------------------------- water, rock, plants
def pool(m, P, L, col=0x35b6c6, edge=PAVE, z=.12, curb=.35, w=.7):
    """A pool: bright water inside a low stone edge."""
    P = ccw(P); m.add((at(P, z), [tuple(range(len(P)))]), st(col, .06, 0, 76), solid=False, uv=[[(x, y) for x, y in P]])
    if L < 2: Q = off(P, w); m.add(loft([at(P, z - .3), at(P, curb), at(Q, curb), at(Q, 0)], False, False), edge, angle=30, solid=False)
def rock(m, x, y, r, h, L, seed, style=st(0xb98f62, .95, 0, 77), z=0):
    """A weathered boulder with ledges."""
    n, k = ((9, 5), (6, 3), (4, 2))[L]; g = np.random.default_rng(seed); f = g.uniform(.72, 1.18, n); R = []
    for i in range(k + 1): u = i / k; s = (1 - u ** 2.4 * .62) * (1 + .10 * ((i % 2) * 2 - 1) * (0 < i < k)); R.append([(x + r * f[j] * s * cos(2 * pi * j / n + .2 * u), y + r * f[j] * s * sin(2 * pi * j / n + .2 * u), z + h * u * (.86 + .14 * f[(j + 2) % n])) for j in range(n)])
    V, F = loft(R, False, True); m.add((V, F), style, angle=24, solid=False, uv=[[(V[i][0] + V[i][1], V[i][2]) for i in q] for q in F])
def umbrella(m, x, y, r, h, style, L, z=0, n=8):
    m.add(lathe([(r, z + h), (r * .5, z + h + r * .28), (.05, z + h + r * .5)] if L == 0 else [(r, z + h), (.05, z + h + r * .5)], n if L == 0 else 5, (x, y), False, False), style, angle=20, solid=False)
    if L == 0: m.add(cyl((x, y, z), (x, y, z + h + r * .4), .06, n=5, cap0=False, cap1=False), WOODL, solid=False, angle=70)


def run(MODELS, argv):
    import json
    out, *ids = argv; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); rows = {r['id']: r for r in json.load(open(os.path.join(OWN, '../../data/sights/coast.json')))['landmarks']}; plan = json.load(open(os.path.join(OWN, 'sights_coast_plan.json')))
    for i in ids or MODELS:
        t0 = time.time(); reset(); n = []; r = rows[i]; O = (r['x'], r['y']); D = {k: [(q[0] - O[0], q[1] - O[1], *q[2:]) for q in v] for k, v in plan[i].items()}; span = max(r['size'])
        for L, name in enumerate(('near', 'mid', 'far')):
            m = Model(); m.turn = -DEG(r['rot']); MODELS[i](m, L, D, lambda x, y: (x - O[0], y - O[1]), r); ob, t = to_object(name, m, 4 if span < 60 else 9, (24, 24, 32)[L], True, .5, True, max(1, span / 60)); n.append(t); bb = [tuple(v) for v in ob.bound_box]; b = [max(v[k] for v in bb) - min(v[k] for v in bb) for k in range(3)]; top = max(v[2] for v in bb)
            print(f'[landmarks] {i:15s} {name:4s} {t:6d} tris  {b[0]:.1f} x {b[1]:.1f}, top {top:.1f}   row {r["size"]} {r["height"]}   {time.time() - t0:.0f}s', flush=True)
        export(os.path.join(out, f'landmarks_{i}.glb'))
