"""Kit for the rooms of the story: shapes with bevels, materials, baked light and export. Rules: docs/ROOMS.md.

A room script builds with the functions below and ends with finish('<id>', ...). Units are metres, z is up, the floor is z = 0.
  OUT = folder for work files, ASSETS = where the results go (public/assets), ROOMS_Q = draft | final (side and samples of the light map).
"""
import bpy, bmesh, json, math, os, subprocess, sys, time
import numpy as np
from contextlib import contextmanager
from mathutils import Matrix, Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
ASSETS = os.environ.get('ASSETS', os.path.join(ROOT, 'public/assets')); OUT = os.environ.get('OUT', '/tmp/rooms'); os.makedirs(OUT, exist_ok=True); DRAFT = os.environ.get('ROOMS_Q', 'draft') == 'draft'
pi = math.pi; F = np.float32
# metres per tile, mean linear colour and mean roughness of the tiling sets, written by art/textures/make_rooms.py
SETS = json.load(open(os.path.join(ROOT, 'art/textures/rooms_sets.json'))) if os.path.exists(os.path.join(ROOT, 'art/textures/rooms_sets.json')) else {}

bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene; MATS = {}; PARTS = []; EMPTIES = []; LIGHTS = []; _M = [Matrix()]; _n = [0]


def lin(h):
    """0xRRGGBB (sRGB) to linear."""
    c = np.array([h >> 16 & 255, h >> 8 & 255, h & 255]) / 255
    return [float(v) for v in np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)]


# ---- materials -------------------------------------------------------------------------------------------------------
def biggest(set):
    """The largest size of this tiling set in the game, some sets need no more than 1024."""
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/rooms'); return next((n for n in (4096, 2048) if os.path.exists(f'{d}/{n}/{set}_albedo.ktx2')), 1024)


def mat(name, col, rough=.5, metal=0., set=None, size=None, bump=1., macro=0., mirror=0, alpha=1., power=1., pic=None, max=None, flat=0, two=False):
    """col = 0xRRGGBB, the mean colour you want to see. set = tiling set, size = metres per tile when it differs from the set.
    Names decide the kind: glass*, emit*, view*, screen* and _day / _night, see docs/ROOMS.md. two = seen from both sides, for leaves and cloth."""
    m = bpy.data.materials.new(name); c = lin(col) if isinstance(col, int) else list(col); m.use_nodes = True; t = m.node_tree; b = t.nodes.get('Principled BSDF') or t.nodes.new('ShaderNodeBsdfPrincipled')
    glow = name.startswith(('emit', 'view', 'screen')); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Alpha'].default_value = alpha
    if name.startswith('glass'): m.surface_render_method = 'BLENDED'
    m.use_backface_culling = not two; p = {}
    if set:
        s = SETS.get(set, dict(size=1, mean=[.5] * 3, rough=.5)); p = dict(set=set, size=size or s['size'], mean=s['mean'], rough=s['rough'], bump=bump, macro=macro)
    if set: n = biggest(set); max = n if not max or n < max else max
    for k, v in dict(mirror=mirror, pic=pic, max=max, flat=flat).items():
        if v: p[k] = v
    if glow: p['power'] = power
    for k, v in p.items(): m[k] = v
    MATS[name] = m; m['_kind'] = 'glow' if glow else 'glass' if name.startswith('glass') else 'solid'; m['_grain'] = 1 if set in ('oak', 'walnut', 'metal_brushed') else 0; return name


# ---- places ----------------------------------------------------------------------------------------------------------
@contextmanager
def at(x=0, y=0, z=0, turn=0, tilt=None):
    """Everything inside is placed from here. turn = degrees around z. tilt = (degrees, axis)."""
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
    if tilt: m = m @ Matrix.Rotation(math.radians(tilt[0]), 4, tilt[1])
    _M.append(_M[-1] @ m)
    try: yield
    finally: _M.pop()


_G = [None]; AIR = {}; PIVOT = {}; MOVES = []


@contextmanager
def moving(name, pivot=(0, 0, 0), air=0.):
    """Everything inside moves as one thing, see swing(). pivot = the point it turns around, in the current place.
    air: things that are hidden at first hang this much higher while light is baked, so they leave no dark spot."""
    AIR[name] = air; PIVOT[name] = _M[-1] @ Vector(pivot); _G[0] = name
    try: yield
    finally: _G[0] = None


_K = [0, 0]


@contextmanager
def gang(axis='x'):
    """Many equal thin things in one row along axis: slats, flutes, blinds, keys. Their light goes side by side into one smooth piece of the light map, not into hundreds of slivers.
    Call cell() before each thing."""
    old = _K[:]; gang.count = getattr(gang, 'count', 0) + 1; _K[:] = [gang.count, 0]
    try: yield
    finally: _K[:] = old


def cell(): _K[1] += 1


def swing(name, clip, keys): MOVES.append((name, clip, keys)); return name


def _add(mesh, m, keep=None, light=1., uv=None):
    if _G[0] and not keep: keep = f'{_G[0]}_{m}'
    o = bpy.data.objects.new(keep or f'p{len(PARTS)}', mesh); SC.collection.objects.link(o); mesh.materials.append(bpy.data.materials[m]); o.matrix_world = _M[-1].copy(); o['keep'] = keep or ''; o['group'] = _G[0] or ''; o['gang'] = _K[0]; o['cell'] = _K[1]; o['light'] = light; PARTS.append(o)
    if uv is not None: l = mesh.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uv, F).ravel())
    return o


