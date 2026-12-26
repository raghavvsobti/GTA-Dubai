"""Reads binary FBX files with numpy alone: meshes with uv, bones, weights, face shapes and motion. Written for the avatars of Microsoft Rocketbox."""
import struct, zlib
from collections import defaultdict
import numpy as np

ARR = {'f': '<f4', 'd': '<f8', 'i': '<i4', 'l': '<i8', 'b': 'u1'}; ONE = {'Y': '<h', 'C': '<B', 'I': '<i', 'F': '<f', 'D': '<d', 'L': '<q'}
SEC = 46186158000.  # ticks per second


class Node:
    __slots__ = 'id', 'p', 'kids'
    def __init__(s, i, p, kids): s.id, s.p, s.kids = i, p, kids
    def all(s, n): return [k for k in s.kids if k.id == n]
    def get(s, n): return next((k for k in s.kids if k.id == n), None)
    def val(s, n, d=None): k = s.get(n); return k.p[0] if k and k.p else d
    @property
    def name(s): return s.p[1].split('\0')[0]


def read(path):
    b = open(path, 'rb').read(); assert b[:18] == b'Kaydara FBX Binary', path; ver, = struct.unpack_from('<I', b, 23); H = '<QQQB' if ver >= 7500 else '<IIIB'; hs = struct.calcsize(H)
    def node(o):
        end, n, _, ln = struct.unpack_from(H, b, o)
        if not end: return None, o + hs
        o += hs; nm = b[o:o + ln].decode(); o += ln; P = []
        for _ in range(n):
            t = chr(b[o]); o += 1
            if t in ONE: P.append(struct.unpack_from(ONE[t], b, o)[0]); o += struct.calcsize(ONE[t])
            elif t in ARR: c, e, z = struct.unpack_from('<III', b, o); o += 12; k = z if e else c * np.dtype(ARR[t]).itemsize; raw = b[o:o + k]; P.append(np.frombuffer(zlib.decompress(raw) if e else raw, ARR[t], c)); o += k
            else: k, = struct.unpack_from('<I', b, o); o += 4; raw = b[o:o + k]; o += k; P.append(raw.decode('utf8', 'replace').replace('\0\1', '\0') if t == 'S' else raw)
        K = []
        while o < end:
            c, o = node(o)
            if c is None: break
            K.append(c)
        return Node(nm, P, K), end
    o = 27; K = []
    while True:
        k, o = node(o)
        if k is None: return Node('root', [], K)
        K.append(k)


def euler(r):
    """XYZ order as FBX writes it: X first, then Y, then Z, in degrees."""
    a, b, c = np.moveaxis(np.radians(np.asarray(r, float)), -1, 0); ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c); return np.moveaxis(np.array([[cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc], [cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc], [-sb, sa * cb, ca * cb]]), (0, 1), (-2, -1))


