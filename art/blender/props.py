"""Street props, modelled directly in Blender. Also the small modelling kit that landmarks.py uses.

  python art/blender/props.py <outDir> [ids...]     writes <outDir>/props.glb with nodes <id>_near and <id>_far

Model space here is Blender's: x forward, y left, z up, metres, origin at the ground under the centre.
The exporter turns it into the game's x forward, y up, z right.
"""
import bpy, bmesh, math, os, re, sys, time
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
FIN = {'__name__': 'finish', '__file__': os.path.join(HERE, 'finish.py')}  # the car pipeline's helpers, without running it
exec(compile(re.sub(r'(?m)^main\(\)\s*$', '', open(FIN['__file__']).read()), FIN['__file__'], 'exec'), FIN)
reset, corners, new_mesh, write_attrs = FIN['reset'], FIN['corners'], FIN['new_mesh'], FIN['write_attrs']
SIZES = {'color': 3, 'orm': 3, 'part': 1, 'uv': 2}
pi, sin, cos = math.pi, math.sin, math.cos


def lin(h):
    c = [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def st(h, rough=0.6, metal=0.0, part=0):
    """Surface style: sRGB colour, roughness, metalness, part (glow code of a prop, facade kind of a landmark)."""
    return (*lin(h), rough, metal, part)


# ---------------------------------------------------------------- shapes: every one returns (verts, faces)
def box(c, s, rz=0.0, ry=0.0):
    M = Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y'); c = Vector(c)
    V = [tuple(c + M @ Vector((x * s[0] / 2, y * s[1] / 2, z * s[2] / 2))) for x, y, z in ((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1))]
    return V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def loft(rings, cap0=True, cap1=True, closed=True):
    n = len(rings[0]); V = [tuple(p) for r in rings for p in r]; F = []
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n; F.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    if cap0: F.append(tuple(range(n - 1, -1, -1)))
    if cap1: F.append(tuple((len(rings) - 1) * n + j for j in range(n)))
    return V, F


def tube(path, r, n=8, cap0=True, cap1=True, phase=0.0):
    P = [Vector(p) for p in path]; r = r if hasattr(r, '__len__') else [r] * len(P); rings = []; u = None
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if u is None: u = t.cross(Vector((0, 0, 1)) if abs(t.z) < 0.95 else Vector((1, 0, 0))).normalized()
        u = (u - t * u.dot(t)).normalized(); w = t.cross(u)
        rings.append([p + (u * cos(a) + w * sin(a)) * r[i] for a in (phase + 2 * pi * k / n for k in range(n))])
    return loft(rings, cap0, cap1)


def cyl(a, b, r0, r1=None, n=12, cap0=True, cap1=True, phase=0.0): return tube([a, b], [r0, r0 if r1 is None else r1], n, cap0, cap1, phase)
def lathe(prof, n=12, c=(0, 0), cap0=True, cap1=True): return loft([[(c[0] + r * cos(2 * pi * k / n), c[1] + r * sin(2 * pi * k / n), z) for k in range(n)] for r, z in prof], cap0, cap1)
def extrude(prof, a, b, axis='x', cap=True, closed=True):
    """Extrude a 2D outline. Outline axes: (y, z) for x, (x, z) for y, (x, y) for z."""
    f = {'x': lambda p, t: (t, p[0], p[1]), 'y': lambda p, t: (p[0], t, p[1]), 'z': lambda p, t: (p[0], p[1], t)}[axis]
    return loft([[f(p, t) for p in prof] for t in (a, b)], cap and closed, cap and closed, closed)


def disc(c, nrm, r, n=12):
    d = Vector(nrm).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((1, 0, 0))).normalized(); w = d.cross(u)
    return [tuple(Vector(c) + (u * cos(2 * pi * k / n) + w * sin(2 * pi * k / n)) * r) for k in range(n)], [tuple(range(n))]


def rrect(w, h, r, k=2):
    """Rounded rectangle outline centred on 0."""
    return [(sx * (w / 2 - r) + r * cos(a0 + pi / 2 * i / k), sy * (h / 2 - r) + r * sin(a0 + pi / 2 * i / k)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 1.5 * pi)) for i in range(k + 1)]


class Model:
    """Collects parts, runs them through Blender's bevel and weighted normals, and keeps one corner soup."""
    def __init__(s): s.out = []; s.group = {}; s.turn = 0.0  # turn: final rotation about z

    def add(s, vf, style, bevel=0.0, seg=1, angle=35, solid=True, col=None, uv=None, nrm=None, part=None):
        """col: colour per vertex. uv: per corner, one list per face. nrm: explicit normal per vertex. part: value per face."""
        V, F = vf
        if nrm is not None: s._raw(V, F, style, col, nrm, uv); return s
        if bevel > 0: s._flush([(V, F, style, col, uv, solid, part)], bevel, seg, angle)
        else: s.group.setdefault(angle, []).append((V, F, style, col, uv, solid, part))
        return s

    def _raw(s, V, F, style, col, nrm, uv):
        vi = np.array([i for f in F for k in range(1, len(f) - 1) for i in (f[0], f[k], f[k + 1])]); n = len(vi); a = {'color': np.tile(np.float32(style[:3]), (n, 1)), 'orm': np.tile(np.float32([1, style[3], style[4]]), (n, 1)), 'part': np.full((n, 1), style[5], np.float32), 'uv': np.zeros((n, 2), np.float32)}
        if col is not None: a['color'] = np.asarray(col, np.float32)[vi]
        if uv is not None: a['uv'] = np.float32([uv[i][j] for i, f in enumerate(F) for k in range(1, len(f) - 1) for j in (0, k, k + 1)])
        s.out.append((np.asarray(V, np.float32)[vi], np.asarray(nrm, np.float32)[vi], a))

    def _flush(s, items, bevel, seg, angle):
        V = []; F = []; data = []
        for v, f, style, col, uv, solid, part in items:
            o = len(V); V += [tuple(p) for p in v]
            for i, q in enumerate(f):
                F.append(tuple(k + o for k in q))
                for j, k in enumerate(q):
                    c = style[:3] if col is None else col[k]; data.append((c[0], c[1], c[2], 1, style[3], style[4], style[5] if part is None else part[i], *(uv[i][j] if uv is not None and uv[i] is not None else (0, 0))))
        me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); data = np.array(data, np.float32); names = [f'{k}.{c}' for k, n in SIZES.items() for c in range(n)]
        for i, nm in enumerate(names): me.attributes.new(nm, 'FLOAT', 'CORNER').data.foreach_set('value', data[:, i].copy())
        if any(it[5] for it in items):
            bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); k = 0; faces = []
            for it in items:
                if it[5]: faces += bm.faces[k:k + len(it[1])]
                k += len(it[1])
            bmesh.ops.recalc_face_normals(bm, faces=faces); bm.to_mesh(me); bm.free()
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angle))
        ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob)
        if bevel:
            md = ob.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(35); md.use_clamp_overlap = True
            me.set_sharp_from_angle(angle=pi); wn = ob.modifiers.new('w', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 80
        bpy.context.view_layer.update(); s.out.append(corners(ob, SIZES)); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)

    def finish(s):
        for a, items in s.group.items(): s._flush(items, 0, 0, a)
        if s.turn: q = np.float32([[cos(s.turn), sin(s.turn), 0], [-sin(s.turn), cos(s.turn), 0], [0, 0, 1]]); s.out = [(p[0] @ q, p[1] @ q, p[2]) for p in s.out]
        s.group = {}; co = np.concatenate([p[0] for p in s.out]); no = np.concatenate([p[1] for p in s.out]); at = {k: np.concatenate([p[2][k] for p in s.out]) for k in SIZES}
        key = np.concatenate([np.round(co * 2e3), np.round(no * 200)] + [np.round(at[k] * 500) for k in SIZES], 1).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); t = inv.ravel().reshape(-1, 3)
        q = co[first]; area = np.linalg.norm(np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]), axis=1)
        t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]) & (area > 1e-9)]
        return q, no[first], t, {k: a[first] for k, a in at.items()}


