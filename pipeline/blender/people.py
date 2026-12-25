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
SIZE = 4096
LEVELS = 4  # 0 near on ultra and high, 1 near on medium, 2 near on low and far on high, 3 far on medium and low
HEAD = (15000, 7000, 3000, 1000)
def step_head():
    """Shape, unfolding and baked normals. The skin follows in step_skin, which needs no Blender."""
    for body, f in (('a', 0.), ('b', 1.)):
        if f"only_{'b' if body == 'a' else 'a'}" in STEPS: continue
        bl.scene(); V, T = pp.head(.085, f).mesh(); V, T, _ = bl.cut_plane(V, T, [0, -28, 0], [0, -1, 0]); say('head', body, len(T)); d = lambda V, p, r: np.exp(-(((np.column_stack([np.abs(V[:, 0]), V[:, 1], V[:, 2]]) - p) / r) ** 2).sum(1))
        def care(V): w = .14 + .9 * d(V, pp.EYE + [0, 0, 1.2], [2.2, 1.3, 1.8]) + .75 * d(V, [0, -7, .8], [2.9, 1.3, 2]) + .7 * d(V, [.8, -4, 1.4], [1.8, 1.3, 1.6]) + .55 * d(V, [8, -1.5, -10], [1.8, 3.8, 3]); w[V[:, 1] < -14] = .08; w[(V[:, 1] > 5) | (V[:, 2] < -12.5)] = .06; return w
        v, t, _ = bl.reduce(V, T, HEAD[0], care(V), sym=True); uv, k, isl, bad = pp.head_uv(v, t, SIZE); say(' low', len(t), 'islands', isl, 'folded', bad, 'texels per cm', round(k))
        n = bl.bake((V, T), (v, t), uv, SIZE, .35, False, margin=24)[..., :3]; np.save(f'{TMP}/face_{body}_bake.npy', n.astype(np.float16)); say(' baked'); out = {}; L = [(v, t, uv)]
        for q in HEAD[1:]: L.append(bl.lower(v, t, uv, q, care(v))[:3])
        for l, (v, t, uv) in enumerate(L):
            q = v + pp.close_mouth(v); ao = bl.ao_verts(v, t, bl.normals(v, t), [], 48, 7); u2, t2, a2, _ = split_uv(t, uv, dict(V0=v, V=q, N=bl.normals(q, t), ao=ao)); out.update({f'uv{l}': u2, f'T{l}': t2, **{q + str(l): x for q, x in a2.items()}}); say(' level', l, len(t))
        save(f'head_{body}', raw_v=L[0][0], raw_t=L[0][1], raw_uv=L[0][2], **out)


