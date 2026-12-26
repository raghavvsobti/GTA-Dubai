"""The shared file of the cast: two skeletons, all clips of the story, the balls of the eyes, glasses and the threads of the cloth."""
import numpy as np
import people_anim as pa, people_mocap as pm
from people_glb import Glb
from people_rig import SEAT, bones, hand, unit

S = 2.; smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# clip -> recording for body a, for body b, part in seconds, keys per second
TAKES = dict(stand=(('m_idle_neutral_05', 0, 18), ('f_idle_neutral_05', 0, 18), 8), stand2=(('m_gestic_listen_neutral_01', 14, 32), ('f_idle_neutral_02', 0, 11.2), 8),
             talk=(('m_gestic_talk_neutral_02', 0, 20), ('f_gestic_talk_neutral_02', 0, 20), 12), talk2=(('m_gestic_talk_relaxed_01', 0, 18), ('f_gestic_talk_neutral_01', 0, 18), 12), listen=(('m_gestic_listen_neutral_02', 4, 22), ('f_gestic_listen_neutral_01', 0, 16), 8),
             phone=(('m_cell_phone_talk_01', 2, 18), ('m_cell_phone_talk_01', 2, 18), 8), text=(('m_cell_phone_textmessage', 3, 17), ('f_cell_phone_textmessage', 3, 17), 10), wave=(('m_wave_01', 0, None), ('f_wave_01', 0, None), 15), sit=(('m_sit_chair_idle_neutral_01', 0, 16), ('f_sit_chair_idle_neutral_01', 0, 16), 8), cheer=(('m_cheer_04', 0, None), ('f_cheer_04', 0, None), 15))
WALK = dict(a='m_walk_neutral', b='f_walk_neutral_01'); PACE = 1.3  # metres a second, see src/render/cast.ts


def turned(p, q):
    """p after q, as (x, y, z, w)."""
    a, b = np.broadcast_arrays(p, q); v, u = a[..., :3], b[..., :3]; return np.concatenate([a[..., 3:] * u + b[..., 3:] * v + np.cross(v, u), a[..., 3:] * b[..., 3:] - (v * u).sum(-1, keepdims=True)], -1)


def loose(q, body, arm, curl):
    """Shoulders down, arms nearer to the body, fingers a little bent: the recordings hold them stiff."""
    N = list(bones(body)); q = q.copy(); H = hand(body); spin = lambda ax, deg: np.append(np.sin(np.radians(deg) / 2) * np.asarray(ax, float), np.cos(np.radians(deg) / 2))
    for s, g in (('L', 1), ('R', -1)):
        for n, d in (('clav', 3.5 if body == 'a' else 2.), ('arm', arm)): i = N.index(n + s); q[:, i] = turned(spin([0, 0, 1], -g * d), q[:, i])
        z = H[:, 2] * [g, 1, 1]
        for f, k in (('index', .7), ('rest', 1.)):
            for j, m in ((1, .8), (2, 1.2), (3, .8)):
                if f'{f}{j}{s}' in N: i = N.index(f'{f}{j}{s}'); q[:, i] = turned(spin(z, -g * curl * k * m), q[:, i])
    for t in range(1, len(q)): f = (q[t] * q[t - 1]).sum(1) < 0; q[t, f] *= -1
    return q


def eye(body, n):
    """Ball with the bulge of the cornea, looking along z. The picture of the iris covers it."""
    r = dict(a=1.75, b=1.47)[body]; ir = .575 / r; th = np.concatenate([[0], np.linspace(.18, 1, 5) * ir, np.linspace(ir * 1.22, 1.5, 6)]); V, uv, N = [], [], []
    for a in th:
        for b in np.arange(n) / n * 2 * np.pi: d = np.array([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)]); V.append(d * r * (1 + .035 * smooth(ir * 1.15, ir * .3, a))); q = min(.5, .5 * a * (.5 / ir) / 1.62); uv.append([.5 + q * np.cos(b), .5 + q * np.sin(b)]); N.append(d)
    i = np.arange(len(th) * n).reshape(-1, n); j = np.roll(i, -1, 1); return np.array(V), np.vstack([np.column_stack([i[:-1].ravel(), i[1:].ravel(), j[1:].ravel()]), np.column_stack([i[:-1].ravel(), j[1:].ravel(), j[:-1].ravel()])[n:]]), np.array(N), np.array(uv)