def to_object(name, model, dist=1.0, samples=32, ground=True, ao_floor=0.35, uv=False, scale=1.0):
    """Mesh object with baked occlusion: multiplied into the colour, and kept in aORM.x for reflections."""
    co, no, t, at = model.finish(); n = len(co); no = no / np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-9)
    me = new_mesh(name, co, t); me.shade_smooth(); me.normals_split_custom_set_from_vertices(no.tolist())
    if uv:
        l = me.uv_layers.new(name='UVMap'); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); q = at['uv'][li].astype(np.float32); q[:, 1] = 1 - q[:, 1]; l.data.foreach_set('uv', q.ravel())
    ob = bpy.data.objects.new(name, me); sc = bpy.context.scene; sc.collection.objects.link(ob); mat = bpy.data.materials.new('dd'); mat.use_nodes = True; me.materials.append(mat); go = None
    if ground:
        r = 60 * scale; go = bpy.data.objects.new('ground', new_mesh('ground', np.array([[-r, -r, -0.002], [r, -r, -0.002], [r, r, -0.002], [-r, r, -0.002]], float), np.array([[0, 1, 2], [0, 2, 3]]))); sc.collection.objects.link(go)
    for o in sc.objects: o.hide_render = o not in (ob, go)
    sc.world.light_settings.distance = dist; sc.cycles.samples = samples; sc.render.bake.target = 'VERTEX_COLORS'; sc.render.bake.use_clear = True
    layer = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = layer
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='AO')
    buf = np.empty(n * 4, np.float32); me.color_attributes['AO'].data.foreach_get('color', buf); ao = buf[::4].copy(); me.color_attributes.remove(me.color_attributes['AO'])
    e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); s = ao * 2; w = np.full(n, 2.0)  # one smoothing pass hides sampling noise
    np.add.at(s, e[:, 0], ao[e[:, 1]]); np.add.at(s, e[:, 1], ao[e[:, 0]]); np.add.at(w, e[:, 0], 1); np.add.at(w, e[:, 1], 1); ao = np.clip(s / w, 0, 1).astype(np.float32)
    lit = at['part'][:, 0] > 0 if not uv else np.zeros(n, bool); k = ao_floor + (1 - ao_floor) * ao; k[lit] = 1
    if uv: ao = k  # big walls have few vertices, and one in a corner must not black out a whole face
    write_attrs(me, {'color': np.clip(at['color'] * k[:, None], 0, 1), 'aORM': at['orm'], 'aPart': at['part']}, ao, True)
    if go: bpy.data.objects.remove(go)
    ob.hide_render = False; return ob, len(t)


def export(path):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True, export_attributes=True, export_extras=False, export_vertex_color='NONE', export_all_vertex_colors=False, export_materials='EXPORT', export_apply=False, export_animations=False, export_skins=False, export_morph=False)


# ---------------------------------------------------------------- props
STEEL, DARK, BLACK, CONC, WHITE = st(0x9ea4a6, .42, .75), st(0x3b3f42, .5, .4), st(0x17181a, .55), st(0xb9b3a6, .9), st(0xe6e6e2, .45)
GLASS, LAMP, RUBBER = st(0x45606a, .08), st(0xfff1d6, .3, 0, 1), st(0x1b1b1c, .9)
rng = np.random.default_rng(7)
U = lambda a, b: float(rng.uniform(a, b))
mul = lambda c, k: tuple(min(1, v * k) for v in c)
mix = lambda a, b, t: tuple(x + (y - x) * t for x, y in zip(a, b))


