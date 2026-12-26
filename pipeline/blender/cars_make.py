"""Builds the bodies of cars_kit.py for the asset pipeline.

    python cars_make.py <raw> <id>...

<raw>/<id>.json comes from art/export.mjs. It gives wheels, steering wheel, mirrors and wipers and gets the new body. <raw>/<id>_levels.json holds the lighter bodies for traffic: art/bodies.mjs puts them in.
"""
import importlib, os, sys
from cars_kit import *

PART = dict(beacon=8, lit=9, paint=1, head=3, tail=4, brake=4, left=5, right=6); TINT = dict(head=lin(0xd6dde4), tail=lin(0x8c0a09), brake=lin(0xb00d0b), left=lin(0xd8791c), right=lin(0xd8791c), reverse=lin(0xc9ced2))


def flat(C, names, panes=False):
    """All parts in one mesh with part numbers, as src/render/models/lods.ts writes them."""
    P, N, K, O, T, H, I, b = [], [], [], [], [], [], [], 0
    for k in names:
        for m, y, _ in C.nodes.get(k, []):
            n = len(m.P); part = PART.get(k, 0)
            if k == 'glass': part = (3 if y[5] < .06 else 4 if y[0] > .04 and y[0] > 8 * y[1] else 2) if panes else 2
            P.append(m.P); N.append(m.N); K.append(np.tile((1., 1., 1.) if k == 'paint' else TINT.get(k, y[:3]), (n, 1))); O.append(np.tile((1., .14 if k in TINT else y[3], 0. if k in TINT or k == 'paint' else y[4]), (n, 1))); T.append(np.full((n, 1), part)); H.append(np.zeros((n, 2))); I.append(m.F + b); b += n
    if not panes and 'plates' in C.quads: p, n_, t, i = (A(x, float) for x in C.quads['plates']); n = len(p); P.append(p); N.append(n_); K.append(np.ones((n, 3))); O.append(np.tile((1., .42, 0.), (n, 1))); T.append(np.full((n, 1), 9)); H.append(1 + t); I.append(i.astype(int) + b); b += n
    return dict(position=np.concatenate(P), normal=np.concatenate(N), color=np.concatenate(K), aORM=np.concatenate(O), aPart=np.concatenate(T), aHub=np.concatenate(H)), np.concatenate(I)


BODY = ('beacon', 'lit', 'paint', 'trim', 'cabin', 'head', 'tail', 'brake', 'left', 'right', 'reverse')


def make(id, raw):
    m = importlib.import_module('cars_' + id); dressed = hasattr(m, 'recolour'); build = lambda q: m.build(m.CAR, q) if not dressed and hasattr(m, 'CAR') else m.build(q); C = build(0); out, blob = [], bytearray(); count = {'player': sum(C.tris().values())}
    if os.path.exists(f'{raw}/{id}.json'): C.write(f'{raw}/{id}', f'{raw}/{id}') # some cars are only in traffic
    for q, body, pane in ((1, 'close', 'pane'), (2, 'near', 'glass'), (3, 'mid', None), (4, 'far', None)):
        C = build(q) if q < 4 or dressed else hull(C)
        for name, names in ((body, BODY if pane else BODY + ('glass',)), (pane, ('glass',))):
            if not name: continue
            at, F = flat(C, names, name == 'pane'); g = {'attrs': {}, 'index': None}
            for k, v in at.items(): g['attrs'][k] = {'size': v.shape[1], 'offset': len(blob), 'count': int(v.size)}; blob.extend(v.astype(np.float32).tobytes())
            g['index'] = {'offset': len(blob), 'count': int(F.size)}; blob.extend(F.astype(np.uint32).tobytes()); out.append({'name': f'{id}_{name}', 'mesh': g}); count[name] = len(F)
    json.dump({'nodes': out}, open(f'{raw}/{id}_levels.json', 'w')); open(f'{raw}/{id}_levels.bin', 'wb').write(blob); print(id, count, flush=True)


if __name__ == '__main__':
    raw, *ids = sys.argv[1:]
    for i in ids: make(i, raw)
