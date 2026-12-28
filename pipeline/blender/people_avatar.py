"""One avatar of the Rocketbox library as pieces for the game: a head and a body on the bones of people_rig.py, with own eyes, finer meshes for close views and open sky per vertex."""
import glob, os
import numpy as np
from people_fbx import Scene
from people_rig import BIP, SEAT, bones, fit, unit, weights

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
HEADY = ('head', 'opacity', 'keffiyeh', 'helmet', 'hat', 'cap')
# shapes of the face: name in the game -> parts of the avatar
SHAPES = dict(blinkL={'AK_09_EyeBlinkLeft': 1}, blinkR={'AK_10_EyeBlinkRight': 1}, jaw={'AK_25_JawOpen': 1}, smile={'AK_44_MouthSmileLeft': 1, 'AK_45_MouthSmileRight': 1, 'AK_07_CheekSquintLeft': .35, 'AK_08_CheekSquintRight': .35}, brow={'AK_03_BrowInnerUp': .7, 'AK_04_BrowOuterUpLeft': .8, 'AK_05_BrowOuterUpRight': .8}, frown={'AK_01_BrowDownLeft': 1, 'AK_02_BrowDownRight': 1},
              aa={'AA_VI_10_aa': 1}, ee={'AA_VI_11_E': 1}, ih={'AA_VI_12_I': 1}, oh={'AA_VI_13_O': 1}, ou={'AA_VI_14_U': 1}, pp={'AA_VI_01_PP': 1}, ff={'AA_VI_02_FF': 1}, ss={'AA_VI_07_SS': 1}, nn={'AA_VI_08_nn': 1})


def weld(V):
    """Vertices at the same place share a number."""
    _, i = np.unique(np.round(V * 200).astype(np.int64), axis=0, return_inverse=True); return i.ravel()


def soft_normals(V, T, w):
    c = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros((w.max() + 1, 3)); [np.add.at(N, w[T[:, k]], c) for k in range(3)]; return (N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9))[w]


class Mesh:
    """Triangles with everything that belongs to a vertex. V, N, uv, W (weights), t, mat per triangle, D = shapes."""
    def __init__(s, V, N, uv, W, T, m, D): s.V, s.N, s.uv, s.W, s.T, s.m, s.D = V, N, uv, W, T, m, D
    def part(s, keep):
        T = s.T[keep]; u, i = np.unique(T, return_inverse=True); return Mesh(s.V[u], s.N[u], s.uv[u], s.W[u], i.reshape(-1, 3), s.m[keep], {k: d[u] for k, d in s.D.items()})

    def finer(s, where=None):
        """Cuts edges in half. New points lie on a curve through the old ones, so round parts become round and the old points stay. where = triangles to refine."""
        T = s.T; where = np.ones(len(T), bool) if where is None else where; w = weld(s.V); S = soft_normals(s.V, T, w); fc = np.cross(s.V[T[:, 1]] - s.V[T[:, 0]], s.V[T[:, 2]] - s.V[T[:, 0]]); fc /= np.maximum(np.linalg.norm(fc, axis=1, keepdims=True), 1e-9); low = np.ones(w.max() + 1); [np.minimum.at(low, w[T[:, k]], (fc * S[T[:, k]]).sum(1)) for k in range(3)]; hard = low[w] < .35; E = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); We = np.sort(w[E], 1); key = We[:, 0].astype(np.int64) * (w.max() + 1) + We[:, 1]; hot = np.unique(key[np.tile(where, 3)]); cut = np.isin(key, hot)
        uE, inv = np.unique(np.sort(E, 1), axis=0, return_inverse=True); inv = inv.ravel(); a, b = uE.T; d = s.V[b] - s.V[a]; ln = np.linalg.norm(d, axis=1, keepdims=True); h = ((d * S[a]).sum(1, keepdims=True) * S[a] - (d * S[b]).sum(1, keepdims=True) * S[b]) / 8; k = np.linalg.norm(h, axis=1, keepdims=True); h *= np.minimum(1, .13 * ln / np.maximum(k, 1e-9)) * (1 - (hard[a] | hard[b])[:, None]); n = s.N[a] + s.N[b]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        o = len(s.V); mid = inv.reshape(3, -1).T + o; c = cut.reshape(3, -1).T; V = np.vstack([s.V, (s.V[a] + s.V[b]) / 2 - h]); out, m = [], []
        cnt = c.sum(1); t3 = cnt == 3
        def add(q, sel): out.append(q); m.append(s.m[sel])
        A, B, C = T[t3].T; x, y, z = mid[t3].T
        for q in ((A, x, z), (x, B, y), (z, y, C), (x, y, z)): add(np.column_stack(q), t3)
        add(T[cnt == 0], cnt == 0)
        for r in range(3):
            i, j, l = r, (r + 1) % 3, (r + 2) % 3; e = (cnt == 1) & c[:, r]; P, Q, R, X_ = T[e][:, i], T[e][:, j], T[e][:, l], mid[e][:, r]; add(np.column_stack([P, X_, R]), e); add(np.column_stack([X_, Q, R]), e)
            e = (cnt == 2) & ~c[:, r]; P, Q, R, y, z = T[e][:, i], T[e][:, j], T[e][:, l], mid[e][:, j], mid[e][:, l]; add(np.column_stack([y, R, z]), e); add(np.column_stack([P, Q, y]), e); add(np.column_stack([P, y, z]), e)
        f = Mesh(V, np.vstack([s.N, n]), np.vstack([s.uv, (s.uv[a] + s.uv[b]) / 2]), np.vstack([s.W, (s.W[a] + s.W[b]) / 2]), np.vstack(out), np.concatenate(m), {k: np.vstack([q, (q[a] + q[b]) / 2]) for k, q in s.D.items()}); return f.part(np.ones(len(f.T), bool))


