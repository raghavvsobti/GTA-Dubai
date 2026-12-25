"""Furniture and soft things for the five homes, on top of rooms_kit.py. Every piece stands on the origin and looks towards -y, `at` puts it in its place.

  HOMES_CACHE = folder that keeps cloth simulations, HOMES_TEX = masters of the tiling sets (only for previews)
"""
import hashlib, random
from rooms_kit import *
import rooms_kit as rk
sin, cos = math.sin, math.cos; CACHE = os.environ.get('HOMES_CACHE', f'{OUT}/cloth'); os.makedirs(CACHE, exist_ok=True); RND = random.Random(5)
_j = os.path.join(ROOT, 'art/textures/homes_sets.json'); rk.SETS.update(json.load(open(_j)) if os.path.exists(_j) else {})
_t = os.path.join(ROOT, 'art/textures/homes_print.json'); ATLAS = json.load(open(_t)) if os.path.exists(_t) else {}


def paint(name, col, rough=.5, metal=0., set=None, size=None, two=False, **k):
    mat(name, col, rough, metal, set, size, **k); m = bpy.data.materials[name]; m['_grain'] = 1 if set in ('oak', 'oak_wide', 'veneer', 'metal_brushed') else 0; m.use_backface_culling = not two; return name
def basics(wall=0xe9e3d8, trim=0xf2efe8, wood=0xa97c50):
    """The materials that every home uses."""
    paint('wall', wall, .86, set='paint', bump=.8); paint('ceil', 0xf1eee8, .9, set='ceiling'); paint('trim', trim, .42); paint('white', 0xeeebe4, .34); paint('dark', 0x1c1c1e, .42); paint('rubber', 0x232325, .8)
    paint('steel', 0xc3c4c4, .3, 1., set='metal_brushed'); paint('chrome', 0xd9dadb, .08, 1.); paint('brass', 0xb8925a, .28, 1.); paint('black', 0x1a1a1b, .5, .6); paint('wood', wood, .5, set='veneer'); paint('dwood', 0x5a3b26, .46, set='veneer')
    paint('print', 0xffffff, .55, pic='homes_print', max=4096); paint('ceramic', 0xe8e2d6, .22); paint('leaf', 0x3d5a2c, .38, two=True); paint('soil', 0x33271d, .95); paint('teal', 0x1c6a6b, .2); paint('case', 0xb5532d, .38, set='plastic', bump=1.4)
    mat('glass', 0xdfe8e6, .03, alpha=.10); mat('glass_dark', 0x101214, .05, alpha=.82)


# ---- parts ----------------------------------------------------------------------------------------------------------
def mesh(m, V, F, uv=None, grain=None, off=None, **k):
    """uv: per point in metres. Without it a box projection."""
    me = bpy.data.meshes.new('h'); me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F]); me.update(); n = [i for p in me.polygons for i in p.vertices]
    return rk._add(me, m, uv=[uv[i] for i in n] if uv is not None else rk._box_uv(me, grain, off=off), **k)
def sheet(m, fn, nu, nv, size=(1, 1), flip=False, **k):
    """Surface from fn(u, v), both 0..1. size in metres for the pattern."""
    V = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; w = nu + 1; F = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(nv) for i in range(nu)]; o = RND.random(), RND.random()
    return mesh(m, V, [f[::-1] for f in F] if flip else F, uv=[(i / nu * size[0] + o[0], j / nv * size[1] + o[1]) for j in range(nv + 1) for i in range(nu + 1)], **k)
def ink(o, cell):
    """Colours a part of the material `print` with one field of the picture sheet."""
    x, y, w, h = ATLAS.get(cell, (0, 0, .01, .01)); l = o.data.uv_layers['UVMap']; l.data.foreach_set('uv', np.tile(np.array([x + w / 2, 1 - y - h / 2], F), len(o.data.loops))); return o
def pic(cell, corners, **k):
    x, y, w, h = ATLAS.get(cell, (0, 0, .01, .01)); return card('print', corners, uv=[(x, 1 - y - h), (x + w, 1 - y - h), (x + w, 1 - y), (x, 1 - y)], **k)
def pic_up(cell, x, y, z, w, h): return pic(cell, [(x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h)])
def pic_flat(cell, x, y, z, w, h, turn=0):
    a = math.radians(turn); q = lambda u, v: (x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), z); return pic(cell, [q(-w / 2, -h / 2), q(w / 2, -h / 2), q(w / 2, h / 2), q(-w / 2, h / 2)])
