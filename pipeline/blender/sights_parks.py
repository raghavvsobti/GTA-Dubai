"""Parks, pavilions and the race track (places 41, 45 to 52 and 99) in true size, on the kit of the city landmarks.

  python pipeline/blender/sights_parks.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far
  bash pipeline/blender/sights_parks.sh [ids...]                the same, packed into public/assets/models

Outlines: pipeline/blender/sights_parks.json holds map outlines (OpenStreetMap through Overture) in the frame of each model, and the course of
the race track as it shows in Sentinel-2. x runs along `rot` in data/sights/parks.json, y is to its left, z is up. No photo is traced.
Facade kinds 80 to 89 are drawn in src/render/models/sights/parks.ts: 80 carved white lattice, 81 open ring lattice, 82 polished steel bands,
83 solar cells, 84 studio front with bulbs, 85 coloured triangles, 86 timber trestle, 87 studded toy bricks, 88 painted tile bands, 89 asphalt and stands.
"""
import json, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from landmarks_city import *; HERE = os.path.dirname(os.path.abspath(__file__))

PLANS = json.load(open(os.path.join(HERE, 'sights_parks.json'))); FONT = {}
def plan(i, k): return [tuple(p) for p in PLANS[i][k]]
WHITE, GOLD, STEEL, DARK, GLASS, STONE = st(0xf1efe8, .5), st(0xd9a441, .3, .85), st(0xb9c0c4, .35, .6), st(0x24282b, .6, .1), st(0x86979f, .2, .4, 7), st(0xd9cfb8, .8)


