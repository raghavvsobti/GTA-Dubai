"""People for the game: the cast of the story and the crowd in the streets. Everything here is made in code: clay, cloth, hair, pictures, bones and motion. No downloads, no scans, no photos.
usage: people.py TMP [head hands ... pack]      see people.sh"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import people_bl as bl, people_cloth as pc, people_parts as pp
from people_parts import smooth
from people_sculpt import Clay

TMP = sys.argv[1]; os.makedirs(TMP, exist_ok=True); STEPS = sys.argv[2:]
save = lambda n, **k: np.savez(f'{TMP}/{n}.npz', **k)
load = lambda n: dict(np.load(f'{TMP}/{n}.npz', allow_pickle=True))
t0 = time.time(); say = lambda *a: print(f'[{time.time() - t0:6.1f}]', *a, flush=True)


def png(name, a, alpha=None):
    from PIL import Image
    a = np.clip(a, 0, 1); a = np.repeat(a[..., None], 3, 2) if a.ndim == 2 else a; a = np.dstack([a, alpha]) if alpha is not None else a; Image.fromarray((a[::-1] * 255 + .5).astype(np.uint8)).save(f'{TMP}/{name}.png')


def split_uv(T, uv, attrs):
    """Corners with their own UV become vertices. Returns UV per vertex, triangles, attributes, old index."""
    k = np.column_stack([T.ravel(), np.round(uv.reshape(-1, 2) * 65536).astype(np.int64)]); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); old = T.ravel()[i]; return uv.reshape(-1, 2)[i], inv.reshape(-1, 3), {n: a[old] for n, a in attrs.items()}, old


# ---- heads -----------------------------------------------------------------------------------------------------
def step_head():
    for body, f in (('a', 0.), ('b', 1.)):
        bl.scene(); V, T = pp.head(.1 if 'fast' not in STEPS else .14, f).mesh(); V, T, _ = bl.cut_plane(V, T, [0, -28, 0], [0, -1, 0]); say('head', body, len(T)); ax = np.abs(V[:, 0]); Q = np.column_stack([ax, V[:, 1], V[:, 2]]); d = lambda p, r: np.exp(-(((Q - p) / r) ** 2).sum(1))
        w = .12 + .9 * d(pp.EYE + [0, 0, 1.2], [2.2, 1.3, 1.8]) + .75 * d([0, -7, .8], [2.9, 1.3, 2]) + .6 * d([.6, -4, 1.5], [1.8, 1.2, 1.5]) + .5 * d([8, -1, -9], [1.8, 3.6, 3]); w[V[:, 1] < -14] = .08; w[(V[:, 1] > 5) | (V[:, 2] < -11)] = .05; out = {}
        for lod, n in ((0, 6400), (1, 1100)):
            v, t, _ = bl.reduce(V, T, n, w, sym=True); c = v[t].mean(1); cx = np.abs(c[:, 0]); seg = np.zeros(len(t), int)
            er = (cx > 6.75) & (np.abs(c[:, 1] + 1.3) < 4.2) & (np.abs(c[:, 2] + 9) < 3.2) & (cx > 7.15 - .28 * (c[:, 1] + 1)); seg[er] = 1 + (c[er, 0] > 0); cy, g = pp.slit(c[:, 0]); seg[(cx < 2.5) & (np.abs(c[:, 1] - cy) < .5) & (c[:, 2] < -.55 + -.25 * cx ** 1.2) & (c[:, 2] > -3.5)] = 3; seg[(((c - pp.EYE * [1, 1, 1]) ** 2).sum(1) < 1.5) | (((c - pp.EYE * [-1, 1, 1]) ** 2).sum(1) < 1.5)] = 4
            seg[(seg == 0) & (c[:, 1] < -12.6 - .35 * (c[:, 2] + 4))] = 5
            seg = bl.calm(t, seg); uv, isl = bl.unfold(v, t, seg, np.where(c[:, 2] < -8.2, 1 + (c[:, 0] > 0), 0) if lod else bl.calm(t, 1 + (c[:, 0] > 0) * 1, 2) * (c[:, 2] < -8.2)); area = np.array([seg[isl == k][0] for k in range(isl.max() + 1)]); big = np.argmax(np.bincount(isl) * (area == 0)); m = isl == big; uv[m] = pp.unwarp(uv[m], v, t[m], [0, -2.5, 1], 8, 2.6); uv, _ = bl.pack(uv, isl, np.select([area == 0, area < 3, area == 5], [1., 1.2, .4], .6), 1024); out[lod] = (v, t, uv); say(' low', lod, len(t), 'islands', isl.max() + 1)
        v, t, uv = out[0]; S = 1024; n = bl.bake((V, T), (v, t), uv, S, .35, False)[..., :3]; P, mask = bl.raster(t, uv, S, v, 8); N, _ = bl.raster(t, uv, S, bl.normals(v, t), 8); P2 = P + pp.close_mouth(P.reshape(-1, 3)).reshape(P.shape); col, brow, h = pp.paint_face(S, uv, t, v, P2, N, mask, f, 5 + int(f)); n = pp.relief(n, h, .036); png(f'face_{body}_n', n); png(f'face_{body}_c', (np.clip(col / 1.4, 0, 1)) ** (1 / 2.2), brow); lo = {}
        for lod, (v, t, uv) in out.items():
            hi = (V + pp.close_mouth(V), T) if not lod else None; q = v + pp.close_mouth(v); N = bl.normals(q, t); N0 = bl.normals(v, t); sm = bl.reduce(V, T, 30000)[:2]; ao = bl.ao_verts(v, t, N0, [sm] if 0 else [], 40, 7); Y, Z, ax = q[:, 1], q[:, 2], np.abs(q[:, 0])
            u2, t2, a2, old = split_uv(t, uv, dict(V0=v, V=q, N=N, ao=ao)); lo[f'{lod}'] = dict(uv=u2, T=t2, **a2)
        save(f'head_{body}', **{f'{k}{l}': x for l, d in lo.items() for k, x in d.items()}); say(' baked')


def near_far(name, hi, base, attrs, n, seg, side, size, scale=None, reach=1.0, w=None, dist=6., extra=()):
    """Two levels from base = (V, T), one picture of normals from hi. seg(V, T, A) and side(V, T, A) number the triangles. Returns what goes into the file."""
    out = {}
    for lod in (0, 1):
        v, t, a = bl.reduce(*base, n[lod], w, attrs); sg = bl.calm(t, seg(v, t, a)); sd = side(v, t, a) if side else None; uv, isl = bl.unfold(v, t, sg, sd); uv, k = bl.pack(uv, isl, None if scale is None else np.array([scale[sg[isl == q][0]] for q in range(isl.max() + 1)]), size)
        if not lod: b = bl.bake(hi, (v, t), uv, size, reach, False); b[-6:, -6:, :3] = (.5, .5, 1); png(name + '_n', b[..., :3]); say(' ', name, len(t), 'texel', round(1 / k, 3), 'cm, islands', isl.max() + 1)
        N = bl.normals(v, t); ao = bl.ao_verts(v, t, N, extra, 40, dist); u2, t2, a2, _ = split_uv(t, uv, dict(V=v, N=N, ao=ao, **a)); out.update({f'uv{lod}': u2, f'T{lod}': t2, **{q + str(lod): x for q, x in a2.items()}})
    return out


# ---- arms, shoes, clothes ----------------------------------------------------------------------------------------
def step_arm():
    bl.scene(); V, T = pp.arm(.115).mesh(); J = pp.bones('a'); sh, wr = J['armL'][1], J['handL'][1]; V, T, _ = bl.cut_plane(V, T, sh + pp.ARM * 9, -pp.ARM); say('arm', len(T)); h = (V - wr) @ pp.HAND; w = .06 + .9 * smooth(1, -4, h[:, 1]) - .25 * smooth(-2, -6, h[:, 1]) * smooth(-9, -7, h[:, 1])
    def seg(v, t, a): c = (v[t].mean(1) - wr) @ pp.HAND; N = np.cross(v[t][:, 1] - v[t][:, 0], v[t][:, 2] - v[t][:, 0]) @ pp.HAND; return np.where(c[:, 1] > 2, 2, (N[:, 0] < 0) * 1)
    def side(v, t, a): s, th, _ = pc.along(v[t].mean(1)); return np.where(np.abs(th) > 1.5, 1 + (th > 0), 0) * (s < pc.LS + pc.LE - 2)
    d = near_far('arm', (V, T), (V, T), None, (2100, 420), seg, side, 1024, {0: 1, 1: 1, 2: .45}, .4, w, 3); d.update({f'nail{l}': pp.nail(d[f'V{l}']) for l in (0, 1)}); save('arm', **d)


def step_shoes():
    bl.scene()
    for k in ('formal', 'sneaker'):
        V, T = pp.shoe(k).mesh(); V, T, _ = bl.cut_plane(V, T, [0, 12.5, 0], [0, 1, 0]); say('shoe', k, len(T)); d = near_far(k, (V, T), (V, T), None, (850, 220), lambda v, t, a: np.where(bl.normals(v, t)[t].mean(1)[:, 1] < -.75, 1, 0), lambda v, t, a: np.where(v[t].mean(1)[:, 2] < -1, 1 + (v[t].mean(1)[:, 0] > 9.7), 0), 512, {0: 1, 1: .5}, .4); y = [(d[f'V{l}'][:, 1] < (1.0 if k == 'formal' else 2.35) + .010 * np.clip(d[f'V{l}'][:, 2] - 11, 0, None) ** 2) * 1. for l in (0, 1)]; save(k, sole0=y[0], sole1=y[1], **d)


CLOTH = dict(shirt=(3100, 560), tee=(2300, 440), hoodie=(3300, 600), kurta=(3500, 640), kandura=(3400, 640), blazer=(3100, 580), over=(3100, 580), trousers=(2100, 420), jeans=(2100, 420))
def step_cloth():
    for k in [q for q in CLOTH if q in STEPS] or CLOTH:
        bl.scene(); body = pp.body(.9).mesh(); P, Q, R = pc.make(k, body); say(k, 'fell', len(P)); low = k in ('trousers', 'jeans'); V, T, A = pc.finer(P, Q, dict(R=R)); N = bl.normals(V, T); V = V + N * (pc.trim_legs if low else pc.trim)(k, A['R'])[:, None]; tri = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
        def seg(v, t, a):
            c = a['R'][t].mean(1); _, _, X = pc.along(c); f = (c[:, 2] > -.8) * 1
            return f + 2 * (c[:, 0] > 0) if low else np.where(pc.onarm(X, 1.5) > 0, 2 + (c[:, 0] > 0), f)
        side = None if low else lambda v, t, a: np.where(np.abs(pc.along(a['R'][t].mean(1))[1]) > 1.5, 1 + (pc.along(a['R'][t].mean(1))[1] > 0), 0) * (seg(v, t, a) > 1)
        d = near_far(k, (V, T), (P, tri), dict(R=R), CLOTH[k], seg, side, 1024, None, 1.6, None, 8, [body]); save(k, hiV=V, hiT=T, **d)


# ---- hair and headwear -------------------------------------------------------------------------------------------
def step_hair():
    import people_hair as ph
    bl.scene(); sk = ph.Skull(0.); out = {}; keep = lambda n, l, d: out.update({f'{n}/{l}/{k}': v for k, v in d.items() if k != 'src'}); H = load('head_a')
    c, a = ph.texture(); png('hair_c', c, a); c, a = ph.dots(); png('dots_c', c, a); png('iris_c', ph.iris())
    for n in ('side', 'curly', 'long', 'bun'):
        for l, d in enumerate(ph.style(n, sk if n != 'long' else ph.Skull(1.))):
            d['cut'] = np.full(len(d['V']), .40); k = ph.cap(sk, n, 520 if not l else 130); k['V'] = k['V'] + k['N'] * (.24 if n == 'bun' else .08); k['cut'] = np.zeros(len(k['V'])); b = [ph.bun_core()] if n == 'bun' else []; [q.update(cut=np.zeros(len(q['V']))) for q in b]; keep(n, l, ph.merge([k] + b + [d])); say(n, l, len(out[f'{n}/{l}/T']))
    V, T = sk.c.mesh(); sv, st, _ = bl.reduce(V, T, 3000); h0, t0_ = H['V0'], H['T0']  # shells sit on the skull and on the low face
    for l in (0, 1): v, t = (sv, st) if not l else bl.reduce(V, T, 1500)[:2]; d = ph.shells(v + bl.normals(v, t) * .14, t, ph.scalp, lambda P: .34 + .42 * smooth(3, 9, P[:, 1]), 5 if not l else 2, lay=(0, -.4, -.6)); keep('crop', l, d); say('crop', l, len(d['T']))
    wt = lambda V: np.exp(-((V[:, 1] + 7) / 5) ** 2) * (V[:, 2] > -9) * .9 + .05; Vm, Tm = V, T; mv, mt, _ = bl.reduce(Vm, Tm, 2000, wt(Vm)); mm = mv + pp.close_mouth(mv); mf, mg, _ = bl.reduce(Vm, Tm, 1300, wt(Vm))
    for n, k, hgt, L in (('beard', 'full', lambda P: .42 + .75 * smooth(-7.5, -10.5, P[:, 1]), 6), ('stache', 'stache', lambda P: .42 + 0 * P[:, 0], 6)):
        for l, (v, t) in enumerate(((mv, mt) if n == 'beard' else bl.reduce(Vm, Tm, 5200, wt(Vm))[:2], (mf, mg))):
            d = ph.shells(v + pp.close_mouth(v), t, lambda P, k=k: ph.beard_zone(P, k), hgt, L if not l else 2, .46, .55, (0, -1, .1)); o = v[d['src']]; d.update({'m_' + m: x for m, x in pp.morphs(o, 0., ('open', 'smile', 'round', 'wide', 'long', 'nose', 'heavy')).items()}); keep(n, l, d); say(n, l, len(d['T']))
    keep('eye', 0, ph.eyes(15)); keep('eye', 1, ph.eyes(9)); keep('teeth', 0, ph.teeth()); f, g = ph.glasses(); keep('glasses', 0, f); keep('lens', 0, g); keep('agal', 0, ph.agal())
    for b, f in (('a', 0.), ('b', 1.)): d = ph.lash(f); u, l = pp.lids(d['V'][:, 0], f); k = len(d['V']) // 2; m = np.zeros_like(d['V']); up = d['V'][:k] - pp.EYE; an = np.arcsin(np.clip(u[:k] / 1.32, -1, 1)) - np.arcsin(np.clip(l[:k] / 1.32, -1, 1)); s, c = np.sin(-an * .92), np.cos(-an * .92); m[:k] = np.column_stack([0 * s, up[:, 1] * c + up[:, 2] * s - up[:, 1], up[:, 2] * c - up[:, 1] * s - up[:, 2]]); m[k:, 1] = .08; d['m_blink'] = m; d['cut'] = np.full(len(d['V']), .35); keep('lash_' + b, 0, d)
    save('hair', **out)


HATS = dict(turban=(2600, 420, 512), scarf=(3600, 600, 1024), ghutra=(3000, 500, 512), cap=(1300, 260, 512), helmet=(1100, 220, 256), hood=(800, 200, 512), drape=(2200, 360, 512))
def step_hats():
    import people_hair as ph
    for k in [q for q in HATS if q in STEPS] or HATS:
        bl.scene(); c = dict(turban=ph.turban, scarf=ph.scarf, ghutra=ph.ghutra, cap=lambda: ph.hat('cap'), helmet=lambda: ph.hat('helmet'), hood=pc.hood, drape=ph.drape)[k](); V, T = c.mesh(); n0, n1, S = HATS[k]; say(k, len(T)); zf = dict(hood=-4, drape=0).get(k, -8.5); N = bl.normals(V, T); d = near_far(k, (V, T), (V, T), None, (n0, n1), lambda v, t, a: (v[t].mean(1)[:, 2] > zf) * 1, None, S, None, .5 if k != 'hood' else .2); save(k, **d)


# ---- file -------------------------------------------------------------------------------------------------------
class Glb:
    """Small writer for binary glTF: whole numbers for every value, one skeleton per body, clips and face shapes."""
    def __init__(self): self.j = dict(asset=dict(version='2.0', generator='pipeline/blender/people.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], skins=[], animations=[], materials=[], textures=[], images=[], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization']); self.b = bytearray(); self.seen = {}
    def view(self, raw, stride=None, target=None):
        while len(self.b) % 4: self.b.append(0)
        v = dict(buffer=0, byteOffset=len(self.b), byteLength=len(raw)); v.update({'byteStride': stride} if stride else {}); v.update({'target': target} if target else {}); self.b += raw; self.j['bufferViews'].append(v); return len(self.j['bufferViews']) - 1
    def acc(self, a, kind, norm=False, target=34962, mm=False):
        a = np.ascontiguousarray(a); k = (a.tobytes(), a.shape, a.dtype.str, kind, norm)
        if k in self.seen: return self.seen[k]
        n = a.shape[1] if a.ndim == 2 else 1; size = a.dtype.itemsize * n; pad = -size % 4 if target == 34962 else 0; raw = a.tobytes() if not pad else np.pad(a, ((0, 0), (0, pad // a.dtype.itemsize))).tobytes(); d = dict(bufferView=self.view(raw, size + pad if target == 34962 else None, target), componentType={'i1': 5120, 'u1': 5121, 'i2': 5122, 'u2': 5123, 'u4': 5125, 'f4': 5126}[a.dtype.str[1:]], count=len(a), type=kind)
        if norm: d['normalized'] = True
        if mm: d['min'] = np.atleast_1d(a.min(0)).tolist(); d['max'] = np.atleast_1d(a.max(0)).tolist()
        self.j['accessors'].append(d); self.seen[k] = len(self.j['accessors']) - 1; return self.seen[k]
    def node(self, **k): self.j['nodes'].append(k); return len(self.j['nodes']) - 1
    def picture(self, name):
        for i, m in enumerate(self.j['images']):
            if m['name'] == name: return i
        self.j['images'].append(dict(name=name, mimeType='image/png', bufferView=self.view(open(f'{TMP}/{name}.png', 'rb').read()))); self.j['textures'].append(dict(source=len(self.j['images']) - 1, name=name)); return len(self.j['textures']) - 1
    def material(self, name):
        for i, m in enumerate(self.j['materials']):
            if m['name'] == name: return i
        d = dict(name=name); ex = lambda s: os.path.exists(f'{TMP}/{name}{s}.png')
        if ex('_c'): d['pbrMetallicRoughness'] = dict(baseColorTexture=dict(index=self.picture(name + '_c')))
        if ex('_n'): d['normalTexture'] = dict(index=self.picture(name + '_n'))
        self.j['materials'].append(d); return len(self.j['materials']) - 1
    def mesh(self, name, mat, V, T, N, uv, scale, col=None, x=None, W=None, morph=None, uvk=1.):
        """V in metres. scale = metres for a full number. x = up to four own values per vertex, 0..1."""
        a = dict(POSITION=self.acc(np.round(np.clip(V / scale, -1, 1) * 32767).astype(np.int16), 'VEC3', True, mm=True), NORMAL=self.acc(np.round(N * 127).astype(np.int8), 'VEC3', True), TEXCOORD_0=self.acc(np.round(np.clip(np.column_stack([uv[:, 0], uvk - uv[:, 1]]) / uvk, 0, 1) * 65535).astype(np.uint16), 'VEC2', True)); u8 = lambda q: np.round(np.clip(q, 0, 1) * 255).astype(np.uint8)
        if col is not None: a['COLOR_0'] = self.acc(u8(col), 'VEC4', True)
        if x is not None: a['_X'] = self.acc(u8(np.column_stack([x, np.zeros((len(V), 4 - x.shape[1]))])), 'VEC4', True)
        if W is not None:
            i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = w / w.sum(1, keepdims=True); q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); i = np.where(q > 0, i, 0); a['JOINTS_0'] = self.acc(i.astype(np.uint8), 'VEC4'); a['WEIGHTS_0'] = self.acc(q.astype(np.uint8), 'VEC4', True)
        p = dict(attributes=a, indices=self.acc(T.astype(np.uint16 if len(V) < 65536 else np.uint32).ravel(), 'SCALAR', target=34963), material=self.material(mat)); m = dict(name=name, primitives=[p])
        if morph: p['targets'] = [dict(POSITION=self.acc(np.round(np.clip(d / scale, -1, 1) * 32767).astype(np.int16), 'VEC3', True, mm=True)) for d in morph.values()]; m['extras'] = dict(targetNames=list(morph)); m['weights'] = [0] * len(morph)
        self.j['meshes'].append(m); return len(self.j['meshes']) - 1
    def write(self, path):
        import json, struct
        j = {k: v for k, v in self.j.items() if v != []}; j['buffers'] = [dict(byteLength=len(self.b))]; t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); self.b += b'\0' * (-len(self.b) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(self.b)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(self.b), 0x004E4942) + self.b)


WHITE = (1, 1, 1, 1); BUTTON = (.62, .60, .55, 0); LEATHER = (.045, .022, .012, 0); FLAT = np.array([.998, .002])
def dress(k):
    """One garment with its collar, buttons and turned-in edges, two levels, in the build of body a. Returns V, T, N, uv, colour, ao, place for the weights."""
    src, part = dict(polo=('tee', 0), bib_shirt=('shirt', 1), bib_tee=('tee', 1), vest=('tee', 2)).get(k, (k, 0)); d = load(src); out = []; k = 'shirt' if k == 'bib_shirt' else k
    for l in (0, 1):
        V, T, N, uv, ao, R = (d[f'{q}{l}'] for q in ('V', 'T', 'N', 'uv', 'ao', 'R')); L = []; V = pc.tailor(src, V)
        if src == 'shirt': m = V[T][:, :, 1].min(1) > 97.6; m |= np.abs(V[T][:, :, 0]).min(1) > 21; T = T[m]
        if k in ('blazer', 'over'): V = V + N * .5
        whole = np.unique(np.round(V, 3), axis=0, return_index=True, return_inverse=True); whole = V[whole[1]], whole[2].reshape(-1)[T]
        if part == 1:  # what an open jacket shows
            V = V - N * .7; c = V[T].mean(1); m = ((c[:, 2] > 0) & (np.abs(c[:, 0]) < np.interp(c[:, 1], [86, 104, 146], [9, 7.5, 12])) & (c[:, 1] > (86 if src == 'tee' else 97))) | ((c[:, 1] > 142) & (np.hypot(c[:, 0], c[:, 2] + 1.5) < 8.2)); u = np.unique(T[m]); i = np.zeros(len(V), int); i[u] = np.arange(len(u)); T = i[T[m]]; V, N, uv, ao, R = V[u], N[u], uv[u], ao[u], R[u]
        if part == 2: s, _, X = pc.along(R); m = (pc.onarm(X, -1.2) < 0)[T].all(1); V = V + N * .75; u = np.unique(T[m]); i = np.zeros(len(V), int); i[u] = np.arange(len(u)); T = i[T[m]]; V, N, uv, ao, R = V[u], N[u], uv[u], ao[u], R[u]
        def add(v, t, n=None, u=None, c=WHITE, a=None, at=None, q=1.): n = bl.normals(v, t) if n is None else n; L.append(dict(V=v, T=t, N=n, uv=np.tile(FLAT, (len(v), 1)) if u is None else u, col=np.tile(np.array(c, float), (len(v), 1)), ao=np.full(len(v), q) if a is None else a, at=v if at is None else at))
        # corners were split along the seams, so weld by place to find the real edges
        key = np.unique(np.round(V, 3), axis=0, return_index=True, return_inverse=True); W, Tw = V[key[1]], key[2].reshape(-1)[T]; add(V, T, N, uv, WHITE, ao)
        if not l: p, near, f = pc.lips(W, Tw, bl.normals(W, Tw)); f = np.where(f < len(W), key[1][np.minimum(f, len(W) - 1)], f - len(W) + len(V)); s0 = key[1][near]; q = L[0]; L[0] = dict(V=np.vstack([V, p]), T=np.vstack([T, f]), N=np.vstack([N, N[s0]]), uv=np.vstack([uv, uv[s0]]), col=np.tile(np.array(WHITE, float), (len(V) + len(p), 1)), ao=np.concatenate([ao, ao[s0] * .55]), at=np.vstack([V, p]))
        cl = {'shirt': 'shirt', 'kurta': 'band', 'kandura': 'band', 'polo': 'polo', 'over': 'shirt'}.get(k); RW, RT = whole
        if k == 'over': q = load('shirt'); q1 = np.unique(np.round(q['V0'], 3), axis=0, return_index=True, return_inverse=True); RW, RT = q['V0'][q1[1]] + q['N0'][q1[1]] * .5, q1[2].reshape(-1)[q['T0']]
        if cl: v, t = pc.collar(cl, RW, RT); v, t = bl.reduce(v, t, 90 if l else 620)[:2]; add(v, t, at=np.minimum(v, [99, 146.5, 99]), q=.92)
        if k == 'blazer': v, t = pc.lapel(W, Tw); v, t = bl.reduce(v, t, 120 if l else 900)[:2]; add(v, t, at=np.minimum(v, [99, 146.5, 99]), q=.95)
        if not l and k in ('shirt', 'polo', 'kurta', 'kandura'): add(*pc.buttons(W, Tw, dict(shirt=np.arange(103, 146, 8.4), polo=np.array([134, 138.5]), kurta=np.arange(116, 146, 7.5), kandura=np.arange(112, 146, 8))[k]), c=BUTTON)
        if not l and k == 'blazer': add(*pc.buttons(W, Tw, (108.6,), -.9, 1.0, .25), c=(.03, .025, .02, 0))
        if k == 'hoodie':
            h = dict(load('hood')); h[f'V{l}'] = pc.tailor('hood', h[f'V{l}']); add(h[f'V{l}'], h[f'T{l}'], h[f'N{l}'], None, a=h[f'ao{l}'], at=np.minimum(h[f'V{l}'], [99, 145, 99]))
            if not l:
                for s in (1, -1): from mathutils import Vector; tr = bl.tree(W, Tw); P = []; [P.append(np.array([s * (3.6 + .5 * np.sin(y * .5)), y, (tr.ray_cast(Vector((s * 3.6, y, 40)), Vector((0, 0, -1)))[0] or Vector((0, 0, 9)))[2] + .3])) for y in np.linspace(145, 126, 9)]; a = np.arange(5) / 5 * 6.283; P = np.array(P); v = (P[:, None] + .28 * np.stack([np.cos(a), 0 * a, np.sin(a)], 1)[None]).reshape(-1, 3); i = np.arange(8); t = np.vstack([np.vstack([np.column_stack([i * 5 + q, i * 5 + (q + 1) % 5, i * 5 + 5 + (q + 1) % 5]), np.column_stack([i * 5 + q, i * 5 + 5 + (q + 1) % 5, i * 5 + 5 + q])]) for q in range(5)]); add(v, t, c=(.75, .74, .70, 0))
        if k in ('trousers', 'jeans') and not l: v, t = pc.belt(); add(v, t, c=LEATHER); b = np.array([[-2.3, 97.0], [2.3, 97.0], [2.3, 100.5], [-2.3, 100.5]]); v, t = pc.sheet(np.array([[[-2.3, 100.6, 12.35], [2.3, 100.6, 12.35]], [[-2.3, 96.9, 12.5], [2.3, 96.9, 12.5]]]), .3); add(v + [0, 0, .25], t, c=(.42, .38, .30, 0)); del b
        n = 0; T2 = []
        for q in L: T2.append(q['T'] + n); n += len(q['V'])
        out.append(dict(T=np.vstack(T2), **{q: np.concatenate([z[q] for z in L]) for q in ('V', 'N', 'uv', 'col', 'ao', 'at')}))
    return out


def step_pack():
    import people_anim as pa
    bl.scene(); g = Glb(); S = 2.0; HS = .5; HR = load('hair'); report = {}
    skin = {}
    for body in 'ab':
        J = pp.bones(body); N = list(J); ids = {}; root = g.node(name='rig_' + body, children=[]); g.j['scenes'][0]['nodes'].append(root)
        for n in N: p, at = J[n]; o = J[p][1] if p else np.zeros(3); ids[n] = g.node(name=n + '_' + body, translation=((at - o) / 100).round(5).tolist()); q = g.j['nodes'][ids[p]] if p else g.j['nodes'][root]; q.setdefault('children', []).append(ids[n])
        M = np.tile(np.eye(4, dtype=np.float32), (len(N), 1, 1)); M[:, :3, :3] *= S; M[:, :3, 3] = -np.array([J[n][1] for n in N]) / 100; g.j['skins'].append(dict(name=body, joints=[ids[n] for n in N], skeleton=ids['hips'], inverseBindMatrices=g.acc(M.transpose(0, 2, 1).reshape(-1, 16), 'MAT4', target=None))); skin[body] = len(g.j['skins']) - 1
        for c, (ts, q, m) in pa.bake(body).items():
            A = dict(name=f'{c}_{body}', samplers=[], channels=[]); tt = g.acc(ts.astype(np.float32), 'SCALAR', target=None, mm=True)
            def track(node, path, a): A['samplers'].append(dict(input=tt, output=a, interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=node, path=path)))
            for i, n in enumerate(N):
                if np.abs(np.abs(q[:, i, 3]) - 1).max() > 1e-6: still = np.abs(q[:, i] - q[0, i]).max() < 1e-4; track(ids[n], 'rotation', g.acc(np.round(q[:, i] * 32767).astype(np.int16), 'VEC4', True, None)) if not still else track(ids[n], 'rotation', g.acc(np.round(np.repeat(q[:1, i], len(ts), 0) * 32767).astype(np.int16), 'VEC4', True, None))
            track(ids['hips'], 'translation', g.acc(((m + J['hips'][1]) / 100).astype(np.float32), 'VEC3', target=None)); g.j['animations'].append(A)
    say('bones and clips', len(g.b) // 1024, 'KB')
    def skinned(name, body, l, mat, V, T, N, uv, x, col=None, at=None, morph=None, robe=0., uvk=1., W=None):
        W = pp.weights(V if at is None else at, body, robe) if W is None else W; i = g.mesh(f'{name}_{body}_{l}', mat, V / 100, T, N, uv, S, col, x, W, {k: v / 100 for k, v in morph.items()} if morph else None, uvk); g.j['scenes'][0]['nodes'].append(g.node(name=f'{name}_{body}_{l}', mesh=i, skin=skin[body])); report[f'{name}_{body}_{l}'] = len(T)
    def rigid(name, l, mat, d, uvk=1.):
        V = d['V'] / 100; x = np.column_stack([d.get('ao', np.ones(len(V))), d.get('cut', np.zeros(len(V))), d.get('low', np.zeros(len(V)))]); i = g.mesh(f'{name}_{l}', mat, V, d['T'], d['N'], d.get('uv', np.zeros((len(V), 2))), HS, None, x, None, {k[2:]: v / 100 for k, v in d.items() if k[:2] == 'm_'}, uvk); g.j['scenes'][0]['nodes'].append(g.node(name=f'{name}_{l}', mesh=i, scale=[HS] * 3)); report[f'{name}_{l}'] = len(d['T'])
    H = lambda n, l: {k.split('/')[2]: v for k, v in HR.items() if k.startswith(f'{n}/{l}/')}
    for body, f in (('a', 0.), ('b', 1.)):
        h = load('head_' + body)
        for l in (0, 1):
            V0 = h[f'V0{l}']; V = h[f'V{l}']
            import people_hair as ph; b = np.clip(ph.beard_zone(V) / .9 + .25, 0, 1); k = 1 if body == 'a' else .932; P = V + pp.SEAT[body]; r = np.hypot(P[:, 0], P[:, 2] + 2.2) / k; y = P[:, 1] / k; T = h[f'T{l}']; T = T[~((y[T].min(1) < 138) | ((y[T].min(1) < 150) & (r[T].max(1) > 9.4)))]; u = np.unique(T); i = np.zeros(len(P), int); i[u] = np.arange(len(u)); P = P - h[f'N{l}'] * (.35 * smooth(150, 146, y))[:, None]; q = np.minimum(1, np.interp(y, [146, 151, 153.5, 155], [5.7, 6.5, 7.2, 12]) / np.maximum(r, 1e-6)); P[:, 0] *= q; P[:, 2] = (P[:, 2] + 2.2 * k) * q - 2.2 * k  # the neck stays inside every collar
            skinned('head', body, l, 'face_' + body, P[u], i[T], h[f'N{l}'][u], h[f'uv{l}'][u], np.column_stack([h[f'ao{l}'], b])[u], morph={q: m[u] for q, m in pp.morphs(V0, f).items()})
    A = load('arm')
    for body in 'ab':
        for l in (0, 1):
            V, T, N, uv, ao, na = (A[f'{q}{l}'] for q in ('V', 'T', 'N', 'uv', 'ao', 'nail')); s, _, _ = pc.along(V); hand = (s > pc.LS + pc.LE - 6)[T].any(1)
            for n, m in (('hand', hand), ('arm', ~hand)):
                u = np.unique(T[m]); i = np.full(len(V), 0); i[u] = np.arange(len(u)); t = i[T[m]]; v = V[u]; mir = np.array([-1, 1, 1]); v2 = np.vstack([v, v * mir]); t2 = np.vstack([t, t[:, ::-1] + len(v)]); W = pp.weights(v2, 'a'); v2 = pc_to(v2, body); skinned(n, body, l, 'arm', v2, t2, bl.normals(v2, t2) if body == 'b' else np.vstack([N[u], N[u] * mir]), np.vstack([uv[u]] * 2), np.column_stack([np.tile(ao[u], 2), np.tile(na[u], 2)]), W=W)
            for k in ('formal', 'sneaker'):
                d = load(k); v, t, n, uv2, ao2, so = (d[f'{q}{l}'] for q in ('V', 'T', 'N', 'uv', 'ao', 'sole')); v2 = np.vstack([v, v * [-1, 1, 1]]); t2 = np.vstack([t, t[:, ::-1] + len(v)]); W = pp.weights(v2, 'a'); v2 = pc_to(v2, body); c = np.where(so[:, None] > .5, (.030, .026, .024, 0) if k == 'formal' else (.72, .71, .68, 0), (1, 1, 1, 1)); skinned(k, body, l, k, v2, t2, np.vstack([n, n * [-1, 1, 1]]), np.vstack([uv2] * 2), np.tile(ao2, 2)[:, None], np.vstack([c] * 2), W=W)
    for k in [*CLOTH, 'polo', 'bib_shirt', 'bib_tee', 'vest']:
        for l, d in enumerate(dress(k)):
            robe = dict(kurta=26., kandura=30.).get(k, 0.); W = pp.weights(d['at'], 'a', robe, True); m = d['V'].copy()
            for body in 'ab': v = pc_to(m, body, d['at']); skinned(k, body, l, dict(polo='tee', bib_shirt='shirt', bib_tee='tee', vest='tee').get(k, k), v, d['T'], d['N'] if body == 'a' else bend(m, v, d['T'], d['N']), d['uv'], d['ao'][:, None], d['col'], W=W)
    say('clothes', len(g.b) // 1024, 'KB')
    for body, n in (('a', 'ghutra'), ('b', 'scarf')):
        h = load(n)
        for l in (0, 1): V = h[f'V{l}'] + pp.SEAT[body]; W = pp.weights(V, body, 0); hd = list(pp.bones(body)).index('head'); k = smooth(-14, -6, h[f'V{l}'][:, 1])[:, None]; W = W * (1 - k); W[:, hd] += k[:, 0]; V = V + h[f'N{l}'] * (2.6 * smooth(-12, -17, h[f'V{l}'][:, 1]))[:, None]; skinned(n, body, l, n, V, h[f'T{l}'], h[f'N{l}'], h[f'uv{l}'], h[f'ao{l}'][:, None], np.ones((len(V), 4)), W=W)
    for body in 'ab':
        for l in (0, 1): h = load('drape'); v0 = h[f'V{l}']; W = pp.weights(np.clip(v0 * [.6, 1, 1], [-7, 90, -99], [7, 146, 99]), 'a'); v = pc_to(v0, body); skinned('drape', body, l, 'drape', v, h[f'T{l}'], h[f'N{l}'], h[f'uv{l}'], h[f'ao{l}'][:, None], np.ones((len(v), 4)), W=W)
    for body in 'ab':
        for l in (0, 1): d = H('long', l); V = d['V'] + pp.SEAT[body]; W = np.zeros((len(V), len(pp.bones(body)))); q = smooth(-6, -22, d['V'][:, 1]) * .75; N = list(pp.bones(body)); W[:, N.index('head')] = 1 - q; W[:, N.index('chest')] = q; y = d['V'][:, 1]; d['T'] = d['T'][y[d['T']].min(1) > -16.5]; d['cut'] = np.clip(d['cut'] + .62 * smooth(-10.5, -16, y), 0, 1); skinned('long', body, l, 'hair', V, d['T'], d['N'], d['uv'], np.column_stack([d['ao'], d['cut']]), W=W)
    for n in ('side', 'curly', 'bun'): [rigid(n, l, 'hair', H(n, l)) for l in (0, 1)]
    for n in ('crop', 'beard', 'stache'): [rigid(n, l, 'dots', H(n, l), 16.) for l in (0, 1)]
    for n in ('turban', 'cap', 'helmet'): h = load(n); [rigid(n, l, n, dict(V=h[f'V{l}'], T=h[f'T{l}'], N=h[f'N{l}'], uv=h[f'uv{l}'], ao=h[f'ao{l}'])) for l in (0, 1)]
    for l in (0, 1): d = H('eye', l); d['V'] = d['V'] - pp.EYE; rigid('eye', l, 'iris', d)
    for n in ('lash_a', 'lash_b'): rigid(n, 0, 'hair', H(n, 0))
    d = H('teeth', 0); d['m_open'] = pp.jaw(np.column_stack([0 * d['V'][:, 0], np.where(d['low'] > .5, -8.6, -5), np.zeros(len(d['V']))]) + d['V'] * [1, 0, 1]) * d['low'][:, None]; rigid('teeth', 0, 'teeth', d)
    for n in ('glasses', 'lens', 'agal'): rigid(n, 0, n, H(n, 0))
    g.write(f'{TMP}/cast_raw.glb'); import json; json.dump(report, open(f'{TMP}/tris.json', 'w')); say('written', len(g.b) // 1024, 'KB with pictures')


# ---- crowd ------------------------------------------------------------------------------------------------------
BONES = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR']
def few(W, body):
    """Weights of all bones, gathered on the sixteen of the crowd."""
    to = lambda n: n if n in BONES else 'head' if n in ('neck', 'eyeL', 'eyeR') else 'chest' if n[:4] == 'clav' else 'fore' + n[-1] if n[:5] == 'twist' else 'foot' + n[-1] if n[:3] == 'toe' else 'hand' + n[-1]; M = np.zeros((len(W), 16))
    for i, n in enumerate(pp.bones(body)): M[:, BONES.index(to(n))] += W[:, i]
    return M


def lin(h): c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


CROWD = [  # body, skin, hair, hair colour, beard, clothes with colour and share of the tint of each walker
    ('a', 0xc98f62, None, 0x17181b, 1, [('kandura', 0xf0efe9, .25), ('ghutra', 0xf4f3ee, 0), ('agal', 0x101114, 0), ('formal', 0x6b4427, 0)]),
    ('b', 0xd8a67a, None, 0x17181b, 0, [('kandura', 0x1c1c21, 0), ('scarf', 0x1c1c21, 0), ('formal', 0x15161a, 0)]),
    ('a', 0xad7348, 'side', 0x17181b, .5, [('shirt', 0xb8cbdc, 1), ('trousers', 0x2b3140, .3), ('formal', 0x3a2417, 0)]),
    ('a', 0x8a5634, 'crop', 0x17181b, .4, [('shirt', 0x2f6096, .15), ('trousers', 0x2f6096, .15), ('vest', 0xdce41f, 0), ('helmet', 0xf2c21b, .2), ('formal', 0x4a3524, 0)]),
    ('a', 0x9c6540, 'crop', 0x17181b, .3, [('tee', 0xb9b4a6, 1), ('jeans', 0x2c4468, .2), ('sneaker', 0xe4e3dd, 0)]),
    ('b', 0xc98f62, 'long', 0x241a16, 0, [('bib_shirt', 0xf0f0ea, 0), ('blazer', 0x8f8f94, 1), ('trousers', 0x23262e, .2), ('formal', 0x1c1a1a, 0)]),
    ('a', 0xdfae82, 'curly', 0x3a2619, .2, [('hoodie', 0xa9aeb0, 1), ('jeans', 0x22262e, .2), ('sneaker', 0xe4e3dd, 0)]),
    ('b', 0xad7348, 'bun', 0x17181b, 0, [('kurta', 0xc7a98c, 1), ('trousers', 0xe9e4d6, 0), ('drape', 0xe0c98f, .8), ('formal', 0x6b4427, 0)]),
    ('a', 0xad7348, None, 0x17181b, 1, [('polo', 0xb6bfae, 1), ('trousers', 0x9b8a6c, .2), ('turban', 0x9a5a3c, .9), ('sneaker', 0x55585c, 0)]),
    ('b', 0xe6bd96, 'long', 0x5b3822, 0, [('tee', 0xe2dccf, 1), ('jeans', 0x5b7aa3, .2), ('sneaker', 0xeceae4, 0)]),
]
NEAR, FAR = 1850, 284
def skin_over(P, h=1.1):
    """One closed surface round all parts of a figure: many open layers do not get simpler than about 900 triangles. Values come from the nearest point of the parts."""
    from scipy import ndimage as nd
    from scipy.spatial import cKDTree
    from people_sculpt import nets
    pts, val = [], {k: [] for k in 'NCtaW'}
    for V, T, N, C, tint, ao, W, n, w in P:
        A = V[T]; e = np.linalg.norm(A - np.roll(A, -1, 1), axis=2).max(1); m = np.minimum(np.ceil(e / h * 1.3).astype(int), 12)
        for k in np.unique(m):
            f = T[m == k]; b = np.array([(i / k, j / k, 1 - (i + j) / k) for i in range(k + 1) for j in range(k + 1 - i)]) if k > 1 else np.full((1, 3), 1 / 3); mix = lambda q: np.einsum('bi,tic->tbc', b, q[f]).reshape(-1, q.shape[1]); pts.append(mix(V)); [val[c].append(mix(q if q.ndim > 1 else q[:, None])) for c, q in zip('NCtaW', (N, C, tint, ao, W))]
    X = np.vstack(pts); val = {k: np.vstack(v) for k, v in val.items()}; o = X.min(0) - 5 * h; S = np.ceil((X.max(0) - o) / h).astype(int) + 6; G = np.zeros(S, bool); G[tuple(np.round((X - o) / h).astype(int).T)] = 1
    G = nd.binary_closing(G, iterations=2); see = lambda q, a: np.maximum.accumulate(q, a) & np.flip(np.maximum.accumulate(np.flip(q, a), a), a); G |= see(G, 0) & see(G, 2)  # sleeves and hems are open: inside is what is hidden from four sides
    G = nd.binary_opening(G, iterations=1) | (nd.binary_erosion(G)); lab, n = nd.label(G); G = lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1; d = .5 - nd.gaussian_filter(G.astype(float), .9); V, T = nets(d.astype(np.float32), o.astype(np.float32), h); N = bl.normals(V, T); _, i = cKDTree(X).query(V + N * h * .4); return V - N * h * .3, T, dict(C=val['C'][i], t=val['t'][i], ao=val['a'][i], W=val['W'][i])


def step_crowd():
    import people_hair as ph, people_anim as pa
    from PIL import Image
    bl.scene(); pic = {b: np.asarray(Image.open(f'{TMP}/face_{b}_c.png'), float) / 255 for b in 'ab'}; rep = {}; H = {k: load(k) for k in ('head_a', 'head_b', 'arm')}; HR = load('hair'); D = {}; sk = ph.Skull(0., .3); g = Glb()
    long = Clay([0, -27, -21], [13, 14, 4], .35); long.ell([0, 3.9, -8.7], [8.4, 8.9, 9.9], 0); long.tube([[4.6, 2, -10], [6.0, -8, -10], [6.6, -21, -9.5]], [4.2, 3.6, 2.6], 3, n=4); long.tube([[0, 2, -13], [0, -9, -13.6], [0, -22, -15]], [5.4, 4.6, 3.4], 4, n=4); long.ell([0, -3.5, -2.5], [6.1, 9.6, 8.6], .6, how='cut'); long.tube([[0, -10, -7], [0, -40, -8]], [6.4, 8.6], 1, 'cut')
    for vi, (body, tone, hair, hc, beard, wear) in enumerate(CROWD):
        P = []; k = 1 if body == 'a' else .932; seat = pp.SEAT[body]; tone, hcl = lin(tone), lin(hc)
        def add(V, T, N, c, tint, ao, W, n, w=None): n0 = len(T); C = np.broadcast_to(c, (len(V), 3)); q = np.unique(np.round(V, 3), axis=0, return_index=True, return_inverse=True); i = q[1]; T = q[2].reshape(-1)[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; P.append((V[i], T, N[i], C[i], np.full(len(i), float(tint)), ao[i], W[i], n, None if w is None else w[i]))
        h = H['head_' + body]; V = h['V0']; uv = h['uv0']; px = pic[body][np.clip(((1 - uv[:, 1]) * 1024).astype(int), 0, 1023), np.clip((uv[:, 0] * 1024).astype(int), 0, 1023)]; c = tone * (px[:, :3] ** 2.2 * 1.4); bz = np.clip(ph.beard_zone(V) / .8 + .3, 0, 1)[:, None] * beard; c = c * (1 - bz * .75) + hcl * bz * .6; c = c * (1 - px[:, 3:4] * .85) + hcl * px[:, 3:4] * .85; W = few(pp.weights(V + seat, body), body); T = h['T0']; y = (V + seat)[:, 1] / k; r = np.hypot(V[:, 0], (V + seat)[:, 2] + 2.2) / k; cov = any(q[0] in ('scarf', 'ghutra') for q in wear); T = T[~((y[T].min(1) < 143) | ((y[T].min(1) < 150) & (r[T].max(1) > 8.5)))]; f = np.exp(-(((np.abs(V) * [1, 0, 0] + V * [0, 1, 1] - [1.2, -3, 0]) / [3.5, 5, 4]) ** 2).sum(1)); add(V + seat, T, h['N0'], c, 0, h['ao0'], W, 560, .1 + .9 * f)
        for s in (1, -1): a = np.arange(8) / 8 * 6.283; E = np.vstack([[0, 0, 1.24], np.column_stack([np.cos(a) * .56, np.sin(a) * .56, np.full(8, 1.09)]), np.column_stack([np.cos(a) * 1.18, np.sin(a) * 1.18, np.full(8, .32)])]) + pp.EYE * [s, 1, 1] + seat; i = np.arange(8); j = (i + 1) % 8; t = np.vstack([np.column_stack([0 * i, i + 1, j + 1]), np.column_stack([i + 1, i + 9, j + 9]), np.column_stack([i + 1, j + 9, j + 1])]); W = np.zeros((17, 16)); W[:, 3] = 1; add(E, t, np.tile([0, .3, .95], (17, 1)), np.vstack([np.tile([.012, .008, .006], (9, 1)), np.tile([.45, .42, .40], (8, 1))]), 0, np.full(17, .7), W, 24)
        A = H['arm']; V, T, ao = A['V0'], A['T0'], A['ao0']; s, _, _ = pc.along(V); short = any(q[0] in ('tee', 'polo') for q in wear); m = (s > (pc.LS + pc.LE - 5 if not short else 16))[T].all(1); u = np.unique(T[m]); i = np.zeros(len(V), int); i[u] = np.arange(len(u)); V, T, N, ao = V[u], i[T[m]], A['N0'][u], ao[u]
        for sg in (1, -1): v = V * [sg, 1, 1]; W = few(pp.weights(v, 'a'), 'a'); add(pc_to(v, body), T if sg > 0 else T[:, ::-1], N * [sg, 1, 1], tone, 0, ao, W, 170 if not short else 210)
        for n, col, tint in wear:
            c = lin(col)
            if n in ('formal', 'sneaker'):
                d = load(n)
                for sg in (1, -1): v = d['V0'] * [sg, 1, 1]; add(pc_to(v, body), d['T0'] if sg > 0 else d['T0'][:, ::-1], d['N0'] * [sg, 1, 1], np.where(d['sole0'][:, None] > .5, .03 if n == 'formal' else .5, c), 0, d['ao0'], few(pp.weights(v, 'a'), 'a'), 84)
            elif n in ('turban', 'cap', 'helmet', 'scarf', 'ghutra', 'agal'):
                d = load(n) if n != 'agal' else {f'{k2}0': HR[f'agal/0/{k2}'] for k2 in ('V', 'T', 'N')}; V = d['V0'] + seat; W = few(pp.weights(V, body), body); q = smooth(-14, -6, d['V0'][:, 1])[:, None] if n in ('scarf', 'ghutra') else 1.; W = W * (1 - q); W[:, 3:4] += q; add(V, d['T0'], d['N0'], c, tint, d.get('ao0', np.full(len(V), .8)), W, dict(scarf=330, ghutra=330, turban=260, cap=130, helmet=130, agal=60)[n])
            elif n == 'drape': d = load(n); V = d['V0']; add(pc_to(V, body), d['T0'], d['N0'], c, tint, d['ao0'], few(pp.weights(np.clip(V * [.6, 1, 1], [-7, 90, -99], [7, 146, 99]), 'a'), 'a'), 190)
            else:
                if n not in D: D[n] = dress(n)[0]
                d = D[n]; robe = dict(kurta=26., kandura=30.).get(n, 0.); C = np.where(d['col'][:, 3:] > .5, c, d['col'][:, :3]); y = d['at'][:, 1]
                if n == 'vest': x = np.abs(d['at'][:, 0]); band = (np.abs(y - 102) < 2.6) | (np.abs(y - 117) < 2.6) | ((np.abs(x - 11.5) < 2.4) & (y > 117)); C = np.where(band[:, None], .55, C)
                add(pc_to(d['V'], body, d['at']), d['T'], d['N'], C, tint, d['ao'], few(pp.weights(d['at'], 'a', robe, True), 'a'), dict(kandura=760, kurta=640, shirt=600, tee=430, polo=460, hoodie=600, blazer=640, bib_shirt=90, vest=330, trousers=dict(kurta=200).get(wear[0][0], 380), jeans=400)[n])
        if hair:
            if hair == 'crop': V, T = sk.c.mesh(); m = (ph.scalp(V) > .1)[T].all(1); u = np.unique(T[m]); i = np.zeros(len(V), int); i[u] = np.arange(len(u)); V, T = V[u] + sk.out(V[u]) * .35, i[T[m]]; N = bl.normals(V, T)
            elif hair == 'long': V, T = long.mesh(); N = bl.normals(V, T)
            else:
                d = ph.cap(sk, hair, 700); V, T, N = d['V'] + d['N'] * (.55 if hair == 'curly' else .12), d['T'], d['N']
                if hair == 'bun': q = ph.bun_core(); T = np.vstack([T, q['T'] + len(V)]); V = np.vstack([V, q['V']]); N = np.vstack([N, q['N']])
            W = np.zeros((len(V), 16)); W[:, 3] = 1; r = np.random.default_rng(3).normal(0, .10, len(V)); add(V + seat, T, N, hcl * 1.25 * np.clip(1 + r, .6, 1.4)[:, None], 0, np.full(len(V), .85), W, dict(crop=120, side=150, curly=170, long=300, bun=210)[hair])
        for l, total in enumerate((NEAR, FAR)):
            q = total / sum(p[7] for p in P); out = []
            if l:
                V, T, a = skin_over([p for p in P if p[7] > 24]); v, t, a = bl.reduce(V, T, total, None, a); a['N'] = bl.normals(v, t); out.append((v, t, a))
            for V, T, N, C, tint, ao, W, n, w in () if l else P:
                m = max(4, round(n * q))
                v, t, a = bl.reduce(V, T, m, w, dict(N=N, C=C, t=tint, ao=ao, W=W)); out.append((v, t, a))
            n = 0; T = []; [T.append(t + sum(len(o[0]) for o in out[:i])) for i, (v, t, a) in enumerate(out)]; cat = lambda k: np.vstack([o[2][k] for o in out]); V = np.vstack([o[0] for o in out]) / 100; T = np.vstack(T); N = cat('N'); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); C = np.sqrt(np.clip(cat('C') * (.35 + .65 * cat('ao')), 0, 1)); W = cat('W'); i = np.argsort(-W, 1)[:, :2]; w = np.take_along_axis(W, i, 1); w = w[:, 0] / np.maximum(w.sum(1), 1e-9)
            name = f'walker{vi}_' + ('near', 'far')[l]; at = dict(POSITION=g.acc(V.astype(np.float32), 'VEC3', mm=True), NORMAL=g.acc(N.astype(np.float32), 'VEC3'), COLOR_0=g.acc(np.round(np.column_stack([C, np.clip(cat('t'), 0, 1)]) * 255).astype(np.uint8), 'VEC4', True), _B=g.acc(np.column_stack([i[:, 0] * 16 + i[:, 1], np.round(w * 255)]).astype(np.uint8).repeat(2, 1)[:, [0, 2, 0, 2]], 'VEC4')); g.j['meshes'].append(dict(name=name, primitives=[dict(attributes=at, indices=g.acc(T.astype(np.uint16).ravel(), 'SCALAR', target=34963), material=0)])); g.j['scenes'][0]['nodes'].append(g.node(name=name, mesh=len(g.j['meshes']) - 1)); rep[name] = len(T); say(name, len(T), len(V))
    g.j['materials'].append(dict(name='walker'))
    for body in 'ab':
        J = pp.bones(body); ids = {}; par = lambda n: 'chest' if n[:3] == 'arm' or n == 'head' else {'spine': 'hips', 'chest': 'spine', 'for': 'arm', 'han': 'fore', 'leg': 'hips', 'shi': 'leg', 'foo': 'shin'}.get(n if n in ('spine', 'chest') else n[:3])
        for n in BONES: q = par(n); q = q if q is None or q in BONES else q + n[-1]; ids[n] = g.node(name=f'{n}_{body}', translation=(J[n][1] / 100).round(5).tolist())  # all beside each other: the clips hold whole matrices
        g.j['scenes'][0]['nodes'] += list(ids.values()); K = 32
        for c, ts in (('walk', np.arange(K + 1) / K), ('stand', np.array([0., .5])), ('listen', np.array([0., .5]))):
            a = dict(name=f'{c}_{body}', samplers=[], channels=[]); tt = g.acc(ts.astype(np.float32), 'SCALAR', target=None, mm=True); F = [pa.pose(c, body, (t % 1) * pa.CLIPS[c], pa.CLIPS[c]) for t in ts]
            for n in BONES:
                X = [f.world(n) for f in F]; q = np.array([pa.quat(R) for R, _ in X]); [q.__setitem__(i, -q[i]) for i in range(1, len(q)) if q[i] @ q[i - 1] < 0]
                for path, v, kind, dt in (('rotation', np.round(q * 32767).astype(np.int16), 'VEC4', True), ('translation', (np.array([p for _, p in X]) / 100).astype(np.float32), 'VEC3', False)): a['samplers'].append(dict(input=tt, output=g.acc(v, kind, dt, None), interpolation='LINEAR')); a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=ids[n], path=path)))
            g.j['animations'].append(a)
    g.write(f'{TMP}/crowd_raw.glb'); import json; json.dump(rep, open(f'{TMP}/crowd.json', 'w'))


def pc_to(V, body, at=None):
    if body == 'a': return V
    if at is None: return pp.to_b(V)
    return pp.to_b(V)


def bend(a, b, T, N):
    """Keeps the smooth or split shading of N while the shape changes from a to b."""
    na, nb = bl.normals(a, T), bl.normals(b, T); n = N + (nb - na); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def step_note():
    """Sizes and triangles for the list of model files."""
    import json
    O = STEPS[-1]; p = f'{O}/manifest.json'; L = [r for r in json.load(open(p)) if r['id'] not in ('people', 'cast')]
    for n, f, calls in (('people', 'crowd', 20), ('cast', 'tris', 14)): t = json.load(open(f'{TMP}/{f}.json')); r = os.path.getsize(f'{TMP}/{"crowd" if n == "people" else "cast"}_raw.glb'); L.append(dict(id=n, blender=r, packed=r, **{'draco' if n == 'people' else 'meshopt': os.path.getsize(f'{O}/{n}.glb')}, tris=sum(t.values()), calls=calls))
    open(p, 'w').write(json.dumps(sorted(L, key=lambda r: r['id']), indent=1) + '\n')


def run():
    for s in STEPS:
        if 'step_' + s in globals(): globals()['step_' + s]()


if __name__ == '__main__': run()
