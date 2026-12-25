"""Blender side of people.py: reduce, unfold, bake, cloth. Arrays use the axes of the clay (x left, y up, z forward, cm). Blender gets x, -z, y."""
import bpy, os, math
import numpy as np


def scene(threads=4):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = threads; s.world = bpy.data.worlds.new('w'); return s


B = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
G = lambda V: np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)


def obj(V, T, name='x', attrs=None, smooth=True):
    """attrs: values per vertex, kept through reduce() and cuts."""
    me = bpy.data.meshes.new(name); T = np.asarray(T); n = T.shape[1]; me.vertices.add(len(V)); me.vertices.foreach_set('co', B(np.asarray(V)).astype(np.float32).ravel()); me.loops.add(T.size); me.loops.foreach_set('vertex_index', T.astype(np.int32).ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, T.size, n, dtype=np.int32)); me.update(calc_edges=True)
    for k, a in (attrs or {}).items():
        a = np.asarray(a, np.float32); a = a[:, None] if a.ndim == 1 else a
        for i in range(a.shape[1]): me.attributes.new(f'{k}.{i}', 'FLOAT', 'POINT').data.foreach_set('value', a[:, i])
    me.polygons.foreach_set('use_smooth', np.full(len(T), smooth)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def arrays(o, mod=False):
    """Vertices, triangles, attributes."""
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh() if mod else o.data; V = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); me.calc_loop_triangles(); T = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); A = {}
    for a in me.attributes:
        if a.domain == 'POINT' and a.data_type == 'FLOAT' and '.' in a.name and a.name[0] != '.': v = np.zeros(len(me.vertices), np.float32); a.data.foreach_get('value', v); k, i = a.name.rsplit('.', 1); A.setdefault(k, {})[int(i)] = v
    return G(V.reshape(-1, 3)).astype(np.float64), T.reshape(-1, 3), {k: np.stack([v[i] for i in sorted(v)], 1) for k, v in A.items()}


def drop(*l):
    for o in l: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)


def reduce(V, T, n, w=None, attrs=None, sym=False):
    """Collapse edges down to n triangles. w = 0..1 per vertex, high keeps detail."""
    o = obj(V, T, 'r', attrs); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(T)); m.use_collapse_triangulate = True; m.use_symmetry = sym; m.symmetry_axis = 'X'
    if w is not None:
        g = o.vertex_groups.new(name='w'); lv = np.round((1 - np.clip(w, 0, 1)) * 20).astype(int)
        for k in np.unique(lv): g.add(np.nonzero(lv == k)[0].tolist(), float(k / 20), 'REPLACE')
        m.vertex_group = 'w'; m.vertex_group_factor = 1
    r = arrays(o, True); drop(o); return r


def edit(o):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT')


def unfold(V, T, seg, side=None):
    """UV per corner (F, 3, 2) with one island per segment number. side = extra seams, between triangles with 1 and with 2. Lengths stay true: 1 = 1 cm on average."""
    o = obj(V, T, 'u'); me = o.data; me.uv_layers.new(name='UVMap'); nf = len(T); E = np.zeros(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); key = lambda a, b: np.minimum(a, b) * len(V) + np.maximum(a, b)
    ek = key(E[:, 0], E[:, 1]); order = np.argsort(ek); s = np.zeros(len(E), bool); f = np.repeat(np.arange(nf), 3); tk = key(T.ravel(), np.roll(T, -1, 1).ravel()); ei = order[np.searchsorted(ek[order], tk)]; o2 = np.argsort(ei, kind='stable'); ei, f = ei[o2], f[o2]; m = ei[1:] == ei[:-1]; a, b = f[1:][m], f[:-1][m]; s[ei[1:][m]] = (seg[a] != seg[b]) | ((side[a] * side[b] == 2) if side is not None else False)
    me.edges.foreach_set('use_seam', s); best = None; A3 = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    for method in ('ANGLE_BASED', 'CONFORMAL', 'MINIMUM_STRETCH'):  # a method can fail on one shape, so the most even result wins
        edit(o); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method=method, margin=0, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT'); uv = np.zeros(nf * 6, np.float32); o.data.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(nf, 3, 2).astype(float); e1, e2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; r = (e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / A3; good = np.average(np.abs(np.log(np.clip(r / np.average(np.clip(r, 0, None), weights=A3), 1e-3, 1e3))), weights=A3)
        if best is None or good < best[0]: best = good, uv
        if good < .35: break
    uv = best[1]; drop(o)
    # true size and upright islands
    isl = islands(T, uv)
    for k in np.unique(isl):
        i = isl == k; P = V[T[i]]; q = uv[i]; a3 = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1).sum(); e1, e2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; a2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum(); q = q * math.sqrt(a3 / max(a2, 1e-12))
        X = q.reshape(-1, 2); X = X - X.mean(0); Y = P.reshape(-1, 3)[:, 1]; g = X.T @ (Y - Y.mean())
        if np.linalg.norm(g) > 1e-6: g = g / np.linalg.norm(g); X = X @ np.array([[g[1], g[0]], [-g[0], g[1]]])
        uv[i] = X.reshape(-1, 3, 2)
    return uv, isl


