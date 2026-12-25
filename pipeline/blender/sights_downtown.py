"""Places in and around Downtown Dubai in true size: the group `downtown` of data/sights.

  python pipeline/blender/sights_downtown.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far

Outlines come from the map and lie in data/sights/downtown.json, in map metres. `Row.p` turns them into the frame of a model:
x along `rot`, y to its left, z up, ground at 0. No photo is traced and no foreign model is used.
Facade kinds 30 to 39 are drawn by src/render/models/sights/downtown.ts: 30 mirror glass with frit, 31 blue glass of the void,
32 glass over a diamond grid, 33 glass with fine fins, 34 stone panels washed with light, 35 gold screen, 36 arena panels with light lines,
37 lit shop fronts, 38 picture panels and screens, 39 plaster and brick with windows.
"""
import json, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from landmarks_city import *
from mathutils.geometry import delaunay_2d_cdt

DATA = json.load(open(os.path.join(HERE, '../../data/sights/downtown.json'))); OUT = DATA['outlines']
class Row:
    def __init__(s, id): s.r = next(r for r in DATA['landmarks'] if id in (r['id'], r.get('model'))); a = DEG(s.r['rot']); s.c, s.s, s.x, s.y = cos(a), sin(a), s.r['x'], s.r['y']; s.H = s.r['height']
    def p(s, q): dx, dy = q[0] - s.x, q[1] - s.y; return (dx * s.c + dy * s.s, -dx * s.s + dy * s.c)
    def o(s, name): return ccw([s.p(q) for q in OUT[name]])


# ---------------------------------------------------------------- helpers
def loop(P, n):
    """Smooth closed curve through the control points, n points at even steps, starting near the first one."""
    P = [Vector(p) for p in P]; k = len(P); Q = []
    for i in range(k):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % k], P[(i + 2) % k]
        for t in np.linspace(0, 1, 12, endpoint=False): t = float(t); Q.append(((b * 2) + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) / 2)
    d = np.concatenate([[0], np.cumsum([(b - a).length for a, b in zip(Q, Q[1:] + Q[:1])])]); X, Y = np.array([[*p] for p in Q + Q[:1]]).T; s = np.arange(n) * d[-1] / n
    return list(zip(np.interp(s, d, X).tolist(), np.interp(s, d, Y).tolist()))


def inside(p, P):
    c = False
    for (a, b), (d, e) in zip(P, P[1:] + P[:1]):
        if (b > p[1]) != (e > p[1]) and p[0] < (d - a) * (p[1] - b) / (e - b) + a: c = not c
    return c


def plate(m, outer, holes, f, style, step=0, flip=False, uv=None):
    """Flat or gently bent sheet with holes. f maps a plan point to space. `step` adds points inside, so light and shade have something to hold on to."""
    outer = [tuple(p) for p in ccw(list(outer))]; P = [Vector(p) for p in outer]; E = [(i, (i + 1) % len(outer)) for i in range(len(outer))]
    for h in holes: o = len(P); P += [Vector(p) for p in h]; E += [(o + i, o + (i + 1) % len(h)) for i in range(len(h))]
    if step:
        xs, ys = [p[0] for p in outer], [p[1] for p in outer]; near = [Vector(p) for p in P]
        for x in np.arange(min(xs) + step / 2, max(xs), step):
            for y in np.arange(min(ys) + step / 2, max(ys), step):
                q = (float(x), float(y))
                if inside(q, outer) and not any(inside(q, h) for h in holes) and min((v - Vector(q)).length for v in near) > step * .4: P.append(Vector(q))
    V, _, F, *_ = delaunay_2d_cdt(P, E, [], 0, 1e-5); G = []
    for t in F:
        c = sum((V[i] for i in t), Vector((0, 0))) / 3
        if inside(c, outer) and not any(inside(c, h) for h in holes): G.append(tuple(t[::-1]) if flip else tuple(t))
    m.add(([f(v) for v in V], G), style, angle=40, solid=False, uv=[[(uv(V[i]) if uv else (V[i].x, V[i].y)) for i in t] for t in G])


def text(m, s, size, f, style, depth=.12):
    """Raised plain lettering. f(x, y, out) maps text metres to space, x from the middle."""
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.resolution_u = 2; ob = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update()
    me = ob.to_mesh(); V = [tuple(v.co[:2]) for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; n = {}
    for q in F:
        for a, b in zip(q, q[1:] + q[:1]): n[(a, b)] = 1
    k = len(V); S = [(a, b, b + k, a + k)[::-1] for a, b in n if (b, a) not in n]; ob.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.curves.remove(c)
    m.add(([f(x, y, depth) for x, y in V] + [f(x, y, 0) for x, y in V], F + [q[::-1] for q in S]), style, angle=20, solid=False)


def ring(m, P, z, w, h, style, inner=None): Q = inner or off(P, -w); m.add(loft([at(P, z), at(P, z + h), at(Q, z + h), at(Q, z)] + [at(P, z)], False, False), style, angle=30, solid=False)
def rail(m, pts, h, style, L, step=2.0, glass=None, r=.035):
    """Handrail on posts along points in space. `glass` asks for wires below it."""
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b); bar(m, a + Vector((0, 0, h)), b + Vector((0, 0, h)), r * 1.5, style, 4)
        if glass and L == 0: [bar(m, a + Vector((0, 0, h * k)), b + Vector((0, 0, h * k)), .018, style, 3) for k in (.2, .47, .74)]
        if L == 0: n = max(1, round((b - a).length / step)); [bar(m, a.lerp(b, i / n), a.lerp(b, i / n) + Vector((0, 0, h)), r, style, 4) for i in range(n)]
def along(P, step, start=0.0, closed=True):
    """Points with their outward normals at even steps along an anticlockwise outline."""
    o = []; run = 0; nxt = start; n = len(P)
    for i in range(n if closed else n - 1):
        a, b = Vector(P[i]), Vector(P[(i + 1) % n]); l = (b - a).length
        if l < 1e-6: continue
        t = (b - a) / l
        while nxt < run + l - 1e-6: o.append((a + t * (nxt - run), Vector((t.y, -t.x)), t, nxt)); nxt += step
        run += l
    return o
def blob(m, c, r, h, style, seed, n=9):
    """A clipped shrub."""
    g = np.random.default_rng(seed); k = [(cos(2 * pi * i / n), sin(2 * pi * i / n), 1 + float(g.uniform(-.14, .14))) for i in range(n)]
    m.add(loft([[(c[0] + x * r * q * w, c[1] + y * r * q * w, c[2] + h * z) for x, y, w in k] for q, z in ((.72, 0), (1, .35), (.86, .75), (.4, 1))], False, True), style, angle=80, solid=False)
def tree(m, c, h, r, seed, L):
    g = np.random.default_rng(seed); bar(m, c, (c[0], c[1], c[2] + h * .55), .11, st(0x6b5a45, .9), 5 if L == 0 else 3)
    for i in range((5, 2, 1)[L]): a = float(g.uniform(0, 6.3)); d = r * (.45 if i else 0); blob(m, (c[0] + cos(a) * d, c[1] + sin(a) * d, c[2] + h * float(g.uniform(.42, .6))), r * (.72 if i else .9), h * .45, st((0x5c7440, 0x64803f, 0x506a3a)[i % 3], .95), seed * 7 + i, 7 if L == 0 else 5)
def palm3(m, c, h, seed, L):
    g = np.random.default_rng(seed); bar(m, c, (c[0], c[1], c[2] + h), .24, st(0x83705a, .95), (7, 5, 3)[L], .19); n = (24, 10, 5)[L]
    for i in range(n):  # fronds as bent folded blades
        a = i * 2.39996; q = i / n; e0 = 1.15 - 1.5 * q; R = 3.5 * float(g.uniform(.9, 1.1)); P = []; p = Vector((c[0], c[1], c[2] + h)); e = e0; d = Vector((-sin(a), cos(a), 0)); V = []; s = 4 if L == 0 else 2
        for j in range(s + 1): w = (.10, .34, .40, .30, .03)[j if L == 0 else j * 2] * (1 if L == 0 else 1.5); V += [tuple(p - d * w + Vector((0, 0, -.32 * w))), tuple(p + Vector((0, 0, .06))), tuple(p + d * w + Vector((0, 0, -.32 * w)))]; p = p + Vector((cos(a) * cos(e), sin(a) * cos(e), sin(e))) * (R / s); e -= .62 * 4 / s * (.6 + .4 * q)
        F = [f for j in range(s) for f in ((3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4))]; m.add((V, F + [f[::-1] for f in F]), st((0x718a50, 0x67804a, 0x7d9058)[i % 3], .9), angle=60, solid=False)


WHITE_, PALE, DARKG, STONE_, LITE, LITW = st(0xeef0ef, .45, .05), st(0xdedbd2, .6), st(0x2a333a, .1, .3, 7), st(0xcfc6b4, .8, 0, 12), st(0xfff0d8, .4, 0, 11), st(0xdfe9ff, .4, 0, 11)
ALU, BRONZE, GRAVEL, HEDGE = st(0xb9bfc3, .35, .7), st(0x8d6f47, .35, .75), st(0xa7a299, .95), st(0x56703a, .95)


