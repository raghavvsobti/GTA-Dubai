"""Drivers and riders for the traffic: small meshes of the cast, posed on their seat, with the colours of their pictures in the corners.

  node pipeline/blender/transit_people.mjs <workDir> <basisu> a:m_a02:m_a02 ...    unpacks meshes and pictures
  python pipeline/blender/transit_people.py <workDir>                              writes transit_people.npz beside this file, which is all that figure() needs
  python pipeline/blender/transit_people.py --cars <rawDir>                        seats them in the private cars of the raw traffic files (after art/export.mjs, before art/bake.mjs)

The avatars are Microsoft Rocketbox (MIT, licence text in public/assets/models/cast). Blender space: x forward, y left, z up.
"""
import json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); FILE = os.path.join(HERE, 'transit_people.npz'); A = np.array; TURN = A([[0, 0, 1], [1, 0, 0], [0, 1, 0]], float) # cast space to vehicle space
unit = lambda v: v / max(np.linalg.norm(v), 1e-9)


def pack(work):
    from PIL import Image, ImageFilter
    J = json.load(open(os.path.join(work, 'people.json'))); out = {}; meta = {'rig': {}, 'people': {}}
    for k, R in J['rig'].items():
        G = []
        for p, a in zip(R['parent'], R['at']): G.append(A(a) if p < 0 else G[p] + A(a))
        meta['rig'][k] = {'names': R['names'], 'parent': R['parent'], 'joint': (A(G) @ TURN.T).round(5).tolist()}
        J['rig'][k]['bind'] = (A(R['inverse'][0]).reshape(4, 4).T, G[0])
    for who, q in J['people'].items():
        M, g = J['rig'][q['rig']]['bind']; P, N, C, JO, W, F, K, LI, n = [], [], [], [], [], [], [], [], 0
        for part in q['parts']:
            p = A(part['P'], float).reshape(-1, 3); p = (np.c_[p, np.ones(len(p))] @ M.T)[:, :3] + g; no = A(part['N'], float).reshape(-1, 3); uv = A(part['T'], float).reshape(-1, 2)
            if part['picture']:
                im = Image.open(part['picture']).convert('RGB'); im = im.filter(ImageFilter.GaussianBlur(im.size[0] / (260 if part['name'].startswith('skin') else 160))); px = np.asarray(im, float) / 255; h, w = px.shape[:2]; c = px[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)]; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
            else: c = np.tile((.02, .018, .016), (len(p), 1))
            P.append(p @ TURN.T); N.append(no @ TURN.T); C.append(c); JO.append(A(part['J'], int).reshape(-1, 4)); w = A(part['W'], float).reshape(-1, 4); W.append(w / w.sum(1, keepdims=True)); F.append(A(part['F'], int).reshape(-1, 3) + n); LI.append(A(part['L'], int).reshape(-1, 3) + n); K.append(np.full(len(p), {'s': 0, 'h': 1, 'c': 3, 'b': 2}[part['name'][0]])); n += len(p)
        key = who.split(':')[1] + '_' + who.split(':')[2]; meta['people'][key] = q['rig']
        for nm, l, t in (('P', P, np.float32), ('N', N, np.float32), ('C', C, np.float32), ('J', JO, np.uint8), ('W', W, np.float32), ('F', F, np.uint16), ('L', LI, np.uint16), ('K', K, np.uint8)): out[f'{key}.{nm}'] = np.concatenate(l).astype(t)
        print(key, sum(map(len, F)), 'triangles, behind glass', sum(map(len, LI)))
    np.savez_compressed(FILE, meta=np.frombuffer(json.dumps(meta).encode(), np.uint8), **out); print(os.path.getsize(FILE) // 1024, 'KiB')


_D = None
def data():
    global _D
    if _D is None: z = np.load(FILE); _D = (json.loads(bytes(z['meta'])), z)
    return _D
def turn(axis, a): x, y, z = unit(A(axis, float)); c, s = math.cos(a), math.sin(a); K = A([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def frame(d, n): d = unit(d); n = unit(n - d * (n @ d)); return np.stack([d, n, np.cross(d, n)], 1)
def reach(a, b, l1, l2, hint):
    """Middle joint of a limb from a to b that bends towards the hint. b moves closer when it is out of reach."""
    d = b - a; l = np.linalg.norm(d); m = (l1 + l2) * .995
    if l > m: b = a + d / l * m; l = m
    x = (l1 * l1 - l2 * l2 + l * l) / (2 * l); h = math.sqrt(max(l1 * l1 - x * x, 0)); u = unit(d); s = hint - a; s = unit(s - u * (s @ u)); return a + u * x + s * h, b


def figure(who, hip, lean=0., hands=None, feet=None, knees=None, grip='wheel', look=0., tint=None, sleeves=False, trousers=None, hair=True, cut=False):
    """Posed person (cut: the light one for a cab, without the legs below the knee): V, F, N, C, K (0 skin, 2 clothes, 3 cap) and the frame of the head. hands, feet, knees: [left, right] places of wrist, ankle and knee. lean: forward angle of the back."""
    meta, z = data(); rig = meta['rig'][meta['people'][who]]; names = rig['names']; I = {n: i for i, n in enumerate(names)}; R0 = A(rig['joint']); par = rig['parent']; G = {k: z[f'{who}.{k}'] for k in 'PNCJWFK'}; G['F'] = z[f'{who}.L'] if cut else G['F']; rot = [np.eye(3)] * len(names); pos = R0.copy(); shift = A(hip, float) - R0[0]; Y = (0, 1, 0)
    back = {'hips': .55, 'spine': .72, 'mid': .88, 'chest': 1.06, 'neck': .62, 'head': .18}
    for i, n in enumerate(names):
        p = par[i]; b = n[:-1] if n[-1] in 'LR' else n; pos[i] = A(hip, float) if p < 0 else pos[p] + rot[p] @ (R0[i] - R0[p]); rot[i] = turn(Y, lean * back[n] + (look if n == 'head' else 0)) if n in back else rot[p]
        if b not in ('arm', 'leg') : continue
    def limb(names_, target, hint, side):
        a, b, c = (I[n + side] for n in names_); l1, l2 = np.linalg.norm(R0[b] - R0[a]), np.linalg.norm(R0[c] - R0[b]); mid, end = reach(pos[a], A(target, float), l1, l2, A(hint, float)); bend0 = np.cross(R0[b] - R0[a], R0[c] - R0[b]); bend0 = bend0 if np.linalg.norm(bend0) > 1e-4 else A((0, 1., 0)); bend = np.cross(mid - pos[a], end - mid)
        if np.linalg.norm(bend) < 1e-5: bend = rot[a] @ bend0
        rot[a] = frame(mid - pos[a], bend) @ frame(R0[b] - R0[a], bend0).T; rot[b] = frame(end - mid, bend) @ frame(R0[c] - R0[b], bend0).T; pos[b], pos[c] = mid, end; return a, b, c
    def follow(i, skip=()):
        for j in range(i + 1, len(names)):
            if par[j] == i and j not in skip: pos[j] = pos[i] + rot[i] @ (R0[j] - R0[i]); rot[j] = rot[i]; follow(j, skip)
    for s, side in ((1, 'L'), (-1, 'R')):
        if hands is not None:
            sh = pos[I['arm' + side]]; h = A(hands[0 if s > 0 else 1], float); a, b, c = limb(('arm', 'fore', 'hand'), h, (sh + h) / 2 + A((-.10, s * .16, -.30)), side); t = I['twist' + side]; rot[t] = rot[b]; pos[t] = pos[b] + rot[b] @ (R0[t] - R0[b])
            f0 = R0[I['index1' + side]] - R0[c]; k0 = R0[I['index1' + side]] - R0[I['rest1' + side]]; pn0 = np.cross(f0, k0) * s; f1 = unit(pos[c] - pos[b]); pn1 = A((.25, 0, -1.)) if grip == 'bar' else A((.5, -s * .9, -.25)); f1 = unit(f1 * .55 + (A((.8, 0, -.25)) if grip == 'bar' else A((.6, 0, .5))) * .7); rot[c] = frame(f1, pn1) @ frame(f0, pn0).T; follow(c)
            ax = unit(np.cross(f1, pn1 - f1 * (pn1 @ f1)))
            for chain, steps in (('index', (55, 75, 55)), ('rest', (60, 75, 55)), ('thumb', (30, 35, 30))):
                g = 0.
                for q, st_ in enumerate(steps): g += math.radians(st_); i = I[f'{chain}{q + 1}{side}']; p = par[i]; pos[i] = pos[p] + rot[p] @ (R0[i] - R0[p]); rot[i] = turn(ax, g) @ rot[c]
        if feet is not None:
            ft = A(feet[0 if s > 0 else 1], float); a, b, c = limb(('leg', 'shin', 'foot'), ft, knees[0 if s > 0 else 1], side); rot[c] = turn(Y, .08); follow(c)
    for side in 'LR': # the little finger is short: its tip bends at the second joint of the hand, not at the third
        r3, r2 = I['rest3' + side], I['rest2' + side]; back_ = G['P'][:, 0] < R0[I['rest1' + side]][0] - .018; G['J'] = np.where((G['J'] == r3) & back_[:, None], r2, G['J'])
    v = np.zeros((len(G['P']), 3)); no = np.zeros_like(v); P, N = G['P'].astype(float), G['N'].astype(float)
    for q in range(4):
        j, w = G['J'][:, q].astype(int), G['W'][:, q][:, None]; T = A(rot)[j]; v += w * (np.einsum('nij,nj->ni', T, P - R0[j]) + pos[j]); no += w * np.einsum('nij,nj->ni', T, N)
    no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-9); C = G['C'].astype(float).copy(); first = G['J'][np.arange(len(P)), G['W'].argmax(1)].astype(int); lum = C.mean(1)
    def dye(group, col):
        sel = (G['K'] == 2) & np.isin(first, [i for i, n in enumerate(names) if (n[:-1] if n[-1] in 'LR' else n) in group])
        if sel.any() and not sleeves: sel = sel & (np.abs(np.log((lum + .004) / (np.median(lum[sel]) + .004))) < 1.1) # not the bare arm below a short sleeve
        if sel.any(): C[sel] = np.clip(A(col[:3]) * (lum[sel] / max(np.median(lum[sel]), .01)).clip(.55, 1.35)[:, None], 0, 1)
    h = I['head']; q = (P - (R0[I['eyeL']] + R0[I['eyeR']]) / 2); scalp = (G['K'] == 0) & ((q[:, 2] > .062 + .25 * np.maximum(0, np.abs(q[:, 1]) - .045)) & (q[:, 0] < .02) | (q[:, 0] < -.085) & (q[:, 2] > -.035)) & (not (G['K'] == 3).any()) # a short cut grown out of the scalp: hair cards need a picture with holes
    v[scalp] += no[scalp] * (.007 if hair else 0); C[scalp] = A((.017, .013, .010)); G['K'] = np.where(scalp, 1, G['K'])
    if trousers is not None: dye(('leg', 'shin'), trousers); dye(('hips',), trousers)
    if tint is not None: dye(('spine', 'mid', 'chest', 'clav', 'hips')[:4 if trousers is not None else 5] + (('arm', 'fore', 'twist') if sleeves else ()), tint)
    F = G['F'].astype(int); F = F[z[f'{who}.K'][F[:, 0]] != 1]; F = F if hair else F[z[f'{who}.K'][F[:, 0]] != 3]
    if cut: low = np.isin(first, [i for i, n in enumerate(names) if n[:-1] in ('shin', 'foot', 'toe')]); F = F[~low[F].all(1)]
    use = np.unique(F); G['K'] = np.where(z[f'{who}.K'] == 3, 3, np.where(z[f'{who}.K'] == 2, 2, 0)); to = np.zeros(len(P), int); to[use] = np.arange(len(use)); e = [pos[I['eye' + s]] for s in 'LR']; at = lambda x, y, z: pos[h] + rot[h] @ (A((x, y, z), float) + (R0[I['eyeL']] + R0[I['eyeR']]) / 2 - R0[h]); return v[use], to[F], no[use], C[use], G['K'][use], at, e, rot[h]


def ball(c, r, R, n=6, m=3, colour=None):
    """Eyes: a ball with the iris painted into its front rings."""
    V, F, C = [], [], []
    for i in range(m + 1):
        a = math.pi * .55 * i / m
        for j in range(n): b = 2 * math.pi * j / n; V.append(c + R @ A((r * math.cos(a), r * math.sin(a) * math.cos(b), r * math.sin(a) * math.sin(b)))); C.append((.012, .008, .006) if i < 1 else (.03, .015, .008) if i < 2 else (.62, .58, .55))
    for i in range(m):
        for j in range(n): k = (j + 1) % n; F.append((i * n + j, (i + 1) * n + j, (i + 1) * n + k)); F.append((i * n + j, (i + 1) * n + k, i * n + k))
    V = A(V); return V, F, (V - c) / r, C


def seat_cars(raw, most=11_300):
    """Replaces the plain driver (part 10) of the traffic cars: full on the close level, the light copy on the near level where the budget allows it."""
    meta, _ = data(); keys = list(meta['people'])
    for f in ('traffic_cars', 'traffic_close', 'police', 'police_close'):
        if not os.path.exists(os.path.join(raw, f + '.json')): continue
        J = json.load(open(os.path.join(raw, f + '.json'))); b = open(os.path.join(raw, f + '.bin'), 'rb').read(); out, off = [], 0
        for k, n in enumerate(J['nodes']):
            if not n.get('mesh'): continue
            m = n['mesh']; at = {q: np.frombuffer(b, np.float32, a['count'], a['offset']).reshape(-1, a['size']) for q, a in m['attrs'].items()}; ix = np.frombuffer(b, np.uint32, m['index']['count'], m['index']['offset']).reshape(-1, 3); who, _, lv = n['name'].rpartition('_'); part = at['aPart'][:, 0].round() if 'aPart' in at else np.zeros(0)
            if lv in ('close', 'near') and (part == 10).any():
                P = at['position']; old = P[part == 10]; top = old[old[:, 1] > old[:, 1].max() - .03]; eye = A([top[:, 0].mean() + .061, old[:, 1].max() - .122, (old[:, 2].max() + old[:, 2].min()) / 2]); hand = []
                for e in (-1, 1): q = old[(old[:, 2] - eye[2]) * e > .05]; hand.append(q[q[:, 0] > q[:, 0].max() - .05].mean(0))
                K = .95; veh = lambda p: (A([p[0], -p[2], p[1]]) - base) / K; base = A([eye[0], -eye[2], eye[1]]) + A([-.262, 0, -.625]); lean = -.24; name = keys[sum(map(ord, who)) * 7 % len(keys)]; H = [veh(h - A([.045, .02, 0])) for h in hand]
                V, F, N, C, Kd, _, eyes, R = figure(name, (0, 0, 0), lean, H, [(.80, e * .11, -.36) for e in (1, -1)], [(.5, e * .17, .25) for e in (1, -1)], cut=lv == 'near'); V, F, N, C, r = [V], [F], [N], [C], [np.where(Kd == 0, .55, .85)]
                if lv == 'close':
                    for e in eyes: v, f_, n_, c = ball(e, .0125, R); F.append(A(f_) + sum(map(len, V))); V.append(v); N.append(n_); C.append(A(c)); r.append(np.full(len(v), .12))
                V, F, N, C, r = map(np.concatenate, (V, F, N, C, r)); V = V * K + base; body = ix[part[ix[:, 0]] != 10]; g = next((q for q in J['nodes'] if q['name'] == who + '_glass'), None); size = len(body) + len(F) + (g['mesh']['index']['count'] // 3 if g and lv == 'near' else 0)
                if lv == 'near' and size > most: print(f'  {n["name"]}: plain driver stays, {size} would be too many')
                else:
                    use = np.unique(body); to = np.zeros(len(P), np.uint32); to[use] = np.arange(len(use)); flip = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); new = {'position': flip(V), 'normal': flip(N), 'color': C, 'aORM': np.stack([np.ones(len(V)), r, np.zeros(len(V))], 1), 'aPart': np.full((len(V), 1), 10.)}
                    at = {q: np.concatenate([a[use], new.get(q, np.zeros((len(V), a.shape[1])))]).astype(np.float32) for q, a in at.items()}; ix = np.concatenate([to[body], (F + len(use)).astype(np.uint32)]).astype(np.uint32); print(f'  {n["name"]}: {name}, {len(F)} triangles, all {size}')
            def put(a): c = a.tobytes(); out.append(c); return len(c)
            for q, a in at.items(): l = put(a); m['attrs'][q] = {'size': a.shape[1], 'offset': off, 'count': a.size}; off += l
            l = put(ix); m['index'] = {'offset': off, 'count': ix.size}; off += l
        json.dump(J, open(os.path.join(raw, f + '.json'), 'w')); open(os.path.join(raw, f + '.bin'), 'wb').write(b''.join(out))


if __name__ == '__main__': seat_cars(sys.argv[2]) if sys.argv[1] == '--cars' else pack(sys.argv[1])
