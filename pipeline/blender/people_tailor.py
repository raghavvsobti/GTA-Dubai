"""Clothes for the second hero: cut from the volume of his own body, hung on him with the cloth simulation of Blender while he lets his arms down, and carried back to the pose at rest.
Every garment is own work. usage: see people_hero2.py"""
import bpy, bmesh
import numpy as np
from scipy.spatial import cKDTree
import people_form as F
from people_avatar import smooth, soft_normals, weld

unit = F.unit; AT = F.AT; B2 = lambda V: np.column_stack([V[:, 0], -V[:, 2], V[:, 1]]) / 100; C2 = lambda P: np.column_stack([P[:, 0], P[:, 2], -P[:, 1]]) * 100


def obj(name, V, T): me = bpy.data.meshes.new(name); me.from_pydata(B2(np.asarray(V, float)).tolist(), [], [list(map(int, t)) for t in T]); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def points(me): q = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', q); return C2(q.reshape(-1, 3).astype(float))
def faces(me): return [tuple(p.vertices) for p in me.polygons]
def drop(o): me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
def tris(F4): return np.array([t for f in F4 for t in ([f] if len(f) == 3 else [(f[0], f[k], f[k + 1]) for k in range(1, len(f) - 1)])])


def closed(V, T):
    """Holes get a lid, vertices at one place become one."""
    o = obj('c', V, T); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0004); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(o.data); b.free(); r = points(o.data), np.array(faces(o.data)); drop(o); return r


def voxel(V, T, size):
    o = obj('v', V, T); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size / 100; m.use_smooth_shade = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = bpy.data.meshes.new_from_object(e); r = points(me), faces(me); bpy.data.meshes.remove(me); drop(o); return r


def rings(n, F4):
    from scipy.sparse import coo_matrix
    E = np.array([(f[i], f[(i + 1) % len(f)]) for f in F4 for i in range(len(f))]); E = np.vstack([E, E[:, ::-1]]); A = coo_matrix((np.ones(len(E)), E.T), (n, n)).tocsr(); A.data[:] = 1; d = np.asarray(A.sum(1)).ravel(); return A, d
def even(V, F4, n, k=.5, w=None):
    A, d = rings(len(V), F4); w = 1 if w is None else w[:, None]
    for _ in range(n): V = V + ((A @ V) / np.maximum(d, 1)[:, None] - V) * k * w
    return V


def bloat(V, F4, d): N = soft_normals(V, tris(F4), np.arange(len(V))); return V + N * (d if np.isscalar(d) else d[:, None])


def loose(V, T, far, back, size=1.1, soft=12):
    """The body with a wide skin round it: hollows between the muscles close, as cloth spans them."""
    P, Q = voxel(V, T, size); P = bloat(P, Q, far); P, Q = voxel(P, tris(Q), size); P = even(P, Q, 4); P = bloat(P, Q, -back); P, Q = voxel(P, tris(Q), size); return even(P, Q, soft), Q


def cut(V, F4, planes):
    """Cuts along planes: (point, normal, which) keeps the side against the normal. which = function of the middle of a face, True where the plane counts."""
    o = obj('k', V, F4); b = bmesh.new(); b.from_mesh(o.data)
    for p, n, on, *only in planes:
        fs = [f for f in b.faces if on is None or on(C2(np.array([f.calc_center_median()]))[0])]; vs = {v for f in fs for v in f.verts}; es = {e for f in fs for e in f.edges}; p_, n_ = B2(np.array([p], float))[0], B2(np.array([n], float))[0]; bmesh.ops.bisect_plane(b, geom=[*fs, *vs, *es], dist=.0008, plane_co=p_, plane_no=n_ / np.linalg.norm(n_)); b.faces.ensure_lookup_table()
        if only: continue
        gone = [f for f in b.faces if (on is None or on(C2(np.array([f.calc_center_median()]))[0])) and (np.array(f.calc_center_median()) - p_) @ n_ > 0]; bmesh.ops.delete(b, geom=gone, context='FACES')
    bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(o.data); b.free(); r = points(o.data), np.array(faces(o.data)); drop(o); return r


def biggest(V, T):
    from people_make import islands
    k = islands(T, len(V)); T = T[k == np.bincount(k).argmax()]; u, i = np.unique(T, return_inverse=True); return V[u], i.reshape(-1, 3)