# ---------------------------------------------------------------- The Opus: a mirrored cube with a melted void through it, 93 m
def opus(m, L):
    r = Row('the_opus'); C = [r.p(q) for q in ((-3395.06, -6232.01), (-3380.05, -6297.1), (-3287.0, -6257.07), (-3301.94, -6191.54))]; H = r.H; A, B, D, E = [Vector(c) for c in C]  # corners: north west, south west, south east, north east
    glass, void, dark, slab_, lip = st(0xb9c3c8, .10, .75, 30), st(0x1c3a66, .10, .55, 31), st(0x20272c, .12, .3, 7), st(0xd9dcdc, .4, .3), st(0xd3d9dc, .25, .6)
    N = [(31, 30), (36, 22.5), (46, 21), (54, 25), (62, 33), (69, 42), (70.5, 58), (67, 73), (58, 80.5), (44, 81), (33, 74), (28.5, 60), (29, 43)]; S = [(53, 28), (58, 22), (66, 23), (70.5, 33), (69, 48), (70.5, 62), (67, 74.5), (57, 80.5), (43, 80), (33, 73), (30, 63), (36, 55), (46, 47), (51.5, 38)]
    n = (64, 32, 14)[L]; q0, q1 = loop(N, n), loop(S, n); roll = lambda Q: (lambda k: Q[k:] + Q[:k])(max(range(n), key=lambda i: Q[i][0] + .3 * Q[i][1])); q0, q1 = roll(q0), roll(q1); W = (E - A).length
    G = 4.4; face = lambda a, b: (lambda v: (*(a + (b - a) * (v[0] / W)), v[1]))
    fN, fS = face(A, E), face(B, D)  # both long sides run from the west end
    for f, q, flip in ((fN, q0, True), (fS, q1, False)): plate(m, [(0, G), (W, G), (W, H), (0, H)], [q], f, glass, (7, 14, 0)[L], flip, lambda v: (v.x - W / 2, v.y))
    for a, b in ((D, E), (A, B)):
        l = (b - a).length; k = (5, 2, 1)[L]; Z = np.linspace(G, H, (9, 4, 2)[L]); skin(m, [[(*a.lerp(b, i / k), float(z)) for i in range(k + 1)] for z in Z], glass, u=[l * i / k - l / 2 for i in range(k + 1)], closed=False)
    # the void: lips roll in from both faces, the shape drifts from one outline to the other
    def inset(Q, d): Q = [Vector(p) for p in Q]; o = [];  [o.append(tuple(Q[i] - (lambda t: Vector((t.y, -t.x)))((Q[(i + 1) % n] - Q[i - 1]).normalized()) * d)) for i in range(n)]; return o
    T = [(0, 0), (.006, .55), (.02, 1.25), (.05, 2.0), (.12, 2.6)] if L == 0 else [(0, 0), (.02, 1.2), (.12, 2.4)] if L == 1 else [(0, 0)]; mid_ = [(t, 2.8) for t in np.linspace(.25, .75, (5, 3, 1)[L])]; T = T + mid_ + [(1 - t, d) for t, d in reversed(T)]; R = []; us = []
    for t, d in T: e = smooth(.08, .92, t); Q = inset([(a[0] * (1 - e) + b[0] * e, a[1] * (1 - e) + b[1] * e) for a, b in zip(q0, q1)], d); R.append([(*(Vector(fN(p)[:2]).lerp(Vector(fS(p)[:2]), t)), p[1]) for p in Q]); us.append(t * 66)
    per = np.concatenate([[0], np.cumsum([math.dist(q0[i], q0[(i + 1) % n]) for i in range(n)])]); V, F = loft(R, False, False); F = [f[::-1] for f in F]; uv = [[(per[j], us[i + 1]), (per[j + 1], us[i + 1]), (per[j + 1], us[i]), (per[j], us[i])] for i in range(len(R) - 1) for j in range(n)]
    m.add((V, F), void, angle=80, solid=False, uv=uv)
    P = [tuple(v) for v in (A, B, D, E)]; ground = off(P, -2.2 if L < 2 else 0); shell(m, ground, 0, G, st(0x39434a, .1, .3, 37)); m.add((at(P, G)[::-1], [(0, 1, 2, 3)]), slab_, solid=False)
    m.add((at(off(P, -.5), H - 1.4), [(0, 1, 2, 3)]), GRAVEL, solid=False); skin(m, [at(P, H), at(off(P, -.5), H), at(off(P, -.5), H - 1.4)], lip, angle=20)
    if L == 2: return
    ledge(m, P, G - .1, .5, .35, lip)
    for i, (p, nn, t, s) in enumerate(along(off(P, -1.2), 8.4, 4)): m.add(cyl((*p, 0), (*p, G), .42, n=(12, 6)[L]), slab_, angle=60, solid=False)
    for a, b, d in ((A, E, 1), (B, D, -1)):  # doors: a white canopy that swells out of the wall, on both long sides
        u = (b - a).normalized(); w = Vector((-u.y, u.x)) * d; c = a.lerp(b, .5); k = (14, 7)[L]; cr = lambda s, o, z: (*(c + u * s + w * o), z)
        rows = [[cr(s, -2.6, z) for s in np.linspace(-17, 17, k)] for z in (G + .1,)] + [[cr(s * 1.0, 6.5 * (1 - (s / 17) ** 2) ** .7 + .2, z) for s in np.linspace(-17, 17, k)] for z in (G - .5, G + .2)]; V, F = loft([rows[1], rows[2], rows[0]], False, False, False); m.add((V, F + [tuple(len(V) // 3 * 0 + j for j in range(k))[::-1]]), WHITE_, angle=40, solid=True)
        if L == 0:
            for s in (-3.4, 0, 3.4): m.add(box((*(c + u * s - w * 1.7), 1.7), (3.0, .3, 3.4), math.atan2(u.y, u.x)), st(0x9fb3bd, .08, .2, 37), solid=False)
            for s in np.linspace(-15, 15, 11): m.add(box((*(c + u * s - w * 1.9 + w * 2.4 * 0), G - .05), (1.6, .12, .06), math.atan2(u.y, u.x)), LITE, solid=False)
    slab(m, off(P, 4.2), 0, .16, st(0xc9c6bf, .75, 0, 12), False)
    X = lambda x, y: tuple(A.lerp(E, x / W).lerp(B.lerp(D, x / W), y)); an = math.atan2((E - A).y, (E - A).x)
    for x, y, l, w, h in ((14, .5, 18, 40, 3.2), (85, .5, 18, 40, 3.2), (50, .5, 30, 18, 2.4)): m.add(box((*X(x, y), H - 1.4 + h / 2), (l, w * .8, h), an), st(0x8f979b, .6, .3), .1 if L == 0 else 0)
    if L == 0:
        for i in range(9):
            for x0 in (14, 85): m.add(lathe([(1.3, H + 1.7), (1.3, H + 2.6)], 10, X(x0 + (-5 if i % 2 else 5), .16 + i * .085)), st(0x6d7478, .5, .5), solid=False)
        bar(m, (*X(6, .9), H - 1), (*X(6, .9), H + 3.2), .12, ALU, 5); m.add(box((*A.lerp(E, .5), H - .3), (W - 1, .3, .12), an), LITW, solid=False)


# ---------------------------------------------------------------- One Za'abeel: 305 m and 235 m, The Link 100 m above the road
def one_zaabeel(m, L):
    r = Row('one_zaabeel'); t2, t1, pw, pe = r.o('za2'), r.o('za1'), off(r.o('podW'), -2.2), off(r.o('podE'), -2.2); a0, a1, a2, a3 = [Vector(r.p(q)) for q in ((-913.62, -1886.46), (-750.87, -2006.39), (-736.74, -1986.07), (-899.32, -1867.26))]
    glass, fin_, frame, roof, soff = st(0x9fb1bc, .16, .5, 33), st(0xdfe4e6, .3, .55), st(0xeceeee, .35, .3), st(0x8d9293, .85), st(0xc9ced1, .28, .75)
    for P, top, z0 in ((t2, 305, 22), (t1, 235, 22)):
        # rectangle with a slot down each narrow end and stepped corners
        l = [Vector(p) for p in P]; k = max(range(4), key=lambda i: (l[(i + 1) % 4] - l[i]).length); c = [l[(k + i) % 4] for i in range(4)]; X = (c[1] - c[0]); Y = (c[3] - c[0]); lx, ly = X.length, Y.length; X, Y = X.normalized(), Y.normalized(); o = c[0]; q = lambda x, y: tuple(o + X * x + Y * y)
        nt = 2.4; w0, w1 = ly * .42, ly * .58; plan = [q(nt, 0), q(lx - nt, 0), q(lx - nt, 1.2), q(lx, 1.2), q(lx, w0), q(lx - 3, w0), q(lx - 3, w1), q(lx, w1), q(lx, ly - 1.2), q(lx - nt, ly - 1.2), q(lx - nt, ly), q(nt, ly), q(nt, ly - 1.2), q(0, ly - 1.2), q(0, w1), q(3, w1), q(3, w0), q(0, w0), q(0, 1.2), q(nt, 1.2)]
        if L == 2: plan = [q(0, 0), q(lx, 0), q(lx, ly), q(0, ly)]
        crown = top - 9; Z = [0] + list(np.linspace(z0, crown, (7, 4, 2)[L])); skin(m, [at(plan, float(z)) for z in Z], glass, cap1=roof, angle=20)
        if L == 2: shell(m, off(plan, -.6), crown, top, st(0xc3cbcf, .3, .5, 33), roof); continue
        # crown: an open screen of blades around the plant
        core = off(plan, -3.2); shell(m, core, crown, top - 2.5, st(0x59646b, .4, .5), roof)
        for p, nn, t, s in along(plan, 1.5 if L == 0 else 4.5, .4): fin(m, p - nn * .5, nn, crown, top, .5, .22 if L == 0 else .7, fin_, 0)
        ring(m, off(plan, .15), top - .7, 1.2, .7, frame); ring(m, off(plan, .15), crown - .4, 1.0, .9, frame); m.add(loft([at(off(plan, -.55), crown + .6), at(off(plan, -.55), crown + 1.0)], False, False), LITW, solid=False)
        for p, nn, t, s in along(plan, 3.0 if L == 0 else 9.0, 1.5):  # tall fins and floor edges
            fin(m, p, nn, z0, crown, .42, .16 if L == 0 else .5, fin_, 0, False)
        for z in np.arange(z0 + 4, crown - 2, 12.0 if L == 0 else 48.0): ledge(m, plan, float(z), .5, .28, fin_)
        for zz in ((.30, .36), (.63, .69)): z = z0 + (crown - z0) * zz[0]; shell(m, off(plan, .12), z, z + 7.5, st(0x47525a, .4, .6, 12))
        if L == 0: m.add(lathe([(.14, top - 2.5), (.1, top + 1.6), (.04, top + 4)], 6, tuple(o + X * lx * .3 + Y * ly * .5)), ALU, solid=False)
    # The Link: a glass tube on a steel diamond grid
    U = (a1 - a0); LL = U.length; U = U.normalized(); V_ = (a3 - a0); wd = V_.length; V_ = V_.normalized(); z0, z1 = 100, 121.4
    def sec(x, k=1.0, z=0.0):  # outline of the tube at x, k shrinks it towards the rounded end
        h = wd / 2; b = [(h * .55, z0), (h * .92, z0 + 2.2), (h, z0 + 5), (h, z1 - 1.0), (h * .98, z1), (-h * .98, z1), (-h, z1 - 1.0), (-h, z0 + 5), (-h * .92, z0 + 2.2), (-h * .55, z0)]
        zm = 111; return [(*(a0 + U * x + V_ * (h + y * k)), zm + (zz - zm) * (.35 + .65 * k)) for y, zz in b]
    ends = [(0, .80), (.35, .90), (1.2, .97), (3, 1)] if L == 0 else [(0, .88), (2.5, 1)] if L == 1 else [(0, 1)]; xs = ends + [(x, 1) for x in np.linspace(14, LL - 14, (9, 5, 1)[L])] + [(LL - x, k) for x, k in reversed(ends)]; R = [sec(float(x), k) for x, k in xs]; nr = len(R[0])
    glz, belly = st(0x8fa3ae, .10, .5, 32), st(0xc4cacd, .25, .8); 
    for i in range(len(R) - 1):
        for j in range(nr):
            s = (glz if j in (2, 6) else belly if j in (0, 1, 7, 8, 9) else frame if j in (3, 5) else st(0xb9b1a0, .8, 0, 12)); k = (j + 1) % nr; u0, u1 = float(xs[i][0]), float(xs[i + 1][0]); q = [R[i][j], R[i][k], R[i + 1][k], R[i + 1][j]][::-1]; m.add((q, [(0, 1, 2, 3)]), s, solid=False, uv=[[(u1, q[0][2]), (u1, q[1][2]), (u0, q[2][2]), (u0, q[3][2])]])
    for e, d in ((0, 1), (-1, -1)): m.add((R[e][::d], [tuple(range(nr))]), glz, solid=False, uv=[[(p[0] - p[1], p[2]) for p in R[e][::d]]])
    if L < 2:
        dd = 8.4 if L == 0 else 16.8; n = int(LL / dd)
        for s in (0, 1):  # the diamonds stand a little proud of the glass
            f = lambda x, z: (*(a0 + U * x + V_ * (wd + .22 if s else -.22)), z)
            for i in range(n): x = (LL - n * dd) / 2 + i * dd; bar(m, f(x, z0 + 4.6), f(x + dd / 2, z1 - .8), .2 if L == 0 else .32, frame, 4); bar(m, f(x + dd / 2, z1 - .8), f(x + dd, z0 + 4.6), .2 if L == 0 else .32, frame, 4); 
            for z in (z0 + 4.6, z0 + 12.6, z1 - .8): bar(m, f(2.5, z), f(LL - 2.5, z), .24, frame, 4)
        for y in (.24, .5, .76): q = [a0 + U * x + V_ * (wd * y + e) for x, e in ((4, -.22), (LL - 4, -.22), (LL - 4, .22), (4, .22))]; m.add(([(*p, z0 - .04) for p in q], [(3, 2, 1, 0)]), LITW, solid=False)
        # roof: pool along the west half, decks, planting, a pavilion and a glass edge
        P = lambda x, y, z=0: (*(a0 + U * x + V_ * y), z1 + z); quad(m, [P(6, 3, .1), P(LL * .56, 3, .1), P(LL * .56, 13, .1), P(6, 13, .1)][::-1], st(0x2f9fb4, .05, .1)); 
        for a, b, c, d in ((5.4, LL * .56 + .6, 2.4, 3), (5.4, LL * .56 + .6, 13, 13.6), (5.4, 6, 2.4, 13.6), (LL * .56, LL * .56 + .6, 2.4, 13.6)): m.add((lambda q: (at(q, 0), [(0, 1, 2, 3)]))([P(a, c)[:2], P(b, c)[:2], P(b, d)[:2], P(a, d)[:2]]) if 0 else loft([[P(x, y, z) for x, y in ((a, c), (b, c), (b, d), (a, d))] for z in (0, .5)], False, True), frame, solid=False)
        an = math.atan2(U.y, U.x)
        for x, l in ((LL * .66, 22), (LL * .85, 16)): m.add(box(P(x, wd / 2, 2.0), (l, 11, 4.0), an), st(0x8b999f, .15, .4, 7), solid=False); m.add(box(P(x, wd / 2, 4.2), (l + 4, 14, .45), an), frame, .08 if L == 0 else 0)
        rail(m, [P(x, .5) for x in np.linspace(3, LL - 3, 9)], 1.3, frame, 1, glass=st(0xa9c4cc, .06, .2)); rail(m, [P(x, wd - .5) for x in np.linspace(3, LL - 3, 9)], 1.3, frame, 1, glass=st(0xa9c4cc, .06, .2))
        if L == 0:
            for i in range(20): p = P(9 + i * 5.1, 17.5); bar(m, p, (p[0], p[1], p[2] + 2.5), .05, frame, 4); m.add(lathe([(1.5, 2.3), (.05, 2.9)], 8, p[:2], False, True) if 0 else ([(p[0] + 1.5 * cos(2 * pi * j / 8), p[1] + 1.5 * sin(2 * pi * j / 8), p[2] + 2.3) for j in range(8)] + [(p[0], p[1], p[2] + 2.9)], [(j, (j + 1) % 8, 8) for j in range(8)]), st(0xf0ece0, .8), solid=False); m.add(box(P(9 + i * 5.1 + 1.6, 17.5, .35), (.8, 2, .5), an), WHITE_, solid=False)
            for i in range(16): blob(m, P(LL * .58 + i * 5.0, 3 + 16 * (i % 2), 0), 1.3, 1.8, HEDGE, i)
    # podiums: four floors behind stone blades, terraces with planting
    for P, e in ((pw, 0), (pe, 1)):
        shell(m, P, 0, 22, st(0x93a4ad, .15, .4, 37), roof, angle=25)
        for z in (5.2, 10.6, 16.0, 21.4): ledge(m, P, z, .7, 1.0 if L < 2 else .4, frame)
        if L < 2:
            for p, nn, t, s in along(P, 2.4 if L == 0 else 7.2, 1): fin(m, p, nn, 5.9, 21.4, .85, .26 if L == 0 else .7, st(0xd8d2c4, .6, .05, 17), 0, False)
            ring(m, P, 22, .5, 1.2, frame)
        if L == 0:
            for i, (p, nn, t, s) in enumerate(along(P, 6.5, 2)): blob(m, (*(p - nn * 2.2), 22), 1.3, 2.0, HEDGE, i + 40)
    if L < 2:
        X = (t1[1][0] - t1[0][0], 0)
        for q, a in (((-897, -1975), 47), ((-672, -1975), -60)): c = r.p(q); an = DEG(a - r.r['rot']); m.add(box((*c, 5.4), (22, 9, .5), an), frame, .1 if L == 0 else 0); [m.add(cyl((*(Vector(c) + Vector(rot((x, 3.4), an))), 0), (*(Vector(c) + Vector(rot((x, 3.4), an))), 5.2), .22, n=8), ALU, angle=60, solid=False) for x in (-9, -3, 3, 9)]


# ---------------------------------------------------------------- Tolerance Bridge: one steel arch over a winding deck
def tolerance(m, L):
    r = Row('tolerance_bridge'); white, deck, steel, wood = st(0xe4e8ea, .35, .35), st(0xd6d9da, .4, .35), st(0x9aa1a5, .35, .75), st(0x9b7d5a, .75)
    C = [r.p(q) for q in OUT['tol_line']]; d = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(C, C[1:])])]); T = d[-1]; X, Y = np.array(C).T; n = (60, 30, 14)[L]; W = 3.0
    sm = lambda V, s: float(np.mean(np.interp(np.clip(s + np.linspace(-5, 5, 7), 0, T), d, V))); pt = lambda s: Vector((sm(X, s), sm(Y, s)))
    # the deck climbs from the south bank, crosses 8.5 m above the water and runs down in a loop on the north bank
    zd = lambda s: lerpt([(0, .2), (T * .2, 6.6), (T * .32, 8.2), (T * .45, 8.6), (T * .58, 8.1), (T * .72, 6.4), (T, .2)], s); sec = lambda s, u, z: (lambda p, t: (*(p + Vector((-t.y, t.x)) * u), zd(s) + z))(pt(s), (pt(min(T, s + 1.5)) - pt(max(0, s - 1.5))).normalized())
    S = np.linspace(0, T, n + 1); prof = [(-W, 0), (W, 0), (W + .55, -.25), (W * .55, -1.05), (-W * .55, -1.05), (-W - .55, -.25)]
    m.add(loft([[sec(float(s), -u, z) for u, z in prof][::-1] for s in S]), deck, angle=30, solid=True); q = [[sec(float(s), u, .03) for u in (-W + .15, W - .15)] for s in S]; m.add(loft([a[::-1] for a in q], False, False, False), wood, solid=False)
    if L < 2:
        for e in (-1, 1):
            rail(m, [sec(float(s), e * W, 0) for s in S], 1.25, steel, L, 2.0, st(0x9db4bb, .08, .3)); V = [sec(float(s), e * (W + .56), z) for z in (-.42, -.3) for s in S]; k = len(S); F = [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]; m.add((V, F + [f[::-1] for f in F]), LITW, solid=False)
    # arch: a box that starts wide and slims down towards the far bank. It crosses the deck from side to side.
    a, b = Vector(r.p((-5633.5, -6104.0))), Vector(r.p((-5570.5, -6290.0))); U = (b - a).normalized(); N = Vector((-U.y, U.x)); Ln = (b - a).length; H = r.H - 1.0; k = (44, 22, 10)[L]; R = []; O = []
    for i in range(k + 1):
        t = i / k; ang = pi * t; f = (1 - cos(ang)) / 2 * .55 + t * .45; z = H * math.sin(pi * f) ** .86 - 1.5; c = a + U * Ln * f; w = 5.2 - 3.4 * smooth(0, .75, f); h = 3.6 - 1.9 * smooth(0, .8, f); f2 = min(1, f + .01); tz = (H * math.sin(pi * min(1, f2)) ** .86 - H * math.sin(pi * max(0, f - .01)) ** .86); tx = Ln * (f2 - max(0, f - .01)); q = Vector((tx, tz)).normalized(); ax = lambda u, v: (*(c + N * u - U * v * q.y), z + v * q.x)
        O.append((c, z, q)); R.append([ax(-w / 2, -h / 2), ax(w / 2, -h / 2), ax(w / 2 + .15, h * .1), ax(w * .30, h / 2), ax(-w * .30, h / 2), ax(-w / 2 - .15, h * .1)])
    m.add(loft(R), white, angle=30, solid=True)
    # hangers from the arch to the nearest edge of the deck
    nh = (26, 13, 0)[L]; X_ = np.array([[*o[0]] for o in O]); Z_ = np.array([o[1] for o in O])
    for i in range(nh):
        s = T * (.235 + .53 * i / (nh - 1)); p = pt(s); f = float((p - a).dot(U) / Ln); f = min(.93, max(.07, .5 + (f - .5) * 1.12)); xs = np.array([(Vector(x) - a).dot(U) / Ln for x in X_]); top = (float(np.interp(f, xs, X_[:, 0])), float(np.interp(f, xs, X_[:, 1])), float(np.interp(f, xs, Z_)) - 1.0); sd = 1 if (Vector(top[:2]) - p).dot(Vector(sec(s, 1, 0)[:2]) - p) > 0 else -1; bar(m, sec(s, sd * (W + .4), -.1), top, .07 if L == 0 else .12, steel, 3)
    for c in (a, b): m.add(box((*c, .5), (9, 7, 1.6), math.atan2(U.y, U.x)), st(0xbfbab0, .85), .2 if L == 0 else 0)
    if L < 2:
        for s in (T * .10, T * .19, T * .79, T * .88): p = sec(s, 0, -1); m.add(cyl((p[0], p[1], -1), p, .55, n=(12, 6)[L]), deck, angle=60, solid=False)


