"""Places along the Creek and inland (25, 42, 44, 60, 61, 64, 67, 69, 70, 85, 86, 93, 97) in true size, on the kit of the city landmarks.

  python pipeline/blender/sights_creekside.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far
  bash pipeline/blender/sights_creekside.sh [ids...]                the same, packed into public/assets/models

Outlines: pipeline/blender/sights_creekside.json holds building outlines from the map in map metres. loc() turns them into the frame of a row
of data/sights/creekside.json: x runs along `rot`, y is to its left, z is up. Photos were looked at, none is traced.
Facade kinds 50 to 59 and 116 to 118 are drawn in src/render/models/sights/creekside.ts: 50 white folded panels, 51 fluted aluminium, 52 sandstone with invented
relief, 53 shop fronts, 54 hotel glass that carries a light show, 55 scales, 56 shell ribs, 57 water, 58 lit roof membrane, 59 planting, thatch and slats, 116 turf, 117 harrowed sand, 118 a video screen.
"""
import json, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from landmarks_city import *; HERE = os.path.dirname(os.path.abspath(__file__))

PLAN = json.load(open(os.path.join(HERE, 'sights_creekside.json')))['outline']; ROW = {r['id']: r for r in json.load(open(os.path.join(HERE, '../../data/sights/creekside.json')))['landmarks']}
def here(i, p): r = ROW[i]; return rot((p[0] - r['x'], p[1] - r['y']), -DEG(r['rot']))
def loc(k, i, tol=0): return ccw(thin([here(i, p) for p in PLAN[k]], tol))
def thin(P, tol):
    """Outline without its small steps: Douglas-Peucker on a ring."""
    if not tol: return P
    def go(Q):
        if len(Q) < 3: return Q[:1]
        a, b = Vector(Q[0]), Vector(Q[-1]); t = b - a; l = t.length or 1e-6; d = [abs((Vector(q) - a).cross(t)) / l if l > 1e-3 else (Vector(q) - a).length for q in Q]; k = max(range(len(Q)), key=lambda i: d[i])
        return go(Q[:k + 1]) + go(Q[k:]) if d[k] > tol else Q[:1]
    k = max(range(len(P)), key=lambda i: math.dist(P[0], P[i])); return go(P[:k + 1]) + go(P[k:] + P[:1])


WHITE, CREAM, SAND, STONE, CONCR = st(0xeeece5, .5), st(0xe6dcc6, .75), st(0xd9c39a, .85), st(0xd8c8a8, .85, 0, 52), st(0xc4beb2, .85)
STEEL2, DARKM, BRONZE, GOLD = st(0xb9c0c4, .35, .6), st(0x24282b, .55, .3), st(0x8a6a45, .4, .6), st(0xd9a441, .28, .9)
GLASS7, SHOP, WOOD, GREEN, THATCH = st(0x86979f, .2, .4, 7), st(0xcfc8ba, .4, 0, 53), st(0x7c5a3c, .85, 0, 59), st(0x5b7741, .95, 0, 59), st(0xb39a68, .95, 0, 59)
WATER, PAVE, ROOF2 = st(0x2f6f86, .08, 0, 57), st(0xcbbfa8, .9), st(0xb8b2a6, .9)
def lamp(h): return st(h, .4, 0, 11)
def tint(s, h): return (*lin(h), *s[3:])
def bx(m, c, s, style, a=0.0, bevel=0): m.add(box(c, s, a), style, bevel, solid=bevel > 0)
def path(m, P, r, style, n=6): m.add(tube(P, r, n), style, angle=60, solid=False)
def both(vf): V, F = vf; return V, F + [f[::-1] for f in F]
def flat(m, P, z, style): m.add((at(P, z), [tuple(range(len(P)))]), style, solid=False, uv=[[(x, y) for x, y in P]])
def edges(P):
    """(a, b, along, outwards, length) of every side of an anticlockwise outline."""
    for a, b in zip(P, P[1:] + P[:1]):
        a, b = Vector(a), Vector(b); t = b - a; l = t.length
        if l > 1e-3: t = t / l; yield a, b, t, Vector((t.y, -t.x)), l
def side(P, p):
    """The side of the outline next to p."""
    p = Vector(p); return min(edges(P), key=lambda e: (e[0] + e[2] * min(e[4], max(0, (p - e[0]).dot(e[2]))) - p).length)
