"""Ways to stand that the library does not have: the weight on one leg, folded arms, a hand on the hip, hands held in front or behind the back. They lie over the breath and the looks of a recording. x = left, y = up, z = ahead, cm."""
import numpy as np

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def frame(d, n):
    """Columns: along the bone, the axis it bends about, and the third."""
    d = unit(np.asarray(d, float)); n = np.asarray(n, float); n = unit(n - (n * d).sum(-1, keepdims=True) * d); return np.stack([d, n, np.cross(d, n)], -1)


def turn(axis, a):
    x, y, z = unit(np.asarray(axis, float)); c, s = np.cos(a), np.sin(a); C = 1 - c; return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


def reach(a, t, l1, l2, pole):
    """Where elbow or knee comes to lie when a limb from a reaches for t, and the axis of the bend."""
    v = t - a; d = np.linalg.norm(v); u = v / d; d = min(d, (l1 + l2) * .9985); p = pole - (pole @ u) * u; p /= np.linalg.norm(p); x = (l1 * l1 - l2 * l2 + d * d) / (2 * d); return a + u * x + p * np.sqrt(max(l1 * l1 - x * x, 0)), a + u * d, np.cross(p, u)


M = lambda v, s: np.array([v[0] * s, v[1], v[2]], float)
# hand of the left arm in the frame of the chest, from its joint, for the man: wrist, elbow points to, fingers, thumb. The right arm is the mirror, or has its own
ARMS = dict(
    folded=dict(L=((-5.5, -13.5, 19.5), (.80, -.70, -.05), (-.84, .36, -.40), (.25, .9, .30)), R=((-3, -17, 14), (.80, -.70, -.05), (-.90, .05, -.42), (.1, .95, .2))),
    clasp=dict(L=((4.5, -34, 17.5), (.9, -.3, -.55), (-.80, -.58, .08), (.3, .1, .95)), R=((6, -32, 14.5), (.9, -.3, -.55), (-.80, -.58, .08), (.3, .1, .95))),
    back=dict(L=((6, -38, -17), (.85, .1, -.5), (-.80, -.55, -.12), (-.2, .15, -.95)), R=((7, -36, -14.5), (.85, .1, -.5), (-.80, -.55, -.12), (-.2, .15, -.95))),
    hip=dict(L=((21.5, -27, 2), (.95, -.1, -.45), (-.42, -.55, .72), (-.35, .8, .35))),
    strap=dict(R=((10, -2, 14), (.55, -.85, .0), (-.35, .85, -.30), (-.8, -.35, .35))))