# ---------------------------------------------------------------- Dubai Fountain: nozzle rings and arcs on the lake, the boardwalk along them. The jets move, they are in downtown.ts
RINGS = [(-2576.3, -5549.2, 19.0), (-2576.3, -5549.2, 12.0), (-2503.3, -5523.8, 24.0), (-2503.3, -5523.8, 15.0), (-2371.9, -5443.6, 21.0), (-2371.9, -5443.6, 13.0), (-2428.5, -5453.9, 13.5), (-2317.0, -5465.0, 13.5)]
def abra(m, c, a, L):
    """Wooden lake boat with a canopy, 11 m."""
    wood, dark, sail = st(0x7a4f2e, .6), st(0x3c2818, .7), st(0xe8dcc0, .8); R = []
    for x, w, z in ((-5.4, .5, 1.15), (-4.6, 1.15, .85), (-2.5, 1.5, .62), (0, 1.6, .55), (2.5, 1.45, .64), (4.6, .9, .95), (5.7, .12, 1.5)): R.append([(*(Vector(c[:2]) + Vector(rot((x, y), a))), c[2] + zz) for y, zz in ((-w, z), (-w * .72, -.15), (0, -.45), (w * .72, -.15), (w, z))])
    m.add(loft(R, False, False, False), wood, angle=50, solid=False); m.add(loft([r[::-1] for r in R], False, False, False), dark, angle=50, solid=False); q = lambda x, y, z: (*(Vector(c[:2]) + Vector(rot((x, y), a))), c[2] + z)
    m.add(box(q(0, 0, .42), (7.6, .9, .35), a), wood, solid=False)
    for x in (-3.6, 0, 3.6):
        for y in (-1.35, 1.35): bar(m, q(x, y, .4), q(x, y, 2.5), .05, dark, 4)
    m.add(loft([[q(x, y, 2.5 + .34 * (1 - (y / 1.7) ** 2) + d) for y in (-1.7, -.9, 0, .9, 1.7)] + [q(x, y, 2.42 + d) for y in (1.7, -1.7)] for x, d in ((-4.2, 0), (4.2, 0))]), sail, angle=40, solid=False)
    if L == 0:
        for y in (-1.72, 1.72): bar(m, q(-4.2, y, 2.44), q(4.2, y, 2.44), .035, LITE, 4)

def dubai_fountain(m, L):
    r = Row('dubai_fountain'); pipe, noz, wood, rail_ = st(0x39454a, .5, .4), st(0xaeb6b8, .3, .8), st(0x8a7458, .8), st(0x2f3336, .4, .6); n = (40, 24, 10)[L]
    def run(P, closed):
        for d in ((-.55, .55) if L < 2 else (0,)): Q = off(P, d) if closed else P if d < 0 or L == 2 else [tuple(Vector(p) + Vector((0, 1.1))) for p in P]; k = len(Q); [bar(m, (*Q[i], .16), (*Q[(i + 1) % k], .16), .13 if L < 2 else .3, pipe, (5, 4, 3)[L]) for i in range(k if closed else k - 1)]
        if L < 2:
            for p, nn, t, s in along(P, 2.4 if L == 0 else 7.2, 0, closed):
                m.add(box((*p, .16), (.3, 1.5, .1), math.atan2(t.y, t.x)), pipe, solid=False)
                if L == 0: m.add(cyl((*p, .1), (*p, .62), .1, .06, 6), noz, angle=60, solid=False); m.add(cyl((*(p + nn * .5), .2), (*(p + nn * .5), .42), .16, n=6), LITE, angle=60, solid=False)
    for x, y, R in RINGS: c = r.p((x, y)); run([(c[0] + R * cos(2 * pi * i / n), c[1] + R * sin(2 * pi * i / n)) for i in range(n)], True)
    for a in ('arc1', 'arc2'): run([r.p(q) for q in OUT[a]][::(1, 1, 3)[L]], False)
    # boardwalk on piles, two sharp bends, dark steel rail
    C = [r.p(q) for q in ((-2507, -5458.5), (-2612.5, -5505.5), (-2618, -5529), (-2589.5, -5601.5))]; w = 4.9; Q = [Vector(c) for c in C]; e = []
    for i, p in enumerate(Q): t0 = (Q[max(i, 1)] - Q[max(i, 1) - 1]).normalized(); t1 = (Q[min(i + 1, 3)] - Q[min(i, 2)]).normalized(); b = (t0 + t1).normalized(); nn = Vector((-b.y, b.x)) / max(.5, b.dot(t0)); e.append((p + nn * w, p - nn * w))
    P = [tuple(a) for a, b in e] + [tuple(b) for a, b in reversed(e)]; m.add(loft([at(ccw(P), 1.0), at(ccw(P), 1.42)], True, True), wood, angle=20, solid=False)
    if L == 2:
        for side in (0, 1): m.add(loft([[(*p[side], z) for p in e] for z in (1.42, 2.84)], False, False, False), rail_, solid=False)
    if L < 2:
        for side in (0, 1): rail(m, [(*p[side], 1.42) for p in e], 1.15, rail_, L, 1.5 if L == 0 else 6); [bar(m, (*a[side], 1.42 + z), (*b[side], 1.42 + z), .025, rail_, 3) for a, b in zip(e, e[1:]) for z in ((.3, .55, .8) if L == 0 else ())]
        for a, b in zip(Q, Q[1:]):
            k = int((b - a).length / 9)
            for i in range(k): p = a.lerp(b, (i + .5) / k); m.add(cyl((*p, -.6), (*p, 1.0), .32, n=6), st(0x6d6a63, .9), angle=60, solid=False)
            if L == 0:
                for i in range(k * 2): p = a.lerp(b, (i + .5) / k / 2); t = (b - a).normalized(); o = Vector((-t.y, t.x)) * (w - .15); [m.add(box((*(p + o * s), 1.5), (.7, .1, .06), math.atan2(t.y, t.x)), LITE, solid=False) for s in (-1, 1)]
        for x, y, a in ((-2480, -5560, .5), (-2350, -5490, 2.3), (-2430, -5505, -.4)): abra(m, (*r.p((x, y)), 0), a, L)


# ---------------------------------------------------------------- bridge to Souk Al Bahar: sand stone, low arches, two pairs of gate towers
SAND, SANDL, SANDD = st(0xd9bf94, .85, 0, 34), st(0xe6d2ab, .8, 0, 34), st(0xc4a676, .85, 0, 34)
def pointed(x, w, h, spring):  # height of a pointed arch over the half width w at x
    t = min(1, abs(x) / w); return spring + (h - spring) * (1 - t ** 1.7) ** .62
def souk_bridge(m, L):
    r = Row('souk_bridge'); dark = st(0x5a4630, .8); n = (16, 8, 4)[L]; Ln = 69.0; W = 4.6; deck = lambda x: 1.45 + 2.3 * cos(pi * x / Ln) ** 1.0; spans = [(-23.5, 8.2), (-6.4, 6.6), (9.6, 6.6), (25.5, 7.4)] if 0 else [(-22.5, 8.4), (0, 9.4), (22.5, 8.4)]
    arch = lambda x: max([min(deck(c) - .75, 2.9 * (max(0, 1 - ((x - c) / w) ** 2)) ** .5) if abs(x - c) < w else -1.2 for c, w in spans])
    X = sorted(set([-Ln / 2, Ln / 2] + [c + w * float(t) for c, w in spans for t in np.sin(np.linspace(-pi / 2, pi / 2, n + 1))] + [c + s * (w + .01) for c, w in spans for s in (-1, 1)]))
    for y, f in ((-W, 1), (W, -1)):
        V = [(x, y, z) for x in X for z in (arch(x), deck(x))]; F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)[::f] for i in range(len(X) - 1)]; m.add((V, F), SAND, angle=30, solid=False, uv=[[(V[i][0], V[i][2]) for i in q] for q in F])
    m.add(loft([[(x, -W, arch(x)), (x, W, arch(x))] for x in X], False, False, False), SANDD, angle=50, solid=False); m.add(loft([[(x, W, deck(x)), (x, -W, deck(x))] for x in X], False, False, False), st(0xc9b48f, .8, 0, 12), angle=50, solid=False)
    # parapets with piers and lanterns
    k = (30, 14, 6)[L]; S = np.linspace(-Ln / 2, Ln / 2, k + 1)
    for y in (-W + .15, W - .15): m.add(loft([[(float(x), y + a, deck(x) + z) for a, z in ((-.18, 0), (.18, 0), (.18, .95), (.26, .95), (.26, 1.1), (-.26, 1.1), (-.26, .95), (-.18, .95))][::-1] for x in S]), SANDL, angle=30, solid=False)
    if L < 2:
        for x in np.linspace(-31, 31, 9 if L == 0 else 5):
            for y in (-W + .15, W - .15):
                if abs(abs(x) - 12) < 3.4: continue
                x = float(x); m.add(box((x, y, deck(x) + .7), (.62, .62, 1.5)), SANDL, .06 if L == 0 else 0); m.add(lathe([(.22, deck(x) + 1.5), (.26, deck(x) + 1.95), (.08, deck(x) + 2.2)], 6, (x, y), False, True), LITE, solid=False)
    # towers: at both sides of the deck, joined over it by a pointed arch
    for cx in (-12, 12):
        z0 = deck(cx)
        for s in (-1, 1):
            c = (cx, s * (W + 1.0)); w = 4.6
            for z, h, g in ((-1.4, 2.6 + z0, .35), (z0 + 1.2, 4.4, 0), (z0 + 5.6, .4, .3), (z0 + 6.0, 1.2, .05)): m.add(box((*c, z + h / 2), (w + g * 2, w + g * 2, h)), SAND if g < .3 else SANDL, .05 if L == 0 else 0)
            if L < 2:
                for d in range(4):  # recessed pointed openings with a wooden screen
                    a = d * pi / 2; f = lambda u, o, z: (*(Vector(c) + Vector(rot((w / 2 + o, u), a))), z); u = [-.95 + 1.9 * i / n for i in range(n + 1)]; m.add(([f(-.95, .03, z0 + 1.7)] + [f(x, .03, pointed(x, .95, z0 + 4.9, z0 + 3.6)) for x in u] + [f(.95, .03, z0 + 1.7)], [tuple(range(n + 3))[::-1]]), st(0x6b4a2b, .7, 0, 35), solid=False)
                    if L == 0: V = [f(x * k_, .12, zz) for k_, dz in ((1.0, 0), (1.32, .38)) for x, zz in [(-.95, z0 + 1.6)] + [(x, pointed(x, .95, z0 + 4.9, z0 + 3.6) + dz) for x in u] + [(.95, z0 + 1.6)]]; q = n + 3; m.add((V, [(i, i + 1, q + i + 1, q + i)[::-1] for i in range(q - 1)]), SANDL, angle=40, solid=False)
                for i in range(4):
                    for j in range(3): t = (j - 1) * w / 3; p = Vector(c) + Vector(rot((w / 2 - .25, t), i * pi / 2)); m.add(box((*p, z0 + 7.55), (.5, .75, .75), i * pi / 2), SANDL, solid=False)
            m.add(lathe([(w * .47, z0 + 7.2), (w * .36, z0 + 7.9), (w * .16, z0 + 8.6), (.06, z0 + 9.0), (.05, z0 + 9.7)], (16, 8, 4)[L], c, False, False), st(0x9a8259, .6, .1), angle=40, solid=False)
        b = 3.3; u = [-b + 2 * b * i / n for i in range(n + 1)]
        for x, f in ((cx - .8, 1), (cx + .8, -1)): V = [(x, y, z) for y in u for z in (pointed(y, b, z0 + 4.8, z0 + 2.6), z0 + 6.4)]; m.add((V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)[::f] for i in range(n)]), SAND, angle=30, solid=False, uv=[[(V[j][1], V[j][2]) for j in (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)[::f]] for i in range(n)])
        m.add(loft([[(cx - .8, y, pointed(y, b, z0 + 4.8, z0 + 2.6)), (cx + .8, y, pointed(y, b, z0 + 4.8, z0 + 2.6))] for y in u][::-1], False, False, False), SANDD, angle=60, solid=False); m.add(box((cx, 0, z0 + 6.55), (2.0, 2 * b + .3, .35)), SANDL, solid=False)
    if L == 0:  # wooden shade between the towers
        for x in np.linspace(-9, 9, 13): m.add(box((float(x), 0, deck(x) + 4.0), (.14, 8.2, .22)), dark, solid=False)
        for y in (-3.7, 3.7): m.add(loft([[(x, y + a, deck(x) + 3.8 + b) for a, b in ((-.1, 0), (.1, 0), (.1, .22), (-.1, .22))][::-1] for x in np.linspace(-9.4, 9.4, 7).tolist()]), dark, solid=False); [bar(m, (x, y, deck(x)), (x, y, deck(x) + 3.9), .09, dark, 6) for x in (-6, 0, 6)]


# ---------------------------------------------------------------- Dubai Water Canal
def canal_waterfall(m, L):
    """The sea side of the Sheikh Zayed Road bridge: a service deck, a trough with a steel lip and the lamps. x runs along the bridge, y points to the sea. The water is in downtown.ts."""
    con, steel, dark = st(0xc9c4ba, .8, 0, 12), st(0xb6bfc4, .3, .8), st(0x59646b, .5, .4); H = 8.1; a, b = -62, 62
    m.add(box(((a + b) / 2, -.9, H + .2), (b - a, 1.8, 2.6)), con, .08 if L == 0 else 0); m.add(box((0, .35, H + .75), (82, 1.5, 1.1)), steel, .06 if L == 0 else 0); m.add(box((0, 1.15, H + .32), (81, .3, .12)), LITW if L < 2 else steel, solid=False)
    m.add(box(((a + b) / 2, -1.0, H + 1.9), (b - a, .35, .9 if L < 2 else 2.4)), con, solid=False)
    if L < 2:
        for x in np.linspace(-40, 40, 21 if L == 0 else 9): m.add(box((float(x), 1.12, H + .72), (.12, .22, 1.3)), dark, solid=False)
        for x in (-49, -47, 47, 49): m.add(cyl((x, -.2, -1.5), (x, -.2, H), .5, n=(14, 6)[L]), con, angle=60, solid=False)
        rail(m, [(x, -1.0, H + 2.3) for x in np.linspace(a, b, 13).tolist()], .75, steel, L, 2.5)
        for x in (-34, -20, -7, 7, 20, 34): m.add(box((x, 1.6, .25), (1.0, .5, .3)), LITW, solid=False)