def calm(T, seg, n=3):
    """Majority vote among neighbours, so that borders between segments run without spikes."""
    k = np.sort(np.stack([T, np.roll(T, -1, 1)], -1).reshape(-1, 2), 1); k = k[:, 0] * (T.max() + 1) + k[:, 1]; f = np.repeat(np.arange(len(T)), 3); o = np.argsort(k, kind='stable'); k, f = k[o], f[o]; m = k[1:] == k[:-1]; a, b = f[1:][m], f[:-1][m]; seg = seg.copy(); K = seg.max() + 1
    for _ in range(n): c = np.zeros((len(T), K)); np.add.at(c, (a, seg[b]), 1); np.add.at(c, (b, seg[a]), 1); c[np.arange(len(T)), seg] += .5; seg = c.argmax(1)
    return seg


def islands(T, uv):
    """Island number per triangle: triangles that share a vertex and its UV."""
    k = np.column_stack([T.ravel(), np.round(uv.reshape(-1, 2) * 1e5).astype(np.int64)]); _, c = np.unique(k, axis=0, return_inverse=True); c = c.reshape(-1, 3); p = np.arange(c.max() + 1)
    while True:
        m = p[c].min(1); q = p.copy(); np.minimum.at(q, c.ravel(), np.repeat(m, 3)); q = q[q]
        if (q == p).all(): break
        p = q
    return np.unique(p[c[:, 0]], return_inverse=True)[1]


def pack(uv, isl, scale=None, size=1024, pad=6, tries=40):
    """Shelf packing into 0..1. scale = wish per island. Returns new UV and texels per cm."""
    n = isl.max() + 1; lo = np.array([uv[isl == k].reshape(-1, 2).min(0) for k in range(n)]); hi = np.array([uv[isl == k].reshape(-1, 2).max(0) for k in range(n)]); w = (hi - lo) * (np.ones(n) if scale is None else scale)[:, None]; order = np.argsort(-w[:, 1])
    def lay(s):
        pos = np.zeros((n, 2)); sky = [(0, 0, size)]  # skyline: x, y, width
        for k in order:
            a, b = np.ceil(w[k] * s) + pad; best = None
            for i in range(len(sky)):
                x = sky[i][0]; y = 0; r = a; j = i
                if x + a > size: break
                while r > 0: y = max(y, sky[j][1]); r -= sky[j][2]; j += 1
                if y + b <= size and (best is None or (y + b, x) < best[:2]): best = (y + b, x, y)
            if best is None: return None
            x, y = best[1], best[2]; pos[k] = x, y; new = []
            for q in sky:
                l, r2 = q[0], q[0] + q[2]
                if l < x: new.append((l, q[1], min(r2, x) - l))
                if r2 > x + a: new.append((max(l, x + a), q[1], r2 - max(l, x + a)))
            sky = sorted(new + [(x, y + b, a)])
        return pos
    a, b = 0, size / max(w.max(), 1e-6); keep = None
    for _ in range(tries):
        m = (a + b) / 2; p = lay(m)
        if p is None: b = m
        else: a, keep = m, p
    k = isl; return ((uv - lo[k][:, None]) * ((np.ones(n) if scale is None else scale)[k] * a)[:, None, None] + keep[k][:, None] + pad / 2) / size, a