def step_skin():
    """Colour, relief and single hairs of the face, computed per texel from the place on the head."""
    import people_face as pf, people_hair as ph
    for body, f in (('a', 0.), ('b', 1.)):
        if f"only_{'b' if body == 'a' else 'a'}" in STEPS: continue
        S = SIZE if 'fast' not in STEPS else 1024; h = load('head_' + body); v, t, uv = h['raw_v'], h['raw_t'], h['raw_uv']; q = v + pp.close_mouth(v); y, x, (P, N), tri = bl.places(t, uv, S, (q, bl.normals(v, t)), 16 * S // 4096); say('skin', body, len(y)); C = np.ones((S, S, 3), np.float32); H = np.zeros((S, S), np.float32)
        A = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1); e1, e2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; cm = np.sqrt(A / np.maximum(np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]), 1e-12)) / S; K = np.full((S, S), .02, np.float32); K[y, x] = cm[tri]
        for i in range(0, len(y), 1 << 20): j = slice(i, i + (1 << 20)); C[y[j], x[j]] = pf.tone(P[j], N[j], f)[0]; H[y[j], x[j]] = pf.height(P[j], f); say('  ', i >> 20, 'of', len(y) >> 20)
        n = np.load(f'{TMP}/face_{body}_bake.npy').astype(np.float32); n = n if S == SIZE else n[::4, ::4]; n = pp.relief(n, H, K); n[-8:, -8:] = (.5, .5, 1); png(f'face_{body}_n', n); r = np.random.default_rng(11 + int(f)); hair = np.zeros((S, S), np.float32); say(' relief')
        def on(root, way, length, wide, value, tr, curl): nonlocal hair; hair = np.maximum(hair, pf.draw_hairs(S, q, t, uv, root, way, length, wide, value, tr, curl))
        # eyebrows
        from scipy.spatial import cKDTree
        c = q[t].mean(1); front = np.nonzero((c[:, 2] > -5) & (c[:, 1] > .5) & (c[:, 1] < 5))[0]; g = np.cross(q[t][:, 1] - q[t][:, 0], q[t][:, 2] - q[t][:, 0]); kd = cKDTree(c[front]); from mathutils import Vector; tree = bl.tree(q, t)
        for sd in (1, -1):
            b, d, ln, val = pf.brow_hairs(int(760 - 260 * f), f, r); R, W, G, I = [], [], [], []
            for a in range(len(b)):
                p, _, k, _ = tree.ray_cast(Vector((b[a, 0] * sd, b[a, 1], 9)), Vector((0, 0, -1)))
                if p is not None: R.append(p); W.append((d[a, 0] * sd, d[a, 1], 0)); G.append(a); I.append(k)
            G = np.array(G); on(np.array(R), np.array(W, float), ln[G], np.full(len(G), .0105 - .002 * f), val[G], np.array(I), r.normal(0, .25, len(G)) - .2 * sd)
        # beard: grows down and out. scalp: short hairs for cuts, skin under long hair
        if not f:
            p, tr = pf.scatter(q, t, lambda P: 95 * smooth(-.05, .7, ph.beard_zone(P)) + 9 * smooth(-1.3, .1, ph.beard_zone(P)), r); w = np.column_stack([p[:, 0] * .10, np.full(len(p), -1.), .25 - .05 * p[:, 2]]) + r.normal(0, .22, p.shape); on(p, w, r.uniform(.07, .20, len(p)), np.full(len(p), .0085), r.uniform(.35, 1, len(p)), tr, r.normal(0, .5, len(p))); say(' beard', len(p))
        p, tr = pf.scatter(q, t, lambda P: 130 * smooth(-.25, .9, ph.scalp(P)) * (1 - .55 * smooth(.2, 1.4, ph.scalp(P)) * smooth(-9, -13, P[:, 2]) * 0), r); w = ph.comb(p) + r.normal(0, .28, p.shape); on(p, w, r.uniform(.22, .52, len(p)), np.full(len(p), .0095), r.uniform(.35, 1, len(p)), tr, r.normal(0, .4, len(p))); say(' scalp', len(p)); png(f'face_{body}_c', np.clip(C / 1.4, 0, 1) ** (1 / 2.2), hair); say(' painted')


def piece(name, V, T, n, seg, side, size, scale=None, reach=1.0, w=None, dist=6., extra=(), shade=True):
    """Four levels with one unfolding, and a picture of normals and one of open sky from the full shape. seg(V, T) and side(V, T) number the triangles. Returns what goes into the file."""
    v, t, a = bl.reduce(V, T, n[0], w, None if w is None else dict(w=w)); w1 = a['w'][:, 0] if 'w' in a else None; sg = bl.calm(t, seg(v, t)); uv, isl = bl.unfold(v, t, sg, side(v, t) if side else None); uv, k = bl.pack(uv, isl, None if scale is None else np.array([scale[sg[isl == q][0]] for q in range(isl.max() + 1)]), size, 12); b = bl.bake((V, T), (v, t), uv, size, reach, shade, 24, dist, extra, 12); b[-8:, -8:, :3] = (.5, .5, 1); say(' ', name, len(t), 'texels per cm', round(k, 1), 'islands', isl.max() + 1); L = [(v, t, uv)] + [bl.lower(v, t, uv, q, w1)[:3] for q in n[1:]]; out = dict(cm=size / k)
    for l, (v, t, uv) in enumerate(L): N = bl.normals(v, t); u2, t2, a2, _ = split_uv(t, uv, dict(V=v, N=N, ao=bl.ao_verts(v, t, N, extra, 40, dist))); out.update({f'uv{l}': u2, f'T{l}': t2, **{q + str(l): x for q, x in a2.items()}})
    return out, b, (L[0], k)