def palm(m, near):
    H = 7.2; bend = lambda z: (0.10 * (z / H) ** 2, 0.05 * sin(z * .5)); a, b = lin(0x7d6a52), lin(0x4b3b2b)
    if near:
        n, rows = 9, 15; prof = lambda z: 0.27 - .07 * min(1, z / 1.0) + 0.02 * (z / H) + (0.13 * max(0, z - 6.35) if z < 7.0 else 0.03); rings = []; col = []
        for i in range(rows + 1):  # stubs of cut fronds: a diamond relief
            z = H * i / rows; r0 = prof(z); ring = []
            for j in range(n):
                up = (i + j) % 2; r = r0 * (1.15 if up else .9); t = 2 * pi * (j + (.5 if i % 2 else 0) * .3) / n; x, y = bend(z); ring.append((x + r * cos(t), y + r * sin(t), z + (.07 if up else -.05) * (0 < i < rows))); col.append(mul(mix(b, a, up * .9), U(.85, 1.1)))
            rings.append(ring)
        m.add(loft(rings, False, True), st(0x7d6a52, .95), angle=28, col=col)
        fr, seg = 30, 10
    else: m.add(loft([[(x + r * cos(t), y + r * sin(t), z) for t in (0, pi / 2, pi, 1.5 * pi)] for z, r, x, y in ((0, .26, 0, 0), (H, .27, *bend(H)))], False, False), st(0x6b5946, .95), angle=80); fr, seg = 12, 2
    top = Vector((*bend(H), H + .02)); V = []; F = []; N = []; C = []; green, dry, tipc = lin(0x7b9159), lin(0xb09a66), lin(0xa5b377)
    for i in range(fr):
        q = (i + .5) / fr; az = i * 2.39996 + U(-.12, .12); e = math.radians(80 - 108 * q ** .85); L = (3.5 + 1.0 * sin(pi * min(1, q * 1.25))) * U(.94, 1.06); p = top + Vector((cos(az) * .12, sin(az) * .12, .22 - .4 * q)); step = 24 if near else 8; pts = [p.copy()]; dirs = []
        el = e
        for k in range(step):
            d = Vector((cos(el) * cos(az), cos(el) * sin(az), sin(el))); dirs.append(d); p = p + d * (L / step); pts.append(p.copy()); el -= (.062 if near else .186) * (.45 + 1.25 * k / step) * (1.1 if q < .75 else .75); az += U(-.01, .01)
        dirs.append(dirs[-1]); at = lambda t: (pts[min(step, int(t * step))].lerp(pts[min(step, int(t * step) + 1)], t * step % 1), dirs[min(step, int(t * step))])
        base = mix(green, dry, max(0, (q - .82) * 4.5)); base = mul(base, U(.8, 1.15))
        if near:
            for s in (-1, 1):
                for k in range(seg):
                    t0 = .1 + .86 * k / seg; t1 = min(1, t0 + .86 / seg * 1.22); a0, d = at(t0); a1, _ = at(t1); side = Vector((-sin(az), cos(az), 0)) * s; up = side.cross(d) * s; up = up if up.z > 0 else -up; tm = (t0 + t1) / 2
                    ln = .82 * min(1, .5 + tm * 2.2) * (1 - .62 * tm ** 2.2); tip = a1 + (side * .74 + d * (.55 + .5 * tm) + up * (.34 - .4 * tm)).normalized() * ln * U(.9, 1.1) + Vector((0, 0, -.10 * ln))
                    o = len(V); V += [a0, a1, tip]; F.append((o, o + 1, o + 2) if s > 0 else (o + 1, o, o + 2)); nn = (up - side * .35).normalized(); N += [nn, nn, (up - side * .15 + d * .2).normalized()]; C += [mul(base, .72), mul(base, .78), mix(base, tipc, .35)]
            o = len(V); a0, a1 = pts[0], pts[step // 2 - 4]; w = Vector((-sin(az), cos(az), 0)) * .045; V += [a0 - w, a0 + w, a1]; F.append((o, o + 1, o + 2)); N += [Vector((0, 0, 1))] * 3; C += [mul(tipc, .9)] * 3
        else:
            side = Vector((-sin(az), cos(az), 0)); mid = pts[4]; o = len(V); w = .55; dn = Vector((0, 0, -.12)); V += [pts[0], mid + side * w + dn, mid, mid - side * w + dn, pts[8]]; F += [(o, o + 1, o + 2), (o, o + 2, o + 3), (o + 1, o + 4, o + 2), (o + 2, o + 4, o + 3)]; up = Vector((0, 0, 1)); N += [up, (up + side * .4).normalized(), up, (up - side * .4).normalized(), up]; C += [mul(base, .6)] + [mul(base, .8)] * 4
    m.add((V, F), st(0x5f7446, .62), nrm=N, col=C)
    if near:
        for i in range(4): az = i * 1.7 + .4; m.add(lathe([(.03, 6.95), (.15, 6.62), (.11, 6.3), (.02, 6.15)], 4, (cos(az) * .5, sin(az) * .5), False, False), st(0xa8641f, .8), angle=80)


def ghaf(m, near):
    bark = st(0x6e5b48, .95); tips = []; r2 = np.random.default_rng(11); R = lambda a, b: float(r2.uniform(a, b))
    def branch(p, d, L, r, lev):
        n = 6 if lev == 0 else 4; path = [p]; k = 4 if lev == 0 else 2; q = p; dd = d
        for i in range(k): dd = (dd + Vector((R(-.22, .22), R(-.22, .22), .10 if lev < 2 else -.12))).normalized(); q = q + dd * (L / k); path.append(q)
        if near or lev == 0: m.add(tube(path if near else [path[0], path[-1] + Vector((0, 0, 1.3))], list(np.linspace(r, r * .62, len(path if near else [0, 1]))), n if near else 3, False, False), bark, angle=70, solid=False)
        if lev == 2: tips.append(q); return
        c = 3; a0 = R(0, 6)
        for i in range(c): a = a0 + 2 * pi * i / c + R(-.3, .3); s = .95 if lev == 0 else .85; branch(q - dd * (.12 * L * (i % 2)), (dd * .75 + Vector((cos(a), sin(a), 0)) * s).normalized(), L * R(.68, .85), r * .6, lev + 1)
    branch(Vector((0, 0, -.05)), Vector((.12, .05, 1)).normalized(), 2.3, .21, 0)
    cen = sum(tips, Vector()) / len(tips) + Vector((0, 0, .1)); V = []; F = []; N = []; C = []; g0, g1 = lin(0x74845a), lin(0xa9b47c)
    if near:
        for i in range(250):  # drooping sprays of small leaves, denser near the branch tips
            t = tips[i % len(tips)]; o = Vector((R(-1, 1), R(-1, 1), R(-.75, .75))); o = o / max(1, o.length); p = t + Vector((o.x * 1.15, o.y * 1.15, o.z * .85 + .15)); out = (p - cen); out = Vector((out.x, out.y, out.z * 1.6 + .5)).normalized(); a = R(0, 2 * pi); u = Vector((cos(a), sin(a), R(-.45, .25))).normalized(); w = u.cross(Vector((R(-.5, .5), R(-.5, .5), 1))).normalized(); s = R(.42, .78)
            k = len(V); dn = Vector((0, 0, -.22 * s)); V += [p - u * s * .8, p + w * s * .42 + u * .1, p + u * s + dn, p - w * s * .42 - u * .1]; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]; hgt = min(1, max(0, (p.z - 3.2) / 3)); c = mul(mix(g0, g1, R(0, 1) * .55 + .3 * hgt), .62 + .5 * hgt); N += [(out + u * -.2).normalized(), (out + w * .3).normalized(), (out + u * .2).normalized(), (out - w * .3).normalized()]; C += [mul(c, .8), c, mul(c, 1.12), c]
    else:
        for bx, by, bz, r in ((.1, 0, .35, 2.3), (1.5, .9, -.1, 1.7), (-1.5, -.8, -.05, 1.75)):
            c = cen + Vector((bx, by, bz)); k = len(V); P = [Vector((0, 0, 1)), Vector((0, 0, -.8))] + [Vector((cos(t), sin(t), .15 * (-1) ** j)) for j, t in enumerate(np.arange(6) * pi / 3)]; V += [c + Vector((q.x * r, q.y * r, q.z * r * .5)) for q in P]; N += [q.normalized() for q in P]; C += [mix(g0, g1, .5 + .35 * q.z) if q.z > -.5 else mul(g0, .5) for q in P]
            for j in range(6): F += [(k, k + 2 + j, k + 2 + (j + 1) % 6), (k + 1, k + 2 + (j + 1) % 6, k + 2 + j)]
    m.add((V, F), st(0x6f7d4c, .8), nrm=N, col=C)


def pole(m, h, r0, r1, near, base=True):
    m.add(cyl((0, 0, 0), (0, 0, h), r0, r1, 12 if near else 4, False, True), STEEL, angle=50 if near else 80)
    if near and base:
        m.add(box((0, 0, .02), (r0 * 4.4, r0 * 4.4, .04)), STEEL, .008); m.add(lathe([(r0 * 1.5, .04), (r0 * 1.35, .16), (r0 * 1.02, .22)], 12, cap0=False, cap1=False), STEEL, angle=50)
        for a in (45, 135, 225, 315): m.add(cyl((r0 * 2.4 * cos(math.radians(a)), r0 * 2.4 * sin(math.radians(a)), .04), (r0 * 2.4 * cos(math.radians(a)), r0 * 2.4 * sin(math.radians(a)), .10), .02, n=6, cap0=False), DARK)
        m.add(box((-r0 * .93, 0, .95), (.035, r0 * 1.0, .42)), DARK, .008)