class Avatar:
    def __init__(s, root, name):
        s.name = name; d = next(iter(glob.glob(f'{glob.escape(root)}/Assets/Avatars/*/{name}'))); s.body = 'c' if 'Child' in name else 'b' if 'Female' in name else 'a'; sc = Scene(f'{d}/Export/{name}_facial.fbx'); m = sc.mesh(); J = {n: w[:3, 3] for n, (_, w) in sc.bones().items()}; s.eye = (J[BIP + 'LEye'] + J[BIP + 'REye']) / 2; k, o = fit(s.body, s.eye); s.scale = k
        T = m['t']; key = np.column_stack([T.ravel(), np.round(m['uv'].reshape(-1, 2) * 65536).astype(np.int64), np.round(m['n'].reshape(-1, 3) * 50).astype(np.int64)]); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); old = T.ravel()[i]; N = m['n'].reshape(-1, 3)[i]; V = m['v'][old] * k + o; w = {n: q[old] for n, q in m['w'].items()}; s.eyes = np.maximum(w[BIP + 'LEye'], w[BIP + 'REye'])
        D = {}
        for n, mix in SHAPES.items(): D[n] = sum(m['shapes']['blendShape1.' + a][old] * f for a, f in mix.items()) * k
        s.mats = [q.split('_', 1)[1].lower() for q in m['mats']]; s.mesh = Mesh(V, N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9), m['uv'].reshape(-1, 2)[i], weights(w, V, s.body), inv.reshape(-1, 3), m['m'], D); s.pic = {}
        for f in glob.glob(d + '/Textures/*'):
            b = os.path.basename(f).lower().rsplit('.', 1)[0].split('_'); s.pic['_'.join(b[1:])] = f
        # the balls of the eyes: place and size, then they go away
        s.ball = {}; on = s.eyes > .5; W = s.mesh.W; NB = list(bones(s.body))
        for q in 'LR':
            p = s.mesh.V[on & (W[:, NB.index('eye' + q)] > .5)]; A = np.column_stack([2 * p, np.ones(len(p))]); x = np.linalg.lstsq(A, (p ** 2).sum(1), rcond=None)[0]; s.ball[q] = x[:3], float(np.sqrt(x[3] + x[:3] @ x[:3]))
        s.mesh = s.mesh.part(~on[s.mesh.T].all(1))

    def split(s):
        """Head and body as separate meshes. A material belongs to the head when most of it hangs on the head or the neck."""
        J = list(bones(s.body)); up = s.mesh.W[:, [J.index('head'), J.index('neck')]].sum(1); h = np.zeros(len(s.mesh.T), bool)
        for i, n in enumerate(s.mats):
            q = s.mesh.m == i
            if q.any(): h |= q & ((n in HEADY) or up[s.mesh.T[q]].mean() > .6)
        return s.mesh.part(h), s.mesh.part(~h)


def sky(V, T, N, solid, rays=40, dist=14.):
    """Open sky per vertex, 0..1. solid = (V, T) that keeps the light away."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromPolygons(solid[0].tolist(), solid[1].tolist()); r = np.random.default_rng(3); D = r.normal(size=(rays, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); key = np.column_stack([np.round(V * 20), np.round(N * 4)]).astype(np.int64); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); out = np.zeros(len(i))
    for a, j in enumerate(i):
        d = D * np.sign(D @ N[j])[:, None]; w = d @ N[j]; p = Vector(V[j] + N[j] * .18); hit = 0
        for k in range(rays):
            q = t.ray_cast(p, Vector(d[k]), dist)
            if q[0] is not None: hit += w[k] * (1 - .6 * q[3] / dist)
        out[a] = 1 - hit / max(w.sum(), 1e-9)
    return out[inv.ravel()]
