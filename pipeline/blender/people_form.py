"""The figure under the clothes of the second hero: an athletic man of 1.84 m, made from the bare body of Sports_Male_01 of Microsoft Rocketbox (MIT), and the skeleton that goes with it.
All in cm, x = his left, y = up, z = forward, as in people_rig.py."""
import numpy as np
from people_avatar import Avatar, smooth, soft_normals, weld
from people_rig import bones

J = bones('a'); N = list(J); LEG, SHOULDER, SWING = 4.6, 2.0, 6.  # RISE, WIDE2 and SWING in src/render/castPeople.ts
I = {n: i for i, n in enumerate(N)}; SIDES = (('L', 1), ('R', -1))
def turn(axis, deg): a = np.radians(deg); k = np.asarray(axis, float); k = k / np.linalg.norm(k); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
# bones for the loose parts of the shirt, still at rest: parent and place
CLOTH = {'cloth_frontL': ('hips', [9., 96., 9.]), 'cloth_frontR': ('hips', [-9., 96., 9.]), 'cloth_backL': ('hips', [8., 96., -11.]), 'cloth_backR': ('hips', [-8., 96., -11.])}
NAMES = N + list(CLOTH)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
col = lambda W, *k: W[:, [i for i, n in enumerate(N) if n[:-1].rstrip('123') in k]].sum(1)


def place():
    """name -> place at rest in the skeleton of the hero."""
    P = {n: p.copy() for n, (_, p) in J.items()}; hip = P['legL'][1]; foot = P['footL'][1]
    for n in P:
        s = 1 if n[-1] == 'L' else -1
        if n[:3] in ('arm', 'for', 'twi', 'han', 'thu', 'ind', 'res'): P[n][0] += s * SHOULDER
        if n[:3] in ('shi', 'foo', 'toe'): P[n][1] -= LEG * np.clip((hip - P[n][1]) / (hip - foot), 0, 1)
    P.update({n: np.array(p) for n, (_, p) in CLOTH.items()}); return P
BODY = place(); UP = {n: p for n, (p, _) in J.items()} | {n: p for n, (p, _) in CLOTH.items()}

def swung():
    """The upper arms of a broad man hang a little outward: the elbow and what hangs on it lie further out, the lower arm keeps its direction."""
    P = {n: p.copy() for n, p in BODY.items()}
    for s, g in SIDES:
        d = BODY['fore' + s] - BODY['arm' + s]; d = turn([0, 0, 1], SWING * g) @ d - d
        for n in P:
            if n[-1] == s and n[:3] in ('for', 'twi', 'han', 'thu', 'ind', 'res'): P[n] = P[n] + d
    return P
AT = swung()


def shape(V, W):
    """Wider shoulders with round deltoids, a deep chest, a broad back that narrows to the waist, forearms and calves with form, longer legs."""
    V = V.copy(); arm = col(W, 'arm', 'fore', 'twist', 'hand', 'thumb', 'index', 'rest'); clav = col(W, 'clav'); V[:, 0] += np.sign(V[:, 0]) * SHOULDER * np.clip(arm + .75 * clav, 0, 1); torso = 1 - arm; x, y, z = V.T.copy(); ax = np.abs(x)
    g = lambda c, w: np.exp(-((y - c) / w) ** 2)
    V[:, 0] *= 1 + torso * (.050 * g(126, 9) - .035 * g(106, 9) - .02 * g(92, 7)); mid = -1.5; V[:, 2] = mid + (z - mid) * (1 + torso * (.03 * g(127, 10) - .06 * g(106, 11)))
    for s, k in SIDES:
        a, e, h = BODY['arm' + s], BODY['fore' + s], BODY['hand' + s]; own = V[:, 0] * k > 0
        for p, q, c, w, r in ((a, e, .5, .5, .07), (e, h, .24, .25, .06), (e, h, .95, .2, -.03)): d = q - p; t = ((V - p) @ d) / (d @ d); o = V - (p + t[:, None] * d); lim = smooth(-.25, .05, t) if p is a else 1; V += o * (r * np.exp(-((t - c) / w) ** 2) * arm * own * lim * (np.linalg.norm(o, axis=1) < 14))[:, None]
        hip, knee, foot = J['leg' + s][1], J['shin' + s][1], J['foot' + s][1]; leg = own * (V[:, 1] < 84)
        for lo, hi, c, w, r in ((knee, hip, .62, .4, .03), (foot, knee, .68, .25, .02), (foot, knee, .22, .2, -.02)): d = hi - lo; t = ((V - lo) @ d) / (d @ d); o = V - (lo + t[:, None] * d); o[:, 1] = 0; V += o * (r * np.exp(-((t - c) / w) ** 2) * leg)[:, None]
    hip, foot = J['legL'][1][1], J['footL'][1][1]; y = V[:, 1]; hand = arm > .5; V[:, 1] = np.where(hand, y, y - LEG * np.clip((hip - y) / (hip - foot), 0, 1)); return V