# ---- arms, shoes, clothes ----------------------------------------------------------------------------------------
def step_arm():
    """Arm and hand with the lines, veins and hairs of the skin."""
    import people_face as pf
    from people_sculpt import spline
    bl.scene(); V, T = pp.arm(.095).mesh(); J = pp.bones('a'); sh, wr = J['armL'][1], J['handL'][1]; V, T, _ = bl.cut_plane(V, T, sh + pp.ARM * 9, -pp.ARM); say('arm', len(T)); h = (V - wr) @ pp.HAND; w = .06 + .9 * smooth(1, -4, h[:, 1]) - .25 * smooth(-2, -6, h[:, 1]) * smooth(-9, -7, h[:, 1])
    def seg(v, t): c = (v[t].mean(1) - wr) @ pp.HAND; N = np.cross(v[t][:, 1] - v[t][:, 0], v[t][:, 2] - v[t][:, 0]) @ pp.HAND; return np.where(c[:, 1] > 2, 2, (N[:, 0] < 0) * 1)
    def side(v, t): s, th, _ = pc.along(v[t].mean(1)); return np.where(np.abs(th) > 1.5, 1 + (th > 0), 0) * (s < pc.LS + pc.LE - 2)
    S = 2048; d, b, ((v, t, uv), k) = piece('arm', V, T, (4600, 2100, 1000, 380), seg, side, S, {0: 1, 1: 1, 2: .5}, .4, w, 3); d.update({f'nail{l}': pp.nail(d[f'V{l}']) for l in range(LEVELS)}); y, x, (P, N), tr = bl.places(t, uv, S, (v, bl.normals(v, t)), 10); s, th, _ = pc.along(P); H = (P - wr) @ pp.HAND; n = N @ pp.HAND; back = smooth(-.2, .5, n[:, 0]); palm = 1 - smooth(-.5, .1, n[:, 0]); hand = smooth(1, -1.5, H[:, 1]); nail = pp.nail(P); c = np.ones((len(y), 3), np.float32)
    def tint(q, a): c[:] *= 1 - np.clip(q, 0, 1)[:, None] * (1 - np.array(a, np.float32))
    big, mid, fine = pf.fbm(P, .25, 1), pf.fbm(P, 1.1, 2), pf.fbm(P, 4.5, 3, 3); tint(.4 + .4 * big, (.93, .89, .87)); tint(mid * .4, (.90, .84, .81)); tint((fine - .2) * .5, (.85, .76, .72)); tint(palm * hand * .75, (1.18, 1.05, 1.06)); tint(palm * hand * np.clip(mid + .3, 0, 1) * .5, (1.02, .84, .82)); rel = np.zeros(len(y), np.float32); cr, ce, _ = pf.cells(P, .075, 4); cr2, ce2, _ = pf.cells(P, .16, 5, (1.6, .7, 1)); rel -= .0030 * smooth(.32, 0, ce - cr) * (1 - nail) + .0035 * smooth(.3, 0, ce2 - cr2) * back * hand
    for f in [*pp.FINGER, pp.THUMB]:  # creases over the joints
        for i in (0, 1, 2):
            a = f[i]; u = f[i + 1] - f[i]; u = u / np.linalg.norm(u); q = H - a; al = q @ u; rd = np.linalg.norm(q - al[:, None] * u, axis=1); near = smooth(1.6, 1.1, rd); tint(near * np.exp(-(al / .75) ** 2) * back * (.55 if i else .35), (.80, .70, .67))
            for o in (-.34, -.12, .12, .34): rel -= near * back * .016 * np.exp(-((al - o - .05 * np.sin(q[:, 2] * 5)) / .055) ** 2)
            for o in (-.07, .07): rel -= near * palm * .03 * np.exp(-((al - o) / .06) ** 2); tint(near * palm * .3 * np.exp(-((al - o) / .06) ** 2), (.85, .62, .58))
    for pts in ([[-2.0, -3.6, 3.0], [-1.6, -6.0, 1.2], [-1.4, -8.0, -3.0]], [[-2, -2.6, .8], [-1.6, -5.0, .2], [-1.4, -7.4, -2.8]], [[-2, -8.4, 3.6], [-1.5, -7.2, 1.5], [-1.5, -7.0, -.6]]):
        q = spline(np.array(pts, float), 10)[:, 1:]; dd = np.min([np.hypot(H[:, 1] - a, H[:, 2] - b2) for a, b2 in q], 0); rel -= .035 * palm * hand * np.exp(-(dd / .07) ** 2); tint(palm * hand * .4 * np.exp(-(dd / .08) ** 2), (.85, .66, .62))
    for pts in ([[2, -7.8, 1.9], [2, -5, 1.4], [2, -2.2, .2], [2, 1.5, .4]], [[2, -7.6, -.2], [2, -5.2, .3], [2, -3.4, .4]], [[2, -7.0, -2.0], [2, -4.4, -1.2], [2, -1.5, -.9], [2, 2, -1.2]]):
        q = spline(np.array(pts, float), 10)[:, 1:]; dd = np.min([np.hypot(H[:, 1] - a, H[:, 2] - b2 - .12 * np.sin(a * 3)) for a, b2 in q], 0); rel += .045 * back * np.exp(-(dd / .20) ** 2) * smooth(5, 0, H[:, 1]); tint(back * .25 * np.exp(-(dd / .2) ** 2), (.86, .92, .95))
    tint(nail * .9, (1.10, .92, .90)); C = np.ones((S, S, 3), np.float32); R = np.zeros((S, S), np.float32); C[y, x] = c; R[y, x] = rel; r = np.random.default_rng(3); p, tr = pf.scatter(v, t, lambda q: 7 * smooth(-1.2, .6, np.cos(pc.along(q)[1])) * smooth(pc.LS + 1, pc.LS + 5, pc.along(q)[0]) * smooth(pc.LS + pc.LE + 1, pc.LS + pc.LE - 3, pc.along(q)[0]), r); hair = pf.draw_hairs(S, v, t, uv, p, np.tile(pp.FORE, (len(p), 1)) + r.normal(0, .35, p.shape), r.uniform(.5, 1.1, len(p)), np.full(len(p), .008), r.uniform(.4, .9, len(p)), tr, r.normal(0, .3, len(p))); nn = pp.relief(b[..., :3], R, np.full((S, S), 1 / k, np.float32)); nn[-8:, -8:] = (.5, .5, 1); png('arm_n', nn); png('arm_c', np.clip(C / 1.4, 0, 1) ** (1 / 2.2), hair * .7); save('arm', **d)