def lamp_head(m, p, s, near):
    """LED luminaire, long axis y, side s."""
    x, y, z = p; o = [(-.13, 0), (.13, 0), (.17, .22), (.15, .72), (.08, .84), (-.08, .84), (-.15, .72), (-.17, .22)]
    if not near: m.add(box((x, y + s * .4, z), (.3, .85, .10)), STEEL); V, F = [(x + a, y + s * b, z - .06) for a, b in ((-.13, .1), (.13, .1), (.13, .75), (-.13, .75))], [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)]; m.add((V, F), LAMP, solid=False); return
    m.add(loft([[(x + a * k, y + s * (b * k + (1 - k) * .42), z + dz) for a, b in o] for dz, k in ((-.045, .96), (-.01, 1), (.035, .92), (.06, .6))]), STEEL, angle=40)
    q = [(x + a, y + s * b, z - .052) for a, b in ((-.12, .2), (.12, .2), (.11, .72), (-.11, .72))]; m.add((q, [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)]), LAMP, solid=False)
    for i in range(3): m.add(box((x, y + s * (.25 + i * .14), z + .07), (.18, .02, .035)), DARK)


def arm(m, h, reach, s, near, rise=.55):
    n = 7 if near else 2; pts = [(0, s * (.03 + reach * t), h - .9 + (.9 + rise) * (1 - (1 - t) ** 2.1)) for t in (i / n for i in range(n + 1))]; m.add(tube(pts, list(np.linspace(.055, .036, n + 1)), 8 if near else 3, False, True), STEEL, angle=60 if near else 90); return pts[-1]


def lamp_single(m, near): m.turn = pi / 2; pole(m, 9.5, .115, .062, near); p = arm(m, 9.5, 2.1, -1, near, .45); lamp_head(m, (0, p[1] + .1, p[2] + .0), -1, near)
def lamp_double(m, near):
    m.turn = pi / 2
    pole(m, 11.45, .135, .07, near)
    for s in (-1, 1): p = arm(m, 11.45, 2.3, s, near, .5); lamp_head(m, (0, p[1] - s * .1, p[2]), s, near)
    if near: m.add(lathe([(.075, 11.42), (.085, 11.5), (.05, 11.6), (.01, 11.64)], 10, cap0=False), STEEL, angle=60)
def lamp_short(m, near):
    pole(m, 5.45, .075, .05, near)
    n = 14 if near else 5; m.add(lathe([(.05, 5.42), (.05, 5.5), (.30, 5.86), (.32, 5.93), (.24, 5.98), (.02, 6.0)] if near else [(.05, 5.45), (.31, 5.9), (.05, 6.0)], n, cap0=False), DARK, angle=30)
    m.add(lathe([(.27, 5.80), (.09, 5.535)] if near else [(.29, 5.80), (.07, 5.49)], n, cap0=False, cap1=False), LAMP, angle=60)


def signal_head(m, x, y, z, near):
    """Three lamps, facing -x. z is the amber lamp."""
    if near:
        m.add(extrude([(y + a, z + b) for a, b in rrect(.58, 1.22, .07, 2)], x + .02, x + .035, 'x'), BLACK); m.add(extrude([(y + a, z + b) for a, b in rrect(.64, 1.28, .09, 2)], x + .036, x + .05, 'x'), WHITE)
        m.add(box((x + .11, y, z), (.17, .34, 1.0)), BLACK, .025)
        for q in (-.165, .165): m.add(box((x + .118, y, z + q), (.186, .356, .016)), DARK)  # three chambers, one per lamp
        for i, (g, c) in enumerate(((2, 0x5a1512), (3, 0x5c3c0c), (4, 0x0d4a30))):
            zz = z + .32 - .32 * i; m.add(disc((x - .012, y, zz), (-1, 0, 0), .135, 14), st(c, .25, 0, g), solid=False)
            k = 8; a = [pi * (-.12 + 1.24 * j / k) for j in range(k + 1)]  # visor: a hood open below
            m.add(loft([[(x + .02, y + .15 * cos(t), zz + .15 * sin(t)) for t in a], [(x - .20 + .07 * abs(cos(t)), y + .155 * cos(t), zz + .155 * sin(t)) for t in a]], False, False, False), BLACK, angle=60, solid=False)
    else:
        m.add(box((x + .1, y, z), (.18, .6, 1.24)), BLACK)
        for i, (g, c) in enumerate(((2, 0x5a1512), (3, 0x5c3c0c), (4, 0x0d4a30))): m.add(disc((x - .012, y, z + .32 - .32 * i), (-1, 0, 0), .15, 6), st(c, .25, 0, g), solid=False)


def signal_mast(m, near):
    pole(m, 6.4, .14, .10, near); n = 8 if near else 1  # the arm reaches 6 m to the left, over the lanes
    pts = [(0, 5.9 * i / n, 5.85 + .35 * (i / n) ** .8) for i in range(n + 1)]; m.add(tube(pts, list(np.linspace(.085, .05, n + 1)), 10 if near else 4, False, True), STEEL, angle=60)
    if near:
        m.add(cyl((0, 0, 5.72), (0, 0, 5.98), .16, n=12), STEEL, .01); m.add(lathe([(.105, 6.4), (.09, 6.46), (.02, 6.49)], 12, cap0=False), STEEL, angle=60)
        for z in (5.95, 6.3): m.add(box((-.03, 5.3, z), (.16, .09, .05)), STEEL)
        for z in (2.65, 3.35): m.add(box((-.12, 0, z), (.16, .06, .04)), DARK)
        m.add(box((.0, .17, 1.15), (.10, .07, .16)), st(0xd8a214, .5), .01)
    signal_head(m, -.27, 5.3, 6.12, near); signal_head(m, -.42, 0, 3.0, near)