def limb(V, p, q, front, L, own):
    """Muscles round a bone from p to q. L = rows of (place along it, length, side in degrees, width in degrees, height in cm); 0 = front, 90 = outside."""
    d = q - p; n = np.linalg.norm(d); u = d / n; fr = unit(front - front @ u * u); out = np.cross(fr, u); t = (V - p) @ u / n; o = V - p - (t * n)[:, None] * u; r = np.linalg.norm(o, axis=1); a = np.degrees(np.arctan2(o @ out, o @ fr)); k = np.zeros(len(V))
    for c, w, side, wide, up in L: b = (a - side + 180) % 360 - 180; k += up * np.exp(-((t - c) / w) ** 2 - (b / wide) ** 2 if wide < 180 else -((t - c) / w) ** 2)
    return o / np.maximum(r, .1)[:, None] * (k * own * smooth(17, 12, r))[:, None]


ARM = [(.11, .18, 90, 60, .55), (.10, .16, 15, 45, .55), (.12, .17, 160, 45, .60), (.40, .05, 88, 34, -.24), (.60, .19, -4, 46, 1.05), (.44, .19, 148, 34, .80), (.52, .20, -148, 40, .62), (.62, .22, 70, 14, -.30), (.62, .22, -72, 16, -.24), (.84, .08, 180, 26, -.22)]
FORE = [(-.01, .04, 180, 24, .22), (.14, .13, 42, 34, .80), (.22, .14, 118, 34, .55), (.23, .16, -62, 48, .72), (.24, .20, 84, 12, -.20), (.62, .2, 0, 200, -.10), (.94, .035, 140, 24, .20)]
THIGH = [(.42, .26, 48, 44, .95), (.50, .26, 0, 34, .45), (.84, .085, -42, 30, .62), (.80, .10, 44, 24, .35), (.50, .24, 172, 50, .60), (.55, .3, 98, 14, -.24), (.99, .05, 0, 34, .25), (1., .07, 180, 40, -.25)]
SHIN = [(.24, .13, -142, 42, 1.05), (.21, .12, 142, 40, .85), (.42, .05, 180, 60, -.22), (.52, .2, 90, 40, .15), (.30, .2, -30, 22, -.15), (.82, .12, 0, 200, -.18)]
def muscles(V, W):
    """A man who trains: what lies under the skin, from the neck to the ankle."""
    arm = col(W, 'arm', 'fore', 'twist'); hand = col(W, 'hand', 'thumb', 'index', 'rest'); D = np.zeros_like(V); x, y, z = V.T; ax = np.abs(x); sg = np.sign(x); torso = 1 - np.clip(arm + hand, 0, 1)
    for s, g in SIDES:
        a, e, h = BODY['arm' + s], BODY['fore' + s], BODY['hand' + s]; own = (x * g > 14) * smooth(-.1, .5, arm + col(W, 'clav')); fr = np.array([0, 0, 1.]); q = lambda L: [(c, w, k * g, b, u) for c, w, k, b, u in L]
        up = smooth(.30, .75, col(W, 'arm') + col(W, 'clav') * .6) ; D += limb(V, a, e, fr, q(ARM), own * up); D += limb(V, e, h, fr, q(FORE), (x * g > 30) * smooth(.2, .8, col(W, 'fore', 'twist')))
        hip, knee, foot = BODY['leg' + s], BODY['shin' + s], BODY['foot' + s]; own = (x * g > 0) * smooth(.4, .9, col(W, 'leg', 'shin')); D += limb(V, hip, knee, fr, q(THIGH), own * (y > knee[1] - 5)); D += limb(V, knee, foot, fr, q(SHIN), own * (y < knee[1] + 5))
    f = smooth(1, 5, z); b = smooth(-4, -8, z)
    pec = smooth(1.2, 3.2, ax) * smooth(18.5, 14, ax) * smooth(118.2 + .10 * ax, 122.5 + .10 * ax, y) * smooth(141, 131, y); D[:, 2] += 1.25 * pec * f * torso; D[:, 1] -= .35 * pec * f * torso * smooth(126, 120, y)
    D[:, 2] -= .30 * np.exp(-(x / 1.1) ** 2) * smooth(104, 112, y) * smooth(141, 134, y) * f; belly = smooth(9, 6.5, ax) * f * torso; D[:, 2] += belly * (.16 * np.sin((y - 97) / 6.2 * 2 * np.pi - 1.2) * smooth(95, 99, y) * smooth(119, 116, y) + .18 * smooth(.6, 2, ax) * smooth(97, 101, y) * smooth(120, 116, y))
    lat = np.exp(-((y - 124) / 9.5) ** 2) * smooth(9, 14, ax) * smooth(6, 0, z) * torso; D[:, 0] += sg * 1.35 * lat; D[:, 2] -= .55 * lat * b
    D[:, 2] -= .50 * np.exp(-((ax - 8) / 4.5) ** 2 - ((y - 131) / 8) ** 2) * b * torso; D[:, 2] += .55 * np.exp(-(x / 1.3) ** 2) * smooth(94, 100, y) * smooth(146, 138, y) * b; D[:, 2] -= .35 * np.exp(-((ax - 3.6) / 1.9) ** 2) * smooth(94, 100, y) * smooth(122, 112, y) * b
    trap = np.exp(-((ax - 9.5) / 4.) ** 2 - ((z + 4) / 4.5) ** 2) * smooth(140, 145, y); D[:, 1] += 1.5 * trap * torso; D[:, 2] -= .4 * np.exp(-((ax - 5) / 4) ** 2 - ((y - 142) / 6) ** 2) * b
    D[:, 1] += .22 * np.exp(-((y - (141.2 + .10 * (ax - 9))) / .9) ** 2) * smooth(3, 5, ax) * smooth(17, 13, ax) * f; waist = np.exp(-((y - 106) / 7.5) ** 2) * torso; D[:, 0] -= x * .035 * waist
    seat = np.exp(-((ax - 7.6) / 5.2) ** 2 - ((y - 85.5) / 6.8) ** 2) * smooth(-3, -8, z); D[:, 2] -= 1.15 * seat * (1 - hand); return V + D


