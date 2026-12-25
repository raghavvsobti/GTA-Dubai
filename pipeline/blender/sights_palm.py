"""Palm Jumeirah, Dubai Marina, JBR, Bluewaters and The World (places 6, 7, 9, 11, 12, 23, 24, 55, 75, 79, 84, 91, 92) in true size.

  python pipeline/blender/sights_palm.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far
  python pipeline/blender/sights_palm.py --look <png> <id> <level> "<azimuth>,<elevation>,<distance>,<x>,<y>,<z>,<field of view>" ...
  bash pipeline/blender/sights_palm.sh [ids...]                the same models, packed into public/assets/models

Outlines and block heights come from the map (sights_palm_plans.py, sights_palm.json). No photo is traced and no foreign model is used.
Facade kinds 60 to 69 are drawn in src/render/models/sights/palm.ts: 60 villa wall with arched windows, 61 terraces with glass rails, 62 sandstone
with small windows, 63 curved hotel terraces, 64 water, 65 shop front, 66 sand and rock, 67 louvres, 68 coloured light, 69 pale stone with a carved net.
"""
import json, os, sys, time
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from landmarks_city import *; HERE = os.path.dirname(os.path.abspath(__file__))

PLANS = json.load(open(os.path.join(HERE, 'sights_palm.json')))
WHITE, CREAM, SAND, PINK = st(0xeeece6, .55), st(0xdfcfae, .7), st(0xd6c09a, .8), st(0xd9a994, .7)
GREY, DARK, STEEL, ROOFC, WATER = st(0xb4b7b8, .5, .2), st(0x24282c, .5, .2), st(0xc2c8cb, .32, .7), st(0xb9b2a2, .9), st(0x35b0c2, .06, 0, 64)
GLASS, BLUE, SHOP, GREEN = st(0x8fa0aa, .2, .4, 7), st(0x9fb6c6, .2, .4, 14), st(0xd8d2c4, .5, 0, 65), st(0x5f7d43, .95)
def k_(s, part): return (*s[:5], part)
def glow(h): return st(h, .4, 0, 11)
def V2(p): return Vector(p[:2])
def pl(i, k): return [tuple(p) for p in PLANS[i][k]]
def outl(i): return ccw([tuple(p) for p in PLANS[i]['main'][0]])
def rect(c, l, w, a=0): return [(c[0] + q[0], c[1] + q[1]) for q in (rot(p, a) for p in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)))]
def boxy(P):
    """The four corners of the smallest turned rectangle around an outline."""
    best = None
    for a, b in zip(P, P[1:] + P[:1]):
        t = math.atan2(b[1] - a[1], b[0] - a[0]); Q = [rot(p, -t) for p in P]; x0, x1, y0, y1 = min(q[0] for q in Q), max(q[0] for q in Q), min(q[1] for q in Q), max(q[1] for q in Q); A = (x1 - x0) * (y1 - y0)
        if best is None or A < best[0]: best = (A, [rot(p, t) for p in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])
    return best[1]
def cut(P, c):
    """Corners cut off by c."""
    o = []
    for i, p in enumerate(P): a, b, d = V2(P[i - 1]), V2(p), V2(P[(i + 1) % len(P)]); o += [tuple(b + (a - b).normalized() * c), tuple(b + (d - b).normalized() * c)]
    return o
def bx(m, c, s, style, a=0, bevel=0): m.add(box(c, s, a), style, bevel, solid=bevel > 0)
def slabs(m, P, z0, z1, step, h, out, style, L, every=5, top=True, taper=None):
    """Floor edges all the way up: each floor near, every fifth and thicker from afar."""
    if L == 2: return
    s = step * (1 if L == 0 else every); z = z0
    while z < z1 - .1: ledge(m, P if taper is None else taper(z), z, h * (1 if L == 0 else 1.8), out, style, top and L == 0, angle=30); z += s
def zones(m, a, b, z0, z1, Z):
    """A wall from a to b in upright strips: (share of the width, depth of the recess, style). Returns close the steps."""
    a, b = V2(a), V2(b); t = b - a; W = t.length; t = t / W; n = Vector((t.y, -t.x)); T = sum(q[0] for q in Z); s = 0; d0 = 0; prev = Z[0][2]
    for f, d, y in Z + [(0, 0, None)]:
        if abs(d - d0) > .02:
            p, q = a + t * s - n * d0, a + t * s - n * d; side = prev if d > d0 else (y or prev); side = k_(side, 0) if d > d0 else side
            wall(m, tuple(p), tuple(q), z0, z1, k_(side, 0))
        if y is None: break
        w = f / T * W; wall(m, tuple(a + t * s - n * d), tuple(a + t * (s + w) - n * d), z0, z1, y); s += w; d0 = d; prev = y
def body(m, P, z0, z1, Z, roof=ROOFC, corner=None):
    """An upright block: the long edges get the strips Z (one list, or one per edge), short ones the style `corner`."""
    n = len(P); E = [math.dist(P[i], P[(i + 1) % n]) for i in range(n)]; j = 0
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        if corner and E[i] < max(E) * .45: wall(m, a, b, z0, z1, corner)
        else: zones(m, a, b, z0, z1, Z if isinstance(Z[0], tuple) else Z[j % len(Z)]); j += 1
    if roof: m.add((at(P, z1), [tuple(range(n))]), roof, solid=False)