def isotropic(V, T, size, rounds=3):
    """Triangles of one size, the open edges stay."""
    o = obj('i', V, T); b = bmesh.new(); b.from_mesh(o.data); L = size / 100
    for _ in range(rounds):
        for e in b.edges: pass
        long = [e for e in b.edges if e.calc_length() > L * 1.35]; bmesh.ops.subdivide_edges(b, edges=long, cuts=1); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.collapse  # noqa
        short = [e for e in b.edges if e.calc_length() < L * .62 and not e.is_boundary and not any(v.is_boundary for v in e.verts)]; seen = set(); pick = []
        for e in short:
            if any(v in seen for v in e.verts): continue
            pick.append(e); [seen.update(w for f in v.link_faces for w in f.verts) for v in e.verts]
        bmesh.ops.collapse(b, edges=pick, uvs=False); bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=1e-5); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.beautify_fill(b, faces=b.faces, edges=[e for e in b.edges if not e.is_boundary]); bmesh.ops.smooth_vert(b, verts=[v for v in b.verts if not v.is_boundary], factor=.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    b.to_mesh(o.data); b.free(); r = points(o.data), np.array(faces(o.data)); drop(o); return r


def carry(V, body, W, k=10):
    """Weights of the nearest skin, softened."""
    d, i = cKDTree(body).query(V, k=k); w = 1 / (d + .4) ** 2; w /= w.sum(1, keepdims=True); return (W[i] * w[..., None]).sum(1)


def soften(W, T, n, k=.6):
    A, d = rings(len(W), T)
    for _ in range(n): W = W + ((A @ W) / np.maximum(d, 1)[:, None] - W) * k
    return W / W.sum(1, keepdims=True)


def hang(V, T, rest, bodies, frames=70, quality=8, mass=.25, bend=.4, tension=25, gap=.35, pin=None, drag=5., wind=None, shear=8, still=20):
    """Cloth simulation. bodies = list of (places per frame key [K, n, 3], T): solid things that move through their keys while the cloth follows. rest = places that give the lengths of the threads. pin = 0..1 per vertex."""
    s = bpy.context.scene; s.frame_start = 1; s.frame_end = frames; made = []
    for P, t in bodies:
        o = obj('body', P[0], t); made.append(o); m = o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = gap / 100; o.collision.cloth_friction = 12; o.collision.damping = .4; o.collision.use_culling = False
        if len(P) > 1:
            o.shape_key_add(name='Basis'); 
            for i, q in enumerate(P[1:]): k = o.shape_key_add(name=f'k{i}'); k.data.foreach_set('co', B2(q).astype(np.float32).ravel())
            K = o.data.shape_keys; K.use_relative = False
            for i, kb in enumerate(K.key_blocks): kb.interpolation = 'KEY_LINEAR'
            fr = [kb.frame for kb in K.key_blocks]; K.eval_time = fr[0]; K.keyframe_insert('eval_time', frame=2); K.eval_time = fr[-1]; K.keyframe_insert('eval_time', frame=frames - still); o.modifiers.move(o.modifiers.find('c'), len(o.modifiers) - 1)
    o = obj('cloth', V, T); made.append(o); o.shape_key_add(name='Basis'); r = o.shape_key_add(name='rest'); r.data.foreach_set('co', B2(rest).astype(np.float32).ravel()); r.value = 0
    m = o.modifiers.new('cloth', 'CLOTH'); q = m.settings; q.quality = quality; q.mass = mass; q.tension_stiffness = q.compression_stiffness = tension; q.shear_stiffness = shear; q.bending_model = 'ANGULAR'; q.bending_stiffness = bend; q.tension_damping = q.compression_damping = 12; q.shear_damping = 8; q.bending_damping = .6; q.air_damping = drag; q.rest_shape_key = r; q.time_scale = 1.
    c = m.collision_settings; c.use_collision = True; c.collision_quality = 4; c.distance_min = .002; c.use_self_collision = True; c.self_distance_min = .0025; c.self_friction = 6; c.damping = .6
    if pin is not None: g = o.vertex_groups.new(name='pin'); [g.add([int(i)], float(pin[i]), 'REPLACE') for i in np.flatnonzero(pin > .01)]; q.vertex_group_mass = 'pin'; q.pin_stiffness = 2
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): s.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); out = points(e.data)
    for o in made: K = o.data.shape_keys; drop(o)
    return out