def takes(root):
    out = {}
    for body in 'ab':
        J = bones(body); N = list(J); made = pa.bake(body); C = {k: made[k] for k in ('clipboard', 'handshake', 'luggage')}
        for c, (a, b, fps) in TAKES.items(): f, t0, t1 = a if body == 'a' else b; ts, q, m = pm.way(root, f, body, t0, t1, fps, .8 if t1 else 0); C[c] = ts, loose(q, body, *((5, 13) if body == 'a' else (0, 12))) if c in ('stand', 'stand2', 'listen', 'talk', 'talk2') else q, m
        ts, D, h = pm.clip(root, WALK[body], body, 30); L = pm.local(D, body); q = np.array([[pa.quat(r) for r in f] for f in L]); m = h - J['hips'][1]; way = m[-1, 2] - m[0, 2]; m[:, 2] -= m[0, 2] + way * ts / ts[-1]; m[:, 2] -= m[:, 2].mean(); T = way / 100 / PACE
        for t in range(1, len(q)): f = (q[t] * q[t - 1]).sum(1) < 0; q[t, f] *= -1
        q[-1] = q[0]; m[-1] = m[0]
        for t in range(1, len(q)): f = (q[t] * q[t - 1]).sum(1) < 0; q[t, f] *= -1
        C['walk'] = ts / ts[-1] * T, loose(q, body, 3 if body == 'a' else 0, 10), m; out[body] = C
    return out


def write(TMP, root, cast, say):
    import json, people_tiles as ph
    g = Glb(TMP); clips = takes(root)
    for body in 'ab':
        J = bones(body); N = list(J); ids = {}; node = g.node(name='set_' + body, children=[]); g.j['scenes'][0]['nodes'].append(node)
        for n in N: p, at = J[n]; o = J[p][1] if p else np.zeros(3); ids[n] = g.node(name=n + '_' + body, translation=((at - o) / 100).round(5).tolist()); q = g.j['nodes'][ids[p]] if p else g.j['nodes'][node]; q.setdefault('children', []).append(ids[n])
        M = np.tile(np.eye(4, dtype=np.float32), (len(N), 1, 1)); M[:, :3, :3] *= S; M[:, :3, 3] = -np.array([J[n][1] for n in N]) / 100; g.j['skins'].append(dict(name=body, joints=[ids[n] for n in N], skeleton=ids['hips'], inverseBindMatrices=g.acc(M.transpose(0, 2, 1).reshape(-1, 16), 'MAT4', target=None)))
        w = np.zeros((3, len(N))); w[:, 0] = 1; i = g.mesh('rig_' + body, 'none', np.eye(3) * .01, np.array([[0, 1, 2]]), np.eye(3), np.eye(3)[:, :2], S, None, None, w); g.j['scenes'][0]['nodes'].append(g.node(name='rig_' + body, mesh=i, skin=len(g.j['skins']) - 1))
        for c, (ts, q, m) in clips[body].items():
            A = dict(name=f'{c}_{body}', samplers=[], channels=[]); tt = g.acc(ts.astype(np.float32), 'SCALAR', target=None, mm=True); one = g.acc(np.array([ts[0], ts[-1]], np.float32), 'SCALAR', target=None, mm=True)
            def track(n, path, a, t=tt): A['samplers'].append(dict(input=t, output=a, interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=n, path=path)))
            for i, n in enumerate(N):
                if np.abs(np.abs(q[:, i, 3]) - 1).max() < 1e-6: continue
                still = np.abs(q[:, i] - q[0, i]).max() < 2e-3; track(ids[n], 'rotation', g.acc(np.round((np.repeat(q[:1, i], 2, 0) if still else q[:, i]) * 32767).astype(np.int16), 'VEC4', True, None), one if still else tt)
            track(ids['hips'], 'translation', g.acc(((m + J['hips'][1]) / 100).astype(np.float32), 'VEC3', target=None)); g.j['animations'].append(A)
        for l, n in enumerate((28, 14)): V, T, Q, uv = eye(body, n); i = g.mesh(f'eye_{body}_{l}', 'iris', V / 100, T, Q, uv, .5, None, np.ones((len(V), 2))); g.j['scenes'][0]['nodes'].append(g.node(name=f'eye_{body}_{l}', mesh=i, scale=[.5] * 3))
    for n, d in zip(('glasses', 'lens'), ph.glasses()): i = g.mesh(n, 'none', d['V'] / 100, d['T'], d['N'], np.zeros((len(d['V']), 2)), .5, None, np.ones((len(d['V']), 2))); g.j['scenes'][0]['nodes'].append(g.node(name=n, mesh=i, scale=[.5] * 3))
    g.material('beard'); [g.material('weave_' + k) for k in ('poplin', 'jersey', 'denim', 'twill', 'grain')]; g.write(f'{TMP}/rig_raw.glb'); json.dump({b: np.round(hand(b), 4).T.tolist() for b in 'ab'}, open(f'{TMP}/hands.json', 'w')); say('rig', {k: round(float(v[0][-1]), 2) for k, v in clips['a'].items()}, len(g.b) // 1024, 'KB')