def parapet(m, P, z, h, t, style): skin(m, [at(P, z), at(P, z + h), at(off(P, -t), z + h), at(off(P, -t), z)], style, angle=20)
def text(m, s, o, h, style, ang=0.0, d=.15, bend=None, flat=False):
    """Plain lettering from Blender's own font, read from the right hand side of `ang` (0: seen from -y). flat lays it on the ground."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = 1; cu.align_x = 'CENTER'; cu.resolution_u = 1; ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob); bpy.context.view_layer.update(); me = ob.to_mesh()
    V = [(v.co.x * h / .7, v.co.y * h / .7) for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; ob.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.curves.remove(cu); e = {(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])}; e = [(a, b) for a, b in e if (b, a) not in e]; n = len(V); P = []; c, q = cos(ang), sin(ang)
    for k in (0, d): P += [(o[0] + c * x - q * y, o[1] + q * x + c * y, o[2] + k) if flat else (o[0] + c * x + q * k, o[1] + q * x - c * k, o[2] + y) for x, y in V]
    up = [tuple(i + n for i in f) for f in F]; a, b, g = (Vector(P[i]) for i in up[0][:3]); w = Vector((0, 0, 1)) if flat else Vector((q, -c, 0)); fl = (b - a).cross(g - a).dot(w) < 0
    if fl: up = [f[::-1] for f in up]; e = [(b, a) for a, b in e]
    m.add((P, up + ([(a, b, b + n, a + n) for a, b in e] if d > .05 else [])), style, angle=20, solid=False)
def mark(m, i, dz=8):
    """A red lamp on a mast."""
    m.add(lathe([(.35, i[2]), (.6, i[2] + .6), (.2, i[2] + 1.2)], 6, i[:2]), RED, solid=False)
def tree(m, x, y, h=5, r=2.4, seed=0, c=0x5b7440, z=0):
    g = np.random.default_rng(seed + int(x * 7 + y * 13) % 9999); bar(m, (x, y, z), (x, y, z + h * .55), .16, st(0x6b5640, .9), 4, .1); q = 6; R = [[(x + r * f * cos(2 * pi * j / q + a0) * g.uniform(.8, 1.15), y + r * f * sin(2 * pi * j / q + a0) * g.uniform(.8, 1.15), z + h * e) for j in range(q)] for f, e, a0 in ((.55, .42, 0), (1, .62, .4), (.75, .86, .2), (.2, 1, 0))]; m.add(loft(R, True, True), st(c, .95), angle=80, solid=False)
def palmtree(m, x, y, h=7.5, near=True, z=0, seed=0, r=2.7):
    """A small date palm for terraces and beaches: trunk and drooping fronds of two faces each."""
    g = np.random.default_rng(int(abs(x) * 31 + abs(y) * 17) + seed); bar(m, (x, y, z), (x, y, z + h), .2, st(0x7d6a52, .95), 4, .14); k = 9 if near else 5; V, F = [], []; a0 = g.uniform(0, 6); top = Vector((x, y, z + h))
    for i in range(k):
        a = a0 + i * 2 * pi / k; d = Vector((cos(a), sin(a), 0)); s = Vector((-d.y, d.x, 0)); u = g.uniform(.15, .75); A, B_, C = top, top + d * r * .55 + Vector((0, 0, u)), top + d * r + Vector((0, 0, u - 1.35)); o = len(V); w = .42 if near else .8
        V += [A - s * .1, A + s * .1, B_ + s * w - Vector((0, 0, .18)), B_, B_ - s * w - Vector((0, 0, .18)), C]; q = [(1, 2, 3), (0, 3, 4), (0, 1, 3), (3, 2, 5), (4, 3, 5)]; F += [tuple(o + j for j in f) for f in q] + [tuple(o + j for j in f[::-1]) for f in q]
    m.add((V, F), st(0x6d8248, .8), angle=30, solid=False)
def brolly(m, x, y, z, r, style, n=8, h=2.3): bar(m, (x, y, z), (x, y, z + h), .05, STEEL, 4); m.add(loft([[(x + r * cos(2 * pi * j / n), y + r * sin(2 * pi * j / n), z + h) for j in range(n)], [(x + .05 * cos(2 * pi * j / n), y + .05 * sin(2 * pi * j / n), z + h + r * .32) for j in range(n)]], True, False), style, angle=40, solid=False)


# ---------------------------------------------------------------- Atlantis The Royal: stacked blocks with open floors between them, from the block list of the map
def royal(m, L):
    J = PLANS['atlantis_royal']; tan, bronze, core, soff = st(0xe9e3d8, .45, 0, 63), st(0xb79a78, .35, .4), st(0x6b5d4e, .5, .2, 7), st(0xd8c7ab, .6); edge = st(0xf3efe7, .4)
    P = [(ccw([tuple(p) for p in q['p']]), q['h'], q['m'] or 0) for q in J['parts']]
    for Q, h, z in P:
        a = abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(Q, Q[1:] + Q[:1]))) / 2
        if a < 40: [bar(m, (*centre(Q), 0), (*centre(Q), 20.4), 1.1, edge, 8)] if L < 2 else None; continue
        if h == 21 and z == 20: slab(m, Q, z, h + .4, edge); L < 2 and slab(m, off(Q, -1.2), z - .25, z, glow(0xffe0b0)); continue
        if L == 2: Q = boxy(Q)
        c = z == 0 and h > 60
        if c: shell(m, off(Q, .0 if L == 2 else -.6), z, h, core, bronze); continue
        n = max(1, round((h - z) / 4)); f = (h - z) / n
        if L == 2: shell(m, Q, z, h, tan, ROOFC); m.add((at(Q, z), [tuple(range(len(Q)))[::-1]]), soff, solid=False); continue
        shell(m, off(Q, -2.1), z, h, tan, None, angle=50); slab(m, Q, z - .3, z + .45, edge); slab(m, Q, h - .35, h + .5, edge)
        if L == 0:
            for i in range(1, n): slab(m, Q, z + i * f - .2, z + i * f + .22, edge)
            R = off(Q, -.12)
            for i in range(n): skin(m, [at(R, z + i * f + .3), at(R, z + i * f + 1.35)], st(0xbfd0d4, .08, .3), angle=50)  # glass rails
            fins(m, Q, 8.2, z + .3, h, .02, .22, edge, 2.0, top=False)
            if z > 20: slab(m, off(Q, -2.4), z - .55, z - .3, glow(0xffd9a0))
        if L == 0 and h > 40 and (int(h) % 3 == 0 or h > 130):  # planted terraces with plunge pools
            c0 = centre(Q); g = np.random.default_rng(int(h + z))
            for i in range(5): u, v = g.uniform(.2, .8), Vector(Q[int(g.integers(len(Q)))]); p = v.lerp(Vector(c0), u * .45 + .1); tree(m, p.x, p.y, 3.2, 1.3, i, z=h + .4)
    # the bridge: a long tray with the pool on it, 90 m up, and Cloud 22 with its white sails
    B_ = ccw(pl_('atlantis_royal', 'bridge')); slab(m, B_, 89.4, 91.2, edge); xs = [p[0] for p in B_]; T = J['bridge']
    if L < 2:
        parapet(m, off(B_, -.1), 91.2, 1.1, .12, st(0xbfd0d4, .08, .3)); W = [p for p in off(B_, -1.4)]; m.add((at(W, 91.35), [tuple(range(len(W)))]), st(0xdccfb4, .7), solid=False); slab(m, off(B_, -3), 88.9, 89.4, glow(0xffd49a))
    y0 = min(p[1] for p in B_); cx = sum(xs) / len(xs); ys = lambda x: min(p[1] for p in B_ if abs(p[0] - x) < 26)
    pool = [(x, ys(x) + 1.2) for x in np.linspace(cx - 45, cx + 45, 9)]; pool += [(x, y + 8.5) for x, y in pool[::-1]]; m.add((at(pool, 91.6 if L else 91.55), [tuple(range(len(pool)))]), WATER, solid=False)
    if L == 0:
        parapet(m, ccw(pool), 91.2, .5, .5, edge)
        for i in range(12): x = cx - 44 + i * 8; brolly(m, x, ys(x) + 13.5, 91.3, 2.1, WHITE)
        for i in range(10): x = cx - 40 + i * 9; palmtree(m, x, ys(x) + 17.5, 5.5, z=91.3)
        for x in (cx - 18, cx + 18): bx(m, (x, ys(x) + 22, 93.2), (16, 5, 3.6), st(0xe9e3d8, .5, 0, 65)); slab(m, rect((x, ys(x) + 22), 19, 8), 95, 95.4, edge)
    # entrance: water steps and a row of palms under the canopy
    if L == 0:
        C = [q for q in P if q[1] == 21 and q[2] == 20][0][0]; c = centre(C)
        for i in range(9): bx(m, (c[0] - 18 + i * 4.5, c[1] + 2, 3), (.5, 12, 6), glow(0xffdca8) if i % 4 == 0 else st(0xb79a78, .3, .6))
        text(m, 'ATLANTIS  THE ROYAL', (c[0], max(p[1] for p in C) + .3, 20.1), 1.5, glow(0xfff0d0), pi, .2)
def pl_(i, k): v = PLANS[i][k]; return [tuple(p) for p in (v if not isinstance(v[0], dict) else v[0]['p'])]


# ---------------------------------------------------------------- The Palm Tower, 232 m: hotel, homes, the pool deck and the view floor
def palm_tower(m, L):
    P = boxy(outl('palm_tower')); w = max(p[0] for p in P) * 2; d = max(p[1] for p in P) * 2; X, Y = w / 2 - .5, d / 2 - .4; Q = rect((0, 0), 2 * X, 2 * Y); FH = 3.95; top = 206
    frame, glass, rail, warm = st(0xe4e1da, .5), st(0xb7bfc2, .3, .3, 5), st(0xcfd4d6, .3, .5), st(0xc9b594, .5, .2)
    g2 = k_(st(0xa9b6bd, .2, .4), 14); pier = k_(frame, 21); Zl = [(3, 0, frame), (9, 1.4, glass), (1.2, 0, frame), (9, 1.4, glass), (1.6, 0, frame), (10, .5, g2), (1.6, 0, frame), (9, 1.4, glass), (1.2, 0, frame), (9, 1.4, glass), (3, 0, frame)]; Zs = [(2, 0, frame), (5, 1.2, glass), (1.2, 0, frame), (5.5, .5, g2), (1.2, 0, frame), (5, 1.2, glass), (2, 0, frame)]
    lob = 13; body(m, off(Q, -1.8), 0, lob, [(1, 0, GLASS)], None); body(m, Q, lob, 78, [Zl, Zs]); body(m, off(Q, -.0), 82, top, [Zl, Zs]); shell(m, off(Q, -1.6), 78, 82, k_(DARK, 67), None)
    if L < 2:
        ledge(m, Q, lob - 1.2, 2.0, .5, frame); ledge(m, Q, 81.6, .9, .35, frame); ledge(m, Q, 77.4, .9, .35, frame); fins(m, Q, 5.98, 0, lob, .4, 1.1, frame, .55); slabs(m, off(Q, -1.35), lob + FH, top, FH, .5, 1.3, frame, L, 4)
        for s in (-1, 1): slab(m, rect((s * 16, Y + 4), 14, 9), 5.2, 5.8, warm); slab(m, rect((s * 16, Y + 4), 12, 7), 5.05, 5.2, glow(0xffe2b8))
    # pool deck at 210 m: a tray that stands out on all sides, water to its edge, then the glass room of the view floor under a thin roof
    T = off(Q, 2.2); shell(m, off(Q, -2.5), top, 211, GLASS, None); slab(m, T, 209.6, 211, frame); L < 2 and slab(m, off(T, -1), 209.2, 209.6, glow(0x7fd8ff))
    W = [(at(T, 211.25)[i]) for i in range(4)]; I = off(Q, -3.2); V = at(off(T, -.25), 211.35) + at(I, 211.35); m.add((V, [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]), WATER, solid=False)
    skin(m, [at(T, 211), at(T, 211.8), at(off(T, -.25), 211.8), at(off(T, -.25), 211.2)], st(0xbfd8dc, .06, .2), angle=20)
    C = off(Q, -5.2); shell(m, C, 211, 217, k_(DARK, 7), None); K = off(Q, -1.2); slab(m, K, 217, 218.2, frame); shell(m, off(K, -.8), 218.2, 225.5, st(0xaebfca, .1, .5, 15), None)
    slab(m, off(K, .6), 225.5, 226.8, frame); parapet(m, off(K, .1), 226.8, 4.6, .8, st(0xe4e1da, .5, 0, 67)); bx(m, (0, 0, 228.4), (w * .5, d * .4, 3.4), GREY)
    if L < 2:
        slab(m, off(K, .3), 225.1, 225.5, glow(0xffe9c8)); ledge(m, off(K, .1), 231.2, .8, .15, glow(0xe8f2ff), True)
        for x, y in K: bx(m, (x * .97, y * .92, 221.8), (1.3, 1.3, 7.4), frame)
        fins(m, off(K, -.8), 3.6, 218.2, 225.5, .25, .16, STEEL)
    if L == 0:
        for i in range(14): x = -X + 5 + i * (2 * X - 10) / 13; brolly(m, x, -Y + 1.2, 211.4, 1.3, WHITE, 6, 2.0); brolly(m, x, Y - 1.2, 211.4, 1.3, WHITE, 6, 2.0)
    text(m, 'THE VIEW', (0, -(Y - 1.2) - .55, 227.9), 2.6, glow(0xffffff), 0, .2) if L < 2 else None; text(m, 'THE VIEW', (0, (Y - 1.2) + .55, 227.9), 2.6, glow(0xffffff), pi, .2) if L < 2 else None


# ---------------------------------------------------------------- Nakheel Mall: pale stone, a glass street through the middle, car decks behind louvres
def nakheel_mall(m, L):
    P = outl('nakheel_mall'); stone, shop, louv, trim = st(0xe6dfd0, .65, 0, 69), st(0xe6dfd0, .6, 0, 65), st(0xcfc9bb, .6, .1, 67), st(0xf1ede3, .5); n = len(P); H = 23.0
    if L == 2: shell(m, off(P, 0), 0, H, k_(stone, 12), ROOFC)
    else:
        g = 6.4
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; l = math.dist(a, b); mid = (V2(a) + V2(b)) / 2; back = mid.y < -30  # decks look to the south side of the plot
            wall(m, a, b, g, H, louv if back and l > 24 else stone); t = (V2(b) - V2(a)) / l; nn = Vector((t.y, -t.x)); zones(m, a, b, 0, g, [(1.4, 0, k_(trim, 12))] + [(8, 1.6, shop), (1.4, 0, k_(trim, 12))] * max(1, round(l / 9.4)))
            if l > 26 and not back and L == 0:  # tall glass bays that lean out of the stone
                for q in np.arange(16, l - 12, 26): c = V2(a) + t * float(q); G = [tuple(c - t * 6), tuple(c - t * 6 + nn * 1.5), tuple(c + t * 6 + nn * 1.5), tuple(c + t * 6)]; skin(m, [at(G, g + 1.4), at(G, H - 2.6)], k_(BLUE, 7), closed=False, angle=20); slab(m, ccw(G), H - 2.6, H - 1.9, trim); slab(m, ccw(G), g + .9, g + 1.5, trim)
        m.add((at(P, H), [tuple(range(n))]), ROOFC, solid=False); ledge(m, P, g - .3, 1.0, 1.1, trim); ledge(m, P, H - .8, 1.6, .7, trim); parapet(m, P, H + .8, 1.0, .5, trim); ledge(m, P, H - 1.1, .28, .5, glow(0xffe6bf), False)
    # roof: the long glass vault above the mall street, a round glass dome, plant rooms and the top car deck
    ax, ay, bx_, by = -96, 6, 108, 2; k = (12, 7, 3)[L]; R = 9.5; A = [(R * cos(pi * i / k), 5.6 * sin(pi * i / k)) for i in range(k + 1)]
    V = [[(x, ay + (by - ay) * (x - ax) / (bx_ - ax) + y, H + .6 + z) for y, z in A] for x in np.linspace(ax, bx_, (18, 9, 2)[L])]; skin(m, V, k_(BLUE, 7), closed=False, angle=60)
    if L < 2:
        for r in V: m.add(tube([Vector(p) + Vector((0, 0, .12)) for p in r], .16, 4, False, False), trim, angle=100, solid=False)
        for q, s in ((V[0], 1), (V[-1], -1)): m.add((q, [tuple(range(k + 1))[::s]]), GLASS, solid=False)
    dome(m, 17, H + 1.2, 5.8, (28, 14, 8)[L], k_(BLUE, 7), (70, 50), k=(6, 4, 2)[L]); L < 2 and m.add(lathe([(17.2, H), (18, H + .1), (18, H + 1.6), (17, H + 1.8)], (28, 14, 8)[L], (70, 50), False, False), trim, solid=False)
    if L == 0:
        for i in range(14): t = 2 * pi * i / 14; m.add(tube([(70 + 17.1 * cos(e) * cos(t), 50 + 17.1 * cos(e) * sin(t), H + 1.3 + 5.85 * sin(e)) for e in np.linspace(0, 1.5, 6)], .14, 4, False, False), trim, solid=False)
    for x, y, a, b, h in ((20, 62, 34, 16, 4.6), (-50, 48, 40, 20, 4.2), (-30, -46, 60, 24, 3.6), (60, -52, 46, 18, 4.4), (-90, -30, 20, 26, 5)): bx(m, (x, y, H + h / 2), (a, b, h), k_(GREY, 67)); L == 0 and [m.add(lathe([(1.5, H + h), (1.5, H + h + 1.1), (1.2, H + h + 1.2)], 10, (x + u, y)), GREY, solid=False) for u in np.arange(-a / 2 + 3, a / 2 - 2, 5)]


# ---------------------------------------------------------------- Dubai Marina
def ocean_heights(m, L):
    """Three faces turn on the way up, the roof is one slanting cut."""
    P = outl('ocean_heights'); n = (26, 9, 3)[L]; c = centre(P); blue, terr, band = st(0x5f93b4, .12, .5, 14), st(0xdfe6e8, .35, .1, 61), st(0xe8eef0, .35, .2); top = [310, 300, 281, 290]; R = []
    for i in range(n + 1):
        f = i / n; a = math.radians(21) * smooth(.12, 1.0, f); k = 1 - .15 * smooth(.2, 1, f); r = []
        for j, p in enumerate(P): q = rot(((p[0] - c[0]) * k, (p[1] - c[1]) * k), -a); r.append((c[0] + q[0], c[1] + q[1], top[j] * f))
        R.append(r)
    for j in range(4):
        q = [[r[j], r[(j + 1) % 4]] for r in R]; w = math.dist(P[j], P[(j + 1) % 4]); skin(m, q, terr if j in (0, 3) else blue, u=[-w / 2, w / 2], closed=False, angle=20)
    m.add(([R[-1][j] for j in range(4)], [(0, 1, 2, 3)]), blue, solid=False)
    if L < 2:
        for j in range(4): m.add(tube([Vector(r[j]) for r in R], .5, 4, False, True), band, angle=100, solid=False)
        z = 14; ring = lambda z: [tuple(Vector(R[int(q)][j]).lerp(Vector(R[min(n, int(q) + 1)][j]), q % 1)) for j in range(4) for q in [min(n - .001, z / top[j] * n)]]
        while z < 276:
            r = ring(z)
            for j in (0, 3): a, b = Vector(r[j]), Vector(r[(j + 1) % 4]); t = (b - a).normalized(); nn = Vector((t.y, -t.x, 0)); a, b = a + t * 1.2, b - t * 6; V = [a, b, b + nn * 1.5, a + nn * 1.5]; V += [v + Vector((0, 0, 1.0 if L == 0 else 1.6)) for v in V]; m.add(([tuple(v) for v in V], [(3, 2, 1, 0), (3, 7, 6, 2)[::-1], (4, 5, 6, 7), (0, 3, 7, 4), (1, 5, 6, 2)]), band, angle=20)
            z += 3.7 if L == 0 else 14.8
        Q = off(P, 2.5); shell(m, Q, 0, 11, st(0xd8dde0, .4, .1, 65), ROOFC); ledge(m, Q, 5.2, .8, .8, band); ledge(m, Q, 10.4, 1.2, .4, band)
        for j in range(4): a, b = Vector(R[-1][j]), Vector(R[-1][(j + 1) % 4]); m.add(tube([a + Vector((0, 0, .1)), b + Vector((0, 0, .1))], .45, 4), band, angle=100, solid=False)
    mark(m, (*R[-1][0][:2], 309.6))


def crown_ribs(m, r0, z0, r1, z1, n, w, style, bow=0.0, a0=0.0):
    for i in range(n): t = a0 + 2 * pi * i / n; m.add(tube([((r0 + (r1 - r0) * f + bow * sin(pi * f)) * cos(t), (r0 + (r1 - r0) * f + bow * sin(pi * f)) * sin(t), z0 + (z1 - z0) * f) for f in np.linspace(0, 1, 5)], w, 4, False, True), style, angle=100, solid=False)


def elite(m, L):
    """Sand coloured piers with blue glass between them, an arched head, a blue glass bell and a pale open crown."""
    P = boxy(outl('elite_residence')); X = max(p[0] for p in P); Y = max(p[1] for p in P); cr, tr, bl, bal = st(0xe2c893, .65, 0, 21), st(0xefe0bd, .6), st(0x4f83ad, .15, .5, 14), st(0xe2c893, .6, 0, 5)
    Z = [(7.5, 0, cr), (1.2, -.5, tr), (5, 1.6, bal), (4, 2.6, bl), (1.4, .4, tr), (6.5, .9, cr), (1.4, .4, tr), (4, 2.6, bl), (5, 1.6, bal), (1.2, -.5, tr), (7.5, 0, cr)]; Q = rect((0, 0), 2 * X - 1, 2 * Y - 1)
    body(m, Q, 0, 302, Z if L < 2 else [(7, 0, cr), (9, 1, bl), (8, 0, cr), (9, 1, bl), (7, 0, cr)]); R = rect((0, 0), 2 * X - 5.5, 2 * Y - 5.5); body(m, cut(R, 5), 302, 322, [(6, 0, cr), (12, .8, bl), (6, 0, cr)], ROOFC, k_(tr, 21))
    if L < 2:
        for z, h, o in ((14, 1.6, 1.4), (96, 2.4, .9), (100, .8, .6), (196, 2.4, .9), (200, .8, .6), (300.6, 2, 1.0)): ledge(m, Q, z, h, o, tr)
        for a in range(4):  # the arched head of each middle bay
            d = Vector((cos(a * pi / 2), sin(a * pi / 2))); t = Vector((-d.y, d.x)); o = (X if a % 2 == 0 else Y) - .4; w = 7.2; A = [(-w, 270)] + [(-w * cos(pi * i / 10), 292 + 9 * sin(pi * i / 10)) for i in range(11)] + [(w, 270)]
            F = [(*(d * (o + .6) + t * s * 1.0), z) for s, z in A]; I = [(*(d * (o + .6) + t * s * .74), 270 + (z - 270) * .86) for s, z in A]; k = len(A); m.add((F + I, [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]), tr, solid=False); m.add((F + [(x - d.x * 2, y - d.y * 2, z) for x, y, z in F], [(i, k + i, k + i + 1, i + 1) for i in range(k - 1)]), tr, angle=40, solid=False)
            for s in (-1, 1): bx(m, (*(d * (X - 4) * 1 + t * s * (Y - 4.5)), 305), (5, 5, 10), cr); bx(m, (*(d * (X - 4) * 1 + t * s * (Y - 4.5)), 310.3), (6, 6, .8), tr)
        slabs(m, off(Q, -1.7), 17.6, 300, 3.65, .5, .9, tr, L, 6)
        B0 = off(Q, 1.2); shell(m, B0, 0, 14, k_(cr, 65), ROOFC); ledge(m, B0, 6.4, .8, .8, tr); ledge(m, B0, 13.2, 1.4, .5, tr)
    n = (24, 12, 8)[L]; r = lambda z: 17.2 - 7.0 * smooth(318, 356, z); zs = np.linspace(318, 356, (7, 4, 3)[L]); skin(m, [at([(x, y) for x, y in ell(r(z), r(z), n)], float(z)) for z in zs], bl, angle=60, cap1=ROOFC)
    if L < 2: crown_ribs(m, 17.4, 316, 10.4, 357, 8, .55, tr, 1.4, pi / 8)
    m.add(lathe([(10.4, 354), (11.4, 356), (11.4, 358), (9.8, 359), (9.6, 366), (11.6, 369.5), (11.6, 371), (10, 371), (9.0, 368)], 8 if L else 16), tr, angle=30, solid=False)
    if L < 2:
        for i in range(8): t = pi / 8 + i * pi / 4; bx(m, (10.6 * cos(t), 10.6 * sin(t), 372.4), (1.1, 1.1, 3.6), tr, t)
    m.add(lathe([(4, 359), (3.6, 370), (1.2, 374.5), (.5, 375), (.3, 380)], 8), tr, angle=50, solid=False); mark(m, (0, 0, 379))


def torch(m, L):
    """White frame and blue glass, a wide white belt at the plant floors, set back shoulders and a small pale dome with a mast."""
    P = boxy(ccw([tuple(p) for p in PLANS['torch']['main'][0]])); X = max(p[0] for p in P) - .6; Y = max(p[1] for p in P) - .6; Q = cut(rect((0, 0), 2 * X, 2 * Y), 6.2); wh, gl, bal, sp = st(0xe3e7e8, .45, .1), st(0x6f95ab, .12, .5, 14), st(0xe3e7e8, .4, .1, 61), st(0xe3e7e8, .5, .1, 21)
    Z = [(2.4, 0, wh), (5, .8, gl), (1.0, .1, wh), (8.5, -.6, bal), (1.0, .1, wh), (5, .8, gl), (2.4, 0, wh)]; base = ccw([tuple(p) for p in PLANS['torch']['base']])
    shell(m, base, 0, 15, st(0xd8d3c8, .6, 0, 65), ROOFC); body(m, Q, 15, 112, Z, None, bal); body(m, off(Q, .25), 112, 120, [(1, 0, k_(wh, 67))], ROOFC); body(m, off(Q, -.5), 120, 318, Z, ROOFC, bal); S = off(Q, -3.2); body(m, S, 318, 331, [(3, 0, wh), (9, .6, gl), (3, 0, wh)], ROOFC, bal)
    if L < 2:
        ledge(m, base, 6.2, .8, .9, wh); ledge(m, base, 14, 1.8, .5, wh)
        for z in (15, 111, 119.4, 316.6, 330): ledge(m, off(Q, -3.2 if z > 318 else 0), z, 1.6, .9, wh)
        slabs(m, off(Q, -.1), 19, 110, 3.75, .42, .9, wh, L, 5); slabs(m, off(Q, -.6), 124, 316, 3.75, .42, .9, wh, L, 5)
        for i, p in enumerate(Q): fin(m, p, V2(p).normalized(), 15, 334 if i % 2 else 326, 1.0, .9, wh)
    n = (24, 12, 8)[L]; m.add(lathe([(13.2, 331), (13.2, 333.5), (12.2, 334), (11.4, 337), (8.6, 340.5), (4.5, 342.6), (2.2, 343.2), (2.0, 344.6), (.5, 345), (.32, 352)], n), st(0xcfdfdf, .35, .3), angle=35, solid=False)
    if L < 2: crown_ribs(m, 13.4, 326, 4.6, 343, 8, .5, wh, 2.2, pi / 8)
    mark(m, (0, 0, 351))


def emirates_crown(m, L):
    P = boxy(outl('emirates_crown')); X = max(p[0] for p in P) - .8; Y = max(p[1] for p in P) - .8; Q = cut(rect((0, 0), 2 * X, 2 * Y), 3.6); wh, gl, bal = st(0xe8e6dd, .55), st(0x5d8f92, .1, .5, 14), st(0xe8e6dd, .5, 0, 5)
    Z = [(1.4, 0, wh), (6, 1.2, bal), (1.6, -.2, wh), (8, 1.6, gl), (1.6, -.2, wh), (6, 1.2, bal), (1.4, 0, wh)]
    body(m, off(Q, 2.4), 0, 16, [(1, 0, st(0xd9c8a6, .7, 0, 65))], ROOFC); body(m, Q, 16, 246, Z, ROOFC, k_(wh, 21)); body(m, off(Q, -2.6), 246, 262, [(1.4, 0, wh), (6, .8, bal), (1.2, -.2, wh), (7, 1.0, gl), (1.2, -.2, wh), (6, .8, bal), (1.4, 0, wh)], ROOFC, k_(wh, 21)); body(m, off(Q, -5.6), 262, 271, [(1, 0, k_(wh, 21))], ROOFC)
    if L < 2:
        for o, z in ((2.4, 14.8), (0, 82), (0, 86), (0, 164), (0, 168), (0, 245), (-2.6, 261), (-5.6, 270)): ledge(m, off(Q, o), z, 1.4, .8, wh)
        slabs(m, off(Q, -1.3), 19.6, 244, 3.6, .45, 1.1, wh, L, 5)
        for a in range(4): t = pi / 4 + a * pi / 2; [bx(m, (cos(t) * k * 1.42 * X / 19, sin(t) * k * 1.42 * Y / 19, z), (2.4, 2.4, 6), wh) for k, z in ((16.4, 249), (13.4, 265), (10.8, 273.5))]
    n = (16, 8, 4)[L]; m.add(lathe([(12.6, 271), (12.6, 274), (11.6, 274.4), (7.4, 281), (3.4, 285.6), (3.0, 288), (1.4, 290), (.4, 290.5), (.25, 296)], n), st(0xd7ddd0, .45, .2), angle=30, solid=False)
    if L < 2: crown_ribs(m, 12.8, 271, 3.2, 287, 8, .4, wh, 0, pi / 8)
    mark(m, (0, 0, 295))


def marriott(m, L):
    """Rose stone shoulders that step back, a round blue glass core that ends in a dome, a tall arch at the door."""
    P = boxy(outl('marriott_harbour')); X = max(p[0] for p in P) - .6; Y = max(p[1] for p in P) - .6; pk, tr, gl = st(0xdcae9c, .7, 0, 62), st(0xe9c6b4, .65), st(0x3f6f9d, .12, .55, 14); n = (32, 16, 8)[L]
    for sx in (-1, 1):
        for sy in (-1, 1):
            h = 178 if sx * sy > 0 else 164; c = (sx * (X - 7.2), sy * (Y - 7.0)); Q = rect(c, 14.4, 14); shell(m, Q, 0, h, pk, ROOFC); q2 = rect((c[0] * .93, c[1] * .93), 11, 10.6); shell(m, q2, h, h + 24, pk, ROOFC)
            if L < 2:
                for o, z in ((Q, 30), (Q, 34), (Q, h - 1), (q2, h + 23)): ledge(m, o, z, 1.3, .6, tr)
                for z in np.arange(44, h - 6, 26): ledge(m, Q, float(z), .6, .35, tr)
    R = 17.0; skin(m, [at(ell(R * X / 19.4, R * Y / 18.5, n), z) for z in (30, 214)], gl, angle=60, cap1=ROOFC); m.add(lathe([(R * .98, 214), (R * .98, 224), (R * .9, 232), (R * .74, 239), (R * .5, 244.4), (R * .22, 247), (.8, 247.6), (.35, 248), (.25, 256)], n), gl, angle=40, solid=False)
    for a in range(4):
        d = Vector((cos(a * pi / 2), sin(a * pi / 2))); t = Vector((-d.y, d.x)); o, w = (X, Y - 13.6) if a % 2 == 0 else (Y, X - 14.0); c = d * (o - 2.2); A, B_ = tuple(c - t * w), tuple(c + t * w); wall(m, A, B_, 30 if L < 2 else 0, 196 if a % 2 else 206, gl)
        if L < 2:  # wide glass bay with rose belts, the arch below
            for z in np.arange(36, 196, 3.7 if L == 0 else 14.8): bx(m, (*(d * (o - 2.0)), float(z)), (.9, 2 * w, .5) if a % 2 == 0 else (2 * w, .9, .5), tr if int((z - 36) / 3.7) % 6 == 0 else st(0x9fb4c4, .3, .5))
            q = 14 if L == 0 else 8; arc = [(-w, 0), (-w, 17)] + [(-w * cos(pi * i / q), 17 + 8.5 * sin(pi * i / q)) for i in range(1, q)] + [(w, 17), (w, 0)]; I = [(s * .8, z * .93) for s, z in arc]; f = lambda s, z, e: (*(d * (o - e) + t * s), z); K = len(arc)
            m.add(([f(s, z, .4) for s, z in arc] + [f(s, z, .4) for s, z in I] + [f(s, z, 3.4) for s, z in I], [g for i in range(K - 1) for g in ((i, i + 1, K + i + 1, K + i), (K + i, K + i + 1, 2 * K + i + 1, 2 * K + i))]), tr, angle=30, solid=False); m.add(([f(s, z, 3.2) for s, z in I], [tuple(range(K))]), GLASS, solid=False)
            top = [f(-w, 30, .4), f(w, 30, .4)] + [f(s, z, .4) for s, z in arc[::-1][1:-1]]; m.add((top, [tuple(range(len(top)))]), pk, solid=False)
    if L < 2:
        for z in (213, 223.5, 232): ledge(m, ell(R * (.98 if z < 230 else .88), R * (.98 if z < 230 else .88), n), z, .8, .5, STEEL)
        B0 = off(rect((0, 0), 2 * X, 2 * Y), 5); parapet(m, B0, 0, 9, 4.4, k_(tr, 65)); ledge(m, B0, 8.4, 1.2, .5, tr)
    mark(m, (0, 0, 255))


def marina23(m, L):
    """Eight sides in a white frame with blue louvred glass, slanting columns at the foot, a tall white pyramid of ribs on top."""
    J = PLANS['tower_23_marina']; P = ccw([tuple(p) for p in J['main'][0]]); base = ccw([tuple(p) for p in J['base'][0]]) if isinstance(J['base'][0][0], list) and len(J['base'][0]) > 2 else ccw([tuple(p) for p in J['base']]); wh, gl, wn = st(0xe9ecee, .45, .1), st(0x3b6d99, .12, .5, 14), st(0xe9ecee, .5, .1, 21)
    A = off(P, -.8); body(m, base, 0, 20, [(1, 0, st(0xdadfe2, .5, .1, 65))], ROOFC); Z = [(2, 0, wh), (2.6, .7, wn), (.7, 0, wh), (9, 1.1, gl), (.7, 0, wh), (2.6, .7, wn), (2, 0, wh)]; Zc = [(1, 0, wh), (5, .8, gl), (.8, 0, wh), (5, .8, gl), (1, 0, wh)]
    E = [math.dist(A[i], A[(i + 1) % len(A)]) for i in range(len(A))]; mx = max(E)
    def lift(Q, z0, z1):
        for i in range(len(Q)): zones(m, Q[i], Q[(i + 1) % len(Q)], z0, z1, Z if E[i] > mx * .6 else Zc)
        m.add((at(Q, z1), [tuple(range(len(Q)))]), ROOFC, solid=False)
    lift(A, 36, 330); shell(m, off(A, -3), 20, 36, gl, None); A2 = off(A, -2.4); lift(A2, 330, 346)
    if L < 2:
        for z in list(np.arange(36, 330, 36.7)) + [329]: ledge(m, A, float(z), 1.6, .7, wh)
        ledge(m, A2, 345, 1.4, .6, wh); ledge(m, base, 8, .8, .8, wh); ledge(m, base, 19, 1.5, .5, wh)
        for i in range(len(A)):
            a, b = V2(A[i]), V2(A[(i + 1) % len(A)])
            for f0, f1 in ((0, .25), (.5, .25), (.5, .75), (1, .75)): m.add(tube([(*a.lerp(b, f0), 20), (*a.lerp(b, f1), 36)], .8, 4, False, False, pi / 4), wh, angle=100, solid=False)
        if L == 0:
            for z in np.arange(40, 328, 3.7): ledge(m, off(A, -1.0), float(z), .35, .8, wh, False)
    n = len(A); S = off(A, -3.6); T = [(x * .10, y * .10) for x, y in S]; skin(m, [at(S, 346), at([(x * .52, y * .52) for x, y in S], 368), at(T, 388)], st(0x5b83a6, .15, .5, 7), angle=25, cap1=wh)
    if L < 2:
        for i in range(n):
            p = V2(S[i]); m.add(tube([(*p * 1.03, 344), (*p * .56, 368), (*p * .13, 389)], [1.0, .8, .5], 4, False, True, pi / 4), wh, angle=100, solid=False); q = V2(S[(i + 1) % n])
            for f, z in ((.80, 354.4), (.62, 363)): m.add(tube([(*p * f * 1.02, z), (*q * f * 1.02, z)], .4, 4, False, False), wh, angle=100, solid=False)
    m.add(lathe([(2.0, 387), (1.4, 389), (.5, 390), (.25, 395)], 8), wh, solid=False); mark(m, (0, 0, 394))


def marina101(m, L):
    """The highest of the group: a slim grey and blue shaft with corner piers, a stepped head and a mast."""
    J = PLANS['marina_101']; P = boxy(ccw([tuple(p) for p in J['main'][0]])); X = max(p[0] for p in P) - .8; Y = max(p[1] for p in P) - .8; Q = cut(rect((0, 0), 2 * X, 2 * Y), 3.0); gy, gl, bal = st(0xc9cdcf, .45, .2), st(0x466f93, .12, .55, 14), st(0xc9cdcf, .4, .2, 5); base = ccw([tuple(p) for p in J['base']])
    Z = [(4.4, 0, k_(gy, 21)), (.9, -.7, gy), (6.4, 1.3, bal), (.9, -.7, gy), (7.6, -.3, gl), (.9, -.7, gy), (6.4, 1.3, bal), (.9, -.7, gy), (4.4, 0, k_(gy, 21))]; shell(m, base, 0, 17, st(0xd0cdc6, .55, 0, 65), ROOFC)
    for z0, z1, o in ((17, 372, 0), (372, 390, -2.8), (390, 402, -6.2)): body(m, off(Q, o), z0, z1, Z if o == 0 else [(4, 0, gy), (12, .8, gl), (4, 0, gy)], ROOFC, k_(gy, 21))
    if L < 2:
        ledge(m, base, 6.6, .8, .9, gy); ledge(m, base, 16, 1.6, .5, gy); slabs(m, off(Q, -1.4), 21, 370, 3.6, .45, 1.0, gy, L, 5)
        for z, o in ((100, 0), (104, 0), (190, 0), (194, 0), (280, 0), (284, 0), (371, 0), (389, -2.8), (401, -6.2)): ledge(m, off(Q, o), z, 1.3, .8, gy)
        for s in (-1, 1):
            for t in (-1, 1): bx(m, (s * (X - 3), t * (Y - 3), 378), (4, 4, 14), gy); bx(m, (s * (X - 6.6), t * (Y - 6.6), 396.5), (3.2, 3.2, 15), gy)
    W = rect((0, 0), 2 * X - 17, 2 * Y - 17); skin(m, [at(W, 402), at(W, 410), at(scale(W, .55), 418), at(scale(W, .16), 422)], gl, angle=20, cap1=gy)
    if L < 2:
        for i, p in enumerate(W): p = V2(p); m.add(tube([(*p, 400), (*p * 1.02, 411), (*p * .58, 418.4), (*p * .16, 422.6)], .7, 4, False, True, pi / 4), gy, angle=100, solid=False)
    m.add(lathe([(1.6, 421), (1.0, 424), (.45, 424.4), (.25, 432)], 8), gy, solid=False); mark(m, (0, 0, 431))


def damac(m, L):
    """A lens shaped plan with white bands that swell and shrink, one shoulder higher than the other."""
    P = boxy(outl('damac_heights')); X = max(p[0] for p in P) - 1.2; Y = max(p[1] for p in P) - 1.4; n = (32, 16, 8)[L]; wh, gl = st(0xeef0f0, .35, .1), st(0x8aa3b2, .15, .5, 61)
    def E(z, o=0.0): s = 1 - .10 * smooth(150, 330, z); return [((X * s + o) * math.copysign(abs(cos(t)) ** .72, cos(t)), (Y * s + o) * math.copysign(abs(sin(t)) ** .72, sin(t))) for t in (2 * pi * (i + .5) / n for i in range(n))]
    top = lambda x: 335 - 33 * smooth(-.15, .85, (x + X) / (2 * X)); zs = [18, 60, 120, 180, 240, 290] if L < 2 else [0, 180, 290]; R = [at(E(z), z) for z in zs]; R.append([(x, y, top(x)) for x, y in E(330)]); skin(m, R, gl, angle=60, cap1=ROOFC)
    B0 = off(P, 1.6); shell(m, B0, 0, 18, st(0xe4e4e0, .5, 0, 65), ROOFC)
    if L < 2:
        ledge(m, B0, 7, .8, .9, wh); ledge(m, B0, 17, 1.6, .5, wh); z = 21.7; k = 0
        while z < 330:
            Q = E(z); O = [(x + nx * o, y + ny * o) for (x, y), (nx, ny), o in ((p, V2((p[0] / X ** 2, p[1] / Y ** 2)).normalized(), .7 + 1.5 * (.5 + .5 * sin(p[0] * .10 + z * .022))) for p in Q)]; h = .95 if L == 0 else 1.5; V = at(Q, z) + at(O, z) + at(O, z + h) + at(Q, z + h); F = []
            for i in range(n):
                j = (i + 1) % n
                if z + 3 < min(top(Q[i][0]), top(Q[j][0])): F += [(i, j, n + j, n + i), (n + i, n + j, 2 * n + j, 2 * n + i), (2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i)]
            F and m.add((V, F), wh, angle=40, solid=False); z += 3.7 if L == 0 else 14.8
        T = R[-1]; m.add(loft([[(x * 1.02, y * 1.04, z - 1.2) for x, y, z in T], [(x * 1.03, y * 1.05, z + 1.4) for x, y, z in T], [(x * .96, y * .94, z + 1.4) for x, y, z in T], [(x * .96, y * .94, z - .4) for x, y, z in T]], False, False), wh, angle=40, solid=False)
    mark(m, (-X * .8, 0, 334))


def ciel(m, L):
    """The needle's eye: a slim glass shaft that parts around an oval opening near the top and closes again above it."""
    J = PLANS['ciel']; C = [tuple(p) for p in J['core']]; c = centre(C); r = max(math.dist(p, c) for p in C) - .3; n = (32, 16, 8)[L]; gl, wh, fr = st(0x9db4c2, .1, .5, 20), st(0xe9edef, .35, .2), st(0xd3d9dc, .35, .4); P = outl('ciel')
    Q = lambda s=1.0, o=0.0: [(c[0] + (r * s + o) * math.copysign(abs(cos(t)) ** .8, cos(t)), c[1] + (r * .92 * s + o) * math.copysign(abs(sin(t)) ** .8, sin(t))) for t in (2 * pi * (i + .5) / n for i in range(n))]
    shell(m, P, 0, 30, st(0xe6e8e8, .45, .1, 61), ROOFC); skin(m, [at(Q(), 30), at(Q(), 296)], gl, angle=60, cap1=ROOFC)
    prof = lambda z: 1 - .30 * smooth(330, 377, z) ** 1.2; eye = lambda z: 7.4 * max(0, 1 - ((z - 332) / 34) ** 2) ** .5; zs = np.concatenate([[296], np.linspace(298, 366, (18, 9, 5)[L])]); h = n // 2
    for s in (0, 1):  # two halves with a curved inner face
        R = []
        for z in zs:
            z = float(z); q = Q(prof(z)); e = eye(z); A = [p for i, p in enumerate(q) if (p[1] > c[1]) == (s == 0)]; A = sorted(A, key=lambda p: math.atan2(p[1] - c[1], p[0] - c[0])); A = [(x, max(y, c[1] + e) if s == 0 else min(y, c[1] - e)) for x, y in A]; a, b = A[-1], A[0]; yy = c[1] + (e if s == 0 else -e); R.append([(x, y, z) for x, y in A] + [(a[0], yy, z), (b[0], yy, z)])
        skin(m, R, gl, angle=45)
    q0, q1, q2 = Q(prof(366)), Q(prof(371)), Q(prof(377) * .8); skin(m, [at(q0, 366), at(q1, 371.5), at(q2, 375.6)], gl, angle=60, cap0=fr, cap1=wh)
    if L < 2:
        ledge(m, P, 29, 1.8, .7, wh); [ledge(m, P, float(z), 1.0, 1.1, wh) for z in np.arange(6, 28, 4.6)]
        for i, p in enumerate(Q(1, .05)):  # white blades that run up to the crown
            if L == 0 or i % 2 == 0: d = (V2(p) - Vector(c)).normalized(); fin(m, p, d, 30, 297, .8, .35, wh, top=False); T = [(V2(Q(prof(z), .1)[i]), z) for z in np.linspace(296, 371, 8)]; m.add(tube([(*(a + d * .3), z) for a, z in T], .3, 4, False, False), wh, angle=100, solid=False)
        for z in (86, 142, 198, 254, 294): ledge(m, Q(), z, 2.4, .45, fr)
        g = 28 if L == 0 else 16  # bright ring round the eye, both faces
        for f in (-1, 1): m.add(tube([(c[0] + f * r * prof(332 + 34 * sin(t)) * .985, c[1] + 7.7 * cos(t), 332 + 34 * sin(t)) for t in (2 * pi * i / g for i in range(g + 1))], .55, 4, False, False), glow(0xeaf4ff), angle=100, solid=False)
        ledge(m, Q(prof(371)), 371, .8, .6, wh)
    m.add(lathe([(1.2, 375), (.3, 376), (.2, 377)], 6, c), wh, solid=False); mark(m, (*c, 376))


