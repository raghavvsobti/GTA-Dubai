"""The two skeletons of the people: joints of the Rocketbox avatars, bones with the names that the game uses. cm, x = the person's left, y = up, z = forward. Every bone is parallel to the world when at rest, so a turn of a bone is a turn about these axes.
   python people_rig.py ROCKETBOX   writes rig.json beside this file, so that clips can be made without the avatars."""
import json, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); FILE = os.path.join(HERE, 'rig.json'); BIP = 'Bip01 '
# place between the eyes at rest, body a (man, 175 cm) and body b (woman, 164 cm). The avatars are scaled and moved so that their eyes are there
SEAT = {'a': np.array([0, 163.6, 8.6]), 'b': np.array([0, 152.2, 7.9]), 'c': np.array([0, 133.2, 7.5])}  # c = a child of ten, only in the streets
unit = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)
FINGERS = dict(thumb=(0,), index=(1,), rest=(2, 3, 4))
# bone of an avatar -> bone of the game. The forearm is split in two, see weights()
MAP = {'Pelvis': 'hips', 'Spine': 'spine', 'Spine1': 'mid', 'Spine2': 'chest', 'Neck': 'neck', 'Head': 'head', 'LEye': 'eyeL', 'REye': 'eyeR'}
for s in 'LR':
    MAP.update({f'{s} {k}': v + s for k, v in dict(Clavicle='clav', UpperArm='arm', Forearm='fore', Hand='hand', Thigh='leg', Calf='shin', Foot='foot', Toe0='toe').items()})
    for n, fs in FINGERS.items():
        for f in fs: MAP.update({f'{s} Finger{f}': f'{n}1{s}', f'{s} Finger{f}1': f'{n}2{s}', f'{s} Finger{f}2': f'{n}3{s}'})


def fit(body, eye):
    """Scale and shift that bring an avatar to its place. eye = middle between its eyes, in cm."""
    k = SEAT[body][1] / eye[1]; return k, np.array([0, 0, SEAT[body][2] - eye[2] * k])


def table(joints, body):
    """name -> (parent, place) from the joints of an avatar."""
    P = {n[len(BIP):]: np.asarray(p, float) for n, p in joints.items() if n.startswith(BIP)}; k, o = fit(body, (P['LEye'] + P['REye']) / 2); q = lambda n: P[n] * k + o; J = {}; J['hips'] = (None, q('Pelvis') + [0, 5, 0])
    for n, a, p in (('spine', 'Spine', 'hips'), ('mid', 'Spine1', 'spine'), ('chest', 'Spine2', 'mid'), ('neck', 'Neck', 'chest'), ('head', 'Head', 'neck')): J[n] = (p, q(a))
    for s in 'LR':
        J['eye' + s] = ('head', q(s + 'Eye')); J['clav' + s] = ('chest', q(s + ' Clavicle')); J['arm' + s] = ('clav' + s, q(s + ' UpperArm')); J['fore' + s] = ('arm' + s, q(s + ' Forearm')); J['twist' + s] = ('fore' + s, (q(s + ' Forearm') + q(s + ' Hand')) / 2); J['hand' + s] = ('twist' + s, q(s + ' Hand'))
        for n, fs in FINGERS.items():
            for i, e in enumerate(('', '1', '2')): J[f'{n}{i + 1}{s}'] = (f'{n}{i}{s}' if i else 'hand' + s, q(f'{s} Finger{fs[len(fs) // 2 - (len(fs) > 1)]}{e}'))
        J['leg' + s] = ('hips', q(s + ' Thigh')); J['shin' + s] = ('leg' + s, q(s + ' Calf')); J['foot' + s] = ('shin' + s, q(s + ' Foot')); J['toe' + s] = ('foot' + s, q(s + ' Toe0'))
    k5 = q('L Finger4'); f = unit(q('L Finger2') - J['handL'][1]); w = q('L Finger1') - k5; z = unit(w - f * (w @ f)); return J, np.column_stack([np.cross(-f, z), -f, z])


_J = {}
def _load():
    if not _J:
        d = json.load(open(FILE))
        for b in d: _J[b] = {n: (p, np.array(a)) for n, p, a in d[b]['bones']}, np.array(d[b]['hand'])
    return _J


def bones(body): return dict(_load()[body][0])
def hand(body):
    """Left hand at rest: -y = where the fingers point, -x = where the palm looks, z = the side of the thumb."""
    return _load()[body][1]


def weights(w, V, body):
    """Weights of an avatar (name -> value per vertex) gathered on the bones of the game. V = places at rest."""
    J = bones(body); N = list(J); W = np.zeros((len(V), len(N)))
    for n, q in w.items(): n = n[len(BIP):]; W[:, N.index(MAP.get(n, 'head'))] += q
    for s in 'LR': a, b = J['fore' + s][1], J['hand' + s][1]; t = np.clip(((V - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); t = np.clip((t - .12) / .78, 0, 1); t = t * t * (3 - 2 * t); i, j = N.index('fore' + s), N.index('twist' + s); W[:, j] = W[:, i] * t; W[:, i] *= 1 - t
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


if __name__ == '__main__':
    import sys
    from people_fbx import Scene
    d = {}
    for b, f in (('a', 'Professions/Business_Male_05'), ('b', 'Professions/Business_Female_04'), ('c', 'Children/Male_Child_01')): B = Scene(f'{sys.argv[1]}/Assets/Avatars/{f}/Export/{f.split("/")[1]}_facial.fbx').bones(); J, H = table({n: w[:3, 3] for n, (_, w) in B.items()}, b); d[b] = dict(bones=[[n, p, np.round(a, 3).tolist()] for n, (p, a) in J.items()], hand=np.round(H, 5).tolist())
    json.dump(d, open(FILE, 'w'), separators=(',', ':')); print({b: len(d[b]['bones']) for b in d}); [print(b, n, p, a) for b in d for n, p, a in d[b]['bones'] if n[-1] != 'R']; print(d['a']['hand'], d['b']['hand'])