# ---------------------------------------------------------------- small parts
def lamp(h): return st(h, .4, 0, 11)
def bx(m, c, s, style, a=0, bevel=0): m.add(box(c, s, a), style, bevel, solid=bevel > 0)
def text(m, s, o, h, style, ang=0.0, d=.15, fat=0.0, bend=None, res=1, bold=True):
    """Lettering from Blender's own font, read from the right hand side of `ang` (0: seen from -y). bend(x) -> (x, y, z shift, angle) puts it on a curve."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = 1; cu.align_x = 'CENTER'; cu.resolution_u = res; cu.offset = fat; cu.extrude = 0; ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update()
    me = ob.to_mesh(); V = [(v.co.x * h / .7, v.co.y * h / .7) for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; B = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): B[(a, b)] = 1
    B = [(a, b) for a, b in B if (b, a) not in B]; ob.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); n = len(V); P = []
    for k in (0, d):
        for x, y in V:
            q = bend(x) if bend else (x, 0, 0, 0); c, e = cos(ang + q[3]), sin(ang + q[3]); X = (cos(ang) * q[0] - sin(ang) * q[1], sin(ang) * q[0] + cos(ang) * q[1]); P.append((o[0] + X[0] + e * k, o[1] + X[1] - c * k, o[2] + y + q[2]))
    up = [tuple(i + n for i in f) for f in F]; s0 = P[up[0][0]]; a, b = Vector(P[up[0][1]]) - Vector(s0), Vector(P[up[0][2]]) - Vector(s0); nn = a.cross(b); want = Vector((sin(ang), -cos(ang), 0))
    if nn.dot(want) < 0: up = [f[::-1] for f in up]; B = [(b, a) for a, b in B]
    m.add((P, up + [(a, b, b + n, a + n) for a, b in B]), style, angle=20, solid=False)


def tubeq(m, P, r, style, n=4, phase=pi / 4): m.add(tube(P, r, n, False, False, phase), style, angle=100 if n < 5 else 60, solid=False)
def both(vf): V, F = vf; return V, F + [f[::-1] for f in F]
def sheet(m, rows, style, uv=None, angle=60, two=True, close=False):
    """A curved sheet through rows of points, seen from both sides. uv(i, j) in metres."""
    R = len(rows); n = len(rows[0]); V = [tuple(p) for r in rows for p in r]; F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(R - 1) for j in range(n if close else n - 1)]
    U = [[uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j)] for i in range(R - 1) for j in range(n if close else n - 1)] if uv else None
    m.add((V, F), style, angle=angle, solid=False, uv=U)
    if two: m.add((V, [f[::-1] for f in F]), style, angle=angle, solid=False, uv=[u[::-1] for u in U] if U else None)


def arch(m, x, y, z, w, h, d, style, a=0.0, n=8, point=0.0, fill=None, t=.35, foot=True):
    """A frame around an opening w wide and h high at (x, y, z), facing the right hand side of `a`. point 0 round, 1 pointed. Fill is the door or glass inside."""
    r = w / 2; k = h - r * (1 + .35 * point); out = [(-r, 0), (-r, k)] + [(-r * cos(pi * i / (2 * n)) if point == 0 else -r * (1 - (i / n) ** (1 + point * .6)), k + (h - k) * (sin(pi * i / (2 * n)) if point == 0 else (i / n) ** .72)) for i in range(1, n + 1)]
    out += [(-p, q) for p, q in out[-2::-1]]; c, e = cos(a), sin(a); P = lambda u, v, o: (x + c * u + e * o, y + e * u - c * o, z + v); L = len(out); big = [(p * (1 + t * 2 / w), q + (t if q > 0 else 0)) for p, q in out]
    V = [P(u, v, o) for O, o in ((out, -d * .4), (out, d), (big, d), (big, 0)) for u, v in O]; m.add((V, [(k_ * L + i, k_ * L + i + 1, (k_ + 1) * L + i + 1, (k_ + 1) * L + i) for k_ in range(3) for i in range(L - 1)]), style, angle=30, solid=False)
    if fill: m.add(([P(u, v, .02 - d * .2) for u, v in out], [tuple(range(L))]), fill, solid=False, uv=[[(u, v) for u, v in out]]); m.group[35][-1] = m.group[35][-1]


def face_fix(m): return m
def flag(m, p, h, style=STEEL): bar(m, (*p, 0), (*p, h), .09, style, 5, .05)
def tree(m, x, y, h, r, seed=0, green=0x55713a):
    """A low park tree: trunk and a lumpy crown."""
    rr = np.random.default_rng(seed); bar(m, (x, y, 0), (x, y, h * .5), .16, st(0x6b5640, .9), 5, .1); k = 7; R = []
    for i in range(5): t = pi * i / 4; q = r * (sin(t) * (.9 + .2 * rr.random()) + .02); R.append([(x + q * cos(2 * pi * j / k + i) * (.85 + .3 * rr.random()), y + q * sin(2 * pi * j / k + i) * (.85 + .3 * rr.random()), h - r * .8 * cos(t) * -1 - r * .8) for j in range(k)])
    m.add(loft(R), st(green, .95), angle=80, solid=False)


# ---------------------------------------------------------------- 41 Hindu Temple, Jebel Ali: 47 m square, front to -y
def hindu_temple(m, L):
    X = 23.2; T = 13.6; wh, lat, trim, gold, door, glow = st(0xefebe0, .55, 0, 17), st(0xf3efe5, .55, 0, 80), st(0xfaf7ee, .45, 0, 17), st(0xcf9a3a, .28, .9), st(0x5a3a22, .5), st(0x8f6a3c, .5, 0, 11)
    sq = [(-X, -X), (X, -X), (X, X), (-X, X)]; slab(m, off(sq, 2.2), -1.2, .45, st(0xcfc6b4, .8)); slab(m, off(sq, 1.1), .45, .9, wh, False)
    shell(m, sq, .9, T, st(0xe9e4d8, .6), st(0xc9c3b6, .85))
    if L < 2:
        ledge(m, sq, T - .2, 1.5, .9, trim); ledge(m, sq, 6.7, .8, .6, trim); ledge(m, sq, .9, .7, .5, trim); ledge(m, sq, T + 1.3, .35, .5, trim)
    N = 5; w = 2 * X / N
    for s in range(4):  # five bays a side, a carved screen in a deep frame on each floor
        a = s * pi / 2; c, e = cos(a), sin(a); P = lambda u, o: (c * u + e * (X + o), e * u - c * (X + o))
        for b in range(N):
            u = -X + (b + .5) * w; mid = s == 0 and b == 2
            for z0, z1 in ((1.7, 6.5), (7.7, 13.2)):
                if mid: continue
                q0, q1 = P(u - w / 2 + 1.0, .12), P(u + w / 2 - 1.0, .12); wall(m, q0, q1, z0, z1, lat, u - w / 2 + 1)
                if L < 2:
                    for t in (-1, 1): p = P(u + t * (w / 2 - .85), 0); fin(m, p, (e, -c), z0 - .1, z1 + .1, .75, .42, trim)
                    for z in (z0 - .1, z1): p = P(u, .36); bx(m, (*p, z + .05), (w - 1.6, .72, .34), trim, a)
        for b in range(N + 1):
            u = -X + b * w; p = P(max(-X + .6, min(X - .6, u)), .1)
            if L < 2:
                fin(m, p, (e, -c), .9, T + .2, .85, 1.1, wh)
                if L == 0: [bx(m, (*P(max(-X + .6, min(X - .6, u)), .55), z), (1.45, 1.1, .4), trim, a, .05) for z in (1.3, 6.2, 8.0, 12.6)]; bx(m, (*P(max(-X + .7, min(X - .7, u)), .1), T + 2.1), (.9, .9, 1.1), trim, a); m.add(lathe([(.55, T + 2.6), (.42, T + 3.1), (.05, T + 3.7)], 6, P(max(-X + .7, min(X - .7, u)), .1), cap0=False), trim, angle=40, solid=False)
    # entrance: a double height porch on carved columns, steps, tall doors
    y0 = -X - 6.2; bx(m, (0, -X - 3.2, .2), (15.5, 7.6, 1.4), wh); [bx(m, (0, y0 - .9 - .42 * i, .62 - .24 * i), (13, .9, .26), wh) for i in range(3 if L < 2 else 0)]
    bx(m, (0, -X - 3, 12.0), (14.4, 7.0, 1.5), trim, 0, .08 if L == 0 else 0); bx(m, (0, -X - 3, 13.4), (15.4, 7.8, .5), wh)
    if L < 2:
        V = [(-6.6, y0 - .1, 13.6), (6.6, y0 - .1, 13.6), (3.8, y0 - .1, 15.0), (1.6, y0 - .1, 16.4), (0, y0 - .1, 17.0), (-1.6, y0 - .1, 16.4), (-3.8, y0 - .1, 15.0)]; m.add(loft([V, [(p[0], p[1] + 1.4, p[2]) for p in V]]), trim, solid=True); text(m, 'HINDU TEMPLE DUBAI', (0, y0 + .42, 11.72), .62, gold, d=.08)
    col = [(.72, .9), (.72, 1.7), (.5, 1.9), (.56, 2.4), (.44, 3.0), (.46, 6.0), (.62, 6.3), (.46, 6.7), (.42, 9.4), (.6, 9.8), (.85, 10.6), (.9, 11.3)]
    for u in (-6.3, -3.1, 3.1, 6.3): m.add(lathe(col if L == 0 else [col[0], col[2], col[8], col[-1]], (12, 5, 4)[L], (u, y0 + .5), cap0=False), trim, angle=30, solid=False); L == 0 and m.add(lathe(col, 10, (u, -X - 1.2), cap0=False), trim, angle=30, solid=False)
    wall(m, (-3.2, -X - .1), (3.2, -X - .1), .9, 9.6, glow if L == 2 else st(0x8a6a44, .5), 0)
    if L < 2:
        arch(m, 0, -X - .15, .9, 5.2, 8.6, .8, gold, n=7, point=.6); [bx(m, (t * 1.25, -X - .3, 3.9), (2.3, .25, 6.0), door) for t in (-1, 1)]; bx(m, (0, -X - .2, 8.2), (4.2, .1, 1.4), glow)
        if L == 0: [bx(m, (t * 1.25 + u, -X - .46, z), (.8, .08, .9), gold) for t in (-1, 1) for u in (-.5, .5) for z in (1.9, 3.1, 4.3, 5.5)]; [bar(m, (u, -X - 3, 11.2), (u, -X - 3, 9.8), .03, gold, 3) or m.add(lathe([(.02, 9.9), (.2, 9.75), (.28, 9.3), (.36, 9.2)], 8, (u, -X - 3)), gold, angle=50, solid=False) for u in (-4.7, 0, 4.7)]
    # nine spires: curved towers with ribs, a disc and a brass finial
    def spire(cx, cy, r, z0, h):
        k = (9, 4, 4)[L]; body = []
        slab(m, [(cx - r * 1.25, cy - r * 1.25), (cx + r * 1.25, cy - r * 1.25), (cx + r * 1.25, cy + r * 1.25), (cx - r * 1.25, cy + r * 1.25)], z0 - 2.0, z0, wh, False); L < 2 and ledge(m, [(cx - r * 1.25, cy - r * 1.25), (cx + r * 1.25, cy - r * 1.25), (cx + r * 1.25, cy + r * 1.25), (cx - r * 1.25, cy + r * 1.25)], z0 - .35, .4, .25, trim)
        for i in range(k + 1):  # plan with stepped corners, drawn in towards the top
            f = i / k; q = r * (1 - .80 * f ** 2.1) * (1.0 if f < .98 else .9); e = q * .72; o = q * .86
            P = [(-e, -q), (-q * .3, -q), (-q * .3, -q * 1.12), (q * .3, -q * 1.12), (q * .3, -q), (e, -q), (e, -o), (o, -o), (o, -e), (q, -e)] if L < 2 else [(-q, -q), (q, -q)]
            R = P if L == 2 else []
            if L == 2: R = [(-q, -q), (q, -q), (q, q), (-q, q)]
            else:
                for t in range(4): R += [rot(p, t * pi / 2) for p in P]
            body.append([(cx + p[0], cy + p[1], z0 + h * f) for p in R])
        m.add(loft(body, False, True), trim if L else wh, angle=25, solid=False)
        if L == 0:  # horizontal courses
            for i in range(1, 12): f = i / 12.5; q = r * (1 - .80 * f ** 2.1) * 1.03; e = q * .74; P = [(-e, -q), (e, -q), (q, -e), (q, e), (e, q), (-e, q), (-q, e), (-q, -e)]; m.add(loft([[(cx + a, cy + b, z0 + h * f + d_) for a, b in P] for d_ in (0, .16)], False, False), trim, angle=25, solid=False)
        n = (14, 8, 5)[L]; z = z0 + h; s = r * .3; m.add(lathe([(s * .5, z - .1), (s * .6, z + .1), (s * 1.25, z + s * .3), (s * 1.25, z + s * .6), (s * .5, z + s * .95)], n), trim, angle=40, solid=False)
        m.add(lathe([(s * .3, z + s * .9), (s * .75, z + s * 1.4), (s * .8, z + s * 1.8), (s * .3, z + s * 2.2), (s * .42, z + s * 2.4), (.04, z + s * 3.6)], n, cap0=False), gold, angle=50, solid=False) if L < 2 else None
        if L == 2: m.add(lathe([(s * .8, z + s * .9), (.04, z + s * 3.6)], 4, (cx, cy), False, False), gold, angle=50, solid=False)
        return z + s * 3.6
    z0 = T + 2.4; spire(0, 1.5, 5.3, z0 + 1.6, 11.6)
    for cx, cy in ((-9.4, -9), (9.4, -9), (-9.4, 11.5), (9.4, 11.5)): spire(cx, cy, 3.6, z0 + .4, 8.4)
    for cx, cy in ((0, -13.5), (0, 16.3), (-14.6, 1.5), (14.6, 1.5)): spire(cx, cy, 2.8, z0, 6.4)
    if L == 0: [bx(m, (x, y, T + .8), (2.6, 1.8, 1.4), STEEL) for x, y in ((-19, 17), (-19, 13.6), (18.8, 16.4))]


# ---------------------------------------------------------------- 45 Expo City: the dome of Al Wasl Plaza, 130 m wide, 67.5 m high
WASL = [(49, 5.5), (57, 10), (62.5, 17), (65, 26), (63.6, 35), (58.5, 44), (50, 52), (39, 58.6), (26, 63.6), (12, 66.6)]
def wasl_plaza(m, L):
    steel = st(0xd8cfb6, .36, .55, 81); rib = st(0xe3dac2, .34, .6, 17); s = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(WASL, WASL[1:])])]); rr, zz = zip(*WASL); per = 17.0
    pt = lambda th, v, o=0.0: (lambda r, z, a: ((r + o * cos(a)) * cos(th), (r + o * cos(a)) * sin(th), z + o * sin(a)))(float(np.interp(v, s, rr)), float(np.interp(v, s, zz)), math.atan2(float(np.interp(v, s, zz)) - 20, float(np.interp(v, s, rr))))
    nu, nv = ((96, 22), (48, 12), (20, 7))[L]; vs = np.linspace(0, s[-1], nv + 1); sheet(m, [[pt(2 * pi * j / nu, v) for j in range(nu + 1)] for v in vs], steel, lambda i, j: (24 * per * j / nu, float(vs[i])), angle=80)
    ring = lambda r, z, w, h, q=None: m.add(lathe([(r - w, z), (r + w, z), (r + w, z + h), (r - w, z + h), (r - w, z)], q or (96, 40, 16)[L], cap0=False, cap1=False), rib, angle=30, solid=False)
    ring(49, 4.8, .7, 1.2); ring(12, 66.2, .6, 1.3, (32, 16, 8)[L]); ring(65.1, 25.6, .35, .8) if L < 2 else None
    for k in range((24, 24, 8)[L]):  # feet between the houses around the plaza
        t = 2 * pi * k / (24, 24, 8)[L]; a = (49 * cos(t), 49 * sin(t), 5.4)
        for d in ((-.05, .05) if L == 0 else (0,)): bar(m, (47.5 * cos(t + d), 47.5 * sin(t + d), -2.5), a, .55 if L < 2 else 1.0, rib, (8, 4, 3)[L], .4)
    if L == 0:  # the main rings stand out as real steel
        for i, off_ in ((0, 0), (1, .5)):
            for v0 in np.arange(off_ * per + (per if i == 0 else 0), s[-1] - 5, per):
                for k in range(24):
                    n = 14; c = (k + off_) * per; o = []; q = []
                    for j in range(n + 1): t = 2 * pi * j / n; f = lambda r, h: pt((c + r * cos(t)) / (24 * per) * 2 * pi, v0 + r * sin(t), h); o.append((f(.352 * per - .42, .1), f(.352 * per, .85), f(.352 * per + .42, .1)))
                    V = [p for r in o for p in r]; m.add((V, [x for j in range(n) for x in ((3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4))]), rib, angle=80, solid=False)


def wasl_ring(m, L):
    """The five houses around the dome. Outlines from the map; 10 floors and 50 m for the offices, 12 floors and 55 m for the hotels (Skyscraper Center). The look of the walls is an estimate:
    an open arcade at the foot, pale floor edges, upright blades, some bays behind carved screens."""
    pale, sand, glass, dim, screen, top = st(0xe9e4d8, .6), st(0xcdbb98, .65), st(0x8fa3aa, .16, .45, 7), st(0x6f7f86, .2, .3, 7), st(0xe6dfce, .7, 0, 80), st(0xc9c4b8, .9)
    for k, (i, H, n) in enumerate((('office4', 50, 10), ('hotel', 55, 12), ('hotel2', 55, 12), ('office3', 50, 10), ('office2', 50, 10))):
        P = ccw(plan('wasl_ring', i)); R = np.random.default_rng(45 + k); z0 = 8.4; h = (H - z0 - 1.2) / (n - 2); I = off(P, -1.1); trim = pale if k % 2 == 0 else sand
        if L == 2: shell(m, P, -1.2, H, glass, top); [ribbon(m, P, z0 + j * h - .6, z0 + j * h + .7, trim) for j in range(0, n - 1, 2)]; c = centre(P) if k in (0, 3, 4) else None; c and bx(m, (*c, H + .9), (13, 8, 2.9), sand); None if c else bx(m, (*Vector(P[0]).lerp(Vector(centre(P)), .3), H + .9), (5, 5, 3.6), sand); continue
        shell(m, off(P, -4.2 if L == 0 else -3.2), -1.2, z0, dim); m.add(loft([at(P, z0 - .9), at(P, z0)], True, False), pale, angle=30, solid=False)  # arcade with its ceiling
        for a, b, v, w, l in edges(P, 5):
            c = max(1, round(l / 6.4)); [bx(m, (*(a + v * (.6 + (l - 1.2) * j / c) - w * .6), z0 / 2 - 1), (.95, .95, z0 + .2), pale, math.atan2(v.y, v.x)) for j in range(c + 1)]
        shell(m, I if L == 0 else off(P, -.5), z0, H - 1.2, glass, None)
        for j in range(n - 1): z = z0 + j * h; ledge(m, I if L == 0 else off(P, -.5), z - .35 if j else z - .02, .8 if j else .5, 1.1 if L == 0 else .5, trim)
        for a, b, v, w, l in edges(P, 3):
            c = max(1, round(l / 4.4)); u = l / c
            for e in range(c):
                p = a + v * u * e
                if L == 0:
                    for g in (0, 1, 2): fin(m, p + v * (u * g / 3 + .2) - w * .95, (w.x, w.y), z0, H, .98, .16 if g else .34, trim, back=0, top=False)
                    for j in range(n - 2):
                        if R.random() < .26: z = z0 + j * h + .45; A, B = p + v * .4 - w * .10, p + v * (u + .05) - w * .10; wall(m, tuple(A), tuple(B), z, z + h - .8, screen)
                elif e % 2 == 0: fin(m, p + v * .3 - w * .5, (w.x, w.y), z0, H, .55, .45, trim, back=0, top=False)
        shell(m, P, H - 1.2, H, trim); m.add(loft([at(off(P, -.5), H - .1), at(off(P, -.5), H - 1.0)], False, True), trim, angle=30, solid=False) if L == 0 else None; m.add((at(P, H - .55), [tuple(range(len(P)))]), top, solid=False)
        # plant behind a slatted screen, and the lift house
        a, b, v, w, l = max(edges(P), key=lambda e: e[4]); t = math.atan2(v.y, v.x); c = Vector((float(np.mean([p[0] for p in P])), float(np.mean([p[1] for p in P])))) if k in (0, 3, 4) else a + v * l / 2 - w * 9
        if L == 0:
            bx(m, (*c, H + .9), (15, 8, 2.9), sand, t); [bx(m, (*(c + v * (q * 3.0)), H + 2.6), (2.0, 5.6, .5), st(0x9aa0a2, .5, .4), t) for q in (-2, -1, 0, 1, 2)]
            for q in (-9.6, 9.6): bx(m, (*(c + v * q), H + .4), (2.4, 3.6, 2.0), pale, t)
        else: bx(m, (*c, H + .9), (15, 8, 2.9), sand, t)


# ---------------------------------------------------------------- Alif, the mobility pavilion: three lobes under steel bands, 30 m
def alif(m, L):
    P = round_(plan('alif', 'base'), (132, 66, 30)[L], 2); n = len(P); H = 30; steel, dark, glass, roof = st(0xc9ced1, .24, .92), st(0x33383c, .5, .3), st(0x9fb0b6, .2, .4, 7), st(0xb9b6ad, .85); q = Vector(centre(P)); d = [(Vector(p) - q).length for p in P]; lo, hi = min(d), max(d)
    lift = [1 - smooth(lo + 3, lo + 24, x) for x in d]; z0 = [3.4 + 5.6 * l for l in lift]; z1 = [H - 2.6 * l - 1.2 for l in lift]; N = 19; nr = []  # the skin lifts over the three doors
    for i in range(n): t = Vector(P[(i + 1) % n]) - Vector(P[i - 1]); nr.append(Vector((t.y, -t.x)).normalized())
    bulge = lambda f: 1.6 * sin(pi * min(1, f * 1.15)) - .8 - 1.4 * max(0, f - .85) / .15; R = lambda f, o: [(*(Vector(P[i]) + nr[i] * (bulge(f) + o)), z0[i] + (z1[i] - z0[i]) * f) for i in range(n)]
    shell(m, off(P, -4.2), -1.5, 10, glass)
    if L == 2: skin(m, [R(f, .3) for f in (0, .5, 1)], st(0xc9ced1, .3, .8, 82), angle=60)
    else:
        skin(m, [R(f, -.55) for f in (np.linspace(0, 1, 5))], st(0x8e969b, .4, .6, 82), angle=60); k = N if L == 0 else 9
        for b in range(k):
            f0, f1 = b / k, (b + .74) / k; V = R(f0, -.5) + R(f0 + .004, .55) + R((f0 + f1) / 2, .82) + R(f1, -.45); m.add((V, [(a * n + j, a * n + (j + 1) % n, (a + 1) * n + (j + 1) % n, (a + 1) * n + j) for a in range(3) for j in range(n)]), steel, angle=50, solid=False)
    b = R(0, -.5); c = [(x, y, z) for (x, y), z in zip(off(P, -4.4), [z + .4 for z in z0])]; m.add((b + c, [(j, n + j, n + (j + 1) % n, (j + 1) % n) for j in range(n)]), st(0xd9dcdc, .5, .2), solid=False)
    t = R(1, 0); i_ = off(P, -2.5); m.add((t + [(*p, z + .9) for p, z in zip(i_, z1)] + [(*p, H - 5) for p in i_], [(a * n + j, a * n + (j + 1) % n, (a + 1) * n + (j + 1) % n, (a + 1) * n + j) for a in range(2) for j in range(n)]), steel, angle=30, solid=False); m.add((at(i_, H - 4.6), [tuple(range(n))]), roof, solid=False)
    m.add(lathe([(9, H - 5), (9, H - .4), (0.02, H)], (24, 12, 6)[L]), st(0xaeb6ba, .4, .5), angle=30)
    if L == 0:
        for j in range(0, n, 3): p = Vector(P[j]) - nr[j] * 4.1; fin(m, p, nr[j], 0, z0[j], .35, .25, dark)
        for a in range(5): [bx(m, (18 * cos(2 * pi * a / 5 + e), 18 * sin(2 * pi * a / 5 + e), H - 3.8), (3.2, 2.2, 1.8), st(0xc4c8c8, .6), a) for e in (0, .3)]


# ---------------------------------------------------------------- UAE pavilion: 28 white wings that open over a round hall, like a falcon in flight
def uae_pavilion(m, L):
    white, soft, glass, seam = st(0xf3f2ee, .32, .05, 17), st(0xe6e4dd, .5, 0, 17), st(0x8c9ca4, .15, .4, 7), st(0xcfd2d0, .4, .2); B = plan('uae_pavilion', 'base'); q = (6.0, 14.5); H = 25
    P = round_(B, (56, 32, 14)[L], 2); c0 = Vector(q); prof = [(1.0, -1.5), (1.0, .8), (.985, 3.2), (.93, 6.6), (.80, 10.2), (.60, 13.4), (.38, 15.6), (.17, 16.6)]
    prof = prof if L < 2 else prof[::2] + prof[-1:]; R = [[(*(c0 + (Vector(p) - c0) * f), z) for p in P] for f, z in prof]; skin(m, R[:3] if L < 2 else R, glass if L < 2 else white, angle=50)
    if L < 2: skin(m, R[2:], soft, angle=60)
    n = (32, 18, 7)[L]; m.add(lathe([(10.4, 13), (10.6, 16.4), (9.4, 18.2), (6.4, 19.6), (3.0, 20.2), (.02, 20.4)], n, q, cap0=False), white, angle=50, solid=False); L < 2 and m.add(lathe([(10.8, 15.6), (11.1, 16.0), (10.8, 16.4)], n, q, cap0=False, cap1=False), glass, angle=40, solid=False)
    if L == 0:  # white ribs run over the shell between narrow windows
        for j in range(0, 112): t = 2 * pi * j / 112; i = t / (2 * pi) * len(P); a, b = Vector(P[int(i) % len(P)]), Vector(P[(int(i) + 1) % len(P)]); p = a.lerp(b, i % 1); tubeq(m, [(*(c0 + (p - c0) * f * 1.004), z + .12) for f, z in prof[1:-1]], [.34, .34, .32, .28, .22, .14], white, 3)
    axis = DEG(228); S = (8, 5, 3)[L]
    for s in (-1, 1):
        for k in range(14):
            f = k / 13; a = axis + s * DEG(7 + 124 * f); ln = 55 - 24 * f ** .8; u = Vector((cos(a), sin(a))); t = Vector((-u.y, u.x)); w = 6.3 - 2.0 * f; tip = H - 3.2 * f; rows = []
            for i in range(S + 1):
                g = i / S; r = 9.4 + ln * g; hw = w * (.12 + .5 * smooth(0, .72, g)) * (1 - smooth(.72, 1.0, g) * .97); z = 15.4 + (tip - 15.4) * g ** 1.35 + 1.2 * sin(pi * g); th = 1.5 * (1 - g) + .25; p = c0 + u * r - t * s * w * .5 * g ** 2 * .5
                rows.append([(*(p - t * hw), z), (*p, z + .55 * (1 - g * .6)), (*(p + t * hw), z), (*(p + t * hw * .7), z - th), (*(p - t * hw * .7), z - th)])
            m.add(loft(rows, True, True), white, angle=40, solid=False)
            if L == 0:  # arm under the wing
                p = c0 + u * 9; e = c0 + u * (9.4 + ln * .52); bar(m, (*p, 12), (*e, 15.2 + (tip - 15.4) * .52 ** 1.35 - .4), .35, seam, 6)
    if L < 2:
        a = axis + pi; u = Vector((cos(a), sin(a))); p = c0 + u * 48  # the entrance faces away from the wings
        for s in (-1, 1): e = Vector((-u.y, u.x)) * s * 7; bar(m, (*(p + e), 0), (*(p + e), 6), .4, white, 8)
        V = [rot((x, y), a) for x, y in ((-7, -10), (6, -8.5), (6, 8.5), (-7, 10))]; slab(m, [(p.x + x, p.y + y) for x, y in V], 6, 6.7, white)


# ---------------------------------------------------------------- Terra, the sustainability pavilion: a 135 m dish of solar cells, with its trees of light
def terra(m, L):
    A, B = 67.5, 55.0; rib, under, cell, earth, dark = st(0xb9a98c, .6, .15), st(0xc8b999, .65, .1, 17), st(0x1b2636, .2, .3, 83), st(0xb59e78, .95), st(0x3a3c3c, .6); n = (72, 36, 16)[L]; hole = (-3.0, -6.0)
    prof = [(.13, .5), (.135, 4), (.16, 8), (.23, 12), (.36, 15.6), (.55, 18.4), (.78, 20.6), (.97, 22.2), (1.0, 22.8)]; prof = prof if L == 0 else prof[::2]
    E = lambda f, z, k=1: [(A * f * cos(2 * pi * j / n) * k + hole[0] * (1 - f), B * f * sin(2 * pi * j / n) * k + hole[1] * (1 - f), z) for j in range(n)]
    skin(m, [E(f, z) for f, z in prof], under, angle=60); top = [(1.0, 22.8), (1.004, 23.6), (.985, 23.7), (.80, 21.9), (.58, 20.0), (.38, 17.4), (.24, 13.6), (.18, 9.6)]; top = top if L == 0 else top[::2] + top[-1:]
    R = [E(f, z) for f, z in top]; V, F = loft(R, False, False); uv = [[(V[i][0], V[i][1]) for i in f] for f in F]; k = n * (2 if L == 0 else 1); m.add((V, F[:k]), rib, angle=40, solid=False); m.add((V, F[k:]), cell, angle=70, solid=False, uv=uv[k:])
    if L == 0:  # steel ribs swirl up the funnel
        for s in (-1, 1):
            for j in range(26):
                P = []
                for f, z in prof[1:]: t = 2 * pi * j / 26 + s * 1.1 * f; P.append((A * f * cos(t) * .998 + hole[0] * (1 - f), B * f * sin(t) * .998 + hole[1] * (1 - f), z - .28))
                tubeq(m, P, [.42 - .03 * i for i in range(len(P))], rib, 3)
    # the hall below: low walls of local stone under planted roofs
    for a0, a1, r0, r1, h in ((-.5, 1.15, .32, .82, 8.5), (1.45, 2.75, .34, .86, 9.5), (3.0, 4.25, .36, .80, 7.5), (4.6, 5.55, .34, .84, 9)):
        q = (9, 6, 3)[L]; P = [(A * r1 * cos(t), B * r1 * sin(t)) for t in np.linspace(a0, a1, q)] + [(A * r0 * cos(t), B * r0 * sin(t)) for t in np.linspace(a1, a0, q)]; b = ccw([tuple(p) for p in P])
        skin(m, [at(b, -1.5), at(off(b, -.9), h)], st(0xb7a07a, .92, 0, 12), cap1=st(0x77794f, .95), angle=30)
        if L == 0:
            for i, p in enumerate(b): v = Vector(b[(i + 1) % len(b)]) - Vector(p); nn = (v.y, -v.x); [fin(m, Vector(p) + v * f, nn, 0, h - 1.6 - f, .28, .75, st(0x20282c, .15, .3, 7), 1.0) for f in (.32, .5, .68)] if v.length > 6 else None
    for j, (x, y) in enumerate(PLANS['terra']['trees'][:: 1 if L < 2 else 2]):  # discs of solar cells on slender trunks, they turn to the sun
        h = 11.0; k = (14, 9, 6)[L]; tilt = .28; r = 6.3 if L < 2 else 7.5; X = x - 1.6; Q = lambda r_, z: [(X + r_ * cos(2 * pi * i / k) * cos(tilt), y + r_ * sin(2 * pi * i / k), h + z - r_ * cos(2 * pi * i / k) * sin(tilt)) for i in range(k)]
        tubeq(m, [(x + 1.5, y, -1), (x + 1.3, y, 4), (x + .3, y, 8.4), (X, y, h)], [.5, .36, .28, .24], dark, (6, 4, 3)[L]); V = Q(r, .2); m.add((V, [tuple(range(k))]), cell, solid=False, uv=[[(p[0], p[1]) for p in V]]); m.add(loft([Q(r * .3, -.8), Q(r, 0), Q(r, .2)], True, False), rib, angle=30, solid=False)
        if L == 0: [bar(m, (X, y, h - .6), p, .07, dark, 3) for p in Q(r, 0)[::2]]


# ---------------------------------------------------------------- Entry portal: a door 21 m high woven from dark carbon rods
def expo_portal(m, L):
    rod = st(0x2a2c2e, .45, .3); W, H, D = 15.0, 21.0, 5.2; gate = 10.4
    def lattice(a, b, z0, z1, dz=2.625):  # crossed rods in the wall from a to b
        a, b = Vector(a), Vector(b); l = (b - a).length; nx = max(1, round(l / dz)); nz = max(1, round((z1 - z0) / dz)); P = lambda i, k: (*a.lerp(b, i / nx), z0 + (z1 - z0) * k / nz); r = (.085, .12, .2)[L]
        for i in range(-nz, nx):
            for s in (0, 1):
                k0 = max(0, -i); k1 = min(nz, nx - i)
                if k1 > k0: p, q = P(i + k0, k0), P(i + k1, k1); f = lambda e: (*(a + b - Vector(e[:2])), e[2]); p, q = (p, q) if s == 0 else (f(p), f(q)); bar(m, p, q, r, rod, 4 if L == 0 else 3)
        for p, q in ((P(0, 0), P(nx, 0)), (P(0, nz), P(nx, nz)), (P(0, 0), P(0, nz)), (P(nx, 0), P(nx, nz))): bar(m, p, q, r * 1.7, rod, 4)
    step = (1.3125, 2.625, 5.25)[L]
    for s in (-1, 1):
        x0, x1 = s * gate, s * W
        for y in ((-D, -D * .35, D * .35, D) if L == 0 else (-D, D)): lattice((x0, y), (x1, y), -1.0 if False else 0, H, step)
        for x in (x0, x1): lattice((x, -D), (x, D), 0, H, step)
        c = (s * gate, -D); e = (s * (gate + 1.4), -D - 10.2); lattice(c, e, .4, H - .4, step); L == 0 and lattice((c[0] + s * .9, c[1]), (e[0] + s * .9, e[1]), .4, H - .4, step)  # the door leaves stand open
    for y in (-D, D): lattice((-gate, y), (gate, y), H - 2.625, H, step)
    slab(m, [(-W - .6, -D - .6), (W + .6, -D - .6), (W + .6, D + .6), (-W - .6, D + .6)], -1.5, .12, st(0xbfb8a8, .85))


# ---------------------------------------------------------------- shared fronts
def ribbon(m, P, z0, z1, style, o=.12):
    """A band laid on the walls of an outline."""
    for a, b in zip(P, P[1:] + P[:1]): v = (Vector(b) - Vector(a)).normalized() if math.dist(a, b) > .05 else None; v is not None and wall(m, tuple(Vector(a) + Vector((v.y, -v.x)) * o), tuple(Vector(b) + Vector((v.y, -v.x)) * o), z0, z1, style)
def edges(P, least=3.0):
    for a, b in zip(P, P[1:] + P[:1]):
        l = math.dist(a, b)
        if l >= least: v = (Vector(b) - Vector(a)) / l; yield Vector(a), Vector(b), v, Vector((v.y, -v.x)), l
def box_house(m, P, h, body, trim, roof=ROOF, sk=True): b = ccw(P); shell(m, b, -1.2, h, body, roof); sk and ledge(m, b, h - .3, .8, .35, trim); return b
def inside(P, x, y):
    c = False
    for (x0, y0), (x1, y1) in zip(P, P[1:] + P[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c
def along(C, dy=0.0):
    """bend for text(): lettering that follows a curve of points from left to right, measured from its middle."""
    C = [Vector(p) for p in C]; s = [0.0]
    for a, b in zip(C, C[1:]): s.append(s[-1] + (b - a).length)
    def f(u): t = min(max(u + s[-1] / 2, 0), s[-1]); i = min(len(C) - 2, max(0, int(np.searchsorted(s, t)) - 1)); v = (C[i + 1] - C[i]).normalized(); p = C[i] + v * (u + s[-1] / 2 - s[i]); return p.x, p.y + dy, 0, math.atan2(v.y, v.x)
    return f
def gear(m, P, z, n, seed=1):
    """Air handlers and ducts on a flat roof."""
    rr = np.random.default_rng(seed); X, Y = zip(*P); c = centre(P)
    for _ in range(n):
        x, y = c[0] + (rr.uniform(min(X), max(X)) - c[0]) * .55, c[1] + (rr.uniform(min(Y), max(Y)) - c[1]) * .55; w = rr.uniform(2, 5)
        if not all(inside(P, x + a, y + b) for a in (-w, w * 1.6) for b in (-w * .6, w * .6)): continue
        bx(m, (x, y, z + .9), (w, w * .6, 1.8), st(0xc2c5c4, .5, .3)); bx(m, (x + w, y, z + .35), (w, .8, .7), st(0xaeb2b1, .5, .4))


# ---------------------------------------------------------------- 46 Motiongate: the gate house, front to -y, and the great studio hall
def motiongate(m, L):
    cream, sand, gold, teal, dark, glow, bulbs = st(0xe8dcc0, .6, 0, 17), st(0xd2bd93, .65, 0, 17), st(0xd8a545, .32, .75), st(0x2b7f86, .35, .2, 17), st(0x2c2a2a, .5), lamp(0xffd38a), st(0xb23a2e, .5, 0, 84); PL = {k: ccw(plan('motiongate', k)) for k in ('mid', 'left', 'right', 'lodge')}
    for k, h in (('left', 10.5), ('right', 10.5), ('lodge', 12)):  # wings that curve around the plaza
        b = box_house(m, PL[k], h, cream, gold); L < 2 and ledge(m, b, 4.4, .5, .5, sand); ribbon(m, b, h - 2.6, h - 1.0, teal)
        if L < 2:
            for a, e, v, n, l in edges(b, 4):
                c = max(1, int(l / 5))
                for i in range(c):
                    p = a + v * l * (i + .5) / c; ang = math.atan2(v.y, v.x); fin(m, a + v * l * i / c, n, 0, h + .9, .45, .8, sand)
                    if L == 0: arch(m, *(p + n * .1), .2, 2.5, 3.6, .3, gold, ang, 4, 0, GLASS, .22); bx(m, (*(p + n * .12), 6.2), (2.2, .2, 1.8), dark, ang); bx(m, (*(p + n * .3), 7.25), (2.7, .5, .25), sand, ang)
                    else: bx(m, (*(p + n * .1), 2), (2.5, .2, 3.4), dark, ang)
    # the gate: a stepped screen with a tall arch, set across the covered way
    cx, y = centre(PL['mid'])[0], -5.0; T = ((6.2, 9.0, 8.6), (9.0, 12.6, 11.5), (12.6, 16.0, 9.0))
    for s in (-1, 1):
        for i, (a, b, h) in enumerate(T):
            x = cx + s * (a + b) / 2; d = 5.2 - i * .7; shell(m, ccw([(x - (b - a) / 2, y - d / 2), (x + (b - a) / 2, y - d / 2), (x + (b - a) / 2, y + 3), (x - (b - a) / 2, y + 3)]), -1.2, h, (sand, cream, sand)[i], sand)
            if L < 2:
                for u in (-.28, 0, .28): fin(m, (x + u * (b - a), y - d / 2), (0, -1), 3.2, h + (1.6 - abs(u) * 3 if i == 1 else .5), .38, .34, gold)
                bx(m, (x, y - d / 2 - .2, 1.4), (b - a, .6, 2.8), teal); bx(m, (x, y, h + .25), (b - a + .5, d + .5, .5), gold)
                if i == 1: m.add(lathe([(1.1, h + .4), (1.25, h + 1.2), (.5, h + 2.0), (.42, h + 3.6), (.9, h + 4.2), (.05, h + 5.6)], (12, 7)[L], (x, y - .6)), gold, angle=40, solid=False)
                bx(m, (x, y - d / 2 - .45, 5.2), (.5, .35, 2.2), glow)
    n = (48, 24, 10)[L]; R = 11.8; zc = 14.2; red = st(0xa8322a, .45, .1, 17)  # the gate is a film reel as high as a house: two rims, round holes, the film wound between them
    def disc_ring(r0, r1, y0, y1, style, k=n, a0=0.0, a1=2 * pi): V = [[(cx - r0 * cos(t), y0, zc + r0 * sin(t)), (cx - r1 * cos(t), y0, zc + r1 * sin(t)), (cx - r1 * cos(t), y1, zc + r1 * sin(t)), (cx - r0 * cos(t), y1, zc + r0 * sin(t))] for t in np.linspace(a0, a1, k + 1)]; m.add(loft(V, a1 - a0 < 6, a1 - a0 < 6), style, angle=35)
    lo, hi = -.62, pi + .62  # open at the foot, that is where people walk through
    for y0 in ((y - 3.4, y + 1.0) if L < 2 else (y - 3.4,)): disc_ring(R - 1.5, R, y0, y0 + .9, gold, n, lo, hi); disc_ring(1.2, 3.4, y0, y0 + .9, gold, n // 2)
    disc_ring(R - 3.0, R - 1.4, y - 2.6, y + 1.2, dark, n, lo + .06, hi - .06)
    for j in range(5):
        t = pi / 2 + (j - 2) * 2 * pi / 5
        for y0 in ((y - 3.4, y + 1.0) if L < 2 else (y - 3.4,)):
            for e in (-.24, .24) if 0 < j < 4 else (): bar(m, (cx - 2.8 * cos(t + e * 1.2), y0 + .45, zc + 2.8 * sin(t + e * 1.2)), (cx - (R - 1.1) * cos(t + e), y0 + .45, zc + (R - 1.1) * sin(t + e)), .52, cream, (8, 5, 4)[L])
        if L < 2: u = t + pi / 5; j != 2 and [m.add(box((cx - 6.4 * cos(u) + 1.7 * cos(q), y - 3.0, zc + 6.4 * sin(u) + 1.7 * sin(q)), (.3, .3, .3)), glow, solid=False) for q in np.linspace(0, 2 * pi, 9)[:-1]]
    if L < 2:
        for t in np.linspace(lo + .05, hi - .05, 44 if L == 0 else 20): m.add(box((cx - (R - .7) * cos(t), y - 3.55, zc + (R - .7) * sin(t)), (.36, .3, .36)), glow, solid=False)
    for s_ in (-1, 1):  # the film runs off the reel to both sides as a roof over the ticket halls
        q = (20, 10, 3)[L]; P_ = [(cx + s_ * (6.4 + 25 * f), 16.2 - 9.2 * sin(min(1, f * 1.5) * pi / 2) + 2.6 * sin(f * pi * 1.6) * f + (2.2 if f > .92 else 0) * 0) for f in np.linspace(0, 1, q + 1)]
        for a_, b_, sty in ((-3.2, -2.4, dark), (-2.4, 2.2, red), (2.2, 3.0, dark)): sheet(m, [[(x, y - .6 + o, z) for x, z in P_] for o in (a_, b_)], sty, angle=60)
        if L == 0:
            for (x0, z0), (x1, z1) in zip(P_, P_[1:]):
                for f in (.25, .75): [bx(m, (x0 + (x1 - x0) * f, y - .6 + o, z0 + (z1 - z0) * f), (.5, .42, .32), cream) for o in (-2.8, 2.6)]
        for f in (.45, .95): i = int(f * q); bar(m, (P_[i][0], y - .6, -1), (P_[i][0], y - .6, P_[i][1]), .3, gold, 6 if L == 0 else 4)
    b = PL['mid']; F = [min((p.y + (q.y - p.y) * (x - p.x) / (q.x - p.x) for p, q, v, nn, l in edges(b, .05) if min(p.x, q.x) <= x <= max(p.x, q.x) and abs(q.x - p.x) > .01), default=y) for x in np.linspace(cx - 9.5, cx + 9.5, (15, 8, 5)[L])]; C = [(x, f - 1.5) for x, f in zip(np.linspace(cx - 9.5, cx + 9.5, len(F)), F)]
    rows = [[(x, f, z) for x, f in C] for z in (9.0, 12.6)]; sheet(m, rows, bulbs, lambda i, j: (19 * j / (len(C) - 1), 3.6 * i), two=True, angle=20); L < 2 and [tubeq(m, r, .26, gold) for r in rows]  # the board with bulbs
    if L < 2: text(m, 'MOTIONGATE', (0, 0, 10.05), 1.75, lamp(0xfff1cc), d=.22, fat=.02, bend=along(C, -.08)); text(m, 'DUBAI', (cx, y - 4.0, 12.75), .8, gold, d=.12)
    b = PL['mid']; slab(m, b, 9.4, 10.3, cream); ledge(m, b, 9.2, 1.4, .5, gold)
    for a, e, v, nn, l in edges(b, 5): [bar(m, (*(a + v * l * f), -1), (*(a + v * l * f), 9.4), .42, cream, (8, 5, 3)[L]) for f in (.02, .5)]
    # own sculpture in front: a film strip that winds up around a mast
    fx, fy = cx - 1, 9.5; m.add(lathe([(6.2, -1), (6.2, .8), (5.7, .9), (5.6, .5), (1.6, .5), (1.2, 2.0), (.45, 2.4), (.3, 11.5)], (24, 12, 6)[L], (fx, fy)), st(0xcdbf9f, .6, 0, 17), angle=30, solid=False)
    k = (60, 26, 10)[L]; H = lambda t, z: (fx + (2.0 + 1.1 * sin(t * pi)) * cos(t * 4.6 * pi), fy + (2.0 + 1.1 * sin(t * pi)) * sin(t * 4.6 * pi), 2.6 + 9 * t + z); sheet(m, [[H(i / k, z) for i in range(k + 1)] for z in (0, 1.25)], gold, angle=70)
    if L == 0:
        for i in range(0, k, 1):
            for z in (.12, .98): a, b_ = Vector(H((i + .25) / k, z)), Vector(H((i + .75) / k, z)); d = (a - Vector((fx, fy, a.z))).normalized() * .05; quad(m, [tuple(a + d), tuple(b_ + d), tuple(b_ + d + Vector((0, 0, .16))), tuple(a + d + Vector((0, 0, .16)))], dark)


def motiongate_hall(m, L):
    P = ccw(plan('motiongate_hall', 'base')); H = 21; sand, tan, brown, dark = st(0xd9c8a6, .8, 0, 12), st(0xbfa577, .8, 0, 12), st(0x7d5f42, .8, 0, 12), st(0x3b3f41, .5, .3); shell(m, P, -1.5, H, sand, st(0xe9e6dc, .8))
    if L == 2: bx(m, (0, 0, H + .9), (12, 7, 1.8), STEEL); return
    ledge(m, P, H - .4, 1.3, .3, tan); ribbon(m, P, 0, 2.6, brown)
    for i, (a, b, v, n, l) in enumerate(edges(P, 8)):
        c = max(1, round(l / 11)); ang = math.atan2(v.y, v.x)
        for k in range(c + 1): fin(m, a + v * l * k / c, n, 0, H + .8, .7, 1.3, tan)
        for k in range(c):
            p = a + v * l * (k + .5) / c; j = (k * 7 + i * 3) % 5
            if j < 2: bx(m, (*(p + n * .15), 11 + j), (l / c - 2.6, .4, 15), (brown, tan)[j], ang)
            if L == 0:
                bx(m, (*(p + n * .2), H - 3.2), (l / c - 3, .5, .9), dark, ang)
                if j == 3: bx(m, (*(p + n * .1), 2.6), (5, .35, 5.2), dark, ang); [bx(m, (*(p + n * .32), z), (5, .12, .1), STEEL, ang) for z in (.9, 1.8, 2.7, 3.6, 4.5)]
                if j == 4: bx(m, (*(p + n * .1), 1.3), (1.6, .3, 2.6), dark, ang); bx(m, (*(p + n * .9), 2.9), (3, 1.8, .15), STEEL, ang)
    gear(m, P, H, 26 if L == 0 else 10); [bx(m, (x, y, H + .5), (46, 2.4, 1.0), st(0xcfd3d2, .3, .2)) for x in (-45, 25) for y in range(-60, 61, 24)]


# ---------------------------------------------------------------- 47 Legoland Dubai: the gate and shops in toy bricks, front to -y
RED_, YEL, BLU, GRN, WHT, ORA = (0xc4251c, 0xf2b705, 0x1457a8, 0x2f8f3a, 0xeeeeea, 0xe8711a); GRY = 0xa9a396
def brick(h): return st(h, .28, 0, 87)
def studs(m, x0, y0, w, d, z, style, step=1.6, r=.48, h=.34, n=8):
    for i in range(max(1, int(w / step))):
        for j in range(max(1, int(d / step))): c = (x0 - w / 2 + (i + .5) * w / max(1, int(w / step)), y0 - d / 2 + (j + .5) * d / max(1, int(d / step))); m.add(lathe([(r, z), (r, z + h)], n, c, cap0=False), style, angle=50, solid=False)
def tower(m, x, y, w, h, cols, L, a=0):
    """A pillar of big bricks in several colours, studs on top."""
    k = len(cols); z = -1.0
    for i, c in enumerate(cols): z1 = h * (i + 1) / k; e = w * (1.0 if i % 2 else 1.06); bx(m, (x, y, (z + z1) / 2), (e, e, z1 - z), brick(c), a); z = z1
    if L == 0 and a == 0: studs(m, x, y, w, w, h, brick(cols[-1]))
def legoland_dubai(m, L):
    PL = {k: ccw(plan('legoland_dubai', k)) for k in PLANS['legoland_dubai']}; gx, gy = PLANS['legoland_dubai']['gate'][0]
    for s in (-1, 1): tower(m, gx + s * 9.2, gy, 3.6, 13, (RED_, YEL, BLU, YEL, RED_), L); tower(m, gx + s * 12.8, gy + .4, 2.8, 8.5, (BLU, GRN, YEL), L); tower(m, gx + s * 15.6, gy + .8, 2.4, 5, (YEL, RED_), L)
    n = (14, 8, 4)[L]; V = []
    for t in np.linspace(0, pi, n + 1): c, e = cos(t), sin(t); V.append([(gx - 7.4 * c, gy - 1.6, 6.6 + 4.6 * e), (gx - 9.6 * c, gy - 1.6, 6.6 + 8.2 * e), (gx - 9.6 * c, gy + 1.6, 6.6 + 8.2 * e), (gx - 7.4 * c, gy + 1.6, 6.6 + 4.6 * e)])
    m.add(loft(V, True, True), brick(YEL), angle=25); bx(m, (gx, gy - .3, 14.6), (17.2, 2.4, 4.0), brick(RED_)); L == 0 and studs(m, gx, gy - .3, 17.2, 2.4, 16.6, brick(RED_)); 
    if L < 2:
        for i, ch in enumerate('LEGOLAND'): u = gx + (i - 3.5) * 2.02; bx(m, (u, gy - 1.75, 14.6), (1.8, .5, 2.7), st((BLU, GRN, ORA, BLU, YEL, GRN, ORA, BLU)[i], .3), 0, .08 if L == 0 else 0); text(m, ch, (u, gy - 2.0, 13.75), 1.7, lamp(0xfffbef), d=.12, fat=.03)
        for i in range(7): t = pi * (i + .5) / 7; tower(m, gx - 9.6 * cos(t), gy - 1.2, .9, .6, (RED_,), 1) if False else m.add(box((gx - 8.5 * cos(t), gy - 1.75, 6.6 + 6.4 * sin(t)), (1.1, .4, 1.1)), brick((BLU, RED_, GRN)[i % 3]), solid=False)
    cols = dict(shop=(YEL, 11, RED_), shop2=(BLU, 9, YEL), guest=(RED_, 7, WHT), guest2=(GRN, 6.5, YEL), hall=(WHT, 9, BLU), office=(WHT, 8, RED_), store=(GRN, 9, YEL))
    for k, (c, h, t) in cols.items():  # shops around the first square
        b = ccw(PL[k]); shell(m, b, -1.2, h, brick(c), st(0xdad7ce, .8)); ribbon(m, b, h - 1.6, h, brick(t), .25)
        if L == 2: continue
        ledge(m, b, h - .2, .7, .3, brick(t))
        for i, (a, e, v, nn, l) in enumerate(edges(b, 6)):
            c2 = max(1, int(l / 7)); ang = math.atan2(v.y, v.x)
            for q in range(c2):
                p = a + v * l * (q + .5) / c2; bx(m, (*(p + nn * .05), 2.3), (4.4, .3, 3.6), GLASS, ang)
                if L == 0: bx(m, (*(p + nn * .9), 4.5), (5.2, 1.9, .3), brick((RED_, BLU, YEL, GRN)[(q + i) % 4]), ang); [bx(m, (*(p + v * u + nn * .14), 2.3), (.2, .3, 3.7), st(WHT, .4), ang) for u in (-2.2, 0, 2.2)]; bx(m, (*(p + nn * .3), h + 1.0), (2.2, .9, 1.4), brick((GRN, YEL, RED_)[q % 3]), ang)
    if L < 2: b = PL['shop']; a, e, v, nn, l = max(edges(b, 6), key=lambda q: q[3].dot(Vector((0, -1)))); p = a.lerp(e, .5) + nn * .3; text(m, 'THE BIG SHOP', (*p, 7.0), 1.4, st(WHT, .4, 0, 11), math.atan2(v.y, v.x))


# ---------------------------------------------------------------- Miniland: the round hall of the town of small models
def legoland_miniland(m, L):
    P = round_(plan('legoland_miniland', 'base'), (64, 32, 16)[L], 1); c = centre(P); white, rib, glass = st(0xf4f3ee, .55, 0, 17), st(0xdedfdb, .4, .3), st(0x8fa3ab, .2, .4, 7); shell(m, P, -1.5, 8, st(0xe9d9a8, .6, 0, 87), None)
    if L < 2: ledge(m, P, 7.4, 1.0, .5, brick(RED_)); ribbon(m, P, 2.2, 5.6, glass, .15); fins(m, P, 5.0, 0, 8, .5, .6, brick(YEL))
    prof = [(1, 8.2), (.97, 10.4), (.90, 13.0), (.78, 16.2), (.62, 19.4), (.44, 22.2), (.26, 24.2), (.10, 25.0)]; prof = prof if L < 2 else prof[::2] + prof[-1:]; skin(m, [[(*(Vector(c) + (Vector(p) - Vector(c)) * f), z) for p in P] for f, z in prof], white, cap1=rib, angle=60)
    if L < 2:
        n = len(P)
        for j in range(0, n, 2 if L == 0 else 4): tubeq(m, [(*(Vector(c) + (Vector(P[j]) - Vector(c)) * f), z + .15) for f, z in prof], .28, rib, 3)
        m.add(lathe([(5.4, 24.6), (5.4, 26.2), (.1, 27)], (20, 10)[L], c), rib, angle=40)
    else: m.add(lathe([(5.4, 24.2), (5.4, 26.2), (.1, 27)], 6, c), rib, angle=40)


# ---------------------------------------------------------------- the castle in the Kingdoms part
def legoland_castle(m, L):
    P = ccw(plan('legoland_castle', 'base')); stone, light, roof, dark = st(0xb8b2a4, .8, 0, 87), st(0xcfc9ba, .8, 0, 87), st(0x24539a, .4), st(0x2a2624, .7); shell(m, P, -1.2, 8.5, stone, st(0x9c968a, .85))
    def merlons(b, z, w=1.0, o=.0):
        for a, e, v, nn, l in edges(b, 2.0): [bx(m, (*(a + v * (i + .5) * l / max(1, int(l / (2 * w)))), z + .55), (w, .7, 1.1), light, math.atan2(v.y, v.x)) for i in range(max(1, int(l / (2 * w))))]
    if L == 0: merlons(P, 8.5)
    elif L == 1: ledge(m, P, 8.3, 1.0, .2, light)
    if L < 2: a, b, v, nn, l = max(edges(P, 4), key=lambda e: e[4] * (e[3].y < -.7)); p = (a + b) / 2; ang = math.atan2(v.y, v.x); arch(m, *(p + nn * .1), 0, 5.4, 6.4, .7, light, ang, 7, 1, st(0x5a3a22, .7), .6); [tower(m, *(p + v * s * 5.2 + nn * .6), 2.4, 11, (GRY, 0xd8d3c6, GRY), 1, ang) for s in (-1, 1)]
    X, Y = zip(*P); cx, cy = centre(P); rr = [(p, 2.6, 13.5) for p in PLANS['legoland_castle']['towers']] + [((cx - 4, cy + 2), 4.4, 24), ((cx + 9, cy - 3), 3.0, 19), ((cx - 13, cy - 4), 2.6, 17)]
    for i, (p, r, h) in enumerate(rr):
        n = (14, 8, 5)[L]; m.add(lathe([(r, -1.2), (r, h - 1.4), (r * 1.22, h - .4), (r * 1.22, h + 1.2)], n, p, cap0=False), light if i % 2 else stone, angle=30, solid=False)
        m.add(lathe([(r * 1.4, h + 1.1), (r * .72, h + r * 1.6), (.04, h + r * 3.0)], n, p), st((0x24539a, 0xb3261e)[i % 2], .4), angle=40, solid=False)
        if L == 2 and h == 24: bar(m, (*p, h + r * 3 - .3), (*p, h + r * 3 + 2.2), .1, STEEL, 3)
        if L < 2: bar(m, (*p, h + r * 3.0 - .3), (*p, h + r * 3.0 + 2.2), .06, STEEL, 3); quad(m, [(p[0], p[1], h + r * 3 + 1), (p[0] + 1.9, p[1], h + r * 3 + 1.3), (p[0], p[1], h + r * 3 + 2)], st(YEL, .6)); quad(m, [(p[0], p[1] + .03, h + r * 3 + 2), (p[0] + 1.9, p[1] + .03, h + r * 3 + 1.3), (p[0], p[1] + .03, h + r * 3 + 1)], st(YEL, .6))
        if L == 0: [fin(m, (p[0] + r * cos(t), p[1] + r * sin(t)), (cos(t), sin(t)), z, z + 1.6, .06, .5, dark, .2) for t in np.arange(0, 2 * pi, pi / 2.5) for z in np.arange(4, h - 2, 5)]


# ---------------------------------------------------------------- the hotel in bricks: four floors, each wing in its own colours
def legoland_hotel(m, L):
    P = ccw(plan('legoland_hotel', 'base')); H = 19; w0, glass = st(0xf0ead8, .5, 0, 87), st(0x9fc0cc, .2, .4, 7); shell(m, P, -1.2, H, w0, st(0xd8d4c8, .85)); cols = (RED_, YEL, BLU, GRN, ORA)
    ribbon(m, P, 0, 4.2, brick(RED_), .2)
    for i, (a, b, v, n, l) in enumerate(edges(P, 5)):
        c = max(1, round(l / 4.6)); ang = math.atan2(v.y, v.x); w = l / c
        for k in range(c):
            p = a + v * w * (k + .5); q = (k // 2 + i) % 5
            if L < 2 and k % 4 in (0, 1): bx(m, (*(p + n * .2), H / 2 + 2.6), (w, .9, H - 5.2 + (2.4 if k % 8 < 2 else 0)), brick(cols[q]), ang)
            if L == 2:
                if k % 4 == 0: bx(m, (*(p + v * w * .5 + n * .2), H / 2 + 2), (w * 2, .9, H - 4), brick(cols[q]), ang)
                continue
            for f in range(4):
                z = 6.2 + 3.7 * f if f < 4 else 0
                if z > H - 1.4: continue
                o = n * (.72 if k % 4 in (0, 1) else .1); bx(m, (*(p + o), z), (2.3, .14, 1.9), glass, ang)
                if L == 0: bx(m, (*(p + o * 1.0), z - 1.1), (2.8, .5, .25), st(WHT, .4), ang); bx(m, (*(p + o), z + 1.1), (2.8, .4, .25), st(WHT, .4), ang)
            bx(m, (*(p + n * .25), 2.0), (w - 1.4, .2, 3.0), glass, ang)
    if L < 2: ledge(m, P, H - .2, 1.0, .5, brick(YEL)); ledge(m, P, 4.1, .5, .5, brick(YEL)); gear(m, P, H, 24 if L == 0 else 12, 3)
    bx(m, (*P[0], H + .4), (2.6, 2.6, 2.8), brick(RED_))
    x, y = PLANS['legoland_hotel']['door'][0]; ang = PLANS['legoland_hotel']['door'][1][0]; u = Vector((cos(ang), sin(ang))); nn = Vector((u.y, -u.x)); p = Vector((x, y)) + nn * 4  # porch
    for s in (-1, 1): q = p + u * s * 6 + nn * 3; tower(m, q.x, q.y, 1.8, 5.7, (RED_, YEL, BLU), 1, ang)
    bx(m, (*p, 6.2), (16, 11, 1.1), brick(YEL), ang); bx(m, (*(p + nn * 5.6), 7.5), (13.5, .9, 2.2), brick(RED_), ang); L < 2 and text(m, 'LEGOLAND HOTEL', (*(p + nn * 6.1), 6.85), 1.02, lamp(0xfffbef), ang)


# ---------------------------------------------------------------- 48 the water park: slide towers, slides, wave pool canopy
def legoland_water_park(m, L):
    teal, steel = st(0x1f9fb8, .3), st(0xdfe3e4, .4, .4); D = PLANS['legoland_water_park']; wat = st(0x4fb7c9, .06, .1)
    def pool(x, y, r):
        n = (20, 12, 6)[L]; m.add(lathe([(r + .5, -1), (r + .5, .55), (r, .55), (r, .3)], n, (x, y), cap0=False), st(0xe9dcc0, .7), angle=30, solid=False); m.add(lathe([(r, .31), (.02, .32)], n, (x, y), False, False), wat, angle=60, solid=False)
    def slide(P, r, c):
        """An open half pipe along a smooth path."""
        Q = [Vector(p) for p in P]
        for _ in range((3, 2, 1)[L]): Q = [Q[0]] + [q for a, b in zip(Q, Q[1:]) for q in (a.lerp(b, .25), a.lerp(b, .75))] + [Q[-1]]
        k = (6, 4, 2)[L]; rows = []
        for i, p in enumerate(Q):
            t = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]); u = Vector((t.y, -t.x, 0)); u = u.normalized() if u.length > 1e-4 else Vector((1, 0, 0)); rows.append([tuple(p + u * r * -cos(pi * j / k) + Vector((0, 0, r * (.55 - sin(pi * j / k))))) for j in range(k + 1)])
        sheet(m, rows, st(c, .22), angle=70)
        if L == 0:
            for i in range(4, len(Q) - 2, 9):
                if Q[i].z > 2: bar(m, (Q[i].x, Q[i].y, -1), (Q[i].x, Q[i].y, Q[i].z - r * .5), .16, steel, 5)
    for i, (p, h) in enumerate(zip(D['towers'], (14, 11, 9, 9))):  # stair towers with a roof like a brick
        x, y = p; w = 6.4; cs = [(x + a * w / 2, y + b * w / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for q in cs: bar(m, (*q, -1), (*q, h + 3.2), .26, st((RED_, YEL, BLU, GRN)[i], .3), (6, 4, 3)[L])
        for z in ((h * .33, h * .66, h) if L < 2 else (h,)): bx(m, (x, y, z), (w + 1.4, w + 1.4, .35), st(0xb99c6a, .7)); L == 0 and [bx(m, (x + a * (w / 2 + .6), y + b * (w / 2 + .6), z + .7), (.1 if a else w + 1.2, .1 if b else w + 1.2, 1.0), steel) for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1))]
        bx(m, (x, y, h + 3.7), (w + 2, w + 2, 1.2), brick((YEL, RED_, YEL, ORA)[i])); L == 0 and studs(m, x, y, w + 2, w + 2, h + 4.3, brick((YEL, RED_, YEL, ORA)[i]), 2.0, .6, .4)
        if L < 2:
            for k in range(int(h / 1.83)): a, b = ((-1, 1) if k % 2 else (1, -1)); m.add(box((x + w / 2 + 2.2, y, .9 + k * 1.83), (1.5, 6.6, .22)), st(0x9b8358, .7), solid=False) if False else bar(m, (x + w / 2 + 1.6 + (k % 2) * 1.4, y - a * 3, k * 1.83), (x + w / 2 + 1.6 + (k % 2) * 1.4, y + a * 3, (k + 1) * 1.83), .34, st(0x9b8358, .7), 4)
    t0, t1, t2, t3 = [Vector(p) for p in D['towers']]; [pool(t.x + a, t.y + b, r) for t, a, b, r in ((t0, -38, -12.5, 5.5), (t1, -37.5, 1, 4.5), (t2, 0, -25, 3), (t3, -5.5, -9, 3))]; S = lambda t, h, L_: [(t.x + a, t.y + b, h * z) for a, b, z in L_]
    slide(S(t0, 14, [(-3, 0, 1), (-9, 1, .92), (-16, -2, .8), (-22, -10, .64), (-14, -16, .5), (-8, -9, .38), (-16, -4, .26), (-27, -8, .12), (-36, -9, .03)]), 1.15, RED_); slide(S(t0, 14, [(-2, -3, 1), (-5, -10, .9), (-12, -13, .78), (-22, -4, .62), (-27, -14, .46), (-20, -21, .32), (-30, -20, .16), (-38, -16, .03)]), 1.15, 0x2a78c8)
    slide(S(t1, 11, [(-3, 0, 1), (-10, 1, .8), (-18, 2, .45), (-26, 2, .22), (-36, 1, .03)]), .9, YEL); slide(S(t1, 11, [(-3, 2, 1), (-10, 3.2, .8), (-18, 4.2, .45), (-26, 4.2, .22), (-36, 3.2, .03)]), .9, GRN); slide(S(t1, 11, [(-3, -2, 1), (-10, -1.2, .8), (-18, -.2, .45), (-26, -.2, .22), (-36, -1.2, .03)]), .9, ORA)
    slide(S(t2, 9, [(0, -3, 1), (3, -9, .85), (10, -12, .65), (14, -20, .4), (8, -26, .2), (0, -24, .03)]), 1.1, 0x2a78c8); slide(S(t3, 9, [(0, 3, 1), (-4, 9, .8), (-12, 11, .55), (-16, 4, .3), (-12, -3, .12), (-6, -8, .03)]), 1.1, RED_)
    if L < 2:
        b = ccw([tuple(p) for p in D['house']]); shell(m, b, -1, 9.5, st(0xe7dcc0, .6, 0, 87), st(0xcfc8b6, .8)); ledge(m, b, 9.2, 1.0, .5, brick(BLU)); c = centre(b); a, e, v, nn, l = max(edges(b, 4), key=lambda q: q[4]); ang = math.atan2(v.y, v.x)
        for h, r in ((11.5, 6.4), (14.5, 4.4), (17, 2.6)): bx(m, (*c, h), (r * 2, r * 1.6, 3), brick((RED_, YEL, BLU)[int(r) % 3]), ang)
    # pump house front to the road with the name
    g = D['sign']; ang = g[1][0]; x, y = g[0]
    for s in (-1, 1): tower(m, x + cos(ang) * s * 11.5, y + sin(ang) * s * 11.5, 2.2, 9, (BLU, YEL, BLU), 1, ang)
    bx(m, (x, y, 6.6), (21, 1.0, 2.6), brick(BLU), ang); L < 2 and text(m, 'LEGOLAND WATER PARK', (x + sin(ang) * .55, y - cos(ang) * .55, 5.95), 1.35, lamp(0xeaf6ff), ang)


# ---------------------------------------------------------------- 49 Real Madrid World: the wooden coaster, the 140 m swing ride and the entrance
def track_frames(path, step=1):
    P = [Vector(p[:3]) for p in path[::step]]; n = len(P); out = []
    for i in range(n): t = (P[(i + 1) % n] - P[i - 1]).normalized(); s = t.cross(Vector((0, 0, 1))).normalized(); r = path[i * step][3]; u = s.cross(t); out.append((P[i], t, s * cos(r) - u * sin(r), u * cos(r) + s * sin(r)))  # s: to the right, u: up
    return out
def coaster_track(m, path, L, rail, tie, gauge=.62, deep=.55, step=None):
    F = track_frames(path, step or (1, 2, 4)[L]); n = len(F); idx = list(range(n)) + [0]
    for s in (-1, 1): R = [[tuple(F[i][0] + F[i][2] * (s * gauge + a) + F[i][3] * b) for a, b in ((-.13, -.12), (.13, -.12), (.13, .12), (-.13, .12))] for i in idx]; m.add(loft(R if L < 2 else [r[2:] for r in R], False, False, L < 2), rail, angle=30, solid=False)
    R = [[tuple(F[i][0] + F[i][2] * a + F[i][3] * b) for a, b in ((-gauge * 1.5, -.16), (gauge * 1.5, -.16), (gauge * .9, -deep), (-gauge * .9, -deep))] for i in idx]; m.add(loft(R, False, False), tie, angle=30, solid=False)
    return F
def real_madrid_coaster(m, L):
    path = PLANS['real_madrid_coaster']['path']; wood, wood2, steel, white = st(0xb98d5a, .8), st(0xa87b49, .85, 0, 86), st(0xe7e5df, .4, .3), st(0xe9e6de, .5); F = coaster_track(m, path, L, steel, wood, step=(1, 3, 8)[L]); n = len(F)
    G = track_frames(path, (2, 4, 8)[L]); k = len(G); lean = .10; lane = PLANS['real_madrid_coaster']['lane']
    def free(*q):  # nothing stands on the service road
        return all(min((Vector(c) - Vector(a).lerp(Vector(b), max(0, min(1, (Vector(c) - Vector(a)).dot(Vector(b) - Vector(a)) / (Vector(b) - Vector(a)).length_squared)))).length for a, b in zip(lane, lane[1:])) > 2.6 for c in q)
    for s in (-1, 1):  # long walls of posts, ledgers and braces under both rails, with real posts in front
        rows = [[], []]; u = [0.0]
        for i in list(range(k)) + [0]: p, t, r, up = G[i]; h = Vector((r.x, r.y)).normalized(); z = p.z - .5; w = 1.5; rows[1].append((p.x + h.x * s * w, p.y + h.y * s * w, z)); g = w + lean * z; rows[0].append((p.x + h.x * s * g, p.y + h.y * s * g, -1.0)); len(rows[1]) > 1 and u.append(u[-1] + math.dist(rows[1][-1], rows[1][-2]))
        for j in range(k):  # open over the service road, where a beam carries the track
            q = [rows[0][j], rows[0][j + 1], rows[1][j + 1], rows[1][j]]; ok = free(*(p[:2] for p in q), ((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2)); z0 = [-1.0, -1.0] if ok else [q[3][2] - .9, q[2][2] - .9]; q = [Vector(q[3]).lerp(Vector(q[0]), (q[3][2] - z0[0]) / (q[3][2] + 1)), Vector(q[2]).lerp(Vector(q[1]), (q[2][2] - z0[1]) / (q[2][2] + 1)), q[2], q[3]]; q = [tuple(p) for p in q]; U = [(u[j], q[0][2]), (u[j + 1], q[1][2]), (u[j + 1], q[2][2]), (u[j], q[3][2])]; w = wood2 if ok else wood; quad(m, q, w, U); L < 2 and quad(m, q[::-1], w, U[::-1])
    if L < 2:
        H = track_frames(path, 2 if L == 0 else 6)
        for i, (p, t, r, up) in enumerate(H):
            h = Vector((r.x, r.y)).normalized(); z = p.z - .5
            if z < 1.2: continue
            f = lambda s, zz: (p.x + h.x * s * (1.5 + lean * (z - zz)), p.y + h.y * s * (1.5 + lean * (z - zz)), zz)
            for s in (-1, 1): z_ = -1 if free(f(s, 0)[:2]) and free(f(s, z)[:2]) else z - .9; bar(m, f(s, z_), f(s, z + (1.4 if L == 0 else 0)), .17, wood, 4)
            if L == 0:
                bar(m, f(-1, z), f(1, z), .16, wood, 4)
                for q in range(int(z / 5.5) if free(f(-1, 0)[:2], f(1, 0)[:2], (p.x, p.y)) else 0): z0 = q * 5.5; bar(m, f(-1, z0), f(1, min(z, z0 + 5.5)), .11, wood, 3); bar(m, f(-1, z0 + 5.5) if z0 + 5.5 < z else f(-1, z), f(1, z0 + 5.5) if z0 + 5.5 < z else f(1, z), .12, wood, 3)
        if L == 0:  # walkway rails beside the track
            for s in (-1, 1): R = [tuple(p + Vector((r.x, r.y, 0)).normalized() * s * 1.6 + Vector((0, 0, .75))) for p, t, r, up in F]; tubeq(m, R + R[:1], .05, white, 3)
    for k_ in ('st0', 'st1'):  # the two station houses over the straight
        b = ccw([tuple(p) for p in PLANS['real_madrid_coaster'][k_]]); [bar(m, (*p, -1), (*p, 6.2), .3, white, 6 if L == 0 else 4) for p in b[:: 1 if len(b) < 9 else 2]]; slab(m, off(b, 1.0), 6.2, 7.0, white); ribbon(m, off(b, 1.0), 6.25, 6.95, st(0x5a2d82, .4, 0, 17)); slab(m, off(b, -1.0), 7.0, 7.7, st(0xc9a55c, .4, .5))


def real_madrid_flyer(m, L):
    white, gold, blue = st(0xe9ebec, .4, .3), st(0xcfa040, .35, .7), st(0x31348c, .4, .1); H = 136; w = 1.35
    m.add(lathe([(7.4, -1), (7.4, .8), (7.0, 1.0)], (36, 18, 8)[L]), st(0xcfc9bb, .7), angle=30, solid=False); m.add(lathe([(3.4, .9), (3.1, 4.6), (4.2, 5.0), (4.2, 5.6)], (20, 10, 5)[L]), blue, angle=30, solid=False); L < 2 and m.add(lathe([(4.24, 5.05), (4.24, 5.55)], 20, cap0=False, cap1=False), lamp(0xffd27a), angle=60, solid=False)
    C = [(-w, -w), (w, -w), (w, w), (-w, w)]; n = (52, 26, 10)[L]
    for c in C: bar(m, (*c, 0), (*c, H - 2), (.22, .24, .34)[L], white, (6, 4, 3)[L])
    for i in range(n):
        z0, z1 = 5 + (H - 8) * i / n, 5 + (H - 8) * (i + 1) / n
        for a, b in zip(C, C[1:] + C[:1]): bar(m, (*(a if i % 2 else b), z0), (*(b if i % 2 else a), z1), (.10, .13, .2)[L], white, 3); L < 2 and bar(m, (*a, z1), (*b, z1), .10, white, 3)
    m.add(lathe([(.5, H - 4), (2.6, H - 1.2), (2.8, H - .2), (1.2, H + 1.2), (.25, H + 1.8), (.12, 140)], (16, 8, 5)[L]), gold, angle=40, solid=False); m.add(lathe([(.3, 139), (.5, 139.4), (.2, 140)], 6), RED, solid=False)
    if L < 2:  # light strips on the legs
        for c in C: s = .3; bx(m, (c[0] * 1.2, c[1] * 1.2, 70), (.1, .1, 126), lamp(0xb9c6ff))


def real_madrid_world(m, L):
    white, gold, purple, glass, grey = st(0xf0f0ec, .35, .05, 17), st(0xcfa040, .32, .7), st(0x4b2a80, .4, .05, 17), st(0x93a5b0, .15, .4, 7), st(0xc9c7c0, .7); PL = {k: ccw(plan('real_madrid_world', k)) for k in ('a', 'b')}
    for k, h in (('a', 11), ('b', 10)):
        b = PL[k]; shell(m, b, -1.2, h, white if k == 'a' else grey, st(0xd5d3cc, .85)); L < 2 and ledge(m, b, h - .3, .9, .4, gold); ribbon(m, b, .2, 3.6, glass, .1)
        if L < 2:
            for a, e, v, nn, l in edges(b, 5):
                for i in range(int(l / 2.6) + 1): fin(m, a + v * i * l / max(1, int(l / 2.6)), nn, 3.8, h - .5, .5, .3, white if i % 4 else purple)
    x0, x1 = PLANS['real_madrid_world']['front'][0][0], PLANS['real_madrid_world']['front'][1][0]; y0 = (PLANS['real_madrid_world']['front'][0][1] + PLANS['real_madrid_world']['front'][1][1]) / 2; cx = (x0 + x1) / 2; W = (x1 - x0) / 2; q = (40, 20, 10)[L]; ar = lambda f, o: (cx + (W + o) * f, y0 - (9 + o) * (1 - f * f) ** .5 * .9)
    rib = lambda f: 9.5 + 5.5 * (1 - f * f)  # the front rises and curves like the stand of a stadium
    fs = [(2 * i / q - 1) for i in range(q + 1)]; sheet(m, [[(*ar(f, 0), 6.2 + 1.0 * (1 - f * f)) for f in fs], [(*ar(f, 1.6), 8.2 + 2.4 * (1 - f * f)) for f in fs], [(*ar(f, 2.4), rib(f)) for f in fs]], white, angle=70)
    sheet(m, [[(*ar(f, 2.5), rib(f)) for f in fs], [(*ar(f, -3), rib(f) + .7) for f in fs]], white, angle=70); L < 2 and tubeq(m, [(*ar(f, 2.6), rib(f)) for f in fs], .22, gold); L < 2 and tubeq(m, [(*ar(f, .1), 6.2 + 1.0 * (1 - f * f)) for f in fs], .16, lamp(0x9a7bff))
    for i in range(0, q + 1, (2, 4, 5)[L]):
        f = fs[i]; a = ar(f, -.6); bar(m, (*a, -1), (*a, 6.6 + 1.0 * (1 - f * f)), .24, white, (8, 5, 3)[L])
        if L == 0: tubeq(m, [(*ar(f, .06), 6.2 + 1.0 * (1 - f * f)), (*ar(f, 1.7), 8.2 + 2.4 * (1 - f * f)), (*ar(f, 2.5), rib(f))], .16, st(0xd8d9d6, .4, .2), 4)
    if L < 2:
        C = [ar(f, 2.75) for f in np.linspace(-.97, .97, 41)]; text(m, 'REAL MADRID WORLD', (0, 0, 10.0), 1.45, st(0x3a1f6e, .35, .1), d=.25, fat=.02, bend=along(C))
        for i in range(7): f = -.75 + .25 * i; a = ar(f, -.6); bx(m, (a[0], a[1] + 1.6, .55), (.7, 1.7, 1.1), STEEL)


# ---------------------------------------------------------------- 50 Riverland: the French village
def houses(m, b, L, seed, wide=8.5, side=None):
    """A row of old French houses along an outline: every front with its own colour, roof, shutters and shop."""
    rr = np.random.default_rng(seed); walls = [st(c, .85, 0, 17) for c in (0xe6d5b0, 0xd9bf8f, 0xead9c2, 0xcfa983, 0xddcdb4, 0xc9b9a0)]; slate = [st(c, .7) for c in (0x58616b, 0x6a5a50, 0x4d565e, 0x8a5a43)]; shut = [st(c, .6) for c in (0x3f6b7d, 0x6d8a5b, 0x8c3b33, 0x4b5a77, 0x9a8a5f)]; stone, dark = st(0xcdc2ab, .85, 0, 17), st(0x2a2f33, .2, .2)
    b = ccw(b); shell(m, off(b, -.3), -1.2, 9, walls[0], st(0x8c857a, .9))
    for a, e, v, n, l in edges(b, 4 if L < 2 else 9):
        c = max(1, round(l / wide)); w = l / c; ang = math.atan2(v.y, v.x)
        for i in range(c):
            h = 8.2 + float(rr.choice([0, .8, 1.6, 2.6])); W = walls[int(rr.integers(6))]; S = slate[int(rr.integers(4))]; Z = shut[int(rr.integers(5))]; p0, p1 = a + v * w * i, a + v * w * (i + 1); c0 = (p0 + p1) / 2; d = min(5.5, w * .8); r = 2.6 + float(rr.random()) * 1.6; q = [p0, p1, p1 - n * d, p0 - n * d]; Q = [tuple(x + n * .02) for x in q[:2]] + [tuple(x) for x in q[2:]]
            shell(m, Q, -1.2, h, W, None); gable = rr.random() < .35 and w < 12
            if gable: t = c0 + n * .3; k = c0 - n * d; V = [(*(p0 + n * .35), h - .1), (*(p1 + n * .35), h - .1), (*t, h + r + 1.2), (*Q[3], h - .1), (*Q[2], h - .1), (*k, h + r + 1.2)]; m.add((V, [(0, 1, 2), (4, 3, 5), (1, 4, 5, 2), (3, 0, 2, 5)]), S, angle=20, solid=False); L < 2 and m.add(([(*(p0 + n * .37 + v * .5), h), (*(p1 + n * .37 - v * .5), h), (*(c0 + n * .37), h + r + .6)], [(0, 1, 2)]), W, solid=False)
            else: I = [x + (c0 - n * d / 2 - x).normalized() * 1.5 for x in map(Vector, Q)]; m.add(loft([at([tuple(x) for x in off(Q, .35)], h - .1), [(*x, h + r) for x in I]], False, True), S, angle=20, solid=False)  # mansard
            if L == 2: continue
            L == 0 and ledge(m, Q, h - .35, .4, .3, stone); k = max(1, int(w / (2.7 if L == 0 else 3.4)))
            for j in range(k):
                p = p0 + v * w * (j + .5) / k + n * .06
                for z in ((4.7, 7.4) if L == 0 else (6.0,)):
                    if z > h - 1: continue
                    bx(m, (*p, z), (1.05, .14, 1.7 if L == 0 else 4.2), dark, ang)
                    if L == 0: [bx(m, (*(p + v * s * .85 + n * .06), z), (.55, .1, 1.75), Z, ang) for s in (-1, 1)]; z < 5 and bx(m, (*(p + n * .12), z - 1.0), (1.4, .3, .16), stone, ang); z < 5 and rr.random() < .35 and bx(m, (*(p + n * .25), z - .72), (1.2, .35, .3), st(0x9a3f5a, .9), ang)
                if L == 0 and not gable and rr.random() < .7: o = p - n * .5; bx(m, (*o, h + 1.3), (1.1, 1.5, 1.7), W, ang); bx(m, (*(o + n * .77), h + 1.35), (.75, .06, 1.2), dark, ang); m.add(box((*o, h + 2.25), (1.5, 1.8, .22), ang), S, solid=False)
            bx(m, (*(c0 + n * .05), 1.6), (w - 1.5, .2, 2.6), dark, ang); bx(m, (*(c0 + n * .2), 3.15), (w - 1.0, .3, .6), Z, ang)  # shop front, awning
            if L == 0: V = [(*(c0 + v * s * (w / 2 - .7) + n * o), z) for s, o, z in ((-1, .3, 3.3), (1, .3, 3.3), (1, 1.9, 2.6), (-1, 1.9, 2.6))]; m.add(both((V, [(0, 1, 2, 3)])), st((0xb5473c, 0xe6dfcf, 0x3f6b7d, 0x6d8a5b)[int(rr.integers(4))], .9), solid=False); [bx(m, (*(c0 + v * u + n * .17), 1.6), (.14, .16, 2.6), Z, ang) for u in np.linspace(-w / 2 + .8, w / 2 - .8, 4)]; x = p1 - v * .9 - n * d * .6; bx(m, (*x, h + r + .2), (.8, .8, 2.4), st(0xa4735a, .9), ang)
def riverland_dubai(m, L):
    P = PLANS['riverland_dubai']
    for i, k in enumerate(('west', 'east', 'east2')): houses(m, [tuple(p) for p in P[k]], L, 5 + i, 9.4 if L == 0 else 14 if L == 1 else 36)
    slate, stone, glow = st(0x4d565e, .65), st(0xd8c8a6, .85, 0, 17), lamp(0xffd28a)
    for x, y, r, h in P['turrets']:
        n = (16, 9, 5)[L]; m.add(lathe([(r, -1), (r, h), (r * 1.14, h + .3), (r * 1.14, h + .8)], n, (x, y), cap0=False), stone, angle=40, solid=False); m.add(lathe([(r * 1.25, h + .7), (r * .55, h + r * 1.7), (.05, h + r * 3.1)], n, (x, y)), slate, angle=50, solid=False)
        if L < 2: [fin(m, (x + r * cos(t), y + r * sin(t)), (cos(t), sin(t)), z, z + 1.6, .08, .8, st(0x2a2f33, .2, .2), .2) for t in np.arange(0, 2 * pi, pi / 3) for z in (4, 7, 10) if z < h - 1.5]; bar(m, (x, y, h + r * 3), (x, y, h + r * 3 + 1.5), .05, GOLD, 3)
    # the way in from the car park: a stone gate with the name
    (x0, y0), (x1, y1) = P['gate']; a, b = Vector((x0, y0)), Vector((x1, y1)); v = (b - a).normalized(); n = Vector((v.y, -v.x)); ang = math.atan2(v.y, v.x); l = (b - a).length; c = (a + b) / 2
    for p in (a, b): bx(m, (*p, 3.6), (2.2, 2.2, 9.2), stone, ang); bx(m, (*p, 8.4), (2.8, 2.8, .5), stone, ang); m.add(lathe([(1.5, 8.6), (.7, 10.6), (.05, 12.4)], (8, 6, 4)[L], tuple(p)), slate, angle=30, solid=False); L == 0 and [bx(m, (*(p + n * 1.3 + v * s * .8), 5.2), (.35, .35, .8), glow, ang) for s in (-1, 1)]
    q = (18, 9, 4)[L]; m.add(loft([[tuple(Vector((*(a.lerp(b, i / q) + n * o), z + 2.4 * sin(pi * i / q)))) for o, z in ((-.35, 5.6), (.35, 5.6), (.35, 7.6), (-.35, 7.6))] for i in range(q + 1)]), st(0x3c4a3f, .5, .3), angle=40); L < 2 and text(m, 'RIVERLAND', (*(c + n * .4), 8.25), 1.45, lamp(0xffe7b0), ang)


# ---------------------------------------------------------------- 51 IMG Worlds: one white hall, the round entrance hall towards the car park
def img_worlds(m, L):
    P = ccw(plan('img_worlds', 'base')); H = 20; panel, rib, dark, glass, roof, glow, colour = st(0xe9e8e3, .5, .1, 17), st(0xcfd1cf, .4, .3), st(0x2c3034, .5, .2), st(0x7f949e, .15, .4, 7), st(0xf0efea, .8), lamp(0xffe2ae), st(0xd9622b, .45, .05, 85)
    c = Vector(PLANS['img_worlds']['lobe'][0]); R = PLANS['img_worlds']['r']; shell(m, P, -1.5, H, panel, roof)
    lob = lambda p: (Vector(p) - c).length < R + 9
    if L < 2:
        ledge(m, P, H - .3, 1.4, .3, rib)
        for i, (a, b, v, n, l) in enumerate(edges(P, 4)):
            mid = (a + b) / 2; ang = math.atan2(v.y, v.x)
            if lob(mid): continue
            q = max(1, round(l / (4 if L == 0 else 12)))
            for k in range(q + 1): fin(m, a + v * l * k / q, n, 0, H + .5, .45, .35, rib)
            for z in ((3.2, 9, 14.6) if L == 0 else (9,)): wall(m, tuple(a + n * .2), tuple(b + n * .2), z, z + .35, dark)
            wall(m, tuple(a + n * .12), tuple(b + n * .12), 0, 2.4, dark)
            if l > 30 and L == 0: bx(m, (*(mid + n * .3), 2.6), (6, .5, 5.2), st(0x8b9298, .4, .4), ang); bx(m, (*(mid + v * 8 + n * .3), 1.3), (1.6, .4, 2.6), dark, ang)
        gear(m, P, H, 60 if L == 0 else 18, 4); [bx(m, (x, y, H + .6), (90, 3, 1.2), rib) for x in (-70, 60) for y in (-90, -45, 0, 45, 90)]
    # the round hall: glass below, a wide band of coloured triangles leaning out, a white ring roof
    n = (72, 36, 18)[L]; ring = lambda r, z, a0=0: [(c.x + r * cos(2 * pi * i / n), c.y + r * sin(2 * pi * i / n), z) for i in range(n)]
    skin(m, [ring(R + 1.2, -1.2), ring(R + 1.2, 8.2)], glass); skin(m, [ring(R + 1.4, 8.2), ring(R + 5, 10.4), ring(R + 6.2, 17.5), ring(R + 5.2, 22.6)], colour, angle=30); skin(m, [ring(R + 1.2, 8.21), ring(R + 1.4, 8.2)], rib)
    prof = [(R + 5.2, 22.6), (R + 3.8, 23.2), (R * .8, 23.4), (R * .45, 24.4), (R * .15, 25.0)]; m.add(lathe(prof, n, tuple(c), cap0=False), roof, angle=40, solid=False)
    if L < 2:
        for r, z, s in ((R + 5.3, 22.7, rib), (R + 6.3, 17.5, rib), (R + 5.1, 10.4, rib)): p = ring(r, z); tubeq(m, p + p[:1], .22, s)
        p = ring(R + 1.7, 8.4); tubeq(m, p + p[:1], .16, glow); k = 72 if L == 0 else 36; [fin(m, (c.x + (R + 1.2) * cos(t), c.y + (R + 1.2) * sin(t)), (cos(t), sin(t)), 0, 8.2, .35, .2, rib) for t in np.linspace(0, 2 * pi, k + 1)[:-1]]
        for i in range(24 if L == 0 else 12): t = 2 * pi * i / (24 if L == 0 else 12); tubeq(m, [(c.x + r * cos(t), c.y + r * sin(t), z + .12) for r, z in prof[1:]], .14, rib, 3)
        t0 = -pi / 2; r1 = R + 6.6; B = lambda u: (r1 * sin(u / r1), r1 - r1 * cos(u / r1), 0, u / r1); text(m, 'IMG WORLDS OF ADVENTURE', (c.x, c.y - r1, 13.0), 4.6, lamp(0xfff4dc), d=.5, fat=.02, bend=B)
    # the porch
    w = 15; y = c.y - R; q = (16, 8, 4)[L]; V = [[(c.x + w * cos(pi * i / q), y - 4 - 13 * sin(pi * i / q), z) for i in range(q + 1)] + [(c.x - w, y, z), (c.x + w, y, z)] for z in (6.6, 7.8)]; m.add(loft([[*v][::-1] for v in V]), rib, angle=30)
    for i in range(1, q, 2 if L == 0 else 1): t = pi * i / q; bar(m, (c.x + (w - 1) * cos(t), y - 4 - 12 * sin(t), -1), (c.x + (w - 1) * cos(t), y - 4 - 12 * sin(t), 6.6), .32, panel, (8, 5, 3)[L])
    if L < 2: tubeq(m, [(c.x + (w + .1) * cos(pi * i / q), y - 4 - 13.1 * sin(pi * i / q), 6.7) for i in range(q + 1)], .14, glow)


# ---------------------------------------------------------------- 52 Global Village: the gate with its scalloped roof
def turret(m, kind, x, y, w, h, L):
    """Six kinds of tower tops from around the world, each in plain building forms."""
    n = (16, 9, 5)[L]; sand, red, gold, blue, white, green = st(0xe3c995, .7, 0, 17), st(0xb7422e, .6, 0, 17), st(0xd9a441, .3, .8), st(0x2f6f9f, .4), st(0xf0ebdf, .5, 0, 17), st(0x4f8a6b, .5); s4 = lambda r, z: [(x - r, y - r, z), (x + r, y - r, z), (x + r, y + r, z), (x - r, y + r, z)]; glow = lamp(0xffd28a); kind %= 6
    def lit(z, r, k=4):
        if L < 2: [bx(m, (x + (r + .02) * sin(t), y - (r + .02) * cos(t), z), (w * .28, .12, w * .5), glow, t) for t in np.arange(k) * 2 * pi / k]
    if kind == 0:  # minaret with balcony and onion dome
        m.add(lathe([(w * .42, 0), (w * .36, h * .6), (w * .56, h * .64), (w * .56, h * .69), (w * .30, h * .69), (w * .30, h * .82), (w * .40, h * .86), (w * .34, h * .92), (w * .10, h * .97), (.05, h)], n, (x, y), cap0=False), white, angle=40, solid=False); L < 2 and m.add(lathe([(w * .575, h * .645), (w * .575, h * .665)], n, (x, y), cap0=False, cap1=False), gold, solid=False)
    elif kind == 1:  # pagoda: five roofs
        for i in range(5): z = h * i / 5.6; r = w * (.62 - .075 * i); skin(m, [s4(r * .74, z), s4(r * .74, z + h * .125)], red); skin(m, [s4(r * 1.28, z + h * .12), s4(r * 1.22, z + h * .135), s4(r * .6, z + h * .185)], green, angle=20, cap0=green); lit(z + h * .06, r * .74)
        m.add(lathe([(.16, h * .88), (.3, h * .92), (.05, h)], 6, (x, y)), gold, solid=False)
    elif kind == 2:  # brick tower with a sharp roof
        skin(m, [s4(w * .4, 0), s4(w * .4, h * .66)], sand); skin(m, [s4(w * .48, h * .66), s4(w * .48, h * .70)], white, cap0=white, cap1=white); skin(m, [s4(w * .36, h * .7), s4(w * .02, h)], blue, angle=20); lit(h * .52, w * .4); lit(h * .3, w * .4)
    elif kind == 3:  # wind tower
        skin(m, [s4(w * .45, 0), s4(w * .45, h * .82)], sand); skin(m, [s4(w * .53, h * .82), s4(w * .53, h * .87)], sand, cap0=sand, cap1=sand)
        for a in (0, 1, 2, 3):
            t = a * pi / 2; [fin(m, (x + w * .45 * sin(t) + u * cos(t), y - w * .45 * cos(t) + u * sin(t)), (sin(t), -cos(t)), h * .5, h * .82, .2, .16, white) for u in np.linspace(-w * .36, w * .36, 5)] if L < 2 else None
        [bar(m, (x + a * w * .4, y + b * w * .4, h * .87), (x + a * w * .4, y + b * w * .4, h), .12, sand, 4) for a in (-1, 1) for b in (-1, 1)]
    elif kind == 4:  # round brick tower with a cone
        m.add(lathe([(w * .46, 0), (w * .42, h * .62), (w * .54, h * .66), (w * .54, h * .72)], n, (x, y), cap0=False), red, angle=40, solid=False); m.add(lathe([(w * .6, h * .71), (w * .28, h * .86), (.05, h)], n, (x, y)), blue, angle=40, solid=False); lit(h * .5, w * .43, 6)
    else:  # white drum with a big dome
        m.add(lathe([(w * .52, 0), (w * .52, h * .55), (w * .6, h * .57), (w * .6, h * .61)], n, (x, y), cap0=False), white, angle=40, solid=False); k = 6 if L == 0 else 4; m.add(lathe([(w * .50 * (1.12 * sin(pi * (.42 + .58 * i / k)) + (.0 if i < k else .02)), h * (.61 + .33 * i / k)) for i in range(k + 1)], n, (x, y), cap0=False), gold, angle=50, solid=False); bar(m, (x, y, h * .92), (x, y, h), .1, gold, 4); lit(h * .32, w * .52, 6)
def gv_gate(m, L):
    P = ccw(plan('gv_gate', 'base')); n = len(P); cream, gold, dark, glow, wood = st(0xead9b4, .6, 0, 17), st(0xd9a441, .32, .75), st(0x2a2622, .6), lamp(0xffd28a), st(0x8a6238, .7); cols = [st(c, .55, 0, 88) for c in (0xc4502f, 0xe0b04a, 0x2f7f8a, 0xa83d62, 0xd98a34, 0x3f7d55)]
    slab(m, P, 6.6, 7.8, cream); L < 2 and ledge(m, P, 7.5, .7, .35, gold)
    E = [(Vector(a), Vector(b)) for a, b in zip(P, P[1:] + P[:1])]; out = PLANS['gv_gate']['outer']; D = PLANS['gv_gate']['doors']; run = [P[(out[0] + i) % n] for i in range((out[1] - out[0]) % n + 1)]; run = run if L < 2 else run[:-1:7] + run[-1:]; s = [0.0]
    for a, b in zip(run, run[1:]): s.append(s[-1] + math.dist(a, b))
    total = s[-1]; k = 0
    def on(t):
        i = max(0, min(len(run) - 2, int(np.searchsorted(s, t)) - 1)); a, b = Vector(run[i]), Vector(run[i + 1]); v = (b - a).normalized(); return a + v * (t - s[i]), Vector((v.y, -v.x))
    for i, (a, b) in enumerate(zip(run, run[1:])):  # painted screens above the roof edge, one colour to each bay, and below where there is no door
        a, b = Vector(a), Vector(b); v = b - a
        if v.length < .05: continue
        k = int(s[i] / 9.6) % 6; nn = Vector((v.y, -v.x)).normalized(); wall(m, tuple(a + nn * .3), tuple(b + nn * .3), 7.8, 13.0, cols[k], s[i]); wall(m, tuple(b - nn * .4), tuple(a - nn * .4), 7.8, 13.0, cream, s[i]); quad(m, [(*(a + nn * .3), 13), (*(b + nn * .3), 13), (*(b - nn * .4), 13), (*(a - nn * .4), 13)], gold)
        c = (a + b) / 2
        if min(math.dist(c, d) for d in D) > 6.5: wall(m, tuple(a - nn * .5), tuple(b - nn * .5), -1.2, 6.6, cols[(k + 3) % 6], s[i]); wall(m, tuple(b - nn * 1.0), tuple(a - nn * 1.0), -1.2, 6.6, cream, s[i])
    q = int(total / (4.8, 9.6, 30)[L])
    for i in range(q + 1): p, nn = on(total * i / q); bar(m, (*(p - nn * .1), -1.2), (*(p - nn * .1), 6.6), .34, cream, (10, 6, 4)[L]); L == 0 and m.add(lathe([(.34, 5.6), (.6, 6.3), (.6, 6.6)], 10, tuple(p - nn * .1), cap0=False), gold, solid=False)
    inn = [P[(out[1] + i) % n] for i in range((out[0] - out[1]) % n + 1)]
    for a, b in zip(inn[:: 3], inn[3:: 3]) if L < 2 else (): bar(m, (*a, -1.2), (*a, 6.6), .34, cream, (8, 5, 3)[L])
    T = 9  # towers along the front, taller to the middle
    for i in range(T): p, nn = on(total * (i + .5) / T + (0 if i != T // 2 else 0)); f = 1 - abs(i - T // 2) / (T / 2); i != T // 2 and (L < 2 or i % 4 == 1) and turret(m, i, *(p - nn * 2.4), 5.2 + 1.2 * f, 16 + 8 * f, L)
    p, nn = on(total / 2); ang = math.atan2(nn.y, nn.x) + pi / 2; u = Vector((cos(ang), sin(ang))); base = p + nn * 1.6  # the main sign with an open globe
    for e in (-1, 1): bx(m, (*(base + u * e * 13.5), 8), (3, 3, 18.4), cream, ang); bx(m, (*(base + u * e * 13.5), 17.4), (3.8, 3.8, .7), gold, ang); q_ = base + u * e * 13.5; dome(m, 1.7, 17.7, 3.0, (12, 7, 4)[L], cols[2], tuple(q_)); L < 2 and bx(m, (*(q_ + nn * 1.55), 9), (.9, .1, 11), glow, ang)
    bx(m, (*base, 14.6), (24.2, 1.2, 4.0), cols[0], ang); bx(m, (*base, 16.8), (25, 1.7, .5), gold, ang); bx(m, (*base, 12.4), (25, 1.7, .5), gold, ang)
    if L < 2: text(m, 'GLOBAL VILLAGE', (*(base + nn * .62), 13.7), 1.95, lamp(0xfff3d6), ang, d=.3, fat=.02); [m.add(box((*(base + u * x + nn * .95), z), (.28, .28, .28), ang), glow, solid=False) for z in (12.4, 16.8) for x in np.linspace(-12, 12, 25 if L == 0 else 13)]
    r = 4.2; zc = 21.6; o = Vector((*base, zc)); k = 24 if L == 0 else 12
    if L < 2:
        for a in np.arange(0, pi, pi / (6 if L == 0 else 3)): e = Vector((cos(a), sin(a), 0)); tubeq(m, [tuple(o + (e * cos(t) + Vector((0, 0, 1)) * sin(t)) * r) for t in np.linspace(0, 2 * pi, k + 1)], .09, gold, 3)
        for h in (-.5, 0, .5): tubeq(m, [tuple(o + Vector((r * (1 - h * h) ** .5 * cos(t), r * (1 - h * h) ** .5 * sin(t), r * h))) for t in np.linspace(0, 2 * pi, k + 1)], .09, gold, 3)
    m.add(lathe([(.1, zc - r * .82), (r * .5, zc - r * .7), (r * .8, zc), (r * .5, zc + r * .7), (.1, zc + r * .82)], (14, 8, 5)[L], tuple(base)), st(0x3b86b8, .25, .1, 17), angle=60, solid=False); m.add(lathe([(.1, zc + r), (.2, zc + r + .3), (.04, 27)], 5, tuple(base)), gold, solid=False)
    if L == 0:  # turnstiles and ticket desks at the doors
        for x, y in D:
            nn = min(((Vector(run[i]) - Vector((x, y))).length, i) for i in range(len(run) - 1))[1]; v = (Vector(run[nn + 1]) - Vector(run[nn])).normalized(); d = Vector((v.y, -v.x))
            for e in np.arange(-3.6, 3.7, 1.2): bx(m, (*(Vector((x, y)) - d * 5 + v * e), .55), (.28, 1.5, 1.1), STEEL, math.atan2(v.y, v.x))


# ---------------------------------------------------------------- the street of small copies of world landmarks, each on its shop
def gv_landmarks(m, L):
    J = PLANS['gv_landmarks']; cream, stone, dark, white, gold, glow = st(0xe8dcc2, .7, 0, 17), st(0xd8c79f, .75, 0, 17), st(0x2a2622, .6), st(0xf2eee4, .45, 0, 17), st(0xd9a441, .3, .8), lamp(0xffd894); n = (16, 9, 5)[L]
    def shop(k, h, c, front, name):
        """The shop under the copy; returns its middle and the direction along the street."""
        b = ccw([tuple(p) for p in J[k]]); shell(m, b, -1.2, h, cream, st(0xcfc6b2, .85)); ledge(m, b, h - .5, .8, .3, st(c, .5, 0, 17)); f = max(edges(b, 3), key=lambda e: e[3].dot(Vector((0, -front))) * min(e[4], 9)); a, e, v, nn, l = f; ang = math.atan2(v.y, v.x); q = max(1, round(l / 4))
        for i in range(q):
            p = a + v * l * (i + .5) / q + nn * .1
            if L == 0: arch(m, *p, 0, 2.9, 3.5, .3, st(c, .5, 0, 17), ang, 5, 0, GLASS, .25)
            elif L == 1: bx(m, (*p, 1.6), (2.8, .2, 3.2), GLASS, ang)
        L == 0 and text(m, name, (*((a + e) / 2 + nn * .06), h - 1.35), .62, st(0x4a2f16, .5), ang, d=.12); c_ = centre(b); X = sum((Vector(p) for p in b), Vector((0, 0))) / len(b); return X, v, nn, ang
    X, v, nn, a = shop('ben', 5.2, 0x7a5a34, 1, 'LONDON'); w = 2.3; sq = lambda r, z, X=X, v=v, nn=nn: [(*(X + v * r * i + nn * r * j), z) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))][::-1]  # clock tower
    skin(m, [sq(w, 5), sq(w, 13.2)], stone); skin(m, [sq(w * 1.18, 13.2), sq(w * 1.18, 16.6)], stone, cap0=stone, cap1=stone); skin(m, [sq(w * .95, 16.6), sq(w * .95, 17.6)], dark); skin(m, [sq(w * 1.15, 17.5), sq(w * .6, 19.0), sq(w * .5, 19.6), sq(.05, 22)], st(0x4d5a55, .5, .2), angle=20, cap0=dark)
    if L < 2:
        for i in range(4):
            t = a + i * pi / 2; d = Vector((sin(t), -cos(t))); c = X + d * w * 1.19; m.add(disc((*c, 14.9), (*d, 0), 1.75, 20 if L == 0 else 10), lamp(0xfff2cf), solid=False); e = Vector((cos(t), sin(t)))
            [bar(m, (*(c + d * .05), 14.9), (*(c + d * .05 + e * x), 14.9 + z), .07, dark, 3) for x, z in ((.7, .6), (-.3, 1.3))]; [fin(m, X + d * w + e * u, d, 5.2, 13.2, .16, .22, cream) for u in (-1.7, -.85, 0, .85, 1.7)]
    X, v, nn, a = shop('pisa', 5.2, 0xb0552f, 1, 'PISA'); tilt = v * .075  # leaning tower: arcades on eight floors
    lean = lambda z: X + tilt * (z - 5); C = lambda r, z, k=n: [(*(lean(z) + Vector((r * cos(2 * pi * i / k), r * sin(2 * pi * i / k)))), z) for i in range(k)]
    skin(m, [C(1.9, 5), C(1.75, 17.4), C(1.3, 17.41), C(1.3, 19)], white, cap1=stone)
    for i in range(8) if L < 2 else (7,):
        z = 5 + i * 1.55; skin(m, [C(2.35, z + 1.3), C(2.45, z + 1.4), C(2.45, z + 1.58), C(1.7, z + 1.6)], white, cap0=white)
        if L < 2: [bar(m, (*(lean(z) + Vector((2.2 * cos(t), 2.2 * sin(t)))), z), (*(lean(z + 1.3) + Vector((2.2 * cos(t), 2.2 * sin(t)))), z + 1.3), .11, white, 4 if L == 0 else 3) for t in np.linspace(0, 2 * pi, (16 if L == 0 else 9) + 1)[:-1]]
    X, v, nn, a = shop('col', 4.6, 0x9a6a3a, 1, 'ROME'); k = (30, 18, 8)[L]; f = lambda t, r, z: (*(X + v * 5.6 * r * cos(t) + nn * 4.6 * r * sin(t)), z)  # colosseum: three floors of arches, one side broken
    top = lambda t: 13.4 if sin(t - .6) > -.45 else 10.4
    for i in range(k):
        t0, t1 = 2 * pi * i / k, 2 * pi * (i + 1) / k; h = top((t0 + t1) / 2); w_ = [f(t0, 1, 4.6), f(t1, 1, 4.6), f(t1, 1, h), f(t0, 1, h)]; quad(m, w_[::-1], stone); quad(m, [f(t0, .86, 4.6), f(t1, .86, 4.6), f(t1, .86, h - .6), f(t0, .86, h - .6)], stone); quad(m, [f(t0, 1, h), f(t1, 1, h), f(t1, .86, h - .6), f(t0, .86, h - .6)][::-1], stone)
        if L < 2:
            for z in (5.0, 7.8, 10.6):
                if z + 2 < h: tm, dt = (t0 + t1) / 2, (t1 - t0) * .28; quad(m, [f(tm - dt, 1.008, z), f(tm + dt, 1.008, z), f(tm + dt, 1.008, z + 1.3), f(tm + dt * .6, 1.008, z + 1.75), f(tm - dt * .6, 1.008, z + 1.75), f(tm - dt, 1.008, z + 1.3)][::-1], st(0x5b4021, .8, 0, 17) if L else glow if i % 3 else dark)
    if L < 2:
        for z in (7.3, 10.1): p = [f(t, 1.02, z) for t in np.linspace(0, 2 * pi, k + 1)]; tubeq(m, p, .16, cream, 3)
    X, v, nn, a = shop('eiffel', 5.2, 0x4a4f57, 1, 'PARIS'); iron = st(0x7a5c43, .55, .4); prof = [(4.0, 5.2), (2.75, 8.4), (2.05, 11.2), (1.35, 14.6), (.8, 18.6), (.42, 23)]; S = lambda i, j, r, z: (*(X + v * i * r + nn * j * r), z)  # iron tower
    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        for q in ((0, .74) if L < 2 else (0,)): tubeq(m, [S(i, j if q == 0 else j * q, r, z) for r, z in (prof if L < 2 else prof[::2] + prof[-1:])], (.17 if L < 2 else .3), iron, 4 if L == 0 else 3); q and tubeq(m, [S(i * q, j, r, z) for r, z in prof], .13, iron, 3)
        if L < 2:
            i2, j2 = (-j, i); [bar(m, S(i, j, r0, z0), S(i2, j2, r1, z1), .08, iron, 3) for (r0, z0), (r1, z1) in zip(prof[1:], prof[2:])]; [bar(m, S(i2, j2, r0, z0), S(i, j, r1, z1), .08, iron, 3) for (r0, z0), (r1, z1) in zip(prof[1:], prof[2:])]
            tubeq(m, [S(i * cos(t) if i == i2 else -i2 * -1 * (1 - 2 * f_), 0, 0, 0) if False else tuple(Vector(S(i, j, 3.7, 0)).lerp(Vector(S(i2, j2, 3.7, 0)), f_) + Vector((0, 0, 5.6 + 2.6 * sin(pi * f_)))) for f_ in np.linspace(0, 1, 9 if L == 0 else 5)], .12, iron, 3)
    for r, z in ((3.0, 8.4), (2.2, 11.2), (.75, 19)): bx(m, (*X, z), (r * 2, r * 2, .4), iron, a); L < 2 and bx(m, (*X, z + .3), (r * 1.7, r * 1.7, .2), glow, a)
    X, v, nn, a = shop('opera', 5.0, 0x3f6f8c, 1, 'SYDNEY'); k = (10, 6, 2)[L]  # opera house: shells one behind the other
    for o, s, side in ((-3.6, 1.0, -.55), (-.4, .8, -.55), (2.4, .56, -.55), (-3.2, .8, .55), (-.6, .62, .55), (5.0, .5, 0))[: 6 if L < 2 else 3]:
        c = X + v * o * 1.15 + nn * side * 4.6; H, W_, D_ = 6.6 * s, 2.6 * s, 4.4 * s; R = []
        for i in range(k + 1): t = i / k; R.append([(*(c + v * (D_ * (1 - t) ** 1.0 * .2 + D_ * 1.1 * t * (1 if o < 4 else -1) - D_ * .5) + nn * W_ * e * (1 - t) ** .55), 5.0 + H * (1 - abs(e) ** 1.7) * (1 - t ** 1.6) + .02) for e in np.linspace(-1, 1, 2 * k + 1)])
        sheet(m, R, white, angle=50, two=L < 2)
    # Taj Mahal over the way: platform, dome, four towers
    X, v, nn, a = shop('taj', 4.0, 0xc9a35a, -1, 'AGRA'); Q = lambda i, j, z: (*(X + v * i + nn * j), z); b8 = lambda r, z, c=1.8: [Q(i, j, z) for i, j in ((-r, r - c), (-r, -r + c), (-r + c, -r), (r - c, -r), (r, -r + c), (r, r - c), (r - c, r), (-r + c, r))][::-1]
    b8 = lambda r, z, c=1.8, f=b8: f(r, z, c) if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(f(r, z, c), f(r, z, c)[1:] + f(r, z, c)[:1])) > 0 else f(r, z, c)[::-1]
    skin(m, [b8(5.2, 4), b8(5.2, 10)], white, cap1=white, angle=20); cx, cy = X
    for i in range(4):
        t = a + i * pi / 2; d, e = Vector((sin(t), -cos(t))), Vector((cos(t), sin(t))); bx(m, (*(X + d * 5.2), 7.7), (4.4, .8, 7.4), white, t)
        if L < 2: arch(m, *(X + d * 5.62), 4.1, 2.6, 5.6, .15, stone, t, 6 if L == 0 else 4, 1, glow, .3); [arch(m, *(X + d * 5.22 + e * u), z, 1.3, 2.2, .12, stone, t, 4, 1, st(0x6a553a, .6, 0, 17), .15) for u in (-3.0, 3.0) for z in ((4.2, 7.2) if L == 0 else ())]
    oni = lambda r, z, k: [(r * .92, z), (r * .96, z + r * .35), (r * 1.12, z + r * .9), (r * 1.02, z + r * 1.4), (r * .68, z + r * 1.95), (r * .22, z + r * 2.35), (.06, z + r * 2.75)][:: 1 if L < 2 else 2] + ([] if L < 2 else [])
    m.add(lathe([(2.9, 10), (2.9, 11.4)] + oni(2.9, 11.5, n), n, (cx, cy), cap0=False), white, angle=50, solid=False); bar(m, (cx, cy, 19.2), (cx, cy, 21), .08, gold, 4)
    for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        p = X + v * i * 3.6 + nn * j * 3.6; L < 2 and m.add(lathe([(1.0, 10), (1.0, 11.2)] + oni(1.0, 11.2, n), max(4 if L == 2 else 5, n // 2 + 1), tuple(p), cap0=False), white, angle=50, solid=False)
        p = X + v * i * 7.6 + nn * j * 7.0; m.add(lathe([(.75, 0), (.68, 8), (1.05, 8.2), (1.05, 8.5), (.6, 8.5), (.55, 12.4), (.95, 12.6), (.95, 12.9), (.5, 12.9), (.5, 14)] + oni(.62, 14, n), max(4 if L == 2 else 5, n // 2 + 1), tuple(p), cap0=False), white, angle=40, solid=False)


# ---------------------------------------------------------------- the big wheel: the legs, the rims and the platform; gondolas and spokes turn in the game
def gv_wheel(m, L):
    white, gold, blue = st(0xeceeef, .35, .2), st(0xd9a441, .32, .75), st(0x274f86, .45, .1); H, R = 32.8, 26.5
    for s in (-1, 1):
        for e in (-1, 1): bar(m, (e * 13.5, s * 6.4, -1), (e * .5, s * 2.5, H), .62, white, (10, 6, 4)[L], .4); L < 2 and bar(m, (e * 7, s * 4.45, H / 2), (-e * 0, s * 4.45, H / 2), .22, white, 5)
        bar(m, (0, s * 10.5, -1), (0, s * 2.6, H * .97), .34, white, (8, 5, 3)[L], .26)
        k = (90, 45, 24)[L]; p = [(R * cos(t), s * 1.35, H + R * sin(t)) for t in np.linspace(0, 2 * pi, k + 1)]; tubeq(m, p, (.2, .24, .4)[L], white, 5 if L == 0 else 3); L < 2 and tubeq(m, [((R - 1.8) * cos(t), s * 1.35, H + (R - 1.8) * sin(t)) for t in np.linspace(0, 2 * pi, k + 1)], .12, white, 3)
    bar(m, (0, -3.1, H), (0, 3.1, H), 1.1, gold, (16, 10, 6)[L], cap=True); L < 2 and [m.add(disc((0, s * 3.12, H), (0, s, 0), 1.9, 20), gold, solid=False) for s in (-1, 1)]; m.add(lathe([(.2, H + R), (.35, H + R + .3), (.06, H + R + .7)], 5), gold, solid=False)
    slab(m, [(-14, -5.5), (14, -5.5), (14, 5.5), (-14, 5.5)], -1.2, 1.1, st(0xb79f78, .8)); slab(m, [(-15.5, -7), (15.5, -7), (15.5, 7), (-15.5, 7)], -1.2, .55, st(0xcab795, .85))
    if L == 2: return
    for y in (-5.4, 5.4): tubeq(m, [(x, y, 2.1) for x in (-14, -4, 4, 14)], .05, STEEL, 3); [bar(m, (x, y, 1.1), (x, y, 2.1), .05, STEEL, 3) for x in np.arange(-14, 14.1, 2)]
    for x in (-9.5, 9.5): shell(m, [(x - 2, -4.2), (x + 2, -4.2), (x + 2, -1), (x - 2, -1)], 1.1, 3.9, blue, blue); bx(m, (x, -4.25, 2.7), (2.8, .1, 1.2), GLASS); bx(m, (x, -2.6, 4.05), (4.8, 4.2, .3), gold)


# ---------------------------------------------------------------- 99 Dubai Autodrome: pits and tower, front (-y) to the track
def autodrome(m, L):
    P = ccw(plan('autodrome', 'base')); white, grey, dark, glass, blue, steel = st(0xe9eae8, .45, .15, 17), st(0xb9bdbd, .5, .3), st(0x2b2f32, .5, .2), st(0x7f939c, .12, .4, 7), st(0x1f4c8f, .4), st(0xc9cdce, .35, .6); X0, X1 = PLANS['autodrome']['x']; yf = PLANS['autodrome']['yf']; F = lambda x: yf[0] + (yf[1] - yf[0]) * (x - X0) / (X1 - X0)
    shell(m, P, -1.2, 5.4, white, st(0xc3c2bd, .85)); body = [(X0 + 1, F(X0) + 7), (X1 - 1, F(X1) + 7), (X1 - 1, F(X1) + 23), (X0 + 1, F(X0) + 23)]; shell(m, body, 5.4, 10.2, glass, None); slab(m, [(X0, F(X0) - 3), (X1, F(X1) - 3), (X1, F(X1) + 25), (X0, F(X0) + 25)], 10.2, 10.9, steel)
    slab(m, [(X0 - .5, F(X0) - 1.2), (X1 + .5, F(X1) - 1.2), (X1 + .5, F(X1) + .5), (X0 - .5, F(X0) + .5)], 5.0, 5.7, blue)
    if L < 2:
        q = 38; w = (X1 - X0) / q; ang = math.atan2(yf[1] - yf[0], X1 - X0); d = Vector((sin(ang), -cos(ang)))
        for i in range(q):  # the garages: one roller door to each, half of them open
            x = X0 + w * (i + .5); p = Vector((x, F(x))); bx(m, (*(p + d * .1), 2.1), (w - 1.1, .25, 4.2), (dark, st(0xd5d8d9, .5, .3), dark)[i % 3], ang); L == 0 and [bx(m, (*(p + d * .25), z), (w - 1.1, .08, .06), grey, ang) for z in np.arange(.7, 4, .7)] if i % 3 == 1 else None; bx(m, (*(p + d * .3 + Vector((w / 2, 0))), 2.5), (.8, .5, 5), white, ang)
            if L == 0: text(m, str(i + 1), (*(p + d * 1.25), 5.12), .45, st(0xffffff, .5), ang, d=.03)
            bar(m, (*(p + d * 1.0), 5.7), (*(p + d * 2.4), 10.2), .16, steel, 5 if L == 0 else 3)
        for z in (6.2, 6.75): bar(m, (X0, F(X0) - .7, z), (X1, F(X1) - .7, z), .05, steel, 4)
        for i in range(2 * q + 1): x = X0 + 1 + (X1 - X0 - 2) * i / (2 * q); fin(m, (x, F(x) + 7), (0, -1), 5.4, 10.2, .25, .12, grey)
        gear(m, body, 10.9, 14 if L == 0 else 6, 7); xs = (X0 + X1) / 2 - 40; text(m, 'DUBAI AUTODROME', (xs, F(xs) - 3.1, 11.0), 3.2, st(0x1f4c8f, .4, .1, 17), ang, d=.35, fat=.02)
    # race control: glass that leans out over the pit lane
    x = X1 - 14; y = F(x); B = [[(x - 9, y + 2, z) if False else (x + a, y + b, z) for a, b in ((-9 - e, 1 - e * 1.4), (9 + e, 1 - e * 1.4), (9 + e, 17), (-9 - e, 17))] for z, e in ((10.2, 0), (15.2, 0), (15.21, .3), (19.4, 2.0))]; skin(m, B[:2], white); skin(m, B[2:], glass, cap0=white); slab(m, [(x + a, y + b) for a, b in ((-12.4, -4), (12.4, -4), (12.4, 18.4), (-12.4, 18.4))], 19.4, 20.2, steel)
    if L < 2: [bar(m, (x + a, y + 9, 20.2), (x + a, y + 9, h), .1, steel, 4) for a, h in ((-6, 23), (0, 25), (5, 22.4))]; [fin(m, (x + u, y + 1), (0, -1), 10.4, 15.2, .2, .15, blue) for u in np.linspace(-8, 8, 9)]
    else: bar(m, (x, y + 9, 20.2), (x, y + 9, 25), .16, steel, 3)
    # podium above the middle of the pits
    x = (X0 + X1) / 2 + 30; y = F(x); slab(m, [(x - 8, y - 3.4), (x + 8, y - 3.4), (x + 8, y + 2), (x - 8, y + 2)], 5.7, 6.5, dark); [bx(m, (x + a, y - 1.2, 6.5 + h / 2), (2.4, 2, h), (blue, white, blue)[i]) for i, (a, h) in enumerate(((-2.6, .7), (0, 1.1), (2.6, .45)))]


def autodrome_stand(m, L):
    white, conc, steel, seat, seat2, dark = st(0xeceeec, .5, .05, 17), st(0xc2bcae, .85), st(0xc6cbcd, .35, .5), st(0x2560ad, .55, 0, 89), st(0xd8dadb, .55, 0, 89), st(0x34393c, .6); W, y0, y1 = 91, -12.4, 12.6; N = (18, 8, 1)[L]; bays = 13
    Z = lambda f: 2.2 + 10.6 * f ** 1.12; Y = lambda f: y0 + 1.5 + 19 * f
    for b in range(bays):  # blocks of seats with stairs between them
        xa, xb = -W + 2 * W * b / bays + .8, -W + 2 * W * (b + 1) / bays - .8; s = seat if b % 3 != 1 else seat2
        if L == 0:
            for i in range(N): f0, f1 = i / N, (i + 1) / N; quad(m, [(xa, Y(f0) + .3, Z(f1)), (xb, Y(f0) + .3, Z(f1)), (xb, Y(f1) + .3, Z(f1)), (xa, Y(f1) + .3, Z(f1))], conc); quad(m, [(xa, Y(f0) + .3, Z(f0)), (xb, Y(f0) + .3, Z(f0)), (xb, Y(f0) + .3, Z(f1)), (xa, Y(f0) + .3, Z(f1))], conc); quad(m, [(xa, Y(f1) - .2, Z(f1) + .02), (xb, Y(f1) - .2, Z(f1) + .02), (xb, Y(f1) - .05, Z(f1) + .75), (xa, Y(f1) - .05, Z(f1) + .75)], s, [(xa, i * .85), (xb, i * .85), (xb, i * .85 + .8), (xa, i * .85 + .8)])
        else: quad(m, [(xa, Y(0), Z(0)), (xb, Y(0), Z(0)), (xb, Y(1), Z(1)), (xa, Y(1), Z(1))], s, [(xa, 0), (xb, 0), (xb, 21), (xa, 21)])
    quad(m, [(-W, Y(0), Z(0) - .15), (W, Y(0), Z(0) - .15), (W, Y(1), Z(1) - .15), (-W, Y(1), Z(1) - .15)], conc); quad(m, [(-W, Y(1), Z(1) - .5), (W, Y(1), Z(1) - .5), (W, Y(0), Z(0) - .5), (-W, Y(0), Z(0) - .5)], conc)
    shell(m, [(-W, y0), (W, y0), (W, y0 + 1.6), (-W, y0 + 1.6)], -1.2, 3.1, white, conc)
    for x in np.linspace(-W, W, bays + 1):  # raking frames with the roof arms
        bar(m, (x, y1 - 1.6, -1.2), (x, y1 - 1.6, 17.0), .42, white, (8, 5, 4)[L]); bar(m, (x, y1 - 1.6, 17), (x, y0 - 3, 18.6), .34, white, (6, 4, 3)[L], .18); bar(m, (x, y1 + .8, 13), (x, y1 - 1.6, 17), .2, white, 4)
        if L < 2: bar(m, (x, y1 - 1.6, 19.8), (x, y0 + 2, 18.4), .09, steel, 3); bar(m, (x, y1 - 1.6, 17), (x, y1 - 1.6, 19.9), .26, white, 5); bar(m, (x, 2, 0), (x, 2, 8.4), .4, conc, 4); bar(m, (x, y1 - 1.6, 12.4), (x, 6, 17.4), .16, white, 4)
    k = (bays * 3, bays, 6)[L]; rows = [[(-W - 1 + (2 * W + 2) * i / k, y, z + (.35 if i % 3 == 0 else -.1) * (L == 0)) for i in range(k + 1)] for y, z in ((y0 - 3.4, 19.0), (-2, 18.3), (y1, 17.3))]; sheet(m, rows, st(0xf2f3f1, .6, 0, 17), angle=20)
    bx(m, (0, y0 - 3.4, 18.9), (2 * W + 2, .3, .9), st(0x1f4c8f, .4))
    if L < 2:
        [bx(m, (x, 7.4, 1.6), (2 * W / bays - 2, .3, 3.2), dark) for x in np.linspace(-W, W, bays + 1)[:-1] + W / bays]; xs = np.linspace(-W + 6, W - 6, 14 if L == 0 else 7); [bx(m, (x, y0 - 3.0, 18.2), (1.6, .5, .5), lamp(0xf5f7ff)) for x in xs]; tubeq(m, [(-W, y0, 4.0), (W, y0, 4.0)], .05, steel)


# ---------------------------------------------------------------- the race track: a flat ribbon laid on the ground, red and white kerbs, the start gantry
def autodrome_track(m, L):
    J = PLANS['autodrome_track']; tar, side, red, white, paint = st(0x3a3b3d, .92), st(0x6d6a65, .95), st(0xb8332c, .8), st(0xe9e8e4, .8), st(0xa8574f, .92); up = (.0, .12, .5)[L]; S = (1, 3, 8)[L]
    for k, T in J['lines'].items():  # each point: x, y and the ground under five places across
        I = list(range(0, len(T), S)); I = I if I[-1] == len(T) - 1 else I + [len(T) - 1]; dz = up + (.16 if k == 'gp' else .12); O = J['across']; R = []
        for i in I:
            a, b = Vector(T[max(0, i - 1)][:2]), Vector(T[min(len(T) - 1, i + 1)][:2]); v = (b - a).normalized(); s = Vector((v.y, -v.x)); R.append([(*(Vector(T[i][:2]) + s * o), z + dz - (.05 if abs(o) > 8 else 0)) for o, z in zip(O, T[i][2:])])
        def strip(j0, j1, style, f=lambda q: True, dz=0.0, ia=0.0, ib=1.0):
            for q in range(len(R) - 1):
                if f(q): e = [Vector(R[r][j0]).lerp(Vector(R[r][j1]), t) + Vector((0, 0, dz)) for r, t in ((q, ia), (q, ib), (q + 1, ib), (q + 1, ia))]; quad(m, [tuple(p) for p in e][::-1], style)
        c = len(O) // 2
        for j in range(1, len(O) - 2): strip(j, j + 1, tar)
        strip(0, 1, side); strip(len(O) - 2, len(O) - 1, side)
        if L < 2:
            bend = lambda q: (lambda a, b: a.x * b.y - a.y * b.x)((Vector(R[q][c][:2]) - Vector(R[max(0, q - 1)][c][:2])).normalized(), (Vector(R[min(len(R) - 1, q + 2)][c][:2]) - Vector(R[min(len(R) - 2, q + 1)][c][:2])).normalized())
            for g in (1, -1): turn = [any(g * bend(min(len(R) - 2, max(0, q + e))) > .035 * S for e in (-1, 0, 1)) for q in range(len(R) - 1)]; j0, j1 = (0, 1) if g > 0 else (len(O) - 1, len(O) - 2); strip(j0, j1, red, lambda q: turn[q] and q % 2 == 0, .06, .72, 1.0); strip(j0, j1, white, lambda q: turn[q] and q % 2 == 1, .06, .72, 1.0); strip(j0, j1, paint, lambda q: turn[q], .02, 0, .72)
            strip(1, 2, white, lambda q: True, .02, .02, .07); strip(len(O) - 2, len(O) - 3, white, lambda q: True, .02, .02, .07)
    (x, y, z), a = J['start'][0], J['start'][1][0]; u, v = Vector((cos(a), sin(a))), Vector((-sin(a), cos(a))); steel, blue = st(0xd3d7d8, .35, .5), st(0x1f4c8f, .4)  # start line and gantry
    for s in (-1, 1): bar(m, (*(Vector((x, y)) + v * s * 9.5), z - 1), (*(Vector((x, y)) + v * s * 9.5), z + 8.5), .3, steel, (8, 5, 4)[L])
    bx(m, (x, y, z + 7.6), (1.0, 19.6, 1.9), blue, a); L < 2 and [text(m, 'START', (*(Vector((x, y)) + u * s * .52), z + 7.0), 1.2, st(0xffffff, .4, 0, 11), a + s * pi / 2, d=.06) for s in (-1, 1)]
    if L == 0:
        for i in range(16):
            for j in range(2): c = Vector((x, y)) + v * (-6 + .8 * i) + u * (j * .8 - 2); quad(m, [(*(c + u * p + v * q), z + .2) for p, q in ((0, 0), (.8, 0), (.8, .8), (0, .8))], white if (i + j) % 2 else st(0x17181a, .9))
        for i in range(12): c = Vector((x, y)) - u * (6 + 8 * i) * J['dir'] + v * (3 if i % 2 else -3); [quad(m, [(*(c + u * p + v * q), z + .2) for p, q in w], white) for w in (((0, -1.3), (.18, -1.3), (.18, 1.3), (0, 1.3)), ((-1.6, 1.15), (0, 1.15), (0, 1.3), (-1.6, 1.3)), ((-1.6, -1.3), (0, -1.3), (0, -1.15), (-1.6, -1.15)))]


ALL_P = dict(hindu_temple=hindu_temple, wasl_plaza=wasl_plaza, wasl_ring=wasl_ring, alif=alif, uae_pavilion=uae_pavilion, terra=terra, expo_portal=expo_portal, motiongate=motiongate, motiongate_hall=motiongate_hall,
    legoland_dubai=legoland_dubai, legoland_miniland=legoland_miniland, legoland_castle=legoland_castle, legoland_hotel=legoland_hotel, legoland_water_park=legoland_water_park,
    real_madrid_world=real_madrid_world, real_madrid_coaster=real_madrid_coaster, real_madrid_flyer=real_madrid_flyer, riverland_dubai=riverland_dubai,
    img_worlds=img_worlds, gv_gate=gv_gate, gv_landmarks=gv_landmarks, gv_wheel=gv_wheel, autodrome=autodrome, autodrome_stand=autodrome_stand, autodrome_track=autodrome_track); FLAT = ('autodrome_track',)

if __name__ == '__main__':
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); DIST = dict(hindu_temple=5, hala=6)
    for i in ids or ALL_P:
        t0 = time.time(); reset(); n = []
        for L, name in enumerate(('near', 'mid', 'far')): m = Model(); ALL_P[i](m, L); _, t = to_object(name, m, DIST.get(i, 10), (40, 40, 64)[L], i not in FLAT, .5, True, 30); n.append(t)
        export(os.path.join(out, f'landmarks_{i}.glb')); print(f'[landmarks] {i:18s} near {n[0]:6d} mid {n[1]:5d} far {n[2]:5d}  {time.time() - t0:.1f}s', flush=True)