def step_shoes():
    bl.scene()
    for k in ('formal', 'sneaker'):
        V, T = pp.shoe(k, .10).mesh(); V, T, _ = bl.cut_plane(V, T, [0, 12.5, 0], [0, 1, 0]); say('shoe', k, len(T)); d, b, _ = piece(k, V, T, (2300, 1000, 480, 200), lambda v, t: np.where(bl.normals(v, t)[t].mean(1)[:, 1] < -.75, 1, 0), lambda v, t: np.where(v[t].mean(1)[:, 2] < -1, 1 + (v[t].mean(1)[:, 0] > 9.7), 0), 2048, {0: 1, 1: .5}, .4); png(k + '_n', b[..., :3]); png(k + '_c', np.dstack([.4 + .6 * b[..., 3], np.full_like(b[..., 3], .3), np.full_like(b[..., 3], .5)])[::2, ::2])
        save(k, **{f'sole{l}': (d[f'V{l}'][:, 1] < (1.0 if k == 'formal' else 2.35) + .010 * np.clip(d[f'V{l}'][:, 2] - 11, 0, None) ** 2) * 1. for l in range(LEVELS)}, **d)


WEAR = ('tee', 'shirt', 'over', 'trousers', 'jeans', 'hoodie', 'kurta', 'kandura', 'blazer')
def step_sim():
    """Cloth falls. Slow, and only needed again when a cut changes."""
    import people_wear as pw
    for k in [q for q in WEAR if q in STEPS] or WEAR: bl.scene(); P, Q, R = pw.sim(k, pp.body(.9).mesh()); save('sim_' + k, P=P, Q=Q, R=R); say(k, 'fell', len(P))


def step_wear():
    import people_wear as pw
    for k in [q for q in WEAR if q in STEPS] or WEAR:
        bl.scene(); d, n, c = pw.finish(k, load, pp.body(.9).mesh(), SIZE, say); png(k + '_n', n); png(k + '_c', c[::2, ::2]); save('wear_' + k, **d); say(k, 'done')


def step_weave():
    import people_wear as pw
    for k in ('poplin', 'jersey', 'denim', 'twill', 'grain'): c, a, n = pw.weave_pictures(k); png(f'weave_{k}_c', c, a if k == 'denim' else None); png(f'weave_{k}_n', n); say('weave', k)


def step_strands():
    import people_strands as ps
    bl.scene(); s, a, n = ps.bake(SIZE); png('strands_c', np.dstack([s] * 3), a); png('strands_n', n); say('strands', float(a.mean()))