def twisted_bridge(m, L):
    """Two chords wind around the walkway in a spiral. 140 m by 3.5 m, open boxes of steel without diagonals."""
    white, deck, steel = st(0xeceff0, .35, .3), st(0x8c8f90, .7), st(0xa7aeb2, .35, .75); Ln = 113.0; n = (113, 56, 14)[L]; z0 = lambda x: 9.0 + 1.0 * cos(pi * x / Ln); hw = 2.9
    def corner(x, k): t = (x + Ln / 2) / Ln; a = pi * .5 * 2 * smooth(.04, .96, t) + pi / 4 + k * pi / 2; s = 3.95; return (x, s * 1.05 * cos(a), z0(x) + 2.0 + s * sin(a))
    X = np.linspace(-Ln / 2, Ln / 2, n + 1)
    for k in range(4):  # tubes
        R = []; q = (6, 4, 3)[L]; rr = .24 if L < 2 else .4
        for x in X: c = corner(float(x), k); R.append([(c[0], c[1] + rr * cos(2 * pi * j / q), c[2] + rr * sin(2 * pi * j / q)) for j in range(q)])
        m.add(loft(R, True, True), white, angle=70, solid=False)
    if L < 2:
        for i in range(0, n + 1, 3 if L == 0 else 4):
            for k in range(4): bar(m, corner(float(X[i]), k), corner(float(X[i]), (k + 1) % 4), .15, white, 4 if L else 6)
    S = np.linspace(-Ln / 2, Ln / 2, (29, 15, 5)[L]); m.add(loft([[(float(x), y, z0(x) + z) for y, z in ((-1.75, 0), (1.75, 0), (1.75, -.35), (-1.75, -.35))] for x in S]), deck, angle=30, solid=False)
    if L < 2:
        for y in (-1.72, 1.72): rail(m, [(float(x), y, z0(x)) for x in S], 1.3, steel, L, 1.9, st(0xa8c0c6, .08, .2)); V = [(float(x), y * 1.02, z0(x) + z) for z in (-.3, -.2) for x in S]; k = len(S); F = [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]; m.add((V, F + [f[::-1] for f in F]), LITW, solid=False)
    # towers with stairs and a lift on both banks
    for s in (-1, 1):
        x = s * (Ln / 2 - 1); con = st(0xd6d2c8, .8, 0, 12); m.add(box((x, 0, 4.3), (2.6, 3.6, 9.2)), con, .1 if L == 0 else 0); m.add(box((x, 4.2, 6.9), (3.2, 3.4, 13.8)), st(0x9fb3bc, .1, .3, 7), solid=False); m.add(box((x, 4.2, 13.95), (3.7, 3.9, .3)), white, solid=False); m.add(box((x, 2.2, 8.85), (3.2, 1.6, .3)), deck, solid=False)
        if L < 2:
            for j in range(3): y0, y1 = (-2.6, -9.6) if j % 2 == 0 else (-9.6, -2.6); xx = x + (.9 if j % 2 else -.9); za, zb = 9 - j * 3 - 3, 9 - j * 3; m.add(loft([[(xx - .8, y, z - .3), (xx + .8, y, z - .3), (xx + .8, y, z), (xx - .8, y, z)][::1 if y0 > y1 else -1] for y, z in ((y0, zb), (y1, za))]), con, angle=20, solid=False); rail(m, [(xx + s * .75, y0, zb), (xx + s * .75, y1, za)], 1.1, steel, L)
            for y in (-2.4, -10): [m.add(box((x, y, z - .15), (3.6, 1.4, .3)), con, solid=False) for z in ((9, 3) if y > -5 else (6, .3))]; m.add(cyl((x, y, 0), (x, y, 9 if y > -5 else 6), .22, n=6), con, angle=60, solid=False)

def safa_bridge(m, L):
    """Two Y shaped masts carry the straight deck on cables, a drawing of a tent."""
    white, deck, steel = st(0xeceff0, .35, .3), st(0xd3d3cf, .5, .2), st(0xa7aeb2, .35, .75); Ln = 139.0; z0 = lambda x: .3 + 9.0 * min(1, max(0, (1 - abs(x) / (Ln / 2)) / .26)) ** .8 if abs(x) < Ln / 2 else .2; n = (48, 24, 12)[L]; W = 3.0; S = [float(x) for x in np.linspace(-Ln / 2, Ln / 2, n + 1)]
    m.add(loft([[(x, y, z0(x) + z) for y, z in ((-W, 0), (W, 0), (W + .3, -.3), (W * .5, -.9), (-W * .5, -.9), (-W - .3, -.3))] for x in S]), deck, angle=30, solid=False)
    for s in (-1, 1):
        x = s * 34.0; k = (12, 8, 4)[L]; z = z0(x)
        for t in (-1, 1): bar(m, (x, t * .9, -1.5), (x + s * 1.0, t * 4.3, z + 1.2), .95 if L < 2 else 1.1, white, k, .8); bar(m, (x + s * 1.0, t * 4.3, z + 1.2), (x + s * 5.0, t * 7.6, 28.2), .8, white, k, .34, True)
        bar(m, (x + s * .7, -4.2, z - 1.0), (x + s * .7, 4.2, z - 1.0), .5, white, k); m.add(box((x, 0, -.6), (5, 6, 2.0)), st(0xbfbab0, .85), .2 if L == 0 else 0)
        for t in (-1, 1):
            top = (x + s * 4.9, t * 7.55, 27.8); q = (9, 5, 2)[L]
            for i in range(q): xx = s * (1.5 + 29 * i / max(1, q - 1)); bar(m, top, (xx, t * (W + .2), z0(xx) - .1), .06 if L == 0 else .1, steel, 3); x2 = s * (38 + 26 * (i + 1) / q); bar(m, top, (x2, t * (W + .2), z0(x2) - .1), .06 if L == 0 else .1, steel, 3)
            bar(m, top, (s * 72, t * 9.5, 0), .1, steel, 3)
    if L < 2:
        for y in (-W + .05, W - .05):
            rail(m, [(x, y, z0(x)) for x in S], 1.3, steel, L, 2.0, st(0xa8c0c6, .08, .2)); V = [(x, y * 1.1, z0(x) + z) for z in (-.28, -.16) for x in S]; k = len(S); F = [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]; m.add((V, F + [f[::-1] for f in F]), LITW, solid=False)


def canal_walk(m, L):
    """The promenades on both banks: quay wall, rail, paving, a track for runners and bicycles, palms, benches, lamps."""
    r = Row('canal_walk'); pave, track, wall_, lawn, steel, wood = st(0xc4b8a4, .85, 0, 12), st(0x8f4a3c, .9), st(0xb5ac9c, .85, 0, 12), st(0x6f8a4e, .95), st(0x9aa3a7, .35, .7), st(0x8a6d4b, .8)
    for b in ('bank0', 'bank1'):
        P = [Vector(r.p(q)) for q in OUT[b]][::(1, 2, 4)[L]]; P = P if (Vector(r.p(OUT[b][-1])) - P[-1]).length < .1 else P + [Vector(r.p(OUT[b][-1]))]; n = len(P); N = []
        for i in range(n): t = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); N.append(Vector((-t.y, t.x)))  # inland
        E = lambda i, d, z: (*(P[i] + N[i] * d), z)
        def strip(d0, z0, d1, z1, s): V = [E(i, d, z) for d, z in ((d0, z0), (d1, z1)) for i in range(n)]; m.add((V, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]), s, angle=30, solid=False)
        strip(-.7, -2.2, -.7, .30, wall_); strip(-.7, .30, 0, .30, wall_); strip(0, .16, 4.4, .16, pave); strip(4.4, .16, 6.8, .16, track); strip(6.8, .16, 8.0, .22, lawn); strip(8.0, .22, 8.1, -.2, wall_)
        if L == 2:
            strip(-.3, .3, -.3, 1.4, steel); [palm3(m, (*(P[i] + N[i] * 7.4), .2), 7.2 + (i % 5) * .3, i + 3, 2) for i in range(1, n - 1, 3)]; continue
        for h, rr in ((1.4, .05), (.62, .025), (1.0, .025)) if L == 0 else ((1.4, .06),):
            for i in range(n - 1): bar(m, E(i, -.35, h), E(i + 1, -.35, h), rr, steel, 3)
        k = 0
        for i in range(n - 1):
            a, c = P[i], P[i + 1]; ln = (c - a).length; t = (c - a) / ln; o = Vector((-t.y, t.x)); an = math.atan2(t.y, t.x)
            for j in range(3 if L == 0 else 1): q = a + t * ln * (j + .5) / (3 if L == 0 else 1) - o * .35; m.add(box((*q, .85), (.1, .06, 1.1), an), steel, solid=False)
            q = a + t * ln * .5
            if i % 2 == 0: palm3(m, (*(q + o * 7.4), .2), 7.2 + (i % 5) * .3, i + 3, 2 if L else 1)
            else:
                bar(m, (*(q + o * 4.6), .16), (*(q + o * 4.6), 6.2), .08, st(0x3d4447, .4, .5), 4 if L == 0 else 3); m.add(box((*(q + o * 4.0), 6.2), (.22, 1.5, .1), an), LITW, solid=False)
                if L == 0: m.add(box((*(q + o * 3.6 + t * 4), .5), (2.4, .6, .12), an), wood, solid=False); [m.add(box((*(q + o * 3.6 + t * (4 + e)), .3), (.12, .5, .34), an), steel, solid=False) for e in (-.9, .9)]
            if L == 0 and i % 2: m.add(box((*(q - o * .72), -.35), (3.2, .06, .1), an), LITW, solid=False)


# ---------------------------------------------------------------- Coca-Cola Arena: a pale drum whose rim climbs towards the entrance
def arena(m, L):
    r = Row('coca_cola_arena'); n = (120, 60, 28)[L]; skin_, glass, roof = st(0xc9cdd0, .38, .45, 36), st(0x3a454c, .12, .3, 37), st(0xd4d6d6, .55, .1); A = [2 * pi * i / n for i in range(n)]; top = lambda a: 33.5 + 4.5 * cos(a); foot = lambda a: 1.3 + 9.2 * math.exp(-((math.remainder(a, 2 * pi)) / .62) ** 2) + 3.4 * math.exp(-((math.remainder(a - 2.6, 2 * pi)) / .5) ** 2)
    prof = [(0, .962), (.10, .985), (.32, 1.0), (.62, 1.0), (.86, .985), (.965, .960), (1, .930)] if L < 2 else [(0, .975), (.4, 1.0), (.9, .98), (1, .93)]; X, Y = 69.0, 69.8; R = [[(X * k * cos(a), Y * k * sin(a), foot(a) + (top(a) - foot(a)) * t) for a in A] for t, k in prof]; u = [i * 2 * pi * 69.4 / n for i in range(n + 1)]
    V, F = loft(R, False, False); uv = [[(u[j], V[i * n + j][2]), (u[j + 1], V[i * n + (j + 1) % n][2]), (u[j + 1], V[(i + 1) * n + (j + 1) % n][2]), (u[j], V[(i + 1) * n + j][2])] for i in range(len(R) - 1) for j in range(n)]; m.add((V, F), skin_, angle=50, solid=False, uv=uv)
    G = [(X * .93 * cos(a), Y * .93 * sin(a)) for a in A]; skin(m, [at(G, .9), [(x, y, foot(a) + 1) for (x, y), a in zip(G, A)]], glass, angle=50); m.add(loft([[(x * 1.0, y, foot(a) + .1) for (x, y), a in zip(G, A)], R[0]], False, False), st(0xe6e8e8, .5), angle=60, solid=False)
    # roof: a shallow shell inside the rim with ribs, plant and catwalks
    K = (0, .25, .5, .75, 1) if L < 2 else (0, 1); Q = [[(X * .93 * (1 - .97 * t) * cos(a), Y * .93 * (1 - .97 * t) * sin(a), (top(a) - 1.2) * (1 - t) + 36.2 * t - .9 * (1 - t) * t) for a in A] for t in K]; m.add(loft([[(x * .985, y * .985, top(a) - 1.2) for (x, y), a in zip([(X * .93 * cos(a), Y * .93 * sin(a)) for a in A], A)][::1]] + Q[1:], False, True), roof, angle=50, solid=False); m.add(loft([R[-1], [(x * .985, y * .985, z) for x, y, z in R[-1]], [(x * .985, y * .985, z - 1.3) for x, y, z in R[-1]]], False, False), st(0xb7bcc0, .4, .5), angle=30, solid=False)
    terr = off(r.o('arena'), -1.2); st_ = st(0xc7c2b8, .85, 0, 12)
    for i in range(3 if L < 2 else 1): slab(m, off(terr, -.55 * i), .3 * i if L < 2 else 0, .3 * (i + 1) if L < 2 else .9, st_, False)
    if L == 2: return
    rz = lambda x, y: 36.2 - 2.0 * (math.hypot(x, y) / 64) + 4.0 * x / 69 * (math.hypot(x, y) / 64) - .2
    for i in range(24 if L == 0 else 12): a = 2 * pi * i / (24 if L == 0 else 12); m.add(loft([[(q * cos(a) - s * .25 * sin(a), q * sin(a) + s * .25 * cos(a), rz(q * cos(a), q * sin(a)) + h) for s, h in ((-1, 0), (1, 0), (1, .55), (-1, .55))] for q in (8, 34, 61)]), st(0xaeb4b7, .5, .4), angle=30, solid=False)
    for i in range(12): a = 2 * pi * (i + .5) / 12; x, y = 44 * cos(a), 44 * sin(a); m.add(box((x, y, rz(x, y) + .9), (7, 3.4, 1.8), a + pi / 2), st(0x9aa1a5, .6, .3), .08 if L == 0 else 0)
    m.add(lathe([(7.5, 35.6), (7.5, 36.9), (6.8, 37.2)], (32, 16)[L], (0, 0), False, True), st(0xb7bcc0, .4, .5), angle=30, solid=False)
    # main entrance: red portal, canopy, doors and the name
    red = st(0xc8102e, .35, .05); f = lambda a, k, z: (X * k * cos(a), Y * k * sin(a), z); aa = np.linspace(-.42, .42, (19, 9)[L])
    m.add(loft([[f(a, .925, 6.0), f(a, 1.10, 5.6), f(a, 1.10, 6.3), f(a, .925, 6.7)] for a in aa]), st(0xf1f1ef, .4), angle=40, solid=False); m.add(loft([[f(a, 1.102, 5.62), f(a, 1.102, 6.28)] for a in aa], False, False, False), red, angle=40, solid=False)
    for a in np.linspace(-.38, .38, 7): m.add(cyl(f(a, 1.07, .9), f(a, 1.07, 5.7), .28, n=(12, 6)[L]), st(0xf1f1ef, .4), angle=60, solid=False)
    text(m, 'COCA-COLA ARENA', 4.4, lambda x, y, o: (lambda a, z: f(a, .5 * (1.0 + .985) + .012 + o / 69 + .004 * 0, z))(x / 69.5, 14.5 + y), st(0xe01a2c, .4, 0, 11), .5)
    text(m, 'COCA-COLA ARENA', 1.15, lambda x, y, o: f(x / 75.9, 1.103 + o / 69, 6.5 + y), st(0xffffff, .4, 0, 11), .15)
    if L == 0:
        for i in range(9): a = -.36 + .09 * i; m.add(loft([[f(b, .934, z) for b in (a - .03, a + .03)] for z in (.9, 4.2)][::-1], False, False, False), st(0xb9c8ce, .06, .2, 37), solid=False)
        g = np.random.default_rng(4); P = terr; k = 0
        for p, nn, t, s in along(off(P, -3.5), 13): palm3(m, (*p, .85), float(g.uniform(6, 7.5)), k, 1) if k % 2 == 0 and p.x < 58 else (m.add(lathe([(1.2, .9), (1.35, 1.6), (1.15, 1.6)], 10, p, False, True), st(0xdad6cc, .8), solid=False), blob(m, (*p, 1.5), 1.1, .9, HEDGE, k, 7)); k += 1