def bus_shelter(m, near):
    m.turn = pi  # the open side looks left, at the road
    L, D, H = 5.2, 1.9, 2.75; b = .02 if near else 0; frame = st(0xc9ced0, .35, .6); m.add(box((0, 0, .06), (L + .3, D + .3, .12)), CONC, b)
    prof = [(-D / 2 - .35, H), (-D / 2 - .30, H + .10), (-.2, H + .27), (D / 2 + .05, H + .16), (D / 2 + .1, H)]; m.add(extrude(prof, -L / 2 - .3, L / 2 + .3, 'x'), frame, b)
    for x in (-L / 2, -L / 6, L / 6, L / 2):
        m.add(box((x, D / 2 - .05, H / 2 + .06), (.08, .08, H - .1)), frame, b * .5)
        if near and abs(x) > 1 or not near and abs(x) > 2: m.add(box((x, -D / 2 + .05, H / 2 + .06), (.08, .08, H - .1)), frame, b * .5)
    m.add(box((0, D / 2 - .05, 1.42), (L - .1, .02, 2.3)), GLASS); m.add(box((-L / 2, 0, 1.42), (.02, D - .2, 2.3)), GLASS)
    m.add(box((L / 2, 0, 1.4), (.16, D - .15, 2.3)), DARK, b)  # blank poster case, lit at night
    for s in (-1, 1): m.add(([(L / 2 + s * .083, a * (D / 2 - .2), 1.4 + c) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)]), st(0xb9c7cc, .3, 0, 1), solid=False)
    m.add(box((-.3, D / 2 - .42, .56), (3.4, .42, .06)), st(0x8b5e34, .6), b * .5)
    if near:
        for x in (-1.7, -.3, 1.1): m.add(box((x, D / 2 - .42, .32), (.06, .34, .42)), frame, .008)
        for x in (-L / 3, 0, L / 3): m.add(box((x, D / 2 - .05, .28), (L / 3 - .1, .05, .06)), frame)
        m.add(box((0, -.05, H - .02), (L - .5, .12, .04)), LAMP); m.add(cyl((-L / 2 - .55, -D / 2, 0), (-L / 2 - .55, -D / 2, 2.9), .04, n=8), frame, angle=60); m.add(box((-L / 2 - .55, -D / 2, 2.62), (.05, .5, .5)), st(0x1b4f8f, .4), .02)
        frit, plate_ = st(0xdfe6e6, .7), st(0x8f9698, .45, .6)
        for z in (1.02, 1.12, 1.62): m.add(box((0, D / 2 - .064, z), (L - .3, .006, .035 if z != 1.12 else .012)), frit); m.add(box((-L / 2 + .014, 0, z), (.006, D - .3, .035 if z != 1.12 else .012)), frit) # marks on the glass, so that nobody walks into it
        for x in (-L / 2, -L / 6, L / 6, L / 2): m.add(box((x, D / 2 - .05, .128), (.17, .17, .016)), plate_); [m.add(cyl((x + q * .06, D / 2 - .11, .136), (x + q * .06, D / 2 - .11, .150), .011, n=4), plate_, solid=False) for q in (-1, 1)]
        m.add(box((-1.72, D / 2 - .085, 1.52), (.74, .035, 1.02)), DARK, .008); m.add(([(-1.72 + a, D / 2 - .1045, 1.52 + c) for a, c in ((-.33, -.47), (.33, -.47), (.33, .47), (-.33, .47))], [(0, 1, 2, 3)]), st(0xe4e6e0, .35, 0, 1), solid=False) # case of the timetable
        for i, (w, c) in enumerate(((.52, 0xb3262b), (.40, 0x2c5f9e), (.46, 0x3d7a4a), (.34, 0x6b6e70))): m.add(box((-1.72 - .28 + w / 2, D / 2 - .107, 1.88 - .15 * i), (w, .004, .035)), st(c, .5))
        for x in (-.98, .42): m.add(tube([(x, D / 2 - .24, .59), (x, D / 2 - .26, .78), (x, D / 2 - .56, .78), (x, D / 2 - .58, .59)], .016, 4), plate_, solid=False) # arm rests
        for x in (-1.8, -.6, .6, 1.8): m.add(box((x, D / 2 - .10, H + .165), (.03, .30, .02)), plate_)
        m.add(box((0, -D / 2 - .345, H + .045), (L + .5, .012, .07)), st(0xa8252a, .4), .003) # red band along the front edge
    else: m.add(box((0, -.05, H - .02), (L - .5, .12, .04)), LAMP)


def bollard(m, near):
    n = 12 if near else 5; m.add(lathe([(.075, 0), (.075, .80), (.066, .86), (.04, .895), (.01, .90)] if near else [(.075, 0), (.075, .85), (.03, .9)], n, cap0=False), STEEL, angle=50 if near else 80)
    m.add(lathe([(.078, .66), (.078, .74)], n, cap0=False, cap1=False), st(0xf0f0ea, .3), angle=80, solid=True)
    if near: m.add(lathe([(.13, 0), (.125, .015), (.08, .025)], n, cap0=False, cap1=False), STEEL, angle=40)


def parking_meter(m, near):
    b = .02 if near else 0; m.add(box((0, 0, .75), (.26, .34, 1.5)), st(0x4d5a62, .45, .3), b, 2 if near else 1); m.add(extrude([(-.16, 1.5), (.13, 1.5), (.13, 1.72), (-.02, 1.76)], -.19, .19, 'y'), st(0xd9701f, .45), b)
    m.add(box((0, 0, 1.92), (.05, .05, .36)), STEEL); m.add(box((0, 0, 2.12), (.34, .5, .03), 0, .35), st(0x10182c, .15), .006 if near else 0)
    if near:
        m.add(box((-.135, 0, 1.28), (.02, .24, .20)), BLACK, .005); m.add(([(-.146, a, 1.28 + c) for a, c in ((.09, -.06), (-.09, -.06), (-.09, .06), (.09, .06))], [(0, 1, 2, 3)]), st(0x9fc0a8, .25, 0, 1), solid=False)
        m.add(box((-.135, .04, 1.05), (.02, .14, .11)), DARK, .004); m.add(box((-.135, -.09, 1.05), (.03, .05, .09)), st(0x2f8f4e, .5), .004); m.add(box((-.133, 0, .84), (.02, .16, .07)), BLACK, .004); m.add(box((0, 0, .03), (.34, .42, .06)), CONC, .01)


def guardrail(m, near):
    m.turn = pi
    w = [(.0, .435), (-.03, .45), (-.083, .50), (-.083, .535), (-.02, .575), (-.0, .59), (-.02, .605), (-.083, .645), (-.083, .68), (-.03, .73), (0, .745)] if near else [(0, .435), (-.083, .515), (0, .59), (-.083, .665), (0, .745)]
    m.add(extrude([(-.13 + a, z) for a, z in w][::-1], -2, 2, 'x', closed=False), STEEL, angle=50, solid=False)
    for x in (-1, 1):
        if near: m.add(extrude([(x + a, b + .03) for a, b in ((-.04, -.055), (.04, -.055), (.04, -.045), (-.03, -.045), (-.03, .045), (.04, .045), (.04, .055), (-.04, .055))], -.02, .76, 'z'), STEEL); m.add(box((x, -.07, .59), (.09, .11, .33)), STEEL, .006); m.add(cyl((x, -.13, .59), (x, -.152, .59), .018, n=6, cap0=False), DARK)
        else: m.add(box((x, -.02, .37), (.08, .14, .76)), STEEL)
    if near:
        m.add(box((0, -.214, .60), (.09, .006, .06)), st(0xe0a010, .3))
        for x in (-1.93, 1.93):
            for z in (.515, .665): m.add(cyl((x, -.205, z), (x, -.224, z), .016, .010, n=5, cap0=False), DARK)  # bolts of the joint between two rails


def jersey(m, near):
    P = [(.30, 0), (.30, .075), (.175, .33), (.115, .81), (-.115, .81), (-.175, .33), (-.30, .075), (-.30, 0)]
    m.add(extrude(P, -1.99, 1.99, 'x'), st(0xbdb8ad, .92), .018 if near else 0, 1, 25)
    if near:
        for x in (-1.2, 1.2):
            for s in (-1, 1): m.add(box((x, s * .265, .05), (.35, .08, .07)), st(0x55524c, .95))
        for s in (-1, 1):
            m.add(box((0, s * .135, .68), (.10, .03, .06)), st(0xe0a010, .3), .005)
            for x in (-.62, .62): m.add(disc((x, s * .1502, .55), (0, s, .13), .032, 10), BLACK, solid=False)  # holes for the crane
            m.add(box((s * 1.99, 0, .47), (.012, .05, .52)), st(0x4a4a48, .6, .5))  # key between two barriers


