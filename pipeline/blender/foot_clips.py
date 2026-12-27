"""The player on foot: walk, run, fast run and turns on the spot, written to public/assets/models/foot_clips.bin in the form of outings_anim.py.
Recordings of the Rocketbox library (MIT), nothing is estimated. All gaits begin where the left foot is furthest in front, so the game can mix them step by step. A turn is written over the angle, not over the time.
python foot_clips.py <out.bin> <root of the library>"""
import json, struct, sys
import numpy as np
import people_anim as pa, people_mocap as pm
from people_clips import loose, turned
from people_rig import bones

GAITS = dict(walk=('m_walk_neutral', 'f_walk_neutral_01', 3, 0, 10), run=('m_run_neutral', 'f_run_neutral', 4, 0, 16), sprint=('m_run_fast_02', 'f_run_fast_01', 4, 0, 18))
TURNS = dict(turnL=('m_turn_left_90', 'f_turn_left_90'), turnR=('m_turn_right_90', 'f_turn_right_90'))
KEYS = 32


def even(q):
    for t in range(1, len(q)): f = (q[t] * q[t - 1]).sum(1) < 0; q[t, f] *= -1
    return q


def at(q, m, u):
    """The pose at a place between two keys."""
    i = np.minimum(np.floor(u).astype(int), len(q) - 2); k = (u - i)[:, None]; return pm.slerp(q[i], q[i + 1], k[:, None]), m[i] * (1 - k) + m[i + 1] * k


def quats(D, body): return even(np.array([[pa.quat(r) for r in f] for f in pm.local(D, body)]))


def gait(root, name, body, arm, curl):
    ts, D, h = pm.clip(root, name, body, 30); J = bones(body); N = list(J); P = {}
    for k in N: p = J[k][0]; P[k] = h if p is None else P[p] + np.einsum('tij,j->ti', D[:, N.index(p)], J[k][1] - J[p][1])
    way = h[-1] - h[0]; n = len(ts) - 1; q = quats(D, body); m = h - J['hips'][1]
    for i in (0, 2): m[:, i] -= way[i] * ts / ts[-1]; m[:, i] -= m[:-1, i].mean()
    q[-1] = q[0]; m[-1] = m[0]; even(q); first = int(np.argmax((P['footL'] - h)[:-1, 2])); q, m = at(np.concatenate([q[:-1], q]), np.concatenate([m[:-1], m]), first + np.linspace(0, n, KEYS + 1))
    return ts[-1], loose(even(q), body, arm, curl), m, float(np.hypot(way[0], way[2]) / 100)


def turn(root, name, body):
    ts, D, h = pm.clip(root, name, body, 30); J = bones(body); f = D[:, 0] @ np.array([0, 0, 1.]); yaw = np.unwrap(np.arctan2(f[:, 0], f[:, 2])); yaw -= yaw[0]; g = np.sign(yaw[-1]); a = np.maximum.accumulate(yaw * g) + np.arange(len(yaw)) * 1e-6; a = (a - a[0]) / (a[-1] - a[0])
    c, s = np.cos(-yaw), np.sin(-yaw); Y = np.zeros((len(ts), 3, 3)); Y[:, 0, 0] = c; Y[:, 0, 2] = s; Y[:, 1, 1] = 1; Y[:, 2, 0] = -s; Y[:, 2, 2] = c; D = np.einsum('tij,tbjk->tbik', Y, D); m = np.einsum('tij,tj->ti', Y, h) - J['hips'][1]
    q, m = at(quats(D, body), m, np.interp(np.linspace(0, 1, KEYS + 1), a, np.arange(len(a)))); m[:, [0, 2]] -= m[:, [0, 2]].mean(0); q, m = pm.loop(even(q), m, KEYS // 5); return 1., loose(even(q), body, 3 if body == 'a' else 0, 11), m, np.pi / 2


def main(out, root):
    head = dict(clips=[]); raw = bytearray()
    for i, body in enumerate('ab'):
        J = bones(body); N = list(J); C = {k: gait(root, v[i], body, *(v[2 + i], v[4])) for k, v in GAITS.items()}; C.update({k: turn(root, v[i], body) for k, v in TURNS.items()})
        for c, (T, q, m, way) in C.items():
            tr = []; m = (m + J['hips'][1]) / 100; assert np.isfinite(q).all() and np.isfinite(m).all(), c
            for k, n in enumerate(N):
                if np.abs(np.abs(q[:, k, 3]) - 1).max() < 1e-6: continue
                a = q[:, k] if np.abs(q[:, k] - q[0, k]).max() > 2e-3 else q[:1, k]; tr.append([n, len(a), len(raw) // 2]); raw += np.round(a * 32767).astype('<i2').tobytes()
            head['clips'].append(dict(name=c, body=body, sec=round(float(T), 4), keys=KEYS + 1, bones=tr, move=len(raw) // 2, way=round(way, 4))); raw += np.round(m * 10000).astype('<i2').tobytes(); print(body, c, round(float(T), 3), 's', round(way, 3), 'm', round(way / T, 2), 'm/s')
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(out, 'wb').write(struct.pack('<I', len(h)) + h + raw); print(len(raw) + len(h), 'bytes')


if __name__ == '__main__': main(*sys.argv[1:3])