# ---------------------------------------------------------------- Etihad Museum: a roof like a parchment on seven slanted pens
def etihad(m, L):
    r = Row('etihad_museum'); P = r.o('etihad'); xs = [p[0] for p in P]; ys = [p[1] for p in P]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); white, under, gold, glass = st(0xf1efe8, .5), st(0xe7e2d6, .6, 0, 17), st(0xb78a45, .3, .8), st(0x7f949c, .08, .3, 37)
    def z(p): u, v = (p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0); return 8.6 + 4.6 * abs(2 * u - 1) ** 2.2 * (.55 + .45 * (u if v > .5 else 1 - u)) + 1.6 * sin(pi * 2 * u) * (v - .5) + 1.8 * (2 * v - 1) ** 2
    Q = round_(P, (72, 36, 18)[L], 2); f = 13.5 / max(z(p) for p in Q); Z = lambda p, d=0: (p[0], p[1], z(p) * f + d); stp = (3.2, 6.5, 0)[L]
    plate(m, Q, [], lambda p: Z(p), white, stp); plate(m, off(Q, -.5), [], lambda p: Z(p, -.75), under, stp, True); m.add(loft([[Z(p, -.75) for p in off(Q, -.5)], [Z(p, -.35) for p in Q], [Z(p) for p in Q]], False, False), white, angle=40, solid=False)
    # glass hall below, set well back
    c = centre(P); W = off(Q, -9.5) if L < 2 else off(Q, -8); k = len(W); V = at(W, .5) + [Z(p, -.7) for p in W]; per = np.concatenate([[0], np.cumsum([math.dist(W[i], W[(i + 1) % k]) for i in range(k)])]); F = [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]; m.add((V, F), glass, angle=50, solid=False, uv=[[(per[i], .5), (per[i + 1], .5), (per[i + 1], V[k + (i + 1) % k][2]), (per[i], V[k + i][2])] for i in range(k)])
    slab(m, Q, 0, .5, st(0xe4dfd3, .7, 0, 12), False)
    if L < 2:
        for p, nn, t, s in along(W, 3.2 if L == 0 else 9.6): fin(m, p, nn, .5, Z(p)[2] - .8, .35, .1, ALU, 0, False)
    E5 = off(Q, -5.6); per_ = sum(math.dist(u, v) for u, v in zip(E5, E5[1:] + E5[:1]))
    for i, (b, nn, t, q) in enumerate(along(E5, per_ / 7, 6)[:7]):  # the pens lean, thick at the top and sharp at the foot
        d = Vector(rot((2.2, 0), i * 2.1 + .5)); a = b + d; zz = Z((a.x, a.y), -.6)[2]; j = (12, 8, 5)[L]; bar(m, (*b, .5), tuple(Vector((*b, .5)).lerp(Vector((a.x, a.y, zz)), .22)), .06, gold, j, .34); bar(m, tuple(Vector((*b, .5)).lerp(Vector((a.x, a.y, zz)), .22)), (a.x, a.y, zz), .34, gold, j, .52)
    if L == 2: return
    text(m, 'ETIHAD MUSEUM', 1.5, lambda x, y, o: (x + c[0] + 6, min(p[1] for p in W) - 2.0 - o, 1.0 + y), gold, .3); m.add(box((c[0] + 6, min(p[1] for p in W) - 1.7, .75), (20, .9, .5)), st(0xe4dfd3, .7, 0, 12), .05)
    if L == 0:
        for i in range(-4, 5): m.add(box((c[0] + i * 1.7 - 14, min(p[1] for p in W) + .35, 2.0), (1.6, .08, 3.0)), st(0xaec2ca, .05, .2, 37), solid=False)
        for i, (p, nn, t, s) in enumerate(along(off(Q, -2.2), 5)): m.add(box((*p, .53), (.5, .12, .06), math.atan2(t.y, t.x)), LITE, solid=False)


# ---------------------------------------------------------------- Union House of 1971 with the guest house, its garden and the tall flag. The cloth is in downtown.ts
def union_house(m, L):
    r = Row('union_house'); n = (72, 36, 18)[L]; C = r.p((-3149.8, -472.8)); white, glass, stone = st(0xf0eee6, .6), st(0x7e949c, .08, .3, 37), st(0xe2ddd1, .7, 0, 12); ring_ = lambda R: ell(R, R, n, C)
    slab(m, ring_(15.2), 0, .55, stone, False); skin(m, [at(ring_(10.4), .55), at(ring_(10.4), 4.6)], glass, angle=50); m.add(loft([at(ring_(10.3), 4.5), at(ring_(14.6), 4.5), at(ring_(14.9), 4.75), at(ring_(14.9), 5.35), at(ring_(14.3), 5.35), at(ring_(14.3), 5.0)], False, True), white, angle=30, solid=False)
    skin(m, [at(ring_(8.0), 5.0), at(ring_(8.0), 6.9)], st(0xb8c6cb, .1, .2, 7), angle=50); m.add(loft([at(ring_(8.0), 6.8), at(ring_(8.9), 6.8), at(ring_(8.9), 7.25), at(ring_(5), 7.7)], False, True), white, angle=30, solid=False)
    k = (28, 14, 0)[L]
    for i in range(k): a = 2 * pi * i / k; p = (C[0] + 13.8 * cos(a), C[1] + 13.8 * sin(a)); m.add(box((*p, 2.55), (.42, .22, 4.0), a), white, solid=False); L == 0 and m.add(box((C[0] + 14.95 * cos(a + .11), C[1] + 14.95 * sin(a + .11), 5.05), (.1, 1.5, .32), a + .11), gold_ := st(0xb78a45, .4, .6), solid=False)
    G = off(r.o('guest'), -.3); shell(m, G, 0, 4.3, st(0xeeeae0, .7, 0, 21), st(0xcfc9bc, .9)); ledge(m, G, 4.0, .55, .7 if L < 2 else .3, white)
    # flag pole: 123 m of steel, tapering, on a round terrace
    F = r.p(FLAG); H = r.H; j = (20, 12, 6)[L]; pole = st(0xe9ebea, .35, .35); m.add(lathe([(7.5, 0), (7.5, .45), (6.9, .45), (6.9, .9), (0.1, .9)], (40, 20, 8)[L], F, False, False), stone, angle=30, solid=False); prof = [(1.35, .9), (1.35, 2.2), (1.05, 2.6), (.95, 40), (.72, 80), (.45, H - 3)]; m.add(lathe(prof + [(.45, H - 2.9), (.05, H - 2.6)], j, F, False, True), pole, angle=50, solid=False); m.add(lathe([(.05, H - 2.8), (.75, H - 2.1), (1.0, H - 1.2), (.7, H - .35), (.05, H)], j, F), st(0xc79a3e, .25, .9), angle=60, solid=False)
    if L == 0:
        for i in range(8): a = 2 * pi * i / 8; m.add(lathe([(.35, .9), (.35, 1.4), (.28, 1.45)], 8, (F[0] + 5.6 * cos(a), F[1] + 5.6 * sin(a)), False, True), LITW, solid=False)
        for i in range(7):  # seven emirates, seven small poles
            a = 2.2 + i * .16; p = (C[0] + 21 * cos(a), C[1] + 21 * sin(a)); bar(m, (*p, 0), (*p, 9), .07, pole, 6); m.add(([(p[0], p[1], 8.8), (p[0] + 1.3, p[1] + .5, 8.6), (p[0] + 2.4, p[1] + .1, 8.7), (p[0] + 2.4, p[1] + .1, 7.3), (p[0] + 1.3, p[1] + .5, 7.2), (p[0], p[1], 7.4)], [(0, 1, 4, 5), (1, 2, 3, 4), (5, 4, 1, 0), (4, 3, 2, 1)]), st(0xb3202c, .8), solid=False)
FLAG = (-3172.0, -446.0)


# ---------------------------------------------------------------- The Green Planet: folded grey cube, one glass side, the tree in its cylinder
def green_planet(m, L):
    r = Row('green_planet'); P = r.o('green'); H = r.H; P = [Vector(p) for p in P]; con, glass, leaf = st(0xb9bcb8, .7, 0, 0), st(0x8fae9f, .07, .2, 32), st(0x4d7a35, .9)
    k0 = min(range(4), key=lambda i: ((P[i] + P[(i + 1) % 4]) / 2).y); g = np.random.default_rng(11); tone = [st(c, .65, .1) for c in (0xa9ada9, 0xbabeb9, 0x969b97, 0xc9ccc6)]
    for e in range(4):
        a, b = P[e], P[(e + 1) % 4]; d = (b - a); l = d.length; d = d.normalized(); nn = Vector((d.y, -d.x))
        if e == k0:  # glass side: tall panes on tension rods, set back in a frame
            f = lambda x, z, o=0: (*(a + d * x + nn * o), z)
            m.add(([f(2, 1, -1.6), f(l - 2, 1, -1.6), f(l - 2, H - 3, -1.6), f(2, H - 3, -1.6)], [(0, 1, 2, 3)]), st(0x9fc2ae, .05, .15, 7), solid=False); [m.add(([f(x0, z0, 0), f(x1, z0_, 0), f(x1i, z0i_, -1.6), f(x0i, z0i, -1.6)], [(0, 1, 2, 3)]), tone[1], solid=False) for x0, z0, x1, z0_, x1i, z0i_, x0i, z0i in ((0, 0, l, 0, l - 2, 1, 2, 1), (l, 0, l, H, l - 2, H - 3, l - 2, 1), (l, H, 0, H, 2, H - 3, l - 2, H - 3), (0, H, 0, 0, 2, 1, 2, H - 3)) for x1i, x0i in (((x1i, x0i) if not (x0 == l and x1 == 0) else (2, l - 2)),)]
            if L < 2:
                for i in range(1, 12): x = 2 + (l - 4) * i / 12; m.add(box((*(a + d * x + nn * -1.45), H / 2 - 1), (.12 if L == 0 else .25, .3, H - 4), math.atan2(d.y, d.x)), ALU, solid=False)
                for z in np.arange(4.5, H - 4, 3.6): bar(m, f(2, float(z), -1.45), f(l - 2, float(z), -1.45), .07, ALU, 4)
                text(m, 'THE GREEN PLANET', 2.0, lambda x, y, o: f(l / 2 + x, 1.7 + y + H - 5.6, .1 + o), st(0x63d23a, .4, 0, 11), .25)
            continue
        nx, nz = (5, 5) if L == 0 else (4, 4) if L == 1 else (2, 2); q = {}  # folded paper: a grid of points pushed in and out
        for i in range(nx + 1):
            for j in range(nz + 1): edge = i in (0, nx) or j in (0, nz); x = l * i / nx + (0 if edge else float(g.uniform(-1.8, 1.8))); z = H * j / nz + (0 if edge else float(g.uniform(-1.4, 1.4))); o = 0 if edge else (-1.7 if (i + j) % 2 else .6) + float(g.uniform(-.3, .3)); q[i, j] = (*(a + d * x + nn * o), z)
        for i in range(nx):
            for j in range(nz):
                A, B, C, D = q[i, j], q[i + 1, j], q[i + 1, j + 1], q[i, j + 1]; T = ((A, B, C), (A, C, D)) if (i + j) % 2 else ((A, B, D), (B, C, D))
                for h, t in enumerate(T): m.add((list(t), [(0, 1, 2)]), tone[int(g.integers(0, 4))], solid=False)
    m.add((at([tuple(p) for p in P], H - .8), [(0, 1, 2, 3)]), st(0xb4b2aa, .9), solid=False); ring(m, [tuple(p) for p in P], H - .8, .5, .8, tone[1]); c = centre(P); n = (32, 16, 8)[L]
    m.add(lathe([(11.5, H - .8), (11.5, H - .2), (4, H + .4), (.1, H + .6)], n, c, False, True), st(0xa9c9b8, .08, .2, 79 if 0 else 7), angle=40, solid=False)
    if L < 2:
        a, b = P[k0], P[(k0 + 1) % 4]; d = (b - a).normalized(); inn = Vector((-d.y, d.x)); mid_ = (a + b) / 2
        m.add(box((*(mid_ - inn * 4.5), 4.4), (12, 9.5, .4), math.atan2(d.y, d.x)), st(0x5c9a34, .5), .08 if L == 0 else 0); [m.add(cyl((*(mid_ - inn * 8.4 + d * x), 0), (*(mid_ - inn * 8.4 + d * x), 4.2), .16, n=8), ALU, solid=False) for x in (-5, 5)]
        for i in range(16 if L == 0 else 6): ang = i * 2.4; q = mid_ - inn * 1.9 + d * float(g.uniform(-10, 10)); blob(m, (*q, .1), float(g.uniform(.6, 1.1)), float(g.uniform(1, 2.2)), leaf, i, 7)


# ---------------------------------------------------------------- Zabeel Park
def zabeel_gate(m, L):
    """Two leaves of white steel over the way in, ticket desks, turnstiles, flower beds."""
    white, glass, stone = st(0xeceeec, .4, .2), st(0x9fb6b9, .08, .2, 37), st(0xd2c6ae, .8, 0, 34); n = (20, 10, 5)[L]
    for s in (-1, 1):
        R = [];
        for i in range(n + 1): t = i / n; x = -19 + 38 * t; z = 4.6 + 4.4 * sin(pi * (.12 + .8 * (t if s > 0 else 1 - t))) ** 1.2; w = 1.2 + 5.2 * sin(pi * t) ** .7; y = s * 2.0; R.append([(x, y - w * .7, z - .5), (x, y, z), (x, y + w * .7, z - .5), (x, y + w * .7, z - .72), (x, y, z - .3), (x, y - w * .7, z - .72)][::-1])
        m.add(loft(R), white, angle=50, solid=False)
        for x in (-13, -4.5, 4.5, 13): t = (x + 19) / 38; z = 4.6 + 4.4 * sin(pi * (.12 + .8 * (t if s > 0 else 1 - t))) ** 1.2; bar(m, (x, s * 2.0, 0), (x, s * 2.0, z - .3), .2, white, (12, 6, 4)[L])
        m.add(box((s * 14, 0, 1.55), (6.5, 4.6, 3.1)), stone, .06 if L == 0 else 0); m.add(box((s * 14, 0, 1.75), (5.2, 4.75, 1.5)), glass, solid=False)
    if L == 2: return
    for x in (-8, -6, -4, -2, 0, 2, 4, 6, 8): m.add(box((x, 0, .55), (.35, 1.6, 1.1)), ALU, .04 if L == 0 else 0); L == 0 and bar(m, (x + .2, 0, .85), (x + 1.1, 0, .85), .04, ALU, 6)
    text(m, 'ZABEEL PARK', 1.25, lambda x, y, o: (x, -4.4 - o, 4.0 + y), st(0x3f8f45, .4, 0, 11), .2); bar(m, (-6.2, -4.35, 3.9), (6.2, -4.35, 3.9), .09, white, 6); [bar(m, (x, -4.35, 0), (x, -4.35, 4), .1, white, 6) for x in (-6, 6)]
    for s in (-1, 1):
        for i in range(6): blob(m, (s * (18.6 + i * .2), -4 + i * 1.7, 0), 1.0, 1.1, HEDGE if i % 2 else st(0xb03a5e, .9), i + 9 + s, 8)
        if L == 0: palm3(m, (s * 20.5, -4.5, 0), 7, 3 + s, 0); palm3(m, (s * 21, 4.5, 0), 6.4, 7 + s, 0)