def radar(m, near):
    b = .02 if near else 0; m.add(box((0, 0, .05), (.8, .8, .1)), CONC, b); m.add(extrude([(a, c) for a, c in rrect(.48, .52, .08, 3 if near else 1)], .1, 2.45, 'z'), st(0x6a7276, .4, .5), .015 if near else 0)
    m.add(box((-.238, 0, 1.75), (.03, .38, 1.1)), st(0x0d0f12, .06), b * .4)
    if near:
        for z, r in ((2.05, .085), (1.72, .06), (1.45, .085)): m.add(lathe([(r, 0), (r, .035), (r * .8, .035), (r * .72, .01)], 14), STEEL) if False else m.add(tube([(-.25, 0, z), (-.285, 0, z)], r, 14, False, False), STEEL, angle=60, solid=False); m.add(disc((-.258, 0, z), (-1, 0, 0), r * .98, 14), st(0x1b2440, .03), solid=False)
        m.add(extrude(rrect(.52, .56, .08, 3), 2.45, 2.50, 'z'), DARK, .012); m.add(box((0, 0, .5), (.485, .525, .008)), BLACK); m.add(box((.245, 0, .9), (.02, .34, .9)), DARK, .008)


def truss(m, a, b, w, h, bays, r, near, style=STEEL):
    """Box truss along y between a and b. w along x, h along z, centre at x 0."""
    (x, y0, z), (_, y1, _) = a, b; k = 4 if near else 3
    for sx in (-1, 1):
        for sz in (-1, 1): m.add(cyl((x + sx * w / 2, y0, z + sz * h / 2), (x + sx * w / 2, y1, z + sz * h / 2), r, n=6 if near else 4), style, angle=70)
    for i in range(bays):
        ya, yb = y0 + (y1 - y0) * i / bays, y0 + (y1 - y0) * (i + 1) / bays; up = 1 if i % 2 else -1
        for s in (-1, 1): m.add(cyl((x + s * w / 2, ya, z - up * h / 2), (x + s * w / 2, yb, z + up * h / 2), r * .55, n=k, cap0=False, cap1=False), style, angle=95)
        if near: m.add(cyl((x - up * w / 2, ya, z + h / 2), (x + up * w / 2, yb, z + h / 2), r * .5, n=3, cap0=False, cap1=False), style, angle=130); m.add(cyl((x + w / 2, ya, z + h / 2), (x + w / 2, ya, z - h / 2), r * .5, n=3, cap0=False, cap1=False), style, angle=130)


def sign_gantry(m, near):
    for y in (-10, 10):
        for x in (-.55, .55): m.add(cyl((x, y, 0), (x, y, 7.5), .15, .13, 12 if near else 5, False, True), STEEL, angle=60)
        m.add(box((0, y, .15), (1.9, .9, .3)), CONC, .03 if near else 0)
        for z in ((1.6, 3.4, 5.2) if near else (3.4,)): m.add(cyl((-.55, y, z - .8), (.55, y, z + .8), .05, n=6 if near else 3, cap0=False, cap1=False), STEEL, angle=70)
    truss(m, (0, -10, 6.75), (0, 10, 6.75), 1.1, 1.3, 14 if near else 5, .075, near)


def toll_gantry(m, near):
    b = .04 if near else 0; body, trim = st(0xd9dcdc, .4, .35), st(0x4a6fa0, .45, .2)
    for y in (-10, 10): m.add(box((0, y, .2), (1.6, 1.0, .4)), CONC, b); m.add(loft([[(cx * w / 2, y + cy * d / 2, z) for cx, cy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, d in ((.4, .9, .5), (6.0, .6, .45), (7.4, .9, .5))]), body, b)
    m.add(extrude([(-.55, 6.35), (.45, 6.25), (.65, 6.55), (.55, 7.35), (-.45, 7.45), (-.65, 7.0)], -10.6, 10.6, 'y'), body, b); m.add(box((-.66, 0, 6.98), (.06, 20.8, .16)), trim, b * .4)
    for y in (-7.5, -4.5, -1.5, 1.5, 4.5, 7.5):
        m.add(box((-.95, y, 6.15), (.5, .55, .14), 0, -.35), WHITE, b * .5)
        if near: m.add(box((-.75, y, 6.3), (.35, .06, .06)), STEEL); m.add(box((.75, y + .6, 6.2), (.42, .16, .16), 0, .3), DARK, .02); m.add(cyl((.95, y + .6, 6.13), (.99, y + .6, 6.115), .06, n=10), GLASS); m.add(box((.6, y + .6, 6.32), (.06, .06, .2)), STEEL); m.add(box((-.75, y + 1.0, 6.22), (.12, .3, .10)), st(0xfff1d6, .3, 0, 1), .01)


def pier(m, near):
    """Column with a flared head. 8 m to the underside of the deck."""
    n = 24 if near else 8; rows = [(0, .95, .95, 2.4), (4.6, .95, .95, 2.4), (5.6, 1.0, 1.12, 2.6), (6.5, 1.05, 1.6, 3), (7.2, 1.12, 2.25, 4), (7.65, 1.18, 2.75, 5), (8.0, 1.2, 2.85, 6)]; rows = rows if near else [rows[0], rows[2], rows[4], rows[6]]
    se = lambda t, a, b, e: (a * math.copysign(abs(cos(t)) ** (2 / e), cos(t)), b * math.copysign(abs(sin(t)) ** (2 / e), sin(t)))
    m.add(loft([[(*se(2 * pi * (j + .5) / n, a, b, e), z) for j in range(n)] for z, a, b, e in rows], False, True), CONC, angle=45 if near else 60)
    if near:
        m.add(lathe([(1.5, 0), (1.45, .12), (1.0, .16)], 24, cap0=False, cap1=False), CONC, angle=40)
        for y in (-1.6, 1.6): m.add(box((0, y, 8.03), (.7, .7, .10)), BLACK)


def deck(m, near):
    """U shaped deck, 20 m. y 0 is the underside, running level is RAIL above it."""
    P = [(-2.2, 0), (2.2, 0), (3.3, .28), (4.35, 1.05), (4.75, 1.75), (4.75, 2.35), (4.35, 2.35), (4.25, 1.75), (3.7, 1.05), (3.4, .75), (-3.4, .75), (-3.7, 1.05), (-4.25, 1.75), (-4.35, 2.35), (-4.75, 2.35), (-4.75, 1.75), (-4.35, 1.05), (-3.3, .28)]
    m.add(extrude(P, -9.98, 9.98, 'x'), CONC, 0, angle=32)
    for c in (-1.9, 1.9):
        for s in (-.72, .72): m.add(box((0, c + s, .92), (19.96, .07, .15)), st(0x6a5a4c, .45, .8)); m.add(box((0, c + s, .80), (19.96, .34, .10)), CONC) if near else None
        if near: m.add(box((0, c + 1.25 * (1 if c > 0 else -1), 1.02), (19.96, .10, .10)), st(0xb98a2a, .5)); [m.add(box((x, c, .78), (.25, 1.9, .06)), CONC) for x in np.arange(-9, 10, 2)]
    for s in (-1, 1):
        m.add(box((0, s * 4.55, 2.42), (19.96, .09, .07)), STEEL)
        if near: [m.add(box((x, s * 4.0, 1.52), (.5, .10, .06)), DARK) for x in np.arange(-8.75, 9, 2.5)]


def metro_car(m, near):
    """One generic car, 17.4 m, on its rails at y 0. Windows glow."""
    L, W, H = 17.4, 2.7, 3.65; k = 3 if near else 1; body = [(-W / 2 + .12, .75), (W / 2 - .12, .75), (W / 2, 1.05), (W / 2, 2.75)] + [(W / 2 - .55 + .55 * cos(a), 2.75 + .8 * sin(a)) for a in (pi / 2 * i / k for i in range(1, k + 1))]; body += [(-y, z) for y, z in reversed(body[2:])]
    a, b, w = st(0xdfe5e6, .28, .25), st(0x2f8fb8, .3, .2), st(0x141c20, .06, 0, 0); m.add(extrude(body, -L / 2, L / 2, 'x'), a, .05 if near else 0, 2, 30)
    for s in (-1, 1):
        y = s * (W / 2 + .004); q = lambda x0, x1, z0, z1, e=0: ([(x0, y + s * e, z0), (x1, y + s * e, z0), (x1, y + s * e, z1), (x0, y + s * e, z1)], [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)])
        m.add(q(-L / 2 + .1, L / 2 - .1, 1.08, 1.34), b, solid=False); m.add(q(-L / 2 + .35, L / 2 - .35, 1.7, 2.68), w, solid=False)
        D = (-5.6, 0, 5.6); xs = [(-7.9, -6.6), (-4.6, -2.95), (-2.75, -1.0), (1.0, 2.75), (2.95, 4.6), (6.6, 7.9)]
        for x0, x1 in xs: m.add(q(x0, x1, 1.78, 2.6, .006), st(0x32464e, .06, 0, 1), solid=False)
        for x in D:
            if near: m.add(box((x, s * (W / 2 + .012), 1.84), (1.66, .03, 2.06)), st(0xb9c4c8, .35, .5), .01)
            for e in (-.41, .41): m.add(q(x + e - .32, x + e + .32, 1.5, 2.62, .03 if near else .01), st(0x32464e, .06, 0, 1), solid=False)
            if near: m.add(q(x - .01, x + .01, .84, 2.84, .032), BLACK, solid=False)
    for s in (-1, 1):
        m.add(box((s * (L / 2 + .08), 0, 1.95), (.22, 1.5, 2.2)), BLACK, .03 if near else 0); m.add(box((s * 5.9, 0, .42), (2.9, 2.2, .5)), DARK, .05 if near else 0)
        for x in (-.95, .95): m.add(cyl((s * 5.9 + x, -.85, .42), (s * 5.9 + x, .85, .42), .42, n=14 if near else 6), DARK, angle=50)
        m.add(box((s * 4.2, 0, 3.62), (3.4, 1.7, .22)), st(0xaab2b5, .5, .3), .05 if near else 0)
    m.add(box((0, 0, .55), (5.6, 2.3, .42)), DARK, .04 if near else 0)