def marina_gate(m, L):
    J = PLANS['marina_gate']; P = outl('marina_gate'); wh, gl, bal, sand = st(0xefece4, .5), st(0x7d98a8, .12, .5, 14), st(0xefece4, .45, 0, 61), st(0xcdb998, .6)
    if L == 2: shell(m, P, 0, 25, k_(wh, 5), ROOFC)
    else:
        shell(m, off(P, -.8), 0, 6.5, SHOP, None); shell(m, P, 6.5, 25, k_(wh, 5), ROOFC); ledge(m, P, 6.2, .8, 1.6, sand); parapet(m, P, 25, 1.2, .4, wh); fins(m, P, 9.4, 0, 6.4, .3, 1.0, sand, 3); [ledge(m, P, float(z), .5, .8, wh) for z in (10.2, 13.9, 17.6, 21.3, 24.6)]
        m.add((at(rect((-6, 24), 34, 9), 25.3), [(0, 1, 2, 3)]), WATER, solid=False)
    for k, h in (('t1', 206), ('t2', 256), ('t3', 224)):
        Q = boxy(ccw([tuple(p) for p in J[k]])); Z = [(1.6, 0, wh), (9, 1.6, bal), (1.4, -.2, wh), (10, .6, gl), (1.4, -.2, wh), (9, 1.6, bal), (1.6, 0, wh)]; body(m, off(Q, -.8), 25 if L < 2 else 0, h - 5, Z); g = off(Q, -.6); parapet(m, g, h - 5, 5, 1.0, k_(wh, 67) if L < 2 else wh); bx(m, (*centre(Q), h - 2.4), (14, 14, 5), GREY, math.atan2(Q[1][1] - Q[0][1], Q[1][0] - Q[0][0]))
        if L == 2: continue
        slabs(m, off(Q, -2.4), 28.6, h - 6, 3.65, .4, 1.9, wh, L, 5); r = np.random.default_rng(int(h))
        for i in range(4):  # frames of five to nine floors that stand proud of the balconies
            a, b = V2(Q[i]), V2(Q[(i + 1) % 4]); t = (b - a).normalized(); nn = Vector((t.y, -t.x)); W = (b - a).length; z = 34
            while z < h - 40:
                q = int(r.integers(5, 10)) * 3.65; s = float(r.choice([.05, .62])) * W; w = W * .30; c0, c1 = a + t * s, a + t * (s + w); F = [(*c0, z), (*c1, z), (*c1, z + q), (*c0, z + q)]
                for u, v in zip(F, F[1:] + F[:1]): e = Vector(v) - Vector(u); mid = (Vector(u) + Vector(v)) / 2 + Vector((*nn, 0)) * .1; bx(m, tuple(mid), (abs(e.xy.length) + .7, 1.6, .7) if abs(e.z) < .1 else (.7, 1.6, abs(e.z)), wh if q < 26 else sand, math.atan2(t.y, t.x))
                z += q + 3.65 * int(r.integers(1, 4))
        ledge(m, g, h - .6, .6, .25, glow(0xfff2d8), True)