def smooth_path(P, k=6):
    P = [Vector(p) for p in P]; o = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k): t = j / k; o.append(tuple(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o + [tuple(P[-1])]
def cable(m, P, r=.003, k=8, seg=6): return tube(m, smooth_path(P, k), r, seg)
def bulb(x, y, z, watt, soft=.05, col=(1, .75, .46), only='night'):
    d = bpy.data.lights.new('l', 'POINT'); d.energy = watt; d.color = col; d.shadow_soft_size = soft; o = bpy.data.objects.new('l', d); o.matrix_world = rk._M[-1] @ Matrix.Translation((x, y, z)); SC.collection.objects.link(o); o['only'] = only or ''; LIGHTS.append(o)


# ---- cloth ----------------------------------------------------------------------------------------------------------
def _sim(key, make, frames, setup, collide=()):
    f = f'{CACHE}/{hashlib.md5(key.encode()).hexdigest()[:14]}.npz'
    if not os.path.exists(f):
        objs = []; t0 = time.time()
        for c in collide: o = bpy.data.objects.new('hit', c()); SC.collection.objects.link(o); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .006; o.collision.cloth_friction = 14; objs.append(o)
        o = bpy.data.objects.new('cloth', make()); SC.collection.objects.link(o); objs.append(o); q = o.modifiers.new('c', 'CLOTH'); s = q.settings; s.quality = 6; s.mass = .25; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = .25; s.air_damping = 2; q.collision_settings.distance_min = .006; setup(s, q.collision_settings, o)
        SC.frame_start, SC.frame_end = 1, frames; q.point_cache.frame_start, q.point_cache.frame_end = 1, frames
        for i in range(1, frames + 1): SC.frame_set(i)
        d = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.empty(len(d.vertices) * 3, F); d.vertices.foreach_get('co', V); Q = np.array([list(p.vertices) + [-1] * (4 - len(p.vertices)) for p in d.polygons], np.int32); np.savez_compressed(f, V=V.reshape(-1, 3), F=Q); SC.frame_set(1)
        for x in objs: bpy.data.objects.remove(x)
        print('cloth', key[:60], f'{time.time() - t0:.0f}s', flush=True)
    d = np.load(f); return d['V'].astype(float), [[i for i in q if i >= 0] for q in d['F'].tolist()]
def _bag(w, d, h, n):
    """Closed bag: two sheets with a band of height h between them."""
    bm = bmesh.new(); nx, ny = max(4, round(w * n)), max(4, round(d * n)); T = {}
    for k, z in enumerate((-h / 2, h / 2)):
        for i in range(nx + 1):
            for j in range(ny + 1): T[k, i, j] = bm.verts.new((w * (i / nx - .5), d * (j / ny - .5), z))
        for i in range(nx):
            for j in range(ny): q = [T[k, i, j], T[k, i + 1, j], T[k, i + 1, j + 1], T[k, i, j + 1]]; bm.faces.new(q if k else q[::-1])
    R = [(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)] + [(i, ny) for i in range(nx, 0, -1)] + [(0, j) for j in range(ny, 0, -1)]
    for a in range(len(R)): p, q = R[a], R[(a + 1) % len(R)]; bm.faces.new((T[0, p[0], p[1]], T[0, q[0], q[1]], T[1, q[0], q[1]], T[1, p[0], p[1]]))
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); return me
def puff(w, d, h, seed=0, press=9., shrink=.06, n=28, frames=24, band=.35):
    """A filled cushion with the creases that the seam pulls."""
    r = random.Random(seed); jig = [r.random() - .5 for _ in range(4001)]
    def mk():
        me = _bag(w, d, max(.012, h * band), n)
        for i, v in enumerate(me.vertices): v.co.z += jig[i % 4001] * .004; v.co.x += jig[(i * 7) % 4001] * .003
        return me
    def st(s, c, o): s.use_pressure = True; s.uniform_pressure_force = press; s.shrink_min = -shrink; s.effector_weights.gravity = 0; s.bending_stiffness = .12; s.air_damping = 4
    V, Q = _sim(f'puff {w:.3f} {d:.3f} {h:.3f} {seed} {press} {shrink} {n} {frames} {band}', mk, frames, st); V = V - (V.max(0) + V.min(0)) / 2; e = np.ptp(V, 0); return V * (np.array([w, d, h]) / e), Q
def pillow(m, x, y, z, w, d, h, tilt=0, turn=0, lean=0, seed=0, press=9., band=.35, **k):
    """Centre x, y, z. tilt lifts the back edge, lean turns around y."""
    V, Q = puff(w, d, h, seed % 3, press, band=band)
    with at(x, y, z, turn, (tilt, 'X')):
        with at(tilt=(lean, 'Y')): return mesh(m, V, Q, off=(seed * .37, seed * .71), **k)
def _solid(P):
    bm = bmesh.new()
    for c, s, b in P: q = bmesh.new(); bmesh.ops.create_cube(q, size=1); bmesh.ops.scale(q, vec=s, verts=q.verts); bmesh.ops.bevel(q, geom=q.edges[:], offset=b, segments=3, profile=.5, affect='EDGES'); bmesh.ops.translate(q, vec=c, verts=q.verts); t = bpy.data.meshes.new('t'); q.to_mesh(t); q.free(); bm.from_mesh(t)
    me = bpy.data.meshes.new('h'); bm.to_mesh(me); bm.free(); return me
def duvet(m, w, d, top, solids, pos=(0, 0), seed=0, press=1.1, n=22, frames=60, thick=.02, crease=.05, bend=.5, turn=0, light=1.):
    """A filled blanket falls on boxes [(centre, size, bevel)]."""
    a0 = math.radians(turn)
    def mk():
        me = _bag(w, d, thick, n); r = random.Random(seed); a = [(r.uniform(2, 7), r.uniform(2, 7), r.uniform(0, 6), r.uniform(.3, 1)) for _ in range(7)]
        for v in me.vertices: x, y = v.co.x, v.co.y; v.co.z += sum(k * sin(p * x + q * y + o) for p, q, o, k in a) * crease * .4 + top + .12; x *= 1 - crease * 1.2; y *= 1 - crease * .8; v.co.x = pos[0] + x * cos(a0) - y * sin(a0); v.co.y = pos[1] + x * sin(a0) + y * cos(a0)
        return me
    def st(s, c, o): s.use_pressure = press > 0; s.uniform_pressure_force = press; s.mass = .35; s.bending_stiffness = bend; c.use_self_collision = True; c.self_distance_min = .008; c.distance_min = .008
    V, Q = _sim(f'duvet {w:.2f} {d:.2f} {top:.2f} {solids} {pos} {seed} {press} {n} {frames} {thick} {crease} {bend} {turn}', mk, frames, st, [lambda: _solid(solids)]); return mesh(m, V, Q, light=light)
def curtain(m, x0, x1, z0, z1, y=0, folds=8.5, depth=.045, seed=0, **k):
    """Pleated curtain, folds per metre."""
    r = random.Random(seed); W = x1 - x0; n = max(3, round(W * folds)); a = [(r.uniform(-.5, .5), r.uniform(.75, 1.2), r.uniform(-.25, .25)) for _ in range(n + 2)]
    def f(u, v):
        t = u * n; i = min(int(t), n - 1); g = t - i; s = g * g * (3 - 2 * g); q = [a[i][j] * (1 - s) + a[i + 1][j] * s for j in range(3)]; low = 1 - v; amp = depth * q[1] * (.62 + .55 * low); ph = 2 * pi * t + q[0] * low * .8
        return (x0 + u * W + sin(ph + 1.3) * .010 * low + q[2] * .02 * low, y + amp * sin(ph) + .012 * low * sin(ph * .5 + q[0] * 4), z0 + v * (z1 - z0))
    return sheet(m, f, n * 14, 14, (W * 1.9, z1 - z0), **k)


# ---- fittings --------------------------------------------------------------------------------------------------------
def skirt(a, b, h=.09, t=.013, m='trim', gaps=()):
    """Skirting from a to b, front to the left. gaps = [(from, to)] at doors."""
    L = math.dist(a, b); s = 0
    with at(*a, 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
        for g0, g1 in [*sorted(gaps), (L, L)]:
            if g0 - s > .02: box(m, (s + g0) / 2, t / 2, 0, g0 - s, t, h, .003)
            s = g1
def lathe_y(m, x, y, z, prof, seg=24):
    """Turned around the y axis: prof = [(radius, y)...], from the wall to the front (falling y)."""
    a = np.arange(seg) / seg * 2 * pi * (1 if prof[-1][1] < prof[0][1] else -1); return rings(m, [[(x + max(r, 1e-4) * cos(t), y + h, z + max(r, 1e-4) * sin(t)) for t in a] for r, h in prof], caps=(prof[0][0] > 1e-3, prof[-1][0] > 1e-3))
def lathe_x(m, x, y, z, r, t): a = np.arange(20) / 20 * 2 * pi; return rings(m, [[(x + q, y + k * cos(b), z + k * sin(b)) for b in a] for q, k in ((-t / 2, r * .85), (-t / 2 + .0015, r), (t / 2 - .0015, r), (t / 2, r * .85))])
def lever(m, x, y, z, q, s): lathe_y(m, x, y, z, [(.0, 0), (.026, 0), (.026, q * .007), (.012, q * .009), (.0105, q * .045), (0, q * .045)]); tube(m, smooth_path([(x, y + q * .04, z), (x + s * .02, y + q * .047, z), (x + s * .12, y + q * .047, z - .002)], 4), .0085, 10)
def panel(m, x, y, z, w, h, d=.007):
    """Raised frame around a field of a door, on its front."""
    for b in (z, z + h - .022): box(m, x, y - d / 2, b, w, d, .022, .003, 1)
    for s in (-1, 1): box(m, x + s * (w / 2 - .011), y - d / 2, z + .02, .022, d, h - .04, .003, 1)
def door(w=.86, h=2.06, open=0, leaf='trim', frame='trim', t=.12, handle='steel', side=1, style=1):
    """Door in a wall along x, opening centred on 0, wall from y = 0 to y = t. open in degrees into the room (-y)."""
    f = .055
    for s in (-1, 1): box(frame, s * (w / 2 + f / 2 - .012), t / 2, 0, f, t + .03, h - .013, .003)
    box(frame, 0, t / 2, h - .012, w + 2 * f - .024, t + .03, f, .003)
    with at(-side * (w / 2 - .012), .012, 0, -side * open):
        c = side * (w / 2 - .014); box(leaf, c, .02, .008, w - .03, .04, h - .026, .003)
        if style: [panel(leaf, c, -.0005, z0, w - .27, z1 - z0) for z0, z1 in ((.12, .94), (1.08, h - .13))]
        for q in (-1, 1): lever(handle, c + side * (w / 2 - .075), .02 + q * .02, 1.02, q, -side)
def socket(double=True, z=.32, x=0):
    """British wall socket with rockers, on a wall at y = 0 that looks to -y."""
    w = .146 if double else .086; box('white', x, -.004, z, w, .009, .086, .003)
    for i in ((-1, 1) if double else (0,)):
        cx = x + i * .036
        for px, pz, a, b in ((0, .055, .004, .008), (-.011, .034, .0065, .004), (.011, .034, .0065, .004)): box('dark', cx + px, -.0082, z + pz, a, .0012, b, 0)
        box('white', cx + i * .018 + (.02 if not i else 0), -.0095, z + .058, .010, .005, .018, .0015, 1)
def switch(n=2, x=0, z=1.2):
    box('white', x, -.004, z, .086, .009, .086, .003)
    for i in range(n): box('white', x + (i - (n - 1) / 2) * .034, -.0095, z + .018, .026, .006, .05, .002, 1)
def split_ac(w=.86):
    """Air conditioner on the wall at y = 0, underside at z = 0."""
    P = [(0, 0), (-.10, .0), (-.165, .025), (-.205, .075), (-.212, .16), (-.205, .262), (-.17, .29), (0, .295)]; rings('white', [[(x, y * k, z) for y, z in P] for x, k in ((-w / 2, .97), (-w / 2 + .008, 1), (w / 2 - .008, 1), (w / 2, .97))])
    box('dark', 0, -.150, .012, w - .09, .06, .012, .002); 'emit_ac' in MATS or mat('emit_ac', 0x7fd6c4, power=.9)
    with at(0, -.178, .03, 0, (-34, 'X')): box('white', 0, 0, -.004, w - .08, .062, .007, .003)
    box('trim', 0, -.2115, .085, w - .012, .002, .0015, 0); box('emit_ac', w / 2 - .09, -.2125, .135, .022, .001, .008, 0)
    for i in range(16): box('trim', 0, -.03 - i * .0095, .291, w - .06, .003, .006, 0)
def grille(w=.9, h=.14, n=9, m='white'):
    """Air outlet of a ducted system on a wall at y = 0."""
    for a in (0, h - .016): box(m, 0, -.005, a, w, .012, .016, .002)
    for s in (-1, 1): box(m, s * (w / 2 - .008), -.005, 0, .016, .012, h, .002)
    box('dark', 0, .004, .01, w - .02, .002, h - .02, 0)
    for i in range(n):
        with at(0, -.004, .024 + i * (h - .04) / n, 0, (32, 'X')): box(m, 0, 0, 0, w - .03, .013, .0022, 0)
def spotlight(x, y, z, watt=70, col=(1, .84, .64), only='night', r=.042, deg=95, light=True):
    """Recessed ceiling light, dark by day."""
    g = glow('emit_night_spot', 0xffe2b8, 7.); 'emit_day_spot' in MATS or mat('emit_day_spot', 0x8f8c85); lathe('white', x, y, [(r - .003, .0), (r, -.004), (r + .004, -.0055), (r + .012, -.003), (r + .012, 0)], 28, z)
    a = np.arange(24) / 24 * 2 * pi; [mesh(q, [(x + (r - .003) * cos(t), y + (r - .003) * sin(t), z - .0005) for t in a[::-1]], [tuple(range(24))]) for q in (g, 'emit_day_spot')]; light and spot((x, y, z - .02), (x, y, 0), watt, deg, col, .03, only)


# ---- seats, beds, tables ---------------------------------------------------------------------------------------------
def sofa(w=2.1, d=.92, m='sofa', seats=2, arm=.16, leg='dwood', h=.68, chaise=0, seed=1):
    """Soft sofa. chaise = extra depth of the seat on the right."""
    for s in (-1, 1):
        for y in (-d / 2 + .09, d / 2 - .09): lathe(leg, s * (w / 2 - .1), y, [(.014, 0), (.022, .12)], 16)
    cushion(m, 0, 0, .11, w - .02, d - .04, .17, .03, .006, 8); W = w - 2 * arm; q = W / seats
    for s in (-1, 1): cushion(m, s * (w / 2 - arm / 2), 0, .12, arm, d, h - .16, .06, .012, 10)
    cushion(m, 0, d / 2 - .10, .12, w - .04, .20, h - .10, .07, .012, 10)
    for i in range(seats):
        x = -W / 2 + q * (i + .5); e = chaise if i == seats - 1 else 0; pillow(m, x, -.09 - e / 2, .35, q - .006, d - .22 + e, .17, seed=seed + i, press=14, band=.75)
        if e: cushion(m, x, -d / 2 - e / 2 + .05, .11, q - .02, e + .1, .17, .03, .006, 8); [lathe(leg, x + s * (q / 2 - .08), -d / 2 - e + .09, [(.014, 0), (.022, .12)], 16) for s in (-1, 1)]
        pillow(m, x, d / 2 - .235, .60, q - .01, .46, .17, tilt=72, seed=seed + i + 1, press=11, band=.55)
def armchair(m='sofa2', leg='dwood'):
    """Round lounge chair on four legs."""
    n = 28; arc = [(-.18 + 1.36 * i / n) * pi for i in range(n + 1)]; prof = [(-.050, .0), (-.062, .10), (-.064, .28), (-.045, .345), (0, .365), (.045, .345), (.064, .28), (.062, .10), (.050, .0)]; A = []
    for i, a in enumerate(arc): t = max(0, sin(pi * i / n)) ** .7; e = min(1, i / 2.5, (n - i) / 2.5) ** .5 if 0 < i < n else .15; A.append([((.36 + p * (.35 + .65 * e)) * cos(a), (.34 + p * (.35 + .65 * e)) * sin(a), .22 + z * (.72 + .45 * t) * (.85 + .15 * e)) for p, z in prof])
    rings(m, [q[::-1] for q in A]); lathe(m, 0, 0, [(.30, .2), (.34, .215), (.345, .27), (.30, .29)], 36); pillow(m, 0, -.03, .35, .60, .58, .15, seed=4, press=14, band=.7)
    for s in (-1, 1):
        for y in (-.24, .22): tube(leg, [(s * .27, y * 1.15, 0), (s * .20, y * .8, .21)], [.011, .018], 12)
def bed(w=1.6, l=2.0, frame='wood', sheet='sheet', cover='duvet', pillows=2, head=1.05, soft_head=None, throw=None, base=.26, seed=0, deco=(), hang=.28, cover_len=.74):
    """Bed with the head at +y. Mattress top at base + 0.27."""
    top = base + .27; box(frame, 0, 0, .1, w + .06, l + .06, base - .06, .012)
    for s in (-1, 1):
        for y in (-l / 2 + .1, l / 2 - .1): box(frame, s * (w / 2 - .06), y, 0, .06, .06, .12, .004)
    if soft_head:
        k = max(2, round(w / .4)); q = (w + .12) / k
        for i in range(k): cushion(soft_head, -(w + .12) / 2 + q * (i + .5), l / 2 + .075, .12, q - .004, .10, head - .12, .035, .014, 8)
    else: box(frame, 0, l / 2 + .045, .1, w + .08, .035, head - .1, .012)
    cushion(sheet, 0, 0, base + .02, w, l, .25, .05, .004, 8); D = l * cover_len; cy = -l / 2 + D / 2 - .06
    duvet(cover, w + hang * 2, D + .1, top, [((0, 0, (top + .02) / 2), (w - .02, l - .02, top), .045)], (0, cy), seed, .9, 20 if w < 1.2 else 18)
    if cover_len < .9: pillow(cover, 0, cy + D / 2 - .10, top + .065, w + .10, .34, .075, seed=seed, press=3, band=.5)
    pw = min(.72, w / pillows - .06)
    for i in range(pillows):
        x = (i - (pillows - 1) / 2) * (w / pillows); pillow(sheet, x, l / 2 - .27, top + .10, pw, .46, .17, tilt=20, turn=RND.uniform(-3, 3), seed=i + seed)
        if deco: pillow(deco[i % len(deco)], x * .94, l / 2 - .50, top + .19, min(.5, pw * .8), .44, .15, tilt=56, turn=RND.uniform(-5, 5), seed=i + 1 + seed, press=11)
    if throw: duvet(throw, .78, w + .62, top + .13, [((0, 0, (top + .11) / 2), (w + .10, l + .06, top + .10), .07)], (0, -l / 2 + .48), seed + 5, 0, 26, 45, .006, .03, .08, turn=90)
def dining_chair(m='wood', seat='sofa2'):
    """Wooden chair with a bent back rail and a padded seat."""
    for s in (-1, 1): tube(m, [(s * .215, -.215, 0), (s * .19, -.19, .44)], [.012, .018], 12); tube(m, smooth_path([(s * .215, .235, 0), (s * .19, .20, .44), (s * .20, .225, .62), (s * .205, .265, .79)], 5), [.012 + .006 * min(1, i / 5) for i in range(16)], 12); box(m, s * .185, 0, .395, .022, .38, .042, .006)
    for y in (-.185, .19): box(m, 0, y, .395, .36, .022, .042, .006)
    pillow(seat, 0, 0, .462, .44, .43, .06, seed=2, press=16, band=.8); P = [(-.215 + .43 * i / 14, .265 + .055 * (1 - (2 * i / 14 - 1) ** 2), .73) for i in range(15)]; rings(m, [[(x, y + a, z + b) for a, b in ((-.011, -.04), (.011, -.04), (.013, .0), (.011, .045), (-.011, .045), (-.013, 0))][::-1] for x, y, z in P])
def stool(m='black', seat='sofa2', h=.66):
    for a in range(4): t = pi / 4 + a * pi / 2; tube(m, [(.20 * cos(t), .20 * sin(t), 0), (.13 * cos(t), .13 * sin(t), h - .03)], .010, 10)
    tube(m, [(.175 * cos(i / 32 * 2 * pi), .175 * sin(i / 32 * 2 * pi), .22) for i in range(32)], .007, 8, closed=True); lathe(m, 0, 0, [(.17, h - .035), (.17, h - .015)], 32); lathe(seat, 0, 0, [(.170, 0), (.186, .012), (.190, .03), (.178, .052), (.13, .064), (0, .068)], 36, h - .015)
def round_table(r=.4, h=.74, top='wood', leg='wood', t=.024, foot=True):
    slab(top, [(r * cos(a), r * sin(a)) for a in [i / 72 * 2 * pi for i in range(72)]], h - t, t, .007, 3)
    if foot: lathe(leg, 0, 0, [(r * .55, 0), (r * .56, .008), (r * .5, .016), (.05, .03), (.032, .08), (.028, h * .5), (.034, h - .08), (.09, h - t)], 40)
    else: [tube(leg, [(r * .86 * cos(a), r * .86 * sin(a), 0), (r * .55 * cos(a), r * .55 * sin(a), h - t)], [.012, .019], 12) for a in (pi / 4 + i * pi / 2 for i in range(4))]
def table(w=1.8, d=.9, h=.75, top='wood', leg='wood', t=.034, r=.05, style='post'):
    slab(top, round_rect(0, 0, w, d, r), h - t, t, .006, 3)
    if style == 'post':
        for sx in (-1, 1):
            for sy in (-1, 1): lathe(leg, sx * (w / 2 - .1), sy * (d / 2 - .1), [(.022, 0), (.034, h - t)], 20)
        for sy in (-1, 1): box(leg, 0, sy * (d / 2 - .1), h - t - .06, w - .25, .02, .06, .003)
    elif style == 'blade': [box(leg, sx * (w / 2 - .32), 0, 0, .09, d * .62, h - t, .03, 4) for sx in (-1, 1)]
    else: [box(leg, sx * (w / 2 - .025), sy * (d / 2 - .025), 0, .025, .025, h - t, .002) for sx in (-1, 1) for sy in (-1, 1)]
def drawers(w=.45, d=.38, h=.48, n=2, m='wood', legs=.12, knob='brass'):
    """Bedside table or chest."""
    box(m, 0, 0, legs, w, d, h - legs, .006); q = (h - legs - .03) / n
    for i in range(n): box(m, 0, -d / 2 - .004, legs + .014 + i * q, w - .03, .018, q - .006, .004); lathe_y(knob, 0, -d / 2 - .013, legs + .014 + (i + .5) * q, [(.0, 0), (.006, 0), (.006, -.012), (.013, -.018), (.012, -.026), (0, -.028)])
    for s in (-1, 1):
        for y in (-1, 1): lathe(m, s * (w / 2 - .05), y * (d / 2 - .05), [(.010, 0), (.016, legs)], 14)
def wardrobe(w=1.8, h=2.4, d=.6, n=3, m='wood', handle='black'):
    """Tall doors."""
    box(m, 0, .012, 0, w, d - .024, h, .002); q = w / n; box('dark', 0, -d / 2 + .02, 0, w - .01, .03, .07, .002)
    for i in range(n): x = -w / 2 + q * (i + .5); box(m, x, -d / 2 + .002, .075, q - .004, .022, h - .085, .003, grain='z'); s = 1 if i % 2 == 0 else -1; box(handle, x + s * (q / 2 - .035), -d / 2 - .020, 1.0, .010, .022, .36, .003)
def console(w=1.8, h=.42, d=.38, m='wood', leg='black'):
    """Low board with ribbed fronts."""
    box(m, 0, 0, .14, w, d, h - .14, .006); n = max(2, round(w / .6)); q = (w - .03) / n
    for i in range(n): x = -w / 2 + .015 + q * (i + .5); [box(m, x - q / 2 + .012 + (k + .4) * (q - .008) / 14, -d / 2 - .003, .155, (q - .012) / 14 - .006, .014, h - .17, .003, 1, grain='z') for k in range(14)]
    for s in (-1, 1): box(leg, s * (w / 2 - .16), 0, 0, .02, d - .08, .14, .003)
def tv(w=1.24, z=0, stand=True, screen='screen_tv'):
    h = w * .5625; screen in MATS or mat(screen, 0x0b0c0f)
    box('dark', 0, 0, z, w, .028, h + .012, .004); slab_front(screen, 0, -.0146, z + .010, w - .012, h - .004)
    if stand: [tube('dark', smooth_path([(s * w * .32, -.11, z - .055), (s * w * .32, 0, z + .005), (s * w * .32, .11, z - .055)], 4), .007, 8) for s in (-1, 1)]
def throw(m, P, w, turn=0, seed=0, fold=.012):
    """Blanket laid over furniture along the way P of (y, z), seen from the side. It hangs in soft folds where it falls."""
    Q = [Vector(p) for p in smooth_path([(0, *p) for p in P], 7)]; L = [0]; r = random.Random(seed); a = [(r.uniform(.8, 2.6), r.uniform(0, 6), r.uniform(.4, 1)) for _ in range(5)]
    for i in range(1, len(Q)): L.append(L[-1] + (Q[i] - Q[i - 1]).length)
    def f(u, v):
        t = v * L[-1]; i = min(max(1, next((k for k, l in enumerate(L) if l >= t), len(L) - 1)), len(L) - 1); g = (t - L[i - 1]) / (L[i] - L[i - 1]); p = Q[i - 1].lerp(Q[i], g); d = (Q[i] - Q[i - 1]).normalized(); n = Vector((0, d.z, -d.y)); n = n if n.z > 0 or (abs(n.z) < .3 and n.y < 0) else -n
        steep = abs(d.z); k = fold * (.35 + 1.5 * steep); h = sum(c * sin(2 * pi * q * (u - .5) * 3.1 + o + v * 2.2) for q, o, c in a) / 2.2; x = (u - .5) * w * (1 - .05 * steep) + .012 * sin(v * 9 + seed) + (v - .5) * math.tan(math.radians(turn)) * L[-1]
        return (x, p.y + n.y * (.012 + k * (.8 + h)), p.z + n.z * (.012 + k * (.8 + h)))
    sheet(m, f, 48, 56, (w, L[-1]))
def rug(w=2.4, d=1.6, m='rug', edge=None, r=.02):
    slab(m, round_rect(0, 0, w, d, r), .001, .014, .005, 2); edge and [box(edge, 0, s * (d / 2 - .012), .0005, w, .028, .0165, .005) for s in (-1, 1)]


# ---- lamps -------------------------------------------------------------------------------------------------------------
def glow(name='emit_night_lamp', col=0xffcf94, power=3.2): return name if name in MATS else mat(name, col, power=power)
def shade_lamp(x, y, z, r, h, watt=26, cloth='shade', top=.8):
    """Lamp shade with light inside. A second skin glows in the evening."""
    cloth in MATS or paint(cloth, 0xe9dcc4, .9, set='linen', two=True); g = glow('emit_night_shade', 0xffc684, 1.25)
    for m, k in ((cloth, 1), (g, 1.004)): sheet(m, lambda u, v: (x + r * k * (1 + (top - 1) * v) * cos(u * 2 * pi), y + r * k * (1 + (top - 1) * v) * sin(u * 2 * pi), z + v * h), 48, 1, (r * 6, h))
    for v in (0, 1): q = r * (1 + (top - 1) * v); tube(cloth, [(x + q * cos(i / 40 * 2 * pi), y + q * sin(i / 40 * 2 * pi), z + v * h) for i in range(40)], .003, 6, closed=True)
    bulb(x, y, z + h * .55, watt, min(r, h) * .4)
def floor_lamp(h=1.55, m='black'): cyl(m, 0, 0, 0, .14, .018, 40); tube(m, [(0, 0, .015), (0, 0, h - .28)], .009, 12); shade_lamp(0, 0, h - .30, .20, .28, 34)
def table_lamp(h=.44, m='ceramic'): lathe(m, 0, 0, [(.05, 0), (.075, .02), (.092, .08), (.085, .14), (.045, .20), (.016, .225), (.014, h - .16)], 40); shade_lamp(0, 0, h - .19, .135, .19, 14)
def pendant(x, y, z, top, r=.2, m='black', watt=30, kind='dome'):
    """Hangs from `top`, lower edge at z."""
    tube('rubber', [(x, y, z + r * .9), (x, y, top)], .0028, 6); lathe('white', x, y, [(.05, top - .022), (.05, top)], 24)
    if kind == 'dome':
        g = glow('emit_night_bulb', 0xffd9a0, 9.); lathe(m, x, y, [(r, 0), (r * .985, r * .22), (r * .85, r * .52), (r * .55, r * .78), (.03, r * .92), (.022, r)], 48, z); lathe('white', x, y, [(.02, r * .88), (r * .54, r * .75), (r * .835, r * .5), (r * .97, r * .2), (r * .985, .001)], 48, z)
        lathe(g, x, y, [(0, r * .24), (.028, r * .28), (.034, r * .4), (.02, r * .6)], 20, z); spot((x, y, z + r * .3), (x, y, 0), watt, 118, (1, .78, .5), .035, 'night')
    else:
        g = glow('emit_night_globe', 0xffdcae, 2.4); 'globe' in MATS or paint('globe', 0xf6efe2, .2)
        for q, k in (('globe', r), (g, r * 1.003)): lathe(q, x, y, [(max(1e-5, k * sin(t)), r - k * cos(t)) for t in [i / 14 * pi for i in range(15)]], 32, z)
        bulb(x, y, z + r, watt, r * .5, (1, .78, .5))


# ---- kitchen --------------------------------------------------------------------------------------------------------------
def base_units(W, d=.6, h=.88, m='kitchen', top='counter', plan=(.6,), handle='steel', over=.02, sink=None, hob=None, oven=None, t=.03, gas=False):
    """Run of base units along x from 0 to W, back at y = 0, front at -d. sink, hob, oven = middle along x."""
    box('dark', W / 2, -d / 2 + .02, 0, W - .01, d - .08, .1, .002); box(m, W / 2, -d / 2 + .012, .1, W - .002, d - .03, h - .1 - t - (.2 if sink else 0), .001); x = 0; k = 0
    if sink: [box(m, (a + b) / 2, -d / 2 + .012, h - t - .21, b - a, d - .03, .21, .001) for a, b in ((.001, sink - .26), (sink + .26, W - .001)) if b > a]
    while x < W - .05:
        w = min(plan[k % len(plan)], W - x); k += 1; c = x + w / 2
        if oven is not None and abs(c - oven) < w / 2: oven_front(c, -d, .2, w, handle); box(m, c, -d + .008, .105, w - .004, .02, .088, .002, grain='x')
        elif w < .5 or k % 3 == 0:
            for a, b in ((.105, .30), (.41, .22), (.635, h - t - .64)): box(m, c, -d + .008, a, w - .004, .02, b - .004, .002, grain='x'); pull(handle, c, -d - .002, a + b - .035, min(.22, w * .5))
        else: n = 2 if w > .65 else 1; [(box(m, x + w / n * (i + .5), -d + .008, .105, w / n - .004, .02, h - t - .111, .002, grain='z'), pull(handle, x + w / n * (i + .5) + (w / n / 2 - .05) * (1 if i == 0 else -1), -d - .002, h - t - .22, .16, True)) for i in range(n)]
        x += w
    if sink is None: box(top, W / 2, -d / 2 - over / 2, h - t, W + 2 * over, d + over, t, .003)
    else:
        a, b, y0, y1 = sink - .25, sink + .25, -d + .09, -.13
        for u0, u1, v0, v1 in ((-over, a, -d - over, 0), (b, W + over, -d - over, 0), (a, b, -d - over, y0), (a, b, y1, 0)): box(top, (u0 + u1) / 2, (v0 + v1) / 2, h - t, u1 - u0, v1 - v0, t, 0)
        sink_(sink, (y0 + y1) / 2, h - .002, .5, y1 - y0)
    if hob is not None: hob_(hob, -d / 2 - .01, h, gas=gas)
def pull(m, x, y, z, L, up=False):
    e = (lambda s: (x, y, z + s * L / 2)) if up else (lambda s: (x + s * L / 2, y, z)); a, b = e(-1), e(1); q = .026; tube(m, path([a, (a[0], y - q, a[2]), (b[0], y - q, b[2]), b], .008, 4), .0048, 8)
def sink_(x, y, z, w, d, m='steel'):
    R = lambda w_, d_, r, z_: [(px, py, z_) for px, py in round_rect(x, y, w_, d_, r, 5)]; rings(m, [R(w + .03, d + .03, .03, z + .002), R(w + .03, d + .03, .03, z + .004), R(w, d, .035, z + .003), R(w - .012, d - .012, .04, z - .02), R(w - .03, d - .03, .045, z - .16), R(w - .09, d - .09, .05, z - .175), R(.08, .08, .04, z - .180)], caps=(False, False)); lathe('chrome', x, y, [(.045, z - .179), (.040, z - .176), (.03, z - .183), (0, z - .184)], 24)
    ty = y + d / 2 + .045; lathe('chrome', x, ty, [(.026, z), (.026, z + .006), (.018, z + .012), (.017, z + .10)], 24); tube('chrome', smooth_path([(x, ty, z + .10), (x, ty, z + .27), (x, ty - .035, z + .335), (x, ty - .10, z + .345), (x, ty - .155, z + .30), (x, ty - .16, z + .25)], 7), .0105, 14); tube('chrome', [(x + .016, ty, z + .07), (x + .06, ty - .008, z + .095)], [.007, .005], 10)
def ring_(m, x, y, z, r, t, n=32, seg=6): return tube(m, [(x + r * cos(i / n * 2 * pi), y + r * sin(i / n * 2 * pi), z) for i in range(n)], t, seg, closed=True)
def hob_(x, y, z, w=.56, d=.48, gas=False):
    slab('steel' if gas else 'dark', round_rect(x, y, w, d, .012), z, .006, .002)
    for sx, sy, r in ((-.14, .1, .09), (.14, .1, .075), (-.14, -.1, .075), (.14, -.1, .09)):
        if gas:
            lathe('black', x + sx, y + sy, [(r * .5, .006), (r * .5, .016), (r * .34, .018), (r * .33, .026), (0, .028)], 28, z); ring_('black', x + sx, y + sy, z + .034, r * 1.02, .0045)
            for a in range(4): t = a * pi / 2; box('black', x + sx + cos(t) * r * .72, y + sy + sin(t) * r * .72, z + .03, r * .62 if a % 2 == 0 else .009, .009 if a % 2 == 0 else r * .62, .008, .002)
        else: ring_('steel', x + sx, y + sy, z + .0062, r, .0006, 40, 4)
    if gas: [lathe('black', x + (i - 1.5) * .06, y - d / 2 + .03, [(.015, .006), (.013, .026), (0, .027)], 18, z) for i in range(4)]
def oven_front(x, y, z, w, handle='steel'):
    """Built-in oven, underside at z."""
    H = .59; box('steel', x, y + .006, z + H - .11, w - .006, .024, .11, .003); box('dark', x, y + .006, z, w - .006, .024, H - .116, .004); slab_front('glass_dark', x, y - .0065, z + .04, w - .09, H - .22); pull(handle, x, y - .006, z + H - .145, w - .16)
    for s in (-.2, .2): lathe_y('steel', x + s, y - .006, z + H - .055, [(0, 0), (.018, 0), (.016, -.02), (0, -.021)])
    'emit_clock' in MATS or mat('emit_clock', 0x9fe0ff, power=.8); box('emit_clock', x, y - .0066, z + H - .066, .07, .001, .018, 0)
def slab_front(m, x, y, z, w, h): return card(m, [(x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h)])
def wall_units(W, z=1.42, h=.72, d=.34, m='kitchen2', n=3, light=True):
    """Wall units along x from 0 to W with light under them."""
    box(m, W / 2, -d / 2 + .01, z, W, d - .02, h, .002); q = W / n
    for i in range(n): box(m, q * (i + .5), -d + .002, z - .012, q - .004, .02, h + .008, .002, grain='z')
    if light: g = glow('emit_night_strip', 0xffdcae, 5.); box(g, W / 2, -.06, z - .006, W - .06, .012, .006, 0); area((W / 2, -.06, z - .012), (W - .06, .02), 60, (1, .82, .6), only='night')
def hood(x, z=1.55, w=.6, top=2.6): box('steel', x, -.24, z, w, .48, .045, .004); box('steel', x, -.14, z + .045, .26, .26, top - z - .045, .003); box('dark', x, -.24, z - .002, w - .08, .4, .003, 0)
def fridge(w=.62, d=.66, h=1.82, m='steel'):
    box('dark', 0, .02, 0, w - .02, d - .06, h - .01, .004); box(m, 0, .025, .04, w, d - .07, h - .05, .012, 3)
    for a, b in ((.045, .60), (.655, h - .67)): box(m, 0, -d / 2 + .025, a, w, .055, b, .014, 3)
    for a, b in ((.33, .27), (.72, .42)): tube('chrome', path([(-w / 2 + .05, -d / 2, a), (-w / 2 + .05, -d / 2 - .035, a), (-w / 2 + .05, -d / 2 - .035, a + b), (-w / 2 + .05, -d / 2, a + b)], .015, 5), .008, 10)
def pan(r=.12, h=.09, m='steel', lid=True):
    lathe(m, 0, 0, [(r * .9, 0), (r, .008), (r, h), (r * 1.03, h + .002), (r * .98, h - .002), (r * .96, .01), (0, .008)], 44); [tube('black', smooth_path([(s * r, -.03, h * .75), (s * (r + .035), -.025, h * .8), (s * (r + .035), .025, h * .8), (s * r, .03, h * .75)], 4), .0055, 8) for s in (-1, 1)]
    if lid: lathe(m, 0, 0, [(r * 1.02, h + .002), (r * .98, h + .008), (r * .5, h + .022), (0, h + .026)], 44); lathe('black', 0, 0, [(.008, h + .025), (.008, h + .036), (.018, h + .042), (.016, h + .052), (0, h + .054)], 20)


# ---- the things that move along ----------------------------------------------------------------------------------------
def suitcase(h=.62, w=.43, d=.25):
    """The suitcase from the airport: a rust red hard shell with stickers. Stands upright, front to -y."""
    R = lambda k, y: [(px, y, pz) for px, pz in round_rect(0, .05 + h / 2, w * k, h * k, .055, 7)]
    for s in (-1, 1):
        L = [R(k, s * y) for k, y in ((.996, .002), (1, .006), (1, .075), (.985, .100), (.94, .118), (.86, .124))]; rings('case', [q[::-1] for q in L] if s > 0 else L, caps=(False, True))
        for i in range(7): box('case', (i - 3) * .048, s * .124, .05 + h * .12, .019, .008, h * .76, .0035, 3)
    tube('dark', [(x, 0, z) for x, _, z in R(1.001, 0)], .0045, 8, closed=True)
    for sx in (-1, 1):
        for sy in (-1, 1): lathe('dark', sx * (w / 2 - .055), sy * .08, [(.022, .028), (.022, .052)], 18); [lathe_x('rubber', sx * (w / 2 - .055) + q * .010, sy * .08, .021, .021, .009) for q in (-1, 1)]
    tube('dark', path([(-.07, 0, .05 + h), (-.07, 0, .08 + h), (.07, 0, .08 + h), (.07, 0, .05 + h)], .02, 5), .0085, 10); tube('steel', path([(-.1, .07, .04 + h), (-.1, .07, .062 + h), (.1, .07, .062 + h), (.1, .07, .04 + h)], .01, 4), .006, 8)
    pic_up('sticker', -.085, -.1295, .05 + h * .56, .12, .12); pic_up('tag', .10, -.1295, .05 + h * .20, .09, .06)
def kettle():
    """The teal kettle: enamel body, brass knob, wooden handle, on its electric foot."""
    lathe('dark', 0, 0, [(.085, 0), (.088, .004), (.086, .018), (.078, .022)], 40); lathe('teal', 0, 0, [(.074, .024), (.082, .028), (.084, .04), (.080, .10), (.066, .16), (.052, .186), (.047, .19)], 48); lathe('steel', 0, 0, [(.083, .036), (.0846, .038), (.0846, .044), (.083, .046)], 48)
    lathe('teal', 0, 0, [(.049, .189), (.047, .196), (.03, .204), (.009, .207)], 40); lathe('brass', 0, 0, [(.006, .206), (.006, .212), (.0125, .218), (.0115, .226), (0, .228)], 20)
    tube('teal', smooth_path([(-.068, 0, .125), (-.098, 0, .150), (-.112, 0, .182), (-.128, 0, .194)], 5), [.018 - .009 * (i / 15) for i in range(16)], 16); tube('dwood', smooth_path([(.06, 0, .172), (.098, 0, .176), (.118, 0, .15), (.116, 0, .10), (.082, 0, .062)], 6), [.008, *[.0105] * 23, .008], 12)
def frame(w=.20, h=.15, cell='family', m='dwood', stand=True, bar=.018):
    """The family picture in a small wooden frame. Lower edge at z = 0."""
    with at(0, 0, 0, 0, (-12 if stand else 0, 'X')):
        for a in (0, h + bar): box(m, 0, 0, a, w + 2 * bar, .016, bar, .003, grain='x')
        for s in (-1, 1): box(m, s * (w + bar) / 2, 0, bar, bar, .016, h, .003, grain='z')
        box('dark', 0, .005, bar, w, .004, h, 0); pic_up(cell, 0, -.001, bar, w, h); slab_front('glass', 0, -.004, bar, w, h)
        if stand: tube(m, [(0, .008, h * .8), (0, .075, .02)], .005, 8)
def art(cell, w, h, m='black', bar=.022, d=.03):
    """Picture on the wall at y = 0, lower edge at z = 0."""
    for a in (0, h - bar): box(m, 0, -d / 2, a, w, d, bar, .002, grain='x')
    for s in (-1, 1): box(m, s * (w - bar) / 2, -d / 2, bar, bar, d, h - 2 * bar, .002, grain='z')
    pic_up(cell, 0, -.012, bar, w - 2 * bar, h - 2 * bar)


# ---- small things -----------------------------------------------------------------------------------------------------------
COL = ['ink0', 'ink1', 'ink2', 'ink3', 'ink4', 'ink5', 'ink6', 'ink7']
def books(w=.3, h=.24, d=.17, seed=0):
    r = random.Random(seed); x = 0; i = 0
    while x < w: t = r.uniform(.014, .036); q = h * r.uniform(.78, 1); e = d * r.uniform(.85, 1); ink(box('print', x + t / 2, -e / 2, 0, t - .001, e, q, .0015, 1), COL[(i * 3 + seed) % 8]); x += t; i += 1
def stack(n=3, seed=0, w=.24, d=.17):
    r = random.Random(seed); z = 0
    for i in range(n):
        t = r.uniform(.016, .034); c = COL[(seed + i * 3) % 8]
        with at(0, 0, z, r.uniform(-9, 9)): ink(box('print', 0, 0, 0, w, d, .002, 0), c); ink(box('print', .002, 0, .002, w - .006, d - .008, t - .004, 0), 'paper'); ink(box('print', 0, 0, t - .002, w, d, .002, 0), c); ink(box('print', -w / 2 + .001, 0, 0, .002, d, t, 0), c)
        z += t
    return z
def mug(m='ceramic', cell=None):
    o = lathe(m, 0, 0, [(.032, 0), (.036, .003), (.038, .01), (.039, .088), (.0385, .091), (.0365, .090), (.0355, .012), (0, .008)], 36); p = tube(m, smooth_path([(.037, 0, .075), (.058, 0, .072), (.064, 0, .05), (.056, 0, .026), (.037, 0, .02)], 5), .0052, 10); cell and (ink(o, cell), ink(p, cell))
def bowl(m='ceramic', r=.15, fruit=True):
    lathe(m, 0, 0, [(r * .4, 0), (r * .42, .006), (r * .7, r * .16), (r * .96, r * .42), (r, r * .48), (r * .975, r * .485), (r * .68, r * .2), (0, r * .1)], 48)
    if fruit:
        for i, (a, q, z) in enumerate(((0, .5, .42), (1.3, .5, .42), (2.6, .5, .42), (3.9, .52, .42), (5.1, .5, .42), (.7, .1, .78))): R = r * .27; ink(lathe('print', r * q * cos(a), r * q * sin(a), [(max(1e-4, R * sin(t)), -R * cos(t) * .94) for t in [k / 12 * pi for k in range(13)]], 20, r * z), 'orange' if i % 2 else 'lime')
def leaf(p, d, L, w, curl=.3, m='leaf', nu=4, nv=7, fold=.18, shape=.55, twist=0.):
    """One leaf from p along d. shape: where it is widest."""
    d = Vector(d).normalized(); s = d.cross(Vector((0, 0, 1))); s = s.normalized() if s.length > .05 else Vector((1, 0, 0)); u = s.cross(d); p = Vector(p)
    def f(a, t): k = (t / shape if t < shape else (1 - t) / (1 - shape)); wide = w * max(0, sin(min(1, k) * pi / 2)) ** .8; q = (a - .5) * 2; tw = twist * t; S = s * cos(tw) + u * sin(tw); return p + d * (L * t * (1 - .12 * curl * t)) - Vector((0, 0, 1)) * (L * curl * t * t) + S * (q * wide * .5) + u * (abs(q) * wide * fold)
    return sheet(m, f, nu, nv, (w, L))
def vase(m='ceramic', h=.28, r=.07, twigs=7, seed=0):
    lathe(m, 0, 0, [(r * .6, 0), (r * .7, .006), (r, h * .34), (r * .9, h * .62), (r * .42, h * .86), (r * .4, h * .95), (r * .5, h), (r * .44, h - .004), (r * .32, h * .84), (r * .7, h * .5), (0, h * .1)], 44); q = random.Random(seed)
    for _ in range(twigs):
        a = q.uniform(0, 6.3); s = q.uniform(.3, 1); H = h * q.uniform(2.0, 2.7); P = smooth_path([(0, 0, h * .5), (r * .25 * cos(a), r * .25 * sin(a), h), (.10 * s * cos(a), .10 * s * sin(a), h + (H - h) * .5), (.20 * s * cos(a + .3), .20 * s * sin(a + .3), H)], 6); tube('soil', P, [.0024 - .0014 * i / len(P) for i in range(len(P))], 5)
        for k in range(9, len(P)):
            for e in (-1, 1): leaf(P[k], (cos(a + e * 1.4), sin(a + e * 1.4), .55), .055 * q.uniform(.7, 1.1), .024, curl=.1, nu=2, nv=4)
def pot(r=.15, h=.28, m='ceramic', taper=.8): lathe(m, 0, 0, [(r * taper * .95, 0), (r * taper, .008), (r * .99, h - .01), (r, h), (r * .93, h), (r * .92, h - .03)], 44); lathe('soil', 0, 0, [(r * .925, h - .03), (r * .5, h - .022), (0, h - .02)], 28)
def rubber_plant(h=1.5, seed=0, potr=.17, m='ceramic'):
    pot(potr, potr * 1.8, m); q = random.Random(seed); z0 = potr * 1.7
    for s in range(3):
        a = s * 2.1 + q.random(); H = h * (1 - .2 * s) - z0; P = smooth_path([(.03 * cos(a), .03 * sin(a), z0), (.07 * cos(a), .07 * sin(a), z0 + H * .5), (.13 * cos(a), .13 * sin(a), z0 + H)], 10); tube('soil', P, .009, 8)
        for i in range(5, len(P)): b = i * 2.4 + s; leaf(P[i], (cos(b), sin(b), .55 + .5 * i / len(P)), q.uniform(.20, .28), q.uniform(.10, .13), curl=q.uniform(.2, .45), fold=.12, shape=.5)
def snake_plant(h=.6, seed=0, n=11, potr=.12, m='ceramic'):
    pot(potr, potr * 1.6, m, .9); q = random.Random(seed)
    for i in range(n): a = i * 2.4; r = potr * .6 * (i / n) ** .5; leaf((r * cos(a), r * sin(a), potr * 1.45), (cos(a) * .16, sin(a) * .16, 1), h * q.uniform(.6, 1), q.uniform(.05, .07), curl=.02, fold=.10, shape=.42, nv=9, twist=q.uniform(-.7, .7))
def palm(h=2.0, seed=0, n=12, potr=.2, m='ceramic'):
    """Kentia palm for a corner."""
    pot(potr, potr * 1.7, m); q = random.Random(seed); z0 = potr * 1.6
    for i in range(n):
        a = i * 2.4 + q.uniform(-.2, .2); up = q.uniform(.65, 1); R = q.uniform(.45, .8) * h / 2; H = (h - z0) * up; P = smooth_path([(.03 * cos(a), .03 * sin(a), z0), (R * .18 * cos(a), R * .18 * sin(a), z0 + H * .55), (R * .55 * cos(a), R * .55 * sin(a), z0 + H * .97), (R * cos(a), R * sin(a), z0 + H * .86)], 9); N = len(P); tube('leaf', P, [.007 - .005 * k / N for k in range(N)], 6)
        for k in range(9, N):
            t = (k - 9) / (N - 10); d = (Vector(P[min(k + 1, N - 1)]) - Vector(P[k - 1])).normalized(); s = d.cross(Vector((0, 0, 1))).normalized()
            for e in (-1, 1): leaf(P[k], s * e + d * (.6 + .5 * t) + Vector((0, 0, .15)), (.30 - .16 * abs(t - .35)) * h / 2, .024, curl=.35, nu=2, nv=5, fold=.2, shape=.4)
def shirt(m, w=.44, L=.72, sleeve=.24, seed=0, trousers=False):
    """A shirt on its hanger, hook at 0 0 0, the cloth lies along y, the rail along x."""
    q = random.Random(seed); ph = [q.uniform(0, 6.3) for _ in range(6)]; tube('steel', smooth_path([(0, 0, -.06), (0, 0, 0), (0, .018, .02), (0, .0, .04), (0, -.012, .03)], 4), .0017, 6); tube('dwood', smooth_path([(0, -w * .46, -.115), (0, -w * .2, -.075), (0, 0, -.055), (0, w * .2, -.075), (0, w * .46, -.115)], 4), .006, 8); N = 36; R = []
    if trousers: return rings(m, [[((.014 + .012 * abs(sin(j / N * 4 * pi + ph[0]))) * cos(2 * pi * j / N) * (1 + .3 * t), .11 * (1 + .05 * sin(5 * t + ph[1])) * sin(2 * pi * j / N), -.09 - t * L) for j in range(N)] for t in [k / 10 for k in range(10, -1, -1)]])
    for i in range(17):
        t = i / 16; z = -.062 - .085 * min(1, t * 6) ** 1.6 - max(0, t - 1 / 6) * L; half = w * .5 * min(1, .16 + (t * 6) ** .9 * .84); dep = .016 + .030 * min(1, t * 5) + .010 * t; ring = []
        for j in range(N): a = 2 * pi * j / N; f = 1 + t * (.35 * sin(a * 4 + ph[0]) + .25 * sin(a * 7 + ph[1] + t * 1.5)); ring.append((dep * cos(a) * f + .010 * t * sin(ph[2] + t * 3), half * sin(a) * (1 - .06 * t + .02 * sin(ph[3] + 5 * t)), z + (.008 * sin(a * 3 + ph[4]) if i == 16 else 0)))
        R.append(ring)
    rings(m, R[::-1], caps=(False, False))
    for s in (-1, 1): P = smooth_path([(0, s * w * .46, -.14), (.006 * s, s * w * .545, -.22), (.012, s * w * .56, -.22 - sleeve * .5), (.008, s * w * .55, -.20 - sleeve)], 5); tube(m, P, [.052 - .008 * k / len(P) for k in range(len(P))], 16, .55)
    tube(m, [(.036 * cos(a), .062 * sin(a), -.058 - .012 * cos(a)) for a in [k / 20 * 2 * pi for k in range(20)]], .011, 8, .6, True)
def shoes(m='dark', sole='white', L=.28):
    for s in (-1, 1):
        S = [(-L / 2 + t * L, .038 + .010 * sin(pi * min(1, t * 1.15)) - .032 * max(0, t - .8)) for t in [i / 16 for i in range(17)]]; O = [(s * .055 + e * w * min(1, 3 * min((k + .4) / 16, (16.4 - k) / 16)) ** .5, y) for e, Q in ((1, list(enumerate(S))), (-1, list(enumerate(S))[::-1])) for k, (y, w) in Q]; slab(sole, O, 0, .024, .005, 2); R = []
        for h, k, a, b in ((.022, .97, 0, 1), (.045, .97, .02, .97), (.066, .88, .10, 1), (.082, .74, .28, 1.01), (.094, .62, .42, 1.0)): R.append([(s * .055 + (x - s * .055) * k, -L / 2 + L * (a + (b - a) * ((y + L / 2) / L)), h) for x, y in O])
        rings(m, R, caps=(False, False)); rings('dark', [R[-1], [(x + (s * .055 - x) * .15, y, z - .02) for x, y, z in R[-1]]], caps=(False, True))
def fan(h=1.12, turn=25):
    """Standing fan with a wire cage."""
    lathe('white', 0, 0, [(.19, 0), (.195, .008), (.18, .022), (.06, .035), (.022, .05)], 48); tube('white', [(0, 0, .04), (0, 0, h - .1)], .0125, 14); lathe('white', 0, 0, [(.02, h - .34), (.026, h - .33), (.026, h - .28), (.018, h - .27)], 20)
    with at(0, 0, h, turn, (8, 'X')):
        lathe_y('white', 0, .13, 0, [(.0, 0), (.045, 0), (.062, -.02), (.066, -.09), (.05, -.125), (0, -.125)]); R = .20
        for i in range(56): c, s = cos(i / 56 * 2 * pi), sin(i / 56 * 2 * pi); tube('steel', [(.04 * c, -.075, .04 * s), (R * .7 * c, -.068, R * .7 * s), (R * .96 * c, -.035, R * .96 * s), (R * c, 0, R * s), (R * .95 * c, .03, R * .95 * s), (.05 * c, .04, .05 * s)], .0011, 4)
        for r, y in ((R, 0), (R * .55, -.071), (R * .82, -.056)): tube('steel', [(r * cos(i / 48 * 2 * pi), y, r * sin(i / 48 * 2 * pi)) for i in range(48)], .0028 if r == R else .0014, 6, closed=True)
        lathe_y('white', 0, -.07, 0, [(.0, 0), (.042, 0), (.038, -.008), (0, -.01)]); 'blade' in MATS or paint('blade', 0xb9cdd2, .3, two=True)
        for b in range(3): a0 = b * 2 * pi / 3; sheet('blade', lambda u, v: ((.035 + .14 * v) * cos(a0 + (u - .5) * (1.0 + .5 * v)), -.026 + (u - .5) * .035 * (1 - .4 * v), (.035 + .14 * v) * sin(a0 + (u - .5) * (1.0 + .5 * v))), 8, 6, (.1, .1))
def extension(n=4, cord=()):
    """Extension lead with sockets and two plugs."""
    w = .075 * n + .05; box('white', 0, 0, 0, w, .055, .03, .006, 3)
    for i in range(n): x = -w / 2 + .065 + i * .075; [box('dark', x + a, b, .0295, c, d, .001, 0) for a, b, c, d in ((0, .012, .004, .008), (-.011, -.008, .0065, .004), (.011, -.008, .0065, .004))]
    for i in (1, 2): x = -w / 2 + .065 + i * .075; box('dark' if i == 1 else 'white', x, 0, .03, .045, .045, .042, .008, 3)
    if cord: cable('white', cord, .0035)
def laptop(lid=108, m='steel', screen='screen_laptop'):
    slab(m, round_rect(0, 0, .31, .215, .012), .002, .012, .003); box('dark', 0, .018, .0142, .272, .10, .0006, 0)
    for r in range(5): [box('dark', -.126 + c * .0194, .056 - r * .0194, .0144, .0162, .0162, .0016, .0008, 1) for c in range(14)]
    screen in MATS or mat(screen, 0xbfd4dc, power=.55)
    with at(0, .108, .012, 0, (90 - lid, 'X')): box(m, 0, .002, 0, .31, .006, .205, .003); slab_front(screen, 0, -.0014, .010, .292, .184)
def bin_(r=.12, h=.28): lathe('white', 0, 0, [(r * .8, 0), (r * .82, .004), (r, h), (r * .97, h), (r * .8, .02), (0, .018)], 32)


# ---- preview ---------------------------------------------------------------------------------------------------------------
def preview(rid, when='day', shots=None, w=960, h=540, spp=24, exposure=0., world=(0, 0, 0)):
    """Quick path traced pictures from the cameras of the room, with the tiling sets."""
    tex = os.environ.get('HOMES_TEX')
    for n in {o.data.materials[0].name for o in PARTS}:
        m = bpy.data.materials[n]; t = m.node_tree; b = t.nodes['Principled BSDF']; k = m['_kind']
        if k == 'glow':
            dark = ('_day' in n and when != 'day') or ('_night' in n and when != 'night'); b.inputs['Emission Color'].default_value = b.inputs['Base Color'].default_value; b.inputs['Emission Strength'].default_value = 0 if dark else m.get('power', 1); b.inputs['Base Color'].default_value = (0, 0, 0, 1)
            if dark: b.inputs['Alpha'].default_value = 0
            if m.get('pic') and tex and os.path.exists(f"{tex}/{m['pic']}.png"): i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f"{tex}/{m['pic']}.png", check_existing=True); t.links.new(i.outputs['Color'], b.inputs['Emission Color'])
            continue
        s = m.get('set') or m.get('pic'); f = f'{tex}/{s}_albedo.png' if m.get('set') else f'{tex}/{s}.png'
        if not tex or not s or not os.path.exists(f): continue
        u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; q = t.nodes.new('ShaderNodeMapping'); z = 1 / m['size'] if m.get('set') else 1; q.inputs['Scale'].default_value = (z, z, z); t.links.new(u.outputs[0], q.inputs[0]); i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f, check_existing=True); t.links.new(q.outputs[0], i.inputs[0])
        x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; c = b.inputs['Base Color'].default_value; e = m.get('mean', [1, 1, 1]); x.inputs[7].default_value = (*[c[j] / e[j] for j in range(3)], 1); t.links.new(i.outputs['Color'], x.inputs[6]); t.links.new(x.outputs[2], b.inputs['Base Color']); g = f'{tex}/{s}_normal.png'
        if m.get('set') and os.path.exists(g): i2 = t.nodes.new('ShaderNodeTexImage'); i2.image = bpy.data.images.load(g, check_existing=True); i2.image.colorspace_settings.name = 'Non-Color'; t.links.new(q.outputs[0], i2.inputs[0]); nm = t.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'UVMap'; nm.inputs[0].default_value = m.get('bump', 1); t.links.new(i2.outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], b.inputs['Normal'])
    for o in PARTS:
        if o.data.materials[0]['_kind'] == 'glow': o.visible_shadow = o.visible_diffuse = False
        else: o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(38)); a = o.modifiers.new('w', 'WEIGHTED_NORMAL'); a.keep_sharp = True; a.weight = 60
    for o in LIGHTS: o.hide_render = bool(o['only']) and o['only'] != when; o.visible_camera = False
    print('triangles', sum(len(o.data.loops) - 2 * len(o.data.polygons) for o in PARTS), 'parts', len(PARTS), 'materials', len({o.data.materials[0].name for o in PARTS}), flush=True)
    W = SC.world or bpy.data.worlds.new('w'); SC.world = W; W.use_nodes = True; bg = W.node_tree.nodes.get('Background') or W.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (*world, 1); SC.render.engine = 'CYCLES'; c = SC.cycles; c.samples = spp; c.use_denoising = True; c.max_bounces = 7; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6; SC.render.threads_mode = 'FIXED'; SC.render.threads = int(os.environ.get('THREADS', 3)); SC.view_settings.view_transform = 'AgX'; SC.view_settings.exposure = exposure; SC.render.resolution_x, SC.render.resolution_y = w, h
    for e in EMPTIES:
        if not e.name.startswith('cam_') or shots and e.name[4:] not in shots: continue
        d = bpy.data.cameras.new('c'); d.sensor_fit = 'VERTICAL'; d.angle = math.radians(e['fov']); d.clip_start = .02; o = bpy.data.objects.new('c', d); SC.collection.objects.link(o); p = e.matrix_world.translation; o.matrix_world = Matrix.Translation(p) @ (Vector(e['aim']) - p).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); SC.camera = o; SC.render.filepath = f'{OUT}/{rid}_{e.name[4:]}_{when}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print(SC.render.filepath, f'{time.time() - t:.0f}s', flush=True)