def zabeel_stargate(m, L):
    """A space ship that landed in the park: a low gear shaped terrace and five planets on top."""
    r = Row('zabeel_stargate'); P = off(r.o('star'), -.5); n = (40, 20, 9)[L]; hull, green, deck = st(0xb9bdbb, .5, .3, 12), st(0x6d8a4c, .95), st(0xcfc8b8, .8, 0, 12)
    shell(m, P, 0, 3.4, st(0x99a3a5, .3, .4, 37)); m.add((at(P, 3.4), [tuple(range(len(P)))]), deck, solid=False); L < 2 and ledge(m, P, 2.9, 1.1, .5, hull)
    if L < 2: rail(m, at(off(P, -1.2) + off(P, -1.2)[:1], 3.4), 1.1, ALU, L, 4 if L == 0 else 20)
    c = r.p((-10.4, -1180.2))
    def ball(q, R, z, s, sq=1.0, k=10): m.add(lathe([(max(.03, R * cos(t)), z + R * sq * sin(t)) for t in np.linspace(-.35, pi / 2, (k, 6, 4)[L])], n, q), s, angle=60, solid=False); m.add(lathe([(R * 1.12, 3.4), (R * 1.12, 4.5), (R * .97, 4.7)], n, q, False, False), hull, angle=30, solid=False)
    D = [r.p(q) for q in ((-29.7, -1122.0), (36.1, -1148.4), (32.4, -1219.9), (-37.1, -1237.1), (-75.9, -1175.3))]; rad = (16, 13, 17.5, 16, 21)
    ball(D[0], rad[0], 5, st(0xb4552d, .7)); ball(D[1], rad[1], 5, st(0xb9b7ae, .8)); ball(D[2], rad[2], 5, st(0x2f6fa8, .35)); ball(D[3], rad[3], 5, st(0xd5b27a, .6))
    g = np.random.default_rng(5)
    if L < 2:
        for i in range(9): a, e = float(g.uniform(0, 6.3)), float(g.uniform(.1, 1.1)); q = rad[2] * 1.004; w = float(g.uniform(.18, .4)); m.add(([(D[2][0] + q * cos(e + w * sin(t) * .7) * cos(a + w * cos(t) * (1 + .3 * sin(3 * t))), D[2][1] + q * cos(e + w * sin(t) * .7) * sin(a + w * cos(t) * (1 + .3 * sin(3 * t))), 5 + q * sin(e + w * sin(t) * .7)) for t in np.linspace(0, 2 * pi, 12, endpoint=False)], [tuple(range(12))]), st(0x5d8a45, .8), angle=60, solid=False)
        for i in range(14): a, e = float(g.uniform(0, 6.3)), float(g.uniform(.15, 1.2)); q = rad[1]; o = Vector((cos(e) * cos(a), cos(e) * sin(a), sin(e))); u = o.cross(Vector((0, 0, 1))).normalized(); v = o.cross(u); w = float(g.uniform(.5, 1.7)); ctr = Vector((*D[1], 5)) + o * (q + .02); m.add(([tuple(ctr + u * w * cos(t) + v * w * sin(t)) for t in np.linspace(0, 2 * pi, 10, endpoint=False)][::-1], [tuple(range(10))]), st(0x85847c, .95), solid=False)
    R = lambda k0, k1, z0, z1, s: m.add(loft([[(D[3][0] + rad[3] * k * cos(t), D[3][1] + rad[3] * k * sin(t), 9.5 + z + rad[3] * k * .16 * cos(t)) for t in np.linspace(0, 2 * pi, n * 2, endpoint=False)] for k, z in ((k0, z0), (k1, z0), (k1, z1), (k0, z1), (k0, z0))], False, False), s, angle=40, solid=False); R(1.18, 1.36, 0, .35, st(0xe0c795, .5)); L < 2 and R(1.40, 1.50, 0, .3, st(0xb99a63, .5))
    m.add(lathe([(rad[4] * .55, 3.4), (rad[4] * .62, 6.5), (rad[4] * 1.0, 9.2), (rad[4] * 1.04, 10.0), (rad[4] * .98, 10.8), (rad[4] * .5, 13.6), (rad[4] * .46, 14.0)], n * 2 if L == 0 else n, D[4], False, False), st(0xc5cacc, .25, .8), angle=30, solid=False); m.add(lathe([(rad[4] * .46 * cos(t), 14 + 7.0 * sin(t)) for t in np.linspace(0, pi / 2 * .99, (8, 5, 3)[L])], n, D[4], False, True), st(0x7fc6b8, .1, .2, 7), angle=60, solid=False)
    if L < 2:
        for i in range(16): a = 2 * pi * i / 16; m.add(box((D[4][0] + rad[4] * 1.045 * cos(a), D[4][1] + rad[4] * 1.045 * sin(a), 10), (.3, 1.6, .5), a), st(0x63f0c0, .4, 0, 11), solid=False)
    k = 4; m.add(([(c[0] + 15 * cos(a), c[1] + 15 * sin(a), 3.4) for a in (.4, .4 + pi / 2, .4 + pi, .4 + 1.5 * pi)] + [(c[0], c[1], 17)], [(i, (i + 1) % 4, 4) for i in range(4)]), st(0xa9c3ca, .08, .3, 7), angle=20, solid=False)
    if L == 0:
        for i, (p, nn, t, s) in enumerate(along(off(P, -4), 11)): blob(m, (*p, 3.4), 1.4, 1.5, HEDGE, i, 8) if i % 3 else tree(m, (*p, 3.4), 5.5, 2.4, i, 0)

def zabeel_lake(m, L):
    """The amphitheatre at the pond: curved steps, a stage under a sail roof, trees."""
    r = Row('zabeel_lake'); stone, white, wood = st(0xd8ccb4, .8, 0, 34), st(0xf0eee6, .6), st(0x8a6a48, .8); n = (28, 14, 7)[L]
    for name, s in (('ff44', 1), ('b2889', 1)):
        P = r.o(name); shell(m, P, 0, 4.2, stone, st(0xc9bfa8, .9), angle=30); ledge(m, P, 3.9, .5, .7 if L < 2 else .3, white)
        if L < 2:
            for p, nn, t, q in along(P, 4.4 if L == 0 else 9): fin(m, p, nn, 0, 3.9, .3, .5, white, 0, False)
    pond = [r.p(q) for q in OUT['pond1']], [r.p(q) for q in OUT['pond2']]
    for P in pond:
        P = ccw(P); slab(m, P, -.2, .12, st(0x2f8a94, .05, .1), False); ring(m, off(P, .55), 0, .55, .38, white)
    c = r.p((-168, -942)); g = np.random.default_rng(8)
    m.add(loft([[(c[0] + x, c[1] + y * w, z) for y in np.linspace(-1, 1, 9 if L == 0 else 5)] for x, w, z in ((-11, 1.5, 8.6), (-5, 6.5, 6.9), (0, 8.4, 6.2), (5, 6.5, 6.9), (11, 1.5, 8.6))], False, False, False), white, angle=70, solid=False); m.add(loft([[(c[0] + x, c[1] + y * w, z - .08) for y in np.linspace(-1, 1, 9 if L == 0 else 5)][::-1] for x, w, z in ((-11, 1.5, 8.6), (-5, 6.5, 6.9), (0, 8.4, 6.2), (5, 6.5, 6.9), (11, 1.5, 8.6))], False, False, False), white, angle=70, solid=False)
    for x in (-10.6, 10.6): bar(m, (c[0] + x * 1.1, c[1], 0), (c[0] + x, c[1], 8.7), .16, ALU, 6)
    slab(m, ell(7, 5, n, c), 0, .7, wood, False)
    if L == 0:
        for i in range(26): a = float(g.uniform(0, 6.28)); q = float(g.uniform(34, 47)); (palm3 if i % 3 == 0 else tree)(m, (c[0] + q * cos(a), c[1] + q * .62 * sin(a), 0), float(g.uniform(6, 8)), *((i, 0) if i % 3 == 0 else (2.3, i, 0)))


# ---------------------------------------------------------------- Dubai Mall: body and roofs, then three rows with the fronts to the lake, to Financial Centre Road and at Fashion Avenue
TAN, TANL, TAND, GOLD = st(0xcbb089, .8, 0, 34), st(0xdac49f, .8, 0, 34), st(0xb0926a, .8, 0, 34), st(0xd9bd86, .35, .55)
def fit(P):  # circle through points
    A = np.array([[p[0], p[1], 1] for p in P]); b = np.array([-(p[0] ** 2 + p[1] ** 2) for p in P]); q = np.linalg.lstsq(A, b, rcond=None)[0]; c = (-q[0] / 2, -q[1] / 2); return (float(c[0]), float(c[1])), float(math.sqrt(c[0] ** 2 + c[1] ** 2 - q[2]))
def band(m, P, z0, z1, d0, d1, style, u0=0.0, angle=35):
    """Open strip along a wall, d0 and d1 metres in front of it at the bottom and top."""
    n = len(P); N = []
    for i in range(n):
        a, b = Vector(P[max(0, i - 1)]), Vector(P[min(n - 1, i + 1)]); t = (b - a).normalized(); N.append(Vector((t.y, -t.x)))
    V = [(*(Vector(P[i]) + N[i] * d), z) for d, z in ((d0, z0), (d1, z1)) for i in range(n)]; per = [u0]
    for a, b in zip(P, P[1:]): per.append(per[-1] + math.dist(a, b))
    F = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]; m.add((V, F), style, angle=angle, solid=False, uv=[[(per[i], z0), (per[i + 1], z0), (per[i + 1], z1), (per[i], z1)] for i in range(n - 1)])
def shelf(m, P, z, h, d0, d1, style):
    """Ledge or canopy along an open wall."""
    band(m, P, z, z, d0, d1, style) if 0 else None; n = len(P); N = []
    for i in range(n): a, b = Vector(P[max(0, i - 1)]), Vector(P[min(n - 1, i + 1)]); t = (b - a).normalized(); N.append(Vector((t.y, -t.x)))
    m.add(loft([[(*(Vector(P[i]) + N[i] * d), zz) for d, zz in ((d0, z), (d1, z), (d1, z + h), (d0, z + h))] for i in range(n)]), style, angle=30, solid=False)
def arcpts(c, R, a0, a1, n): return [(c[0] + R * cos(a0 + (a1 - a0) * i / n), c[1] + R * sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
def resample(P, step):
    d = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(P, P[1:])])]); n = max(1, round(d[-1] / step)); X, Y = np.array(P).T; s = np.linspace(0, d[-1], n + 1); return list(zip(np.interp(s, d, X).tolist(), np.interp(s, d, Y).tolist()))

def dubai_mall(m, L):
    r = Row('dubai_mall'); P = r.o('mall'); roof, grey, glass = st(0xb3b3ae, .85), st(0xc6c9c8, .5, .25), st(0x8fa5ad, .1, .3, 7); T = 22.0
    K = P if L == 0 else [p for i, p in enumerate(P) if i % (4 if L == 1 else 5) == 0 or math.dist(p, P[i - 1]) > (18 if L == 1 else 24)]
    shell(m, K, 0, T, TAN, roof, angle=28)
    for name, h in (('mall84', 27), ('mall394', 26), ('d0a8', 25), ('china', 14)): Q = r.o(name); shell(m, Q, 0 if name != 'mall394' else T, h, TANL, roof, angle=28); L < 2 and ring(m, Q, h, .9, .5, TAND)
    if L < 2:
        ledge(m, K, 5.6, .7, .5, TANL); L == 0 and ledge(m, K, 12.8, .4, .3, TANL); ring(m, K, T, 1.1, .6, TAND)
        for i, (p, nn, t, s) in enumerate(along(K, 5.2 if L == 0 else 26, 1)): fin(m, p, nn, 13.2 if i % 4 else 6.3, T, .45, .5 if L == 0 else 1.2, TANL, 0, False)
    c = r.p
    # round roofs over the halls
    for (x, y), R, h in (((-2445, -5325), 30, 27.5), ((-2242, -5425), 37, 29.5), ((-2100, -5512), 30, 27), ((-1962, -5582), 34, 26), ((-2072, -5148), 43, 27), ((-2300, -5215), 24, 25), ((-1776, -5256), 28, 27)):
        q = c((x, y)); n = (40, 16, 9)[L]; g = ([(R, T - .5), (R, h - 1.2), (R * .97, h - .4), (R * .8, h), (R * .78, h - .35)] if L < 2 else [(R, T - .5), (R, h - .8)]) + ([(R * .55, h + .5), (R * .53, h + .15)] if L < 2 else []) + ([(R * .3, h + 1.0), (R * .28, h + 1.8)] if L < 2 else []) + [(.1, h + 2.2)]; m.add(lathe(g, n, q, False, True), grey, angle=28, solid=False)
        if L == 0: [bar(m, (q[0] + R * .3 * cos(a), q[1] + R * .3 * sin(a), h + .9), (q[0] + R * .95 * cos(a), q[1] + R * .95 * sin(a), h - .25), .16, st(0x9aa0a1, .5, .4), 3) for a in np.linspace(0, 2 * pi, 24, endpoint=False).tolist()]
    # ribbed glass vaults that follow the lake
    def vault(path, w, h, z=T, step=6.0):
        Q = resample([c(p) for p in path], step if L == 0 else step * 3 if L == 1 else step * 5); j = (8, 5, 3)[L]; N = len(Q); R = []
        for i in range(N): t = (Vector(Q[min(i + 1, N - 1)]) - Vector(Q[max(i - 1, 0)])).normalized(); o = Vector((-t.y, t.x)); R.append([(*(Vector(Q[i]) + o * w * cos(pi * k / j)), z + h * sin(pi * k / j)) for k in range(j + 1)])
        m.add(loft(R, True, True, False), glass if L < 2 else st(0x9fabaf, .3, .3), angle=60, solid=False)
        if L < 2:
            for q in R if L == 0 else (): m.add(loft([[(*Vector(v).lerp(Vector((*centre([q[0][:2], q[-1][:2]]), z)), 0)[:2], v[2] + d) for v in q] for d in (.05, .7)], False, False, False), grey, solid=False); 
            for q0, q1 in zip(R[::1], R[1:]): m.add(loft([[tuple(Vector(v0).lerp(Vector(v1), k) + Vector((0, 0, .45))) for v0, v1 in zip(q0, q1)] for k in (.0, .42)][::-1], False, False, False), grey, angle=60, solid=False)
    vault([(-2428, -5262), (-2380, -5268), (-2335, -5290), (-2298, -5330), (-2276, -5378)], 12, 5.5); vault([(-2205, -5404), (-2165, -5430), (-2125, -5452), (-2092, -5478)], 12, 5.5); vault([(-2075, -5490), (-2030, -5525), (-1990, -5548)], 10, 4.5)
    vault([(-2262, -5200), (-2170, -5255), (-2115, -5290)], 13, 5, step=8); vault([(-2072, -5190), (-2085, -5255)], 12, 5, step=8)
    # four waves of metal over the big hall behind Financial Centre Road
    a = c((-2035, -5192)); b = c((-1835, -5310)); U = (Vector(b) - Vector(a)); Ln = U.length; U = U.normalized(); O = Vector((U.y, -U.x)); k = (48, 20, 12)[L]
    if O.dot(Vector(c((-2000, -5400))) - Vector(a)) < 0: O = -O
    zz = lambda s: T + 3.5 + 8.0 * abs(sin(pi * 4 * s)) ** .8; S = [i / k for i in range(k + 1)]; R = [[(*(Vector(a) + U * Ln * s + O * w), zz(s) * (1 if 0 < e < 4 else 1) - (2.2 if e in (0, 4) else 0)) for s in S] for e, w in enumerate((0, 6, 32, 58, 64))]; m.add(loft(R[::-1], False, False, False), st(0xd2d5d4, .4, .4), angle=50, solid=False)
    for q in (R[0], R[-1]): f = [(x, y, T) for x, y, z in q]; m.add(loft([f, q] if q is R[0] else [q, f], False, False, False), TANL, solid=False)
    # square hall with an eight sided light, field of round lights
    q = Vector(c((-2150, -5345))); an = 0.0; X = lambda x, y: tuple(q + Vector((x, y)))
    H = [X(37, 37), X(-37, 37), X(-37, -37), X(37, -37)]; O8 = [X(13 * cos(pi / 8 + i * pi / 4), 13 * sin(pi / 8 + i * pi / 4)) for i in range(8)]; shell(m, ccw(H), T, T + 4, TANL); plate(m, H, [O8] if L < 2 else [], lambda p: (*p, T + 4), roof); L < 2 and m.add((at(O8, T + 3.4), [tuple(range(8))]), glass, solid=False)
    if L < 2:
        for i in range(6):
            for j in range(4): u = X(66 + i * 9.5 + (4.7 if j % 2 else 0), -20 + j * 11); m.add(lathe([(3.1, T), (3.1, T + 1.2), (.05, T + 2.2)], (14, 5)[L], u, False, True), glass, angle=50, solid=False)
        g = np.random.default_rng(2); inner = off(K, -16); d = 0
        for _ in range(900):
            if d >= (110 if L == 0 else 24): break
            p = (float(g.uniform(-330, 330)), float(g.uniform(-260, 260)))
            if not inside(p, inner) or any(math.dist(p, c(e)) < f for e, f in (((-2445, -5325), 38), ((-2242, -5425), 45), ((-2100, -5512), 38), ((-1962, -5582), 40), ((-2072, -5148), 50), ((-2300, -5215), 32), ((-2150, -5345), 56), ((-1935, -5275), 125), ((-2095, -5340), 60), ((-2360, -5285), 60), ((-2150, -5440), 60), ((-2190, -5240), 60), ((-1930, -5367), 70))): continue
            l, w, h = float(g.uniform(5, 14)), float(g.uniform(3, 7)), float(g.uniform(1.6, 3.4)); m.add(box((*p, T + h / 2), (l, w, h)), st((0x9ea3a4, 0xb9bab5, 0x8b9193)[d % 3], .6, .25), solid=False); d += 1
    # south doors by the roundabout: canopy, glass drum and the names of what is inside
    if L < 2:
        W = P[228:244]; band(m, W, .3, 12, .35, .35, st(0x9db2ba, .08, .2, 37)); shelf(m, W, 5.8, .5, .3, 5.5, WHITE_); shelf(m, W, 12, .8, 0, 1.6, grey); W = P[246:259]; band(m, W, 6, 17, .4, .4, st(0x9db2ba, .08, .2, 7)); shelf(m, W, 17, .8, 0, 1.6, grey); band(m, W, .3, 5, .3, .3, st(0x9db2ba, .08, .2, 37))
        for nm, i0, i1, z in (('KIDZANIA', 246, 253, 18.4), ('REEL CINEMAS', 253, 259, 18.4)):
            Q = resample(P[i0:i1], .5); t_ = Q[len(Q) // 2]; k = len(Q) // 2
            def f(x, y, o): v = k + x / .5; i = max(0, min(len(Q) - 2, int(v))); a, b = Vector(Q[i]), Vector(Q[i + 1]); t = (b - a).normalized(); return (*(a + (b - a) * (v - i) + Vector((t.y, -t.x)) * (.4 + o)), z + y)
            text(m, nm, 1.9, f, st(0xd3232f if 'K' == nm[0] else 0xf4f1ea, .4, 0, 11), .2)

def signon(m, s_, size, P, mid_, z, d, style):
    """Letters along a curved front, `mid_` metres from its start."""
    D = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(P, P[1:])])])
    def f(x, y, o): v = mid_ + x; i = int(max(0, min(len(P) - 2, np.searchsorted(D, v) - 1))); a, b = Vector(P[i]), Vector(P[i + 1]); t = (b - a).normalized(); return (*(a + t * (v - float(D[i])) + Vector((t.y, -t.x)) * (d + o)), z + y)
    text(m, s_, size, f, style, .22)