def text(m, s, o, h, style, ang=0.0, d=.2, res=1, wide=1.0):
    """Lettering from Blender's own font, read from the right hand side of `ang` (0: seen from -y), o is the middle of the base line."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = 1; cu.align_x = 'CENTER'; cu.resolution_u = res; ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update()
    me = ob.to_mesh(); V = [(v.co.x * h / .7 * wide, v.co.y * h / .7) for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; B = {(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])}; B = [(a, b) for a, b in B if (b, a) not in B]
    ob.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); n = len(V); c, e = cos(ang), sin(ang); P = [(o[0] + c * x + e * k, o[1] + e * x - c * k, o[2] + y) for k in (0, d) for x, y in V]
    if not F: return
    f = F[0]; area = sum(V[a][0] * V[b][1] - V[b][0] * V[a][1] for a, b in zip(f, f[1:] + f[:1])); up = [tuple(i + n for i in f) for f in F]
    if area < 0: up = [f[::-1] for f in up]; B = [(b, a) for a, b in B]
    m.add((P, up + [(a, b, b + n, a + n) for a, b in B]), style, angle=20, solid=False)
def rail(m, P, z, style, h=1.05, step=2.0, closed=False, r=.03):
    """Glass balustrade or rail along points: a top bar with posts."""
    P = [(*p[:2], (p[2] if len(p) > 2 else 0) + z) for p in P]; Q = [(x, y, q + h) for x, y, q in P]; path(m, Q + (Q[:1] if closed else []), r, style, 4); run = 0
    for a, b in zip(P, P[1:] + (P[:1] if closed else [])):
        l = math.dist(a, b); k = max(1, round(l / step))
        for i in range(k): q = Vector(a).lerp(Vector(b), i / k); bar(m, q, q + Vector((0, 0, h)), r * .8, style, 4)
def gear(m, P, z, n, seed, style=st(0xb9bdbd, .6, .3), h=(1.2, 2.6), size=(2.5, 6)):
    """Roof plant: boxes inside the outline."""
    R = np.random.default_rng(seed); X = [p[0] for p in P]; Y = [p[1] for p in P]; k = 0; Q = P
    def inside(x, y): return sum((a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] for a, b in zip(Q, Q[1:] + Q[:1])) % 2 == 1
    for _ in range(n * 30):
        if k >= n: break
        x, y = R.uniform(min(X), max(X)), R.uniform(min(Y), max(Y)); a, b, c = R.uniform(*size), R.uniform(*size), R.uniform(*h)
        if all(inside(x + i * a * .8, y + j * b * .8) for i in (-1, 1) for j in (-1, 1)): bx(m, (x, y, z + c / 2), (a, b, c), style); k += 1
def doors(m, p, t, w, h, n, frame=DARKM):
    """A row of glass doors, p the middle at ground level, t along the wall (seen from its right hand side)."""
    t = Vector(t).normalized(); q = Vector((t.y, -t.x)); p = Vector(p[:2]); a, b = p - t * w / 2 + q * .06, p + t * w / 2 + q * .06; wall(m, a, b, .02, h, st(0x33404a, .1, .2, 53), 0)
    for i in range(n + 1): c = a.lerp(b, i / n); fin(m, c, q, 0, h, .12, .1, frame)
    bx(m, (*(p + q * .1), h + .1), (w + .2, .35, .22), frame, math.atan2(t.y, t.x))
def palm2(m, x, y, h, L, seed=0):
    """A date palm for forecourts: trunk and a crown of folded leaves."""
    R = np.random.default_rng(seed); m.add(tube([(x, y, 0), (x + R.uniform(-.2, .2), y, h)], [.26, .2], 5 if L else 7, False, True), st(0x8a7355, .95), angle=70, solid=False); n = (18, 9, 5)[L]
    for i in range(n):
        a = 2 * pi * (i + R.uniform(0, .5)) / n; up = R.uniform(-.1, .75); q = Vector((cos(a), sin(a), 0)); s = Vector((-sin(a), cos(a), 0)); o = Vector((x, y, h)); l = R.uniform(2.6, 3.3); K = (0, .5, 1) if L else (0, .3, .65, 1); V = []
        for k in K: c = o + q * l * k + Vector((0, 0, l * (up * k - .85 * k * k))); w = .42 * (1 - k) ** .6 * (k > 0 or .35) + .03; V += [c - s * w + Vector((0, 0, -.16 * (k > 0))), c, c + s * w + Vector((0, 0, -.16 * (k > 0)))]
        F = [f for j in range(len(K) - 1) for f in ((3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4))]; m.add(both((V, F)), st(0x5f7340, .8), angle=80, solid=False)
def bush(m, x, y, z, r, h, style=GREEN, n=7, k=3, seed=0):
    R = np.random.default_rng(seed); V, F = lathe([(r * sin(pi * (i + .6) / (k + .6)) * .9 + .05, z + h * (i / k)) for i in range(k + 1)], n, (x, y), False, True); V = [(x + (a - x) * R.uniform(.8, 1.2), y + (b - y) * R.uniform(.8, 1.2), c + (R.uniform(-.1, .1) * h if i >= n else 0)) for i, (a, b, c) in enumerate(V)]; m.add((V, F), style, angle=80, solid=False)


# ---------------------------------------------------------------- 97 the race track: turf and sand from the outlines of the map, laid on the ground of the game
GR = json.load(open(os.path.join(HERE, 'sights_creekside.json')))['ground']
def ground(x, y):
    u, v = (x - GR['x0']) / GR['step'], (y - GR['y0']) / GR['step']; h = GR['h']; i, j = min(len(h[0]) - 2, max(0, int(u))), min(len(h) - 2, max(0, int(v))); a, b = min(1, max(0, u - i)), min(1, max(0, v - j))
    return (h[j][i] * (1 - a) + h[j][i + 1] * a) * (1 - b) + (h[j + 1][i] * (1 - a) + h[j + 1][i + 1] * a) * b
def course(i, m, L, outer, holes, tones, kind, rails):
    """A track surface in bands across the home straight, a skirt around it, and white running rails. Rails and bands are representative, the outline is mapped."""
    import shapely; from shapely.affinity import rotate, translate
    r = ROW[i]; z0 = ground(r['x'], r['y']); up = lambda x, y, h=.16: (x - r['x'], y - r['y'], ground(x, y) - z0 + h); ring = lambda k: PLAN[k]; tol = (.05, .5, 2.2)[L]
    A = shapely.Polygon(ring(outer), [ring(k) for k in holes]).simplify(tol).buffer(0); ax = 50.7; c = (r['x'], r['y']); B = rotate(A, -ax, origin=c); x0, y0, x1, y1 = B.bounds; w = (24, 60, 1e4)[L]; k = 0; x = x0
    while x < x1:
        g = rotate(B.intersection(shapely.box(x, y0 - 1, min(x + w, x1), y1 + 1)), ax, origin=c); V, F, U = [], [], []
        for t in shapely.get_parts(shapely.constrained_delaunay_triangles(g if L else g.segmentize(60))):
            q = list(t.exterior.coords)[:3]; q = q if shapely.is_ccw(t.exterior) else q[::-1]; F.append((len(V), len(V) + 1, len(V) + 2)); V += [up(*p) for p in q]; U.append([(p[0] - r['x'], p[1] - r['y']) for p in q])
        if F: m.add((V, F), st(tones[k % 2], .95, 0, kind), solid=False, uv=U)
        x += w; k += 1
    for q in shapely.get_parts(A):
        for h in ([q.exterior, *q.interiors] if L < 2 else []):
            P = list(h.coords); m.add((sum(([up(*p), up(*p, -.5)] for p in P), []), [f for n in range(len(P) - 1) for f in ((2 * n, 2 * n + 1, 2 * n + 3, 2 * n + 2), (2 * n + 2, 2 * n + 3, 2 * n + 1, 2 * n))]), st(tones[1], .95), solid=False)
    if L == 2: return up
    white = st(0xf2f3f1, .4)
    for name, gap in rails:  # posts and the top bar, a hand inside or outside the edge
        q = shapely.LineString(ring(name) + ring(name)[:1]); q = shapely.Polygon(q).buffer(gap).exterior; n = round(q.length / (6, 26)[L]); P = [q.interpolate(q.length * j / n).coords[0] for j in range(n)]
        for a, b in zip(P, P[1:] + P[:1]): m.add(tube([up(*a, 1.22), up(*b, 1.22)], (.05, .07)[L], 3, False, False), white, angle=80, solid=False)
        for p in (P if L == 0 else P[::2]): m.add(tube([up(*p, -.1), up(*p, 1.2)], (.04, .06)[L], 3, False, False), white, angle=80, solid=False)
    return up
def meydan_turf(m, L):
    up = course('meydan_turf', m, L, 'turf', ['turf_in'], (0x46662f, 0x3c5a29), 116, [('turf', -.3), ('turf_in', .3)])
    # the winning post beside the inner rail, in front of the middle of the roof: an estimate
    x, y, z = up(277.5, -9747, 0); m.add(tube([(x, y, z - .3), (x, y, z + 7.2)], .16, 6 if L == 0 else 4, False, True), st(0xf4f4f2, .4), angle=60, solid=False); m.add(tube([(x, y, z + 7.2), (x, y, z + 8.4)], .62, 12 if L == 0 else 6, True, True), st(0xb3261e, .4), angle=60, solid=False)
def meydan_sand(m, L):
    up = course('meydan_sand', m, L, 'sand', ['sand_in', 'sand_gap'], (0xb99f78, 0xb49a73), 117, [('sand', .3), ('sand_in', -.3)]); ax = DEG(50.7); t = Vector((cos(ax), sin(ax))); n = Vector((t.y, -t.x))
    # the long screen in the infield: 107.52 x 10.88 m is published, the spot is an estimate. It faces the grandstand.
    x, y, z = up(353, -9750.6, 0); bx(m, (x, y, z + 3.2 + 5.44), (107.52, 1.0, 10.88), st(0xa9afb1, .55, .3), ax); f = Vector((x, y)) - n * .56; q = lambda u, v: (*(f + t * u), z + 3.2 + v); quad(m, [q(53, .4), q(-53, .4), q(-53, 10.5), q(53, 10.5)], st(0x1d2a38, .25, 0, 118), [(53, 0), (-53, 0), (-53, 10), (53, 10)])
    for u in range(-50, 51, (10, 25, 50)[L]): c = Vector((x, y)) + t * u; bar(m, (*c, z - .3), (*c, z + 3.4), .28, st(0x8d9294, .5, .4), 4)
    # its back: a steel frame with two gangways, an estimate
    o = Vector((x, y)); at = lambda u, d, h: (*(o + t * u + n * d), z + 3.2 + h); zinc, dark = st(0x868e92, .5, .5), st(0x5c6468, .5, .5)
    if L < 2:
        U = [-53 + 106 * i / 16 for i in range(17)]
        for u in U[::(1, 2)[L]]: bar(m, at(u, 1.7, -.3), at(u, 1.7, 10.8), .11, zinc, 4)
        for h in (.2, 3.7, 7.2, 10.7): bar(m, at(-53, 1.7, h), at(53, 1.7, h), .10, zinc, 4)
    if L == 0:
        for i, (a, b) in enumerate(zip(U, U[1:])):
            for h in (.2, 3.7, 7.2): bar(m, at(a if i % 2 else b, 1.7, h), at(b if i % 2 else a, 1.7, h + 3.5), .05, dark, 3)
        for u in U:
            for h in (.2, 3.7, 7.2, 10.7): bar(m, at(u, .4, h), at(u, 1.7, h), .05, dark, 3)
        for h in (3.72, 7.22): bx(m, at(0, 1.1, h), (106, 1.1, .06), dark, ax); bar(m, at(-53, 1.62, h + 1.05), at(53, 1.62, h + 1.05), .03, zinc, 3)
        for u in U[::4]: bar(m, at(u, 1.7, 3.7), at(u, 4.6, -3.4), .10, zinc, 4)
    # the sand bed in the infield is mapped. The lettering in it is a trade mark and stays away.
    import shapely; A = shapely.Polygon(PLAN['sand_bed'], [v for k, v in PLAN.items() if k.startswith('sand_bed_in')]).simplify((.1, .5, 2.5)[L]).buffer(0); V, F, U = [], [], []
    for q in shapely.get_parts(shapely.constrained_delaunay_triangles(A)): q = list(q.exterior.coords)[:3]; q = q if shapely.is_ccw(shapely.LinearRing(q)) else q[::-1]; F.append(tuple(range(len(V), len(V) + 3))); V += [up(*p, .1) for p in q]; U += [[(p[0] - 440, p[1] + 9835) for p in q]]
    m.add((V, F), st(0xc0a882, .95, 0, 117), solid=False, uv=U)
    if L < 2: [kerb(m, up, h) for q in shapely.get_parts(A) for q in (shapely.geometry.polygon.orient(q),) for h in (q.exterior, *q.interiors)]
    if L < 2: [fringe(m, up, PLAN[k], s) for k, s in (('sand', 1), ('sand_in', -1))]
    for k in ('hut1', 'hut2', 'hut3'): hut(m, up, PLAN[k], L)
def kerb(m, up, ring, w=.16, h=.24):
    """A low stone edge between lawn and sand, an estimate. The sand lies to the left of the ring."""
    P = [Vector(p[:2]) for p in ring.coords[:-1]]; N = len(P); V, F = [], []
    for i in range(N):
        a, b = (P[i] - P[i - 1]).normalized(), (P[(i + 1) % N] - P[i]).normalized(); k = Vector((-a.y - b.y, a.x + b.x)); k = k.normalized() / max(.5, k.length / 2) if k.length > .1 else Vector((-b.y, b.x)); A, B = P[i] - k * w, P[i] + k * w; V += [up(*A, -.1), up(*A, h), up(*B, h), up(*B, -.1)]
    for i in range(N): j = (i + 1) % N; F += [(4 * i + e, 4 * j + e, 4 * j + e + 1, 4 * i + e + 1) for e in range(3)]
    m.add((V, F), st(0xd2ccbd, .85), angle=30, solid=False)
def fringe(m, up, P, s):
    """Grass that grows into the edge of the sand: a strip 1.5 m wide, its shader breaks the line."""
    import shapely; g = shapely.Polygon(P).buffer(0); A, B = (g.buffer(d * s, join_style='mitre', mitre_limit=2).exterior for d in (-1.1, .6)); n = round(A.length / 7); a = [A.interpolate(i / n, normalized=True) for i in range(n)]; b = [B.interpolate(B.project(q)) for q in a]; V, F, U = [], [], []
    for i in range(n):
        j = (i + 1) % n
        if a[i].distance(b[i]) > 3 or a[j].distance(b[j]) > 3 or b[i].distance(b[j]) > 11: continue
        q = [(a[i], 0, i), (a[j], 0, i + 1), (b[j], 1, i + 1), (b[i], 1, i)]; q = q if shapely.is_ccw(shapely.LinearRing([(p.x, p.y) for p, _, _ in q])) else q[::-1]; F.append(tuple(range(len(V), len(V) + 4))); V += [up(p.x, p.y, .19 - .22 * v) for p, v, _ in q]; U.append([(k * 7, v) for _, v, k in q])
    m.add((V, F), st(0xb7a079, .95, 0, 121), solid=False, uv=U)
def hut(m, up, P, L, h=4.2):
    """A mapped building without a stated use: a plain technical block, 4.2 m, an estimate. Roller doors on the long side towards the track, plant on the roof."""
    Q = ccw([up(*p, 0)[:2] for p in P]); z = up(*P[0], 0)[2]; shell(m, [(x, y) for x, y in Q], z - .6, z + h, st(0xc9c4b8, .85), st(0x9d9a92, .9), 30)
    if L == 2: return
    ledge(m, Q, z + h - .35, .55, .12, st(0xa9a59b, .8)); E = sorted(edges(Q), key=lambda e: -e[4]); a, b, t, o, l = max(E[:2], key=lambda e: e[3].dot(Vector((-.774, .633)))); n = max(1, int(l / 5.5))
    for i in range(n):
        c = a + t * l * (i + .5) / n + o * .05; quad(m, [(*(c - t * 1.7), z + .02), (*(c + t * 1.7), z + .02), (*(c + t * 1.7), z + 3.1), (*(c - t * 1.7), z + 3.1)], st(0x8c9296, .55, .4)); bx(m, (*(c + o * .06), z + 3.2), (3.7, .22, .2), st(0x6d7276, .6), math.atan2(t.y, t.x))
        if L == 0: [bx(m, (*(c + o * .03), z + k), (3.4, .06, .05), st(0x767c80, .5, .4), math.atan2(t.y, t.x)) for k in (.4, .8, 1.2, 1.6, 2.0, 2.4, 2.8)]
    if L == 0 and l > 15: gear(m, Q, z + h, 3, 7, size=(1.2, 2.2), h=(.8, 1.4))


# ---------------------------------------------------------------- 97 Meydan Racecourse
def meydan(m, L):
    """Grandstand along the track (the track lies at -y), the curved rear building behind it, the hotel wing in the south west, and the roof blade over all."""
    A = 'meydan'; H = loc('meydan_hotel', A, (1.2, 4, 9)[L]); band = st(0xe9e9e6, .45, .1); gl = st(0x5d6f7a, .15, .4, 16); under = st(0xf1f1ec, .5, 0, 58); red = st(0xa3271f, .45, .2)
    # rear building and hotel: five storeys of glass, a white band at each floor that steps with the curve
    fl = 5.2
    for k in range(5 if L < 2 else 1): z = k * fl; P = off(H, -.9 - .5 * k) if L < 2 else H; shell(m, P, z, z + fl if L < 2 else 5 * fl, gl if k else SHOP, ROOF2 if k == 4 or L == 2 else None, 50)
    for k in range(1, 6 if L < 2 else 1):
        if L == 0 or k % 2: ledge(m, off(H, -.9 - .5 * min(k, 4)), k * fl - .9, 1.7 if k < 5 else 2.2, 1.7, band, angle=50)
    # grandstand: raked tiers with seats, glass suites between them
    x0, x1 = -205, 415; seat = st(0xcfd2d2, .6); n = (32, 12, 4)[L]; X = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    bow = lambda x: 5.0 * cos((x - 100) / 310 * pi / 2)  # the front swells a little towards the track in the middle
    tiers = [(-2, 1.0, 14, 7.0), (10, 10.5, 24, 16.5), (20, 20, 33, 26.5), (29, 30, 40, 36)]  # front y, z, back y, z
    for i, (ya, za, yb, zb) in enumerate(tiers):
        steps = (6, 3, 1)[L]; prof = []
        for s in range(steps): a, b = s / steps, (s + 1) / steps; prof += [(lerpt([(0, ya), (1, yb)], a), za + (zb - za) * (s + 1) / steps), (lerpt([(0, ya), (1, yb)], b), za + (zb - za) * (s + 1) / steps)]
        prof = [(ya, za - 1.4)] + prof; w0 = 30 * i ** 1.3; lim = lambda x: min(x1 - w0 * .8, max(x0 + w0, x))
        R = [[(lim(x), y - bow(x), z) for x in X] for y, z in prof]; m.add(loft(R[::-1], False, False, False), seat, angle=30, solid=False)
        if i:  # underside and the glass suites below
            m.add(loft([[(lim(x), ya - bow(x), za - 1.4) for x in X], [(lim(x), ya + 8 - bow(x), za - 1.2) for x in X]][::-1], False, False, False), st(0xd8dad8, .6), solid=False)
            G = [[(lim(x), ya + 5 - bow(x), z) for x in X] for z in (tiers[i - 1][3], za - 1.2)]; skin(m, G, gl, closed=False)
        if L < 2: m.add(loft([[(lim(x), y - bow(x), z) for x in X] for y, z in ((ya - .1, za - 1.5), (ya - .35, za + 1.1), (ya, za + 1.1))], False, False, False), st(0x9fb4bd, .1, .5) if i else band, angle=30, solid=False)
        for x in ((lim(x0), lim(x1)) if L < 2 else ()): V = [(x, y - bow(x), z) for y, z in prof] + [(x, yb - bow(x), za - 1.4)]; m.add(both((V, [tuple(range(len(V)))])), band, solid=False)
    shell(m, [(x0 + 4, 14), (x1 - 4, 14), (x1 - 4, 46), (x0 + 4, 46)], 0, 26, gl, ROOF2)
    shell(m, [(x0 + 44, 33), (x1 - 40, 33), (x1 - 60, 58), (x0 + 60, 58)], 26, 37, gl, ROOF2)
    n_ = (24, 12, 6)[L]; D = [(100 + 165 * cos(a), 40 - 13 * sin(a)) for a in np.linspace(pi, 0, n_)] + [(265, 48), (-65, 48)]; top_ = lambda x: 47.5 - 5.5 * ((x - 100) / 213) ** 2 - 1.6
    skin(m, [[(x, y, 37) for x, y in D], [(x, y - 1.5 * (y < 40), top_(x)) for x, y in D]], st(0x3f4d57, .12, .5, 16), angle=30)  # dark suites that carry the roof
    if L < 2:  # stair towers of the map outline stand out from the rear glass and carry the red props
        for x in range(-160, 380, 45 if L == 0 else 90): bx(m, (x, 47, 18), (5, 4, 36), band); [bar(m, (x + d, 40, 36), (x + d * 3.2, 44 + 6 * abs(d) / 2, zt), .55, red, 6 if L == 0 else 4, .4) for d, zt in ((-2, 45), (2, 45))] if abs(x - 100) < 200 else None
        for x in range(-190, 410, 20 if L == 0 else 60): bar(m, (x, 4 - bow(x), 5), (x, 11 - bow(x), 10.5), .3, st(0xd0d3d3, .5, .3), 5)
    # the roof: a crescent 426 m long and 56 m wide, tilted up to the track, thin at the edges
    c = 100; hl = 213; n = (72, 30, 14)[L]; rows = []; U = [-1 + 2 * i / n for i in range(n + 1)]; prof = [(0, 0), (.12, .9), (.5, 2.0), (.86, 1.3), (1, .15), (.86, -.7), (.5, -1.6), (.12, -.8)]
    for u in U:
        w = 56 * max(.03, (1 - abs(u) ** 2.1)) ** .72; x = c + hl * u; ym = 26 - 30 * u * u * .9 + (8 if u < 0 else 0) * u * u; z = 47.5 - 5.5 * u * u + 1.2 * u; t = min(1, w / 30)
        rows.append([(x, ym + w * (.5 - v), z - 4.8 * (.5 - v) * t + h * t) for v, h in prof])
    top = [[r[k] for k in (0, 1, 2, 3, 4)] for r in rows]; bot = [[r[k] for k in (4, 5, 6, 7, 0)] for r in rows]; nU = [(u + 1) * hl for u in U]
    for R, s, V_ in ((top, st(0xe8eaea, .35, .2, 12), (0, 7, 28, 48, 56)), (bot, under, (56, 48, 28, 7, 0))):
        F = []; uv = []; V = [p for r in R for p in r]
        for i in range(n):
            for k in range(4): F.append((i * 5 + k, i * 5 + k + 1, i * 5 + k + 6, i * 5 + k + 5)); uv.append([(nU[i], V_[k]), (nU[i], V_[k + 1]), (nU[i + 1], V_[k + 1]), (nU[i + 1], V_[k])])
        m.add((V, F), s, angle=60, solid=False, uv=uv)
    if L < 2:  # solar strips on top, light rows below the front edge
        for i in range(4, n - 4): 
            a, b = rows[i], rows[i + 1]; q = [Vector(a[1]).lerp(Vector(a[2]), .25), Vector(a[3]), Vector(b[3]), Vector(b[1]).lerp(Vector(b[2]), .25)]; q = [p + Vector((0, 0, .75)) for p in q]
            if i % 2 == 0: quad(m, [tuple(p) for p in q], st(0x16233a, .15, .4))
        for i in range(6 if L == 0 else 8, n - 6, 1 if L == 0 else 3): p = Vector(rows[i][5]) + Vector((0, 1.5, -.7)); bx(m, p, (2.6, .5, .5), lamp(0xf4f8ff))
        for u in np.linspace(-.72, .72, 12 if L == 0 else 6): x = c + hl * u; bar(m, (x, 38, 36), (x, 30, 46 - 4 * u * u), .5, band, 6)
    if L == 0:
        for x in range(-150, 380, 60): text(m, 'MEYDAN', (x, 1.9 - bow(x) - 4.6, 1.6), 1.3, st(0x7a1f1b, .5)) if x in (-150, 90, 330) else None
        gear(m, [(-200, 50), (330, 50), (330, 72), (-200, 72)], 26, 26, 5)
        for x in range(-240, 440, 34): bx(m, (x, 41.5, 27), (1.4, 1.4, 1.4), lamp(0xffe2b0))


# ---------------------------------------------------------------- 70 Wafi: Raffles pyramid, the mall, the Obelisk hotel
def raffles(m, L):
    """Three stepped wings that lean to one glass pyramid. Sloping stone piers run up the ends of the wings."""
    A = 'raffles_wafi'; C = here(A, (2067, -1896)); st0 = st(0xe2d3b4, .8, 0, 21); pier = st(0xe6d9bd, .8, 0, 17); g = st(0x7fa3a6, .15, .4, 14); top = 101; H = 68.0; n = 17; fh = H / n; w = 12.2
    ends = [math.atan2(p[1], p[0]) for p in (Vector(here(A, q)) - Vector(C) for q in ((2084, -1960), (2107, -1843), (1991, -1893)))]; LEN = 63
    Lz = lambda z: LEN - (LEN - 19) * (z / H) ** 1.06
    for a in ends:
        u, v = Vector((cos(a), sin(a))), Vector((-sin(a), cos(a))); T = lambda p, q, z: (C[0] + u.x * p + v.x * q, C[1] + u.y * p + v.y * q, z)
        ks = range(n) if L == 0 else range(0, n, 2) if L == 1 else range(0, n, 6); sp = 1 if L == 0 else 2 if L == 1 else 6
        for k in ks:
            z0, z1 = k * fh, min(n, k + sp) * fh; l = Lz(z0); q = l - 3.2
            for s in (-1, 1):
                a_, b_ = ((4, s * w, 0), (q, s * w, 0)) if s < 0 else ((q, s * w, 0), (4, s * w, 0)); a_, b_ = T(*a_)[:2], T(*b_)[:2]; wall(m, a_, b_, z0, z1, st0, -q if s > 0 else 0)
            wall(m, T(q, -w, 0)[:2], T(q, w, 0)[:2], z0, z1, st(0x7e98a2, .15, .3, 7), 0)
            if L < 2:
                bx(m, T(l - 2.2, 0, z1 - .2), (4.6, 2 * w - 1, .45), CREAM, a); [bx(m, T(l - .15, 0, z0 + .75 + .1), (.25, 2 * w - 1.5, 1.0), CREAM, a)]
                if L == 0: [bx(m, T(l - 1.8, q_, z0 + fh / 2), (2.8, .25, fh), CREAM, a) for q_ in (-7.2, -3.6, 3.6, 7.2)]
            else: m.add(([T(l, -w, z0), T(l, w, z0), T(Lz(z1), w, z1), T(Lz(z1), -w, z1)], [(0, 1, 2, 3)]), st(0xcdbf9f, .7, 0, 4), solid=False, uv=[[(-w, z0), (w, z0), (w, z1), (-w, z1)]])
        # sloping piers: two at the corners up to the glass, a shorter one in the middle
        for q_, zt, th in ((-w, H + 5, 1.5), (w, H + 5, 1.5), (0, 40, 1.2)):
            P = [(Lz(0) + 3.4, 0), (Lz(zt) + 2.6, zt), (Lz(zt) - 3.4, zt), (Lz(0) - 3.2, 0)]; V = [T(x, q_ + s * th, z) for s in (-1, 1) for x, z in P]; m.add((V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)]), pier, angle=20, solid=False, uv=[[(x, z) for x, z in P][::-1], [(x, z) for x, z in P], [(0, 0), (0, 70), (3, 70), (3, 0)], [(0, 0), (0, 6), (3, 6), (3, 0)], [(0, 0), (0, 70), (3, 70), (3, 0)]])
        # rotunda at the foot of the wing
        if a is ends[1]: continue  # the north eastern wing ends at a road
        r = 8.5; q = T(LEN + 5, 0, 0); m.add(lathe([(r, 0), (r, 8.2), (r + .5, 8.4), (r + .5, 9.4), (r - .4, 9.4), (r - .4, 8.8)], (28, 12, 6)[L], q[:2], False, True), pier, angle=30, solid=False)
        if L < 2: [bx(m, (q[0] + cos(b) * r, q[1] + sin(b) * r, 3.9), (.5, 1.9, 5.6), st(0x3a4a50, .15, .3), b) for b in (a + d for d in np.linspace(-1.2, 1.2, 7 if L == 0 else 5))]
    # core between the wings and the glass pyramid with its bronze point
    ring = []
    for a in sorted(b % (2 * pi) for b in ends): ring += [a - .42, a + .42]
    Q = lambda r: [(C[0] + r * cos(a), C[1] + r * sin(a)) for a in ring]; shell(m, Q(27), 0, 52, st0, None); zb, rb = 50, 31; rt = lambda z: rb * (top - z) / (top - zb)
    skin(m, [at(Q(rb - 1.5), 47), at(Q(rb), zb), at(Q(rt(92)), 92)], g, cap0=pier, angle=20); skin(m, [at(Q(rt(92) + .15), 92), at(Q(.25), top)], st(0x9a7447, .35, .7), cap1=BRONZE, angle=20); m.add(cyl((*C, top - .5), (*C, top + 3.6), .1, .03, 5), STEEL2, solid=False)
    if L < 2:
        for a in ring: path(m, [(C[0] + rt(z) * cos(a), C[1] + rt(z) * sin(a), z) for z in (zb, 92)], .35, st(0xd8dedc, .4, .4), 4)
        for z in range(56, 92, 6 if L == 0 else 12): path(m, [(*p, z) for p in Q(rt(z) + .05)] + [(*Q(rt(z) + .05)[0], z)], .14, st(0xcfd6d4, .4, .4), 4)
        for z in (20, 35): ledge(m, Q(27), z, .8, .5, CREAM)
    # low stone base that ties the wings together, with an entrance portico to the garden side
    B = [T for a in sorted(b % (2 * pi) for b in ends) for T in ((C[0] + 46 * cos(a - .5), C[1] + 46 * sin(a - .5)), (C[0] + 46 * cos(a + .5), C[1] + 46 * sin(a + .5)))]; shell(m, B, 0, 9, st(0xddcda9, .85, 0, 52), ROOF2); ledge(m, B, 8.6, 1.4, .9, CREAM) if L < 2 else None


def colossus(m, x, y, a, h, seated, L):
    """A plain invented pharaoh in pale stone, facing direction a. Seated: hands on the knees. Standing: arms at the sides, one foot in front."""
    s = h / 10.0; W = st(0xe9e4d6, .8, 0, 17); Y = st(0xd8bf88, .8, 0, 17); u, v = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0)); P = lambda f, l, z: Vector((x, y, 0)) + u * f * s + v * l * s + Vector((0, 0, z * s)); n = (10, 6, 4)[L]
    def limb(pts, r, st_=W): m.add(tube([P(*p) for p in pts], [q * s for q in r], n), st_, angle=70, solid=False)
    def bl(f, l, z, sz, st_=W): bx(m, P(f, l, z), [k * s for k in sz], st_, a)
    b = 0 if seated else 1.4  # height of the hip above the seat line
    if seated:
        bl(-.6, 0, 1.6, (3.0, 3.4, 3.2)); bl(-1.9, 0, 3.2, (.6, 3.4, 4.0)); bl(.6, 0, .25, (4.6, 3.6, .5)); hip = 3.3
        for q in (-.75, .75): limb([(-.4, q, 3.6), (1.7, q, 3.6)], [.72, .62]); limb([(1.6, q, 3.7), (1.6, q, .6)], [.6, .45]); bl(2.0, q, .65, (1.5, .75, .4)); limb([(-.3, q * 2.1, 6.1), (0, q * 2.2, 4.6), (1.5, q * 1.1, 4.25)], [.42, .38, .25]); 
        base = 3.6
    else:
        bl(0, 0, .25, (3.6, 3.2, .5)); base = 5.0
        for q, f in ((-.62, -.2), (.62, .7)): limb([(f * 0, q, 4.8), (f * .7, q, 2.7), (f, q, .7)], [.68, .52, .36]); bl(f + .45, q, .7, (1.5, .62, .4)); limb([(-.05, q * 2.75, 7.6), (0, q * 2.95, 5.9), (.25, q * 2.75, 4.4)], [.42, .36, .3]); bl(.3, q * 2.75, 4.2, (.55, .45, .6))
        m.add(tube([P(0, 0, 5.4), P(.1, 0, 3.5)], [1.12 * s, 1.35 * s], n), Y, angle=40, solid=False)
    m.add(loft([[P(f * .62, l, base + dz) for f, l in ell(r1, r2, n)] for dz, r1, r2 in ((0, 1.0, 1.15), (1.0, .85, .95), (2.3, 1.05, 1.5), (2.75, .9, 1.62), (3.05, .55, .6))]), W, angle=60, solid=False); z = base + 3.5
    m.add(loft([[P(f + .1, l, z + dz) for f, l in ell(r1, r2, n)] for dz, r1, r2 in ((-.3, .4, .38), (0, .62, .55), (.5, .75, .66), (1.0, .72, .64), (1.3, .5, .46))]), W, angle=60, solid=False)
    if L < 2:  # striped headcloth, beard, nose, brow, crown
        for q in (-1, 1): m.add(loft([[P(f, q * l, zz) for f, l, zz in R] for R in ([(.35, .55, z + 1.25), (-.5, .5, z + 1.45), (-.75, .3, z + 1.3), (.2, .3, z + 1.45)], [(.25, .92, z + .6), (-.5, .95, z + .6), (-.75, .5, z + .5), (.2, .6, z + .6)], [(.42, 1.12, z - .25), (-.4, 1.2, z - .2), (-.6, .6, z - .2), (.25, .7, z - .2)], [(.75, .85, z - 1.4), (.35, .95, z - 1.3), (.3, .45, z - 1.3), (.72, .4, z - 1.4)])]), Y, angle=30)
        bl(.72, 0, z - .45, (.32, .34, 1.0), Y); bl(.9, 0, z + .62, (.25, .2, .38)); bl(.72, 0, z + 1.02, (.3, 1.05, .14), Y); m.add(lathe([(.62 * s, (z + 1.2) * s), (.72 * s, (z + 1.6) * s), (.82 * s, (z + 2.2) * s), (.86 * s, (z + 2.25) * s)], n, tuple(P(-.05, 0, 0))[:2]), W, angle=40, solid=False)


def obelisk_small(m, x, y, h, L, a=0.0):
    w = h * .055; S = [rot(p, a) for p in ((-w, -w), (w, -w), (w, w), (-w, w))]; f = lambda k: [(x + p * k, y + q * k) for p, q in S]
    bx(m, (x, y, .5), (w * 3.6, w * 3.6, 1), CREAM, a); skin(m, [at(f(1), 1), at(f(.68), h * .93)], st(0x5a4038, .35, 0, 52), angle=20); skin(m, [at(f(.68), h * .93), at(f(.03), h)], GOLD, cap1=GOLD, angle=20)


def cavetto(m, P, z, h, out, L, style=st(0xe0c98f, .7), keep=None):
    """Egyptian cornice: round bar, hollow curve with upright flutes, flat band."""
    K = (5, 3, 1)[L]; prof = [(0, 0)] + [(out * (1 - cos(pi / 2 * i / K)), h * .78 * i / K) for i in range(1, K + 1)] + [(out, h), (-.1, h)]; m.add(loft([at(off(P, o), z + q) for o, q in prof], False, False), style, angle=40, solid=False)
    if L == 0:
        for a, b, t, n, l in edges(P):
            k = int(l / 1.1)
            for i in range(k): c = a + t * (i + .5) * l / k; V = [(*(c + t * d + n * (o + .10)), z + q) for o, q in prof[1:K + 1] for d in (-.18, .18)]; m.add((V, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(K - 1)]), tint(style, 0xc9a964), angle=60, solid=False)


def pylon_gate(m, c, a, w, h, L, sign=None, ar=None):
    """Temple front: two leaning towers, a deep doorway with a cornice, colossi on both sides. c middle of the front, facing the right hand side of a."""
    t = Vector((cos(a), sin(a))); n = Vector((t.y, -t.x)); T = lambda s, o, z: (c[0] + t.x * s + n.x * o, c[1] + t.y * s + n.y * o, z); tw = w * .34; gate = w - 2 * tw
    for s in (-1, 1):
        x0, x1 = sorted((s * gate / 2, s * w / 2)); R = [[T(p, q, z) for p, q in ((x0 + k, 2 - k), (x1 - k, 2 - k), (x1 - k, -4 + k), (x0 + k, -4 + k))][::1] for z, k in ((0, 0), (h, 1.1))]; skin(m, [r if sum(r[i][0] * r[(i + 1) % 4][1] - r[(i + 1) % 4][0] * r[i][1] for i in range(4)) > 0 else r[::-1] for r in R], STONE, cap1=ROOF2, angle=20); P = [q[:2] for q in R[1]]; cavetto(m, ccw(P), h, 1.8, .8, L)
        if L < 2: [m.add(cyl(T(s * (gate / 2 + tw * f), 2.4, 0), T(s * (gate / 2 + tw * f), 2.2, h + 7), .16, .06, 6), st(0x6a4a34, .7), solid=False) for f in (.3, .72)]
    P = [T(p, q, 0)[:2] for p, q in ((-gate / 2, .8), (gate / 2, .8), (gate / 2, -4), (-gate / 2, -4))]; P = ccw(P); dh = h * .62; shell(m, P, dh, h * .80, STONE, ROOF2); cavetto(m, P, h * .80, 1.4, .6, L)
    a_, b_ = T(-gate / 2, -1.2, 0)[:2], T(gate / 2, -1.2, 0)[:2]; wall(m, a_, b_, 0, dh, st(0x31404a, .1, .2, 53), 0); flat(m, [T(p, q, 0)[:2] for p, q in ((-gate / 2, .8), (-gate / 2, -1.2), (gate / 2, -1.2), (gate / 2, .8))], dh, CREAM)
    if L < 2:
        [fin(m, Vector(a_).lerp(Vector(b_), i / 6), n, 0, dh, .25, .2, BRONZE) for i in range(7)]; bx(m, T(0, -.9, 3.2), (gate, .3, .35), BRONZE, a); bx(m, T(0, 1.6, .12), (gate + 1, 3.4, .24), CREAM, a)
        if sign: text(m, sign, T(0, .95, dh + (h * .18 - 1.5) / 2 + .05), 1.45, lamp(0xf4d28a), a, .12)


def wafi_mall(m, L):
    """The mall as the map outlines it: sandstone walls with relief and an Egyptian cornice, three glass pyramids on the roof, temple gates to the inner road."""
    A = 'wafi_mall'; body = loc('wafi_body', A, (.6, 3, 8)[L]); R = lambda x, y: here(A, (x, y)); S = st(0xdac7a0, .85, 0, 52); h = 14
    if L < 2:
        for a, b, t, n, l in edges(body):
            wall(m, a, b, -.5, h, S)
            if l > 9:  # battered buttresses and tall slit windows
                k = max(1, int(l / 9)); 
                for i in range(k):
                    c = a + t * (i + .5) * l / k
                    if L == 0: bx(m, (*(c + n * .05), 5.6), (1.5, .3, 6.6), CREAM, math.atan2(t.y, t.x)); bx(m, (*(c + n * .12), 5.6), (1.05, .25, 6.0), st(0x26313a, .12, .3), math.atan2(t.y, t.x))
                    q = a + t * i * l / k; fin(m, q, n, 0, h - .4, .55, 1.3, CREAM, z2=None)
        flat(m, body, h, ROOF2); cavetto(m, body, h - .6, 2.2, 1.0, L)
    else: shell(m, body, 0, h + 1.5, S, ROOF2)
    glass = st(0x9fc0c4, .15, .3, 7)
    for (x, y), r, hh in (((1868, -1712), 17, 17), ((1850, -1775), 17, 17), ((1925, -1836), 19, 19)):
        c = R(x, y); q = [(c[0] + r * sx, c[1] + r * sy) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; shell(m, off(q, 1), h, h + 2.4, STONE, CREAM); skin(m, [at(q, h + 2.4), at([(c[0] + (x_ - c[0]) * .03, c[1] + (y_ - c[1]) * .03) for x_, y_ in q], h + 2.4 + hh)], glass, angle=10)
        if L < 2:
            for x_, y_ in q: path(m, [(x_, y_, h + 2.4), (*c, h + 2.5 + hh)], .3, GOLD, 4)
            for e in range(4):  # stained glass field in the middle of each face
                a_, b_ = Vector((*q[e], h + 2.4)), Vector((*q[(e + 1) % 4], h + 2.4)); ap = Vector((*c, h + 2.4 + hh)); mid = (a_ + b_) / 2; nn = (b_ - a_).cross(ap - a_).normalized()
                for k in range(1, 4): p0, p1 = a_.lerp(ap, k / 4), b_.lerp(ap, k / 4); path(m, [p0, p1], .12, st(0xd8d0b8, .5, .3), 4)
                for k, col in enumerate((0x2a6fb0, 0xc23a2a, 0xd9a733, 0x2d8a5b)[:4 if L == 0 else 2]): s0, s1 = .16 + .16 * k, .30 + .16 * k; W_ = .5 * (1 - s0); V = [mid.lerp(ap, s0) + (b_ - a_) * d * W_ + nn * .4 for d in (-.5, .5)] + [mid.lerp(ap, s1) + (b_ - a_) * d * W_ * .84 + nn * .4 for d in (.5, -.5)]; m.add(([tuple(v) for v in V], [(0, 1, 2, 3)]), st(col, .2, 0, 15), solid=False)
    # temple gates: towards the inner road in the north (with AYA inside), and towards the southern crossing
    for q, w, hh, sg in (((1951, -1630.3), 31, 19, 'WAFI CITY'), ((1869, -1631), 24, 17, 'AYA UNIVERSE'), ((2020, -1799), 26, 16, 'WAFI MALL')):
        e = side(body, R(*q)); p = Vector(R(*q)); s = min(e[4] - w / 2, max(w / 2, (p - e[0]).dot(e[2]))) if e[4] > w else e[4] / 2; c = e[0] + e[2] * s + e[3] * 1.2; a = math.atan2(e[2].y, e[2].x); pylon_gate(m, c, a, w, hh, L, sg)
        f = math.atan2(e[3].y, e[3].x)
        if L < 2 and w > 25: [colossus(m, *(c + e[2] * d + e[3] * 5.2), f, 9.2 if k else 12, k, L) for d, k in ((-w * .33, 0), (w * .33, 1))] if L == 0 or w > 30 else None
        if w > 30: [obelisk_small(m, *(c + e[2] * d + e[3] * 6.5), 17, L, a) for d in (-w * .56, w * .56)]
    if L == 0: gear(m, body, h, 26, 3)


def sofitel_obelisk(m, L):
    """Tall stone tower with the taper and the point of an obelisk, glass wings to its sides, a sandstone base."""
    A = 'sofitel_obelisk'; P = loc('obelisk', A, 1.0); C = centre(P); h = 230; stn = st(0xd9cbb0, .75, 0, 21); gl = st(0x7f949e, .15, .4, 14); pale = st(0xe5dac2, .75, 0, 17)
    sq = lambda hx, hy: [(C[0] - hx, C[1] - hy), (C[0] + hx, C[1] - hy), (C[0] + hx, C[1] + hy), (C[0] - hx, C[1] + hy)]
    Q = ccw(P); shell(m, Q, 0, 24, st(0xd6c49d, .85, 0, 52), ROOF2); cavetto(m, Q, 23.4, 2.6, 1.0, min(L, 1) if L < 2 else 2)
    cut = lambda hx, hy, c: [(C[0] + sx * x, C[1] + sy * y) for sx, sy, o in ((1, -1, 0), (1, 1, 1), (-1, 1, 0), (-1, -1, 1)) for x, y in (((hx - c, hy), (hx, hy - c)) if not o else ((hx, hy - c), (hx - c, hy)))]
    # stages: wide glass body, then the stone shaft that tapers to the point
    for hx, hy, z0, z1, s in ((17.2, 13.4, 24, 150, gl), (14.6, 11.4, 150, 192, gl)):
        O = cut(hx, hy, 2.2); shell(m, O, z0, z1, s, ROOF2)
        if L < 2: ledge(m, O, z1 - 1, 2.4, .7, pale)
        if L == 0: [ledge(m, O, z, .5, .25, pale) for z in np.arange(z0 + 14, z1 - 6, 14.4)]
    T = lambda z: lerpt([(24, 1.0), (206, .74)], z)
    for hx, hy in ((9.6, 18.8), (22.6, 7.6)):
        zs = [24, 206]; skin(m, [at(sq(hx * T(z), hy * T(z)), z) for z in zs], stn, angle=15, cap1=pale)
        if L < 2:
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): V = [(C[0] + sx * (hx * T(z)), C[1] + sy * (hy * T(z)), z) for z in zs]; path(m, V, .75, pale, 4)
    tp = lambda k: [(C[0] + x * k, C[1] + y * k) for x, y in ((-16.7, -14), (16.7, -14), (16.7, 14), (-16.7, 14))]; shell(m, tp(1), 200, 207, pale, ROOF2); ledge(m, tp(1), 206, 1.6, 1.0, CREAM) if L < 2 else None
    skin(m, [at(tp(.86), 207), at(tp(.03), h)], st(0xcfa75a, .3, .75), cap1=GOLD, angle=10)
    if L < 2:
        for x, y in tp(.86): path(m, [(x, y, 207), (C[0], C[1], h)], .3, lamp(0xffd890), 4)
        for f, r0 in ((0, 18.8), (pi / 2, 22.6), (pi, 18.8), (-pi / 2, 22.6)):  # a glass strip up the middle of each stone face
            n = Vector((sin(f), -cos(f))); t = Vector((cos(f), sin(f))); V = [(*(Vector(C) + n * (r0 * T(z) + .15) + t * d), z) for z in (30, 198) for d in (-2.2, 2.2)]; m.add(([V[0], V[1], V[3], V[2]], [(0, 1, 2, 3)]), st(0x5f7f8d, .12, .4, 16), solid=False, uv=[[(-2.2, 30), (2.2, 30), (2.2, 198), (-2.2, 198)]])
    e = side(Q, here(A, (1885, -1562))); c = (e[0] + e[1]) / 2; pylon_gate(m, c + e[3] * .5, math.atan2(e[2].y, e[2].x), min(16, e[4] + 4), 13, L, 'SOFITEL' if L == 0 else None)



# ---------------------------------------------------------------- 42 Mohammed Bin Rashid Library
def library(m, L):
    """An open book on a rehl: two thick leaves that rise from the spine to the long sides, crossed stands under them, glass halls between."""
    A = 'mbr_library'; pan = st(0xecebe6, .45, .1, 50); page = st(0xf3f1ea, .5, 0, 12); edge = st(0xf5f3ec, .5); g = st(0x6d7f88, .12, .4, 16); n = (24, 10, 2)[L]
    prof_in = lambda t: (6 + 42 * t, 20.5 + 15.5 * t ** 1.6 - 1.2 * sin(pi * t))  # upper face of a leaf, t 0 at the spine
    prof_out = lambda t: (3 + 45.2 * t, 11.0 + 21.5 * t ** 1.45)                  # its cover
    xe = lambda y, s: (68 + 19 * smooth(14, 48, y)) if s > 0 else -(48 + 28 * smooth(14, 48, y))  # the leaves reach further at their corners, as on the map
    K = (14, 7, 3)[L]
    for q in (-1, 1):
        U, D = [], []
        for f, R in ((prof_in, U), (prof_out, D)):
            for i in range(K + 1): y, z = f(i / K); R.append([(lerpt([(0, xe(y, -1)), (1, xe(y, 1))], j / n), q * y, z) for j in range(n + 1)])
        for R, s, f in ((U, page, q < 0), (D, pan, q > 0)):
            V = [p for r in R for p in r]; N = n + 1; F = []; uv = []; run = [0]
            for i in range(K): run.append(run[-1] + math.dist(R[i][0][1:], R[i + 1][0][1:]))
            for i in range(K):
                for j in range(n):
                    a = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; a = a[::-1] if f else a; F.append(tuple(u * N + v for u, v in a)); uv.append([(R[u][v][0], run[u]) for u, v in a])
            m.add((V, F), s, angle=40, solid=False, uv=uv)
        # outer edge and the page ends: a stack of sheets
        a, b = U[-1], D[-1]; V = a + b; N = n + 1; m.add((V, [(j, j + 1, N + j + 1, N + j)[::1 if q > 0 else -1] for j in range(n)]), edge, solid=False)
        for e, sx in ((0, -1), (n, 1)):
            r = [R[e] for R in U]; o = [R[e] for R in D]; V = r + o; k = len(r); m.add(both((V, [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)])), st(0xe4dfd2, .6), solid=False)
            if L < 2:
                for t in ((.18, .36, .54, .72, .88) if L == 0 else (.3, .7)):
                    c = [Vector(r[i]).lerp(Vector(o[i]), t) for i in range(1, k)]; V = [v for p in c for v in (p, p + Vector((sx * 1.1, 0, 0)), p + Vector((sx * 1.1, 0, .32)), p + Vector((0, 0, .32)))]; m.add(both((V, [(4 * i + u, 4 * i + v, 4 * i + 4 + v, 4 * i + 4 + u) for i in range(k - 2) for u, v in ((0, 1), (1, 2), (2, 3))])), edge, angle=30, solid=False)
        # the crossed stands of the rehl under each leaf, one at each end and three between
        for x in ((-46, -16, 14, 40, 64) if L < 2 else (-46, 64)):
            w = 3.0 if x in (-46, 64) else 1.6; V = [(x + d, y_, z_) for d in (-w / 2, w / 2) for y_, z_ in ((q * 31, 0), (q * 25.5, 0), (-q * 6, 14.5), (-q * 2, 14.8))]; m.add((V, [(0, 1, 2, 3)[::q], (7, 6, 5, 4)[::q]] + [tuple(v)[::-q] for v in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]), page, angle=20)
    # glass halls: a low one under the covers, a high one between the leaves with its own roof
    H = [(-47, -27), (65, -27), (65, 27), (-47, 27)]; shell(m, H, 0, 13, g); flat(m, H, 13, ROOF2)
    M = [(-46, -15), (66, -15), (66, 15), (-46, 15)]; shell(m, M, 9, 24, g); T = [[(-46, y, 24 + 3.6 * cos(y / 15 * pi / 2)) for y in np.linspace(-15, 15, (9, 5, 3)[L])], [(66, y, 24 + 3.6 * cos(y / 15 * pi / 2)) for y in np.linspace(-15, 15, (9, 5, 3)[L])]]; m.add(loft(T, False, False, False), st(0x5f7480, .12, .4, 7), solid=False, uv=[[(-46, y), (-46, y + 3), (66, y + 3), (66, y)] for y in np.linspace(-15, 12, (8, 4, 2)[L])])
    for x in (-46, 66): V = [(x, y, z) for y, z in ((-15, 24), *[(t[1], t[2]) for t in T[0]], (15, 24))]; m.add(both((V, [tuple(range(len(V)))])), g, solid=False)
    if L < 2:
        for x in np.linspace(-46, 66, 15 if L == 0 else 6): path(m, [(x, y, 24.1 + 3.6 * cos(y / 15 * pi / 2)) for y in np.linspace(-15, 15, 9 if L == 0 else 5)], .16, STEEL2, 4)
        fins(m, H, 4.0 if L == 0 else 12, 0, 13, .5, .22, st(0xd8d6cf, .5, .2)); ledge(m, H, 12.4, .9, 1.0, page)
        for x in (-46.1, 66.1): s = -1 if x < 0 else 1; [bx(m, (x + s * .2, y, 17), (.5, .3, 19), STEEL2) for y in np.linspace(-14, 14, 9 if L == 0 else 4)]
    # southern hall with its round end, and the porch in the middle of the west side (facing the car park)
    S = [(-46, -14), (-46, 15)] + [(-88 + 3 * (1 - cos(a)) , 15 * cos(a) * (1 if abs(a - pi / 2) > 9 else 1)) for a in np.linspace(.35, pi - .35, 7)]; S = [(-46, -14), (-46, 15), (-83, 14.6), (-87, 12.5), (-88.5, 9), (-88.5, -9), (-86.5, -12), (-83, -13.6)]; S = ccw(S)
    shell(m, S, 0, 8.4, st(0xd9d3c6, .7, 0, 50), ROOF2); ledge(m, S, 7.9, 1.0, .5, page) if L < 2 else None
    for q, x in ((1, 8), (-1, 6)):
        a = pi if q > 0 else 0
        if L < 2:
            bx(m, (x, q * 33, 5.2), (20, 13, .5), page); [bar(m, (x + d, q * 38.4, 0), (x + d, q * 38.4, 5), .22, STEEL2, 8) for d in (-9, -3, 3, 9)]; doors(m, (x, q * 27.1), (cos(a), sin(a)), 14, 3.6, 7)
            for i in range(3): bx(m, (x, q * (29.6 + i * .45), .45 - i * .15), (24 - i * .0, 5.2, .15 * 2), PAVE)
    if L == 0:
        text(m, 'MOHAMMED BIN RASHID LIBRARY', (8, 39.9, 5.6), .95, st(0x6b5334, .4, .5), pi, .15); text(m, 'MOHAMMED BIN RASHID LIBRARY', (6, -39.9, 5.6), .95, st(0x6b5334, .4, .5), 0, .15); gear(m, S, 8.4, 5, 2)
        for x in range(-70, 84, 14): [bar(m, (x, q * 45.5, .05), (x, q * 45.5, .5), .16, lamp(0xffe6bd), 6, cap=True) for q in (-1, 1) if not (q < 0 and -6 < x < 18)]


# ---------------------------------------------------------------- 44 Jameel Arts Centre
def jameel(m, L):
    """White fluted boxes of different heights around small gardens, tied together by a concrete colonnade on the waterside and the car park side."""
    A = 'jameel_arts'; a0 = DEG(-9.5 - ROW[A]['rot']); W = st(0xe8eaea, .38, .35, 51); W2 = st(0xdfe2e3, .4, .35, 51); g = st(0x7f939b, .12, .4, 7); T = lambda p: here(A, p)
    # x, y of the middle on the map, length and width along the axis of the building, storeys
    B = [((4073, -1755), 25, 21, 13.2), ((4092, -1784), 16, 20, 9.4), ((4097, -1752), 17, 22, 17.6), ((4111, -1757), 9, 13, 9.0), ((4120, -1751), 11, 14, 13.4), ((4134, -1756), 17, 17, 17.6), ((4151, -1758), 14, 19, 13.2), ((4166, -1762), 14, 18, 9.4), ((4104, -1772), 9, 12, 9.0)]
    lo = 4.4
    for i, (c, l, w, h) in enumerate(B):
        c = T(c); a = a0 if i != 1 else a0 + DEG(-36); Q = [(c[0] + x, c[1] + y) for x, y in (rot(p, a) for p in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)))]
        P = off(Q, -1.6); shell(m, P, 0, lo, g); shell(m, Q, lo, h, W if i % 2 else W2); flat(m, Q[::-1], lo, st(0xd9d7d0, .8)); flat(m, off(Q, -.35), h - .9, ROOF2)
        m.add(loft([at(Q, h), at(off(Q, -.35), h), at(off(Q, -.35), h - .9)], False, False), WHITE, angle=20, solid=False)
        if L == 0:  # deep window boxes, one or two to a side
            for k, (p, q, t, n, l_) in enumerate(edges(Q)):
                if (i + k) % 2 or h < 9: continue
                ww, hh = min(l_ * .55, 8.5), 3.4; z = lo + 1.2 if h < 12 else h - 5.6; c_ = p + t * l_ * (.38 + .24 * ((i * 7 + k) % 2)); an = math.atan2(t.y, t.x); bx(m, (*(c_ + n * .02), z + hh / 2), (ww, .1, hh), st(0x26333a, .08, .3, 7), an)
                for d, s in ((0, (ww + .5, .7, .22)),): bx(m, (*(c_ + n * .3), z), s, WHITE, an); bx(m, (*(c_ + n * .3), z + hh), s, WHITE, an)
                for d in (-1, 1): bx(m, (*(c_ + t * d * (ww / 2 + .12) + n * .3), z + hh / 2), (.22, .7, hh), WHITE, an)
            gear(m, off(Q, -1), h - .9, 3, i + 4, h=(.8, 1.4), size=(1.4, 2.6)); fins(m, P, 2.4, 0, lo, .15, .1, DARKM)
        if L < 2: [bar(m, (*p, 0), (*p, lo), .22, CONCR, 8 if L == 0 else 4) for p in Q]
    # concrete colonnade: a flat roof on slender blades that follows the outline on the map
    O = [T(p) for p in ((4049.8, -1758.8), (4074.8, -1737.6), (4161.1, -1745.1), (4181.9, -1768.7), (4179.8, -1776.3), (4119.8, -1764.2), (4091.9, -1802.6))]; O = ccw(O); I = off(O, -4.2)
    m.add(loft([at(I, 4.4), at(O, 4.4), at(O, 4.95), at(I, 4.95)], False, False), CONCR, angle=20, solid=False)
    if L < 2: fins(m, off(O, -.4), 2.6 if L == 0 else 7.8, 0, 4.4, .15, .28, st(0xcfcac0, .85, 0, 17), top=False); fins(m, I, 5.2 if L == 0 else 15.6, 0, 4.4, .15, .28, CONCR, top=False)
    slab(m, off(O, .6), -.6, .14, PAVE, False)
    if L < 2:
        for i, (x, y) in enumerate(((4077, -1767), (4083, -1766), (4098, -1777), (4094, -1783), (4111, -1768), (4128, -1766), (4143, -1766), (4086, -1744), (4160, -1752))):  # garden courts
            p = T((x, y)); k = .8 if i % 2 else 1.1; m.add(lathe([(2.6, .14), (2.4, .5)], (12, 6)[L], p), st(0xb79a6d, .95), angle=30, solid=False)
            if i % 3 == 0: palm2(m, *p, 6.5, L, i)
            else: [bush(m, p[0] + dx, p[1] + dy, .4, .9 * k, 1.5 * k, st(0x6f7f4d, .95, 0, 59), 6, 2, i + j) for j, (dx, dy) in enumerate(((0, 0), (1.3, .6), (-.8, 1.1)))]
    e = [q for q in edges(O) if (Vector(T((4071, -1781))) - (q[0] + q[1]) / 2).length < 6][0]; c = (e[0] + e[1]) / 2; an = math.atan2(e[2].y, e[2].x)
    if L < 2: text(m, 'JAMEEL ARTS CENTRE', (*(c + e[3] * .1), 5.0), 1.1, st(0x2c2f31, .5), an, .15) if L == 0 else None; bx(m, (*(c + e[3] * 1.6), 4.68), (12, 4, .5), WHITE, an)


# ---------------------------------------------------------------- 25 Dubai Creek Harbour
def harbour_point(m, L):
    """The two hotel towers at the harbour: rounded corners, a white balcony at every floor that swells and draws back, stepped tops, terraced podiums."""
    A = 'dch_harbour_point'; band = st(0xeeedea, .45); g = st(0x71858f, .12, .4, 14); fh = 4.0
    for k, h, sd in (('tower2', 266, 0), ('tower1', 226, 2.1)):
        P = loc(k, A, 1.5); C = centre(P); n = (30, 16, 10)[L]; Q = round_(P, n, 2); nf = int(h / fh); axis = math.atan2(*reversed(Vector(P[0]) - Vector(C)))
        up = lambda z: 1 if z < h - 62 else lerpt([(0, 1), (.33, .93), (.34, .84), (.67, .80), (.68, .66), (1, .60)], (z - h + 62) / 62)
        core = lambda z, o=0: off(scale(Q, up(z)), -2.0 + o)
        brk = [0, h - 62, h - 41.5, h - 41.4, h - 20.5, h - 20.4, h - 5]
        skin(m, [at(core(z), z) for z in brk], g, cap1=ROOF2, angle=50)
        ang = [math.atan2(y - C[1], x - C[0]) for x, y in Q]
        fl = range(8, nf - 1) if L == 0 else range(8, nf - 1, 3) if L == 1 else ()
        for f in fl:
            z = f * fh; R = scale(Q, up(z)); V0 = off(R, -2.1); w = [1.9 + 1.0 * sin(2 * a + sd + z / 38) for a in ang]; R1 = [tuple(Vector(c).lerp(Vector(q), min(1.25, .32 + .3 * ww))) for c, q, ww in zip(V0, R, w)]; t = .42 if L == 0 else 1.6; u = 1.0 if L == 0 else 0
            m.add(loft([at(V0, z - t), at(R1, z - t), at(R1, z + .75 * u)] + ([at(V0, z)] if L else [at(R1, z + .1), at(V0, z + .1)][1:]), False, False), band, angle=50, solid=False)
        if L < 2:  # white blades that run up between the balconies and end at the steps of the top
            for i in range(0, n, 3 if L == 0 else 4):
                q = Vector(Q[i]) - Vector(C); d = q.normalized(); [fin(m, Vector(C) + q * up((a + b) / 2) - d * 1.2, d, a, b, 1.3, .7, band) for a, b in ((32, h - 60), (h - 62, h - 38), (h - 41, h - 16), (h - 20, h - 1))]
            T = core(h - 5); shell(m, off(T, .8), h - 5, h - .4, st(0xf3e7cc, .4, 0, 17)); ledge(m, off(T, .8), h - .8, .8, .4, band); gear(m, T, h - 5, 5, 3, h=(2, 4)) if L == 0 else None
    for k in ('podium1', 'podium2'):
        P = loc(k, A); hs = [0, 7, 13, 19, 25, 30]
        for i in range(5 if L < 2 else 1):
            z0, z1 = (hs[i], hs[i + 1]) if L < 2 else (0, 30); Q = off(P, -.4 * i); shell(m, Q, z0, z1, st(0xc9c4b8, .5, 0, 53) if i == 0 and L < 2 else st(0xd9d4c8, .55, .1, 19), ROOF2 if i == 4 or L == 2 else None)
            if L < 2: ledge(m, Q, z1 - .9, 1.3 if i < 4 else 2.1, 1.1 - .1 * i, band)
        if L < 2:
            fins(m, off(P, -.3), 6.5 if L == 0 else 19, 0, 6.2, .5, .8, st(0xd8cfbd, .7, 0, 17)); Q = off(P, -4); C = centre(Q); 
            for i in range(9 if L == 0 else 4):  # pool deck with planting and shades
                a = Vector(Q[i % len(Q)]).lerp(Vector(Q[(i + 1) % len(Q)]), .25 + .5 * ((i * 5) % 3) / 2); 
                if i % 3 == 0: bx(m, (*a, 32.2), (6, 4, .25), band); [bar(m, (a.x + p, a.y + q, 30), (a.x + p, a.y + q, 32.2), .1, band, 5) for p in (-2.6, 2.6) for q in (-1.6, 1.6)]
                else: bush(m, *a, 30.4, 1.5, 2.4, GREEN, 6, 2, i)
            if L == 0: rail(m, off(P, -1), 31.2, STEEL2, 1.1, 6, True)
    if L == 0:
        for k, a, b in (('podium1', (4476, -3954), (4508, -3939)), ('podium2', (4387, -4071), (4373, -4106))):  # porch towards the boulevard
            e = side(loc(k, A), here(A, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))); c = (e[0] + e[1]) / 2; an = math.atan2(e[2].y, e[2].x); doors(m, c, e[2], min(16, e[4] * .5), 4.4, 8); bx(m, (*(c + e[3] * 1.9), 5.6), (min(22, e[4] * .7), 4.6, .6), WHITE, an); text(m, 'ADDRESS', (*(c + e[3] * 4.3), 5.95), 1.5, lamp(0xffe3b5), an, .15)


def viewing_point(m, L):
    """A white steel walkway that climbs in a slow curve and ends 26 m out over the water, with silver hoops over the deck."""
    n = (36, 14, 5)[L]; white, st_ = st(0xeef0ef, .35, .2), st(0xc9ced0, .25, .8); X = lambda t: -35 + 70 * t; Yc = lambda t: 5.5 * sin(pi * t) - 2.5; Z = lambda t: 1.0 + 9.6 * smooth(0, .92, t); W = lambda t: 2.3 + 1.6 * smooth(.62, 1, t); B = lambda t: .55 + 2.1 * sin(pi * min(1, t * 1.05 + .02)) ** 2 * (1 - .75 * smooth(.7, 1, t)); T = [i / n for i in range(n + 1)]
    R = [[(X(t), Yc(t) + y, z) for y, z in ((-W(t), Z(t) - .35), (-W(t) * .35, Z(t) - B(t)), (W(t) * .35, Z(t) - B(t)), (W(t), Z(t) - .35), (W(t), Z(t)), (-W(t), Z(t)))] for t in T]; m.add(loft([r[::-1] for r in R]), white, angle=30)
    m.add(loft([[(X(t), Yc(t) - W(t) + .25, Z(t) + .03), (X(t), Yc(t) + W(t) - .25, Z(t) + .03)] for t in T], False, False, False), st(0x9b7b57, .8, 0, 59), solid=True, angle=40) if L < 2 else None
    if L < 2:
        for s in (-1, 1): rail(m, [(X(t), Yc(t) + s * W(t), Z(t)) for t in T], 0, st_, 1.2, 1.4 if L == 0 else 5); path(m, [(X(t), Yc(t) + s * (W(t) + .03), Z(t) - .12) for t in T], .07, lamp(0xbfe4ff), 4)
        for s in (-1, 1): V = [p for t in T for p in ((X(t), Yc(t) + s * W(t), Z(t) + .08), (X(t), Yc(t) + s * W(t), Z(t) + 1.12))]; m.add(both((V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)])), st(0xa9c4c8, .08, .5), solid=False) if L == 1 else None
    hoop = lambda t, r, th: path(m, [(X(t) - .25 * r * (1 - cos(a)), Yc(t) + (W(t) + .35) * sin(a), Z(t) + r * .92 - r * cos(a)) for a in np.linspace(.35, 2 * pi - .35, (22, 12, 8)[L])], th, st_, 6 if L == 0 else 4)
    for t in ((.18, .32, .46, .60, .74, .87, .985) if L < 2 else (.3, .6, .985)): hoop(t, 1.95 + 1.0 * smooth(.6, 1, t), .13 if L < 2 else .25)
    for x, k in ((-14, 0), (4, 1)):  # raking piers on the breakwater, all behind the shoreline
        t = (x + 35) / 70; z = Z(t) - B(t) + .15
        for s in (-1, 1): bar(m, (x - 1.5, Yc(t) + s * 1.9, -1.2), (x + 2.6 * k, Yc(t) + s * .5, z), .55, white, 10 if L == 0 else 5, .34)
        bx(m, (x - 1.5, Yc(t), -.25), (3.4, 6.2, .9), CONCR)
    bx(m, (-35.8, Yc(0), .35), (2.4, 5.2, 1.3), CONCR)
    if L == 0: text(m, 'THE VIEWING POINT', (-31, Yc(0) - 3.2, .35), .7, st_, 0, .12); bx(m, (-31, Yc(0) - 3.0, .15), (8.6, .5, .5), CONCR)


# ---------------------------------------------------------------- 93 Deep Dive Dubai
def deep_dive(m, L):
    """An oyster of two ribbed shells, open to the west where people go in. The outline on the map gives the size of both shells."""
    A = 'deep_dive'; n = (56, 24, 12)[L]; K = (12, 6, 3)[L]; sh = st(0xd9d2c4, .3, .35, 56); inn = st(0xeae4da, .3, .3); lip = st(0xefe9de, .35, .2)
    rx = lambda a, g: 41 * (1 + .035 * cos(7 * a + 1) * g)  # scalloped rim
    def shell_(cx, cy, r, h, tilt, z0, g, th, ph):
        R = []
        for k in range(K + 1):
            f = k / K; ring = []
            for i in range(n):
                a = 2 * pi * i / n; rr = r * (1 + .03 * cos(9 * a + ph) * g) * sin(pi / 2 * f ** .8) ; x, y = rr * cos(a), rr * .98 * sin(a); z = z0 + h * cos(pi / 2 * f ** .9) ** .8 + tilt * (-x / r); z += .35 * g * cos(18 * a) * f; ring.append((cx + x, cy + y, z))
            R.append(ring)
        return R
    # upper shell: hinge in the east, mouth in the west. Drawn from the rim to the crown.
    up = shell_(1, 0, 40.5, 7.0, 3.4, 9.0, 1, 1, 0); up = up[::-1]; r_ = [math.hypot(p[0] - 1, p[1]) for p in (q[0] for q in up)]; skin(m, up, sh, angle=70, u=[i * 256.0 / n for i in range(n + 1)], v=[r_[0] - r for r in r_])
    rim = up[0]; low = [(1 + (x - 1) * .985, y * .985, z - .9) for x, y, z in rim]; m.add(loft([low, rim], False, False), lip, angle=60, solid=False); m.add(loft([[(1 + (x - 1) * .72, y * .72, z + .9 * 0 + 1.4) for x, y, z in low], low], False, False), inn, angle=60, solid=False)
    # lower shell: a bowl that lifts off the ground towards the west and carries the terrace
    bowl = [[(1 + 39.0 * s * (1 + .03 * cos(9 * a)) * cos(a), 38.6 * s * (1 + .03 * cos(9 * a)) * sin(a), z + (1.2 * -cos(a) * (z > 1))) for a in (2 * pi * i / n for i in range(n))] for s, z in ((.80, -.4), (.90, .8), (.97, 2.6), (1.0, 4.2))]; skin(m, bowl, sh, angle=70, u=[i * 256.0 / n for i in range(n + 1)])
    m.add(loft([bowl[-1], [(1 + (x - 1) * .93, y * .93, z) for x, y, z in bowl[-1]], [(1 + (x - 1) * .92, y * .92, 3.6) for x, y, z in bowl[-1]]], False, False), lip, angle=30, solid=False)
    # glass between the shells, set back
    G = [(1 + 33.5 * cos(2 * pi * i / n), 33 * sin(2 * pi * i / n)) for i in range(n)]; skin(m, [at(G, 2.4), [(x, y, 9.6 - 2.8 * (x - 1) / 40) for x, y in G]], st(0x6c8794, .12, .4, 7), cap0=PAVE, angle=50); flat(m, off(G, 3.4), 3.62, PAVE)
    if L < 2:
        fins(m, G, 4 if L == 0 else 12, 3.6, 9.4, .3, .2, STEEL2, keep=lambda i: G[i][0] < 24, top=False)
        for i in range(0, n, 4 if L == 0 else 6): a = 2 * pi * i / n; x, y = 1 + 36 * cos(a), 35.4 * sin(a); bar(m, (x, y, 3.7), (1 + 37.4 * cos(a), 36.8 * sin(a), 8.4 - 3.2 * cos(a)), .16, WHITE, 6)
        # ribs on the back of the upper shell
        for i in range(0, n, 2 if L == 0 else 4): path(m, [(p[0], p[1], p[2] + .12) for p in (r[i] for r in up[:-1:2 if L else 1])], .16, lip, 4)
    # way in: a ramp and a canopy in the west, where the outline comes out to the road
    ramp = [(-42, -6.5), (-30, -6.5), (-30, 6.5), (-42, 6.5)]; m.add(loft([[(-43, y, .05), (-32, y, 2.4)] for y in (-6.5, 6.5)], False, False, False), PAVE, solid=True); shell(m, [(-31, -8), (-24, -8), (-24, 8), (-31, 8)], 0, 6.5, st(0x4b626e, .1, .3, 53), WHITE)
    if L < 2:
        for s in (-1, 1): m.add(extrude([(-43, 0), (-31, 0), (-31, 3.4), (-43, .9)], s * 6.5 - .25, s * 6.5 + .25, 'y'), lip, .03); path(m, [(-43, s * 6.5, 1.0), (-31, s * 6.5, 3.5)], .08, lamp(0x9fe0ff), 4)
        doors(m, (-31, 0), (0, -1), 9, 6.0, 5); bx(m, (-35, 0, 6.6), (10, 17, .35), lip); [bar(m, (-39, s * 7.6, 0), (-39, s * 7.6, 6.5), .14, WHITE, 6) for s in (-1, 1)]
        text(m, 'DEEP DIVE DUBAI', (-40.2, 0, 6.85), 1.25, lamp(0xbfeaff), -pi / 2, .15) if L == 0 else None
        for i in range(9 if L == 0 else 4): a = DEG(100 + 160 * i / 8 * (1 if L == 0 else 2)); bush(m, 1 + 45 * cos(a), 44.5 * sin(a), 0, 1.2, 1.4, GREEN, 6, 2, i) if abs(sin(a)) > .3 else None


# ---------------------------------------------------------------- 85 Dubai Festival City
def dfc_hotels(m, L):
    """The three towers over the bay: a glass sail with a curved top, a straight blue slab and a round-backed hotel with white floors."""
    A = 'dfc_hotels'; band = st(0xe9ebeb, .45, .1); show = st(0xe3e6e7, .45, .1, 54)
    # InterContinental: lens plan on a round podium. The top runs down in one curve from the south western point.
    P = loc('intercon', A); C = centre(P); shell(m, P, 0, 17, st(0xcfc9bc, .5, 0, 53), ROOF2); n = (18, 10, 5)[L]; a = DEG(-32); hl, hw = 33, 14.5
    if L < 2: ledge(m, P, 16.2, 1.5, 1.4, band); ledge(m, P, 8, .8, .8, band)
    xs = [hl * cos(pi * i / n) for i in range(n + 1)]; bow = lambda x: hw * (1 - (x / hl) ** 2) ** .62 + .9
    ring = [(x, -bow(x)) for x in xs[::-1]] + [(x, bow(x)) for x in xs]; top = lambda x: 120 - 33 * ((hl - x) / (2 * hl)) ** 1.9; W = lambda p: (*[q + c for q, c in zip(rot(p, a), C)],)
    zs = [17, 60, 84, 1]; R = [[(*W(p), min(z, top(p[0])) if z > 1 else top(p[0])) for p in ring] for z in zs]; skin(m, R, show, angle=30, v=[17, 60, 84, 105])
    k = n + 1; V = [(*W(ring[i]), top(ring[i][0]) + 1.6) for i in range(2 * k)]; F = [(i, i + 1, 2 * k - 2 - i, 2 * k - 1 - i) for i in range(k - 1)]; m.add((V, F), st(0xc6cbcc, .4, .4), angle=50, solid=False); m.add(loft([[(x, y, z - 2.6) for x, y, z in V], V], False, False), band, angle=30, solid=False)
    if L < 2:
        for x in (-hl - .4, hl + .4): bar(m, (*W((x, 0)), 17), (*W((x, 0)), top(max(-hl, min(hl, x))) + (7 if x > 0 else 2)), .9, band, 8 if L == 0 else 4, .5)
        for z in np.arange(20.6, 118, 3.6 if L == 0 else 14.4):  # sills, cut where the top runs down
            for q in (-1, 1):
                pts = [(x, q * (bow(x) + .35)) for x in np.linspace(-hl * .985, hl * .985, 15 if L == 0 else 7) if top(x) > z + 1]
                if len(pts) > 1: V = [v for x, y in pts for v in ((*W((x, y - q * .5)), z), (*W((x, y)), z), (*W((x, y)), z + .45), (*W((x, y - q * .5)), z + .45))]; m.add((V, [tuple(v)[::q] for i in range(len(pts) - 1) for v in ((4 * i, 4 * i + 4, 4 * i + 5, 4 * i + 1), (4 * i + 1, 4 * i + 5, 4 * i + 6, 4 * i + 2), (4 * i + 2, 4 * i + 6, 4 * i + 7, 4 * i + 3))]), band, angle=30, solid=False)
    # Festival Tower
    P = loc('festival_tower', A); Q = off(P, -.8); shell(m, Q, 0, 111, st(0x6f8ea2, .1, .4, 14), ROOF2); shell(m, off(P, -4), 111, 115, st(0xcfd4d6, .4, .4, 12), ROOF2)
    if L < 2: ledge(m, Q, 110, 1.8, 1.4, band); [ledge(m, Q, z, .4, .35, band) for z in np.arange(7, 108, 3.7 if L == 0 else 18.5)]; ledge(m, Q, 5.4, .9, 1.6, band); fins(m, Q, 5.2, 0, 111, .55, .3, band) if L == 0 else None
    # Crowne Plaza
    P = loc('crowne', A); Q = off(P, -1.2); shell(m, Q, 0, 77, st(0xd9d2c2, .6, 0, 19 if L == 2 else 14), ROOF2)
    if L < 2:
        for z in np.arange(5, 77, 3.8 if L == 0 else 11.4): ledge(m, Q, z, 1.15 if L == 0 else 3, 1.25, st(0xebe5d8, .6))
        c = centre(loc('crowne', A)); shell(m, off(P, -4.5), 77, 80, st(0xd9d2c2, .6), ROOF2); gear(m, off(P, -5), 77, 3, 4)
    if L == 0:
        gear(m, off(loc('festival_tower', A), -5), 115, 0, 8); gear(m, [(C[0] + q[0], C[1] + q[1]) for q in ell(34, 34, 16)], 17, 0, 3)
        for i in range(24): b = 2 * pi * i / 24; bx(m, (C[0] + 39.6 * cos(b), C[1] + 39.6 * sin(b), 4), (.6, .5, 8), band, b)


def dfc_mall(m, L):
    """Mall round the bay: cream walls with shop windows, terraces and a white canopy at the water, big gates to the car parks."""
    A = 'dfc_mall'; P = loc('dfc_mall', A, (.6, 2.5, 9)[L]); w = st(0xdccfb4, .8, 0, 12); trim = st(0xefe8d8, .6); wood = st(0x9c6b44, .7, 0, 59); h = 15
    bay = lambda c: (Vector(c) - Vector(here(A, (5060, -2610)))).length < 165
    if L < 2:
        for i, (a, b, t, n, l) in enumerate(edges(P)):
            c = (a + b) / 2; an = math.atan2(t.y, t.x)
            if bay(c): wall(m, a, b, 0, 5.2, SHOP); wall(m, a, b, 5.2, 10.4, st(0x8fa0a6, .15, .3, 7)); wall(m, a, b, 10.4, h, w)
            else:
                wall(m, a, b, 0, h, w); k = max(1, int(l / 11))
                for j in range(k if l > 9 else 0):  # tall framed windows, awnings at street level
                    q = a + t * (j + .5) * l / k; ww = min(5.4, l / k * .55); bx(m, (*(q + n * .02), 9.4), (ww, .2, 5.6), st(0x6d8791, .12, .3, 7), an)
                    if L == 0: [bx(m, (*(q + n * .15), z), (ww + .7, .5, .35), trim, an) for z in (6.5, 12.3)]; [bx(m, (*(q + t * d * (ww / 2 + .15) + n * .15), 9.4), (.35, .5, 5.8), trim, an) for d in (-1, 1)]; bx(m, (*(q + n * .06), 1.9), (ww, .1, 3.4), st(0x3c4a50, .15, .2, 53), an); m.add(([tuple(p) for p in ((*(q - t * ww / 2 + n * .1), 4.5), (*(q + t * ww / 2 + n * .1), 4.5), (*(q + t * ww / 2 + n * 1.7), 3.7), (*(q - t * ww / 2 + n * 1.7), 3.7))], [(3, 2, 1, 0), (0, 1, 2, 3)]), st((0x8c3b2f, 0x2f5f6d, 0xb98a3c)[(i + j) % 3], .8), solid=False)
        flat(m, P, h - .6, ROOF2); ledge(m, P, h - .7, 1.1, .7, trim); ledge(m, P, 5.0, .5, .35, trim)
        # terraces along the water: decks with balustrades, columns and lights
        E = [e for e in edges(P) if bay((e[0] + e[1]) / 2)]
        for a, b, t, n, l in E:
            an = math.atan2(t.y, t.x); c = (a + b) / 2; bx(m, (*(c + n * 2.6), 5.3), (l + 1.6, 5.4, .4), trim, an); k = max(1, round(l / 6))
            for j in range(k): q = a + t * (j + .5) * l / k + n * 5; bar(m, (*q, 0), (*q, 5.2), .28, trim, 8 if L == 0 else 4)
            if L == 0: rail(m, [(*(a + n * 5.1), 5.5), (*(b + n * 5.1), 5.5)], 0, STEEL2, 1.05, 2.6); bx(m, (*(c + n * 5.35), 5.25), (l + 1.6, .1, .12), lamp(0xffd9a0), an)
        gear(m, P, h - .6, 40 if L == 0 else 8, 9)
    else: shell(m, P, 0, h, w, ROOF2)
    glass = st(0x86a0a8, .12, .4, 7)  # skylight streets on the roof
    for p, q, r in (((5215, -2420), (5262, -2560), 9), ((5262, -2560), (5300, -2720), 9), ((5262, -2560), (5215, -2650), 8)):
        a, b = Vector(here(A, p)), Vector(here(A, q)); t = (b - a).normalized(); n = Vector((-t.y, t.x)); K = (8, 4, 3)[L]; R = [[(*(c + n * r * cos(pi * i / K)), h - .8 + r * .55 * sin(pi * i / K)) for i in range(K + 1)] for c in (a, b)]; l = (b - a).length; m.add(loft(R, False, False, False), glass, angle=60, solid=False, uv=[[(0, i * 3), (0, i * 3 + 3), (l, i * 3 + 3), (l, i * 3)] for i in range(K)])
        for r_ in R: m.add(both((r_, [tuple(range(K + 1))])), glass, solid=False)
        if L < 2: [path(m, [(*(a.lerp(b, u) + n * (r + .1) * cos(pi * i / K)), h - .7 + r * .56 * sin(pi * i / K)) for i in range(K + 1)], .16, STEEL2, 4) for u in np.linspace(0, 1, 13 if L == 0 else 5)]
    # the white tent over the festival square at the water
    c = Vector(here(A, (5168, -2613))); g = (12, 8, 5)[L]
    for dx, dy, r, hh in ((0, 0, 17, 21), (4, 19, 12, 17.5), (4, -19, 12, 17.5)):
        q = c + Vector((dx, dy)); k = (7, 4, 2)[L]; skin(m, [[(q.x + (r * (1 - f) + .3) * (1 - .10 * (j % 2) * (1 - f)) * cos(2 * pi * j / g), q.y + (r * (1 - f) + .3) * (1 - .10 * (j % 2) * (1 - f)) * sin(2 * pi * j / g), 8.6 + (hh - 8.6) * f ** 1.7 + .9 * (j % 2 == 0) * (1 - f)) for j in range(g)] for f in (i / k for i in range(k + 1))], st(0xf4f3ee, .6, 0, 58), angle=60)
        if L < 2: bar(m, (*q, 0), (*q, hh + 1.5), .3, trim, 8); [bar(m, (q.x + (r + 3) * cos(b), q.y + (r + 3) * sin(b), 0), (q.x + r * cos(b), q.y + r * sin(b), 9.4), .16, trim, 5) for b in (2 * pi * j / g for j in range(0, g, 2))]
    for (x, y), sg in (((5270, -2385), 'FESTIVAL CITY MALL'), ((5401, -2632), 'FESTIVAL CITY MALL'), ((5200, -2340), 'FESTIVAL PLAZA')):
        e = side(P, here(A, (x, y))); c = (e[0] + e[1]) / 2; an = math.atan2(e[2].y, e[2].x); W_ = min(26, max(14, e[4] * .8)); bx(m, (*(c + e[3] * .8), 9.5), (W_, 2.4, 19), trim, an); bx(m, (*(c + e[3] * 2.06), 7.6), (W_ * .62, .12, 13.4), st(0x7d97a0, .1, .3, 7), an)
        if L < 2: bx(m, (*(c + e[3] * 4), 5.2), (W_ * .8, 5, .5), trim, an); [bar(m, (*(c + e[3] * 6 + e[2] * d * W_ * .36), 0), (*(c + e[3] * 6 + e[2] * d * W_ * .36), 5), .3, trim, 8) for d in (-1, 1)]; doors(m, c + e[3] * 2.05, e[2], W_ * .5, 3.6, 6)
        if L == 0: text(m, sg, (*(c + e[3] * 2.05), 15.4), 1.35, lamp(0xfff0cf), an, .2)


def imagine(m, L):
    """The stage of the evening show: a pontoon ring in the bay with jets, the frame that carries projectors, a round island in the middle."""
    dk, sv = st(0x3a3f42, .6, .2), st(0xb7bec1, .35, .6); n = (40, 20, 10)[L]
    for rx, ry, w in ((27, 9, 1.0), (14, 4.6, .7)): m.add(loft([[((rx + d) * cos(2 * pi * i / n), (ry + d) * sin(2 * pi * i / n), z) for i in range(n)] for d, z in ((-w, -.4), (-w, .55), (w, .55), (w, -.4))], False, False), dk, angle=30, solid=False)
    bx(m, (0, 3, .15), (47, 2.2, 1.0), dk)
    for i in range(30 if L == 0 else 10 if L == 1 else 0): a = 2 * pi * i / (30 if L == 0 else 10); x, y = 27 * cos(a), 9 * sin(a); m.add(lathe([(.42, .5), (.34, .9), (.16, 1.0), (.14, 1.5)], 7 if L == 0 else 4, (x, y)), sv, angle=40, solid=False); bx(m, (x * .97, y * .93, .75), (.35, .35, .3), lamp((0x64c8ff, 0xff9bd0, 0xffd27a)[i % 3])) if L == 0 else None
    # low frame at both ends of the screen, open lattice masts with lamps
    for s in (-1, 1):
        for k in range(6 if L == 0 else 3 if L == 1 else 1):
            h = 8.0; f = 6 if L == 0 else 3 if L == 1 else 1; z0, z1 = .6 + h * k / f, .6 + h * (k + 1) / f; r0, r1 = 1.1 - .7 * k / f, 1.1 - .7 * (k + 1) / f; Q = lambda r, z: [(s * 24.5 + r * cos(b), 3 + r * sin(b), z) for b in (pi / 2, pi / 2 + 2 * pi / 3, pi / 2 + 4 * pi / 3)]; a, b = Q(r0, z0), Q(r1, z1)
            for j in range(3): bar(m, a[j], b[j], .09, sv, 4); bar(m, a[j], b[(j + 1) % 3], .05, sv, 4) if L < 2 else None
        bx(m, (s * 24.5, 3, 8.8), (1.4, 1.2, .7), dk); bx(m, (s * 24.5 - s * .72, 3, 8.8), (.08, .9, .5), lamp(0xd8ecff))


# ---------------------------------------------------------------- 86 Dragon Mart
def eaves(m, c, a, w, d, z, h, L, tile=st(0x2f7a55, .35), up=1.4, ridge=st(0xd9a441, .35, .6)):
    """Chinese hipped roof: hollow slopes, corners that turn up, a ridge with upswept ends."""
    K = (5, 3, 1)[L]; g = (6, 4, 1)[L]; T = lambda x, y, z_: (*(Vector(c) + Vector(rot((x, y), a))), z_); R = []
    for i in range(K + 1):
        f = i / K; hw, hd = w / 2 * (1 - f) + (w - d) / 2 * f * .92, d / 2 * (1 - f) + .12 * f; pts = []; zz = z + h * f ** 1.55
        for (x0, y0), (x1, y1) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
            for j in range(g): u = j / g; lift = up * (abs(2 * u - 1) ** 3) * (1 - f) ** 2; pts.append(T(hw * (x0 + (x1 - x0) * u), hd * (y0 + (y1 - y0) * u), zz + lift))
        R.append(pts)
    skin(m, R, tile, angle=40, cap1=ridge); m.add((R[0], [tuple(range(len(R[0]) - 1, -1, -1))]), st(0x8e2a1f, .6), solid=False)
    if L < 2:
        (w - d > 1) and path(m, [T(x, 0, z + h + dz) for x, dz in ((-(w - d) / 2 - .7, 1.1), (-(w - d) / 2 + .3, .25), (0, .15), ((w - d) / 2 - .3, .25), ((w - d) / 2 + .7, 1.1))], .24, ridge, 5)
        for q in range(4): path(m, [(p[0], p[1], p[2] + .1) for p in (r[q * g] for r in R)], .17, ridge, 4)


def dragon_mart(m, L):
    """The long hall whose outline curls like a dragon: low walls with red columns, green ribbed roofs, Chinese gates at the head and on the north side."""
    A = 'dragon_mart'; P = loc('dragon1', A, (.8, 4, 15)[L]); w = st(0xe6dcc6, .75, 0, 12); red = st(0xa5281c, .5); green = st(0x3c7d5e, .5); h = 9
    if L < 2:
        for i, (a, b, t, n, l) in enumerate(edges(P)):
            wall(m, a, b, 0, h, w); k = max(1, int(l / (7.5 if L == 0 else 15))); an = math.atan2(t.y, t.x)
            if l > 6:
                for j in range(k):
                    q = a + t * (j + .5) * l / k
                    if L == 0: bx(m, (*(q + n * .04), 2.4), (min(5.2, l / k * .7), .14, 3.8), st(0x3f4d53, .15, .2, 53), an)
                    c = a + t * j * l / k; bar(m, (*(c + n * .5), 0), (*(c + n * .5), h - 1), .38, red, 8 if L == 0 else 4)
        flat(m, P, h, green); m.add(loft([at(P, h - 1.1), at(off(P, 2.2), h - 1.6), at(off(P, 2.2), h - 1.2), at(off(P, -2.5), h + 1.6), at(off(P, -2.5), h)], False, False), green, angle=30, solid=False)
        ledge(m, P, 5.2, .5, .7, st(0xd9a441, .4, .5))
    else: shell(m, P, 0, h + .8, w, green)
    # raised roofs over each bulge of the body, and the round hall in the head
    XS = [(11400, -7745, 38), (11415, -7830, 36), (11545, -7845, 32), (11625, -7842, 34), (11708, -7843, 34), (11790, -7842, 34), (11872, -7842, 32), (11960, -7882, 34), (12040, -7922, 34), (12115, -7960, 34), (12185, -8000, 34), (12258, -8036, 32), (12340, -8036, 34), (12412, -8058, 28)]
    g = (24, 8, 5)[L]
    for i, (x, y, r) in enumerate(XS):
        c = here(A, (x, y)); m.add(lathe([(r, h), (r * .96, h + 1.8), (r * .62, h + 4.0), (r * .3, h + 4.9), (r * .3, h + 6.2), (.4, h + 8.2)], g, c, False, True), st(0x3f8463 if i % 2 else 0x4b8f6c, .5), angle=25, solid=False)
        if L == 0: [path(m, [(c[0] + q * r * cos(b), c[1] + q * r * sin(b), h + z) for q, z in ((1, .1), (.96, 1.9), (.62, 4.1), (.3, 5.0))], .2, st(0x2f6a4e, .5), 4) for b in (2 * pi * j / 12 for j in range(12))]
    for (x, y), W_, sg, k in (((11352, -7704), 30, 'DRAGON MART', 1.0), ((11440, -7697), 24, 'DRAGON MART', .85), ((11662, -7806), 20, None, .7), ((11850, -7806), 20, None, .7)):  # gates
        e = side(P, here(A, (x, y))); c = (e[0] + e[1]) / 2 + e[3] * 1.5; a = math.atan2(e[2].y, e[2].x); T = lambda u, v: c + e[2] * u + e[3] * v
        bx(m, (*T(0, -.6), 6), (W_, 2.4, 12), red, a); bx(m, (*T(0, .66), 3.0), (W_ * .5, .15, 6.0), st(0x4a4038, .2, .2, 53), a)
        if L < 2:
            for u in (-.46, -.27, .27, .46): bar(m, (*T(u * W_, 3.4), .5), (*T(u * W_, 3.4), 9.2), .5, red, 12 if L == 0 else 6); bx(m, (*T(u * W_, 3.4), .25), (1.7, 1.7, .5), st(0xcfc7b6, .8), a)
            bx(m, (*T(0, 3.4), 8.2), (W_ * .98, .8, 1.5), st(0x234f7a, .5), a); bx(m, (*T(0, 3.4), 9.2), (W_ * 1.02, 1.2, .35), GOLD, a)
            for u in (-.36, .36): eaves(m, T(u * W_, 2.2), a, W_ * .36, 6.5, 9.4, 2.4, L)
        eaves(m, T(0, 1.6), a, W_ * .62, 8.5, 12.0, 3.6, L, up=1.9)
        if sg and L < 2: bx(m, (*T(0, 4.0), 10.6), (W_ * .5, .5, 2.0), st(0x8e1f16, .5), a); text(m, sg, (*T(0, 4.27), 9.95), 1.3 * k + .1, lamp(0xffd27a), a, .15) if L == 0 else None
        if L == 0: [m.add(lathe([(.1, 7.6), (.55, 7.3), (.7, 6.8), (.55, 6.3), (.1, 6.0)], 8, tuple(T(u * W_, 3.4))), lamp(0xff4a26), angle=60, solid=False) for u in (-.365, -.13, .13, .365)]
    if L == 0: gear(m, [here(A, q) for q in ((11320, -7760), (11480, -7755), (11480, -7850), (11360, -7880))], h, 0, 3)


def dragon_globe(m, L):
    """A golden dragon coiled round a golden globe on a pillar in the middle of the round fountain."""
    au, dk, gr = st(0xd6a02f, .3, .85), st(0xb9801f, .35, .85), st(0xd9a63a, .35, .8, 55); red = st(0xb3261a, .45); n = (40, 20, 9)[L]; Z = 10.0; Rg = 4.3
    m.add(lathe([(10.6, -.6), (10.6, .75), (10.1, .75), (10.1, .3)], n, (0, 0), False, False), st(0xd9cdb2, .7, 0, 17), angle=30, solid=False); m.add(lathe([(10.2, .42), (.1, .42)], n, (0, 0), False, True), WATER, solid=False); flat(m, ell(10.1, 10.1, n), .44, WATER)
    m.add(lathe([(3.4, .3), (3.4, 1.4), (2.6, 1.7), (2.1, 2.4), (1.5, 3.6), (1.6, 4.6), (2.5, 5.4), (2.7, 5.9)], n // 2 if L < 2 else 6), red, angle=35, solid=False)
    # globe: gold sphere with raised belts and land in low relief made of plates
    m.add(lathe([(max(.02, Rg * sin(pi * i / (14 if L == 0 else 7 if L == 1 else 4))), Z - Rg * cos(pi * i / (14 if L == 0 else 7 if L == 1 else 4))) for i in range((14 if L == 0 else 7 if L == 1 else 4) + 1)], n if L < 2 else 8, (0, 0), False, False), au, angle=70, solid=False)
    if L < 2:
        for a in range(6 if L == 0 else 3): b = pi * a / (6 if L == 0 else 3); path(m, [((Rg + .06) * sin(t) * cos(b), (Rg + .06) * sin(t) * sin(b), Z + (Rg + .06) * cos(t)) for t in np.linspace(0, 2 * pi, 25 if L == 0 else 13)], .07, dk, 4)
        for f in (-.9, -.45, 0, .45, .9): path(m, [((Rg + .06) * cos(f) * cos(t), (Rg + .06) * cos(f) * sin(t), Z + (Rg + .06) * sin(f)) for t in np.linspace(0, 2 * pi, 25 if L == 0 else 13)], .07, dk, 4)
    # body: starts with the tail at the pillar, winds round the globe and rears up to the west, where the head looks at the arriving cars
    N = (90, 40, 16)[L]; B = []
    for i in range(N + 1):
        t = i / N; a = pi * (1.0 + 4.35 * t) - .35; q = lerpt([(0, -1.35), (.16, -1.0), (.78, 1.02), (.88, 1.12), (1, 1.12)], t); r = Rg + .95 + .35 * sin(t * 26); p = Vector((r * cos(q) * cos(a), r * cos(q) * sin(a), Z + r * sin(q))); g = smooth(.84, 1.0, t); p += Vector((-1.7 * g * 1.0, 0, 2.5 * smooth(.84, .97, t) - .3 * smooth(.96, 1, t))); B.append(p)
    rad = [lerpt([(0, .12), (.12, .45), (.35, .8), (.8, .85), (.93, .68), (1, .62)], i / N) for i in range(N + 1)]; vf = tube(B, rad, (12, 7, 4)[L]); k = (12, 7, 4)[L]; run = [0]
    for p, q in zip(B, B[1:]): run.append(run[-1] + (q - p).length)
    m.add(vf, gr, angle=60, solid=False, uv=[[(run[i] * (1), j * 5.0 / k), (run[i], (j + 1) * 5.0 / k), (run[i + 1], (j + 1) * 5.0 / k), (run[i + 1], j * 5.0 / k)] for i in range(N) for j in range(k)] + [None, None])
    C0 = Vector((0, 0, Z)); up = lambda i: (B[i] - C0).normalized()
    if L < 2:  # fins along the back, legs with claws on the globe
        for i in range(3, N - 2, 1 if L == 0 else 2): d = (B[i + 1] - B[i - 1]).normalized(); u = up(i).lerp(Vector((0, 0, 1)), .25 + .6 * smooth(.84, 1, i / N)).normalized(); b = B[i] + u * rad[i] * .8; m.add(both(([tuple(b - d * .24), tuple(b + d * .24), tuple(b + u * .62 - d * .18)], [(0, 1, 2)])), red, solid=False)
        for t, s in ((.30, 1), (.34, -1), (.68, 1), (.72, -1)):
            i = int(t * N); d = (B[i + 1] - B[i - 1]).normalized(); sd = d.cross(up(i)).normalized() * s; a = B[i] + sd * .6; kn = a + sd * 1.0 + d * .5 + up(i) * .5; f = C0 + ((a + sd * 1.7 + d * 1.0) - C0).normalized() * (Rg + .15); path(m, [a, kn, f], [.42, .3, .2], gr, 7 if L == 0 else 4)
            for q in (-.5, 0, .5): bar(m, f, C0 + ((f + d * .75 + sd * q) - C0).normalized() * (Rg + .1), .12, st(0xf0e2b8, .4), 4, .02)
    # head
    h = B[-1]; F = Vector((-1, -.12, -.12)).normalized(); S = Vector((0, 0, 1)).cross(F).normalized(); U = F.cross(S); T = lambda f, s, u: tuple(h + F * f + S * s + U * u); g = (12, 8, 5)[L]
    sec = lambda f, w, a, b, o=0: [T(f, w * cos(2 * pi * i / g), (a + b) / 2 + (b - a) / 2 * sin(2 * pi * i / g)) for i in range(g)]
    m.add(loft([sec(*q) for q in ((-.5, .6, -.55, .65), (.2, .98, -.35, 1.0), (.9, .9, -.1, 1.05), (1.5, .62, 0, .72), (2.2, .58, .02, .62), (2.75, .62, .05, .72), (3.0, .35, .12, .5))]), au, angle=60); m.add(loft([sec(*q) for q in ((-.1, .7, -.8, -.2), (.7, .66, -1.0, -.42), (1.6, .45, -1.25, -.8), (2.3, .42, -1.32, -.95), (2.6, .2, -1.25, -1.0))]), au, angle=60)
    if L < 2:
        m.add(loft([sec(*q) for q in ((.3, .4, -.5, -.3), (1.4, .3, -.72, -.55), (2.5, .2, -.55, -.45))]), red, angle=60)
        for s in (-1, 1):
            m.add(lathe([(.02, 0), (.24, .12), (.24, .3), (.02, .42)], 7), red) if False else None; V, F_ = lathe([(.03, -.24), (.2, -.12), (.2, .12), (.03, .24)], 8 if L == 0 else 5); m.add(([T(1.05 + x, s * (.72 + y * .6), .82 + z) for x, y, z in V], F_), st(0xf7f2df, .2, 0, 11), angle=70); path(m, [T(-.1, s * .5, .9), T(-1.0, s * .85, 1.45), T(-2.1, s * .9, 1.6), T(-2.9, s * 1.4, 1.7)], [.2, .15, .1, .03], st(0xf0e2b8, .4), 6 if L == 0 else 4); path(m, [T(-1.1, s * .84, 1.45), T(-1.5, s * 1.6, 1.7)], [.11, .02], st(0xf0e2b8, .4), 4)
            path(m, [T(2.7, s * .5, .3), T(3.5, s * 1.3, .5), T(3.3, s * 2.0, 1.2), T(3.9, s * 2.5, 1.7)], [.09, .07, .05, .02], red, 4)
            for q in range(6 if L == 0 else 3): f = .9 + q * (.32 if L == 0 else .6); bar(m, T(f, s * .5, .05), T(f, s * .46, -.32), .08, st(0xfaf6e6, .4), 4, .01); bar(m, T(f, s * .4, -.85), T(f, s * .38, -.52), .07, st(0xfaf6e6, .4), 4, .01)
            for q in range(5 if L == 0 else 2): a = q * .3; path(m, [T(-.1, s * .75, .3 - a), T(-1.0, s * 1.25, .5 - a * 1.4), T(-1.7, s * 1.2, .2 - a * 1.7)], [.2, .14, .02], red, 4)
        for q in range(3): path(m, [T(1.6 + q * .3, 0, -1.2), T(1.4 + q * .3, .1 * (q - 1), -1.9), T(1.0 + q * .3, 0, -2.4)], [.13, .09, .01], red, 4)
        for i in range(16 if L == 0 else 8): a = 2 * pi * i / (16 if L == 0 else 8); m.add(cyl((9.2 * cos(a), 9.2 * sin(a), .3), (9.2 * cos(a), 9.2 * sin(a), .75), .08, .05, 5), DARKM, solid=False); path(m, [((9.2 - 5.2 * t) * cos(a), (9.2 - 5.2 * t) * sin(a), .7 + 9.6 * t * (1 - t) + .2 * t) for t in np.linspace(0, 1, 7 if L == 0 else 4)], [.05 + .03 * j for j in range(7 if L == 0 else 4)], st(0xe3f1f5, .15, 0, 57), 4)


# ---------------------------------------------------------------- 60 Dubai Safari Park, 61 Dubai Crocodile Park
LOG, ROCK = st(0x6e4f35, .9, 0, 59), st(0xb08a5c, .95)
def thatch(m, P, z, h, L, over=1.6, k=.12, style=THATCH):
    """Thick thatched roof over an outline: hanging edge, hollow slope, a ridge cap."""
    O = off(P, over); C = centre(P); K = (4, 2, 1)[L]; rings = [at(O, z - .5), at(O, z)] + [[(C[0] + (x - C[0]) * (1 - (1 - k) * i / K), C[1] + (y - C[1]) * (1 - (1 - k) * i / K), z + h * (i / K) ** 1.25) for x, y in O] for i in range(1, K + 1)]; skin(m, rings, style, cap1=st(0x8c7448, .95), angle=30); flat(m, O[::-1], z - .5, st(0x5e452f, .9))
def giraffe(m, x, y, a, h, L):
    """A plain sculpture of a giraffe, own shape."""
    s = h / 5.2; c = st(0xd2a35c, .75, 0, 55); u, v = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0)); P = lambda f, l, z: Vector((x, y, 0)) + u * f * s + v * l * s + Vector((0, 0, z * s)); n = (8, 6, 4)[L]; t = lambda pts, r: m.add(tube([P(*p) for p in pts], [q * s for q in r], n), c, angle=70, solid=False)
    t([(-.95, 0, 2.3), (-.6, 0, 2.35), (.3, 0, 2.55), (.75, 0, 2.75)], [.25, .48, .52, .35]); t([(.65, 0, 2.7), (1.05, 0, 3.7), (1.4, 0, 4.7), (1.5, 0, 4.95)], [.38, .22, .15, .16]); t([(1.35, 0, 5.0), (1.6, 0, 4.98), (2.1, 0, 4.78)], [.15, .19, .09])
    for f, l in ((-.8, .26), (-.8, -.26), (.55, .26), (.55, -.26)): t([(f, l, 2.3), (f + .05, l, 1.2), (f, l, 0)], [.2, .1, .09])
    if L == 0: [bar(m, P(1.42, d, 5.1), P(1.36, d, 5.4), .04 * s, c, 4) for d in (-.08, .08)]; [bar(m, P(1.4, d * .14, 5.05), P(1.25, d * .42, 5.12), .06 * s, c, 4, .01) for d in (-1, 1)]; bar(m, P(-1.0, 0, 2.4), P(-1.25, 0, 1.5), .04 * s, c, 4)
def elephant(m, x, y, a, h, L):
    s = h / 3.2; c = st(0x8b857c, .85); u, v = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0)); P = lambda f, l, z: Vector((x, y, 0)) + u * f * s + v * l * s + Vector((0, 0, z * s)); n = (10, 6, 4)[L]; t = lambda pts, r: m.add(tube([P(*p) for p in pts], [q * s for q in r], n), c, angle=75, solid=False)
    t([(-1.9, 0, 1.8), (-1.5, 0, 2.0), (-.2, 0, 2.15), (1.0, 0, 2.15), (1.5, 0, 2.2)], [.4, .95, 1.1, .95, .5]); t([(1.2, 0, 2.55), (1.75, 0, 2.6), (2.25, 0, 2.35)], [.5, .62, .42]); t([(2.3, 0, 2.3), (2.65, 0, 1.6), (2.7, 0, .8), (2.95, 0, .45)], [.34, .24, .15, .1])
    for f, l in ((-1.2, .55), (-1.2, -.55), (.9, .55), (.9, -.55)): t([(f, l, 1.7), (f, l, .8), (f, l, 0)], [.48, .32, .36])
    if L < 2:
        for q in (-1, 1): m.add(both(([P(1.5, q * .55, 3.0), P(1.1, q * 1.35, 3.0), P(.85, q * 1.45, 2.1), P(1.25, q * .75, 1.5), P(1.6, q * .6, 2.2)], [(0, 1, 2, 3, 4)])), c, solid=False); path(m, [P(2.35, q * .3, 2.0), P(2.9, q * .42, 1.6), P(3.35, q * .4, 1.75)], .07 * s, st(0xf0e8d2, .4), 5)
def lodge(m, P, h, L, roof=5.0, wall_=st(0xc79a66, .9, 0, 12)):
    """Stone and earth walls with log posts, wide windows, a thatched roof."""
    shell(m, P, -.8, h, wall_, ROOF2)
    if L < 2:
        shell(m, off(P, .18), -.8, 1.2, st(0x9c7a52, .95, 0, 52))
        for a, b, t, n, l in edges(P):
            k = max(1, round(l / 3.6)); an = math.atan2(t.y, t.x)
            for i in range(k):
                q = a + t * (i + .5) * l / k
                if l > 5: bx(m, (*(q + n * .04), 2.7), (l / k * .55, .14, 2.2), st(0x3d3a33, .2, .1, 53), an); bx(m, (*(q + n * .1), 3.95), (l / k * .62, .3, .22), LOG, an)
                q = a + t * i * l / k + n * 1.1; bar(m, (*q, -.6), (*q, h), .17, LOG, 6 if L == 0 else 4)
    thatch(m, P, h, roof, L)


def safari_gate(m, L):
    """Arrival at the park: lodges with thatched roofs on both sides of a gate of logs, a long rock wall with the name, animals in front."""
    A = 'safari_gate'; a_, b_, c_ = (loc(k, A) for k in ('safari_a', 'safari_b', 'safari_c')); Q = lambda x, y: here(A, (x, y))
    box_ = lambda x0, y0, x1, y1: ccw([Q(x0, y0), Q(x1, y0), Q(x1, y1), Q(x0, y1)])
    lodge(m, box_(14930.4, -7695.4, 14948.3, -7677.2), 6.0, L, 4.6); lodge(m, box_(14911.8, -7693.7, 14925.3, -7686.2), 4.4, L, 3.2); lodge(m, box_(14930.0, -7733.0, 14953.7, -7711.8), 7.0, L, 6.6); lodge(m, box_(14921.4, -7714.0, 14929.6, -7707.5), 4.4, L, 2.6)
    # gate over the side road: 6.2 m clear, posts outside the pavements
    for x in (14908.0,):
        p, q = Q(x, -7693.0 + .4), Q(x, -7708.6); d = Vector(q) - Vector(p); an = math.atan2(d.y, d.x)
        for e in (p, q):
            for k in (-1.1, 1.1): bar(m, (e[0] + k, e[1], -.6), (e[0] + k * .8, e[1], 8.6), .36, LOG, 10 if L == 0 else 5, .28)
        c = (Vector(p) + Vector(q)) / 2; [bx(m, (c.x + k, c.y, 6.7), (d.length + 3, .5, .5), LOG, an) for k in (-1, 1)]; thatch(m, [(c.x + u, c.y + v) for u, v in ((-1.6, -d.length / 2 - .6), (1.6, -d.length / 2 - .6), (1.6, d.length / 2 + .6), (-1.6, d.length / 2 + .6))], 8.4, 2.6, L, .9)
        if L == 0: bx(m, (c.x - 1.35, c.y, 7.55), (.2, 11.6, 1.25), st(0x5b3d26, .8, 0, 59)); text(m, 'DUBAI SAFARI PARK', (c.x - 1.46, c.y, 7.2), .78, st(0xf3e3b8, .5, 0, 11), -pi / 2, .08); None
    # rock wall along the road in the west, with the name
    R = np.random.default_rng(4); K = (26, 13, 5)[L]; W_ = [Q(14916.5 + 3.0 * i / K + 1.2 * sin(i * .9), -7722 - 30 * i / K) for i in range(K + 1)]; hgt = [2.6 + 1.2 * sin(pi * i / K) + float(R.uniform(-.5, .6)) for i in range(K + 1)]
    m.add(loft([[(x + dx * (1 + .3 * ((i * 7) % 3 - 1)), y, z if z < 1 else hgt[i] * z / 3) for i, (x, y) in enumerate(W_)] for dx, z in ((-1.4, -.6), (-1.2, 1.3), (-.6, 2.4), (.1, 3), (.8, 2.2), (1.4, -.6))][::-1], False, False, False), ROCK, angle=24, solid=False)
    if L < 2:
        x, y = Q(14916.2, -7737); bx(m, (x - .75, y, 1.9), (.5, 15, 1.6), st(0x6a4a2e, .8, 0, 59)); text(m, 'DUBAI SAFARI PARK', (x - 1.02, y, 1.45), 1.05, lamp(0xffe2a4), -pi / 2, .1) if L == 0 else None
        giraffe(m, *Q(14916, -7717.5), pi * .9, 6.4, L); giraffe(m, *Q(14918.6, -7719.5), pi * 1.1, 5.0, L); elephant(m, *Q(14918, -7757), pi * 1.0, 3.6, L); elephant(m, *Q(14921, -7753.5), pi * .92, 2.4, L)
        [palm2(m, *Q(x, y), 6 + (i % 3), L, i) for i, (x, y) in enumerate(((14926, -7739), (14932, -7738), (14925, -7746), (14960, -7690), (14958, -7716), (14921, -7682)))]; [bush(m, *Q(14914.4 + (i % 3) * .6, -7723 - i * 2.6), 0, .9, 1.1, GREEN, 6, 2, i) for i in range(12 if L == 0 else 5) if abs(-7723 - i * 2.6 + 7737) > 8]


def safari_dome(m, L):
    """Round walk-through aviary: a net on arched steel tubes with a timber ring at the foot."""
    r = 14.2; h = 17.4; n = (24, 12, 8)[L]; K = (8, 5, 3)[L]; net = st(0x7f8a86, .6, .2); z = lambda f: h * cos(pi / 2 * f) ** .9; q = lambda f: r * sin(pi / 2 * f)
    for i in range(n // 2 if L < 2 else 4): a = pi * i / (n // 2 if L < 2 else 4); path(m, [(q(abs(f)) * (1 if f > 0 else -1) * cos(a), q(abs(f)) * (1 if f > 0 else -1) * sin(a), z(abs(f))) for f in np.linspace(-1, 1, 2 * K + 1)], .16 if L < 2 else .3, STEEL2, 6 if L == 0 else 3)
    for f in (np.linspace(.12, .9, 9) if L == 0 else (.3, .6, .85) if L == 1 else (.6,)): path(m, [(q(f) * cos(2 * pi * i / n), q(f) * sin(2 * pi * i / n), z(f)) for i in range(n + 1)], .05 if L == 0 else .12, net, 3)
    m.add(lathe([(r + .5, -.8), (r + .5, 1.3), (r - .1, 1.4), (r - .1, -.2)], n, (0, 0), False, False), st(0xb08a5c, .95, 0, 52), angle=30, solid=False); bx(m, (-r - 1.6, 0, 1.7), (4, 4.2, 3.6), LOG); thatch(m, [(-r - 3.6, -2.1), (-r + .4, -2.1), (-r + .4, 2.1), (-r - 3.6, 2.1)], 3.6, 1.8, L, .7)
    if L < 2: doors(m, (-r - 3.6, 0), (0, -1), 2.4, 2.4, 2); [bush(m, 8 * cos(a) * f, 8 * sin(a) * f, -.2, 2.4 - f, 3 + 2.2 * (i % 3) * f, st(0x4f7038, .95, 0, 59), 7, 3, i) for i, (a, f) in enumerate(((.3, 1), (1.6, .8), (2.7, 1.1), (4, .9), (5.3, 1.1), (0, .1)))]; m.add(lathe([(3.4, .05), (.1, .05)], 12, (3, -4), False, True), WATER, solid=False)


def crocodile(m, x, y, z, a, l, L, style=st(0x5f6b45, .7, 0, 55)):
    """A crocodile l metres long that basks with its mouth open. Own sculpture."""
    s = l / 10.0; u, v = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0)); T = lambda f, q, h: tuple(Vector((x, y, z)) + u * f * s + v * q * s + Vector((0, 0, h * s))); g = (12, 8, 5)[L]
    bend = lambda f: .9 * sin((f + 1) * .55) if f < -1 else 0
    def body(S, st_=style, b=True): m.add(loft([[T(f, bend(f) + w * cos(2 * pi * i / g), c + h * sin(2 * pi * i / g) * (1 if sin(2 * pi * i / g) > 0 else .75)) for i in range(g)] for f, w, h, c in S]), st_, angle=55, solid=False, uv=[[(S[i][0] * s, j * .55), (S[i][0] * s, (j + 1) * .55), (S[i + 1][0] * s, (j + 1) * .55), (S[i + 1][0] * s, j * .55)] for i in range(len(S) - 1) for j in range(g)] + [None, None])
    body([(-5, .05, .06, .12), (-4, .14, .2, .2), (-3, .28, .32, .32), (-2, .46, .42, .42), (-1, .72, .52, .5), (.2, .86, .58, .55), (1.3, .72, .52, .56), (2.0, .52, .42, .62), (2.5, .5, .4, .72)])
    body([(2.3, .46, .3, .84), (2.9, .5, .32, 1.05), (3.3, .36, .2, 1.18), (4.2, .24, .13, 1.45), (4.9, .22, .12, 1.68), (5.0, .1, .06, 1.7)]); body([(2.4, .44, .2, .5), (3.2, .32, .12, .45), (4.3, .22, .1, .44), (4.8, .14, .07, .44)])
    if L < 2:
        m.add(([T(2.7, -.26, .62), T(4.6, -.14, .52), T(4.6, .14, .52), T(2.7, .26, .62)], [(0, 1, 2, 3)]), st(0xc4625a, .5), solid=False)
        for q in (-1, 1):
            for f, o in ((1.2, .3), (-1.0, -.4)): path(m, [T(f, q * .6, .5), T(f + o, q * 1.25, .45), T(f + o * 1.4, q * 1.35, .06), T(f + o * 1.4 + .35, q * 1.45, .05)], [.24 * s, .18 * s, .14 * s, .08 * s], style, 6 if L == 0 else 4)
            m.add(lathe([(.02, 1.32 * s + z), (.1 * s, 1.38 * s + z), (.02, 1.5 * s + z)], 6, T(2.95, q * .24, 0)[:2]), st(0xf0c860, .2, 0, 11), solid=False)
            for i in range(9 if L == 0 else 4): f = 3.1 + 1.7 * i / (9 if L == 0 else 4); zz = lerpt([(2.9, .86), (4.9, 1.6)], f); w = lerpt([(3, .32), (4.9, .18)], f); bar(m, T(f, q * w, zz), T(f, q * w, zz - .2), .045 * s, st(0xf6f1df, .4), 4, .005); bar(m, T(f, q * w * .9, .52), T(f, q * w * .9, .70), .04 * s, st(0xf6f1df, .4), 4, .005)
        for i in range(26 if L == 0 else 9):  # keels along the back
            f = -4.7 + 6.6 * i / (26 if L == 0 else 9); h = lerpt([(-5, .2), (-3, .62), (-1, 1.0), (.2, 1.12), (2, 1.02)], f)
            for q in ((-.2, .2) if f > -2.6 else (0,)): V = [T(f - .12, bend(f) + q, h - .06), T(f + .13, bend(f) + q, h - .06), T(f - .06, bend(f) + q, h + .18)]; m.add(both((V, [(0, 1, 2)])), style, solid=False)


def crocodile_park(m, L):
    """Low entrance hall in earth colours under a scaled canopy, a crocodile on the forecourt, two round exhibit halls behind."""
    A = 'crocodile_park'; P = loc('croc_entrance', A); w = st(0xc9a878, .85, 0, 12); hx, hy = max(p[0] for p in P), 8.9; y0 = min(p[1] for p in P); y1 = max(p[1] for p in P); sc = st(0x7d8a52, .55, .1, 55)
    shell(m, P, -1, 5.4, w, ROOF2); c = centre(P); x0, x1 = c[0] - 31.4, c[0] + 31.4
    # canopy: one long wave of scales over the front (the front looks to +y, where the car park is)
    n = (36, 16, 6)[L]; X = [x0 - 1.5 + (x1 - x0 + 3) * i / n for i in range(n + 1)]; hz = lambda x: 6.3 + 1.7 * exp_(-((x - c[0]) / 11) ** 2) + .45 * sin(x * .22)
    rows = [[(x, y, hz(x) + dz) for x in X] for y, dz in ((y0 - .6, -.9), (c[1], .55), (y1 + 1.6, .1), (y1 + 3.6, -1.1), (y1 + 3.6, -1.5), (y1 + 1.6, -.35), (c[1], -.2), (y0 - .6, -1.2))]
    m.add(loft(rows[::-1] + [rows[-1]], False, False, False), sc, angle=40, solid=False, uv=[[(X[j], 3.0 * i), (X[j + 1], 3.0 * i), (X[j + 1], 3.0 * i + 3), (X[j], 3.0 * i + 3)] for i in range(8) for j in range(n)])
    if L < 2:
        for i in range(9 if L == 0 else 5): x = x0 + 3 + (x1 - x0 - 6) * i / (8 if L == 0 else 4); bar(m, (x, y1 + 2.6, -.6), (x + .7, y1 + 2.2, hz(x) - .9), .26, LOG, 8 if L == 0 else 4, .2)
        doors(m, (c[0], y1), (-1, 0), 12, 3.2, 6); wall(m, (c[0] + 24, y1 + .06), (c[0] + 9, y1 + .06), 1.0, 3.8, SHOP); wall(m, (c[0] - 9, y1 + .06), (c[0] - 24, y1 + .06), 1.0, 3.8, SHOP)
        for x in np.arange(x0 + 1, x1, 2.6 if L == 0 else 7.8): bx(m, (x, y1 + .1, 4.4), (1.3, .2, .8), st(0x7a4a2c, .9), 0) if abs(x - c[0]) > 7 else None  # pierced frieze in earth red
        text(m, 'DUBAI CROCODILE PARK', (c[0], y1 + 3.75, hz(c[0]) - 1.75), 1.25, lamp(0xffe6b0), pi, .15) if L == 0 else None
    bx(m, (x0 - 10, c[1] + 3, .2), (13, 3.6, 1.2), ROCK, .05, .15 if L == 0 else 0); crocodile(m, x0 - 10, c[1] + 3, .8, .06, 11.5, L)
    # exhibit halls of the map outline: aquarium and museum, and the long curved kiosk in the west
    for k, h, r in (('croc_aquarium', 5.6, 3.6), ('croc_museum', 6.0, 3.2), ('croc_west', 3.4, 1.6)):
        Q = loc(k, A, (.8, 2, 4)[L]); O = round_(Q, (28, 14, 8)[L], 2); shell(m, O, -1.6, h, st(0xb98f5e, .9, 0, 12), ROOF2, 50); C = centre(O)
        if k == 'croc_west': shell(m, off(O, .8), h - .1, h + .5, THATCH, THATCH, 50)
        else: skin(m, [at(off(O, 1.3), h - .3), at(off(O, 1.3), h + .2), at(scale(O, .62), h + r * .7), at(scale(O, .2), h + r)], THATCH if k == 'croc_museum' else sc, cap1=LOG, angle=50)
        if L == 0: fins(m, O, 3.2, -1, h - .3, .3, .35, LOG)
from math import exp as exp_


# ---------------------------------------------------------------- 64 Ras Al Khor Wildlife Sanctuary
def flamingo(m, x, y, z, a, L, feeding, k=0):
    """Pale pink bird on thin legs, about 1.3 m high."""
    c = st((0xf4c9c4, 0xf0b4b0, 0xf6dbd4)[k % 3], .7); u, v = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0)); P = lambda f, l, h: Vector((x, y, z)) + u * f + v * l + Vector((0, 0, h)); g = 5 if L == 0 else 3
    m.add(tube([P(-.42, 0, .74), P(-.2, 0, .82), P(.1, 0, .86), P(.3, 0, .9)], [.03, .15, .17, .06], g), c, angle=80, solid=False); m.add(([P(-.5, 0, .7), P(.0, .15, .98), P(-.0, -.15, .98)], [(0, 1, 2), (2, 1, 0)]), st(0xd9586a, .6), solid=False) if L == 0 else None
    N = [(.28, 0, .9), (.45, 0, 1.05), (.36, 0, 1.25), (.48, 0, 1.38), (.56, 0, 1.3)] if not feeding else [(.28, 0, .88), (.55, 0, .82), (.66, 0, .5), (.62, 0, .2), (.52, 0, .12)]; m.add(tube([P(*p) for p in N], [.05, .035, .03, .045, .02], 4 if L == 0 else 3), c, angle=80, solid=False); [bar(m, P(.0, l, .75), P(.03 + l, l, -.35), .016 if L == 0 else .03, st(0xd98a8a, .6), 3) for l in (-.05, .06)]
def mangrove(m, x, y, r, h, L, k=0):
    """Low round crown to the ground with a lumpy outline."""
    R = np.random.default_rng(k); g = st((0x4d6a35, 0x587542, 0x445f31)[k % 3], .95, 0, 59); n = (9, 6, 4)[L]
    for i in range((3, 1, 1)[L]):
        a = R.uniform(0, 6.3); q = r * (.0 if i == 0 else .62); f = 1 if i == 0 else .68; bush(m, x + q * cos(a), y + q * sin(a), -.1, r * f, h * f * R.uniform(.9, 1.1), g, n, (3, 2, 2)[L], k * 7 + i)
def slats(m, a, b, z0, z1, L, style=st(0x5b4030, .9), step=.16, lean=0.0):
    """Timber screen from a to b: posts, rails, upright boards with gaps, a viewing slot at eye height here and there."""
    a, b = Vector(a), Vector(b); d = b - a; l = d.length; t = d / l; n = Vector((t.y, -t.x)); an = math.atan2(t.y, t.x); k = max(1, round(l / 2.4))
    for i in range(k + 1): q = a + d * i / k; bx(m, (*(q + n * .06), (z0 + z1) / 2 + .1), (.14, .14, z1 - z0 + .3), LOG, an)
    if L == 0:
        c = int(l / step)
        for i in range(c):
            q = a + t * (i + .5) * step; j = int((i + .5) * step / l * k); slot = j % 3 == 1; top = z1 + .10 * sin(i * 1.7)
            for lo, hi in (((z0, z0 + 1.25), (z0 + 1.75, top)) if slot else ((z0, top),)): bx(m, (*q, (lo + hi) / 2), (step * .72, .035, hi - lo), style, an)
        for z in (z0 + .5, z1 - .3): bx(m, (*(a + b) / 2, z), (l, .07, .12), LOG, an)
    else: bx(m, (*(a + b) / 2, (z0 + z1) / 2), (l, .08, z1 - z0), st(0x5b4030, .9, 0, 59), an)
def hide(m, c, a, w, d, h, L, floor=.0):
    """Bird hide: a timber cabin with long viewing slots, a flat overhanging roof, a bench and steps."""
    T = lambda u, v: tuple(Vector(c) + Vector(rot((u, v), a))); lo = floor; Q = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    bx(m, (*c, lo - .15), (w + .8, d + .8, .3), WOOD, a); [bar(m, (*T(u, v), -1.0), (*T(u, v), lo), .14, LOG, 6) for u in (-w / 2, 0, w / 2) for v in (-d / 2, d / 2)] if L < 2 else None
    for i, (p, q) in enumerate(zip(Q, Q[1:] + Q[:1])):
        p, q = T(*p), T(*q); l = math.dist(p, q)
        if i == 3 and L < 2: e = Vector(p).lerp(Vector(q), .35), Vector(p).lerp(Vector(q), .65); slats(m, p, e[0], lo, lo + h, L); slats(m, e[1], q, lo, lo + h, L); continue
        if L == 2: wall(m, p, q, lo, lo + h, LOG); continue
        for z0, z1 in ((lo, lo + 1.15), (lo + 1.65, lo + h)): slats(m, p, q, z0, z1, 1 if L else 0, step=.18)
        bx(m, (*(Vector(p) + Vector(q)) / 2, lo + 1.1), (l, .4, .06), WOOD, math.atan2(q[1] - p[1], q[0] - p[0]))
    bx(m, (*c, lo + h + .12), (w + 1.6, d + 1.6, .16), st(0x6b5138, .9, 0, 59), a); bx(m, (*c, lo + h + .24), (w + 1.3, d + 1.3, .1), st(0x9c8a6c, .9), a)


def rak_hide(m, L):
    """Flamingo hide at the end of the causeway: timber cabin, screens along the path, birds in the shallow water on both sides, mangroves behind."""
    A = 'rak_hide'; Q = lambda x, y: here(A, (x, y)); hide(m, Q(1240.7, -5788.4), 0, 8.2, 6.2, 2.7, L, .35)
    # screens on the northern shoulder, clear of the path, as on photos
    for x in ((1206, 1213, 1220, 1227) if L < 2 else ()): y = -5791.0 + (x - 1232) * .165 + 6.2; slats(m, Q(x, y - 0.0), Q(x + 5.6, y + .92), 0, 2.5, L)
    R = np.random.default_rng(12); W0 = -1.4; k = 0
    for cx, cy, r, c in ((1212, -5742, 13, 16), (1252, -5748, 11, 13), (1188, -5760, 8, 9), (1286, -5752, 13, 14), (1230, -5722, 9, 9), (1222, -5836, 12, 14), (1262, -5842, 10, 9)):
        for i in range(c if L == 0 else c // 2 if L == 1 else c // 5):
            a, q = R.uniform(0, 6.3), r * R.uniform(0, 1) ** .5; k += 1; flamingo(m, *Q(cx + q * cos(a) * 1.6, cy + q * sin(a) * .6), W0 + .18, R.uniform(0, 6.3), L, R.uniform() < .55, k)
    for i, p in enumerate(PLAN['mangrove_a'][::(1, 2, 4)[L]]): mangrove(m, *here(A, p), 3.4 + 2.0 * ((i * 37) % 10) / 10, 3.2 + 2.2 * ((i * 53) % 10) / 10, L, i)
    for i in range(16 if L == 0 else 6 if L == 1 else 0): x = 1118 + i * (7 if L == 0 else 18); bush(m, *Q(x, -5814.5 + (x - 1100) * .165 + (9.0 if i % 2 else -5.6 - (i % 3))), -.2, .9, .8, st(0x7b8250, .95, 0, 59), 6, 2, i)
    if L < 2: bx(m, (*Q(1100, -5804.3), 1.3), (.12, 1.7, 1.2), st(0x5a4632, .8)); [bar(m, (Q(1100, 0)[0], Q(0, -5804.3 + d)[1], 0), (Q(1100, 0)[0], Q(0, -5804.3 + d)[1], 1.9), .06, LOG, 5) for d in (-.8, .8)]


def rak_south(m, L):
    """Second visitor point beside Ras Al Khor Road: a hide at the pond, two sheds with sun roofs, mangroves up to the lagoon."""
    A = 'rak_south'; Q = lambda x, y: here(A, (x, y)); hide(m, Q(2925.7, -6531), pi / 2, 4.8, 5.0, 2.6, L, .35); hide(m, Q(2937.8, -6535.1), pi / 2, 12, 6, 2.8, L, .2)
    for (x, y), w, d in (((2932.1, -6560.4), 5.4, 4.6), ((2945.1, -6550), 8.5, 5.5), ((2949.4, -6556.7), 5.7, 7.3)): bx(m, (*Q(x, y), 1.4), (w, d, 2.8), st(0xc9b48c, .9, 0, 12)); bx(m, (*Q(x, y), 2.95), (w + 1.4, d + 1.4, .2), WOOD); bx(m, (*Q(x - w / 2 - .02, y), 1.2), (.08, 1.1, 2.2), LOG); bx(m, (*Q(x, y - d / 2 - .02), 1.7), (w * .5, .08, .8), st(0x33414a, .15, .2, 7)) if L < 2 else None
    for i, p in enumerate(PLAN['mangrove_b'][::(1, 2, 4)[L]]): mangrove(m, *here(A, p), 3.6 + 2.6 * ((i * 37) % 10) / 10, 3.4 + 2.6 * ((i * 53) % 10) / 10, L, i + 300)
    R = np.random.default_rng(3)
    for i in range(22 if L == 0 else 10 if L == 1 else 4): flamingo(m, *Q(R.uniform(2904, 2925), R.uniform(-6522, -6486)), -1.4 + .18, R.uniform(0, 6.3), L, i % 2 == 0, i)


# ---------------------------------------------------------------- 67 Creek Park
def childrens_city(m, L):
    """Children's City: toy blocks in blue, yellow and red, a half-round hall in the north, a stepped red hall in the south."""
    A = 'childrens_city'; P = loc('children', A, .8 if L < 2 else 3); R = lambda x, y: here(A, (x, y)); blue, red, yel, wht = st(0x2f6fb4, .5, 0, 12), st(0xc8473a, .55, 0, 12), st(0xe8b63a, .5, 0, 12), st(0xe9e7e0, .55)
    N = [R(*q) for q in ((2873.8, -971.4), (2861.1, -968.0), (2847.4, -968.2), (2834.2, -972.1), (2822.6, -979.3), (2813.3, -989.4), (2895.8, -988.3), (2884.8, -977.3))]; N = ccw(N); C = R(2855, -989)
    shell(m, N, 0, 10, blue, ROOF2); 
    # half-round hall: rings of roof that step up to a drum
    g = (22, 12, 6)[L]; H = [(C[0] + r_ * cos(a), C[1] + r_ * sin(a)) for r_ in (30,) for a in np.linspace(.06, pi - .06, g)]; shell(m, ccw(H), 10, 12.2, wht, wht, 50); H = [(C[0] + 21 * cos(a), C[1] + 1 + 19 * sin(a)) for a in np.linspace(0, pi, g)]; shell(m, ccw(H), 12.2, 15, st(0x9cc3d6, .2, .3, 7), st(0x5c93bd, .5), 50)
    S = [R(*q) for q in ((2847.3, -989.5), (2885.7, -988.3), (2890.8, -1010.5), (2894.8, -1008.4), (2905, -1023.8), (2911.4, -1036.3), (2920.4, -1052), (2898, -1045.7), (2880, -1059.4), (2863.3, -1037.3), (2848.4, -1034), (2856.8, -1029.5), (2850, -1007))]; S = ccw(S); shell(m, S, 0, 9, red, st(0xc98a7e, .7))
    if L < 2: ledge(m, S, 8.4, 1.1, .5, wht); ledge(m, N, 9.4, 1.0, .5, yel); ledge(m, S, 4.2, .4, .15, yel)
    for (x, y), w, d, h, s, a in (((2866, -1003), 15, 15, 15.5, yel, .2), ((2880, -1000), 11, 11, 12.5, blue, 0), ((2880, -1026), 17, 17, 14, red, DEG(38)), ((2894, -1030), 10, 10, 17.5, yel, DEG(25)), ((2868, -1020), 10, 10, 12, blue, DEG(20)), ((2881, -1045), 9, 9, 12.5, st(0x4c9a5c, .5, 0, 12), DEG(38))):
        c = R(x, y); bx(m, (*c, h / 2 + .01), (w, d, h), s, a); bx(m, (*c, h + .15), (w + .7, d + .7, .5), wht, a) if L < 2 else None
        if L < 2:  # round and square windows cut into the blocks, a point of glass on two of them
            for k in range(4): n = Vector(rot((0, -1), a + k * pi / 2)); t = Vector((-n.y, n.x)); f = Vector(c) + n * ((d if k % 2 == 0 else w) / 2 + .03); m.add(disc((*f, h - 3), (*n, 0), 1.5, 20 if L == 0 else 8), st(0x26394a, .1, .3, 7), solid=False); [m.add(disc((*(f + n * .1 + t * q), z), (*n, 0), .5, 10), wht, solid=False) for q, z in ((-2.6, h - 1.8), (2.6, h - 1.8))] if L == 0 else None
        if s is yel: q = [Vector(c) + Vector(rot(p, a)) for p in ((-w * .36, -d * .36), (w * .36, -d * .36), (w * .36, d * .36), (-w * .36, d * .36))]; skin(m, [[(*p, h + .4) for p in q], [(*(Vector(c) + (p - Vector(c)) * .04), h + 5.2) for p in q]], st(0x6fa6c4, .15, .3, 7), angle=10)
    e = side(S, R(2852, -1015)); c = (e[0] + e[1]) / 2; an = math.atan2(e[2].y, e[2].x)
    if L < 2: doors(m, c + e[3] * .05, e[2], 9, 3.2, 5); bx(m, (*(c + e[3] * 2), 3.9), (12, 4.5, .4), yel, an); [m.add(cyl((*(c + e[3] * 3.8 + e[2] * q), 0), (*(c + e[3] * 3.8 + e[2] * q), 3.8), .3, .3, 10), blue, solid=False) for q in (-5, 5)]; text(m, "CHILDREN'S CITY", (*(c + e[3] * 4.3), 4.2), 1.15, st(0xc8473a, .5, 0, 11), an, .2) if L == 0 else None