# ---- hair and headwear -------------------------------------------------------------------------------------------
CUTS = ('side', 'crop', 'curly', 'long', 'bun')
def step_groom():
    """Cards of all cuts and beards, brows, lashes, eyes, teeth and glasses. Three levels, no Blender render."""
    import people_groom as pg, people_hair as ph
    out = {}; keep = lambda n, l, d: out.update({f'{n}/{l}/{k}': v for k, v in d.items() if k != 'src'}); sk = {}; mesh = {}
    for f in (0., 1.): sk[f] = ph.Skull(f, .16); mesh[f] = sk[f].c.mesh(); sk[f].c = None
    for n in [q for q in CUTS if q in STEPS] or CUTS:
        for l in range(3): f = 1. if n in ('long', 'bun') else 0.; d = pg.style(n, sk[f], mesh[f], l); keep(n, l, d); say(n, l, len(d['T']))
    for n, k in (('beard', 'full'), ('stache', 'stache')):
        for l in range(3): d = pg.beard(k, sk[0.], mesh[0.], l); o = d['src']; o = o - pp.close_mouth(o); d.update({'m_' + m: x for m, x in pp.morphs(o, 0., ('open', 'smile', 'round')).items()}); keep(n, l, d); say(n, l, len(d['T']))
    for b, f in (('a', 0.), ('b', 1.)):
        for l in range(3):
            d = pg.brow(f, sk[f], l); d['m_brow'] = pp.morphs(d['src'], f, ('brow',))['brow']; keep('brow_' + b, l, d); d = pg.lash(f, l); u, lo = pp.lids(d['V'][:, 0], f); up = d['V'] - pp.EYE; an = np.arcsin(np.clip(u / 1.32, -1, 1)) - np.arcsin(np.clip(lo / 1.32, -1, 1)); top = d['uv'][:, 0] < .5; s, c = np.sin(-an * .92), np.cos(-an * .92); m = np.zeros_like(up); m[top] = np.column_stack([0 * s, up[:, 1] * c + up[:, 2] * s - up[:, 1], up[:, 2] * c - up[:, 1] * s - up[:, 2]])[top]; m[~top, 1] = .06; d['m_blink'] = m; keep('lash_' + b, l, d)
    for l, k in enumerate((28, 18, 12)): keep('eye', l, ph.eyes(k))
    f, g = ph.glasses(); [keep('teeth', l, ph.teeth()) for l in range(3)]; [keep('glasses', l, f) for l in range(3)]; [keep('lens', l, g) for l in range(3)]; [keep('agal', l, ph.agal()) for l in range(3)]
    old = load('groom') if os.path.exists(f'{TMP}/groom.npz') else {}; save('groom', **{**old, **out}); S = 1024; q = (np.arange(S) + .5) / S * 2 - 1; X, Y = np.meshgrid(q, q); r = np.hypot(X, Y); a = r * 1.62; k = np.sin(a) / np.maximum(r, 1e-6); import people_face as pf; png('iris_c', np.clip(pf.iris(np.stack([X * k, Y * k, np.cos(a)], -1).reshape(-1, 3)).reshape(S, S, 3), 0, 1) ** (1 / 2.2)); say('eyes')