def _box_uv(me, grain=None, world=False, off=None):
    """Box projection in metres: every face takes the plane it looks along. v runs along the grain."""
    n = len(me.loops); co = np.empty(len(me.vertices) * 3, F); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi)
    pn = np.empty(len(me.polygons) * 3, F); me.polygons.foreach_get('normal', pn); pn = pn.reshape(-1, 3) @ (np.array(_M[-1].to_3x3(), F).T if world else np.eye(3, dtype=F)); tot = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', tot); ax = np.repeat(np.abs(pn).argmax(1), tot)
    p = co[vi] if not world else (co[vi] @ np.array(_M[-1].to_3x3(), F).T + np.array(_M[-1].translation, F)); g = 'xyz'.index(grain) if grain else -1; uv = np.empty((n, 2), F)
    for a in range(3):
        o = [k for k in range(3) if k != a]; u, v = o
        if g in o: v = g; u = [k for k in o if k != g][0]
        s = ax == a; uv[s, 0] = p[s, u]; uv[s, 1] = p[s, v]
    if off is None and not world: _n[0] += 1; r = np.random.default_rng(_n[0]); off = r.random(2) * 2
    return uv + (np.asarray(off, F) if off is not None else 0)


def _from_bm(bm, m, keep=None, light=1., grain=None, uv='box'):
    me = bpy.data.meshes.new('m'); bm.normal_update(); bm.to_mesh(me); bm.free()
    if grain is None and bpy.data.materials[m]['_grain']:
        d = [max(v.co[k] for v in me.vertices) - min(v.co[k] for v in me.vertices) for k in range(3)]; grain = 'xyz'[int(np.argmax(d))]
    return _add(me, m, keep, light, _box_uv(me, grain, uv == 'world'))


# ---- shapes ----------------------------------------------------------------------------------------------------------
def box(m, x, y, z, w, d, h, r=.004, seg=2, **k):
    """Block with rounded edges. x, y = middle, z = underside, w along x, d along y, h up. r = radius of the edges."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts); bmesh.ops.translate(bm, vec=(x, y, z + h / 2), verts=bm.verts); r = min(r, min(w, d, h) * .49)
    if r > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return _from_bm(bm, m, **k)


def slab(m, pts, z, h, r=.004, seg=2, holes=(), sides=False, **k):
    """Plate with the outline pts [(x, y)...], counter-clockwise. r rounds the upper and lower edge."""
    bm = bmesh.new(); vs = [bm.verts.new((*p, z)) for p in pts]; f = bm.faces.new(vs)
    if f.normal.z > 0 or sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, list(pts[1:]) + [pts[0]])) > 0: f.normal_flip()
    e = bmesh.ops.extrude_face_region(bm, geom=[f]); up = [v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]; bmesh.ops.translate(bm, vec=(0, 0, h), verts=up); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if r > 0: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6], offset=min(r, h * .49), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    return _from_bm(bm, m, **k)


def round_rect(x, y, w, d, r, n=8):
    """Outline of a plate with round corners, for slab()."""
    r = min(r, w / 2 - 1e-4, d / 2 - 1e-4); return [(x + sx * (w / 2 - r) + r * math.cos(a), y + sy * (d / 2 - r) + r * math.sin(a)) for q, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]) for a in [q * pi / 2 + i / n * pi / 2 for i in range(n + 1)]]


def rings(m, R, closed=False, caps=(True, True), uv=None, **k):
    """Skin over rings of points, an array (rings, points, 3). uv in metres along both ways."""
    R = np.asarray(R, F); a, b = R.shape[:2]; V = R.reshape(-1, 3); idx = lambda i, j: (i % a) * b + j % b; fs = []; uvs = []; du = np.linalg.norm(np.diff(np.concatenate([R, R[:, :1]], 1), axis=1), axis=2); U = np.concatenate([np.zeros((a, 1), F), np.cumsum(du, 1)], 1); U = np.repeat(U.max(0)[None], a, 0); dv = np.linalg.norm(np.diff(R, axis=0), axis=2).mean(1); W = np.concatenate([[0], np.cumsum(dv)]); W = np.append(W, W[-1] + .1)
    for i in range(a if closed else a - 1):
        for j in range(b): fs.append((idx(i, j), idx(i, j + 1), idx(i + 1, j + 1), idx(i + 1, j))); uvs += [(U[0, j], W[i]), (U[0, j + 1], W[i]), (U[0, j + 1], W[i + 1]), (U[0, j], W[i + 1])]
    if not closed:
        for on, i, flip in ((caps[0], 0, True), (caps[1], a - 1, False)):
            if on: q = [idx(i, j) for j in range(b)]; q = q[::-1] if flip else q; fs.append(tuple(q)); P = R[i][::-1] if flip else R[i]; c = P - P.mean(0); e = np.linalg.svd(c, full_matrices=False)[2]; uvs += [tuple(v) for v in c @ e[:2].T]
    me = bpy.data.meshes.new('r'); me.from_pydata(V.tolist(), [], fs); me.update(); _n[0] += 1; o = _add(me, m, uv=np.asarray(uvs, F) + np.random.default_rng(_n[0]).random(2) * 2, **k); return o


def lathe(m, x, y, prof, seg=40, z=0, **k):
    """Turned shape: prof = [(radius, height)...] from below to above."""
    a = np.arange(seg) / seg * 2 * pi; return rings(m, [[(x + max(r, 1e-4) * math.cos(t), y + max(r, 1e-4) * math.sin(t), z + h) for t in a] for r, h in prof], caps=(prof[0][0] > 1e-3, prof[-1][0] > 1e-3), **k)


def cyl(m, x, y, z, r, h, seg=32, b=.003, axis='z', r2=None, **k):
    """Cylinder with rounded rims. z = underside, or the middle of the near end when axis is x or y."""
    r2 = r if r2 is None else r2; b = min(b, h * .3, r * .5); prof = [(r - b, 0), (r - b * .3, b * .3), (r, b), (r2, h - b), (r2 - b * .3, h - b * .3), (r2 - b, h)]
    if axis == 'z': return lathe(m, x, y, prof, seg, z, **k)
    T = {'x': lambda p, q, w: (x + w, y + p, z + q), 'y': lambda p, q, w: (x + q, y + w, z + p)}[axis]; a = np.arange(seg) / seg * 2 * pi; return rings(m, [[T(rr * math.cos(t), rr * math.sin(t), h0) for t in a] for rr, h0 in prof], **k)


def path(pts, r=.05, n=6):
    """A line with round corners of radius r."""
    P = [Vector(p) for p in pts]; out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        u, v = (a - b), (c - b); d = min(r, u.length * .48, v.length * .48); p, q = b + u.normalized() * d, b + v.normalized() * d; out += [(1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q for t in [i / n for i in range(n + 1)]]
    return [tuple(p) for p in out + [P[-1]]]


def tube(m, pts, r=.012, seg=14, flat=1., closed=False, **k):
    """Pipe or cable along pts. flat < 1 presses it, r may be a list."""
    P = np.asarray(pts, float); n = len(P); T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); N = np.cross(T[0], up); N /= np.linalg.norm(N); out = []; a = np.arange(seg) / seg * 2 * pi; rr = np.broadcast_to(r, n)
    for i in range(n):
        N = N - T[i] * (N @ T[i]); N /= np.linalg.norm(N); B = np.cross(T[i], N); out.append([P[i] + rr[i] * (math.cos(t) * N + math.sin(t) * B * flat) for t in a])
    return rings(m, out, closed=closed, **k)


def cushion(m, x, y, z, w, d, h, r=.04, puff=.012, n=10, crown=1., **k):
    """Soft block: round edges, and the large faces swell a little."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=n, use_grid_fill=True); H = np.array([w, d, h]) / 2; r = min(r, H.min() * .98)
    for v in bm.verts:
        q = np.array(v.co) * 2; s = np.sign(q) * (1 - (1 - np.abs(q)) ** 1.35); p = s * H; c = np.clip(p, -(H - r), H - r); e = p - c; L = np.linalg.norm(e); L and np.copyto(p, c + e / L * r); f = [(1 - abs(s[1]) ** 3) * (1 - abs(s[2]) ** 3), (1 - abs(s[0]) ** 3) * (1 - abs(s[2]) ** 3), (1 - abs(s[0]) ** 3) * (1 - abs(s[1]) ** 3) * crown]; p = p + np.array([p[i] / H[i] * f[i] * puff for i in range(3)]); v.co = p + np.array([x, y, z + h / 2])
    return _from_bm(bm, m, **k)