def column(far=0.):
    """The neck, closed at both ends."""
    n = 28; a = np.arange(n) / n * 2 * np.pi; R = []
    for y, z, rx, rz in ((136, -4, 5.5, 5), (143, -3, 6.6, 5.6), (148, -1.6, 6.2, 5.4), (153, -.4, 6.0, 5.4), (160, .8, 6.0, 5.6)): R.append(np.column_stack([np.sin(a) * (rx + far), np.full(n, y), z + np.cos(a) * (rz + far)]))
    V = np.vstack(R + [[[0, 136, -4], [0, 160, .8]]]); T = [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n) for k in range(4) for i in range(n)] + [(k * n + i, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(4) for i in range(n)] + [(i, 5 * n, (i + 1) % n) for i in range(n)] + [(4 * n + i, 4 * n + (i + 1) % n, 5 * n + 1) for i in range(n)]; return V, np.array(T)
def with_neck(V, T): v, t = column(); return np.vstack([V, v]), np.vstack([T, t + len(V)])


NECK = 151.2  # height of the neckline at the back
SLEEVE = .72  # where the sleeve ends, 1 = at the elbow
def shirt(V, T):
    """The open overshirt in the pose at rest: a wide skin round the trunk and the arms, open at the front, short sleeves on the upper arm, a hem at the hips."""
    P, Q = loose(*with_neck(V, T), 4.2, 3.15, 1.0, 10); P = np.array(P); k = smooth(112, 86, P[:, 1]) * smooth(27, 25, np.abs(P[:, 0])); c = P * [1, 0, 1] + [0, 0, 1.5]; P += c / np.maximum(np.linalg.norm(c, axis=1), 1)[:, None] * (k * .5)[:, None]
    for s, g in F.SIDES: a, e = AT['arm' + s], AT['fore' + s]; d = e - a; t = (P - a) @ d / (d @ d); r = P - a - t[:, None] * d; P += r / np.maximum(np.linalg.norm(r, axis=1), 1)[:, None] * (.75 * smooth(.35, .7, t) * (P[:, 0] * g > 23))[:, None]
    front = lambda c: c[2] > 1; pl = []
    for s, g in F.SIDES: a, e = AT['arm' + s], AT['fore' + s]; d = e - a; pl.append((a + d * SLEEVE, d, lambda c, g=g: c[0] * g > 24))
    pl += [([0, NECK, -5], [0, 1, .50], lambda c: abs(c[0]) < 14 and c[1] > 132), ([0, 81, 0], [0, -1, .03], None), ([0, 100, 0], [1, 0, 0], front, 1)]
    for _, g in F.SIDES: pl.append(([g * 4.2, 125, 0], [-g, -.04, 0], lambda c, g=g: c[2] > 1 and c[0] * g > 0))
    P, T = biggest(*cut(P, Q, pl)); return P, T


def jeans(V, T, W):
    """Straight trousers: on the hips, close at the thigh, one width from the knee down, longer than the leg. Cut while the legs stand apart, so that the crotch is free."""
    M = F.pose({'leg' + s: F.turn([0, 0, 1], 11 * g) for s, g in F.SIDES}); o = -F.LEG; X = F.bend(V, W, M); P, Q = loose(X, T, 1.4, .8, .7, 6); P = np.array(P); at = lambda n: M[F.NAMES.index(n)][:, :3] @ AT[n] + M[F.NAMES.index(n)][:, 3]
    pl = [([0, 97.5, 0], [0, 1, .03], lambda c: abs(c[0]) < 26 and c[1] > 85)]
    for s, g in F.SIDES:
        h, k, f = at('leg' + s), at('shin' + s), at('foot' + s); u = unit(f - k); own = (P[:, 0] * g > 0) & (P[:, 1] < 74); q = (P - k) @ u; c = k + q[:, None] * u; d = P - c; r = np.linalg.norm(d, axis=1); want = np.interp(q, [-28, -14, 0, 18, 32, 44], [0, 6.2, 6.3, 6.3, 6.4, 7.0]); w = own * smooth(-24, -10, q); far = np.where((r < want) | (q > 30), want, r); d = d + np.array([0, 0, 1.0]) * smooth(24, 40, q)[:, None] * (w > 0)[:, None]; P += d / np.maximum(r, .1)[:, None] * ((far - r) * w)[:, None]; pl.append(([f[0], o + 6.4, f[2]], [0, -1, .50], lambda c, g=g: c[0] * g > 0 and c[1] < 40))
    P = even(P, Q, 8); P, Q = biggest(*cut(P, Q, pl)); return F.unbend(P, carry(P, X, W, 6), M), Q


def tee(V, T):
    """A plain shirt close to the body. What the overshirt hides goes later."""
    P, Q = loose(*with_neck(V, T), 2.6, 1.85, .8, 8); pl = [([0, 148.6, -4.5], [0, 1, .42], lambda c: abs(c[0]) < 14 and c[1] > 132), ([0, 85.5, 0], [0, -1, .02], None)]
    for _, g in F.SIDES: pl.append(([g * 29.5, 130, 0], [g, -.75, 0], lambda c, g=g: c[0] * g > 18))
    return biggest(*cut(P, Q, pl))


def clear(P, V, T, gap):
    """Points inside a solid thing come out of it."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    b = BVHTree.FromPolygons(V.tolist(), T.tolist()); P = P.copy()
    for i in np.flatnonzero(P[:, 1] < V[:, 1].max() + 1):
        q, n, _, d = b.find_nearest(Vector(P[i]), 4.)
        if q is not None: s = (Vector(P[i]) - q).dot(n); P[i] += np.array(n) * max(0., gap - s) * (d < 3 or s > 0)
    return P


def hemmed(O, Q, n, where):
    """Calm edges: the edge itself runs smoothly, and the cloth beside it follows."""
    A, d = rings(len(O), Q); e = np.sort(np.vstack([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]), 1); e, c = np.unique(e, axis=0, return_counts=True); e = e[c == 1]; c = np.bincount(e.ravel(), minlength=len(O))
    for _ in range(n): Y = (A @ O) / np.maximum(d, 1)[:, None]; Z = np.zeros_like(O); [np.add.at(Z, e[:, a], O[e[:, 1 - a]]) for a in (0, 1)]; Y = np.where(c[:, None] > 0, Z / np.maximum(c, 1)[:, None], Y); O = O + (Y - O) * .5 * where(O)[:, None]
    return O


def make(what, TMP, RB, size):
    """One garment: P = as it is cut, in the pose at rest, O = as it hangs on the standing man."""
    a, n = F.nude(RB); V, T = closed(n.V, n.T); W = carry(V, n.V, n.W, 4); M = F.pose(F.standing()); cv, ct = column(.25); keys = [F.pose(F.standing(k)) for k in np.linspace(0, 1, 7)]
    if what == 'jeans':
        P, Q = isotropic(*jeans(V, T, W), size); _, sh = F.shoes(RB); q = sh.finer(); y = P[:, 1]; rest = P * [1.015, 1, 1.015]; rest[:, 1] = np.where(y < 34, 34 + (y - 34) * 1.045, y); X = P; t = T[V[T].mean(1)[:, 1] > 9]; o = -F.LEG; fl = np.array([[-60, o, -60], [60, o, -60], [60, o, 60], [-60, o, 60.]]); w = np.stack([X, F.bend(X, carry(P, V, W, 6), M)]); O = hang(w[1], Q, rest, [(F.bend(V, W, M)[None], t), (fl[None], np.array([[0, 2, 1], [0, 3, 2]]))], frames=48, pin=np.clip((y - 93) / 3, 0, 1), bend=3., mass=.5, tension=40, gap=.25); sv = F.bend(q.V, q.W, M)
        for _ in range(14): O = hemmed(clear(O, sv, q.T, .35), Q, 1, lambda P: smooth(24, 13, P[:, 1]))
        O = clear(O, sv, q.T, .3)
    elif what == 'tee':
        P, Q = isotropic(*tee(V, T), size); d = np.linalg.norm((P - [0, 147.5, -3]) * [1, .5, 1], axis=1); O = hang(P, Q, P * [1.045, 1.0, 1.045], [(np.stack([F.bend(V, W, k) for k in keys]), T), (cv[None], ct)], frames=50, pin=np.clip(9.5 - d, 0, 1) * (P[:, 1] > 142), bend=.3, mass=.2, gap=.3)
    else:
        P, Q = isotropic(*shirt(V, T), size); fat = V + soft_normals(V, T, np.arange(len(V))) * np.where((np.abs(V[:, 0]) < 24) & (V[:, 1] < 98), .7, np.where(np.abs(V[:, 0]) < 26, .35, .1))[:, None]; rim = np.clip(1.6 - np.maximum(np.abs(np.linalg.norm((P - [0, 147, -3]) * [1, .5, 1], axis=1) - 6) - 1.5, 0) * .8, 0, 1) * (P[:, 1] > 143); rest = P * [1.02, 1.025, 1.02]; O = hang(P, Q, rest, [(np.stack([F.bend(fat, W, k) for k in keys]), T), (cv[None], ct)], frames=75, pin=rim, bend=1.1, mass=.3, still=28); from scipy.spatial import cKDTree; e = np.sort(np.vstack([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]), 1); e, c = np.unique(e, axis=0, return_counts=True); far = cKDTree(P[np.unique(e[c == 1])]).query(P)[0]; O = hemmed(O, Q, 14, lambda _: smooth(3.6, .6, far)); O = clear(O, F.bend(V, W, M), T, .45)
    w = soften(carry(P, V, W, 10), Q, 6); O = even(O, Q, 1, .4); np.savez(f'{TMP}/{what}.npz', P=P, O=O, T=Q, W=w); print(what, len(P), len(Q))


if __name__ == '__main__':
    import sys
    bpy.ops.wm.read_factory_settings(use_empty=True); [make(k, sys.argv[1], sys.argv[2], float(sys.argv[3])) for k in sys.argv[4:]]