def colonnade(m, P, h, d, step, L, style=TANL, cafe=True, seed=0):
    """Two metres deep piers with a shop front behind, a canopy, tables and umbrellas."""
    Q = resample(P, 3); band(m, Q, .25, h - .3, .25, .25, st(0x6f5b46, .3, .1, 37)); shelf(m, Q, h, .9, 0, d + .5, style); shelf(m, Q, h - .14, .12, d - .2, d + .1, LITE)
    for i, (p, nn, t, s) in enumerate(along(Q, step if L == 0 else step * 2, step / 2, False)):
        m.add(box((*(p + nn * (d - .5)), h / 2), (.9, .9, h), math.atan2(t.y, t.x)), style, .05 if L == 0 else 0)
        if cafe and L == 0:
            c = p + nn * (d + 2.2) + t * step * .5; bar(m, (*c, 0), (*c, 2.7), .04, DARKG, 4); m.add(([(c.x + 1.7 * cos(a), c.y + 1.7 * sin(a), 2.35) for a in np.arange(4) * pi / 2 + .3] + [(c.x, c.y, 2.95)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)]), st((0xf0e9da, 0xe8dcc2, 0xa9322e)[(i + seed) % 3], .85), solid=False); m.add(cyl((*c, .7), (*c, .76), .5, n=8), st(0x7a5b3c, .6), solid=False); [m.add(box((c.x + .95 * cos(a), c.y + .95 * sin(a), .42), (.5, .5, .8), a), st(0x4a3a2c, .8), solid=False) for a in (.6, 2.7, 4.4)]

def mall_lake(m, L):
    r = Row('mall_lake'); P = r.o('mall'); grey, dgrey, glass, metal = st(0xc3c5c3, .4, .5), st(0x5d666b, .4, .5), st(0x9ab0b8, .08, .3, 15), st(0xb9bcbb, .35, .65, 12); k = (1, 1, 3)[L]
    # west drum with the large framed window
    W = P[141:155]; ca, Ra = fit(W); a0, a1 = [math.atan2(p[1] - ca[1], p[0] - ca[0]) for p in (W[0], W[-1])]; a1 += 2 * pi if a1 < a0 else 0; n = (36, 14, 8)[L]; A = arcpts(ca, Ra + .3, a0, a1, n)
    band(m, A, 0, 27, 0, 0, TAN); shelf(m, A, 26.4, 1.4, -.6, .5, metal)
    if L < 2:
        [fin(m, p, nn, 8.5, 26, .35, .35, TANL, 0, False) for p, nn, t, s in along(A, 1.9 if L == 0 else 8, .5, False)]; f0, f1 = a0 + (a1 - a0) * .24, a0 + (a1 - a0) * .72; B = arcpts(ca, Ra + 1.1, f0, f1, n); band(m, B, 11.5, 22.5, 0, 0, glass)
        for z, h in ((10.4, 1.2), (22.5, 1.3)): shelf(m, B, z, h, -1, 1.0, grey)
        for a in (f0, f1): m.add(box((ca[0] + (Ra + 1.1) * cos(a), ca[1] + (Ra + 1.1) * sin(a), 17.1), (2.2, 1.3, 14.6), a), grey, .05)
        shelf(m, B, 14.9, .3, .1, .5, grey); shelf(m, B, 18.6, .3, .1, .5, grey); colonnade(m, arcpts(ca, Ra + .3, a0, a1, 24), 7.6, 3.4, 5.4, L)
    # quiet bay between the drums
    if L < 2: W = resample(P[155:172], 4); band(m, W, 8, 19, .35, .35, glass); shelf(m, W, 19, .7, 0, 1.4, metal); shelf(m, W, 13.4, .4, .3, 1.7, WHITE_); colonnade(m, W, 7.0, 3.2, 6.2, L, seed=1)
    # gallery: two storeys of piers, a row of lit pictures, ribs above
    W = resample(P[173:186], 4 if L < 2 else 12); band(m, W, 0, 25.5, .3, .3, TAN); shelf(m, W, 25.2, .9, -.8, .7, TAND); shelf(m, W, 13.6, 1.0, .3, 2.4 if L < 2 else 1.4, TANL)
    ln = sum(math.dist(a, b) for a, b in zip(W, W[1:]))
    for i, (p, nn, t, s) in enumerate(along(W, ln / 9, ln / 18, False)):
        an = math.atan2(t.y, t.x); q = p + nn * .75; m.add(box((*q, 19.4), (5.6 if L < 2 else 9, .7, 7.6), an), st(0x3a3f42, .4, .4), .04 if L == 0 else 0, solid=False)
        o = p + nn * 1.14; h = t * 2.45; V = [(*(o - h), 16.0), (*(o + h), 16.0), (*(o + h), 22.8), (*(o - h), 22.8)]; u = i * 9.0 + .8; m.add((V, [(0, 1, 2, 3)]), st(0xd8b48a, .4, 0, 38), solid=False, uv=[[(u, 16), (u + 7.4, 16), (u + 7.4, 22.8), (u, 22.8)]])
        if L < 2: m.add(box((*(p + nn * .5), 10.2), (4.4, .5, 4.6), an), st(0x7f949b, .1, .2, 37), solid=False); L == 0 and [m.add(box((*(p + nn * 1.0 + t * x), 23.6), (.25, .5, .3), an), LITE, solid=False) for x in (-1.6, 1.6)]
    if L < 2: [fin(m, p, nn, 14.6, 25, .4, .35, TANL, 0, False) for p, nn, t, s in along(W, 1.6, .4, False) if L == 0 and abs((s - ln / 18 + ln / 18) % (ln / 9) - ln / 18) > 3.2]; colonnade(m, W, 7.4, 3.6, 5.6, L, seed=2)
    # the big drum at the bridge: metal crown, louvred brow, glass floors with terraces
    W = P[186:199]; cb, Rb = fit(W); b0, b1 = [math.atan2(p[1] - cb[1], p[0] - cb[0]) for p in (W[0], W[-1])]; b1 += 2 * pi if b1 < b0 else 0; b0 -= .1; b1 += .1; B = lambda R_, e=0.0: arcpts(cb, R_, b0 - e, b1 + e, (44, 18, 9)[L])
    band(m, B(Rb + .4), 0, 23, 0, 0, glass); band(m, B(Rb + 1.2), 23, 30.5, .4, 0, metal); shelf(m, B(Rb + 1.2), 30.2, .8, -1.2, .3, grey)
    for z, d in ((7.6, 5.0), (13.0, 2.2), (17.6, 2.2)): shelf(m, B(Rb + .4), z, .45 if L < 2 else .8, 0, d, WHITE_); L < 2 and shelf(m, B(Rb + .4), z - .16, .16, d - .5, d - .1, LITE)
    if L < 2:
        for z, d in ((8.05, 4.8), (13.45, 2.1), (18.05, 2.1)): rail(m, [(*p, z) for p in B(Rb + .4 + d)], 1.1, grey, L, 2.6, st(0xa6bfc6, .06, .2))
        shelf(m, B(Rb + 1.2), 22.6, .3, .2, 7.0, dgrey)
        for a in np.linspace(b0, b1, 44 if L == 0 else 12).tolist(): bar(m, (cb[0] + (Rb + 1.5) * cos(a), cb[1] + (Rb + 1.5) * sin(a), 24.3), (cb[0] + (Rb + 8.6) * cos(a), cb[1] + (Rb + 8.6) * sin(a), 22.6), .11, dgrey, 4)
        for R_ in (3.5, 5.3, 7.0, 8.4): q = [(*p, 24.3 - (R_ - 1.5) * .24 + .12) for p in B(Rb + R_)]; [bar(m, a, b, .1, grey, 4) for a, b in zip(q[::2 if L else 1], q[2 if L else 1::2 if L else 1])]
        for i, a in enumerate(np.linspace(b0 + .06, b1 - .06, 15).tolist()): p = (cb[0] + (Rb + 4.6) * cos(a), cb[1] + (Rb + 4.6) * sin(a)); m.add(cyl((*p, 0), (*p, 7.6), .36, n=(12, 6)[L]), grey, angle=60, solid=False)
    # wall beyond the bridge, down to the south drum
    W = resample(P[198:207], 5 if L < 2 else 14); band(m, W, 0, 24, .3, .3, TANL); shelf(m, W, 23.6, .9, -.8, .6, TAND)
    if L < 2:
        for i, (p, nn, t, s) in enumerate(along(W, 7.5, 4, False)): an = math.atan2(t.y, t.x); [m.add(box((*(p + nn * .45), z), (4.6, .5, 3.4), an), glass, solid=False) for z in (11, 16.4)]; m.add(box((*(p + nn * .55), 18.6), (5.4, .9, .35), an), TANL, solid=False)
        colonnade(m, W, 7.0, 3.2, 5.6, L, seed=3)
    if L == 0:  # palms and lamps on the promenade
        i = 0
        for a, b in ((155, 172), (173, 186), (199, 206)):
            for p, nn, t, s in along(resample(P[a:b], 5), 13, 5, False): palm3(m, (*(p + nn * 11), 0), 7.6 + (i % 3) * .6, i, 1); m.add(lathe([(.9, 0), (1.0, .55), (.8, .55)], 8, p + nn * 11, False, True), TANL, solid=False); i += 1
        q = cb; signon(m, 'THE DUBAI MALL', 2.3, B(Rb + 1.7), (Rb + 1.7) * (b1 - b0) * .5, 25.6, 0, st(0xf4efe4, .4, 0, 11))