def card(m, corners, uv=None, **k):
    """One flat picture or screen. corners: lower left, lower right, upper right, upper left, seen from the front."""
    me = bpy.data.meshes.new('c'); me.from_pydata([tuple(c) for c in corners], [], [(0, 1, 2, 3)]); me.update(); return _add(me, m, uv=uv or [(0, 0), (1, 0), (1, 1), (0, 1)], **k)


def wall(m, a, b, h, holes=(), t=.12, z=0, r=0, uv='world', **k):
    """Wall from a to b (x, y), its front to the left of the way. holes = [(from, to, sill, top)] in metres along the wall."""
    A, B = Vector((*a, 0)), Vector((*b, 0)); L = (B - A).length; cuts = sorted({0., L, *[v for q in holes for v in q[:2]]}); ups = sorted({0., h, *[v for q in holes for v in q[2:]]}); ang = math.degrees(math.atan2(B.y - A.y, B.x - A.x))
    bm = bmesh.new(); solid = lambda u, v: 0 < u < L and 0 < v < h and not any(q[0] < u < q[1] and q[2] < v < q[3] for q in holes); mid = lambda c: [(p + q) / 2 for p, q in zip(c, c[1:])]
    for i, u in enumerate(mid(cuts)):
        for j, v in enumerate(mid(ups)):
            if not solid(u, v): continue
            x0, x1, z0, z1 = cuts[i], cuts[i + 1], z + ups[j], z + ups[j + 1]; q = lambda *p: bm.faces.new([bm.verts.new(c) for c in p]); q((x0, 0, z0), (x0, 0, z1), (x1, 0, z1), (x1, 0, z0)).normal_flip() if False else q((x1, 0, z0), (x0, 0, z0), (x0, 0, z1), (x1, 0, z1)); q((x0, -t, z0), (x1, -t, z0), (x1, -t, z1), (x0, -t, z1))
            for du, dv, c in ((-1, 0, [(x0, 0, z0), (x0, -t, z0), (x0, -t, z1), (x0, 0, z1)]), (1, 0, [(x1, -t, z0), (x1, 0, z0), (x1, 0, z1), (x1, -t, z1)]), (0, -1, [(x0, 0, z0), (x1, 0, z0), (x1, -t, z0), (x0, -t, z0)]), (0, 1, [(x0, -t, z1), (x1, -t, z1), (x1, 0, z1), (x0, 0, z1)])):
                ni, nj = i + du, j + dv
                if not (0 <= ni < len(cuts) - 1 and 0 <= nj < len(ups) - 1) or not solid(mid(cuts)[ni], mid(ups)[nj]): q(*c)
    with at(A.x, A.y, 0, ang): return _from_bm(bm, m, uv=uv, **k)


# ---- light, cameras, people --------------------------------------------------------------------------------------------
def lamp(m, x, y, z, w, d, L, face='z', **k):
    """Glowing field that lights the room. m = material emit*, L = radiance (white paper in the room is about 1). face: 'z' shines down."""
    o = card(m, [(x - w / 2, y + d / 2, z), (x + w / 2, y + d / 2, z), (x + w / 2, y - d / 2, z), (x - w / 2, y - d / 2, z)], **k); area((x, y, z - .004), (w, d), L, lin_of(m)); return o


