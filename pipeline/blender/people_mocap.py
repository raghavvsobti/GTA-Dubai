"""Recorded motion of the Rocketbox library on the skeletons of people_rig.py. A turn of a bone against its rest pose means the same on both, so nothing is estimated."""
import glob, os
import numpy as np
from people_anim import FPS, quat
from people_fbx import Scene
from people_rig import BIP, FINGERS, MAP, SEAT, bones, fit, unit

MAIN = {v: k for k, v in MAP.items() if 'Finger' not in k}
for s in 'LR':
    for n, fs in FINGERS.items():
        for i, e in enumerate(('', '1', '2')): MAIN[f'{n}{i + 1}{s}'] = f'{s} Finger{fs[len(fs) // 2 - (len(fs) > 1)]}{e}'
REST = {}


def rest(root, body):
    if body not in REST: f = 'Professions/Business_Male_05' if body == 'a' else 'Professions/Business_Female_04'; REST[body] = {n: w for n, (_, w) in Scene(f'{root}/Assets/Avatars/{f}/Export/{f.split("/")[1]}_facial.fbx').bones().items()}
    return REST[body]


def find(root, name): f = glob.glob(f'{glob.escape(root)}/Assets/Animations/*/{name}.max.fbx'); return sorted(f, key=lambda q: 'static' not in q)[0]


def twist(R, axis):
    """The part of a turn that rolls about an axis."""
    q = quat(R); a = 2 * np.arctan2(q[:3] @ axis, q[3]); a = (a + np.pi) % (2 * np.pi) - np.pi; K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]]); return np.eye(3) + np.sin(a * .65) * K + (1 - np.cos(a * .65)) * K @ K


def clip(root, name, body, fps=FPS, src=None):
    """times, turns in the world per bone (frames, bones, 3, 3), place of the hips. src = whose skeleton the file was made for."""
    src = src or ('b' if name[0] == 'f' else 'a'); M, ts = Scene(find(root, name)).motion(fps); R0 = rest(root, src); J = bones(body); N = list(J); D = np.zeros((len(ts), len(N), 3, 3)); U = lambda m: m / np.linalg.norm(m, axis=-2, keepdims=True)
    for i, n in enumerate(N):
        if n in MAIN: b = BIP + MAIN[n]; D[:, i] = U(M[b][:, :3, :3]) @ np.linalg.inv(U(R0[b][:3, :3]))
    k, o = fit(src, (R0[BIP + 'LEye'][:3, 3] + R0[BIP + 'REye'][:3, 3]) / 2); P = M[BIP + 'Pelvis'][:, :3, 3] * k + o; P = P * ((J['legL'][1][1] / bones(src)['legL'][1][1]) if src != body else 1); h = J['hips'][1] - (J['legL'][1] * [0, 1, 1]); h = P + D[:, 0] @ h; return ts, D, h


def local(D, body):
    """Turns against the parent. The forearm takes a part of the roll of the hand."""
    J = bones(body); N = list(J); L = np.zeros_like(D)
    for s in 'LR':
        f, t, h = (N.index(q + s) for q in ('fore', 'twist', 'hand')); ax = unit(J['hand' + s][1] - J['fore' + s][1])
        for i in range(len(D)): D[i, t] = D[i, f] @ twist(D[i, f].T @ D[i, h], ax)
    for i, n in enumerate(N): p = J[n][0]; L[:, i] = D[:, i] if p is None else np.swapaxes(D[:, N.index(p)], 1, 2) @ D[:, i]
    return L


def slerp(a, b, u):
    b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b); q = a * (1 - u) + b * u; return q / np.linalg.norm(q, axis=-1, keepdims=True)


def loop(q, m, n):
    """The last n keys run into the first one."""
    for i in range(1, n + 1): u = (i / n); u = u * u * (3 - 2 * u); j = len(q) - 1 - n + i; q[j] = slerp(q[j], q[0], u); m[j] = m[j] * (1 - u) + m[0] * u
    return q, m


def way(root, name, body, a=0., b=None, fps=FPS, blend=.5, src=None, home=True):
    """One clip for the game: times, quaternions per bone, shift of the hips. a, b = part of the recording in seconds."""
    ts, D, h = clip(root, name, body, fps, src); i, j = int(a * fps), int(b * fps) if b else len(ts) - 1; D, h = D[i:j + 1].copy(), h[i:j + 1].copy(); L = local(D, body); q = np.array([[quat(r) for r in f] for f in L]); H = bones(body)['hips'][1]; m = h - H
    if home: m[:, [0, 2]] -= m[:, [0, 2]].mean(0)
    for t in range(1, len(q)): f = (q[t] * q[t - 1]).sum(1) < 0; q[t, f] *= -1
    if blend: q, m = loop(q, m, int(blend * fps))
    for t in range(1, len(q)): f = (q[t] * q[t - 1]).sum(1) < 0; q[t, f] *= -1
    return np.arange(len(q)) / fps, q, m