def stance(J, N, D, P, L, arms='', lean=0., turnout=.16):
    """D, P = turn and place of every joint in each row, L = turn against the parent. arms = a key of ARMS, with a second one for the other side after a slash. lean = 1 stands on the left leg, -1 on the right one."""
    D, P = D.copy(), P.copy(); at = {n: i for i, n in enumerate(N)}; rest = {n: np.asarray(J[n][1], float) for n in N}; k = np.linalg.norm(rest['foreL'] - rest['armL']) + np.linalg.norm(rest['handL'] - rest['foreL']); k /= 52.; tall = rest['hips'][1] / 91.9
    def kids(n): out = {n}; [out.add(m) for m in N if J[m][0] in out]; return out
    def follow(t, n, skip=()):
        for m in N:
            p = J[m][0]
            if m != n and m in kids(n) and m not in skip: a = at[p]; D[t, at[m]] = D[t, a] @ L[t, at[m]]; P[t, at[m]] = P[t, a] + D[t, a] @ (rest[m] - rest[p])
    for t in range(len(D)):
        if lean:
            s = np.sign(lean); a = abs(lean); roll = turn((0, 0, 1), s * .085 * a); i = at['hips']; sp = D[t, at['spine']].copy(); P[t, i] += np.array([s * 5.2 * a, -1.1 * a, 0]) * tall; D[t, i] = roll @ D[t, i]; follow(t, 'hips'); j = at['spine']; D[t, j] = turn((0, 0, 1), -s * .045 * a) @ sp; follow(t, 'spine')
            for q, sg in (('L', 1), ('R', -1)):
                on = sg == s; h, kn, f = 'leg' + q, 'shin' + q, 'foot' + q; g = np.array([sg * (8.6 if on else 13.5), rest[f][1] / tall, -2.5 if on else 7.5]) * tall; g[1] = rest[f][1]; yaw = turn((0, 1, 0), sg * (turnout if on else turnout + .22)); pole = yaw @ np.array([0, 0, 1.]); l1, l2 = np.linalg.norm(rest[kn] - rest[h]), np.linalg.norm(rest[f] - rest[kn]); m, e, ax = reach(P[t, at[h]], g, l1, l2, pole)
                D[t, at[h]] = frame(m - P[t, at[h]], ax) @ frame(rest[kn] - rest[h], (1, 0, 0)).T; D[t, at[kn]] = frame(e - m, ax) @ frame(rest[f] - rest[kn], (1, 0, 0)).T; P[t, at[kn]] = m; P[t, at[f]] = e; D[t, at[f]] = yaw; follow(t, f)
        l, two, r = arms.partition('/'); r = r if two else l
        for q, sg, name in (('L', 1, l), ('R', -1, r)):
            w = ARMS.get(name); w = w and (w.get(q) or w.get('L' if name != 'strap' else q))
            if not w: continue
            c = D[t, at['chest']]; o = P[t, at['chest']]; g, pole, fi, th = (M(v, sg) for v in w); a, e, h = 'arm' + q, 'fore' + q, 'hand' + q; A = P[t, at[a]]; l1, l2 = np.linalg.norm(rest[e] - rest[a]), np.linalg.norm(rest[h] - rest[e]); m, z, ax = reach(A, o + c @ (g * k), l1, l2, c @ pole)
            d1, d2 = rest[e] - rest[a], rest[h] - rest[e]; n0 = np.cross(d1, d2); D[t, at[a]] = frame(m - A, ax) @ frame(d1, n0).T; F = frame(z - m, ax) @ frame(d2, n0).T; f0 = rest['rest1' + q] - rest[h]; t0 = rest['thumb1' + q] - rest[h]; H = frame(c @ fi, c @ th) @ frame(f0, t0).T
            # the wrist turns, and half of that already happens in the forearm
            R = H @ F.T; x = unit(z - m); s2 = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]); an = 2 * np.arctan2(s2 @ x / 2 / np.sqrt(max(1 + np.trace(R), 1e-6)), np.sqrt(max(1 + np.trace(R), 1e-6)) / 2); F = turn(x, .5 * an) @ F
            for n, X, Y in ((e, m, F), ('twist' + q, None, F), (h, z, H)):
                if n in at: D[t, at[n]] = Y; P[t, at[n]] = X if X is not None else (m + z) / 2
            follow(t, h)
    return D, P


def near(J, N, D, P, L, most=33., log=None):
    """Talking hands stay near the body: an arm that a recording stretches out bends, and a hand that points into the empty street comes down. most = cm from the shoulder over the ground."""
    D, P = D.copy(), P.copy(); at = {n: i for i, n in enumerate(N)}; rest = {n: np.asarray(J[n][1], float) for n in N}; k = (np.linalg.norm(rest['foreL'] - rest['armL']) + np.linalg.norm(rest['handL'] - rest['foreL'])) / 52.
    for q in 'LR':
        a, e, h = 'arm' + q, 'fore' + q, 'hand' + q; l1, l2 = np.linalg.norm(rest[e] - rest[a]), np.linalg.norm(rest[h] - rest[e]); under = [m for m in N if m not in (a, e) and (lambda n: any(n == b for b in up(J, m)))(e)]
        for t in range(len(D)):
            A, E, H = P[t, at[a]].copy(), P[t, at[e]].copy(), P[t, at[h]].copy(); v = H - A; out = np.hypot(v[0], v[2]); m = most * k
            if log is not None: log.append((q, t, out / k, v[1] / k))
            if out <= m: continue
            new = m + (out - m) * .22; g = A + np.array([v[0] * new / out, min(v[1], -24. * k) if out > m * 1.25 else v[1] + (min(v[1], -24. * k) - v[1]) * (out - m) / (m * .25), v[2] * new / out]); ax0 = np.cross(E - A, H - E); pole = E - (A + H) / 2; pole = pole if np.linalg.norm(pole) > 2 else np.array([0, -1., -.4]); pole = unit(pole) + np.array([0, -.5, 0]); M_, Z, _ = reach(A, g, l1, l2, pole)
            for n, d0, d1, X in ((a, E - A, M_ - A, A), (e, H - E, Z - M_, M_)):
                R = swing(unit(d0), unit(d1)); D[t, at[n]] = R @ D[t, at[n]]; P[t, at[n]] = X
            for n in under: P[t, at[n]] = M_ + R @ (P[t, at[n]] - E); D[t, at[n]] = R @ D[t, at[n]]
    return D, P


def up(J, n):
    """The joints above a joint."""
    while J[n][0] is not None: n = J[n][0]; yield n


def swing(a, b):
    """The shortest turn from a to b."""
    c = np.cross(a, b); s = np.linalg.norm(c); return np.eye(3) if s < 1e-7 else turn(c, np.arctan2(s, a @ b))