def address_beach(m, L):
    """Two curved towers that share one roof: the gap between them is a gate 200 m high."""
    J = PLANS['address_beach']; wh, gl, sand = st(0xf0ebe0, .45), st(0xd9cdb8, .3, .2, 63), st(0xd9c7a6, .6); f = 3.72; A, B_, S, D = (ccw([tuple(p) for p in J[k]]) for k in ('a', 'b', 'sky', 'low')); pod = ccw([tuple(p) for p in J['pod']])
    if L == 2: A, B_ = boxy(A), boxy(B_); S = D = boxy(S); pod = [p for i, p in enumerate(pod) if i % 4 == 0]
    shell(m, pod, 0, 13, k_(wh, 65), ROOFC)
    for Q in (A, B_): shell(m, off(Q, -1.5) if L < 2 else Q, 0, 300, gl, ROOFC, angle=50)
    shell(m, S, 255, 300, gl, ROOFC, angle=50); m.add((at(S, 255), [tuple(range(len(S)))[::-1]]), glow(0xffe0b4), solid=False); shell(m, D, 0, 46, k_(gl, 7), ROOFC)
    if L < 2:
        for Q in (A, B_): slabs(m, off(Q, -1.4), 14, 298, f, .85, 1.45, wh, L, 6)
        slabs(m, off(S, -.2), 258, 298, f, .85, .9, wh, L, 3); ledge(m, D, 45, 1.6, .6, wh); ledge(m, D, 6, 1, 3.5, wh); ledge(m, S, 254.2, 1.6, .7, wh)
        ledge(m, pod, 6, .7, .8, wh); parapet(m, pod, 13, 1.1, .4, wh)
        for z in (100, 178, 255): [ledge(m, off(Q, -1.0), z, 3.4, 1.0, sand) for Q in (A, B_)]
    U = [p for p in A + B_ + S]; x0, x1 = min(p[0] for p in U), max(p[0] for p in U); N = (24, 12, 4)[L]  # one thin roof over all three with the pool on it
    def edge(x, s):
        ys = [y for Q in (A, B_, S) for (a, b), (c, d) in zip(Q, Q[1:] + Q[:1]) if min(a, c) - .01 <= x <= max(a, c) + .01 and abs(c - a) > 1e-6 for y in [b + (d - b) * (x - a) / (c - a)]]; return s(ys)
    xs = np.linspace(x0 + .6, x1 - .6, N); R = [(float(x), edge(x, min) - .8) for x in xs] + [(float(x), edge(x, max) + .8) for x in xs[::-1]]; slab(m, R, 300, 301.6, wh); L < 2 and parapet(m, R, 301.6, 1.3, .25, st(0xbfd0d4, .1, .3)); W = [(x, y + 3) for x, y in R[2:N // 2 + 6]]; W += [(x, y + 8) for x, y in W[::-1]]; m.add((at(W, 301.8), [tuple(range(len(W)))]), WATER, solid=False)
    if L < 2: ledge(m, off(R, -.6), 299.4, .5, .3, glow(0xffe8c4), False); [brolly(m, float(x), edge(x, max) - 3, 301.7, 1.7, WHITE, 6) for x in xs[2:-2]] if L == 0 else None


def pier7(m, L):
    """Seven restaurants on top of each other: a round tower of black glass trays with a crown of steel blades."""
    n = (40, 20, 10)[L]; blk, gl, conc, stl = st(0x17191c, .25, .5), st(0x3a4650, .08, .4, 15), st(0xcdb287, .75), st(0x8c9397, .35, .6); O = lambda r, c=(0, 0): ell(r, r, n, c)
    bx(m, (0, 0, 3), (15, 11, 6), conc); bx(m, (0, -5.6, 1.7), (5, .2, 3.2), GLASS); [bar(m, (13 * cos(t), 13 * sin(t), 0), (13 * cos(t), 13 * sin(t), 6), .55, st(0xbab4a8, .8), 8 if L == 0 else 5) for t in np.arange(8 if L < 2 else 4) * (pi / 4 if L < 2 else pi / 2)]
    slab(m, O(15.6), 5.6, 6.2, blk); shell(m, O(15.4), 6.2, 11.4, stl, None, angle=60)
    for i in range(5): z = 11.4 + i * 3.5; c = (1.3 * cos(i * 1.7), 1.3 * sin(i * 1.7)); shell(m, O(14.2), z, z + 3.5, gl, None, angle=60); slab(m, O(17.2 if i < 4 else 16.4, c), z - .1, z + .8, blk); L < 2 and skin(m, [at(O(16.9 if i < 4 else 16.1, c), z + .8), at(O(16.9 if i < 4 else 16.1, c), z + 1.7)], st(0x5b6770, .06, .4), angle=60)
    shell(m, O(13.4), 28.9, 33, k_(gl, 7), ROOFC, angle=60); slab(m, O(14.2), 28.7, 29.3, blk)
    if L < 2:
        k = 72 if L == 0 else 28
        for i in range(k): t = 2 * pi * i / k; d = (cos(t), sin(t)); fin(m, (15.5 * d[0], 15.5 * d[1]), d, 6.3, 11.3, .3, .16, st(0xb9bfc2, .3, .6), top=False); fin(m, (13.6 * d[0], 13.6 * d[1]), d, 29.3, 36.6, .45, .14, st(0xb9bfc2, .3, .6))
        for z in (32.8, 36.4): ledge(m, O(13.5), z, .5, .5, stl)
        ledge(m, O(13.2), 33, .3, .4, glow(0x9ad0ff), False)
    else: skin(m, [at(O(13.6), 33), at(O(13.6), 36.8)], stl, angle=60)


# ---------------------------------------------------------------- helpers for wide places
def jit(i, a, b, k=0): return a + (b - a) * ((math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1)
def flat(m, P, z, style): P = ccw(P); m.add((at(P, z), [tuple(range(len(P)))]), style, solid=False)
def ribbon(m, L, w, z, style, edge=None, eh=.35):
    """A strip along a line, with a kerb on both sides if `edge` is given. z is a number or a function of the share of the length."""
    q = [V2(p) for p in L]; n = len(q); N = []; f = z if callable(z) else (lambda t: z)
    for i in range(n): d = (q[min(i + 1, n - 1)] - q[max(i - 1, 0)]).normalized(); N.append(Vector((-d.y, d.x)))
    A = [(*(p + v * w / 2), f(i / (n - 1))) for i, (p, v) in enumerate(zip(q, N))]; B_ = [(*(p - v * w / 2), f(i / (n - 1))) for i, (p, v) in enumerate(zip(q, N))]; m.add((B_ + A, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]), style, solid=False, angle=60)
    if edge:
        for s in (1, -1): R = [[(*(p + v * s * (w / 2 + o)), f(i / (n - 1)) + h) for i, (p, v) in enumerate(zip(q, N))] for o, h in ((0, -.1), (0, eh), (.7, eh), (.7, -.8))]; V = [p for r in R for p in r]; F = [(k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i) for k in range(3) for i in range(n - 1)]; m.add((V, F if s < 0 else [g[::-1] for g in F]), edge, angle=30, solid=False)
def thin(L, d):
    """Fewer points on a line: at most one each d metres."""
    o = [L[0]]
    for p in L[1:-1]:
        if math.dist(p, o[-1]) >= d: o.append(p)
    return o + [L[-1]]
def slide(m, Q, r, style, k=5, up=.9):
    """An open water slide: half a pipe along Catmull points."""
    Q = [Vector(p) for p in Q]; P = []
    for i in range(len(Q) - 1):
        a, b, c, d = Q[max(i - 1, 0)], Q[i], Q[i + 1], Q[min(i + 2, len(Q) - 1)]
        for t in np.linspace(0, 1, k, endpoint=False): t = float(t); P.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    P.append(Q[-1]); R = []
    for i, p in enumerate(P): t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); t = Vector((t.x, t.y, 0)); t = t.normalized() if t.length > 1e-4 else Vector((1, 0, 0)); s = Vector((-t.y, t.x, 0)); R.append([tuple(p + s * r * cos(a) + Vector((0, 0, r * up * (1 + sin(a))))) for a in (pi, 1.25 * pi, 1.5 * pi, 1.75 * pi, 2 * pi)])
    n = 5; V = [q for r_ in R for q in r_]; F = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(R) - 1) for j in range(4)]; m.add((V, F + [f[::-1] for f in F]), style, angle=60, solid=False)
    return P
def flat_roofed(m, P, h, style, trim, L, over=1.6, z=0):
    """A low pavilion: glass or shop walls and a thin roof that stands out."""
    shell(m, off(P, -.4) if L < 2 else P, z, z + h - .5, style, None if L < 2 else ROOFC)
    if L < 2: slab(m, off(P, over), z + h - .5, z + h, trim)
def disc_roof(m, c, r, z, style, n, stem=STEEL): m.add(loft([ell(r * f, r * f, n, c) for f in ()] or [[(*p, z - .15) for p in ell(r, r, n, c)], [(*p, z + .15) for p in ell(r, r, n, c)], [(*p, z + r * .10) for p in ell(r * .5, r * .5, n, c)], [(*p, z + r * .22) for p in ell(r * .06, r * .06, n, c)]], False, True), style, angle=40, solid=False); m.add((at(ell(r, r, n, c), z - .15), [tuple(range(n))[::-1]]), style, solid=False); bar(m, (*c, 0), (*c, z + r * .2), .22, stem, 6, .12)


# ---------------------------------------------------------------- Jumeirah Beach Residence: sand coloured towers on one deck over shops
STONES = [st(0xdcc49c, .85, 0, 62), st(0xd2b384, .85, 0, 62), st(0xe5d3b0, .85, 0, 62)]
def jbr(m, L, i):
    J = PLANS[i]; tr, sh = st(0xeadcbf, .7), st(0xdcc7a0, .75, 0, 65); T = J['t']; big = [q for q in T if (q['h'] or (q['f'] or 0) * 3.9) > 40]; D = ccw([tuple(p) for p in J['main'][0]]); low = [q for q in T if q not in big and q['id'][:4] != J['pod']] if 'pod' in J else [q for q in T if q not in big]
    D = D if L < 2 else D[::max(1, len(D) // 10)]; shell(m, off(D, -2.2) if L < 2 else D, 0, 5.4 if L < 2 else 14, sh if L < 2 else STONES[0], None if L < 2 else ROOFC)
    if L < 2:
        shell(m, D, 5.4, 14, STONES[0], st(0xb7ab90, .9)); m.add((at(D, 5.4), [tuple(range(len(D)))[::-1]]), tr, solid=False); ledge(m, D, 5.2, .7, .35, tr); ledge(m, D, 13.4, 1.4, .7, tr); parapet(m, D, 14.8, .5, .4, tr); fins(m, off(D, -1.1), 9.5 if L == 0 else 19, 0, 5.4, 1.1, 1.2, tr, 2, top=False)
    H = max((q['h'] or q['f'] * 3.9) for q in big)
    for k, q in enumerate(big):
        h = q['h'] or q['f'] * 3.9; Q = ccw([tuple(p) for p in q['p']]); S = STONES[k % 3]; B_ = k_(S, 5)
        if len(Q) > 5 and L == 2: Q = boxy(Q)
        if L == 2: shell(m, Q, 13, h * .93, S, ROOFC); shell(m, scale(Q, .62, centre(Q)) if False else off(Q, -3.5), h * .93, h, S, ROOFC); continue
        z1 = h - 19; e = [math.dist(a, b) for a, b in zip(Q, Q[1:] + Q[:1])]
        if len(Q) <= 6:
            Z = [(7, 0, S), (1, -.6, tr), (5.2, 1.4, B_), (1, -.6, tr), (8, .3, S), (1, -.6, tr), (5.2, 1.4, B_), (1, -.6, tr), (7, 0, S)]; body(m, Q, 14, z1, Z, ROOFC, S)
            if L == 0: slabs(m, off(Q, -.7), 17.5, z1 - 2, 3.55 * 3, .45, .85, tr, L)
        else: shell(m, Q, 14, z1, S, ROOFC); fins(m, Q, 8, 14, z1, .5, 1.1, tr, 3)
        R = off(Q, -2.4); shell(m, R, z1, h - 7, S, ROOFC); U = off(Q, -5.6); shell(m, U, h - 7, h - 1.6, S, ROOFC)
        for P_, z, t, o in ((Q, 30, 1.0, .5), (Q, z1 * .52, 1.2, .6), (Q, z1 - .7, 1.8, 1.2), (R, h - 8, 1.6, 1.0), (U, h - 2.4, 1.3, .9)): ledge(m, P_, z, t, o, tr)
        if L == 0:
            for p in Q:  # corner lanterns on the first setback
                a = Vector(centre(Q)); v = V2(p); w = v + (a - v).normalized() * 3.0; bx(m, (*w, z1 + 3), (3.6, 3.6, 6), S, math.atan2(Q[1][1] - Q[0][1], Q[1][0] - Q[0][0])); bx(m, (*w, z1 + 6.2), (4.6, 4.6, .6), tr, math.atan2(Q[1][1] - Q[0][1], Q[1][0] - Q[0][0]))
        bx(m, (*centre(Q), h - .8), (8, 6, 1.6), GREY)
    for q in low if L < 2 else []:
        P_ = ccw([tuple(p) for p in q['p']]); a = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P_, P_[1:] + P_[:1]))) / 2
        if a > 9000 or a < 60: continue
        shell(m, P_, 14, 20.5, STONES[1], ROOFC); ledge(m, P_, 19.8, 1.1, .6, tr)
    if L == 0:
        c = centre(D); pool = [(c[0] + 9 * cos(t) + 3.5 * cos(2 * t), c[1] + 14 * sin(t)) for t in np.linspace(0, 2 * pi, 16, endpoint=False)]; g = [centre([tuple(p) for p in q['p']]) for q in big + low]
        if all(math.dist(c, p) > 32 for p in g): flat(m, pool, 14.4, WATER); parapet(m, ccw(pool), 14.2, .35, .6, tr)
        for j in range(26): p = V2(D[j % len(D)]).lerp(Vector(c), .12 + .5 * jit(j, 0, 1)); all(math.dist(p, x) > 24 for x in g) and palmtree(m, p.x, p.y, 6.5, True, 14.1)