def lin_of(m): return list(bpy.data.materials[m].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value)[:3]


def area(p, size, L, col=(1, 1, 1), turn=(0, 0, 0), only=None):
    """Light without a visible body. It shines along its -z. L = radiance. only = 'day' or 'night'."""
    d = bpy.data.lights.new('a', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = L * pi * size[0] * size[1]; d.color = col; o = bpy.data.objects.new('a', d); o.matrix_world = _M[-1] @ Matrix.Translation(p) @ (Matrix.Rotation(turn[2], 4, 'Z') @ Matrix.Rotation(turn[1], 4, 'Y') @ Matrix.Rotation(turn[0], 4, 'X')); SC.collection.objects.link(o); o['only'] = only or ''; LIGHTS.append(o); return o


def spot(p, aim, watt, deg=40, col=(1, 1, 1), soft=.03, only=None):
    d = bpy.data.lights.new('s', 'SPOT'); d.energy = watt; d.spot_size = math.radians(deg); d.spot_blend = .6; d.color = col; d.shadow_soft_size = soft; o = bpy.data.objects.new('s', d); w = _M[-1]; a, b = w @ Vector(p), w @ Vector(aim); o.matrix_world = Matrix.Translation(a) @ (b - a).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); SC.collection.objects.link(o); o['only'] = only or ''; LIGHTS.append(o); return o


def sun(direction, L, col=(1, .93, .82), soft=.6, only='day'):
    """direction = from the sun into the room."""
    d = bpy.data.lights.new('sun', 'SUN'); d.energy = L * pi; d.angle = math.radians(soft); d.color = col; o = bpy.data.objects.new('sun', d); o.matrix_world = Vector(direction).to_track_quat('-Z', 'Y').to_matrix().to_4x4(); SC.collection.objects.link(o); o['only'] = only or ''; LIGHTS.append(o); return o


def empty(name, x, y, z, turn=0, **props):
    o = bpy.data.objects.new(name, None); SC.collection.objects.link(o); o.matrix_world = _M[-1] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
    for k, v in props.items(): o[k] = v
    EMPTIES.append(o); return o


def cam(name, eye, aim, fov=48): return empty('cam_' + name, *eye, aim=[float(v) for v in aim], fov=float(fov))
def person(i, x, y, z=0, turn=0, pose='sit', seed=1): return empty(f'extra_{i}', x, y, z, turn, pose=pose, seed=seed)


def hand(step, side, p, fingers, palm, who='hero'):
    """While this step runs, the wrist of a person goes to p. fingers = where they point, palm = where the palm looks, in room directions."""
    return empty(f'hand_{step}_{who}_{side}', *p, step=step, side=side, who=who, fingers=[float(v) for v in fingers], palm=[float(v) for v in palm])


def gaze(step, who, p):
    """While this step runs, a person looks at p, for example into a lens."""
    return empty(f'gaze_{step}_{who}', *p, step=step, who=who)


def go(step, who, x, y, turn, pose='stand'):
    """When this step starts, a person stands or sits here."""
    return empty(f'go_{step}_{who}', x, y, 0, turn, step=step, who=who, pose=pose)


REST = {}


def move(o, clip, keys, loop=False):
    """Animates a part made with keep=. keys = [(second, {location: (x, y, z), rotation_euler: (..)})], both relative to where it stands."""
    base = o.matrix_world.copy(); o.rotation_mode = 'XYZ'; a = bpy.data.actions.new(clip); o.animation_data_create(); o.animation_data.action = a
    for t, k in keys:
        q = base @ Matrix.Translation(k.get('location', (0, 0, 0))) @ (Matrix.Rotation(k.get('rotation_euler', (0, 0, 0))[2], 4, 'Z') @ Matrix.Rotation(k.get('rotation_euler', (0, 0, 0))[1], 4, 'Y') @ Matrix.Rotation(k.get('rotation_euler', (0, 0, 0))[0], 4, 'X')); o.location = q.translation; o.rotation_euler = q.to_euler('XYZ', o.rotation_euler); o.keyframe_insert('location', frame=t * 24); o.keyframe_insert('rotation_euler', frame=t * 24)
    tr = o.animation_data.nla_tracks.new(); tr.name = clip; st = tr.strips.new(clip, 0, a); st.extrapolation = 'NOTHING'; o.animation_data.action = None; o.matrix_world = base; REST[o.name] = base


# ---- finish ------------------------------------------------------------------------------------------------------------
def _only(*obs):
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        if o: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def _join(obs, name):
    """One mesh in world space from several parts, much faster than the operator for hundreds of them."""
    V, L, S, U, SM, LW = [], [], [], [], [], []; off = 0
    for o in obs:
        me = o.data; n = len(me.vertices); co = np.empty(n * 3, F); me.vertices.foreach_get('co', co); M = np.array(o.matrix_world, F); V.append(co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]); l = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', l); L.append(l + off); off += n; t = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', t); S.append(t); u = np.empty(len(me.loops) * 2, F); me.uv_layers['UVMap'].data.foreach_get('uv', u); U.append(u); LW.append(np.full(n, o['light'], F))
    V, L, S = np.concatenate(V), np.concatenate(L), np.concatenate(S); me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(L)); me.loops.foreach_set('vertex_index', L); me.polygons.add(len(S)); me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(S)[:-1]]).astype(np.int32)); me.update(calc_edges=True); me.validate()
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(U)); a = me.attributes.new('lw', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.concatenate(LW)); c, d = _cells(obs); me.attributes.new('cell', 'FLOAT_VECTOR', 'CORNER').data.foreach_set('vector', c.ravel()); me.attributes.new('gang', 'INT', 'FACE').data.foreach_set('value', d); me.materials.append(obs[0].data.materials[0]); o = bpy.data.objects.new(name, me); SC.collection.objects.link(o); return o


