"""The passers-by of the streets: a head, a body and the balls of the eyes of the avatars in one mesh, all pictures of a person in one, the steps as whole matrices.
people_pack.mjs makes the three levels of detail and the picture file. The list of the people is people_crowd.json: name of the head, name of the body."""
import json, os
import bpy  # brings mathutils, which people_avatar.sky needs
import numpy as np
from people_anim import pose, quat
import people_mocap as pm, people_pictures as pic
from people_avatar import Avatar, sky
from people_clips import eye, loose, WALK
from people_glb import Glb
from people_rig import SEAT, bones, hand

HERE = os.path.dirname(os.path.abspath(__file__))
BONES = ['hips', 'spine', 'mid', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR']
# places in the picture of a person, 1024 x 512: x, y, width, height in shares, y from the top
BODY, HEAD, HAIR, IRIS = (0, 0, .5, 1), (.5, 0, .5, .625), (.5, .625, .4375, .375), (.9375, .625, .0625, .125)
SKIN, HAIRY = 7, 6  # parts 0 to 5 are those of REGION in people_make.py
# clip -> recordings for body a and b, seconds, frames of the picture. Everything but the walk loops while a person stands
STILL = dict(stand=(('m_idle_neutral_05', 0, 12), ('f_idle_neutral_05', 0, 12), 48), phone=(('m_cell_phone_talk_01', 3, 11), ('m_cell_phone_talk_01', 3, 11), 24), text=(('m_cell_phone_textmessage', 4, 12), ('f_cell_phone_textmessage', 4, 12), 24), look=(('m_idle_neutral_03', 0, 10), ('f_idle_neutral_02', 0, 10), 40),
             talk=(('m_gestic_talk_neutral_02', 0, 10), ('f_gestic_talk_neutral_02', 0, 10), 36), listen=(('m_gestic_listen_neutral_02', 9, 19), ('f_gestic_listen_neutral_01', 0, 10), 24), sit=(('m_sit_chair_idle_neutral_01', 0, 8), ('f_sit_chair_idle_neutral_01', 0, 8), 12))
STEPS = 32


def few(W, body):
    N = list(bones(body)); to = lambda n: n if n in BONES else 'head' if n[:3] == 'eye' else 'fore' + n[-1] if n[:5] == 'twist' else 'hand' + n[-1]; M = np.zeros((len(W), len(BONES)))
    for i, n in enumerate(N): M[:, BONES.index(to(n))] += W[:, i]
    return M


def place(uv, r): u = np.clip(uv[:, 0], .002, .998); v = np.clip(1 - uv[:, 1], .002, .998); return np.column_stack([r[0] + u * r[2], r[1] + v * r[3]])


def phone(body):
    """A phone in the right hand. The shader folds it to a point while nobody holds one."""
    x, y, z = hand(body).T; F = np.column_stack([[x[0], -x[1], -x[2]], [-y[0], y[1], y[2]], [-z[0], z[1], z[2]]]); c, s = np.cos(-.42), np.sin(-.42); B = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], float) * [.45, 7.4, 3.6]; B = B @ np.array([[1, 0, 0], [0, c, s], [0, -s, c]]) + [2.6, -8.2, .8]
    Q = np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]); V = bones(body)['handR'][1] + (B @ F.T)[Q].reshape(-1, 3); T = np.array([[4 * i, 4 * i + a, 4 * i + a + 1] for i in range(6) for a in (1, 2)]); N = np.repeat(np.cross(V[1::4] - V[0::4], V[2::4] - V[0::4]), 4, 0); return V, T, N / np.linalg.norm(N, axis=1, keepdims=True)