# ---------------------------------------------------------------- The Beach, JBR
def the_beach(m, L):
    J = PLANS['the_beach']; wh, tim, dark = st(0xefebe2, .55), st(0xb98d5c, .75), st(0x3a3f42, .5); top = 13.0
    for k, q in enumerate(J['b']):
        P = ccw([tuple(p) for p in q['p']]); a = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) / 2; round_ = len(P) > 11 and a < 200
        if L == 2: a > 300 and shell(m, boxy(P), 0, 7, wh, ROOFC); continue
        if a < 200: shell(m, P, 0, 3.1, st(0x8fc4c9, .4) if round_ else tim, wh); round_ and slab(m, off(P, .4), 3.1, 3.4, wh); continue
        h = 5.4 if a < 900 else 9.6; shell(m, off(P, -1.2), 0, 5.0, k_(wh, 65), None); slab(m, off(P, 1.1), 4.7, 5.3, wh if k % 2 else tim)
        if h > 6: R = off(P, -2.6); shell(m, R, 5.3, h - .3, k_(wh, 65) if k % 3 else k_(dark, 7), None); slab(m, off(P, -.8), h - .4, h + .1, wh if k % 2 == 0 else tim); L == 0 and skin(m, [at(off(P, .9), 5.3), at(off(P, .9), 6.3)], st(0xbfd0d4, .1, .3), angle=30)
        if L == 0:
            fins(m, off(P, .5), 5.4, 0, 4.7, .2, .22, dark if k % 2 else tim, 2.6, top=False)
            if h > 6: c = centre(P); bx(m, (*c, h + .8), (5, 3.4, 1.5), GREY)
    # the open screen on the square and its frame
    c = (-28, 24); bx(m, (*c, 7.6), (16, 1.2, 9.4), dark, .82); d = (sin(.82), -cos(.82)); wall(m, (c[0] + d[0] * .75 - 7.4 * cos(.82), c[1] + d[1] * .75 - 7.4 * sin(.82)), (c[0] + d[0] * .75 + 7.4 * cos(.82), c[1] + d[1] * .75 + 7.4 * sin(.82)), 3.6, 11.8, st(0x8090a0, .3, 0, 68)); wall(m, (c[0] - d[0] * .75 + 7.4 * cos(.82), c[1] - d[1] * .75 + 7.4 * sin(.82)), (c[0] - d[0] * .75 - 7.4 * cos(.82), c[1] - d[1] * .75 - 7.4 * sin(.82)), 3.6, 11.8, st(0x8090a0, .3, 0, 68)); [bar(m, (c[0] + s * 6 * cos(.82), c[1] + s * 6 * sin(.82), 0), (c[0] + s * 6 * cos(.82), c[1] + s * 6 * sin(.82), top), .35, dark, 6) for s in (-1, 1)]
    if L == 2: return
    a = math.radians(48); u, v = Vector((cos(a), sin(a))), Vector((-sin(a), cos(a)))  # the shore runs along u, the sea is on the side of v
    for j in range(34 if L == 0 else 14): p = u * (-190 + j * (11.2 if L == 0 else 27)) + v * (66 + 3 * (j % 2)); abs(p.x) < 175 and palmtree(m, p.x, p.y, jit(j, 6.5, 9), L == 0)
    if L == 0:
        for r in range(3):
            for j in range(26): p = u * (-170 + j * 13) + v * (78 + r * 8); abs(p.x) < 185 and (brolly(m, p.x, p.y, 0, 1.5, WHITE if (j // 4) % 2 else st(0x3f9aa6, .7), 6, 2.1), bx(m, (p.x + 1.5, p.y, .3), (.7, 1.9, .35), wh, a))
        text(m, 'THE BEACH', (c[0] + d[0] * .7, c[1] + d[1] * .7, 12.05), .8, glow(0xffffff), .82, .1)


# ---------------------------------------------------------------- Bluewaters Island
def terraces(m, P, h, L, wall_, trim, fl=3.7, out=1.6, roof=ROOFC, base=5.0):
    """A block of rooms with a terrace on each floor, taller ground floor and a light roof edge."""
    if L == 2: shell(m, P, 0, h, wall_, roof); return
    shell(m, off(P, -.9), 0, base, SHOP, None); shell(m, off(P, -out + .3), base, h - .4, wall_, roof); z = base; slab(m, P, z - .3, z + .25, trim); z += fl
    while z < h - 2: ledge(m, off(P, -out + .3), z - .2, .42 if L == 0 else .7, out - .3, trim); z += fl if L == 0 else fl * 2
    slab(m, off(P, .5), h - .6, h, trim); L == 0 and fins(m, off(P, -out + .3), 9.2, base, h - .5, out - .4, .3, trim, 3, top=False)
def roofgear(m, P, z, L, n=3):
    c = centre(P)
    if L == 0:
        for j in range(n): p = V2(P[j * max(1, len(P) // n) % len(P)]).lerp(Vector(c), .6); bx(m, (p.x, p.y, z + 1.1), (4.5, 3, 2.2), GREY, jit(j, 0, .4))
def bw_hotels(m, L):
    J = PLANS['bluewaters_hotels']; wh, gl = st(0xf1ede4, .5), st(0xe6dccb, .4, .1, 61); top = 27.0
    for k, P in enumerate(J['b']):
        P = ccw([tuple(p) for p in P]); h = [24.5, 24.5, 15][k]; terraces(m, P if L < 2 else P[::2] if len(P) > 24 else P, h, L, gl, wh, 3.9, 1.9); roofgear(m, P, h, L, 6)
        if k < 2: c = centre(P); bx(m, (*V2(P[len(P) // 2]).lerp(Vector(c), .3), h + 1), (12, 10, top - h if L == 2 else 2 * (top - h) - .5 + .5), wh)
    if L < 2:
        for q in J['s']:  # beach bars and pool houses
            P = ccw([tuple(p) for p in q['p']])
            if len(P) < 24: flat_roofed(m, P, 4.0, k_(wh, 65), st(0xc9a97c, .7), L, 1.3)
        for q in J['w']: P = ccw([tuple(p) for p in q['p']]); flat(m, P, .55, WATER); parapet(m, P, .2, .4, .6, wh)
    if L == 0:
        for q in J['w']:
            c = centre([tuple(p) for p in q['p']])
            for j in range(10): t = 2 * pi * j / 10; brolly(m, c[0] + 17 * cos(t), c[1] + 14 * sin(t), 0, 1.5, WHITE, 6)
        text(m, 'BLUEWATERS', (*V2(J['b'][2][0]).lerp(Vector(centre([tuple(p) for p in J['b'][2]])), .02), 15.3), 1.6, glow(0xffffff), 0, .2)
def bw_homes(m, L):
    J = PLANS['bluewaters_homes']; wh, sty = st(0xece6da, .5), [st(0xe3dccd, .55, 0, 61), st(0xd6cbb8, .6, 0, 5), st(0xcfd3d2, .5, .1, 61)]; k = 0
    for q in J['b']:
        i = q['id'][:4]; P = ccw([tuple(p) for p in q['p']])
        if i == '5dda':  # the mosque of the island: hall, dome and one minaret
            Q = boxy(P); Q = scale(Q, .82, centre(Q)); c = centre(Q); s = st(0xeee7d8, .7, 0, 69 if L < 2 else 0); shell(m, Q, 0, 12, s, ROOFC); m.add(lathe([(9.6, 12), (9.6, 15), (9.2, 17.5), (7.4, 21), (4, 24), (.6, 26), (.15, 29)], (24, 12, 8)[L], c), st(0xf2eee4, .5), angle=40, solid=False); p = V2(Q[0]).lerp(Vector(c), .06); m.add(lathe([(2.1, 0), (2, 24), (2.7, 25), (2.7, 26.4), (1.5, 26.6), (1.4, 34), (2, 35), (1.3, 36), (.3, 41), (.08, 43)], 8, tuple(p)), s if L < 2 else wh, angle=40, solid=False)
            if L < 2: ledge(m, Q, 11.4, 1.4, .5, wh); [bx(m, (*V2(Q[j]).lerp(Vector(c), .08), 13.4), (2, 2, 2.6), wh) for j in range(4)]
            continue
        if i not in ('5a26', 'c4bb', '6bcb', '1cba', 'd18f', '37dc', '5d37', '1853', 'b4b7', '2048', '9170', '71f4'):
            if L < 2 and i in ('5515', '85ac', '2234', '2e4e', '3221'): flat_roofed(m, P, 4.2, k_(wh, 65), wh, L)
            continue
        h = q['f'] * 3.5 + 4.4; terraces(m, P, h, L, sty[k % 3], wh, 3.5, 1.7); k += 1; c = centre(P); hh = 57 if q['f'] == 15 else h + 2.6; bx(m, (*c, (h + hh) / 2), (13, 6, hh - h), wh, math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0])); roofgear(m, P, h, L, 5)
        if L == 0:
            for j in range(0, len(P), 2): palmtree(m, *(V2(P[j]) + (V2(P[j]) - Vector(c)).normalized() * 5), 6.5)
    if L < 2:
        for q in J['w']: P = ccw([tuple(p) for p in q['p']]); flat(m, P, .5, WATER); parapet(m, P, .15, .4, .6, wh)
def bw_wharf(m, L):
    J = PLANS['bluewaters_wharf']; tones = [st(0xe9dfcc, .6, 0, 65), st(0xc7a57a, .75, 0, 65), st(0xb9bcb8, .5, .1, 65), st(0xd9cbb0, .7, 0, 65)]; wh, tim = st(0xf3f0e8, .5), st(0xa9825a, .75); k = 0; own = {'97ed', 'eb89', '4581'}
    for q in J['b']:
        P = ccw([tuple(p) for p in q['p']]); i = q['id'][:4]; c = centre(P); a = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) / 2
        if q['c'] == 'roof': disc_roof(m, c, math.sqrt(a / pi), 11.5 + 1.6 * (k % 3), st(0xf6f4ee, .6), (20, 10, 6)[L]); k += 1; continue
        if i in own or (c[0] > -10 and c[1] < 40 and a > 120 and i not in ('1951',)):
            h = 15 if i in own else 11 if a > 420 else 8; k += 1; s = tones[k % 4]
            if L == 2: a > 420 and shell(m, P if len(P) < 7 else boxy(P), 0, h, s, ROOFC); continue
            shell(m, off(P, -1.3), 0, 5.2, s, None); shell(m, P, 5.2, h, s if h > 9 else k_(s, 0), ROOFC); m.add((at(P, 5.2), [tuple(range(len(P)))[::-1]]), wh, solid=False); ledge(m, P, 5.0, .5, 1.2 if k % 2 else .3, tim if k % 2 else wh); ledge(m, P, h - .5, 1.1, .35, wh if k % 3 else tim); roofgear(m, P, h, L, 3)
            if L == 0: fins(m, off(P, -.5), 5.6, 0, 5.2, .5, .4, wh, 3, top=False)
    P = ccw([tuple(p) for p in J['c'][0]]); n = len(P)  # the curved walk along the wheel, two floors of open decks
    if L == 2: shell(m, P, 0, 9, tones[0], ROOFC)
    else: shell(m, off(P, -1.6), 0, 8.6, SHOP, None); slab(m, P, 4.7, 5.2, wh); slab(m, P, 9, 9.6, wh); skin(m, [at(off(P, -.1), 5.2), at(off(P, -.1), 6.3)], st(0xbfd0d4, .1, .3), angle=40); fins(m, off(P, -.5), 6, 0, 9, .4, .4, tim, 3, top=False)
    c = (79, -294); disc_roof(m, c, 9, 16.6, st(0xf6f4ee, .6), (20, 10, 6)[L]); bar(m, (*c, 0), (*c, 19), .3, STEEL, 6, .1)
    if L == 0:
        for j in range(30): p = V2((112 + 8 * jit(j, -1, 1), 30 - j * 10)); palmtree(m, p.x, p.y, jit(j, 6, 8.5))
def tussauds(m, L):
    P = outl('madame_tussauds'); wh, gl, red, gold = st(0xeae5dc, .5), st(0x2a3036, .15, .4, 7), st(0xa8182c, .45), st(0xd2ae5e, .3, .8); n = len(P); H = 13.4
    if L == 2: shell(m, P, 0, H, k_(wh, 12), ROOFC); shell(m, scale(P, .35, centre(P)), H, 15, wh, ROOFC); return
    shell(m, off(P, -1.8), 0, 5.6, SHOP, None); shell(m, P, 5.6, H, k_(wh, 69), ROOFC); m.add((at(P, 5.6), [tuple(range(n))[::-1]]), wh, solid=False); ledge(m, P, 5.4, .9, .5, wh); ledge(m, P, H - .4, 1.4, .6, wh); fins(m, off(P, -.8), 6.3, 0, 5.6, .5, .6, wh, 4, top=False); roofgear(m, P, H, L, 6); shell(m, scale(P, .35, centre(P)), H, 15, k_(wh, 67), ROOFC)
    # entrance fronts to the wheel and to the main street: red portal, lit letters, a coloured screen
    for l, i in ((math.dist(P[i], P[(i + 1) % n]), i) for i in (0, 2)):
        a, b = V2(P[i]), V2(P[(i + 1) % n]); t = (b - a).normalized(); nn = Vector((t.y, -t.x)); c = (a + b) / 2; an = math.atan2(t.y, t.x); w = 11
        for s in (-1, 1): bx(m, (*(c + t * s * w + nn * .6), 6), (1.6, 2.6, 12), red, an)
        bx(m, (*(c + nn * .6), 11.2), (2 * w + 1.6, 2.6, 2.6), red, an); bx(m, (*(c + nn * .9), 5.9), (2 * w - 1.6, 3.4, .5), gold, an); wall(m, tuple(c - t * (w - .8) + nn * .5), tuple(c + t * (w - .8) + nn * .5), 6.2, 9.9, st(0x9088a0, .3, 0, 68)); wall(m, tuple(c - t * (w - .8) + nn * .3), tuple(c + t * (w - .8) + nn * .3), 0, 5.6, k_(gl, 7))
        text(m, 'MADAME TUSSAUDS', (*(c + nn * 1.95), 11.0), 1.15, glow(0xfff4e0), an, .12); text(m, 'DUBAI', (*(c + nn * 1.95), 10.15), .55, glow(0xffd98a), an, .12)
        if L == 0: bx(m, (*(c + nn * 5), .03), (4, 8, .06), red, an); [m.add(lathe([(.18, 0), (.18, .05), (.03, .1), (.03, .95), (.06, 1.0), (0, 1.05)], 6, tuple(c + t * s * 2.3 + nn * (2 + 2 * j))), gold, solid=False) for s in (-1, 1) for j in range(4)]
def bw_link(m, L):
    """The walk over the channel: a white deck on slim piers with two round lookouts, then a slope down onto the breakwater."""
    J = PLANS['bluewaters_link']; wh, dk = st(0xeef0ee, .45, .1), st(0xb9a27e, .8); D = ccw([tuple(p) for p in J['d'][0]['p']]); D = D if L < 2 else D[::3]; hz = lambda p: 1.5 + 5.9 * (smooth(-125, -10, p[1]) if p[0] > 15 else 1 - .55 * smooth(-62, -88, p[0])); n = len(D)
    R = [[(x, y, hz((x, y)) - d) for x, y in off(D, o)] for d, o in ((0, 0), (0, .35), (.9, .35), (1.3, -.6))]; V = [p for r in R for p in r]; m.add((V, [(k * n + (i + 1) % n, k * n + i, (k + 1) * n + i, (k + 1) * n + (i + 1) % n) for k in range(3) for i in range(n)]), wh, angle=30, solid=False); m.add((R[0], [tuple(range(n))]), dk, solid=False); m.add((R[3], [tuple(range(n))[::-1]]), wh, solid=False)
    if L < 2: skin(m, [[(x, y, hz((x, y)) + h) for x, y in off(D, .2)] for h in (0, 1.15)], st(0xbfd0d4, .08, .3), angle=40); m.add(tube([(x, y, hz((x, y)) + 1.2) for x, y in off(D, .2)] + [(*off(D, .2)[0], hz(D[0]) + 1.2)], .06, 4, False, False), STEEL, solid=False)
    for x, y in ((26, 42), (-36, 87)):
        for a in (0, 2.1, 4.2): bar(m, (x + 3 * cos(a), y + 3 * sin(a), -3), (x + 5.5 * cos(a), y + 5.5 * sin(a), 6.2), .5, wh, 6)
        bar(m, (x, y, 7), (x, y, 11.8), .16, STEEL, 6); disc_roof(m, (x, y), 5.2, 10.8, st(0xf6f4ee, .6), (20, 10, 6)[L]); m.add(lathe([(.3, 11.7), (.05, 12)], 5, (x, y)), wh, solid=False)
    for x, y in ((-5, 65), (-62, 106), (50, 10), (-78, 116)): bar(m, (x, y, -3), (x, y, hz((x, y)) - 1), .7, wh, 8)
    if L == 0:
        S = thin([tuple(p) for p in J['s'][0]['p'][:-1]], 14)
        for x, y in S: bar(m, (x + 2.2, y, hz((x, y))), (x + 2.2, y, hz((x, y)) + 4.2), .08, STEEL, 5); bx(m, (x + 1.8, y, hz((x, y)) + 4.2), (1.0, .2, .1), glow(0xffeccb))


# ---------------------------------------------------------------- Aquaventure
ROCK, STEP, RIM = st(0xc79f6c, .9), st(0xd8b484, .85, 0, 21), st(0xe6cfa4, .75)
SL = [st(h, .25) for h in (0x2a9fd0, 0xf0a020, 0xd8452f, 0x2fae6a, 0xf2d544, 0x7a4fb0)]
def aqua_neptune(m, L):
    """The stepped tower with the steep chute down its front into the clear tube of the lagoon, slides off its sides and the river round it."""
    J = PLANS['aquaventure_neptune']; X0, X1, Y0, Y1 = -22, 24, -4, 40; cx, cy = 1.5, 17; T = [(23.5, 22.5, 0, 9), (20, 19, 9, 16), (16.5, 15.5, 16, 22.5), (12.5, 12, 22.5, 28.5), (8, 8, 28.5, 33.5)]
    for k, (a, b, z0, z1) in enumerate(T):
        Q = rect((cx, cy + (22.5 - b) * .45), 2 * a, 2 * b); R = scale(Q, .965, centre(Q)); skin(m, [at(Q, z0), at(R, z1)], k_(ROCK, 21) if L < 2 else ROCK, angle=20, cap1=RIM)
        if L < 2:
            ledge(m, R, z1 - .5, 1.3, .35, RIM); 
            for p in R: bx(m, (*V2(p).lerp(Vector(centre(R)), .05), z1 + 1.1), (1.8, 1.8, 2.2), RIM); L == 0 and m.add(loft([at(rect(tuple(V2(p).lerp(Vector(centre(R)), .05)), 1.8, 1.8), z1 + 2.2), at(rect(tuple(V2(p).lerp(Vector(centre(R)), .05)), .2, .2), z1 + 3.8)], False, True), st(0x2f8fa0, .5), solid=False)
            if L == 0:
                for s in (-1, 1): [bx(m, (cx + s * (a * .55), centre(Q)[1] - b * .985 + .2, z0 + 2.4), (2.6, .5, 4.2), st(0x4a3828, .9)) for _ in (0,)]
    bx(m, (cx, 23, 34.6), (9, 9, 2.4), k_(RIM, 0)); m.add(loft([at(rect((cx, 23), 10, 10), 35.8), at(rect((cx, 23), 1, 1), 37.4)], True, True), st(0x2f8fa0, .5), angle=20, solid=False); bar(m, (cx, 23, 37), (cx, 23, 38), .2, st(0xd8b04a, .3, .8), 4)
    P = [(cx, 14 - 26 * t, 31.5 - 28.7 * t) for t in np.linspace(0, 1, 7)]  # the chute stands clear of the steps
    for s in (-1, 1): m.add(loft([[(cx + s * 2.6 - .5, y, z - 1.4), (cx + s * 2.6 + .5, y, z - 1.4), (cx + s * 2.6 + .5, y, z + 1.3), (cx + s * 2.6 - .5, y, z + 1.3)] for _, y, z in P]), RIM, angle=30, solid=False)
    m.add(loft([[(cx - 2.6, y, z - 1.3), (cx + 2.6, y, z - 1.3), (cx + 2.6, y, z - .2), (cx - 2.6, y, z - .2)] for _, y, z in P]), k_(WATER, 64), angle=30, solid=False)
    if L < 2:
        for k, (s, c) in enumerate(((-1, 0), (1, 1), (-1, 2), (1, 5))): x = cx + s * (20 + 2 * k); z = (16.5, 16.5, 23, 23)[k]; slide(m, [(cx + s * 12, 12 + 4 * k, z), (x + s * 4, 14 + 3 * k, z - 2), (x + s * 14, 4 + 4 * k, z * .72), (x + s * 9, -14 + 3 * k, z * .5), (x + s * 18, -24, z * .28), (x + s * 13, -38 - 4 * k, .6)], 1.25, SL[c], 5 if L == 0 else 2)
        for s in (-1, 1): bx(m, (cx + s * 18, -30, 2.0), (9, 34, 4), k_(ROCK, 0), 0); L == 0 and [palmtree(m, cx + s * 18, -44 + 7 * j, 6, z=4) for j in range(5)]
    for q in J['r']:
        P = [tuple(p) for p in q['p']]
        if q['c'] == 'stream' and len(P) > 1 and L < 2:
            g = sum(math.dist(a, b) for a, b in zip(P, P[1:]))
            if g > 14: ribbon(m, thin(P, 5 if L == 0 else 14), 5.2, .55, WATER, st(0xd9c39a, .9) if L == 0 or g > 60 else None)
        elif q['c'] != 'stream' and (L < 2 or len(P) < 9): Q = ccw(P if L == 0 else P[::2] if len(P) > 12 else P); flat(m, Q, .6, WATER); L == 0 and parapet(m, Q, .1, .6, .8, RIM)
    for q in J['r'] if L == 2 else []:
        P = [tuple(p) for p in q['p']]; q['c'] == 'stream' and sum(math.dist(a, b) for a, b in zip(P, P[1:])) > 100 and ribbon(m, thin(P, 25), 5, .55, WATER)
    if L == 0:
        for j in range(70):
            a, r = jit(j, 0, 2 * pi), jit(j, 46, 120, 1); x, y = 4 + r * .75 * cos(a), -25 + r * sin(a) * .9
            if all(min((math.dist((x, y), p) for p in q['p']), default=9) > 7 for q in J['r']): palmtree(m, x, y, jit(j, 5, 9), True)
def frame_tower(m, c, a, z0, z1, L, style, n=3):
    for s in (-1, 1):
        for t in (-1, 1): bar(m, (c[0] + s * a, c[1] + t * a, z0), (c[0] + s * a, c[1] + t * a, z1), .45, style, 6 if L == 0 else 4)
    for k in range(1, n + 1):
        z = z0 + (z1 - z0) * k / n; slab(m, rect(c, 2 * a + 2, 2 * a + 2), z - .5, z, st(0xe2d3b4, .7)); L == 0 and skin(m, [at(rect(c, 2 * a + 1.8, 2 * a + 1.8), z), at(rect(c, 2 * a + 1.8, 2 * a + 1.8), z + 1.1)], st(0xc8b78f, .6, 0, 67), angle=20)
def coil(c, r, z0, z1, turns, a0, k=7): return [(c[0] + r * cos(a0 + t * turns * 2 * pi) * (1 + .12 * t), c[1] + r * sin(a0 + t * turns * 2 * pi) * (1 + .12 * t), z0 + (z1 - z0) * t) for t in np.linspace(0, 1, max(3, int(k * abs(turns)) + 1))]
def aqua_poseidon(m, L):
    P = outl('aquaventure_poseidon'); Q = P if L < 2 else boxy(P); c = centre(P); shell(m, Q, 0, 10, k_(ROCK, 21), RIM); R = scale(boxy(P), .62, c); skin(m, [at(R, 10), at(scale(R, .86, c), 24)], k_(ROCK, 21), angle=20, cap1=RIM); S = scale(R, .6, c); skin(m, [at(S, 24), at(scale(S, .9, c), 33)], k_(RIM, 21), angle=20, cap1=RIM); m.add(lathe([(5.2, 33), (5.4, 34), (4.4, 36), (2.2, 37.6), (.4, 38.2), (.1, 39)], (16, 8, 6)[L], c), st(0x2f8fa0, .4, .2), angle=40, solid=False)
    if L == 2: return
    ledge(m, Q, 9.4, 1.3, .5, RIM); ledge(m, scale(R, .86, c), 23.4, 1.3, .5, RIM); ledge(m, scale(S, .9, c), 32.4, 1.2, .5, RIM); k = 5 if L == 0 else 2
    slide(m, [(c[0], c[1] + 4, 33.5), (c[0] + 9, c[1] + 6, 32.6), (c[0] + 17, c[1] + 3, 14), (c[0] + 22, c[1] - 10, 5), (c[0] + 20, c[1] - 34, .6)], 1.0, SL[0], k); slide(m, [(c[0], c[1] - 4, 33.5), (c[0] - 9, c[1] - 6, 32.6), (c[0] - 17, c[1] - 6, 14), (c[0] - 24, c[1] - 16, 5), (c[0] - 26, c[1] - 36, .6)], 1.0, SL[2], k)
    slide(m, [(c[0] + 6, c[1], 24.5)] + coil((c[0] + 24, c[1] + 12), 9, 23, 3, 1.5, 2.6) + [(c[0] + 36, c[1] - 12, .6)], 1.4, SL[4], k); slide(m, [(c[0] - 6, c[1], 24.5)] + coil((c[0] - 26, c[1] + 10), 9, 23, 3, -1.5, .5) + [(c[0] - 40, c[1] - 14, .6)], 1.4, SL[3], k)
    for x, y in ((24, 12), (-26, 10)): bar(m, (c[0] + x, c[1] + y, 0), (c[0] + x, c[1] + y, 21), .5, STEEL, 6); [bar(m, (c[0] + x, c[1] + y, z), (c[0] + x + 9.6 * cos(z), c[1] + y + 9.6 * sin(z), z), .16, STEEL, 4) for z in (6, 12, 18)] if L == 0 else None
def aqua_trident(m, L):
    P = outl('aquaventure_trident'); c = centre(P); st_ = st(0xe8e4da, .5, .2); shell(m, P if L < 2 else boxy(P), 0, 5, k_(ROCK, 21), RIM)
    if L == 2: [bx(m, (c[0], c[1], 5 + 6 * k), (15, 15, .8), RIM) for k in range(1, 6)]; [bar(m, (c[0] + s * 6.5, c[1] + t * 6.5, 0), (c[0] + s * 6.5, c[1] + t * 6.5, 38), .5, st_, 4) for s in (-1, 1) for t in (-1, 1)]
    else: ledge(m, P, 4.5, 1, .6, RIM); frame_tower(m, c, 6.5, 0, 36, L, st_, 6); shell(m, rect(c, 5, 5), 0, 38, k_(st_, 67), RIM)
    m.add(loft([at(rect(c, 17, 17), 38), at(rect(c, 15, 15), 39), at(rect(c, 3, 3), 41.5)], True, True), st(0x1f8fb0, .4, .2), angle=20, solid=False); g = st(0xd8b04a, .3, .8); bar(m, (*c, 41), (*c, 48), .32, g, 6, .08)
    for s in (-1, 1): m.add(tube([(c[0], c[1], 42.4), (c[0] + s * 2.2, c[1], 43), (c[0] + s * 2.5, c[1], 45), (c[0] + s * 2.3, c[1], 47.3)], [.28, .28, .24, .06], 6 if L == 0 else 4, False, True), g, angle=60, solid=False)
    flat(m, ell(20, 9, (20, 12, 8)[L], (c[0] + 8, c[1] - 34)), .6, WATER)
    if L == 2: return
    k = 5 if L == 0 else 2; D = [(1, 0, 34, 2.2, .3, 1), (-1, 2, 28, 1.8, 2.8, 5), (1, 1, 22, 1.4, 4.6, 4), (-1, 5, 28, 1.6, 1.2, 0)]
    for j, (s, i, z, tu, a0, co) in enumerate(D): q = (c[0] + (21, -20, 14, -12)[j], c[1] + (6, 9, -19, -20)[j]); slide(m, [(c[0] + (6 if q[0] > c[0] else -6), c[1], z + .4)] + coil(q, 7.5, z - 1, 3, s * tu, a0) + [(q[0] + 14 * cos(a0 + s * tu * 2 * pi + s * 1.2), q[1] + 14 * sin(a0 + s * tu * 2 * pi + s * 1.2), .6)], 1.3, SL[co], k); bar(m, (*q, 0), (*q, z - 1), .5, STEEL, 6)
    L == 0 and parapet(m, ell(20, 9, 20, (c[0] + 8, c[1] - 34)), .1, .6, .8, RIM)


# ---------------------------------------------------------------- Palm West Beach: low clubs, umbrellas and palms on the sand
def west_beach(m, L):
    J = PLANS['palm_west_beach']; tones = [st(0xf0ebe0, .55), st(0xc9a878, .75), st(0xe2d3bb, .65)]
    for k, q in enumerate(J['b']):
        P = ccw([tuple(p) for p in q['p']]); c = centre(P)
        if q['id'][:4] in ('e2b4', '3207', 'a422'): continue
        if L == 2: shell(m, boxy(P), 0, 5.4, k_(tones[k % 3], 65), ROOFC); continue
        t, tim = tones[k % 3], tones[1]; flat_roofed(m, P, 5.4, k_(t, 65), t, L, 1.8); B_ = boxy(P); a = math.atan2(B_[1][1] - B_[0][1], B_[1][0] - B_[0][0]); l, w = math.dist(B_[0], B_[1]), math.dist(B_[1], B_[2]); a, l, w = (a, l, w) if l > w else (a + pi / 2, w, l)
        if L == 0 and l > 20:
            fins(m, off(P, 1.3), 4.5, 0, 4.9, .2, .2, tim, 2, top=False); d = Vector((cos(a), sin(a)))
            for j in range(int(l / 1.6)): p = Vector(c) + d * (-l / 2 + 1.6 * j); bx(m, (p.x, p.y - w / 2 - 5, 3.4), (.14, 7, .2), tim, 0)
            [bar(m, (c[0] + s * (l / 2 - 1), c[1] - w / 2 - 8, 0), (c[0] + s * (l / 2 - 1), c[1] - w / 2 - 8, 3.4), .12, tim, 4) for s in (-1, 0, 1)]
            Q = rect((c[0], c[1] - w / 2 - 14), l * .62, 6.5); flat(m, Q, .5, WATER); parapet(m, ccw(Q), .1, .5, .7, t)
    X = np.arange(-300, 301, 8.6 if L == 0 else 20 if L == 1 else 60)
    for j, x in enumerate(X): y = 26 + 1.5 * (j % 2) if L < 2 else 26; L < 2 and palmtree(m, float(x), y, jit(j, 6.2, 8.4), L == 0)
    if L == 0:
        col = [WHITE, st(0x2f7f86, .7), st(0xe0b04c, .7), st(0xb85a42, .7)]
        for j in range(66):
            x = -297 + j * 9.0
            for r in range(2): y = -30 - r * 7.5; brolly(m, x, y, 0, 1.5, col[(j // 9) % 4], 6, 2.1); bx(m, (x + 1.6, y, .32), (.7, 1.9, .3), WHITE); bx(m, (x - 1.6, y, .32), (.7, 1.9, .3), WHITE)
    for x in (-206, 186): bar(m, (x, 18, 0), (x, 18, 9), .14, STEEL, 5); bx(m, (x + 1.1, 18, 7.6), (2.2, .06, 2.4), st(0xf0ebe0, .6))
    if L == 1: [bx(m, (x, -34, 2.2), (6, 9, .1), WHITE) for x in np.arange(-290, 291, 20)]


# ---------------------------------------------------------------- Skydive Dubai
def twin(m, c, a, L, z=0, s=1.0):
    """A small high wing aircraft with two propellers and three wheels."""
    wh, bl, dk = st(0xf4f4f2, .35), st(0x1f4f9a, .4), st(0x22262a, .4); T = lambda p: (c[0] + s * (p[0] * cos(a) - p[1] * sin(a)), c[1] + s * (p[0] * sin(a) + p[1] * cos(a)), z + s * p[2]); n = 10 if L == 0 else 6; ring = lambda x, w, h, z0: [T((x, w * cos(t), z0 + h * sin(t))) for t in (2 * pi * (i + .5) / n for i in range(n))]
    m.add(loft([ring(7.6, .12, .12, 1.7), ring(6.7, .55, .55, 1.75), ring(5.2, .82, .92, 1.95), ring(-1.5, .85, .95, 1.98), ring(-7.6, .2, .3, 2.5)], True, True), wh, angle=50, solid=False); W = lambda P, st_: m.add(([T(p) for p in P], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]), st_, angle=20)
    W([(1.6, -9.9, 3.1), (1.6, 9.9, 3.1), (-.3, 9.9, 3.1), (-.3, -9.9, 3.1), (1.4, -9.9, 2.92), (1.4, 9.9, 2.92), (-.2, 9.9, 2.92), (-.2, -9.9, 2.92)][::-1], wh); W([(-6.2, -3.1, 4.6), (-6.2, 3.1, 4.6), (-7.4, 3.1, 4.6), (-7.4, -3.1, 4.6), (-6.2, -3.1, 4.48), (-6.2, 3.1, 4.48), (-7.4, 3.1, 4.48), (-7.4, -3.1, 4.48)][::-1], bl); W([(-5.4, .1, 2.6), (-7.0, .1, 5.0), (-7.9, .1, 5.0), (-7.6, .1, 2.6), (-5.4, -.1, 2.6), (-7.0, -.1, 5.0), (-7.9, -.1, 5.0), (-7.6, -.1, 2.6)], bl)
    for y in (-2.7, 2.7): m.add(loft([[T((x, y + r * cos(t), 2.8 + r * sin(t))) for t in (2 * pi * i / 6 for i in range(6))] for x, r in ((3.1, .15), (2.7, .36), (-.4, .3))], True, True), bl, angle=50, solid=False); L == 0 and m.add(([T((3.05, y + 1.25 * cos(t), 2.8 + 1.25 * sin(t))) for t in (0, .14, 2.09, 2.23, 4.19, 4.33)] + [T((3.05, y, 2.8))], [f for i in (0, 2, 4) for f in ((6, i, i + 1), (6, i + 1, i))]), dk, solid=False)
    if L == 0: [bar(m, T((x, y, .35)), T((x, y * .6, 1.4)), .08, STEEL, 4) for x, y in ((5.4, 0), (.4, 1.8), (.4, -1.8))]; [m.add(([T((x + .35 * cos(t), y + d, .35 + .35 * sin(t))) for d in (-.12, .12) for t in (2 * pi * i / 8 for i in range(8))], [tuple(range(8)), tuple(range(15, 7, -1))] + [((i + 1) % 8, i, 8 + i, 8 + (i + 1) % 8) for i in range(8)]), dk, solid=False) for x, y in ((5.4, 0), (.4, 1.8), (.4, -1.8))]
def skydive(m, L):
    J = PLANS['skydive_dubai']; asph, white, yel, wh = st(0x4a4c4e, .92), st(0xf0f0ea, .8), st(0xe8c030, .8), st(0xf1efe9, .5); R = {q['c']: q for q in J['r'] if q['c'] != 'helipad'}; r0, r1 = (V2(p) for p in R['runway']['p']); t = (r1 - r0).normalized(); n = Vector((-t.y, t.x)); l = (r1 - r0).length; Z = .25
    flat(m, [tuple(p) for p in R['apron']['p']] if 'apron' in R else [], Z - .05, st(0x8f9190, .9)); quad(m, tuple(r0 - n * 11), tuple(r1 - n * 11), tuple(r1 + n * 11), tuple(r0 + n * 11), Z, asph) if False else flat(m, [tuple(r0 - n * 11), tuple(r1 - n * 11), tuple(r1 + n * 11), tuple(r0 + n * 11)], Z, asph)
    for q in J['r']:
        if q['c'] == 'taxiway': ribbon(m, thin([tuple(p) for p in q['p']], 5), 8, Z - .01, asph)
        if q['c'] == 'helipad' and L < 2: P = ccw([tuple(p) for p in q['p']]); c = centre(P); flat(m, P, Z + .03, st(0x6d7072, .9)); m.add((at(ell(7.4, 7.4, 20, c), Z + .06) + at(ell(6.8, 6.8, 20, c), Z + .06), [(i, (i + 1) % 20, 20 + (i + 1) % 20, 20 + i) for i in range(20)]), white, solid=False)
    if L < 2:
        for i in range(int(l / 30)): p = r0 + t * (15 + 30 * i); flat(m, rect(tuple(p), 15, .7, math.atan2(t.y, t.x)), Z + .03, white)
        for e, s in ((r0, 1), (r1, -1)): [flat(m, rect(tuple(e + t * s * 14 + n * (-7.5 + 2.5 * j)), 16, 1.3, math.atan2(t.y, t.x)), Z + .03, white) for j in range(7)]
        for s in (-1, 1): flat(m, rect(tuple((r0 + r1) / 2 + n * s * 10.4), l - 8, .5, math.atan2(t.y, t.x)), Z + .03, white)
    G = ccw([tuple(p) for p in J['z'][0]]); c = centre(G); flat(m, G, .12, GREEN); m.add((at(ell(9, 9, 24, c), .2) + at(ell(7, 7, 24, c), .2), [(i, (i + 1) % 24, 24 + (i + 1) % 24, 24 + i) for i in range(24)]), white, solid=False); flat(m, ell(2.4, 2.4, 12, c), .2, st(0xd23a2e, .7))
    for k, q in enumerate(J['b']):
        P = ccw([tuple(p) for p in q['p']]); i = q['id'][:4]
        if i == 'aeb1':
            if L == 2: shell(m, P if len(P) < 9 else boxy(P), 0, 8, k_(wh, 65), ROOFC)
            else: shell(m, off(P, -1.4), 0, 7.4, k_(wh, 65), None); slab(m, off(P, 1), 3.7, 4.2, wh); slab(m, off(P, 1.8), 7.4, 8.1, wh); fins(m, off(P, .6), 6, 0, 7.4, .3, .3, st(0x1f4f9a, .5), 4, top=False); roofgear(m, P, 8.1, L, 3)
            Q = boxy(P); a, b = V2(Q[0]), V2(Q[1]); e = (b - a).normalized(); L < 2 and text(m, 'SKYDIVE DUBAI', (*((a + b) / 2 + Vector((e.y, -e.x)) * 2.0), 8.1), 1.7, st(0x1f4f9a, .4, 0, 11), math.atan2(e.y, e.x), .2)
        elif i == '064c':  # hangar with a curved roof
            Q = boxy(P); a = math.atan2(Q[1][1] - Q[0][1], Q[1][0] - Q[0][0]); w, d = math.dist(Q[0], Q[1]), math.dist(Q[1], Q[2]); c0 = Vector(centre(Q)); u, v = Vector((cos(a), sin(a))), Vector((-sin(a), cos(a))); N = (10, 6, 3)[L]; A = [(w / 2 * cos(pi * j / N), 5 + 4.4 * sin(pi * j / N)) for j in range(N + 1)]
            shell(m, Q, 0, 5, k_(GREY, 67), None); skin(m, [[(*(c0 + u * x + v * s * d / 2), z) for x, z in A] for s in (-1, 1)], st(0xd8dcdc, .4, .5), closed=False, angle=60); [m.add(([(*(c0 + u * x + v * s * d / 2), z) for x, z in A], [tuple(range(N + 1))[::s]]), GREY, solid=False) for s in (-1, 1)]
        elif L < 2: flat_roofed(m, P, 3.6, k_(wh, 65), wh, L)
    p = r0 + n * 26 + t * 60 if r0.x > r1.x else r1 + n * 26 - t * 60; bar(m, (*p, 0), (*p, 12), .12, white, 5, .07); m.add(loft([[(p.x + x, p.y + r_ * cos(a), 11.3 + r_ * sin(a) - x * .12) for a in (2 * pi * i / 8 for i in range(8))] for x, r_ in ((.2, .55), (2, .42), (4, .26))], False, False), st(0xe8642a, .7), angle=60, solid=False)
    if L < 2: twin(m, (170, 148), 2.6, L, Z); twin(m, (196, 160), 2.6, L, Z); twin(m, (146, 116), .45, L, Z)


# ---------------------------------------------------------------- XLine: two cables from the launch deck at 170 m down to the marina
XZ = lambda t: 171.5 + (17 - 171.5) * t - 15 * 4 * t * (1 - t) * .55
def xline(m, L):
    S = 469; k = (40, 20, 10)[L]; st_, wh = st(0x2f3438, .5, .5), st(0xf0f0ee, .5)
    for y in (-1.1, 1.1): m.add(tube([(-S + 2 * S * t, y, XZ(t)) for t in np.linspace(0, 1, k + 1)], .045 if L == 0 else .09 if L == 1 else .18, 3, False, False), st_, angle=100, solid=False)
    bx(m, (-S - 3.5, 0, 168.3), (9, 9, .5), st_); [bar(m, (-S - 6, s * 3.6, 168.3), (-S - 1.5, s * 2.0, 175.6), .25, wh, 6) for s in (-1, 1)]; bx(m, (-S - 1.5, 0, 175.6), (.6, 5.2, .7), wh); [bar(m, (-S - 1.5, s * 1.1, 175.4), (-S, s * 1.1, 171.5), .08, st_, 4) for s in (-1, 1)]
    if L < 2: [bar(m, (-S - 7.6 + 8.2 * a, s * 4.4, 168.4), (-S - 7.6 + 8.2 * a, s * 4.4, 169.6), .05, STEEL, 4) for s in (-1, 1) for a in (0, .33, .66, 1)]; [bx(m, (-S - 3.5, s * 4.4, 169.6), (8.4, .07, .07), STEEL) for s in (-1, 1)]; bx(m, (-S - 6, 0, 171.4), (3, 7, .15), st(0x1f8f8a, .6)); [bar(m, (-S - 7.3 + q, s * 3.3, 168.5), (-S - 7.3 + q, s * 3.3, 171.4), .07, STEEL, 4) for s in (-1, 1) for q in (0, 2.6)]
    for s in (-1, 1):  # landing deck on legs
        for q in (0, 12): bar(m, (S - 11 + q, s * 3.4, 0), (S - 11 + q, s * 3.4, 14), .32, wh, 6)
    bx(m, (S - 5, 0, 14), (15, 9, .6), st(0xb9a27e, .8)); [bar(m, (S + 2, s * 3, 14), (S + 1, s * 1.6, 20), .22, wh, 6) for s in (-1, 1)]; bx(m, (S + 1, 0, 20), (.5, 4.4, .5), wh)
    if L < 2: skin(m, [at(rect((S - 5, 0), 14.6, 8.6), 14.3), at(rect((S - 5, 0), 14.6, 8.6), 15.4)], st(0xbfd0d4, .1, .3), angle=20); text(m, 'XLINE', (S - 5, -4.7, 12.4), 1.3, glow(0x8ff0e8), 0, .15)


# ---------------------------------------------------------------- berths: pontoons from the map and yachts beside each finger
def yacht(m, c, a, l, L, k):
    """A motor yacht: flared hull, dark window band, one to three decks by its length. The bow points along `a`."""
    hull = [st(0xf4f5f4, .25, .1), st(0xf4f5f4, .25, .1), st(0x1c2a44, .25, .2), st(0xe9e4d8, .3)][k % 4]; wh, gl, teak = st(0xf4f5f4, .3), st(0x1a2228, .08, .4), st(0xb98f60, .7); w = l * (.27 if l < 16 else .23); f = .9 + l * .055; C, S = cos(a), sin(a); T = lambda x, y, z: (c[0] + x * C - y * S, c[1] + x * S + y * C, z)
    X = ((-.5, .82, 0), (-.1, 1, .02), (.25, .82, .12), (.42, .36, .26), (.5, .02, .34)) if L == 0 else ((-.5, .85, 0), (.18, .95, .08), (.5, .02, .34)); R = [[T(x * l * (1 if z_ > 0 else .93), y * w / 2 * v * q, z_ * (f + u * f) - .5 * (z_ == 0)) for y, z_, q in ((-1, 1, 1), (-1, 0, .72), (1, 0, .72), (1, 1, 1))] for x, v, u in X]; n = 4; V = [p for r in R for p in r]
    m.add((V, [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(len(R) - 1) for j in range(3)] + [(0, 1, 2, 3)]), hull, angle=35, solid=False); m.add(([p for r in R for p in (r[0], r[3])], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1)[::1] for i in range(len(R) - 1)]), teak, solid=False)
    def deck(x0, x1, ww, z, h, s0, s1, st_): P = [(x0, -ww), (x1, -ww * .8), (x1, ww * .8), (x0, ww)]; Q = [(x0 + s0, -ww * .9), (x1 - s1, -ww * .7), (x1 - s1, ww * .7), (x0 + s0, ww * .9)]; m.add(([T(*p, z) for p in P] + [T(*p, z + h) for p in Q], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]), st_, angle=20)
    z = f; x0, x1, ww = -.34 * l, .24 * l, w * .40; N = 1 if l < 13 else 2 if l < 26 else 3; h = 1.25 if l < 13 else 2.1
    if L == 2: deck(x0, x1, ww, z, h * N, 0, h * N * 1.2, wh); return
    for d in range(N):
        deck(x0, x1, ww, z, h * .34, 0, h * .3, wh); deck(x0 + .1, x1 - h * .3, ww * .97, z + h * .34, h * .42, 0, h * .7, gl); deck(x0 - .02 * l, x1 - h * .9, ww * 1.04, z + h * .76, h * .24, 0, .1, wh); z += h; x0 += .05 * l; x1 -= .13 * l; ww *= .84
    if L == 0 and N > 1: bar(m, T(x0 + .1 * l, -ww * .8, z), T(x0 + .02 * l, -ww * .8, z + 1.6), .09, wh, 3); bar(m, T(x0 + .1 * l, ww * .8, z), T(x0 + .02 * l, ww * .8, z + 1.6), .09, wh, 3); m.add(([T(x0 - .02 * l, -ww * .9, z + 1.5), T(x0 + .08 * l, -ww * .9, z + 1.7), T(x0 + .08 * l, ww * .9, z + 1.7), T(x0 - .02 * l, ww * .9, z + 1.5)], [(0, 1, 2, 3), (3, 2, 1, 0)]), wh, solid=False)
def sailer(m, c, a, L, top):
    C, S = cos(a), sin(a); T = lambda x, y, z: (c[0] + x * C - y * S, c[1] + x * S + y * C, z); wh = st(0xf6f6f4, .3); q = [[T(x, y * w, 1.3), T(x * .9, y * w * .3, -.5)] for x, w in ((-6, 1.5), (0, 2), (6.5, .05)) for y in (-1, 1)]
    m.add(([p for r in q for p in r], [(1, 5, 4, 0), (5, 9, 8, 4), (2, 6, 7, 3), (6, 10, 11, 7), (0, 2, 3, 1), (0, 4, 6, 2), (4, 8, 10, 6)]), wh, angle=30, solid=False); bar(m, T(.8, 0, 1), T(.8, 0, top), .11, STEEL, 4, .06); bar(m, T(.8, 0, 2.6), T(-5, 0, 2.8), .16, st(0x2c4a78, .8), 4)
    if L == 0: [bar(m, T(x, y, 1.3), T(.8, 0, top - .8), .025, STEEL, 3) for x, y in ((6.3, 0), (-5.8, 0), (.6, 1.9), (.6, -1.9))]
def berths(m, L, i):
    J = PLANS[i]; wood, conc = st(0xb79e78, .85), st(0xd4d0c6, .85); F, big = [], []
    for q in J['f']:
        P = [tuple(p) for p in q['p']]
        if len(P) == 2 or (len(P) < 40 and math.dist(P[0], P[-1]) > 25 and abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) < 1):
            g = sum(math.dist(a, b) for a, b in zip(P, P[1:]))
            if g < 45 and len(P) == 2: L < 2 and bx(m, ((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, .55), (g, 1.3, .35), wood, math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0])); F.append((V2(P[1]), V2(P[0]), g))
            else: ribbon(m, P, 2.6, .8, wood, conc if L == 0 else None, .1)
            continue
        P = ccw(P); n = len(P); L < 2 and slab(m, P, .2, .8, conc)
        for k in range(n):  # a short edge between two long ones that run opposite ways is the tip of a finger
            a, b, c, d = (V2(P[(k + j) % n]) for j in (-1, 0, 1, 2)); e, g, h = b - a, c - b, d - c
            if .3 < g.length < 4.5 and min(e.length, h.length) > 5 and max(e.length, h.length) < 60 and e.normalized().dot(h.normalized()) < -.9: l = min(e.length, h.length, 32); u = e.normalized(); F.append(((b + c) / 2, (b + c) / 2 - u * l, l + g.length))
    got = []; k = 0
    for tip, root, g in F:
        u = (tip - root).normalized(); v = Vector((-u.y, u.x))
        for s in (-1, 1):
            l = min(42, max(8.5, g * (.86 + .22 * jit(k, 0, 1)))); w = l * (.27 if l < 16 else .23); c = root + u * (l / 2 + 1.0) + v * s * (w / 2 + 1.35); k += 1
            if jit(k, 0, 1, 3) < .1 or any((c - p).length < (w + q) / 2 + .3 for p, q in got): continue
            got.append((c, w)); big.append((l, c, math.atan2(u.y, u.x) + (pi if jit(k, 0, 1, 5) < .3 else 0)))
    N = (170, 76, 38)[L]; LL = 1 if L == 0 and len(big) > 130 else L; big = [sorted(big, key=lambda b: b[1].x)[int(i)] for i in np.linspace(0, len(big) - 1, min(N, len(big)))] if L == 2 else sorted(big, key=lambda b: -b[0])
    for j, (l, c, a) in enumerate(big[:N]):
        if j % 9 == 4 and l < 18 and L < 2: sailer(m, c, a, L, 13 + 3 * jit(j, 0, 1))
        else: yacht(m, c, a, l, 0 if L == 0 and (LL == 0 or j < 60) else max(L, 1), j)
    sailer(m, big[len(big) // 2][1] if big else (0, 0), big[len(big) // 2][2] if big else 0, L, 19)
    print('[berths]', i, len(F), 'fingers', len(big), 'boats', flush=True)


# ---------------------------------------------------------------- Palm villas: tiled hip roofs, porches to the sea, pools
TILE = [st(0xb5623f, .8), st(0xa9583a, .8), st(0xc07a55, .8)]; PL = [st(0xe8d9ba, .8, 0, 60), st(0xdfc79d, .8, 0, 60), st(0xefe6d3, .8, 0, 60), st(0xe3c9a6, .8, 0, 60)]
def hip(m, c, l, w, a, z, h, style, soffit=None):
    if w > l: l, w, a = w, l, a + pi / 2
    C, S = cos(a), sin(a); T = lambda x, y, zz: (c[0] + x * C - y * S, c[1] + x * S + y * C, zz); r = max(.05, (l - w) / 2); m.add(([T(-l / 2, -w / 2, z), T(l / 2, -w / 2, z), T(l / 2, w / 2, z), T(-l / 2, w / 2, z), T(-r, 0, z + h), T(r, 0, z + h)], [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)] + ([(3, 2, 1, 0)] if soffit else [])), style, angle=15, solid=False)
def villa(m, v, L, k, top):
    x, y, l, w, a, sea, area = v; a, sea = DEG(a), DEG(sea); s = Vector((cos(sea), sin(sea))); t = TILE[k % 3]; p = PL[k * 7 % 4]; H = 7.2; modern = jit(k, 0, 1, 2) < .16 and k % 23 != 5
    if L == 2: shell(m, rect((x, y), l, w, a), 0, H, k_(p, 0) if False else p, st(0xeeeae0, .6) if modern else None); modern or hip(m, (x, y), l + 1, w + 1, a, H, top - H if k % 23 == 5 else 2.6, t); return
    d = abs((s.x * cos(a) + s.y * sin(a))); dep = l if d > .7 else w; wid = w if d > .7 else l; U = Vector((-s.y, s.x)); q = Vector((x, y)); an = math.atan2(U.y, U.x)
    if modern:
        g = st(0xf2efe8, .5, 0, 61); shell(m, rect((x, y), l, w, a), 0, 3.8, g, WHITE); shell(m, rect(tuple(q + U * wid * .08), wid * .82, dep * .92, an), 3.8, 7.6, g, WHITE); L == 0 and slab(m, rect(tuple(q + s * 1.2 + U * wid * .08), wid * .92, dep + 1.2, an), 7.6, 8.0, WHITE)
    else:
        shell(m, rect((x, y), l, w, a), 0, H, p, None); hip(m, (x, y), l + 1.3, w + 1.3, a, H - .05, top - H if k % 23 == 5 else 2.5 + .3 * (k % 3), t, L == 0)
        if L == 0:
            e = 1 if k % 2 else -1; c = q + s * (dep / 2 + .4) + U * wid * .22 * e; shell(m, rect(tuple(c), wid * .42, 3.4, an), 0, 6.4, p, None); hip(m, tuple(c - s * .4), wid * .42 + 1, 5.4, an, 6.35, 1.9, t, True)
            c = q + s * (dep / 2 + 1.5) - U * wid * .2 * e; m.add(box((c.x, c.y, 3.55), (wid * .5, 3.0, .3), an), CREAM, solid=False); [bx(m, (*(c + U * wid * .23 * j + s * 1.2), 1.7), (.45, .45, 3.4), CREAM, an) for j in (-1, 1)]
            c = q - s * (dep / 2 + .5); bx(m, (*(c + U * wid * .1), 1.75), (3.2, 1.2, 3.5), CREAM, an)  # door frame to the street
            if k % 3 == 0: c = q - s * dep * .18 - U * wid * .3 * e; bx(m, (*c, 9.0), (2.4, 2.4, 3.2), k_(p, 0), an); hip(m, tuple(c), 3.2, 3.2, an, 10.55, .75, t)
    if L == 0 and area > 230: c = q + s * (dep / 2 + 8.5); flat(m, rect(tuple(c), min(11, wid * .7), 4.6, an), .22, WATER)
def frond(m, L, i):
    top = 11.5
    for k, v in enumerate(PLANS[i]['v']): villa(m, v, L, k, top) if L < 2 or k % (1 if len(PLANS[i]['v']) < 88 else 2) == 0 or k % 23 == 5 else None


# ---------------------------------------------------------------- The World: sand islands in the shape of the map, the breakwater round them, the built ones with houses and palms
def world(m, L, i):
    J = PLANS[i]; sand, rock = st(0xe2d2a8, .95, 0, 66), st(0x9a948a, .95); top = 14; isl = [ccw([tuple(p) for p in P]) for P in J['main']]; nI = len(isl); green = st(0x8c9a62, .95)
    if L == 2: isl = [thin(P, 125 if nI > 20 else 60) for P in isl]
    else: isl = [thin(P, (13, 48 if nI < 40 else 60)[L]) for P in isl]
    for k, P in enumerate(isl):
        if len(P) < 3: continue
        c = centre(P); s = lambda f: scale(P, f, c); R = [at(s(1.02), -1.2), at(P, .1), at(s(.93), 1.5), at(s(.80), 2.3)] if L < 2 else [at(s(1.02), -1.2), at(s(.88), 2.3)]; skin(m, R, sand, angle=60, cap1=sand)
    for P in J.get('bw', []):
        P = ccw([tuple(p) for p in P]); P = P if L < 2 else thin(P, 90); skin(m, [at(P, -1.5), at(P, 3.2)], rock, angle=20, cap1=rock)
        for p in (P[0], P[len(P) // 2]): p = tuple(V2(p)); bar(m, (*p, 0), (*p, top), .5, WHITE, 6, .3); bx(m, (*p, top - .8), (1, 1, .8), st(0xe04030, .4, 0, 11))
    if not J.get('bw'): p = centre(isl[0]); bar(m, (*p, 0), (*p, top), .4, WHITE, 6, .25)
    B_ = [q for q in J['b'] if len(q['p']) > 3]; g = lambda P: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1]))) / 2
    for k, q in enumerate(B_):
        P = ccw([tuple(p) for p in q['p']]); a = g(P)
        if a < (60, 120, 700)[L]: continue
        h = (q['f'] or 0) * 3.6 + 1 or (11.5 if a > 1800 else 7 if a > 220 else 4.2); h = min(h, 13.4); Q = boxy(P) if L == 2 or len(P) > 30 and L else P
        if a > 1800: terraces(m, Q, 2.3 + h, L, st(0xeee6d6, .5, 0, 61), WHITE, 3.6, 1.5) if L < 2 else shell(m, Q, 0, 2.3 + h if h < 11 else 13.8, st(0xeee6d6, .5, 0, 61), ROOFC)
        else: shell(m, Q, 0, 2.3 + h, PL[k % 4], None if len(Q) == 4 else st(0xb5623f, .8)); b = boxy(P); len(Q) == 4 and hip(m, centre(b), math.dist(b[0], b[1]) + 1, math.dist(b[1], b[2]) + 1, math.atan2(b[1][1] - b[0][1], b[1][0] - b[0][0]), 2.25 + h, min(2.2, top - 2.3 - h), TILE[k % 3])
    if L < 2:
        built = sum(1 for _ in B_) > 20; n = 200 if built else 70; n = n if L == 0 else n // 3
        for j in range(n):
            P = isl[int(jit(j, 0, len(isl) - .001))] if not built else ccw([tuple(p) for p in B_[int(jit(j, 0, len(B_) - .001))]['p']]); c = centre(P); p = V2(P[int(jit(j, 0, len(P) - .001, 2))]); p = p.lerp(Vector(c), jit(j, .3, .9, 4)) if not built else p + (p - Vector(c)).normalized() * jit(j, 3, 14, 4); palmtree(m, p.x, p.y, jit(j, 6, 9.5), L == 0, 2.0, r=3.4)


PALM = dict(palm_tower=palm_tower, nakheel_mall=nakheel_mall, atlantis_royal=royal, ocean_heights=ocean_heights, elite_residence=elite, marina_101=marina101, torch=torch, emirates_crown=emirates_crown, marriott_harbour=marriott, tower_23_marina=marina23, damac_heights=damac, ciel=ciel, marina_gate=marina_gate, address_beach=address_beach, pier_7=pier7,
    the_beach=the_beach, bluewaters_hotels=bw_hotels, bluewaters_homes=bw_homes, bluewaters_wharf=bw_wharf, madame_tussauds=tussauds, bluewaters_link=bw_link, aquaventure_neptune=aqua_neptune, aquaventure_poseidon=aqua_poseidon,
    aquaventure_trident=aqua_trident, palm_west_beach=west_beach, skydive_dubai=skydive, xline=xline)
for p, f in (('jbr_', jbr), ('yachts_', berths), ('palm_frond_', frond), ('world_', world)): PALM |= {i: (lambda m, L, i=i, f=f: f(m, L, i)) for i in PLANS if i.startswith(p)}


def look(path, name, level, *views):
    """A small Cycles picture of one level: colours and a rough stand-in for the windows."""
    reset(); m = Model(); PALM[name](m, int(level)); co, no, t, a = m.finish(); print(f'[look] {name} {level}: {len(t)} triangles, x {co[:, 0].min():.1f} {co[:, 0].max():.1f} y {co[:, 1].min():.1f} {co[:, 1].max():.1f} z {co[:, 2].min():.1f} {co[:, 2].max():.1f}', flush=True)
    me = new_mesh('m', co, t); me.shade_smooth(); me.normals_split_custom_set_from_vertices((no / np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-9)).tolist()); me.materials.append(mat := bpy.data.materials.new('l')); kind = np.round(a['part'][:, 0]); g = ~np.isin(kind, [0, 11, 12, 17, 64, 66, 68, 69]); sol = {21: .6, 5: .4, 61: .3, 62: .7, 63: .3, 65: .2, 67: .6, 60: .7}
    col = np.c_[a['color'], np.array([1 - sol.get(int(k), .12) if q else 0 for k, q in zip(kind, g)])]; me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', col.astype(np.float32).ravel()); rm = np.c_[a['orm'][:, 1], a['orm'][:, 2], kind == 11, np.ones(len(co))]; me.color_attributes.new('r', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', rm.astype(np.float32).ravel()); me.attributes.new('w', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.c_[a['uv'], a['uv'][:, :1] * 0].astype(np.float32).ravel())
    mat.use_nodes = True; T = mat.node_tree; b = next(n for n in T.nodes if n.type == 'BSDF_PRINCIPLED'); nd = lambda k, **o: [n := T.nodes.new('ShaderNode' + k), [setattr(n, x, y) for x, y in o.items()]][0]; ln = T.links.new; c, r, w = (nd('Attribute', attribute_name=x) for x in 'crw'); s, sw, ge = nd('SeparateColor'), nd('SeparateXYZ'), nd('NewGeometry'); ln(r.outputs[0], s.inputs[0]); ln(w.outputs[1], sw.inputs[0]); sp = nd('SeparateXYZ'); ln(ge.outputs[0], sp.inputs[0])
    def cell(o, size, lo): d = nd('Math', operation='DIVIDE'); ln(o, d.inputs[0]); d.inputs[1].default_value = size; fr = nd('Math', operation='FRACT'); ln(d.outputs[0], fr.inputs[0]); q = nd('Math', operation='GREATER_THAN'); ln(fr.outputs[0], q.inputs[0]); q.inputs[1].default_value = lo; return q
    u, v = cell(sw.outputs[0], 2.8, .16), cell(sp.outputs[2], 3.7, .3); mu, mv = nd('Math', operation='MULTIPLY'), nd('Math', operation='MULTIPLY'); ln(u.outputs[0], mu.inputs[0]); ln(v.outputs[0], mu.inputs[1]); ln(mu.outputs[0], mv.inputs[0]); al = nd('Math', operation='GREATER_THAN'); al.inputs[1].default_value = .01; ln(c.outputs['Alpha'], al.inputs[0]); ln(al.outputs[0], mv.inputs[1]); mx = nd('Mix', data_type='RGBA'); ln(mv.outputs[0], mx.inputs[0]); ln(c.outputs[0], mx.inputs[6]); mg = nd('Mix', data_type='RGBA'); mg.inputs[0].default_value = .85; ln(c.outputs[0], mg.inputs[6]); mg.inputs[7].default_value = (.03, .06, .09, 1); ln(mg.outputs[2], mx.inputs[7]); ln(mx.outputs[2], b.inputs['Base Color'])
    rg = nd('Mix'); ln(mv.outputs[0], rg.inputs[0]); ln(s.outputs[0], rg.inputs[2]); rg.inputs[3].default_value = .12; ln(rg.outputs[0], b.inputs['Roughness']); ln(s.outputs[1], b.inputs['Metallic'])
    ob = bpy.data.objects.new('m', me); S = bpy.context.scene; S.collection.objects.link(ob); R = 4000; go = bpy.data.objects.new('g', new_mesh('g', np.array([[-R, -R, -.05], [R, -R, -.05], [R, R, -.05], [-R, R, -.05]], float), np.array([[0, 1, 2], [0, 2, 3]]))); gm = bpy.data.materials.new('g'); gm.use_nodes = True; next(n for n in gm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.30, .27, .21, 1); go.data.materials.append(gm); S.collection.objects.link(go)
    wd = S.world; wd.use_nodes = True; N = wd.node_tree; bg = next(n for n in N.nodes if n.type == 'BACKGROUND'); tc = N.nodes.new('ShaderNodeTexCoord'); se = N.nodes.new('ShaderNodeSeparateXYZ'); ra = N.nodes.new('ShaderNodeValToRGB'); N.links.new(tc.outputs['Generated'], se.inputs[0]); N.links.new(se.outputs[2], ra.inputs[0]); N.links.new(ra.outputs[0], bg.inputs[0]); ra.color_ramp.elements[0].color = (.70, .75, .78, 1); ra.color_ramp.elements[1].color = (.12, .28, .62, 1); ra.color_ramp.elements[1].position = .7
    su = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); su.data.energy = 3.6; su.data.angle = .01; su.rotation_euler = (DEG(50), 0, DEG(35)); S.collection.objects.link(su); ca = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(ca); S.camera = ca; S.render.engine = 'CYCLES'; S.cycles.samples = 10; S.cycles.use_denoising = False; S.render.threads_mode = 'FIXED'; S.render.threads = 3; S.view_settings.view_transform = 'Standard'; ca.data.clip_end = 20000
    W = int(os.environ.get('LW', '460')); H = int(os.environ.get('LH', '620')); S.render.resolution_x, S.render.resolution_y = W, H; ims = []
    for i, v in enumerate(views):
        az, el, d, x, y, z, fov = map(float, v.split(',')); c = Vector((x, y, z)); az, el = DEG(az), DEG(el); p = c + Vector((cos(az) * cos(el), sin(az) * cos(el), sin(el))) * d; p.z = max(p.z, 1.6); ca.location = p; ca.rotation_euler = (c - p).to_track_quat('-Z', 'Y').to_euler(); ca.data.angle = DEG(fov); S.render.filepath = f'{path}.{i}.png'; S.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f'{path}.{i}.png'); buf = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(buf); ims.append(buf.reshape(H, W, 4)); os.remove(f'{path}.{i}.png')
    A = np.concatenate(ims, 1); o = bpy.data.images.new('o', A.shape[1], H); o.pixels.foreach_set(A.ravel()); o.filepath_raw = path; o.file_format = 'PNG'; o.save()


if __name__ == '__main__':
    if sys.argv[1] == '--look':
        for i in sys.argv[3].split(','): look(sys.argv[2].replace('%', i), i, *sys.argv[4:])
        sys.exit()
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
    for i in ids or PALM:
        t0 = time.time(); reset(); n = []
        for L, name in enumerate(('near', 'mid', 'far')): m = Model(); PALM[i](m, L); _, t = to_object(name, m, 14, (40, 40, 64)[L], True, .5, True, 30); n.append(t)
        export(os.path.join(out, f'landmarks_{i}.glb')); print(f'[landmarks] {i:18s} near {n[0]:6d} mid {n[1]:5d} far {n[2]:5d}  {time.time() - t0:.1f}s', flush=True)