def _cells(obs):
    """For each loop of these parts (x, y inside the cell, cell) and for each face the piece of the light map: gang * 6 + side it looks to, 0 = own place."""
    C, D = [], []
    for o in obs:
        me = o.data; nl, nf = len(me.loops), len(me.polygons)
        if not o['gang']: C.append(np.zeros((nl, 3), F)); D.append(np.zeros(nf, np.int32)); continue
        co = np.empty(len(me.vertices) * 3, F); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); pn = np.empty(nf * 3, F); me.polygons.foreach_get('normal', pn); pn = pn.reshape(-1, 3); tot = np.empty(nf, np.int32); me.polygons.foreach_get('loop_total', tot); a = np.abs(pn).argmax(1); side = a * 2 + (pn[np.arange(nf), a] > 0); lo, e = co.min(0), np.ptp(co, axis=0) + 1e-9; q = ((co - lo) / e)[vi]; la = np.repeat(a, tot); c = np.empty((nl, 3), F); c[:, 2] = o['cell']
        for k in range(3): u, v = [j for j in range(3) if j != k]; u, v = (u, v) if e[u] <= e[v] else (v, u); m = la == k; c[m, 0] = q[m, u]; c[m, 1] = q[m, v]
        C.append(c); D.append((o['gang'] * 6 + side).astype(np.int32))
    return np.concatenate(C), np.concatenate(D)


def _smooth(o, angle=38):
    me = o.data; me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=math.radians(angle)); w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60; _only(o); bpy.ops.object.modifier_apply(modifier='w')


def _pull(img, m):
    """Fills the empty places of a light map from coarser and coarser means, so nothing foreign and no hard line comes near an island."""
    from scipy import ndimage as nd
    lv = [(img * m[..., None], m.astype(F))]
    while lv[-1][1].shape[0] > 4:
        c, w = lv[-1]; h = c.shape[0] // 2; C = c.reshape(h, 2, h, 2, 3).sum((1, 3)); W = w.reshape(h, 2, h, 2).sum((1, 3)); lv.append((C / np.maximum(W, 1e-9)[..., None], (W > 0).astype(F)))
    up = lv[-1][0]
    for c, w in lv[-2::-1]: up = np.where(w[..., None] > 0, c, nd.uniform_filter(up.repeat(2, 0).repeat(2, 1), (3, 3, 1)))
    return np.ascontiguousarray(up.astype(F))


def _even(a, m, R=4, near=2.4, tone=.26):
    """Takes ripples out of dark places. Weights go by relative brightness, so edges and contact shadows stay."""
    g = np.log(a.mean(-1) + .004).astype(F); out = np.zeros_like(a); W = np.zeros_like(g); mf = m.astype(F); h, w = g.shape
    for y in range(-R, R + 1):
        for x in range(-R, R + 1):
            if x * x + y * y > R * R + 1: continue
            s = (slice(max(0, -y), min(h, h - y)), slice(max(0, -x), min(w, w - x))); t = (slice(max(0, y), min(h, h + y)), slice(max(0, x), min(w, w + x)))
            k = math.exp(-(x * x + y * y) / (2 * near * near)) * np.exp(-((g[t] - g[s]) / tone) ** 2 / 2) * mf[t]; out[s] += a[t] * k[..., None]; W[s] += k
    return np.where((W > 0)[..., None], out / np.maximum(W, 1e-9)[..., None], a).astype(F)


def _denoise(img, mask):
    img = _pull(img.astype(F), mask)
    try:
        import pyoidn as oidn
        d = oidn.Device(); d.commit(); f = oidn.Filter(d, oidn.OIDN_FILTER_TYPE_RT_LIGHTMAP); out = np.zeros_like(img); f.set_image(oidn.OIDN_IMAGE_COLOR, img, oidn.OIDN_FORMAT_FLOAT3); f.set_image(oidn.OIDN_IMAGE_OUTPUT, out, oidn.OIDN_FORMAT_FLOAT3); f.commit(); f.execute(); assert out.any(), 'the noise filter gave nothing'
        return _pull(_even(_even(np.maximum(out, 0), mask), mask), mask)
    except ImportError:
        if not DRAFT: raise
        print('no pyoidn (it needs cffi), THE LIGHT MAP KEEPS ITS NOISE'); return img


def light_map(rid, when, px, range):
    """Raw light (side, side, 4) to the pictures of the game. relight() starts here again without a new bake."""
    from PIL import Image
    side = px.shape[0]; a = _denoise(px[..., :3], px[..., 3] > .5); x = np.clip(a / range, 0, 1); x = np.where(x < .0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); noise = np.random.default_rng(1)
    for n in [n for n in (4096, 2048, 1024) if n <= side]:
        d = f'{ASSETS}/rooms/{n}'; os.makedirs(d, exist_ok=True); y = x if n == side else np.stack([np.asarray(Image.fromarray(x[..., k].astype(F), 'F').resize((n, n), Image.BOX if n < side else Image.BICUBIC)) for k in (0, 1, 2)], -1); Image.fromarray((np.clip(y + (noise.random(y.shape) - .5) / 400, 0, 1) * 255 + .5).astype('uint8')).save(f'{d}/{rid}_{when}.webp', quality=93 if n > 1024 else 88, method=6)
    return a


def relight(rid, range, *when): [light_map(rid, w, np.load(f'{OUT}/{rid}_{w}_raw.npy').astype(F), range) for w in when or ('day',)]

