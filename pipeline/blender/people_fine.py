"""The people of the streets for the high and ultra settings: the figures of people_crowd.json again and those of people_fine.json, with pictures of twice the size, the relief of the cloth, a level of detail for close views, more poses, and two children who walk with their parents.
people_pack.mjs fine makes the files. python people_make.py TMP ROCKETBOX fine"""
import json, os
import bpy  # noqa: F401  brings mathutils, which people_avatar.sky needs
import numpy as np
import people_calm, people_crowd as pc, people_drape as pd, people_mocap as pm
from people_clips import loose
from people_glb import Glb
from people_rig import SEAT, bones, hand

W, H = 2048, 1024
# clip -> recordings for the bodies, seconds, keys. Names that people_crowd.py has too are the same recording with twice the keys
STILL = dict(talk=(('m_gestic_talk_neutral_02', 0, 12), ('f_gestic_talk_neutral_02', 0, 12), 96), talk2=(('m_gestic_talk_neutral_01', 0, 14), ('f_gestic_talk_neutral_01', 0, 14), 112), talk3=(('m_gestic_talk_relaxed_01', 0, 12), ('f_gestic_talk_relaxed_01', 0, 12), 96), listen=(('m_gestic_listen_neutral_02', 9, 21), ('f_gestic_listen_neutral_01', 0, 12), 48), listen2=(('m_gestic_listen_relaxed_01', 0, 12), ('f_gestic_listen_relaxed_01', 0, 12), 48),
             wait=(('m_idle_waiting_01', 0, 14), ('f_idle_waiting_01', 0, 14), 84), around=(('m_idle_look_around_01', 0, 12), ('f_idle_look_around_01', 0, 12), 72), rest=(('m_idle_breathe_01', 0, 10), ('f_idle_breathe_01', 0, 10), 40))

# own ways to stand (people_stance.py): the recording that gives breath and looks, arms and the leg that carries
OWN = dict(relax=('rest', dict(lean=1.)), folded=('listen2', dict(arms='folded', lean=-.8)), hold=('rest', dict(arms='clasp', lean=.7)), behind=('listen', dict(arms='back', lean=0.)), hip=('listen2', dict(arms='/hip', lean=-1.)), ask=('talk3', dict(arms='hip/', lean=.9, near=True)), idle=('wait', dict(lean=-1.)))
LEANS = ('talk', 'talk2', 'talk3', 'listen', 'listen2', 'around')
hash_of = lambda c: sum(map(ord, c)) % 2


BARE = {'m_a21', 'm_a19', 'm_a15', 'construction_m08', 'construction_m03', 'f_c02'}  # something is on this head already
HOODS = {'m_a21', 'm_a19', 'f_a10', 'f_a06', 'f_c02'}  # cloth frames the face
WORKS = {'construction_m08'}  # gloves
GOWNS = {'m_a21', 'm_a19', 'm_a15', 'f_a10', 'f_a06', 'f_c02'}  # one piece from the shoulders to the feet, as in peds.ts