def creek_cable(m, L):
    """Creek Park cable car: eleven steel pylons where the map has them, two pairs of ropes, cabins that hang still. No station is on the map, so none is drawn."""
    A = 'creek_cable'; Q = [here(A, p) for p in ((2331.5, 334.0), (2442.8, 127.0), (2551.7, -81.6), (2657.5, -285.2), (2770.0, -499.8), (2814.0, -581.5), (2914.0, -774.8), (3005.2, -946.1), (3103.4, -1132.1), (3202.1, -1316.5), (3248.7, -1405.1))]; H = 30; w = st(0xe3e5e4, .45, .3); rope = st(0x2b2e30, .5, .5); g = (12, 6, 4)[L]; cab = [st(c, .35, .1) for c in (0xc8382c, 0xe2b13a, 0x2f7ab5, 0x3d9560)]
    for i, p in enumerate(Q):
        end = i in (0, len(Q) - 1); a = math.atan2(*reversed(Vector(Q[min(i + 1, len(Q) - 1)]) - Vector(Q[max(i - 1, 0)]))); h = 9 if end else H; T = lambda u, v, z: (*(Vector(p) + Vector(rot((u, v), a))), z)
        if end:  # bull wheel frame at both ends
            for v in (-2.4, 2.4): m.add(cyl(T(0, v, -.5), T(0, v, h), .55, .45, g), w, angle=50, solid=False)
            m.add(cyl(T(0, 0, h - .5), T(0, 0, h + .5), 2.9, 2.9, (28, 12, 8)[L]), w, angle=40, solid=False); bx(m, (*p, h + .9), (2.2, 6.6, .7), st(0x5a6063, .5, .3), a); continue
        m.add(lathe([(1.5, -.3), (1.5, .4), (1.0, .5), (.55, h)], g, p, False, True), w, angle=40, solid=False); bx(m, (*p, h + .1), (.9, 7.4, .8), w, a)
        if L < 2:
            for v in (-3.2, 3.2): bx(m, T(0, v, h - .75), (4.2, .3, .35), st(0x5a6063, .5, .4), a); [m.add(cyl(T(u, v - .1, h - .45), T(u, v + .1, h - .45), .28, .28, 8 if L == 0 else 5), DARKM, solid=False) for u in (-1.7, -.6, .6, 1.7)] if L == 0 else None
            for z in range(1, 28, 1) if L == 0 else (): bx(m, T(0, lerpt([(0, 1.02), (30, .58)], z) + .2, z), (.45, .05, .05), DARKM, a) if z % 1 == 0 else None
        bx(m, T(0, 0, h + .9), (.5, .5, .5), RED)
    sag = lambda p, q, t, za, zb: tuple(Vector(p).lerp(Vector(q), t)) + (za + (zb - za) * t - 4 * t * (1 - t) * math.dist(p, q) * .022,)
    for i in range(len(Q) - 1):
        d = (Vector(Q[i + 1]) - Vector(Q[i])).normalized(); n = Vector((-d.y, d.x)); za, zb = (8.9 if i == 0 else H - .15), (8.9 if i == len(Q) - 2 else H - .15); k = (10, 5, 3)[L]
        for v in (-3.2, 3.2): p, q = Vector(Q[i]) + n * v, Vector(Q[i + 1]) + n * v; path(m, [sag(p, q, j / k, za, zb) for j in range(k + 1)], .05 if L == 0 else .09, rope, 3)
        if L == 2: continue
        for j in range(max(1, int(math.dist(Q[i], Q[i + 1]) / 110))):  # cabins, 110 m apart
            for v in (-3.2, 3.2):
                t = (j + (.3 if v > 0 else .7)) / max(1, int(math.dist(Q[i], Q[i + 1]) / 110)); p, q = Vector(Q[i]) + n * v, Vector(Q[i + 1]) + n * v; x, y, z = sag(p, q, t, za, zb)
                if z < 14: continue
                a = math.atan2(d.y, d.x); bar(m, (x, y, z), (x, y, z - 2.0), .06, rope, 4); s = cab[(i + j + (v > 0)) % 4]; r = lambda k_, zz: [(x + q_[0], y + q_[1], z + zz) for q_ in (rot(p_, a) for p_ in rrect(2.0 * k_, 1.7 * k_, .4 * k_, 2 if L == 0 else 1))]
                skin(m, [r(.8, -4.2), r(1, -4.0), r(1, -3.3)], s, cap0=s); skin(m, [r(.97, -3.3), r(.97, -2.4)], st(0x4a6570, .1, .4)); skin(m, [r(1, -2.4), r(.9, -2.15), r(.6, -2.0)], s, cap1=s)