class Scene:
    def __init__(s, path):
        r = s.root = read(path); s.obj = {o.p[0]: o for o in r.get('Objects').kids if o.p}; s.up = defaultdict(list); s.down = defaultdict(list)
        for c in r.get('Connections').kids: a, d = c.p[1], c.p[2]; k = c.p[3] if len(c.p) > 3 else None; s.up[a].append((d, k)); s.down[d].append((a, k))
        s.axes = {q.p[0]: q.p[-1] for q in r.get('GlobalSettings').get('Properties70').kids}; s.models = {i: o for i, o in s.obj.items() if o.id == 'Model'}
    def kids(s, i, kind): return [(s.obj[a], k) for a, k in s.down[i] if a in s.obj and s.obj[a].id == kind]
    def prop(s, o, n, d):
        q = next((q for q in (o.get('Properties70').kids if o.get('Properties70') else []) if q.p[0] == n), None); return np.array(q.p[4:], float) if q else np.array(d, float)
    def parent(s, i): return next((d for d, _ in s.up[i] if d in s.models), None)
    def local(s, i, rot=None, move=None):
        o = s.models[i]; M = np.eye(4); R = s.prop(o, 'Lcl Rotation', [0, 0, 0]) if rot is None else rot; T = s.prop(o, 'Lcl Translation', [0, 0, 0]) if move is None else move; M[:3, :3] = euler(s.prop(o, 'PreRotation', [0, 0, 0])) @ euler(R) @ euler(s.prop(o, 'PostRotation', [0, 0, 0])).T @ np.diag(s.prop(o, 'Lcl Scaling', [1, 1, 1])); M[:3, 3] = T; return M
    def world(s, i, L=None): p = s.parent(i); M = L[i] if L and i in L else s.local(i); return M if p is None else s.world(p, L) @ M

    def mesh(s, pick=None):
        """The mesh with the most polygons: places in the world, corners per triangle, uv per corner, material per triangle, weights, face shapes."""
        best = max((o for o in s.obj.values() if o.id == 'Geometry' and o.p[2] == 'Mesh' and (pick is None or pick(o))), key=lambda o: len(o.val('PolygonVertexIndex'))); g = best.p[0]; mi = next(d for d, _ in s.up[g] if d in s.models); W = s.world(mi); G = np.eye(4); G[:3, :3] = euler(s.prop(s.models[mi], 'GeometricRotation', [0, 0, 0])) @ np.diag(s.prop(s.models[mi], 'GeometricScaling', [1, 1, 1])); G[:3, 3] = s.prop(s.models[mi], 'GeometricTranslation', [0, 0, 0]); W = W @ G
        V = best.val('Vertices').reshape(-1, 3); I = best.val('PolygonVertexIndex'); uvl = best.get('LayerElementUV'); uv = uvl.val('UV').reshape(-1, 2); ui = uvl.val('UVIndex'); ui = np.arange(len(I)) if ui is None else ui; ml = best.get('LayerElementMaterial'); mt = ml.val('Materials'); same = ml.val('MappingInformationType') == 'AllSame'
        nl = best.get('LayerElementNormal'); N = nl.val('Normals').reshape(-1, 3); ni = nl.val('NormalsIndex'); N = N if ni is None else N[ni]; byv = 'ert' in nl.val('MappingInformationType') and len(N) == len(V)
        T, C, M, st, poly = [], [], [], 0, 0
        for e in np.nonzero(I < 0)[0]:
            c = np.arange(st, e + 1)
            for k in range(1, len(c) - 1): T.append((c[0], c[k], c[k + 1])); M.append(mt[0] if same else mt[poly])
            st = e + 1; poly += 1
        C = np.array(T); idx = np.where(I < 0, ~I, I); mats = [o.name for o, _ in s.kids(mi, 'Material')]; out = dict(v=V @ W[:3, :3].T + W[:3, 3], t=idx[C], uv=uv[ui[C]], n=(N[idx[C]] if byv else N[C]) @ np.linalg.inv(W[:3, :3]), m=np.array(M), mats=mats, polys=poly, W=W)
        w, sh = {}, {}
        for d, _ in s.kids(g, 'Deformer'):
            if d.p[2] == 'Skin':
                for c, _ in s.kids(d.p[0], 'Deformer'):
                    b = next(s.obj[a] for a, _ in s.down[c.p[0]] if a in s.models); q = w.setdefault(b.name, np.zeros(len(V)))
                    if c.val('Indexes') is not None: q[c.val('Indexes')] += c.val('Weights')
            else:
                for c, _ in s.kids(d.p[0], 'Deformer'):
                    for q, _ in s.kids(c.p[0], 'Geometry'): D = np.zeros((len(V), 3)); D[q.val('Indexes')] = q.val('Vertices').reshape(-1, 3); sh[c.name] = D @ W[:3, :3].T
        out.update(w=w, shapes=sh); return out
    def bones(s): return {o.name: (s.models[p].name if (p := s.parent(i)) else None, s.world(i)) for i, o in s.models.items()}

    def motion(s, fps):
        """name -> world matrices of all frames."""
        cur = defaultdict(dict); t1 = 0
        for i, o in s.obj.items():
            if o.id != 'AnimationCurveNode': continue
            tgt = next(((d, k) for d, k in s.up[i] if d in s.models and k in ('Lcl Rotation', 'Lcl Translation')), None)
            if not tgt: continue
            for c, k in s.kids(i, 'AnimationCurve'): t = c.val('KeyTime') / SEC; cur[tgt][k[-1]] = (t, c.val('KeyValueFloat')); t1 = max(t1, t[-1])
        n = int(round(t1 * fps)); ts = np.arange(n + 1) / fps; L = {}
        for i in s.models:
            o = s.models[i]; q = {}
            for k in ('Lcl Rotation', 'Lcl Translation'): d = s.prop(o, k, [0, 0, 0]); c = cur.get((i, k), {}); q[k] = np.stack([np.interp(ts, *c[a]) if a in c else np.full(len(ts), d[j]) for j, a in enumerate('XYZ')], 1)
            M = np.tile(np.eye(4), (len(ts), 1, 1)); M[:, :3, :3] = euler(s.prop(o, 'PreRotation', [0, 0, 0])) @ euler(q['Lcl Rotation']) @ euler(s.prop(o, 'PostRotation', [0, 0, 0])).T @ np.diag(s.prop(o, 'Lcl Scaling', [1, 1, 1])); M[:, :3, 3] = q['Lcl Translation']; L[i] = M
        W = {}
        def w(i):
            if i not in W: p = s.parent(i); W[i] = L[i] if p is None else w(p) @ L[i]
            return W[i]
        return {s.models[i].name: w(i) for i in s.models}, ts