def out(V, W):
    """The body with its arms as in swung()."""
    R = {}
    for n in N:
        s = {'L': 1, 'R': -1}.get(n[-1], 0); R[n] = (turn([0, 0, 1], SWING * s) if n[:3] == 'arm' else np.eye(3), BODY[n], AT[n])
    B = np.stack([np.column_stack([r, b - r @ a]) for r, a, b in (R[n] for n in N)]); return bend(V, W[:, :len(N)], B)


def nude(RB, fine=1):
    """fine = how often the edges are halved. The muscles need two."""
    a = Avatar(RB, 'Sports_Male_01'); m = a.split()[1]; m.D = {}; m.V = shape(m.V, m.W); m.N = soft_normals(m.V, m.T, weld(m.V))
    for _ in range(fine): m = m.finer()
    m.V = muscles(m.V, m.W); m.V = out(m.V, m.W); m.N = soft_normals(m.V, m.T, weld(m.V)); return a, m


def shoes(RB):
    """Canvas shoes of Male_Adult_01, on the feet of the longer legs."""
    from people_make import by_uv
    a = Avatar(RB, 'Male_Adult_01'); m = a.split()[1]; k = by_uv(m); c = m.V[m.T].mean(1); foot = col(m.W, 'foot', 'toe')[m.T].mean(1); keep = np.isin(k, [i for i in np.unique(k) if foot[k == i].mean() > .6 and c[k == i, 1].mean() < 9.5 and c[k == i, 1].max() < 17]); m = m.part(keep); m.D = {}; m.V = m.V.copy(); m.V[:, 1] -= LEG; m.V[:, 1] = -LEG + (m.V[:, 1] + LEG) * 1.02; return a, m


# ---- poses ---------------------------------------------------------------------------------------------------------
def pose(turns):
    """Matrices (3 x 4) per bone that carry the rest pose to a pose. turns = bone -> turn about its joint."""
    G = {}
    for n in NAMES:
        p = UP[n]; R, t = G[p] if p else (np.eye(3), np.zeros(3)); L = turns.get(n, np.eye(3)); at = R @ AT[n] + t; Q = R @ L; G[n] = (Q, at - Q @ AT[n])
    return np.stack([np.column_stack(G[n]) for n in NAMES])
def standing(k=1.):
    """Arms down beside the body, elbows a little bent. k = how far on the way there."""
    o = {}
    for s, g in SIDES: o['clav' + s] = turn([0, 0, 1], -4 * g * k); o['arm' + s] = turn([0, 0, 1], -43 * g * k); o['leg' + s] = turn([0, 0, 1], 1.0 * g * k)
    return o
def bend(V, W, M): B = np.tensordot(W, M[:W.shape[1]], 1); return np.einsum('nij,nj->ni', B[:, :, :3], V) + B[:, :, 3]
def unbend(V, W, M): B = np.tensordot(W, M[:W.shape[1]], 1); return np.linalg.solve(B[:, :, :3], (V - B[:, :, 3])[..., None])[..., 0]
def turned(D, W, M): B = np.tensordot(W, M[:W.shape[1]], 1)[:, :, :3]; return unit(np.einsum('nij,nj->ni', np.linalg.inv(B).transpose(0, 2, 1), D))
def unturned(D, W, M): B = np.tensordot(W, M[:W.shape[1]], 1)[:, :, :3]; return unit(np.einsum('nji,nj->ni', B, D))