def _faces(obs):
    """All triangles of these objects in the room: corners (n, 3, 3), normals, object and polygon of each."""
    T, O, P = [], [], []
    for i, o in enumerate(obs):
        me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); v = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', v); p = np.empty(n, np.int32); me.loop_triangles.foreach_get('polygon_index', p); co = np.empty(len(me.vertices) * 3, F); me.vertices.foreach_get('co', co); M = np.array(o.matrix_world, F); T.append((co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])[v].reshape(-1, 3, 3)); O.append(np.full(n, i)); P.append(p)
    return np.concatenate(T), np.concatenate(O), np.concatenate(P)


def _cull(obs, box, eyes):
    """Takes away faces that nobody in the room can see: undersides, backs of walls, what stands in a box. Returns for each object the distance to the nearest camera that sees each face, 1e9 = none."""
    from mathutils.bvhtree import BVHTree
    T, O, P = _faces(obs); c = T.mean(1); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); area = np.linalg.norm(N, axis=1); N /= area[:, None] + 1e-12; tree = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist()); g = np.random.default_rng(4); b = np.array(box, float); air = []
    while len(air) < 70:
        p = b[:3] + (b[3:] - b[:3]) * g.random(3); p[2] = b[2] + (b[5] - b[2]) * g.random() ** 1.5
        if tree.find_nearest(Vector(p))[3] > .06: air.append(p)
    see = np.full(len(T), 1e9); seen = np.zeros(len(T), bool); W = [(1 / 3,) * 3, (.9, .05, .05), (.05, .9, .05), (.05, .05, .9)]; more = [(.5, .45, .05), (.05, .5, .45), (.45, .05, .5), (.7, .15, .15), (.15, .7, .15), (.15, .15, .7)]
    def look(p, idx, cam):
        d = p - c[idx]; ok = idx[(d * N[idx]).sum(1) > -.02 - np.sqrt(area[idx])]; q = Vector(p)
        for i in ok:
            for w in W + (more if area[i] > .05 else []):
                a = Vector((w[0] * T[i, 0] + w[1] * T[i, 1] + w[2] * T[i, 2]).tolist()); v = q - a; L = v.length
                if v.dot(Vector(N[i].tolist())) <= 0: continue
                if tree.ray_cast(a + v * (.0015 / L), v / L, L - .002)[0] is None:
                    seen[i] = True
                    if cam: see[i] = min(see[i], L)
                    break
    for e in eyes: look(np.array(e, float), np.arange(len(T)), True)
    for p in air: look(p, np.flatnonzero(~seen), False)
    out = []; gone = 0
    for k, o in enumerate(obs):
        s = O == k; n = len(o.data.polygons); vis = np.zeros(n, bool); np.logical_or.at(vis, P[s], seen[s]); d = np.full(n, 1e9); np.minimum.at(d, P[s], see[s])
        if o.data.materials[0].use_backface_culling and not o.get('keep') and not vis.all():
            bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); dead = [f for f, v in zip(bm.faces, vis) if not v]; gone += len(dead); bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(o.data); bm.free(); o.data.update(); d = d[vis]
        out.append(d)
    return out, gone