def petrol(m, near):
    b = .04 if near else 0; W, D = 22, 13; white, acc = st(0xeceeec, .35), st(0x2a8f7c, .4)
    m.add(box((0, 0, 5.75), (W, D, .85)), white, b, 2 if near else 1); m.add(box((0, 0, 5.45), (W + .08, D + .08, .16)), acc)
    for x in (-6.5, 6.5):
        for y in (-3.2, 3.2): m.add(cyl((x, y, .2), (x, y, 5.35), .24, n=16 if near else 5, cap0=False, cap1=False), st(0xc9ced0, .35, .5), angle=60 if near else 80)
        V, F = extrude(rrect(1.3, 10.4, .6, 4 if near else 1), 0, .2, 'z'); m.add(([(p[0] + x, p[1], p[2]) for p in V], F), CONC, .02 if near else 0)
        for y in (-1.2, 1.2):
            xx = x; m.add(box((xx, y, 1.15), (.55, 1.05, 1.9)), white, b, 1); m.add(box((xx, y, 2.18), (.6, 1.1, .18)), acc, b * .5)
            if near:
                for s in (-1, 1):
                    m.add(box((xx + s * .28, y, 1.62), (.02, .7, .34)), BLACK, .005); m.add(([(xx + s * .292, y + a * .28, 1.62 + c * .12) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)]), st(0x86a7a0, .25, 0, 1), solid=False)
                    for t in (-.3, 0, .3): m.add(box((xx + s * .31, y + t, 1.18), (.07, .07, .24)), st((0x2c8a46, 0xc8302a, 0x2b2b2b)[int(t * 3.4 + 1)], .5), .01); m.add(tube([(xx + s * .31, y + t, 1.06), (xx + s * .42, y + t, .62), (xx + s * .30, y + t + .05, .45), (xx + s * .27, y + t + .05, .95)], .016, 5, False, False), RUBBER, angle=70, solid=False)
    for x in (-8.5, -3.6, 3.6, 8.5) if near else (-6, 6):
        for y in (-4.6, 0, 4.6): s = .55 if near else 1.0; m.add(([(x - s, y - s, 5.32), (x - s, y + s, 5.32), (x + s, y + s, 5.32), (x + s, y - s, 5.32)], [(0, 1, 2, 3)]), LAMP, solid=False)


def crane(m, near):
    Y = st(0xd79a17, .5, .2); H, J, CJ, w = 46, 42, 13, 1.7
    def mast(z0, z1, w, n, r):
        for sx in (-1, 1):
            for sy in (-1, 1): m.add(cyl((sx * w / 2, sy * w / 2, z0), (sx * w / 2, sy * w / 2, z1), r, n=4, cap0=False, cap1=False, phase=pi / 4), Y, angle=60)
        for i in range(n):
            a, b = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n; f = 1 if i % 2 else -1
            for q in range(4 if near else 2):
                c, s = ((1, 0), (0, 1), (-1, 0), (0, -1))[q]; P = lambda t, z: (c * w / 2 - s * t * w / 2, s * w / 2 + c * t * w / 2, z); m.add(cyl(P(-f, a), P(f, b), r * .55, n=3, cap0=False, cap1=False), Y, angle=130)
                if near: m.add(cyl(P(-1, a), P(1, a), r * .5, n=3, cap0=False, cap1=False), Y, angle=130)
    mast(.6, H, w, 24 if near else 6, .09 if near else .13); m.add(box((0, 0, .3), (5, 5, .6)), CONC, .05 if near else 0); z = H + 1.4
    def jib(x0, x1, n):
        for y, zz in ((-.65, z), (.65, z), (0, z + 1.25)): m.add(cyl((x0, y, zz), (x1, y, zz), .075 if near else .11, n=4, cap0=False, cap1=False), Y, angle=60)
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; c = (a + b) / 2
            for s in (-1, 1) if near else (1,): m.add(cyl((a, s * .65, z), (c, 0, z + 1.25), .04 if near else .07, n=3, cap0=False, cap1=False), Y, angle=130); m.add(cyl((c, 0, z + 1.25), (b, s * .65, z), .04 if near else .07, n=3, cap0=False, cap1=False), Y, angle=130)
            if near: m.add(cyl((a, -.65, z), (b, .65, z), .035, n=3, cap0=False, cap1=False), Y, angle=130)
    jib(1.0, J, 26 if near else 6); jib(-1.0, -CJ, 7 if near else 2)
    m.add(cyl((0, 0, H), (0, 0, H + 1.1), 1.25, n=16 if near else 6), DARK, angle=50); m.add(loft([[(sx * k, sy * k, zz) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for zz, k in ((H + 1.1, .85), (H + 9, .14))]) if not near else cyl((.8, .5, H + 1.1), (0, 0, H + 9), .10, n=4), Y, angle=60)
    if near:
        for a, b in ((-.8, .5), (.8, -.5), (-.8, -.5)): m.add(cyl((a, b, H + 1.1), (0, 0, H + 9), .10, n=4), Y, angle=60)
        for k in range(1, 6): t = k / 6; h = H + 1.1 + 7.9 * t; q = 1 - t; [m.add(cyl((.8 * q * a, .5 * q * b, h), (.8 * q * c, .5 * q * d, h), .05, n=3, cap0=False, cap1=False), Y, angle=130) for a, b, c, d in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1))]
        m.add(box((1.5, -1.45, H + .6), (1.7, 1.3, 2.0)), WHITE, .06); m.add(box((1.62, -1.47, H + .95), (1.56, 1.36, .9)), GLASS)
    r = .035 if near else .06
    for x in (J * .42, J * .85): m.add(cyl((0, 0, H + 9), (x, 0, z + 1.25), r, n=3, cap0=False, cap1=False), DARK, angle=130)
    m.add(cyl((0, 0, H + 9), (-CJ + 1, 0, z + .2), r, n=3, cap0=False, cap1=False), DARK, angle=130)
    for x in (-CJ + 1, -CJ + 2.4, -CJ + 3.8): m.add(box((x, 0, z - .9), (1.1, 1.2, 2.6)), CONC, .04 if near else 0)
    x = J * .6; m.add(box((x, 0, z - .25), (1.4, 1.3, .3)), DARK, .03 if near else 0)
    for s in (-.25, .25): m.add(cyl((x, s, z - .4), (x, s * .4, z - 17), .025 if near else .05, n=3, cap0=False, cap1=False), DARK, angle=130)
    m.add(box((x, 0, z - 17.3), (.4, .3, .7)), Y, .05 if near else 0)