GATE_Y = (-9.0, 0, 9.0)  # piers beside and between the two carriageways
def creek_gate(m, L):
    """Gate 1 of Creek Park: a white pointed arch over each of the two carriageways, turnstile kiosks beside them. 6 m clear."""
    A = 'creek_park_gate'; w, g, tile = st(0xf0ece1, .6, 0, 17), st(0x3f7f66, .5), st(0x2f8c94, .35); Q = lambda x, y: here(A, (x, y)); Y = GATE_Y
    for y in Y:
        bx(m, (0, y, 4.2), (1.9, 1.5, 8.6), w, 0, .08 if L == 0 else 0); bx(m, (0, y, 8.7), (2.3, 1.9, .5), g); bx(m, (0, y, .3), (2.3, 1.9, .8), st(0xcbbd9f, .8)); m.add(lathe([(.75, 8.9), (.8, 9.2), (.55, 9.9), (.08, 10.5), (.03, 11.2)], (12, 8, 4)[L], (0, y)), tile, angle=60, solid=False)
        if L == 0: [bx(m, (s * .97, y, z), (.06, .9, 1.5), tile) for s in (-1, 1) for z in (3, 5.2, 7.2)]
    n = (18, 10, 4)[L]
    for a, b in zip(Y, Y[1:]):
        c, h = (a + b) / 2, (b - a) / 2 - .75; low = [(c + h * cos(pi * i / n), 6.1 + 1.5 * (1 - abs(cos(pi * i / n)) ** 1.7)) for i in range(n + 1)]; top = [(y, 9.0 + .8 * (1 - ((y - c) / h) ** 2)) for y, _ in low]
        V = [(x, *p) for x in (-.55, .55) for p in low + top]; k = n + 1; F = []
        for i in range(n): F += [(i, i + 1, k + i + 1, k + i), (2 * k + i + 1, 2 * k + i, 3 * k + i, 3 * k + i + 1), (i + 1, i, 2 * k + i, 2 * k + i + 1), (k + i, k + i + 1, 3 * k + i + 1, 3 * k + i)]
        m.add((V, F), w, angle=30, solid=True)
        if L == 0: [text(m, 'CREEK PARK', (s * .56, c, 8.0), .85, st(0x2c6d58, .5, 0, 11), s * pi / 2, .1) for s in (-1, 1)]
    for y in (Y[0] - 5.4, Y[-1] + 5.4):
        q = [(x, y + d) for x, d in ((-2.2, -2), (2.2, -2), (2.2, 2), (-2.2, 2))]; shell(m, q, 0, 3.0, w); eaves(m, (0, y), 0, 6.2, 5.6, 3.0, 1.7, L, tile=g, up=0, ridge=g); bx(m, (-2.24, y, 1.7), (.1, 2.4, 1.2), st(0x33414a, .15, .2, 53)); bx(m, (-.0, y + (2.9 if y > 0 else -2.9), .55), (1.0, 1.4, 1.1), STEEL2)


