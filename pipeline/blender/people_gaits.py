"""More ways to walk for the people on the pavement: old, at ease, in a hurry, with a phone at the ear or in the hand, with a bag, in a long gown. Written to public/assets/models/walkers/gaits.bin, 16 keys of a double step as turns of the bones; src/render/models/gaits.ts makes the rows of the crowd from them.
Recordings of the Rocketbox library (MIT); bearing and arms as in foot_clips.py. python people_gaits.py <gaits.bin> <walkers.json> <root of the library>"""
import json, struct, sys
import numpy as np
import people_mocap as pm
from foot_clips import KEYS, X, cycle, even, inv, shape, soles, spin, tracks, world
from people_clips import loose, turned
from people_rig import bones

# name -> recording, then as in foot_clips.py: arms nearer, fingers, lean, swing of the arms, elbow and its swing, pelvis, chest; last what the arms do
WAYS = dict(
    a=dict(ease=('m_walk_slow_02', 4, 12, 0, 1.1, 18, 6, 4, 3, ''), old=('m_walk_slow_01', 4, 16, 11, .6, 30, 4, 3, 2, 'old'), brisk=('m_walk_fast_02', 3, 14, 5, 1.1, 34, 14, 7, 7, ''), call=('m_walk_neutral_01', 4, 12, 2, .8, 22, 7, 4, 3, 'call'), type=('m_walk_slow_02', 4, 12, 3, .7, 20, 4, 3, 2, 'type'), carry=('m_walk_neutral_02', 4, 14, 2, 1, 22, 8, 5, 4, 'carry'), gown=('m_walk_neutral_01', 5, 10, .5, .9, 20, 7, 5, 4, '')),
    b=dict(ease=('f_walk_slow_01', 1, 11, 0, 1.2, 18, 6, 6, 3, ''), old=('f_walk_slow_02', 2, 16, 11, .6, 30, 4, 3, 2, 'old'), brisk=('f_walk_fast_02', 1, 13, 4, 1.05, 32, 12, 8, 6, ''), call=('f_walk_neutral_03', 1, 11, 1, .8, 22, 7, 5, 3, 'call'), type=('f_walk_slow_02', 1, 11, 3, .7, 20, 4, 4, 2, 'type'), carry=('f_walk_self-assured', 1, 12, 1.5, .9, 22, 8, 6, 4, 'carry'), gown=('f_walk_neutral_03', 2, 10, .5, .9, 18, 6, 5, 3, '')))
PHONE = dict(call=('m_cell_phone_talk_01', 2, 18), type=dict(a=('m_cell_phone_textmessage', 3, 17), b=('f_cell_phone_textmessage', 3, 17)))
ARM = ('clav', 'arm', 'fore', 'twist', 'hand', 'thumb', 'index', 'rest')


def still(root, name, body, t0, t1):
    """The mean pose of a part of a recording: x, y, z, w for every bone."""
    _, q, _ = pm.way(root, name, body, t0, t1, 4, .8); q = even(q.copy()); m = q.mean(0); return m / np.linalg.norm(m, axis=1, keepdims=True)


def arms(q, body, what, root):
    N = list(bones(body)); I = N.index; q = q.copy()
    if what == 'old':
        # A bent back, and the head up again to see the way.
        for n, d in (('chest', 5), ('neck', -6), ('head', -7)): q[:, I(n)] = turned(q[:, I(n)], spin(X, d))
    elif what == 'carry':
        # The bag hangs from a quiet, straight arm.
        for n in ('armL', 'foreL'): m = even(q[:, I(n)][:, None].copy())[:, 0]; c = m[:-1].mean(0); c /= np.linalg.norm(c); q[:, I(n)] = pm.slerp(np.tile(c, (len(q), 1)), m, .3 if n == 'armL' else .15)
    elif what in ('call', 'type'):
        p = still(root, *(PHONE['call'] if what == 'call' else PHONE['type'][body])[:1], body, *(PHONE['call'] if what == 'call' else PHONE['type'][body])[1:]); K = len(q); w = np.arange(K) / KEYS * 4 * np.pi
        for n in N:
            if n[:-1].rstrip('123') in ARM and (n[-1] == 'R' or what == 'type'): q[:, I(n)] = p[I(n)]
        if what == 'type':
            for n, d in (('neck', 9), ('head', 12)): q[:, I(n)] = turned(q[:, I(n)], spin(X, d))
        for g in 'R' if what == 'call' else 'LR': q[:, I('fore' + g)] = turned(q[:, I('fore' + g)], spin(X, 1.6 * np.sin(w)))
    return even(q)


def main(out, table, root):
    B = json.load(open(table))['bones']; head = dict(bones=[], rest={}, clips=[]); raw = bytearray()
    for b in 'ab':
        J = bones(b); par = {}
        for n in B:
            p = J[n][0]
            while p is not None and p not in B: p = J[p][0]
            par[n] = p
        head['bones'] = [B.index(par[n]) if par[n] else -1 for n in B]; head['rest'][b] = [np.round(J[n][1] / 100, 4).tolist() for n in B]
        for k, (name, arm, curl, *bear, what) in WAYS[b].items():
            sec, q, m, way, off = cycle(root, name, b); q = arms(tracks(loose(shape(q, m, b, *bear), b, arm, curl + 8), m, b, off, 8 if b == 'a' else 7), b, what, root); m = m.copy(); D, P = world(q, m, b); S = soles(D, P, b); c = np.arange(KEYS) / KEYS; m[:, 1] -= np.median(np.minimum(S['L'][0], S['L'][1])[:-1, 1][c < off]); m[:, 2] -= m[:-1, 2].mean()
            l = even(np.stack([turned(inv(D[par[n]]), D[n]) if par[n] else D[n] for n in B], 1))[::2]; h = m[::2] / 100; assert np.isfinite(l).all() and np.isfinite(h).all(), k
            head['clips'].append([f'{k}_{b}', len(l) - 1, round(way, 3), round(off, 2)]); raw += np.round(l * 32767).astype('<i2').tobytes() + np.round(h * 10000).astype('<i2').tobytes(); print(k, b, round(way, 2), 'm', round(way / sec, 2), 'm/s')
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(out, 'wb').write(struct.pack('<I', len(h)) + h + raw); print(len(raw) + len(h), 'bytes')


if __name__ == '__main__': main(*sys.argv[1:4])