def bag(body):
    """A paper bag from a shop in the left hand, with two handles. It hangs along the fingers. The shader folds it too."""
    x, y, z = hand(body).T; F = np.column_stack([x, y, z]); at = bones(body)['handL'][1]; Q = np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]); V = []
    for (a, b, c), (u, v, w) in ((((0, -36, 0), (5, 15, 13)),) + tuple((((g * 3.2, -15, k * 5), (.25, 6.5, .35)) for g in (-1, 1) for k in (-1, 1))) + tuple((((g * 3.2, -8.8, 0), (.25, .35, 5.3)) for g in (-1, 1)))): B = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], float) * [u, v, w] + [a, b, c]; V.append(at + (B @ F.T)[Q].reshape(-1, 3))
    V = np.vstack(V); T = np.array([[4 * i, 4 * i + a, 4 * i + a + 1] for i in range(len(V) // 4) for a in (1, 2)]); N = np.repeat(np.cross(V[1::4] - V[0::4], V[2::4] - V[0::4]), 4, 0); return V, T, N / np.linalg.norm(N, axis=1, keepdims=True)


def tint(tmp, name, uv):
    """Middle colour of a picture at these places, linear."""
    from PIL import Image
    c = np.asarray(Image.open(f'{tmp}/512/{name}_c.png').convert('RGB'), np.float32) / 255; h, w = c.shape[:2]; return np.median(c[np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)] ** 2.2, 0)


def atlas(tmp, head, body, hair):
    from PIL import Image
    A = np.zeros((512, 1024, 4), np.float32); A[..., 3] = 1
    def put(n, r):
        f = f'{tmp}/512/{n}_c.png'
        if not os.path.exists(f): return
        im = Image.open(f).convert('RGBA'); w, h = round(r[2] * 1024), round(r[3] * 512); q = np.stack([np.asarray(im.getchannel(k).resize((w, h), Image.LANCZOS), np.float32) for k in range(4)], -1) / 255; x, y = round(r[0] * 1024), round(r[1] * 512); q[..., 3] = q[..., 3] if r is HAIR else 1; A[y:y + h, x:x + w] = q
    put('b_' + body, BODY); put('h_' + head, HEAD); put('o_' + head, HAIR); put('iris', IRIS); return Image.fromarray((np.clip(A, 0, 1) * 255).astype(np.uint8))


def person(tmp, root, H, B, cast, regions, head_zones, bust, joined, short):
    """Everything of one person: places in metres, turns, picture places, bones and parts."""
    ih, ib = cast.get(H, {}), cast.get(B, {}); a, o = Avatar(root, H), Avatar(root, B); m, b = a.split()[0], o.split()[1]; out = []; tab = json.load(open(f'{tmp}/h_{short(H)}.json'))
    R, _, mean = regions(o, b, ib); lum = lambda c: float(np.float32(c) @ pic.LUM); tone = np.float32(tab['tone']); h = np.isin(np.argmax(b.W, 1), [i for i, n in enumerate(bones(o.body)) if n[:4] in ('hand', 'thum', 'inde', 'rest')]); own = np.clip(tone / np.maximum(tint(tmp, 'b_' + short(B), b.uv[h]), 1e-3), .3, 3); low = tone / np.maximum(np.float32(tab['neck'] or tab['tone']), 1e-3); one = np.ones(3)
    for i in sorted(set(b.m)):
        if o.mats[i] != 'body': continue
        for k in range(6):
            q = b.part((b.m == i) & (R == k))
            if len(q.T): out.append((q, place(q.uv, BODY), k, lum(mean[k])))
    for i in sorted(set(m.m)):
        q = m.part(m.m == i); n = a.mats[i]
        if n == 'head':
            z = head_zones(a, q); q = q.part(~(z[q.T, 2] > .5).any(1))
            if ih.get('bust', True): q = joined(q, bust(a, q))
            out.append((q, place(q.uv, HEAD), SKIN, lum(tab['tone'])))
        else: out.append((q, place(q.uv, HAIR), HAIRY if n == 'opacity' else 5, tab['hair'] if n == 'opacity' else .5))
    V, T, N, U, W, X, S = [], [], [], [], [], [], []; o0 = 0  # S = what brings the skin of the arms and of the neckline to the colour of the cheeks
    for q, uv, k, l in out: V.append(q.V); T.append(q.T + o0); N.append(q.N); U.append(uv); W.append(few(q.W, a.body)); o0 += len(q.V); X.append(np.column_stack([np.full(len(q.V), k), np.full(len(q.V), l)])); t = np.clip((SEAT[a.body][1] - 7 - q.V[:, 1:2]) / 5, 0, 1); S.append(np.tile(own if k == 0 else one, (len(q.V), 1)) if k != SKIN else 1 + (low - 1) * t)
    e = eye(a.body, 8)
    for s in 'LR': c = bones(a.body)['eye' + s][1]; v = e[0] + c; V.append(v); T.append(e[1] + o0); N.append(e[2]); U.append(place(np.column_stack([e[3][:, 0], 1 - e[3][:, 1]]), IRIS)); w = np.zeros((len(v), len(BONES))); w[:, BONES.index('head')] = 1; W.append(w); X.append(np.tile([5, .5], (len(v), 1))); S.append(np.ones((len(v), 3))); o0 += len(v)
    o1 = o0
    for (pv, pt, pn), k in ((phone(a.body), 'handR'), (bag(a.body), 'handL')): n = len(pv); w = np.zeros((n, len(BONES))); w[:, BONES.index(k)] = 1; V.append(pv); T.append(pt + o1); N.append(pn); U.append(np.tile([.97, .9], (n, 1))); W.append(w); X.append(np.tile([5, .5], (n, 1))); S.append(np.ones((n, 3))); o1 += n
    V, T, N, U, W, X, S = map(np.vstack, (V, T, N, U, W, X, S)); ao = sky(V, T, N, (V[:o0], T[(T < o0).all(1)]), 24); ao[o0:] = 1; P = np.zeros(len(V)); P[o0:] = 1; P[o0 + 24:] = .5
    c = V[T].mean(1); T = T[~((X[T, 0] == SKIN).all(1) & (ao[T].max(1) < .16) & (np.abs(c[:, 0]) < 4) & (c[:, 2] > 0) & (np.abs(c[:, 1] - SEAT[a.body][1] + 9) < 6))]  # the inside of the mouth
    return a.body, V, T, N, U, W, X, S, ao, P


def bake(body, q, h, K, own=None):
    """K + 1 rows of whole matrices, three pixels per bone. own = arms and legs of people_stance.py over the recording."""
    J = bones(body); N = list(J)
    t = np.linspace(0, len(q) - 1, K + 1); k = np.minimum(t.astype(int), len(q) - 2); f = (t - k)[:, None]; Q = pm.slerp(q[k], q[k + 1], f[..., None]); hp = h[k] * (1 - f) + h[k + 1] * f; r = np.zeros((K + 1, len(N), 3, 4)); x, y, z, w = np.moveaxis(Q, -1, 0); L_ = np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(K + 1, len(N), 3, 3); D = np.zeros_like(L_); P = np.zeros((K + 1, len(N), 3))
    for i, n in enumerate(N):
        p = J[n][0]
        if p is None: D[:, i] = L_[:, i]; P[:, i] = J[n][1] + hp
        else: a = N.index(p); D[:, i] = D[:, a] @ L_[:, i]; P[:, i] = P[:, a] + np.einsum('tij,j->ti', D[:, a], J[n][1] - J[p][1])
    if own:
        import people_stance; own = dict(own); talks = own.pop('near', False); D, P = people_stance.stance(J, N, D, P, L_, **own)
        if talks: D, P = people_stance.near(J, N, D, P, L_)
    for i, n in enumerate(N): r[:, i, :, :3] = D[:, i]; r[:, i, :, 3] = (P[:, i] - np.einsum('tij,j->ti', D[:, i], J[n][1])) / 100
    return r[:, [N.index(n) for n in BONES]]


def stride(root, body):
    """A double step on the spot: turns, shift of the hips and how far it goes."""
    J = bones(body); ts, D, h = pm.clip(root, 'm_walk_neutral' if body == 'c' else WALK[body], body, 30)
    lo = pm.local(D, body); q = np.array([[quat(r) for r in f] for f in lo]); m = h - J['hips'][1]; way = m[-1, 2] - m[0, 2]; m[:, 2] -= m[0, 2] + way * ts / ts[-1]; m[:, 2] -= m[:, 2].mean(); q[-1] = np.where((q[0] * q[-2]).sum(-1, keepdims=True) < 0, -q[0], q[0]); m[-1] = m[0]
    for t in range(1, len(q)): f = (q[t] * q[t - 1]).sum(1) < 0; q[t, f] *= -1
    return q, m, float(way / 100)


def write(tmp, root, cast, fn, say):
    g = Glb(tmp); L = json.load(open(HERE + '/people_crowd.json')); os.makedirs(tmp + '/crowd', exist_ok=True); short = fn['short']; g.material('none')
    for i, (H, B) in enumerate(L):
        atlas(tmp, short(H), short(B), None).save(f'{tmp}/crowd/{i:02d}.png'); body, V, T, N, U, W, X, C, ao, ph = person(tmp, root, H, B, cast, **fn); j = np.argsort(-W, 1)[:, :2]; w = np.take_along_axis(W, j, 1); w = w[:, 0] / np.maximum(w.sum(1), 1e-9); u8 = lambda q: np.round(q).astype(np.uint8)
        at = dict(POSITION=g.acc((V / 100).astype(np.float32), 'VEC3', mm=True), NORMAL=g.acc((N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)).astype(np.float32), 'VEC3'), TEXCOORD_0=g.acc(U.astype(np.float32), 'VEC2'), _B=g.acc(u8(np.column_stack([j[:, 0] * 8, j[:, 1] * 8, w * 255, X[:, 0] * 32])), 'VEC4'), _M=g.acc(u8(np.column_stack([np.sqrt(np.clip(X[:, 1], 0, 1)) * 255, ao * 255, ph * 255, ao * 0])), 'VEC4'), _S=g.acc(u8(np.column_stack([np.sqrt(np.clip(C, 0, 4) / 4) * 255, ao * 0])), 'VEC4'))
        g.j['meshes'].append(dict(name=f'walker{i}', extras=dict(body=body, head=short(H), wear=short(B)), primitives=[dict(attributes=at, indices=g.acc(T.astype(np.uint32).ravel(), 'SCALAR', target=34963), material=0)])); g.j['scenes'][0]['nodes'].append(g.node(name=f'walker{i}', mesh=len(g.j['meshes']) - 1)); say('walker', i, H, B, len(T))
    # rows of whole matrices: three pixels per bone, half floats are fine enough
    rows, clips = [], {}
    for body in 'ab':
        J = bones(body)
        q, m, way = stride(root, body)
        C = {'walk': (loose(q, body, 3 if body == 'a' else 0, 10), m, STEPS, way)}
        for c, (fa, fb, K) in STILL.items(): f, t0, t1 = fa if body == 'a' else fb; ts, q, m = pm.way(root, f, body, t0, t1, 10, .8); C[c] = (loose(q, body, *((5, 13) if body == 'a' else (0, 12))) if c in ('stand', 'look') else q), m, K, float(ts[-1])
        for c in ('drive', 'ride'):
            f = pose(c, body, 0, 1); r = np.zeros((2, len(BONES), 3, 4)); [(lambda D, P: (r.__setitem__((slice(None), i, slice(None), slice(0, 3)), D), r.__setitem__((slice(None), i, slice(None), 3), (P - D @ J[n][1]) / 100)))(*f.world(n)) for i, n in enumerate(BONES)]; clips[f'{c}_{body}'] = [sum(len(x) for x in rows), 1, 1]; rows.append(r)
        for c, (q, m, K, size) in C.items(): clips[f'{c}_{body}'] = [sum(len(r) for r in rows), K, round(size, 3)]; rows.append(bake(body, q, m, K))
    X = np.concatenate(rows); X = np.stack([X[:, :, 2], X[:, :, 1], -X[:, :, 0]], 2).astype(np.float16)  # along +x, like everything else in traffic
    X.tofile(f'{tmp}/crowd/steps.bin'); json.dump(dict(bones=BONES, rows=len(X), clips=clips, walkers=[[short(h), short(b), 'a' if 'Female' not in h else 'b'] for h, b in L]), open(f'{tmp}/crowd/crowd.json', 'w')); g.write(f'{tmp}/crowd_raw.glb'); say('steps', X.shape, X.nbytes // 1024, 'KB', clips)