# ---------------------------------------------------------------- 69 Quranic Park
def quran_glass(m, L):
    """The glass house: a long hall of glass on white ribs, a lower porch along its west side, plants inside."""
    A = 'quran_glass'; gl = st(0xa9c8c4, .1, .4, 7); w = st(0xf1f1ec, .4, .2); hx, hy = 34.8, 13.4; n = (12, 7, 4)[L]; arc = lambda y0, y1, z0, h: [(y0 + (y1 - y0) * i / n, z0 + h * sin(pi * i / n) ** .8) for i in range(n + 1)]
    X0, X1 = -34.6, 34.6; bx(m, (0, .0, -.3), (72, 30, 1.4), st(0xcdbf9f, .85, 0, 52)); prof = [(13.0, .4), (13.0, 6.2)] + [(y, z) for y, z in arc(13.0, -7.0, 6.2, 6.8)][1:] + [(-7.0, .4)]; R = [[(x, y, z) for y, z in prof] for x in np.linspace(X0, X1, (16, 8, 3)[L])]; k = len(prof); run = [0]
    for p, q in zip(prof, prof[1:]): run.append(run[-1] + math.dist(p, q))
    m.add(loft([r[::-1] for r in R], False, False, False), gl, angle=50, solid=True, uv=[[(R[i][0][0], run[-1] - run[j]), (R[i][0][0], run[-1] - run[j + 1]) if False else (R[i][0][0], run[-1] - run[j]), (R[i + 1][0][0], run[-1] - run[j]), (R[i + 1][0][0], run[-1] - run[j])] for i in range(len(R) - 1) for j in range(k - 1)] and None)
    for r in (R[0], R[-1]): m.add(both((r, [tuple(range(k))])), gl, solid=False, uv=[[(y, z) for _, y, z in r]] * 2)
    if L < 2:
        for x in np.linspace(X0, X1, 19 if L == 0 else 7): path(m, [(x, y * 1.0 + (.12 if y > 0 else -.12), z + .1) for y, z in prof], .15, w, 5 if L == 0 else 4)
        for j in range(1, k - 1): path(m, [(X0, *prof[j]), (X1, *prof[j])], .09, w, 4)
        for x in (X0 - .05, X1 + .05): [bar(m, (x, y, .4), (x, y, float(np.interp(-y, [-p[0] for p in prof[1:-1]], [p[1] for p in prof[1:-1]]))), .1, w, 4) for y in np.linspace(12, -6, 9 if L == 0 else 4)]
        for i in range(26 if L == 0 else 8): x = -31 + 62 * i / (26 if L == 0 else 8); (palm2(m, x, 8 - 10 * (i % 3) / 2, 5.5 + i % 3, 1, i) if i % 4 == 0 and L == 0 else bush(m, x, 9 - 12 * (i % 4) / 3, .4, 1.8, 3.6, st(0x4f7a3c, .95, 0, 59), 6, 2, i))
    # porch with flat roof on slim columns, and the two end blocks of the outline
    bx(m, (0, -10.3, 4.6), (60, 6.4, .5), w); shell(m, [(-30, -8.6), (30, -8.6), (30, -7.05), (-30, -7.05)], .4, 4.4, SHOP)
    for x in (np.linspace(-29, 29, 13 if L == 0 else 5) if L < 2 else ()): bar(m, (x, -13, .4), (x, -13, 4.4), .16, w, 8 if L == 0 else 4)
    for s in (-1, 1): bx(m, (s * 39.4, -.5 + s * 1.5, 2.6), (9.4, 18.6, 6.4), st(0xd9cbaa, .8, 0, 52)); bx(m, (s * 39.4, -.5 + s * 1.5, 5.95), (10, 19.2, .5), w); doors(m, (s * 44.12, -.5 + s * 1.5), (0, s), 6, 3.0, 4) if L < 2 else None