HATS = dict(turban=5200, scarf=7000, ghutra=6000, cap=2600, helmet=2400, hood=1700, drape=4600)
def step_hats():
    import people_hair as ph
    for k in [q for q in HATS if q in STEPS] or HATS:
        bl.scene(); c = dict(turban=ph.turban, scarf=ph.scarf, ghutra=ph.ghutra, cap=lambda: ph.hat('cap'), helmet=lambda: ph.hat('helmet'), hood=pc.hood, drape=ph.drape)[k](); V, T = c.mesh(); n = HATS[k]; say(k, len(T)); zf = dict(hood=-4, drape=0).get(k, -8.5); d, b, _ = piece(k, V, T, (n, n // 2, n // 4, n // 12), lambda v, t: (v[t].mean(1)[:, 2] > zf) * 1, None, 2048, None, .5 if k != 'hood' else .2); png(k + '_n', b[..., :3]); png(k + '_c', np.dstack([.45 + .55 * b[..., 3], np.full_like(b[..., 3], .3), np.full_like(b[..., 3], .5)])[::2, ::2]); save(k, **d)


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
        self.j['images'].append(dict(name=name, mimeType='image/png', bufferView=self.view(open(f'{TMP}/{min(512, NATIVE[name])}/{name}.png', 'rb').read()))); self.j['textures'].append(dict(source=len(self.j['images']) - 1, name=name)); return len(self.j['textures']) - 1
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


DERIVED = dict(polo='tee', bib_shirt='shirt', bib_tee='tee', vest='tee')
def dress(k):
    """All levels of one garment in the build of body a. Some garments are parts of another one: polo, vest, and what an open jacket shows of the shirt below."""
    src = DERIVED.get(k, k); d = load('wear_' + src); out = []; under = None
    if k in ('bib_shirt', 'bib_tee'): o = load('wear_' + dict(bib_shirt='blazer', bib_tee='over')[k]) if os.path.exists(f'{TMP}/wear_{dict(bib_shirt="blazer", bib_tee="over")[k]}.npz') else None; under = None if o is None else bl.tree(o['V1'], o['T1'])
    for l in range(LEVELS):
        a = {q: d[f'{q}{l}'] for q in ('V', 'N', 'uv', 'ao', 'col', 'at', 'part')}; T = d[f'T{l}']; V = a['V']; pt = a['part'][T[:, 0]]; keep = np.ones(len(T), bool)
        if src == 'tee': keep = pt < 2 if k != 'polo' else (pt == 0) | (pt == 2) | (pt == 4)
        if k == 'vest': keep = pt == 0
        if under is not None:  # hidden under the jacket, but for a margin
            from mathutils import Vector
            hid = np.array([V[i][2] < 0 or under.ray_cast(Vector(V[i] + a['N'][i] * .05), Vector(a['N'][i]), 9)[0] is not None or under.ray_cast(Vector(V[i]), Vector((0, .1, 1)), 30)[0] is not None for i in range(len(V))]) & (np.hypot(V[:, 0], V[:, 2] + 1.5) > 7.6); near = ~hid
            for _ in range((5, 3, 2, 1)[l]): near[T[near[T].any(1)].ravel()] = True
            keep &= near[T].all(1)
        if k == 'vest': m = (pc.onarm(pc.along(a['at'])[2], -1.2) < 0)[T].all(1); keep &= m; a['V'] = V + a['N'] * .75
        T = T[keep]; u = np.unique(T); i = np.zeros(len(V), int); i[u] = np.arange(len(u)); out.append(dict(T=i[T], **{q: x[u] for q, x in a.items()}))
    if k == 'hoodie' and os.path.exists(f'{TMP}/hood.npz'):
        h = load('hood')
        for l in range(LEVELS): V = pc.tailor('hood', h[f'V{l}']); q = out[l]; n = len(q['V']); m = len(V); out[l] = dict(T=np.vstack([q['T'], h[f'T{l}'] + n]), V=np.vstack([q['V'], V]), N=np.vstack([q['N'], h[f'N{l}']]), uv=np.vstack([q['uv'], np.tile([.998, .998], (m, 1))]), ao=np.r_[q['ao'], h[f'ao{l}']], col=np.vstack([q['col'], np.ones((m, 4))]), at=np.vstack([q['at'], np.minimum(V, [99, 145, 99])]), part=np.r_[q['part'], np.ones(m)])
    return out


NATIVE = {}
def sizes():
    """Every picture in all sizes the game loads, with the mean of the finer one. Edges of hair keep their cover."""
    import json
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None; want = ['face_a', 'face_b', 'arm', 'strands', 'iris', 'formal', 'sneaker', *WEAR, *HATS, *('weave_' + k for k in ('poplin', 'jersey', 'denim', 'twill', 'grain'))]
    for n in [k + s for k in want for s in ('_c', '_n')]:
        f = f'{TMP}/{n}.png'
        if not os.path.exists(f): continue
        im = None; w = Image.open(f).size[0]; NATIVE[n] = w
        for s in (4096, 2048, 1024, 512):
            if s > w: continue
            os.makedirs(f'{TMP}/{s}', exist_ok=True); o = f'{TMP}/{s}/{n}.png'
            if not os.path.exists(o) or os.path.getmtime(o) < os.path.getmtime(f): im = im or Image.open(f); (im if s == w else im.resize((s, s), Image.BOX) if im.mode != 'RGBA' else Image.merge('RGBA', [c.resize((s, s), Image.BOX) for c in im.split()])).save(o, compress_level=1)
    json.dump(NATIVE, open(f'{TMP}/pictures.json', 'w'))


TIERS = dict(high=(0, 2), medium=(1, 3), low=(2, 3))
def step_pack():
    """One file per quality level with the near and the far figure. Pictures stay outside, see people_pack.mjs."""
    import json, people_anim as pa, people_hair as ph
    sizes(); bl.scene(); S = 2.0; HS = .5; HR = load('groom'); clothes = {k: dress(k) for k in [*WEAR, *DERIVED] if os.path.exists(f'{TMP}/wear_{DERIVED.get(k, k)}.npz')}; clips = {b: pa.bake(b) for b in 'ab'}; report = {}; H = lambda n, l: {k.split('/')[2]: v for k, v in HR.items() if k.startswith(f'{n}/{min(l, 2)}/')}
    for tier, levels in TIERS.items():
        g = Glb(); skin = {}
        for body in 'ab':
            J = pp.bones(body); N = list(J); ids = {}; root = g.node(name='rig_' + body, children=[]); g.j['scenes'][0]['nodes'].append(root)
            for n in N: p, at = J[n]; o = J[p][1] if p else np.zeros(3); ids[n] = g.node(name=n + '_' + body, translation=((at - o) / 100).round(5).tolist()); q = g.j['nodes'][ids[p]] if p else g.j['nodes'][root]; q.setdefault('children', []).append(ids[n])
            M = np.tile(np.eye(4, dtype=np.float32), (len(N), 1, 1)); M[:, :3, :3] *= S; M[:, :3, 3] = -np.array([J[n][1] for n in N]) / 100; g.j['skins'].append(dict(name=body, joints=[ids[n] for n in N], skeleton=ids['hips'], inverseBindMatrices=g.acc(M.transpose(0, 2, 1).reshape(-1, 16), 'MAT4', target=None))); skin[body] = len(g.j['skins']) - 1
            for c, (ts, q, m) in clips[body].items():
                A = dict(name=f'{c}_{body}', samplers=[], channels=[]); tt = g.acc(ts.astype(np.float32), 'SCALAR', target=None, mm=True)
                def track(node, path, a): A['samplers'].append(dict(input=tt, output=a, interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=node, path=path)))
                for i, n in enumerate(N):
                    if np.abs(np.abs(q[:, i, 3]) - 1).max() > 1e-6: still = np.abs(q[:, i] - q[0, i]).max() < 1e-4; track(ids[n], 'rotation', g.acc(np.round((np.repeat(q[:1, i], len(ts), 0) if still else q[:, i]) * 32767).astype(np.int16), 'VEC4', True, None))
                track(ids['hips'], 'translation', g.acc(((m + J['hips'][1]) / 100).astype(np.float32), 'VEC3', target=None)); g.j['animations'].append(A)
        for f, l in enumerate(levels):
            def skinned(name, body, mat, V, T, N, uv, x, col=None, at=None, morph=None, robe=0., W=None):
                W = pp.weights(V if at is None else at, body, robe) if W is None else W; i = g.mesh(f'{name}_{body}_{f}', mat, V / 100, T, N, uv, S, col, x, W, {k: v / 100 for k, v in morph.items()} if morph and not f else None); g.j['scenes'][0]['nodes'].append(g.node(name=f'{name}_{body}_{f}', mesh=i, skin=skin[body])); report[f'{tier}/{name}_{body}_{f}'] = len(T)
            def rigid(name, mat, d):
                V = d['V'] / 100; x = np.column_stack([d.get('ao', np.ones(len(V))), d.get('way', np.zeros(len(V))), d.get('low', np.zeros(len(V)))]); i = g.mesh(f'{name}_{f}', mat, V, d['T'], d['N'], d.get('uv', np.zeros((len(V), 2))), HS, None, x, None, {k[2:]: v / 100 for k, v in d.items() if k[:2] == 'm_'} if not f else None); g.j['scenes'][0]['nodes'].append(g.node(name=f'{name}_{f}', mesh=i, scale=[HS] * 3)); report[f'{tier}/{name}_{f}'] = len(d['T'])
            for body, fem in (('a', 0.), ('b', 1.)):
                h = load('head_' + body); V0 = h[f'V0{l}']; V = h[f'V{l}']; k = 1 if body == 'a' else .932; P = V + pp.SEAT[body]; r = np.hypot(P[:, 0], P[:, 2] + 2.2) / k; y = P[:, 1] / k; T = h[f'T{l}']; T = T[~((y[T].min(1) < 138) | ((y[T].min(1) < 149) & (r[T].max(1) > 10.4)))]; u = np.unique(T); i = np.zeros(len(P), int); i[u] = np.arange(len(u)); P = P - h[f'N{l}'] * (.35 * smooth(149, 145, y))[:, None]
                from people_face import oily
                x = np.column_stack([h[f'ao{l}'], np.clip(ph.beard_zone(V) / .8 + .15, 0, 1) * (body == 'a'), oily(V), np.clip(ph.scalp(V) / .9 + .15, 0, 1)]); skinned('head', body, 'face_' + body, P[u], i[T], h[f'N{l}'][u], h[f'uv{l}'][u], x[u], morph={q: m[u] for q, m in pp.morphs(V0, fem, ('open', 'smile', 'round', 'brow', 'blink')).items()})
            A = load('arm')
            for body in 'ab':
                V, T, N, uv, ao, na = (A[f'{q}{l}'] for q in ('V', 'T', 'N', 'uv', 'ao', 'nail')); s, _, _ = pc.along(V); hand = (s > pc.LS + pc.LE - 6)[T].any(1)
                for n, m in (('hand', hand), ('arm', ~hand)):
                    u = np.unique(T[m]); i = np.full(len(V), 0); i[u] = np.arange(len(u)); t = i[T[m]]; v = V[u]; mir = np.array([-1, 1, 1]); v2 = np.vstack([v, v * mir]); t2 = np.vstack([t, t[:, ::-1] + len(v)]); W = pp.weights(v2, 'a'); v2 = pc_to(v2, body); skinned(n, body, 'arm', v2, t2, bl.normals(v2, t2) if body == 'b' else np.vstack([N[u], N[u] * mir]), np.vstack([uv[u]] * 2), np.column_stack([np.tile(ao[u], 2), np.tile(na[u], 2)]), W=W)
                for k in ('formal', 'sneaker'):
                    d = load(k); v, t, n, uv2, ao2, so = (d[f'{q}{l}'] for q in ('V', 'T', 'N', 'uv', 'ao', 'sole')); v2 = np.vstack([v, v * [-1, 1, 1]]); t2 = np.vstack([t, t[:, ::-1] + len(v)]); W = pp.weights(v2, 'a'); v2 = pc_to(v2, body); c = np.where(so[:, None] > .5, (.030, .026, .024, 0) if k == 'formal' else (.62, .61, .58, 0), (1, 1, 1, 1)); skinned(k, body, k, v2, t2, np.vstack([n, n * [-1, 1, 1]]), np.vstack([uv2] * 2), np.tile(ao2, 2)[:, None], np.vstack([c] * 2), W=W)
            for k, D in clothes.items():
                d = D[l]; robe = dict(kurta=26., kandura=30.).get(k, 0.); W = pp.weights(d['at'], 'a', robe, True); m = d['V']
                for body in 'ab': v = pc_to(m, body, d['at']); skinned(k, body, DERIVED.get(k, k), v, d['T'], d['N'] if body == 'a' else bend(m, v, d['T'], d['N']), d['uv'], d['ao'][:, None], d['col'], W=W)
            for body, n in (('a', 'ghutra'), ('b', 'scarf')):
                h = load(n); V = h[f'V{l}'] + pp.SEAT[body]; W = pp.weights(V, body, 0); hd = list(pp.bones(body)).index('head'); k = smooth(-14, -6, h[f'V{l}'][:, 1])[:, None]; W = W * (1 - k); W[:, hd] += k[:, 0]; V = V + h[f'N{l}'] * (2.6 * smooth(-12, -17, h[f'V{l}'][:, 1]))[:, None]; skinned(n, body, n, V, h[f'T{l}'], h[f'N{l}'], h[f'uv{l}'], h[f'ao{l}'][:, None], np.ones((len(V), 4)), W=W)
            for body in 'ab': h = load('drape'); v0 = h[f'V{l}']; W = pp.weights(np.clip(v0 * [.6, 1, 1], [-7, 90, -99], [7, 146, 99]), 'a'); v = pc_to(v0, body); skinned('drape', body, 'drape', v, h[f'T{l}'], h[f'N{l}'], h[f'uv{l}'], h[f'ao{l}'][:, None], np.ones((len(v), 4)), W=W)
            for body in 'ab': d = H('long', l); V = d['V'] + pp.SEAT[body]; W = np.zeros((len(V), len(pp.bones(body)))); q = smooth(-6, -22, d['V'][:, 1]) * .75; N = list(pp.bones(body)); W[:, N.index('head')] = 1 - q; W[:, N.index('chest')] = q; skinned('long', body, 'strands', V, d['T'], d['N'], d['uv'], np.column_stack([d['ao'], d['way']]), W=W)
            for n in ('side', 'curly', 'bun', 'crop', 'beard', 'stache', 'brow_a', 'brow_b', 'lash_a', 'lash_b'): rigid(n, 'strands', H(n, l))
            for n in ('turban', 'cap', 'helmet'): h = load(n); rigid(n, n, dict(V=h[f'V{l}'], T=h[f'T{l}'], N=h[f'N{l}'], uv=h[f'uv{l}'], ao=h[f'ao{l}']))
            d = H('eye', l); d['V'] = d['V'] - pp.EYE; rigid('eye', 'iris', d)
            if not f: d = H('teeth', l); d['m_open'] = pp.jaw(np.column_stack([0 * d['V'][:, 0], np.where(d['low'] > .5, -8.6, -5), np.zeros(len(d['V']))]) + d['V'] * [1, 0, 1]) * d['low'][:, None]; rigid('teeth', 'teeth', d); [rigid(n, n, H(n, l)) for n in ('glasses', 'lens', 'agal')]
        [g.material('weave_' + k) for k in ('poplin', 'jersey', 'denim', 'twill', 'grain')]
        g.write(f'{TMP}/cast_{tier}_raw.glb'); say(tier, len(g.b) // 1024, 'KB before packing')
    cm = {k: round(float(load(('wear_' if k in WEAR else '') + k)['cm']), 1) for k in [*[q for q in WEAR if q in clothes], *HATS, 'formal', 'sneaker']}; json.dump(cm, open(f'{TMP}/cm.json', 'w')); json.dump(report, open(f'{TMP}/tris.json', 'w'))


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