def bag(body):
    """A paper bag from a shop in the left hand: open at the top, a fold down each side, two cords."""
    x, y, z = hand(body).T; F = np.column_stack([x, y, z]); at = bones(body)['handL'][1]; Q = []; top, low, w, d = -17., -42., 9.5, 3.9
    for k in (-1, 1): Q += [[(k * d, top, -w), (k * d, top, w), (k * d, low, w), (k * d, low, -w)], [(-d, top, k * w), (0, top, k * w * .9), (0, low, k * w * .97), (-d, low, k * w)], [(0, top, k * w * .9), (d, top, k * w), (d, low, k * w), (0, low, k * w * .97)]]
    Q += [[(-d, low, -w), (d, low, -w), (d, low, w), (-d, low, w)], [(-d * .9, top - 1.5, -w * .9), (d * .9, top - 1.5, -w * .9), (d * .9, top - 1.5, w * .9), (-d * .9, top - 1.5, w * .9)]]
    for k in (-1, 1):  # the cord: from the bag to the fingers and back
        a = [(k * d, top, -4.6), (k * d * .55, -11.5, -4.1), (k * .5, -8.6, -2.4), (k * .3, -8.2, 0), (k * .5, -8.6, 2.4), (k * d * .55, -11.5, 4.1), (k * d, top, 4.6)]
        for p, q in zip(a, a[1:]):
            for u in ((.22, 0, 0), (0, .16, .16)): Q.append([np.add(p, u), np.add(q, u), np.subtract(q, u), np.subtract(p, u)])
    V = at + np.array(Q, float).reshape(-1, 3) @ F.T; T = np.array([[4 * i, 4 * i + a, 4 * i + a + 1] for i in range(len(Q)) for a in (1, 2)]); N = np.repeat(np.cross(V[1::4] - V[0::4], V[2::4] - V[0::4]), 4, 0); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); c = V.mean(0); f = ((V.reshape(-1, 4, 3).mean(1) - c) * N[::4]).sum(1) < 0; N[np.repeat(f, 4)] *= -1; return V, T, N


def cap(body, V):
    """A plain sun cap that fits over the hair of this head: a shell a little outside of what is there, and a visor. The shader folds it while nobody wears one."""
    e = SEAT[body]; c = np.array([0, e[1] + 3.5, e[2] - 9.]); q = V[V[:, 1] > e[1] + 1] - c; d = np.linalg.norm(q, axis=1); u = q / d[:, None]; K, R = 24, 7; a = np.arange(K) * 2 * np.pi / K; low = -.44 + .66 * (np.sin(a) * .5 + .5) ** 1.15; D = np.stack([[np.cos(b) * np.cos(a), np.sin(b), np.cos(b) * np.sin(a)] for b in [low + (np.pi / 2 - low) * k / R for k in range(R + 1)]]).transpose(0, 2, 1)  # a = 90 degrees looks ahead
    r = np.array([[max([d[(u @ v) > .965].max(initial=8.5)]) for v in ring] for ring in D]); r[-1] = r[-1].mean()
    for _ in range(3): r = np.maximum(r, (np.roll(r, 1, 1) + np.roll(r, -1, 1) + r * 2) / 4); r[1:-1] = np.maximum(r[1:-1], (r[:-2] + r[2:] + 2 * r[1:-1]) / 4)
    P = c + D * (r + np.array([.1, .45] + [.55] * (R - 1))[:, None])[..., None]; V = [P.reshape(-1, 3)]; T = [[k * K + i, k * K + (i + 1) % K, (k + 1) * K + (i + 1) % K] for k in range(R) for i in range(K)] + [[k * K + i, (k + 1) * K + (i + 1) % K, (k + 1) * K + i] for k in range(R - 1) for i in range(K)]
    F = [i for i in range(K) if np.sin(a[i]) > .6]; m = P[0, F]; w = (np.sin(a[F]) - .6) / .4; tip = m + np.column_stack([m[:, 0] * .06, -1.5 * np.sqrt(w) - .010 * m[:, 0] ** 2 * np.sqrt(w), .8 + 6.4 * np.sqrt(w)]); mid = (m + tip) / 2 + [0, .55, 0]; o = len(V[0]); n = len(F); V += [m, mid, tip]; T += [[o + k * n + i, o + k * n + i + 1, o + (k + 1) * n + i + 1] for k in (0, 1) for i in range(n - 1)] + [[o + k * n + i, o + (k + 1) * n + i + 1, o + (k + 1) * n + i] for k in (0, 1) for i in range(n - 1)]
    V = np.vstack(V); T = np.array(T); N = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); out = np.where(T[:, :1] >= o, [[0, 1, 0]], V[T].mean(1) - c); back = (f * out).sum(1) < 0; T[back] = T[back][:, ::-1]; f[back] *= -1
    for k in range(3): np.add.at(N, T[:, k], f)
    ao = np.ones(len(V)); i = np.arange(o); ao[:o] = np.where(i % 4 == 0, .62, 1) * np.where(i < K, .6, 1); ao[(R * K):o] = .7; ao[o:o + n] = .5  # six panels with their seams, the band, and the shade where the visor begins
    return V, T, N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9), ao