def raster(T, uv, size, vals, grow=6):
    """Values per vertex or per corner (F, 3, k) into a picture, rows start at v = 0. Returns picture and mask, the picture runs on past the edges."""
    v = vals[T] if vals.ndim == 2 else vals; img = np.zeros((size, size, v.shape[2]), np.float32); mask = np.zeros((size, size), bool); P = uv * size - .5
    for t in range(len(T)):
        a, b, c = P[t]; x0, y0 = np.maximum(np.floor(P[t].min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(P[t].max(0)).astype(int) + 1, size); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); u = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; m = (u >= -.02) & (w >= -.02) & (u + w <= 1.02); img[Y[m], X[m]] = (1 - u - w)[m][:, None] * v[t, 0] + u[m][:, None] * v[t, 1] + w[m][:, None] * v[t, 2]; mask[Y[m], X[m]] = True
    return grow_edges(img, mask, grow), mask


def grow_edges(img, mask, n):
    img = img.copy(); m = mask.copy()
    for _ in range(n):
        s = np.zeros_like(img); c = np.zeros(m.shape, np.float32)
        for dy, dx in [(0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)]: q = np.roll(m, (dy, dx), (0, 1)); s += np.roll(img, (dy, dx), (0, 1)) * q[..., None]; c += q
        f = ~m & (c > 0); img[f] = s[f] / c[f][:, None]; m |= f
    return img


def bake(hi, lo, uv, size, reach=.6, ao=True, samples=48, dist=6., extra=(), margin=8):
    """hi, lo = (V, T). Returns tangent space normals and occlusion as (size, size, 3 + 1) in 0..1, rows start at v = 0."""
    s = bpy.context.scene; H = obj(*hi, 'hi'); L = obj(*lo, 'lo'); me = L.data; me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype(np.float32).ravel()); X = [obj(*e, 'e') for e in extra]; m = bpy.data.materials.new('b'); m.use_nodes = True; me.materials.append(m); nd = m.node_tree.nodes.new('ShaderNodeTexImage'); m.node_tree.nodes.active = nd; out = np.zeros((size, size, 4), np.float32); s.world.light_settings.distance = dist
    for kind in ['NORMAL'] + (['AO'] if ao else []):
        im = bpy.data.images.new(kind, size, size, float_buffer=True, is_data=True); im.colorspace_settings.name = 'Non-Color'; nd.image = im; s.cycles.samples = samples if kind == 'AO' else 4; bpy.ops.object.select_all(action='DESELECT'); H.select_set(True); L.select_set(True); bpy.context.view_layer.objects.active = L; L.hide_render = False
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=reach, max_ray_distance=reach * 2.2, margin=margin, margin_type='EXTEND', use_clear=True, normal_space='TANGENT'); p = np.zeros(size * size * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(size, size, 4); bpy.data.images.remove(im)
        if kind == 'NORMAL': out[..., :3] = p[..., :3]
        else: out[..., 3] = p[..., 0]
    if not ao: out[..., 3] = 1
    drop(H, L, *X); bpy.data.materials.remove(m); return out


def cut_plane(V, T, at, n, attrs=None):
    """Remove what lies on the side of n, with a clean edge."""
    import bmesh
    o = obj(V, T, 'c', attrs); b = bmesh.new(); b.from_mesh(o.data); co = B(np.array([at], float))[0]; no = B(np.array([n], float))[0]; bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=co, plane_no=no, clear_outer=True, dist=1e-4); bmesh.ops.triangulate(b, faces=b.faces[:]); b.to_mesh(o.data); b.free(); r = arrays(o); drop(o); return r


def normals(V, T, w=None):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, T[:, i], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def tree(V, T):
    from mathutils.bvhtree import BVHTree
    return BVHTree.FromPolygons(V.tolist(), T.tolist())


def ao_verts(V, T, N, solids=(), rays=48, dist=12., seed=1):
    """Open sky per vertex, 0..1, for meshes without a texture."""
    from mathutils import Vector
    t = [tree(V, T)] + [tree(*s) for s in solids]; r = np.random.default_rng(seed); D = r.normal(size=(rays, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); out = np.zeros(len(V))
    for i in range(len(V)):
        d = D * np.sign(D @ N[i])[:, None]; w = d @ N[i]; p = Vector(V[i] + N[i] * .15); h = 0
        if not w.sum() > 0: out[i] = 1; continue
        for k in range(rays):
            if any(q.ray_cast(p, Vector(d[k]), dist)[0] is not None for q in t): h += w[k]
        out[i] = 1 - h / w.sum()
    return out