def _weights(me, near):
    """Light weight for each connected piece: more texels close to a camera, few where no camera looks."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = len(me.vertices); e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); k, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False); t = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', t); v = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', v); d = np.full(k, 1e9); np.minimum.at(d, lab[v[t]], near)
    co = np.empty(n * 3, F); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); lo = np.full((k, 3), 1e9); hi = -lo; np.minimum.at(lo, lab, co); np.maximum.at(hi, lab, co); size = np.linalg.norm(hi - lo, axis=1)
    return (np.where(d > 1e8, .22, np.clip(3.2 / np.maximum(d, .1), .5, 1.7)) * np.clip(size / .25, .4, 1) * np.where(size > 3, 1.5, 1))[lab].astype(F)


def _stand_ins(B, obs, near):
    """Hides the faces of all gangs from the unwrap and puts one plain rectangle for each piece in their place. The returned function gives the faces their part of the rectangle."""
    me = B.data; C, D = [], []
    for o in obs:
        nl, nf = len(o.data.loops), len(o.data.polygons)
        if 'gang' in o.data.attributes: c = np.empty(nl * 3, F); o.data.attributes['cell'].data.foreach_get('vector', c); d = np.empty(nf, np.int32); o.data.attributes['gang'].data.foreach_get('value', d)
        else: c = np.zeros(nl * 3, F); d = np.zeros(nf, np.int32)
        C.append(c.reshape(-1, 3)); D.append(d)
    C, D = np.concatenate(C), np.concatenate(D); nf, nl = len(D), len(C); ids = [int(k) for k in np.unique(D) if k]
    if not ids: return lambda uv: None
    tot = np.empty(nf, np.int32); me.polygons.foreach_get('loop_total', tot); L = np.repeat(D, tot); area = np.empty(nf, F); me.polygons.foreach_get('area', area); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, F); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); bm = bmesh.new(); bm.from_mesh(me); rec = {}; slot = {k: n for n, k in enumerate(ids)}
    for k in ids:
        l = L == k; cells = C[l, 2]; lo, n = cells.min(), int(cells.max() - cells.min()) + 1; one = l & (C[:, 2] == cells[0]); long = max(np.ptp(co[vi[one]], axis=0).max(), .01); w = area[D == k].sum() / long * .55; h = long * .55; d = near[D == k].min(); f = .4 if d > 1e8 else np.clip(3.2 / max(d, .1), .6, 1.5); w, h = w * f, h * f; o = Vector((slot[k] * 50., 9000., 0)); bm.faces.new([bm.verts.new(o + Vector(q)) for q in ((0, 0, 0), (w, 0, 0), (w, h, 0), (0, h, 0))]); rec[k] = (l, lo, n)
    bm.to_mesh(me); bm.free(); me.update(); hide = np.concatenate([D > 0, np.zeros(len(ids), bool)]); me.polygons.foreach_set('hide', hide); me.attributes['.hide_vert'].data.foreach_set('value', np.zeros(len(me.vertices), bool)) if '.hide_vert' in me.attributes else None

    def put(uv):
        q = uv.reshape(-1, 2)
        for j, k in enumerate(ids):
            l, lo, n = rec[k]; a, b, _, d = q[nl + j * 4:nl + j * 4 + 4]; x = (C[l, 2] - lo + .08 + .84 * C[l, 0]) / n; q[:nl][l] = a + (b - a) * x[:, None] + (d - a) * C[l, 1:2]; q[nl + j * 4:nl + j * 4 + 4] = a
        me.polygons.foreach_set('hide', np.zeros(len(me.polygons), bool))
    return put


def finish(rid, box, mark, range=4., exposure=1., bloom=0., env=1., key=None, light=('day',), side=None, spp=None, probe=None, world=(0, 0, 0), bounces=5):
    """Bakes the light, writes room_<id>.glb and the light maps. box = (x0, y0, z0, x1, y1, z1) inside. mark = (x, y, z, turn in degrees)."""
    from PIL import Image
    t0 = time.time(); log = lambda *a: print(f'[{time.time() - t0:5.0f}s]', *a, flush=True); side = side or (1024 if DRAFT else 2048); spp = spp or int(os.environ.get('SPP', 24 if DRAFT else 48))
    key = key or dict(dir=[.25, .15, 1.], color=[1., .98, .95], power=1.2)
    empty('mark', *mark[:3], turn=mark[3], box=[float(v) for v in box], range=float(range), exposure=float(exposure), bloom=float(bloom), env=float(env), key=dict(dir=[float(v) for v in key['dir']], color=[float(v) for v in key['color']], power=float(key['power'])), light=list(light), side=side, **({'probe': [float(v) for v in probe]} if probe else {}))
    # static parts with the same material become one mesh
    groups = {}; [groups.setdefault(o['keep'] or o.data.materials[0].name, []).append(o) for o in PARTS]; done = []
    for n, obs in groups.items():
        if obs[0]['group']:
            g, k = obs[0]['group'], obs[0]['keep']; o = _join(obs, k); [bpy.data.objects.remove(q) for q in obs]; o['keep'] = k; o['group'] = g; o['light'] = 1.; o.data.transform(Matrix.Translation(-PIVOT[g])); o.matrix_world = Matrix.Translation(PIVOT[g]); done.append(o); [move(o, c, q) for m, c, q in MOVES if m == g]
        elif obs[0]['keep']: o = obs[0]; a = o.data.attributes.new('lw', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.full(len(o.data.vertices), o['light'], F)); done.append(o)
        else: o = _join(obs, n); [bpy.data.objects.remove(q) for q in obs]; done.append(o)
        if done[-1].data.materials[0]['_kind'] != 'glow': _smooth(done[-1])
    solid = [o for o in done if o.data.materials[0]['_kind'] == 'solid' and not o.data.materials[0].get('flat')]; log(len(done), 'meshes', sum(len(o.data.loops) - 2 * len(o.data.polygons) for o in done), 'triangles')
    # nobody sees the back of a wall, and light weight follows the cameras
    eyes = [tuple(o.matrix_world.translation) for o in EMPTIES if o.name.startswith('cam_')]; near, gone = _cull(solid, box, eyes); solid, near = zip(*[(o, d) for o, d in zip(solid, near) if len(o.data.polygons)]); solid = list(solid); done = [o for o in done if len(o.data.polygons)]; near = np.concatenate(near); log(gone, 'faces nobody sees are gone')
    # one unwrap for all, larger where light weight is larger
    for o in done: o.data['_l'] = 0
    B = _join_bake(solid); log('unwrap'); _only(B); co = np.empty(len(B.data.vertices) * 3, F); B.data.vertices.foreach_get('co', co); G = _stand_ins(B, solid, near); near = np.concatenate([near, np.full(len(B.data.polygons) - len(near), 3.2)]); co = np.empty(len(B.data.vertices) * 3, F); B.data.vertices.foreach_get('co', co); w = np.empty(len(B.data.vertices), F); B.data.attributes['lw'].data.foreach_get('value', w); w *= _weights(B.data, near); w[co.reshape(-1, 3)[:, 1] > 8000] = 1; big = co.reshape(-1, 3) * w[:, None]; B.data.vertices.foreach_set('co', big.ravel()); B.data.uv_layers.active = B.data.uv_layers['light']
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), margin_method='FRACTION', island_margin=2.2 / side, area_weight=0., rotate_method='AXIS_ALIGNED', scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=False, margin_method='FRACTION', margin=2.2 / side, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); B.data.vertices.foreach_set('co', co); B.data.update()
    uv = np.empty(len(B.data.loops) * 2, F); B.data.uv_layers['light'].data.foreach_get('uv', uv); uv = np.clip(uv, 0, 1); G(uv); B.data.uv_layers['light'].data.foreach_set('uv', uv); i = 0
    for o in done:
        l = o.data.uv_layers.new(name='light'); n = len(o.data.loops) * 2
        if o in solid: l.data.foreach_set('uv', uv[i:i + n]); i += n
    # light
    SC.render.engine = 'CYCLES'; c = SC.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = False; c.max_bounces = bounces; c.diffuse_bounces = bounces; c.glossy_bounces = 2; c.transparent_max_bounces = 8; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 8; SC.render.threads_mode = 'FIXED'; SC.render.threads = int(os.environ.get('THREADS', 3)); W = SC.world or bpy.data.worlds.new('w'); SC.world = W; W.use_nodes = True; bg = W.node_tree.nodes.get('Background') or W.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (*world, 1)
    im = bpy.data.images.new('lm', side, side, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'
    for o in done:
        k = o.data.materials[0]['_kind']; o.hide_render = k == 'solid' and o in solid or k != 'solid'
    for m in {s.material for s in B.material_slots}:
        t = m.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = im; n.name = '_bake'; t.nodes.active = n; p = t.nodes['Principled BSDF']; m['_metal'] = p.inputs['Metallic'].default_value; p.inputs['Metallic'].default_value = 0
    for when in [w for w in light if w not in os.environ.get('SKIP', '').split(',')]:  # SKIP=day after a build that stopped half way, the raw light is still in OUT
        for o in LIGHTS: o.hide_render = bool(o['only']) and o['only'] != when
        im.pixels.foreach_set(np.zeros(side * side * 4, F)); _only(B); log('bake', when, side, spp); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=2, margin_type='ADJACENT_FACES', use_clear=True, uv_layer='light'); px = np.empty(side * side * 4, F); im.pixels.foreach_get(px); px = px.reshape(side, side, 4)[::-1]; np.save(f'{OUT}/{rid}_{when}_raw.npy', px.astype(np.float16)); a = light_map(rid, when, px, range); log('light', when, 'mean', a[px[..., 3] > .5].mean(), '99%', np.percentile(a, 99))
    for m in {s.material for s in B.material_slots}: t = m.node_tree; t.nodes.remove(t.nodes['_bake']); t.nodes['Principled BSDF'].inputs['Metallic'].default_value = m['_metal']; del m['_metal']
    bpy.data.objects.remove(B)
    # file
    for o in done:
        for a in [a.name for a in o.data.attributes if a.name in ('lw', 'cell', 'gang')]: o.data.attributes.remove(o.data.attributes[a])
        for k in [k for k in o.keys()]: del o[k]
        o.hide_render = False
        if '_l' in o.data: del o.data['_l']
    for m in bpy.data.materials:
        for k in ('_kind', '_grain'):
            if k in m: del m[k]
    SC.frame_set(-20)
    for n, m in REST.items(): bpy.data.objects[n].matrix_world = m  # the file shows things as they stand before the first step
    _only(*done, *EMPTIES); raw = f'{OUT}/{rid}_raw.glb'; bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', use_selection=True, export_extras=True, export_apply=False, export_yup=True, export_materials='EXPORT', export_image_format='NONE', export_cameras=False, export_lights=False, export_animations=True, export_animation_mode='NLA_TRACKS', export_merge_animation='NLA_TRACK', export_normals=True, export_tangents=False, export_attributes=False)
    _rest(raw)
    import shutil; os.makedirs(f'{ASSETS}/models', exist_ok=True)
    tmp = f'{ROOT}/.rooms_pack_{rid}.mjs'; shutil.copy(f'{ROOT}/pipeline/blender/rooms_pack.mjs', tmp)
    try: print(subprocess.run(['node', tmp, raw, f'{ASSETS}/models/room_{rid}.glb'], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
    finally: os.remove(tmp)
    size = [round(box[k + 3] - box[k], 3) for k in (0, 1, 2)]; log('done, put this into src/core/roomSize.ts:', f"'{rid}': {size}"); sys.stdout.flush(); os._exit(0)  # bpy sometimes hangs on the way out


def _rest(raw):
    """Writes where each moving thing stands before the first step. The exporter takes its place from the animation instead."""
    import struct
    if not REST: return
    b = open(raw, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); hit = 0
    for q in j['nodes']:
        if q.get('name') in REST: t, r, _ = REST[q['name']].decompose(); q['translation'] = [t.x, t.z, -t.y]; q['rotation'] = [r.x, r.z, -r.y, r.w]; hit += 1
    assert hit == len(REST), f'{hit} of {len(REST)} moving things found'; c = json.dumps(j, separators=(',', ':')).encode(); c += b' ' * (-len(c) % 4); r = b[20 + n:]; open(raw, 'wb').write(b[:8] + struct.pack('<II', 20 + len(c) + len(r), len(c)) + b[16:20] + c + r)


def _join_bake(obs):
    """All meshes with a light map as one, slots per material, loops in the order of obs."""
    V, L, S, MI, LW = [], [], [], [], []; off = 0; names = []
    for o in obs:
        me = o.data; n = len(me.vertices); co = np.empty(n * 3, F); me.vertices.foreach_get('co', co); M = np.array(o.matrix_world, F); V.append(co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3] + np.array([0, 0, AIR.get(o.get('group', ''), 0.)], F)); l = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', l); L.append(l + off); off += n; t = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', t); S.append(t); w = np.empty(n, F); me.attributes['lw'].data.foreach_get('value', w); LW.append(w); m = me.materials[0]
        if m.name not in names: names.append(m.name)
        MI.append(np.full(len(t), names.index(m.name), np.int32))
    V, L, S = np.concatenate(V), np.concatenate(L), np.concatenate(S); me = bpy.data.meshes.new('bake'); [me.materials.append(bpy.data.materials[n]) for n in names]; me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(L)); me.loops.foreach_set('vertex_index', L); me.polygons.add(len(S)); me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(S)[:-1]]).astype(np.int32)); me.polygons.foreach_set('material_index', np.concatenate(MI)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(S), bool)); me.set_sharp_from_angle(angle=math.radians(38)); me.uv_layers.new(name='light'); me.attributes.new('lw', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(LW)); o = bpy.data.objects.new('bake', me); SC.collection.objects.link(o); return o