def atlas(tmp, head, body):
    """Colour and relief of one person: body, head, hair and eye beside each other, places as in people_crowd.py. The colour has no gaps, so it takes half the memory: where hair is and where not stands in the green of the relief."""
    from PIL import Image
    C = np.zeros((H, W, 3), np.float32); R = np.zeros((H // 2, W // 2, 3), np.float32); R[:] = (.5, .5, 1)
    def put(A, f, r, only=None):
        if not os.path.exists(f): return
        im = Image.open(f).convert('RGBA'); h, w = A.shape[:2]
        if A is C and r is pc.HEAD: im = people_calm.calm(im).convert('RGBA')
        x, y, a, b = round(r[0] * w), round(r[1] * h), round(r[2] * w), round(r[3] * h); q = np.stack([np.asarray(im.getchannel(k).resize((a, b), Image.LANCZOS), np.float32) for k in ((0, 1, 2) if only is None else (only,) * 3)], -1) / 255; A[y:y + b, x:x + a] = q
    for n, r in (('b_' + body, pc.BODY), ('h_' + head, pc.HEAD)): put(C, f'{tmp}/1024/{n}_c.png', r); put(R, f'{tmp}/1024/{n}_n.png', r)
    hair = f'{tmp}/1024/o_{head}_c.png'; put(C, hair, pc.HAIR); put(R, hair, pc.HAIR, 3); put(C, f'{tmp}/512/iris_c.png', pc.IRIS); return [Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype(np.uint8)) for q in (C, R)]


def trimmed(neck, m, e):
    """The neck under a head without the part that the skin of this head covers, the same rule as src/render/castTrim.ts. cm."""
    from people_avatar import weld
    from scipy.spatial import cKDTree
    k = weld(m.V); E = np.sort(np.vstack([k[m.T[:, [0, 1]]], k[m.T[:, [1, 2]]], k[m.T[:, [2, 0]]]]), 1); E, n = np.unique(E[E[:, 0] != E[:, 1]], axis=0, return_counts=True); rim = np.isin(k, E[n == 1]); u = np.unique(m.T); d, j = cKDTree(m.V[u]).query(neck.V); chin = neck.V[:, 1] > e - 13.6
    gone = (~rim[u[j]] | chin & (neck.V[:, 2] > 4)) & (d < np.where(chin, 5.6, 2.6)); jaw = gone & chin & (neck.V[:, 2] > 4); return neck.part(~(gone[neck.T].all(1) | jaw[neck.T].any(1)))


def write(tmp, root, cast, fn, say):
    g = Glb(tmp); g.material('none'); short = fn['short']; pc.bag = bag; os.makedirs(tmp + '/fine', exist_ok=True); L = json.load(open(pc.HERE + '/people_crowd.json')) + json.load(open(pc.HERE + '/people_fine.json')); only = [int(k) for k in os.environ.get('ONLY', '').split(',') if k]; u8 = lambda q: np.round(q).astype(np.uint8); kind = lambda h: 'c' if 'Child' in h else 'b' if 'Female' in h else 'a'
    whole = fn['bust']; fn = {**fn, 'bust': lambda a, m: whole(a, m) if a.body == 'c' else trimmed(whole(a, m), m, SEAT[a.body][1])}
    for i, (A, B) in enumerate(L):
        if only and i not in only: continue
        both = atlas(tmp, short(A), short(B)); picture = np.asarray(both[0], np.float32) / 255
        for q, s in zip(both, 'cn'): q.save(f'{tmp}/fine/{s}{i:02d}.png', compress_level=1)
        body, V, T, N, U, w, X, C, ao, ph = pc.person(tmp, root, A, B, cast, **fn)
        if short(B) in GOWNS: k = np.isin(X[:, 0], (1, 2)); X[k, 1] = X[k, 1].mean()  # one cloth from the shoulders to the hem: without this a line crosses it at the hips
        skin = X[:, 0] == pc.SKIN; low = V[:, 1] < pc.SEAT[body][1] - 9; ao[skin & low] = np.maximum(ao[skin & low], .62)  # the neck has two layers, the hidden one is dark and shows through as spots
        u = (U[T].mean(1) - [pc.HEAD[0], pc.HEAD[1]]) / [pc.HEAD[2], pc.HEAD[3]]; T = T[~(skin[T[:, 0]] & (u[:, 0] < .30) & (u[:, 1] > .60) & (np.abs(V[T].mean(1)[:, 0]) < 4) & (V[T].mean(1)[:, 1] < pc.SEAT[body][1] - 5) & (V[T].mean(1)[:, 1] > pc.SEAT[body][1] - 16) & (V[T].mean(1)[:, 2] > 2.5))]  # rests of the mouth
        e = SEAT[body][1]; cloth = pd.cloth_of(short(A), X, U, picture, ph); held = ph > 0; name = short(A)
        if name not in WORKS: C, g_ = pd.matched(V, X, U, C, picture, w, [pc.BONES.index('handL'), pc.BONES.index('handR')], e)
        V, T, N, U, w, X, C, ao, ph = people_calm.cover(short(B), body, V, T, N, U, w, X, C, ao, ph, picture, e); skin = X[:, 0] == pc.SKIN; held = ph > 0; cloth = np.append(cloth, np.zeros(len(V) - len(cloth), bool))
        if name in HOODS: C[skin] = 1.  # no neck shows: its colour made the chin pale
        if name == 'f_a10': T = T[~(skin[T].all(1) & (V[T][:, :, 1].min(1) < e - 12) & (V[T][:, :, 1].min(1) > e - 14) & (np.abs(V[T].mean(1)[:, 0]) < 5))]  # a strip of the throat hangs free under the chin
        if name in pd.SCARF: T, gone = pd.lining(V, T, N, X, ao, cloth); say('scarf', i, gone, int(cloth.sum()), 'mixed', int(((cloth[T].sum(1) % 3) > 0).sum()))
        if name in pd.SCARF and A != B or name in ('m_a21', 'm_a19'):
            hang = cloth | (X[:, 0] == pc.HAIRY) & (name == 'f_a06')  # with its fringe
            V, T, w = pd.drape(V, T, N, w, X, hang, e, name)
            if name == 'f_a06': V, T = pd.under(V, T, N, X, cloth, e)
        if name in HOODS: q = cloth & (V[:, 1] > e - 16) | (X[:, 0] == 1) & (V[:, 1] > e - 14) & (np.abs(V[:, 0]) < 14); ao = pd.framed(V, T, X, C, ao, q, e); ao[skin & ~cloth & (V[:, 1] < e - 11.5)] *= .5
        T, gone = pd.lining(V, T, N, X, ao, np.isin(X[:, 0], (1, 2)) & (w[:, [pc.BONES.index(k + d) for k in ('arm', 'fore', 'hand') for d in 'LR']].sum(1) < .2), e * .62); say('lining', i, gone)
        if body != 'b' and short(A) not in BARE: cv, ct, cn, ca = cap(body, V[(ph == 0) & (w[:, pc.BONES.index('head')] > .5)]); k = len(cv); z = np.zeros((k, len(pc.BONES))); z[:, pc.BONES.index('head')] = 1; T = np.vstack([T, ct + len(V)]); V, N, U, w, X, C = (np.vstack(p) for p in ((V, cv), (N, cn), (U, np.tile([.97, .9], (k, 1))), (w, z), (X, np.tile([5, .5], (k, 1))), (C, np.ones((k, 3))))); ao = np.append(ao, ca); ph = np.append(ph, np.full(k, .25))
        j = np.argsort(-w, 1)[:, :2]; w = np.take_along_axis(w, j, 1); w = w[:, 0] / np.maximum(w.sum(1), 1e-9)
        at = dict(POSITION=g.acc((V / 100).astype(np.float32), 'VEC3', mm=True), NORMAL=g.acc((N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)).astype(np.float32), 'VEC3'), TEXCOORD_0=g.acc(U.astype(np.float32), 'VEC2'), _B=g.acc(u8(np.column_stack([j[:, 0] * 8, j[:, 1] * 8, w * 255, X[:, 0] * 32])), 'VEC4'), _M=g.acc(u8(np.column_stack([np.sqrt(np.clip(X[:, 1], 0, 1)) * 255, ao * 255, ph * 255, ao * 0])), 'VEC4'), _S=g.acc(u8(np.column_stack([np.sqrt(np.clip(C, 0, 4) / 4) * 255, ao * 0])), 'VEC4'))
        g.j['meshes'].append(dict(name=f'walker{i}', extras=dict(body=body, head=short(A), wear=short(B)), primitives=[dict(attributes=at, indices=g.acc(T.astype(np.uint32).ravel(), 'SCALAR', target=34963), material=0)])); g.j['scenes'][0]['nodes'].append(g.node(name=f'walker{i}', mesh=len(g.j['meshes']) - 1)); say('fine', i, A, B, len(T), len(V))
    rows, clips = [], {}
    def add(name, body, q, m, K, size, own=None): clips[f'{name}_{body}'] = [sum(len(r) for r in rows), K, round(size, 3)]; rows.append(pc.bake(body, q, m, K, own))
    for body in 'abc':
        if body == 'c': q, m, way = pc.stride(root, body); add('walk', body, loose(q, body, 3, 10), m, pc.STEPS, way)
        for c, (fa, fb, K) in dict(STILL, stand=(('m_idle_neutral_05', 0, 12), ('f_idle_neutral_05', 0, 12), 48), look=(('m_idle_neutral_03', 0, 10), ('f_idle_neutral_02', 0, 10), 40)).items():
            if c in ('stand', 'look') and body != 'c' or body == 'c' and c not in ('stand', 'look', 'around', 'rest', 'listen'): continue
            f, t0, t1 = fb if body == 'b' else fa; ts, q, m = pm.way(root, f, body, t0, t1, 10, .8); add(c, body, loose(q, body, *((5, 13) if body != 'b' else (0, 12))), m, K, float(ts[-1]), dict(lean=.55 if hash_of(c) else -.55, near=True) if c in LEANS else None)
        for c, (of, own) in OWN.items():
            if body == 'c' and c not in ('relax', 'hold') or body == 'b' and c == 'behind': continue
            f, t0, t1 = STILL[of][1 if body == 'b' else 0]; ts, q, m = pm.way(root, f, body, t0, t1, 10, .8); add(c, body, loose(q, body, *((5, 13) if body != 'b' else (0, 12))), m, 36, float(ts[-1]), own)
    X = np.concatenate(rows); X = np.stack([X[:, :, 2], X[:, :, 1], -X[:, :, 0]], 2).astype(np.float16); X.tofile(f'{tmp}/fine/steps.bin')
    json.dump(dict(rows=len(X), clips=clips, eyes=dict(c=round(float(bones('c')['head'][1][1]) / 100, 3)), more=[[short(h), short(b), kind(h)] for h, b in L[len(json.load(open(pc.HERE + '/people_crowd.json'))):]]), open(f'{tmp}/fine/fine.json', 'w')); g.write(f'{tmp}/fine_raw.glb'); say('steps', X.shape, X.nbytes // 1024, 'KB', clips)