def mall_grand(m, L):
    r = Row('mall_grand'); P = r.o('mall'); W = P[21:38]; c, R = fit(P[23:37]); n = (40, 20, 9)[L]; a0, a1 = [math.atan2(p[1] - c[1], p[0] - c[0]) for p in (W[0], W[-1])]; a1 += 2 * pi if a1 < a0 else 0; B = lambda R_, e=0.0: arcpts(c, R_, a0 - e, a1 + e, n); white, dgrey, glass = st(0xe9ebeb, .35, .3), st(0x6a7175, .4, .5), st(0x8ea6ad, .08, .2, 37)
    ochre = st(0xd0a45c, .75, 0, 17); band(m, B(R + .5), 0, 28, 0, 0, ochre); shelf(m, B(R + .5), 27.6, 1.0, -.8, .4, TANL)
    if L < 2: [m.add(box((c[0] + (R + .55) * cos(a), c[1] + (R + .55) * sin(a), 23.5), (.3, .35, 5.5), a), LITE if i % 2 else dgrey, solid=False) for i, a in enumerate(np.linspace(a0 + .05, a1 - .05, 15).tolist())]
    am = (a0 + a1) / 2; O = Vector((cos(am), sin(am))); t = Vector((-O.y, O.x)); M = Vector(c); X = lambda s, o, z: (*(M + t * s + O * (R + o)), z)
    band(m, arcpts(c, R + .9, am - .52, am + .52, n), .2, 12.5, 0, 0, glass)
    # canopy: a wide thin wing with a curved front edge on tall white columns
    k = (24, 12, 6)[L]; S = [(-34 + 68 * i / k) for i in range(k + 1)]; fr = lambda s: 19.8 - 1.6 * (abs(s) / 34) ** 2; bk = lambda s: math.sqrt(max(1, (R + 1) ** 2 - s * s)) - R if abs(s) < R else -20; z = lambda s: 13.4 + .5 * (abs(s) / 34) ** 2
    m.add(loft([[X(s, bk(s), z(s)), X(s, fr(s), z(s) + .55), X(s, fr(s) + .25, z(s) + .8), X(s, fr(s), z(s) + 1.05), X(s, bk(s), z(s) + 1.5)] for s in S][::-1]), white, angle=35, solid=False)
    for s in (-27, -16.5, -5.5, 5.5, 16.5, 27):
        for o in ((8.2, 17.6) if L < 2 else (17.6,)): o2 = o; m.add(cyl(X(s, o2, 0), X(s, o2, 13.8), .42 if L < 2 else .8, n=(14, 8, 4)[L]), white, angle=60, solid=False)
    # walls left and right with big pictures
    for i0, i1, e in ((15, 22, 0), (37, 39, 1)):
        Q = resample(P[i0 if e == 0 else 37:i1], 6); band(m, Q, 0, 25.5, .4, .4, TANL); shelf(m, Q, 25.2, .8, -.8, .6, TAND); ln = sum(math.dist(a, b) for a, b in zip(Q, Q[1:]))
        for i, (p, nn, tt, s) in enumerate(along(Q, 15, 8, False)): an = math.atan2(tt.y, tt.x); m.add(box((*(p + nn * .7), 16.5), (9.2, .6, 12.2), an), dgrey, solid=False); o = p + nn * 1.05; h = tt * 4.2; u = (i + e * 4) * 9.0 + .3; m.add(([(*(o - h), 10.9), (*(o + h), 10.9), (*(o + h), 22.1), (*(o - h), 22.1)], [(0, 1, 2, 3)]), st(0xd8b48a, .4, 0, 38), solid=False, uv=[[(u, 11), (u + 8.4, 11), (u + 8.4, 22), (u, 22)]])
        if L < 2: band(m, Q, .3, 6, .6, .6, glass); shelf(m, Q, 6, .6, .4, 2.8, white)
    if L == 2: return
    for s in (-10, -5, 0, 5, 10): m.add(box(X(s, .9 - s * s / 90, 2.2), (.5, 4.2, 4.0), am), st(0x9fb3ba, .06, .2, 37), solid=False)
    m.add(box(X(0, 1.4, 8.5), (.8, 22, 2.8), am), white, .05); text(m, 'THE DUBAI MALL', 1.9, lambda x, y, o: X(-x, 1.85 + o, 7.8 + y), st(0xc8202f, .4, 0, 11), .2)
    if L == 0:
        [m.add(box(X(s, o, 13.38), (.8, .8, .05), am), LITE, solid=False) for s in range(-28, 29, 7) for o in (4, 11, 15)]
        for i, (s, o) in enumerate(((-24, 32), (-12, 34), (12, 34), (24, 32), (-30, 41), (30, 41))): q = X(s, o, 0)[:2]; m.add(box((*q, .45), (4.6, 4.6, .9), am), st(0xb7b0a2, .8, 0, 12), .06); m.add(box((*q, 1.1), (3.4, 3.4, .8), am), st(0xa9a294, .8, 0, 12), .06); palm3(m, (*q, 1.3), 9.5, i, 0); [blob(m, (q[0] + 1.1 * cos(a), q[1] + 1.1 * sin(a), 1.4), .8, .8, HEDGE, i * 5 + j, 7) for j, a in enumerate((0, 1.6, 3.1, 4.7))]
        for i in range(5): q = X(-4 + i * 2.2 - 2, 27 + i * 3.2, 0)[:2]; m.add(lathe([(.35, 0), (.6, .25), (1.35, .8), (1.42, .9), (1.2, .85)], 16, q, False, True), st(0x9c8458, .6), angle=50, solid=False); blob(m, (*q, .82), 1.15, .5, st(0xf2f0ea, .9), i, 10)
        for i in range(4): q = X(17 + i * 2.4, 25, 0); bar(m, q, (q[0], q[1], 9.5), .06, white, 6); d = t * 2.2; m.add(([(q[0], q[1], 9.4), (q[0] + d.x * .5, q[1] + d.y * .5 + .2, 9.2), (q[0] + d.x, q[1] + d.y, 9.35), (q[0] + d.x, q[1] + d.y, 7.9), (q[0] + d.x * .5, q[1] + d.y * .5 + .2, 7.8), (q[0], q[1], 8.0)], [(0, 1, 4, 5), (1, 2, 3, 4), (5, 4, 1, 0), (4, 3, 2, 1)]), st((0xf2f2ee, 0x1b7a43)[i % 2], .8), solid=False)

def mall_fashion(m, L):
    r = Row('mall_fashion'); P = r.o('mall'); gold, goldd, scr, dark = st(0xd8bd8a, .4, .5), st(0xb8975f, .4, .55), st(0xcfae74, .45, .5, 35), st(0x38342e, .4, .4, 37)
    U = resample(P[63:82], 4 if L < 2 else 14); W = resample(P[95:122], 4 if L < 2 else 14)
    # tall volume with thin upright fins and a pierced top band
    for Q, h in ((U, 27.5), (W, 25.0)):
        band(m, Q, 0, h, .5, .5, goldd); band(m, Q, h - 4.2, h, 1.3, 1.3, scr); shelf(m, Q, h - .1, .6, -.6, 1.5, gold); shelf(m, Q, h - 4.6, .4, .3, 1.5, gold)
        if L < 2: [fin(m, p, nn, 9.4 if Q is W else 1.2, h - 4.4, .95, .16 if L == 0 else .5, gold, 0, False) for p, nn, t, s in along(Q, .95 if L == 0 else 3.8, .3, False)]
    # low curved volume in front with horizontal strips, dark shop fronts and the red letters
    n = (60, 30, 10)[L]; Q = resample(P[97:120], 130 / n); band(m, Q, .2, 5.6, 3.2, 3.2, dark)
    zz = np.linspace(5.6, 13.4, (14, 6, 1)[L] + 1).tolist()
    for a, b in zip(zz, zz[1:]): shelf(m, Q, a, (b - a) * (.72 if L < 2 else 1), 2.6, 4.6, gold)
    band(m, Q, 5.6, 13.4, 2.9, 2.9, goldd); shelf(m, Q, 13.4, .5, 0, 5.0, gold); ln = sum(math.dist(a, b) for a, b in zip(Q, Q[1:]))
    if L == 2: return
    signon(m, 'THE DUBAI MALL', 3.0, Q, ln * .42, 8.0, 4.7, st(0xc4202e, .4, 0, 11)); signon(m, 'FASHION AVENUE', 1.3, Q, ln * .42, 14.6, 4.0, st(0xf7ead0, .4, 0, 11))
    # drop-off: bronze canopy with a gold soffit on slim pairs of columns
    D = resample(P[82:95], 3); shelf(m, D, 6.6, .8, 0, 7.5, goldd); shelf(m, D, 6.52, .1, 1.5, 6.8, st(0xffdca0, .4, 0, 11)); band(m, D, .2, 6.6, .6, .6, dark)
    for p, nn, t, s in along(D, 7, 2, False): [m.add(cyl((*(p + nn * 6.4 + t * e), 0), (*(p + nn * 6.4 + t * e), 6.6), .16, n=(10, 5)[L]), goldd, angle=60, solid=False) for e in (-.35, .35)]
    if L == 0:
        for i, (p, nn, t, s) in enumerate(along(resample(P[100:120], 5), 12, 3, False)): blob(m, (*(p + nn * 7.0), 0), 1.2, .9, HEDGE, i, 8); i % 2 == 0 and palm3(m, (*(p + nn * 7.5), 0), 8.2, i, 1)


# ---------------------------------------------------------------- City Walk: low blocks round pedestrian streets, glass roofs, screens, trees
def city_walk(m, L):
    r = Row('city_walk'); g = np.random.default_rng(21); shop, up, white, steel = st(0x6c5a48, .4, .1, 37), [st(c, .85, 0, 39) for c in (0xd9d0c0, 0xcfc9bd, 0xe4e0d6, 0xbfae98)], st(0xeceae4, .5), st(0x3d4447, .4, .6)
    for i, (k, h) in enumerate((('cwa', 13), ('cwb', 13), ('cwc', 14), ('cwd', 13), ('cwe', 13), ('cwf', 12), ('cwg', 22), ('cwh', 25), ('cwi', 11), ('cwj', 14), ('cwk', 10), ('cwl', 10))):
        P = off(r.o(k), -.6); shell(m, P, 0, 5.2, shop, angle=25); shell(m, P, 5.2, h + (.8 if L == 2 else 0), up[i % 4], st(0xb9b6ad, .9), angle=25)
        if L == 2: continue
        ledge(m, P, 5.0, .55, .8, white); ring(m, P, h, .8, .4, white)
        for j, (p, nn, t, s) in enumerate(along(P, 10.8 if L == 0 else 30, 2)):  # every shop has its own front: taller parapet, awning or sign
            q = p + t * 4; e = int(g.integers(0, 4)); an = math.atan2(t.y, t.x)
            if not inside(q - nn * .8, P): continue
            if e == 0: m.add(box((*(q - nn * .1), h + .9), (9.2, .7, 2.6), an), up[(i + j) % 4], solid=False)
            elif e == 1: m.add(loft([[(*(q + t * x + nn * o), z) for o, z in ((.2, 4.9), (2.4, 3.7), (2.4, 3.55), (.2, 4.6))] for x in (-3.6, 3.6)]), st((0x7a2f2c, 0x2f4a43, 0xd9cfb8, 0x24303a)[(i + j) % 4], .85), solid=False)
            elif e == 2: m.add(box((*(q + nn * .25), 8.6), (6.6, .55, 4.4), an), steel, solid=False); u = (i * 7 + j) * 9.0 + .3; o = q + nn * .56; m.add(([(*(o - t * 3.1), 6.7), (*(o + t * 3.1), 6.7), (*(o + t * 3.1), 10.5), (*(o - t * 3.1), 10.5)], [(0, 1, 2, 3)]), st(0xd8b48a, .4, 0, 38), solid=False, uv=[[(u, 6), (u + 8.4, 6), (u + 8.4, 12), (u, 12)]])
            elif L == 0: m.add(box((*(q + nn * .7), 9.4), (5.2, 1.4, .25), an), white, solid=False); rail(m, [(*(q - t * 2.6 + nn * 1.35), 9.5), (*(q + t * 2.6 + nn * 1.35), 9.5)], 1.0, steel, 0, 1.0)
        c = centre(P)
        for _ in range(10 if L == 0 else 4):
            q = (c[0] + float(g.uniform(-45, 45)), c[1] + float(g.uniform(-30, 30)))
            if inside(q, off(P, -5)): m.add(box((*q, h + .9), (float(g.uniform(3, 8)), float(g.uniform(2.5, 5)), 1.8)), st(0x9da2a3, .6, .3), solid=False)
    # glass roofs over the streets: steel trees with leaning arms
    for (x0, y0), (x1, y1), w in (((-3862, -4075), (-3812, -4125), 8), ((-3905, -4040), (-3866, -4066), 7), ((-3780, -4155), (-3800, -4225), 8), ((-3842, -4190), (-3870, -4150), 6), ((-3745, -4155), (-3700, -4128), 6)):
        a, b = Vector(r.p((x0, y0))), Vector(r.p((x1, y1))); t = (b - a).normalized(); nn = Vector((-t.y, t.x)); ln = (b - a).length; k = max(2, round(ln / 10)); f = lambda s, o: 15.2 + 1.6 * cos(o / w * 1.4) + .9 * sin(s * .25)
        S = np.linspace(0, ln, (k * 3 if L == 0 else k) + 1).tolist(); V = lambda d: [[(*(a + t * s + nn * o), f(s, o) + d) for o in np.linspace(-w, w, 5).tolist()] for s in S]; m.add(loft(V(0), False, False, False), st(0xa9c1c6, .08, .2, 7), angle=60, solid=False); m.add(loft([q[::-1] for q in V(-.12)], False, False, False), st(0xa9c1c6, .08, .2, 7), angle=60, solid=False)
        if L == 2: continue
        for q in V(.05): [bar(m, u, v, .09, steel, 4) for u, v in zip(q, q[1:])]
        for i in range(k):
            s = ln * (i + .5) / k; p = a + t * s; m.add(cyl((*p, 0), (*p, 10.5), .28, .2, (10, 5)[L]), steel, angle=60, solid=False); [bar(m, (*p, 10.2), (*(p + nn * o + t * e), f(s + e, o)), .11, steel, 4) for o in (-w * .7, w * .7) for e in (-3.5, 3.5)]
            if L == 0: m.add(lathe([(.9, 0), (.9, .5), (.7, .5)], 10, p, False, True), white, solid=False); m.add(lathe([(.33, 10.0), (.4, 10.2), (.33, 10.4)], 8, p), LITE, solid=False)
    if L == 2: return
    j = 0
    for x, y in ((-3870, -4045), (-3850, -4085), (-3825, -4110), (-3835, -4180), (-3790, -4150), (-3775, -4165), (-3760, -4200), (-3815, -4205), (-3778, -4215), (-3915, -4035), (-3925, -4050), (-3740, -4165), (-3700, -4140), (-3680, -4132), (-3880, -4185), (-3945, -4095)):
        q = r.p((x, y)); tree(m, (*q, .4), 6.2 + j % 3, 2.6, j, L); m.add(box((*q, .25), (2.6, 2.6, .5)), white, .05 if L == 0 else 0); j += 1
    if L == 0:
        for i in range(26): q = r.p((-3900 + float(g.uniform(0, 210)), -4040 - float(g.uniform(0, 170)))); any(inside(q, off(r.o(k), 2)) for k in ('cwa', 'cwb', 'cwe', 'cwf', 'cwg', 'cwh', 'cwi', 'cwj', 'cwk', 'cwl', 'cwd', 'cwc')) or m.add(box((*q, .25), (2.2, .6, .5), float(g.uniform(0, 3))), st(0x8a6d4b, .8), .04)
        q = r.p((-3830, -4165)); text(m, 'CITY WALK', 2.2, lambda x, y, o: (q[0] + x, q[1] - o, .5 + y), st(0xf6f3ea, .4, 0, 11), .5); m.add(box((q[0], q[1] - .1, .25), (15, 1.2, .5)), white, .05)


SIGHTS = dict(the_opus=opus, one_zaabeel=one_zaabeel, dubai_fountain=dubai_fountain, souk_bridge=souk_bridge, canal_waterfall=canal_waterfall, tolerance_bridge=tolerance, twisted_bridge=twisted_bridge, safa_bridge=safa_bridge, canal_walk=canal_walk, coca_cola_arena=arena, etihad_museum=etihad, union_house=union_house, green_planet=green_planet, zabeel_gate=zabeel_gate, zabeel_stargate=zabeel_stargate, zabeel_lake=zabeel_lake, dubai_mall=dubai_mall, mall_lake=mall_lake, mall_grand=mall_grand, mall_fashion=mall_fashion, city_walk=city_walk)

if __name__ == '__main__':
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); NEAR = {'the_opus': 30, 'one_zaabeel': 30, 'tolerance_bridge': 12, 'dubai_mall': 30, 'city_walk': 20, 'coca_cola_arena': 20}
    for i in ids or SIGHTS:
        t0 = time.time(); reset(); n = []
        for L, name in enumerate(('near', 'mid', 'far')): m = Model(); SIGHTS[i](m, L); _, t = to_object(name, m, NEAR.get(i, 10), (40, 40, 64)[L], True, .5, True, 30); n.append(t)
        export(os.path.join(out, f'landmarks_{i}.glb')); print(f'[landmarks] {i:18s} near {n[0]:6d} mid {n[1]:5d} far {n[2]:5d}  {time.time() - t0:.1f}s', flush=True)