def ac_cluster(m, near):
    g = st(0xc4c6c2, .55, .25); b = .025 if near else 0
    for x, y, w, d, h in ((-1.55, -.8, 1.9, 1.5, 1.45), (.75, -.8, 1.9, 1.5, 1.45), (-.4, 1.25, 3.6, 1.4, 1.75)):
        m.add(box((x, y, .3 + h / 2), (w, d, h)), g, b); m.add(box((x, y, .15), (w * .9, d * .9, .3)), DARK)
        fans = (0,) if w < 3 else (-.9, .9)
        for f in fans:
            m.add(disc((x + f, y, .305 + h + .07), (0, 0, 1), .52, 16 if near else 6), BLACK, solid=False)
            if near: m.add(lathe([(.60, .3 + h - .01), (.60, .3 + h + .11), (.53, .3 + h + .11), (.52, .3 + h + .05)], 16, (x + f, y), False, False), g, angle=40); [m.add(box((x + f, y, .3 + h + .085), (.98, .11, .012), a), DARK) for a in (.3, .3 + pi / 3, .3 + 2 * pi / 3)]
        if near:
            for s in (-1, 1):
                for k in range(6): m.add(box((x, y + s * (d / 2 + .006), .52 + k * (h - .4) / 6), (w * .82, .02, .09), 0), DARK)
    pts = [(1.75, -.8, .95), (2.35, -.8, .95), (2.5, -.65, .95), (2.5, 1.1, .95), (2.35, 1.25, .95), (1.4, 1.25, .95)] if near else [(1.7, -.8, .95), (2.45, -.8, .95), (2.45, 1.25, .95), (1.4, 1.25, .95)]; m.add(tube(pts, .22, 10 if near else 4, False, False), STEEL, angle=60, solid=False)
    if near:
        for y in (-1.75, 2.15): m.add(tube([(-2.4, y, .12), (2.6, y, .12)], .05, 6), st(0x2b2b2b, .8), angle=60)


def water_tank(m, near):
    n = 24 if near else 8; c = st(0xe2dfd4, .55)
    if near: prof = [(1.05, .5)] + [p for i in range(5) for p in ((1.05, .62 + i * .36), (1.10, .68 + i * .36), (1.10, .80 + i * .36), (1.05, .86 + i * .36))] + [(1.03, 2.42), (.75, 2.66), (.34, 2.78), (.33, 2.9), (.28, 2.93)]
    else: prof = [(1.07, .5), (1.07, 2.42), (.33, 2.85)]
    m.add(lathe(prof, n), c, angle=34)
    for x in (-.8, 0, .8): m.add(box((x, 0, .42), (.10, 2.2, .14)), STEEL, .008 if near else 0)
    for x in (-.8, .8):
        for y in (-.9, .9): m.add(box((x, y, .18), (.12, .12, .36)), STEEL if not near else CONC)
    if near: m.add(tube([(1.04, 0, .7), (1.3, 0, .7), (1.35, 0, .62), (1.35, 0, .02)], .04, 8), WHITE, angle=60); m.add(cyl((1.18, 0, .66), (1.18, 0, .82), .05, n=8), st(0xb03024, .5))


def cone(m, near):
    n = 16 if near else 6; o, w = st(0xe04a12, .55), st(0xeeeeea, .3); r = lambda z: .14 - .115 * (z - .03) / .72
    for a, b, s in ((.03, .30, o), (.30, .44, w), (.44, .52, o), (.52, .62, w), (.62, .75, o)): m.add(lathe([(r(a), a), (r(b), b)], n, cap0=False, cap1=b == .75), s, angle=80 if not near else 50)
    m.add(extrude(rrect(.40, .40, .05, 2), 0, .035, 'z') if near else box((0, 0, .017), (.4, .4, .035)), RUBBER, .008 if near else 0)


# id: builder, occlusion distance, stands on the ground
PROPS = dict(palm=(palm, 1.6, True), ghaf=(ghaf, 1.6, True), lampSingle=(lamp_single, .5, True), lampDouble=(lamp_double, .5, True), lampShort=(lamp_short, .5, True), signal=(signal_mast, .5, True), busShelter=(bus_shelter, 1.5, True), bollard=(bollard, .3, True), parkingMeter=(parking_meter, .4, True),
             guardrail=(guardrail, .4, True), jersey=(jersey, .6, True), radar=(radar, .5, True), tollGantry=(toll_gantry, 1, True), signGantry=(sign_gantry, .8, True), metroPier=(pier, 2.5, True), metroDeck=(deck, 2, False), metroCar=(metro_car, 1, False), petrolCanopy=(petrol, 4, True), crane=(crane, 2, True), acCluster=(ac_cluster, 1, True), waterTank=(water_tank, 1, True), cone=(cone, .3, True))

if __name__ == '__main__':
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); reset(); t0 = time.time(); objs = []
    for i in ids or PROPS:
        f, dist, g = PROPS[i]; n = []
        for lod in ('near', 'far'): m = Model(); rng = np.random.default_rng(7); f(m, lod == 'near'); ob, t = to_object(f'{i}_{lod}', m, dist, 48, g); n.append(t)
        print(f'[props] {i:13s} near {n[0]:5d} far {n[1]:4d}', flush=True)
    export(os.path.join(out, 'props.glb')); print(f'[props] {time.time() - t0:.1f}s')