def quran_cave(m, L):
    """The Cave of Miracles at the lake: a layered rock mound with a deep mouth towards the causeway."""
    R = np.random.default_rng(8); n = (34, 18, 9)[L]; K = (9, 5, 3)[L]; rk = [st(c, .95) for c in (0xb58b5b, 0xa67a4e, 0xc49a68)]; noise = [R.uniform(.88, 1.12) for _ in range(n)]
    P = lambda i, f: (16 * noise[i] * (1 - .78 * f ** 1.5) * (1 + .05 * sin(5 * f + i)) * cos(2 * pi * i / n), 12.5 * noise[(i * 5) % n] * (1 - .78 * f ** 1.5) * sin(2 * pi * i / n))
    rings = []
    for k in range(K + 1):
        f = k / K
        for d in ((0, .5) if 0 < k < K and L < 2 else (0,)): rings.append([(*P(i, f - d * .25 / K), -1 + 10.2 * (f + d / K * .9) * (1 - .10 * noise[(i * 3) % n] * f)) for i in range(n)])
    V, F = loft(rings, False, True); cols = [rk[(i // n) % 3][:3] for i in range(len(V))]
    F = [f for f in F if not (len(f) == 4 and all(V[q][0] < -9 and abs(V[q][1]) < 3.6 and V[q][2] < 4.4 for q in f))]; m.add((V, F), rk[0], angle=22, solid=False, col=cols)
    # mouth: a short tunnel with warm light
    a = [(-16.5 if L < 2 else -16, 3.3 * cos(t), .1 + 4.1 * sin(t)) for t in np.linspace(0, pi, (12, 8, 5)[L])]; b = [(-6, y * .7, z * .8) for _, y, z in a]; m.add(loft([a, b], False, False, False), st(0x7a5636, .95, 0, 17), solid=True, angle=50); m.add(both((b, [tuple(range(len(b)))])), st(0x3a4c66, .5, 0, 57), solid=False); m.add(loft([a, [(x + .4, y * 1.75, z * 1.55) for x, y, z in a]], False, False, False), rk[1], angle=40)
    if L < 2:
        for i in range(12 if L == 0 else 5): t = 2 * pi * i / 12; m.add(lathe([(1.5, -.4), (1.3, .7), (.6, 1.3)], 6, (18.2 * cos(t), 14.4 * sin(t))), rk[i % 3], angle=20, solid=False) if abs(t - pi) > .5 else None
        text(m, 'CAVE OF MIRACLES', (-17.3, 0, 5.0), .8, lamp(0xffdc96), -pi / 2, .12) if L == 0 else None; [palm2(m, 14 * cos(t), 17 * sin(t), 6.5, L, i) for i, t in enumerate((.7, 1.5, 4.5, 5.4))]


def quran_gate(m, L):
    """Entrance: a tall white frame with a lattice of eight-pointed stars, a gold open book above the way in, ticket pavilions with solar canopies."""
    w, au = st(0xf0ede4, .5, 0, 17), st(0xd3a243, .35, .75); n = (3, 3, 1)[L]
    for s in (-1, 1): bx(m, (s * 9.5, 0, 5.2), (2.4, 2.4, 11.4), w, 0, .1 if L == 0 else 0); bx(m, (s * 24, 1, 2.0), (18, 6, 5), st(0xdccba6, .8, 0, 52)); bx(m, (s * 24, 0, 4.9), (20.5, 10, .45), w); bx(m, (s * 24, 0, 5.2), (18.5, 8.4, .15), st(0x17243c, .15, .4)); wall(m, (s * 24 - 7, -2.06), (s * 24 + 7, -2.06), .5, 3.6, SHOP); [bar(m, (s * 24 + d, -4.2, -.5), (s * 24 + d, -4.2, 4.7), .18, w, 8) for d in (-9, -3, 3, 9)] if L < 2 else None
    bx(m, (0, 0, 10.2), (21.4, 2.4, 2.0), w); star = lambda c, r, y: [(c[0] + r * (1 if i % 2 == 0 else .72) * cos(pi * i / 8), y, c[1] + r * (1 if i % 2 == 0 else .72) * sin(pi * i / 8)) for i in range(16)]
    if L < 2:
        for i in range(9): x = -9.4 + 2.35 * i; [path(m, star((x, 10.2), .92, y) + star((x, 10.2), .92, y)[:1], .07, au, 4) for y in (-1.27, 1.27)]
        for s in (-1, 1):
            for k in range(4): [path(m, star((s * 9.5, 1.6 + 2.1 * k), .92, y) + star((s * 9.5, 1.6 + 2.1 * k), .92, y)[:1], .07, au, 4) for y in (-1.27, 1.27)]
    # open book in gold on top
    for s in (-1, 1): R = [[(s * (.05 + 4.6 * t), y, 12.0 + 2.3 * t ** 1.4 - .5 * sin(pi * t) + d) for t in np.linspace(0, 1, (8, 5, 2)[L])] for y, d in ((-1.7, 0), (1.7, .5), (1.7, .85), (-1.7, .35))]; m.add(loft(R + R[:1], False, False, False), au, angle=40, solid=False); m.add(loft([[p for p in r] for r in (R + R[:1])][::-1], False, False, False), au, angle=40, solid=False)
    bx(m, (0, 0, 11.6), (1.4, 1.4, 1.0), au)
    if L == 0:
        text(m, 'QURANIC PARK', (0, -1.25, 7.5), 1.1, lamp(0xffe3a8), 0, .12); bx(m, (0, -.9, 8.05), (12, .3, 1.7), st(0x2d5b4a, .5)); [bar(m, (x, 0, 0), (x, 0, 1.1), .12, STEEL2, 6, cap=True) for x in (-6, -4, -2, 0, 2, 4, 6)]; [palm2(m, s * x, 6.5, 6.5, L, x) for s in (-1, 1) for x in (13, 19, 28)]
    if L < 2:  # solar trees: a trunk, branches and dark leaves with cells
        for s in (-1, 1):
            c = (s * 38, -2); path(m, [(*c, -.5), (*c, 5.2)], [.34, .24], w, 8)
            for i in range(6): a = 2 * pi * i / 6; e = (c[0] + 3.2 * cos(a), c[1] + 3.2 * sin(a), 7.0); path(m, [(*c, 4.9), e], [.16, .08], w, 5); t = Vector((-sin(a), cos(a), 0)); o = Vector((cos(a), sin(a), .25)); q = Vector(e); V = [q - o * 1.4 - t * .5, q - o * .2 - t * 1.0, q + o * 1.5, q - o * .2 + t * 1.0, q - o * 1.4 + t * .5]; m.add(both((V, [(0, 1, 2, 3, 4)])), st(0x1a2a44, .15, .4), solid=False)


def lay(o, T):
    """Follow a slope along x."""
    v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v[2::3] += np.interp(v[::3], [t[0] for t in T], [t[1] for t in T]); o.data.vertices.foreach_set('co', v); o.data.update(); bpy.context.view_layer.update()


CREEK = dict(meydan=meydan, meydan_turf=meydan_turf, meydan_sand=meydan_sand, raffles_wafi=raffles, wafi_mall=wafi_mall, sofitel_obelisk=sofitel_obelisk, mbr_library=library, jameel_arts=jameel, dch_harbour_point=harbour_point, dch_viewing_point=viewing_point, deep_dive=deep_dive, dfc_hotels=dfc_hotels, dfc_mall=dfc_mall, dfc_imagine=imagine, dragon_mart=dragon_mart, dragon_globe=dragon_globe, safari_gate=safari_gate, safari_dome=safari_dome, crocodile_park=crocodile_park,
             rak_hide=rak_hide, rak_south=rak_south, childrens_city=childrens_city, creek_cable=creek_cable, creek_park_gate=creek_gate, quran_glass=quran_glass, quran_cave=quran_cave, quran_gate=quran_gate)
LAY = dict(dragon_mart=[(-600 + 60 * i, z - 16) for i, z in enumerate((11.4, 11.5, 11.8, 12.0, 12.5, 13.0, 13.6, 14.2, 14.8, 15.4, 16.0, 16.5, 17.0, 17.4, 17.7, 18.0, 18.4, 18.6, 18.8, 19.1, 19.3))])  # ground along x from the terrain of the game, for a building of 1.2 km on a slope
SMALL = {}  # size of the baked shade in metres and of the ground under it, where the default for towers is too coarse

if __name__ == '__main__':
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
    for i in ids or CREEK:
        t0 = time.time(); reset(); n = []; r = ROW[i]; big = max(r['size'])
        for L, name in enumerate(('near', 'mid', 'far')): m = Model(); CREEK[i](m, L); o, t = to_object(name, m, max(3, min(22, big / 6)), (40, 40, 64)[L], i not in SMALL, .5, True, max(4, big / 30)); n.append(t); i in LAY and lay(o, LAY[i]); d = o.dimensions; v = np.array([q[:] for q in o.bound_box]); n.append(f'{d.x:.1f}x{d.y:.1f}x{v[:, 2].max():.2f} from {v[:, 2].min():.1f}')
        export(os.path.join(out, f'landmarks_{i}.glb')); print(f'[creekside] {i:18s} near {n[0]} ({n[1]}) mid {n[2]} ({n[3]}) far {n[4]} ({n[5]})  {time.time() - t0:.1f}s', flush=True)
