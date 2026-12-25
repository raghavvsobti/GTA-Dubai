"""The shapes of a person for people.py: head, hands, body under the clothes, shoes. cm, x = the person's left, y = up, z = forward. Heads have their origin between the eyes."""
import numpy as np
from people_face import ER, EYE, ear, fbm, head, lids, slit, smooth
from people_sculpt import Clay, F, rot, spline

# eye height above the ground and the step forward from the ankle line, for body a (man, 175 cm) and body b (woman, 163 cm)
SEAT = {'a': np.array([0, 163.6, 8.6]), 'b': np.array([0, 152.2, 7.9])}


def close_mouth(V):
    """Shift that brings the lips together, for points of the open head."""
    cy, g = slit(V[:, 0]); d = V[:, 1] - cy; q = np.zeros_like(V); q[:, 1] = -np.sign(d) * (g - .012) * np.exp(-np.maximum(np.abs(d) - g, 0) / .75) * (np.abs(V[:, 0]) < 2.42) * smooth(-4.5, -3, V[:, 2]); return q


def jaw(V, deg=11.):
    """Shift of an open jaw. V are points of the open head, so the lower lip is below the slit."""
    ax = np.abs(V[:, 0]); cy, _ = slit(V[:, 0]); y, z = V[:, 1], V[:, 2]; hinge = np.array([-1.6, -7.6]); back = smooth(2.3, 5.5, ax) * 1. + smooth(1.5, 7, -z) * .6  # 0 at the lips, 1 at the cheek
    line = cy + (hinge[0] - cy) * np.clip((-.2 - z) / 7.4, 0, 1); w = np.where(back < .02, (y < cy) * 1., smooth(.02 + 2.2 * back, -.02 - 3.4 * back, y - line)); inside = (ax < 2.4) & (z < -.6) & (z > -3.6) & (np.abs(y - cy) < .5); w = np.where(inside, (y < cy) * 1., w); w *= 1 - (1 - np.sqrt(np.clip(1 - (ax / 2.5) ** 2, 0, 1))) * np.exp(-np.maximum(cy - y - .2, 0) / 1.3) * (y < cy) * smooth(3.4, 2.4, ax)
    w *= smooth(-19, -11.5, y) * smooth(-11.5, -6, z + (y > -8) * 1.5); a = np.radians(deg) * w; dy, dz = y - hinge[0], z - hinge[1]; q = np.zeros_like(V); q[:, 1] = dy * np.cos(a) - dz * np.sin(a) - dy; q[:, 2] = dy * np.sin(a) + dz * np.cos(a) - dz; return q


def unwarp(uv, V, T, at, r, gain):
    """Gives the part of the picture around the 3D point at more room: scales near it, shifts further out."""
    C = V[T].mean(1); c = uv[np.argmin(((C - at) ** 2).sum(1))].mean(0); d = uv - c; q = np.linalg.norm(d, axis=-1, keepdims=True); return c + d * (1 + (gain - 1) * r / (r + q))


def unit3(a, b): a, b = np.radians(a), np.radians(b); return np.array([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)])


def head_uv(v, t, size):
    """Unfolding of the head: face, back of the head, ears, neck, and pockets in small pieces. The face gets the most room."""
    import people_bl as bl
    c = v[t].mean(1); cx = np.abs(c[:, 0]); y, z = c[:, 1], c[:, 2]; n = np.cross(v[t][:, 1] - v[t][:, 0], v[t][:, 2] - v[t][:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); seg = np.zeros(len(t), int)
    seg[y < -13.6 - .35 * (z + 4)] = 5; seg[(seg == 0) & (z < -10.6 - .18 * (y - 2))] = 6; q = ((cx / 7.45) ** 2 + ((y - 4.2) / 7.4) ** 2 + ((z + 9.5) / 8.9) ** 2) > 1.05; er = (np.abs(y + .7) < 4.9) & (np.abs(z + 9.4) < 3.7) & q & (cx > np.interp(y, [-5.6, -3, 0, 2, 4], [7.15, 7.1, 7.0, 6.95, 6.7])); seg[er] = 1 + (c[er, 0] > 0)
    cy, g = slit(c[:, 0]); seg[(cx < 2.6) & (np.abs(y - cy) < .6) & (z < np.where(np.abs(y - cy) < .22, .6, .10) - .25 * cx ** 1.2) & (z > -3.6)] = 3
    for s in (1, -1): seg[(((c - EYE * [s, 1, 1]) ** 2).sum(1) < 1.5) | ((np.linalg.norm(c - EYE * [s, 1, 1], axis=1) < 1.75) & (n[:, 2] < .1))] = 4
    # what nobody can see from outside with a closed mouth lies in its own islands: gums, back of the lips, eye pockets
    from mathutils import Vector
    q = v + close_mouth(v); T = bl.tree(q, t); C = q[t].mean(1); m = np.cross(q[t][:, 1] - q[t][:, 0], q[t][:, 2] - q[t][:, 0]); m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9); way = [unit3(a, b) for a in (-50, -25, 0, 25, 50) for b in (-50, -25, 0, 25, 50)]
    for i in np.nonzero((seg == 0) & (((cx < 3.2) & (np.abs(y - cy) < 1.3) & (z < 1.8)) | (np.linalg.norm(c - EYE * np.column_stack([np.where(c[:, 0] < 0, -1, 1), 0 * cx + 1, 0 * cx + 1]), axis=1) < 2.2)))[0]:
        o = Vector(C[i] + m[i] * .012)
        if not any(m[i] @ d > .02 and T.ray_cast(o, Vector(d), 9)[0] is None for d in way): seg[i] = 3 if y[i] < -4 else 4
    seg = bl.calm(t, seg); uv, isl, bad = bl.flat(v + morphs(v, 0., ('open',))['open'] * 1.5, t, seg); area = np.array([seg[isl == k][0] for k in range(isl.max() + 1)]); cnt = np.bincount(isl)
    for k, at, gain in ((max((k for k in range(len(cnt)) if area[k] == 0), key=lambda k: cnt[k]), [0, -2.5, 1], 2.4),): m = isl == k; uv[m] = unwarp(uv[m], v, t[m], at, 8, gain)
    uv, k = bl.pack(uv, isl, np.where(cnt < 60, .4, np.select([area == 0, area < 3, area == 5, area == 6], [1., 1.2, .45, .75], .5)), size, 20); return uv, k, isl.max() + 1, bad


def relief(nrm, h, uvcm, k=1.):
    """Adds the slope of a height picture (cm) to tangent space normals in 0..1. uvcm = cm per texel."""
    n = nrm * 2 - 1; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * uvcm) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * uvcm) * k; n = np.stack([n[..., 0] - gx * n[..., 2], n[..., 1] - gy * n[..., 2], n[..., 2]], -1); return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6) * .5 + .5


# ---- bones -----------------------------------------------------------------------------------------------------
ARM = np.array([np.sin(np.radians(27)), -np.cos(np.radians(27)), 0]); FORE = np.array([.373, -.923, .10]); FORE /= np.linalg.norm(FORE); HAND = rot(0, 0, 22)


def bones(body):
    """name -> (parent, place). Every bone is parallel to the world when at rest, so a turn of a bone is a turn about the axes of the clay."""
    a = body == 'a'; k = 1 if a else .932; J = {}
    def add(n, p, *at): J[n] = (p, np.array(at, float))
    add('hips', None, 0, 97 * k, 0); add('spine', 'hips', 0, 107 * k, -.5); add('chest', 'spine', 0, 121 * k, -1.5); add('neck', 'chest', 0, 147 * k, -2); add('head', 'neck', 0, 157 * k, .2); e = SEAT[body]
    for s, n in ((1, 'L'), (-1, 'R')):
        S = np.array([s, 1, 1]); add('eye' + n, 'head', *((EYE + e) * S)); sh = np.array([18.2, 142.5, -1.5]) if a else np.array([15.7, 132.6, -1.4]); el = sh + ARM * 28.5 * k; wr = el + FORE * 25.5 * k; add('clav' + n, 'chest', *(np.array([3, sh[1] + 1, .5]) * S)); add('arm' + n, 'clav' + n, *(sh * S)); add('fore' + n, 'arm' + n, *(el * S)); add('twist' + n, 'fore' + n, *((el * .5 + wr * .5) * S)); add('hand' + n, 'twist' + n, *(wr * S)); q = k if a else k * .93
        for f, (c, d) in dict(thumb=(THUMB[1], THUMB[2]), index=(FINGER[0][0], FINGER[0][1]), rest=(FINGER[2][0], FINGER[2][1])).items(): add(f + '1' + n, 'hand' + n, *((wr + HAND @ c * q) * S)); add(f + '2' + n, f + '1' + n, *((wr + HAND @ d * q) * S))
        hx = 9.2 if a else 9.0; add('leg' + n, 'hips', *(np.array([hx, 92 * k, 0]) * S)); add('shin' + n, 'leg' + n, *(np.array([hx + .4, 49 * k, .6]) * S)); add('foot' + n, 'shin' + n, *(np.array([hx + .7, 8.5 * k, -1.5]) * S)); add('toe' + n, 'foot' + n, *(np.array([hx + 1.9, 2.6, 11 * k]) * S))
    return J


def _finger(z, y, L, r, curl, side):
    p = [np.array([.35, y, z])]; a = np.radians(curl[0]); s = np.radians(side)
    for l, c in zip(L, (0, curl[1], curl[2])): a += np.radians(c); p.append(p[-1] + l * np.array([-np.sin(a), -np.cos(a) * np.cos(s), np.cos(a) * np.sin(s)]))
    return np.array(p)


# joints of the relaxed left hand: palm to the thigh, thumb forward, wrist in the origin
FINGER = [_finger(2.75, -8.9, (4.4, 2.6, 2.0), 0, (10, 16, 12), 3), _finger(.85, -9.4, (4.9, 3.0, 2.1), 0, (14, 20, 14), 1), _finger(-1.05, -9.0, (4.5, 2.8, 2.1), 0, (18, 24, 16), -1), _finger(-2.75, -8.1, (3.6, 2.1, 1.8), 0, (22, 26, 18), -4)]
FR = [(1.0, .88, .78, .62), (1.02, .90, .80, .63), (.97, .84, .74, .59), (.86, .74, .66, .53)]
THUMB = np.array([[-.5, -1.6, 1.7], [-1.35, -4.7, 4.1], [-2.0, -7.7, 5.5], [-2.45, -10.1, 6.1]]); TR = (1.55, 1.22, 1.0, .74)


def arm(step=.11, f=0.):
    """Left arm from under the shoulder to the finger tips."""
    J = bones('a'); sh, el, wr = J['armL'][1], J['foreL'][1], J['handL'][1]; c = Clay([19, 73, -9], [51, 137, 10.5], step, False); W = lambda q: wr + (HAND @ np.atleast_2d(q).T).T; q = np.array([0, 0, 1.])
    c.tube([sh, sh + ARM * 9, sh + ARM * 18, el - ARM * 2], [5.6, 5.2, 4.7, 4.1], 0); c.tube([el - ARM * 3, el + FORE * 5, el + FORE * 12, wr - FORE * 3], [4.1, 4.35, 3.7, 2.75], 2.5)
    c.ell(sh + ARM * 15 + [0, 0, 1.6], [4.1, 8, 4], 2, HAND); c.ell(el + [.3, -.3, -2.6], [2.0, 2.4, 1.8], 1.6); c.tube([wr - FORE * 5, wr - FORE * 1.5, W([0, -2.5, 0])[0]], [2.75, 2.45, 2.3], 2.2); c.ell(wr - FORE * 1.6, [2.15, 3.4, 2.75], 2.0, HAND); c.brush(wr - FORE * 1.4 + [1.8, 0, -1.7], .9, .16)
    H = lambda p, r, k: c.ell(W(p)[0], r, k, HAND)
    # palm, heel of the thumb, edge of the hand
    H([.1, -5.4, .0], [1.45, 5.0, 3.7], 1.2); H([.25, -7.9, .1], [1.25, 2.4, 3.75], .8); H([-1.0, -4.0, 1.9], [1.45, 2.9, 1.65], .9); H([-.85, -4.6, -2.0], [1.15, 3.1, 1.35], .9)
    for (p, r) in zip(FINGER, FR): r = np.array(r); c.tube(W(np.vstack([p[0] * [1, .55, .7], p[0]])), [.75, r[0]], .5); c.tube(W(np.vstack([p[0], (p[0] + p[1]) / 2, p[1], (p[1] + p[2]) / 2, p[2], (p[2] + p[3]) / 2, p[3]])), [r[0], (r[0] + r[1]) / 2 * .965, r[1] * 1.03, (r[1] + r[2]) / 2 * .955, r[2] * 1.01, (r[2] + r[3]) / 2 * 1.02, r[3] * 1.0], .3, n=3); c.ell(W(p[3] - (p[3] - p[2]) * .22 - [.12, 0, 0])[0], [r[3] * 1.0, r[3] * 1.45, r[3] * 1.0], .3, HAND)
    c.tube(W(THUMB), np.array(TR) * [1, 1, .98, 1.1], .5, n=4); c.tube(W([[-.6, -6.0, 3.2], [-.1, -7.6, 3.0]]), [.55, .5], 1.0)
    for i in range(3): c.tube(W([(FINGER[i][0] + FINGER[i + 1][0]) / 2 + [-.15, .3, 0]]*2), .62, .55)
    # knuckles, tendons, wrinkles over the joints, palm lines
    for (p, r) in zip(FINGER, FR):
        k = p[0] + [r[0] * .75, .1, 0]; c.brush(W([k]), .75, .16); c.brush(W([k + [-.05, 1.0, 0], [1.25, -3.0, p[0][2] * .45]]), .3, .07)
        for i in (1, 2):
            d = p[i] - p[i - 1]; d = d / np.linalg.norm(d); n = np.array([-d[1], d[0], 0]); n /= np.linalg.norm(n); m = p[i] + n * r[i] * .95
            for o in (-.16, .05, .24): c.brush(W([m + d * o + [0, 0, -.35], m + d * o + [0, 0, .35]]), .07, -.05)
            c.brush(W([p[i] - n * r[i] * .98 + [0, 0, -.5], p[i] - n * r[i] * .98 + [0, 0, .5]]), .09, -.07)
    for l in ([[-1.4, -8.2, 2.6], [-1.6, -7.4, 0], [-1.5, -7.6, -2.6]], [[-1.6, -6.6, 2.9], [-1.9, -5.6, .6], [-1.8, -4.4, -.8]], [[-1.7, -6.4, 2.6], [-2.0, -4.2, .9], [-1.7, -2.0, .5]]): c.brush(W(l), .10, -.07, 5)
    # nails
    for p, r in zip(FINGER + [THUMB], FR + [TR]):
        d = p[3] - p[2]; d = d / np.linalg.norm(d); z = np.array([0, 0, 1.]) if p is not THUMB else np.array([-.55, .1, -.45]); n = np.cross(z, d) if p is not THUMB else np.array([.62, .25, .75]); n -= d * (n @ d); n /= np.linalg.norm(n); s = np.cross(d, n); n = n if (n[0] > 0) else -n; R = HAND @ np.column_stack([s, d, n]); m = p[3] - d * .10 + n * r[3] * .74; w = r[3]
        c.ell(W([m])[0], [w * .80, w * 1.10, w * .52], .05, R, 'cut') if 0 else None; c.brush(W([m - d * w * 1.0 + s * w * .55, m - d * w * 1.15, m - d * w * 1.0 - s * w * .55]), .07, -.05, 4); c.ell(W([m - n * .02])[0], [w * .74, w * 1.02, w * .47], .03, R)
    return c


def nail(V):
    """1 on the finger nails of the left arm, for the colour."""
    J = bones('a')['handL'][1]; q = (V - J) @ HAND; out = np.zeros(len(V))
    for p, r in zip(FINGER + [THUMB], FR + [TR]):
        d = p[3] - p[2]; d = d / np.linalg.norm(d); n = np.cross([0, 0, 1.], d) if p is not THUMB else np.array([.62, .25, .75]); n -= d * (n @ d); n /= np.linalg.norm(n); n = n if n[0] > 0 else -n; m = p[3] - d * .10 + n * r[3] * .74; e = q - m; s = np.cross(d, n); w = r[3]; out = np.maximum(out, smooth(1.12, .95, np.sqrt((e @ s / (w * .74)) ** 2 + (e @ d / (w * 1.02)) ** 2)) * smooth(.1, .3, e @ n / w))
    return out


def shoe(kind, step=.12):
    """Left shoe, sole on the ground, around the ankle line of body a."""
    c = Clay([4, -.1, -9.5], [18, 15, 23], step, False); R = rot(0, 6, 0); O = np.array([9.9, 0, -1.5]); W = lambda p: O + (R @ np.atleast_2d(np.asarray(p, float)).T).T; formal = kind == 'formal'; L = 1.03 if formal else 1
    def E(p, r, k): p = np.array(p, float) * [1, 1, L]; c.ell(W(p)[0], np.array(r, float) * [1, 1, L], k, R)
    E([0, 4.3, -2.2], [3.6, 4.6, 4.6], 0); E([0, 3.9, 4], [3.9, 4.0, 8], 2.2); E([.35, 2.7, 12.5], [4.5 if not formal else 4.2, 3.0, 7.0], 2.4); E([.1, 2.3, 17.2], [3.7 if not formal else 3.2, 2.3 if not formal else 1.9, 4.2], 1.8); c.tube(W([[0, 5, -1], [0, 11.5, -.6]]), [4.0, 4.1], 2); c.tube(W([[0, 6.5, 3], [0, 9.8, 1.2]]), [3.0, 2.6], 2)
    sole = [(0, -6.2), (2.9, -4.6), (3.0, 0), (3.0, 4), (4.3, 9), (4.45, 13), (3.5, 17.5), (1.4, 20.6), (-1.4, 20.6), (-3.4, 17.5), (-4.0, 13), (-3.7, 9), (-2.9, 4), (-3.0, 0), (-2.9, -4.6), (0, -6.2)]
    P = spline(np.array([(x * (.95 if formal else 1.05), z * L) for x, z in sole]), 40); T = R.T
    from scipy.spatial import cKDTree
    kd = cKDTree(P); poly = P
    def plate(y0, y1, grow):
        def f(X, Y, Z):
            Xb, Zb = np.broadcast_arrays(X[:, 0], Z[:, 0]) if 0 else np.meshgrid(X.ravel(), Z.ravel(), indexing='ij'); lx = T[0, 0] * (Xb - O[0]) + T[0, 2] * (Zb - O[2]); lz = T[2, 0] * (Xb - O[0]) + T[2, 2] * (Zb - O[2]); q = np.column_stack([lx.ravel(), lz.ravel()]); d = kd.query(q)[0]; ins = np.zeros(len(q), bool)
            for a, b in zip(poly[::8], np.vstack([poly[8::8], poly[-1:]])): m = (a[1] > q[:, 1]) != (b[1] > q[:, 1]); ins ^= m & (q[:, 0] < (b[0] - a[0]) * (q[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
            d = np.where(ins, -d, d).reshape(lx.shape) - grow; lift = .010 * np.clip(lz - 12, 0, None) ** 2; Yr = Y.ravel()[None, :, None]; return np.maximum(d[:, None, :], np.maximum(y0 + lift[:, None, :] - Yr, Yr - y1 - lift[:, None, :]))
        return f
    lo, hi = [c.ax[i][0] for i in range(3)], [c.ax[i][-1] for i in range(3)]
    if formal: c.field(lo, hi, lambda X, Y, Z: Y - .75, 0, 'cut'); c.field(lo, hi, plate(.0, .75, .15), .1); c.field([lo[0], 0, lo[2]], [hi[0], 2.4, 1.2], plate(0, 2.3, .05), .1); c.field(lo, hi, lambda X, Y, Z: np.maximum(np.maximum(Y - 1.3, Z - 7), 3.4 - Z), .15, 'cut')
    else: c.field(lo, hi, lambda X, Y, Z: Y - 1.2, 0, 'cut'); c.field(lo, hi, plate(.0, 2.4, .32), .25); c.brush(W([[-4.4, 1.2, 0], [-3.4, 1.2, -5], [0, 1.2, -6.9], [3.4, 1.2, -5], [4.4, 1.2, 0], [4.9, 1.2, 10], [3.8, 1.3, 18], [0, 1.6, 21.6], [-3.8, 1.3, 18], [-4.5, 1.2, 10], [-4.4, 1.2, 0]]), .22, -.12, 4)
    # tongue, laces, seams, opening
    c.tube(W([[0, 6.4, 9.0], [0, 8.6, 5.0], [0, 11.8, 3.3]]), [1.6, 1.8, 1.7], .5)
    top = lambda x, z: next(float(y) for y in c.ax[1][::-1] if c.d[tuple(np.argmin(np.abs(a - v)) for a, v in zip(c.ax, (*W([x, y, z])[0],)))] < 0)
    for i in range(5 if not formal else 4): z = 10.6 - i * 1.55; w = 1.9; Pt = [[x, top(x, z) + .10, z] for x in (-w, -w * .5, 0, w * .5, w)]; c.tube(W(Pt), .27 if not formal else .17, .05, n=4); [c.ell(W([sg * w * 1.05, top(sg * w * 1.05, z) + .02, z])[0], [.30, .22, .30], .05) for sg in (-1, 1)] if not formal else None
    c.brush(W([[-4.2, 2.6, 11.5], [-2.2, 5.0, 11.6], [0, 5.6, 11.5], [2.2, 5.0, 11.6], [4.4, 2.6, 11.5]]), .13, -.10, 4); c.brush(W([[2.1, 5.5, 10.6], [2.5, 7.2, 7], [2.6, 9.4, 3.6]]), .13, -.09, 4); c.brush(W([[-2.1, 5.5, 10.6], [-2.5, 7.2, 7], [-2.6, 9.4, 3.6]]), .13, -.09, 4)
    if formal: c.brush(W([[-3.0, 2.6, 16.2], [0, 4.5, 16.6], [3.4, 2.6, 16.2]]), .12, -.08, 4)
    else: c.brush(W([[3.9, 3, -2], [3.6, 6.5, 1], [3.9, 3, 5]]), .16, .10, 4); c.brush(W([[-3.9, 3, -2], [-3.6, 6.5, 1], [-3.9, 3, 5]]), .16, .10, 4)
    c.tube(W([[0, 9.5, -.8], [0, 16, -.4]]), [3.3, 3.55], .25, 'cut'); return c


def body(step=.9):
    """Body a without head and hands, for the cloth to lie on."""
    J = bones('a'); g = lambda n: J[n][1]; c = Clay([0, -1, -18], [52, 155, 24], step); c.ell([0, 96, -.8], [16.3, 11.5, 11], 0); c.ell([7.2, 90.5, -4.8], [8.3, 9, 7.6], 4); c.ell([0, 110, -.2], [14.4, 16, 10.4], 5); c.ell([0, 127, -1.4], [16.4, 17.5, 11.4], 5); c.ell([7.2, 130, 5.0], [6.6, 5, 3.2], 5); c.tube([[0, 143, -2.5], [0, 153, -.5]], [6.2, 5.6], 4); c.tube([[4, 143.4, -3], [15.6, 140.4, -1.8]], [4.6, 4.7], 4); c.tube([[2.5, 152, -5.0], [6.5, 147.6, -5.0], [12, 144.6, -3.6]], [2.6, 2.6, 2.4], 3)
    c.tube([g('armL') + ARM * 1.5 + [-.3, 0, 0], g('armL') + ARM * 7, g('armL') + ARM * 15, g('foreL')], [5.0, 5.5, 4.9, 4.1], 3); c.tube([g('foreL'), g('foreL') + FORE * 10, g('handL')], [4.2, 4.0, 2.8], 2); c.tube([g('handL'), g('handL') + HAND @ [0, -9, 0]], [2.8, 3.2], 1.5)
    c.tube([g('legL') + [0, 2, 0], g('legL') + [.3, -20, .6], g('shinL')], [8.9, 7.8, 5.7], 3); c.tube([g('shinL'), g('shinL') + [.1, -13, -1.2], g('footL')], [5.6, 5.6, 3.9], 2); c.ell([10.2, 4.6, 2], [4.4, 5.4, 9], 2); c.ell([11.3, 3, 13], [5, 3.6, 8.5], 2); return c


def outside(X, k=1.):
    """How far a point on the left lies on the side of the arm: past the arm hole, and past a line that runs down between trunk and arm. cm, over 0 = arm."""
    sh = bones('a')['armL'][1]; x, y = X[:, 0] / k, X[:, 1] / k; return ((x - sh[0]) * .92 - (y - sh[1]) * .40) * k, (x - 17.2 - np.clip(128 - y, 0, None) * .30 + np.clip(y - 128, 0, None) * .9) * k


# ---- skin weights ----------------------------------------------------------------------------------------------
def weights(V, body='a', robe=0., hem=False):
    """(n, bones) matrix from the place at rest. robe = width in cm over which left and right leg share a long garment."""
    J = bones(body); N = list(J); W = {n: np.zeros(len(V)) for n in N}; k = 1 if body == 'a' else .932; x, y, z = V.T; g = lambda n: J[n][1]
    a = {}
    for s, n in ((1, 'L'), (-1, 'R')):
        X = V * [s, 1, 1]; sh = g('armL'); d, e2 = outside(X, k); a[n] = smooth(-5.5 * k, 4.5 * k, d) * smooth(-1.8 * k, 1.8 * k, e2) * (X[:, 0] > 5); cl = smooth(3, 15 * k, X[:, 0]) * smooth(118 * k, 138 * k, y) * (1 - a[n]) * .75; W['clav' + n] = cl; el, wr = g('foreL'), g('handL')
        e = smooth(-4.2, 4.2, (X - el) @ ((ARM + FORE) / np.linalg.norm(ARM + FORE))); t = (X - el) @ FORE / np.linalg.norm(wr - el); w = smooth(-2.6, 1.8, (X - wr) @ -HAND[:, 1] * 1.); tw = smooth(.18, .85, t); W['arm' + n] = a[n] * (1 - e); W['fore' + n] = a[n] * e * (1 - tw); W['twist' + n] = a[n] * e * tw * (1 - w); H = a[n] * e * w
        q = (X - wr) @ HAND / (k if body == 'a' else k * .93); F = {}  # fingers, in hand space
        if (H > .5).any():
            def reach(P, i): d = P[i + 1] - P[i]; m = (P[i] - P[i - 1]) / np.linalg.norm(P[i] - P[i - 1]) + d / np.linalg.norm(d); return (q - P[i]) @ (m / np.linalg.norm(m))
            seg = lambda A, B: np.linalg.norm(q - A - np.clip((q - A) @ (B - A) / ((B - A) @ (B - A)), 0, 1)[:, None] * (B - A), axis=1); D = np.stack([np.minimum.reduce([seg(p[i], p[i + 1]) for i in range(3)]) for p in FINGER] + [np.minimum.reduce([seg(THUMB[i], THUMB[i + 1]) for i in range(0, 3)])], 1); own = D.argmin(1); th = own == 4; b0 = lambda p: np.vstack([p[0] + [0, 3, 0], p])
            m1 = np.where(own == 0, 1., 0.); f1 = np.zeros(len(V)); f2 = np.zeros(len(V))
            for i, p in enumerate(FINGER): o = own == i; f1[o] = smooth(-1.1, .9, reach(b0(p), 1))[o]; f2[o] = smooth(-.6, .6, reach(b0(p), 2))[o]
            t1 = np.where(th, smooth(-1.4, 1.2, reach(THUMB, 1)), 0) ; t2 = np.where(th, smooth(-.7, .7, reach(np.vstack([THUMB, THUMB[-1] * 2 - THUMB[-2]]), 2)), 0); ot = ~th
            W['index1' + n] = H * m1 * f1 * (1 - f2); W['index2' + n] = H * m1 * f1 * f2; W['rest1' + n] = H * ot * (1 - m1) * f1 * (1 - f2); W['rest2' + n] = H * ot * (1 - m1) * f1 * f2; W['thumb1' + n] = H * t1 * (1 - t2); W['thumb2' + n] = H * t1 * t2; H = H * (1 - np.where(th, t1, f1))
        W['hand' + n] = H
    side = np.clip(x / max(robe, 2.2 * k), -1, 1) * .5 + .5; side = side * side * (3 - 2 * side); nrm = np.array([.35, -.937, 0]); ax = np.abs(x); dl = (np.column_stack([ax, y, z]) - g('legL')) @ nrm; l = smooth(-7 * k, 7 * k, dl + (2 if robe else 0)) * smooth(125 * k, 100 * k, y); arms = a['L'] + a['R'] + W['clavL'] + W['clavR']; T = 1 - np.clip(arms, 0, 1); l = l * np.clip(1 - a['L'] - a['R'], 0, 1)
    for n, sd in (('L', side), ('R', 1 - side)):
        u = l * sd; kn = smooth(6 * k, -6 * k, y - g('shinL')[1]) * (1 if not robe else .72); ft = smooth(2.5, -3.5, y - g('footL')[1] - .25 * np.clip(z, 0, 6) * 0 + 0) * smooth(-14, -8, z) * (0 if hem or robe else 1); to = smooth(8.5 * k, 13.5 * k, z) * ft; W['leg' + n] = u * (1 - kn); W['shin' + n] = u * kn * (1 - ft); W['foot' + n] = u * kn * (ft - to); W['toe' + n] = u * kn * to
    T = T * (1 - l / np.maximum(1e-6, np.clip(1 - a['L'] - a['R'], 1e-6, 1))) if 0 else np.clip(1 - sum(W.values()), 0, 1); s1 = smooth(100 * k, 110 * k, y); s2 = smooth(113 * k, 125 * k, y); s3 = smooth(143 * k, 151 * k, y + .3 * z); s4 = smooth(151.5 * k, 160 * k, y + .45 * (z - 2)); W['hips'] = T * (1 - s1); W['spine'] = T * s1 * (1 - s2); W['chest'] = T * s1 * s2 * (1 - s3); W['neck'] = T * s1 * s2 * s3 * (1 - s4); W['head'] = T * s1 * s2 * s3 * s4
    M = np.stack([W[n] for n in N], 1); return M / M.sum(1, keepdims=True)


def to_b(V):
    """Moves clothes and arms of body a to the build of body b."""
    A, B = bones('a'), bones('b'); W = weights(V, 'a'); N = list(A); out = np.zeros_like(V); k = .932; x, y, z = V.T
    for i, n in enumerate(N):
        w = W[:, i]; m = w > 0
        if not m.any(): continue
        a, b = A[n][1], B[n][1]; d = V[m] - a
        if n[:3] in ('arm', 'for', 'twi'): u = ARM if n[:3] == 'arm' else FORE; u = u * [1 if n[-1] == 'L' else -1, 1, 1]; l = d @ u; q = l[:, None] * u; p = b + q * k + (d - q) * .84
        elif n[:3] in ('leg', 'shi', 'foo', 'toe'): g = .99 if n[:3] == 'leg' else .92; p = b + d * ([g, k, g] if n[:3] in ('leg', 'shi') else [.9, .9, .9])
        elif n[-1] in 'LR' and n[:4] != 'clav' and n[:3] != 'eye': p = b + d * k * .93
        else: h = y[m]; sx = np.interp(h, [86, 96, 110, 118, 128, 140, 150], [1.03, 1.03, .90, .88, .90, .86, .82]); sz = np.interp(h, [86, 96, 110, 118, 128, 140, 150], [1.02, 1.01, .92, .94, .95, .88, .84]); p = np.column_stack([V[m, 0] * sx, h * k, V[m, 2] * sz])
        out[m] += w[m][:, None] * p
    g = np.exp(-((np.abs(out[:, 0]) - 7.6) / 5.2) ** 2 - ((out[:, 1] - 119.5) / 5.6) ** 2) * smooth(2, 8, out[:, 2]); out[:, 2] += 3.6 * g; out[:, 1] -= .6 * g; return out


# ---- faces that move and faces that differ ---------------------------------------------------------------------
def morphs(V0, f=0., kinds=None):
    """Shifts per face shape. V0 = points of the open head. Speech and looks: open smile round brow blink. Character: wide long nose heavy."""
    V = V0 + close_mouth(V0); x, y, z = V.T; ax = np.abs(x); sg = np.sign(x); q = lambda c, r: np.exp(-(((ax - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)); D = lambda a, b, c: np.column_stack([sg * a, np.broadcast_to(b, x.shape), np.broadcast_to(c, x.shape)]); M = {}
    M['open'] = jaw(V0); c, k = q((2.5, -7, -.2), (1.5, 1.3, 2.4)), q((4.0, -3.6, -.6), (1.7, 1.5, 2.5)); M['smile'] = D(.48 * c + .12 * k, .42 * c + .26 * k, -.30 * c + .20 * k); lp = q((0, -7, .6), (2.3, 1.2, 2.2)); M['round'] = D(-.62 * c - .10 * lp * ax, 0 * c, .30 * lp + .25 * c); b = smooth(.9, 1.9, y) * smooth(6.5, 3.4, y) * smooth(6.6, 4.4, ax) * smooth(-5, -2, z); M['brow'] = D(0 * b, .42 * b, .04 * b)
    E = V * np.column_stack([np.where(x < 0, -1, 1), np.ones(len(V)), np.ones(len(V))]) - EYE; r = np.linalg.norm(E, axis=1); u, l = lids(ax, f); R = ER + .14; eu, el = np.arcsin(np.clip(u / R, -1, 1)), np.arcsin(np.clip(l / R, -1, 1)); e = np.arctan2(E[:, 1], np.maximum(E[:, 2], .05)); near = smooth(2.05, 1.62, r) * (E[:, 2] > -.35) * smooth(1.45, 1.75, ax) * smooth(4.98, 4.68, ax); t = np.clip((eu + .66 - e) / .66, 0, 1) * (e > (eu + el) / 2); t = t * t * (3 - 2 * t) * near; d = -t * (eu - el) * .90 + np.clip((e - el + .5) / .5, 0, 1) * (e <= (eu + el) / 2) * near * (eu - el) * .10
    s, co = np.sin(d), np.cos(d); g = 1 + .035 * t; M['blink'] = np.column_stack([0 * x, (E[:, 1] * co + E[:, 2] * s) * g - E[:, 1], (E[:, 2] * co - E[:, 1] * s) * g - E[:, 2]])
    face = smooth(-7.4, -5.2, z) * smooth(-13.5, -10.5, y); M['wide'] = D(.62 * smooth(1.8, 5, ax) * np.exp(-((y + 6.5) / 4.0) ** 2) * face, 0 * x, 0 * x); M['long'] = D(-.12 * smooth(2, 5, ax) * smooth(-5, -9, y) * face, -.85 * smooth(-5.2, -10, y) * smooth(-9.5, -5, z) * smooth(-17, -11.5, y), .22 * q((0, -10, 0), (2.5, 2, 2.5))); n = q((0, -3.4, 1.3), (1.6, 2.6, 2.0)); M['nose'] = D(.30 * n * np.minimum(ax, 1.4), -.22 * n, .42 * n * smooth(1.8, .2, ax)); N = np.column_stack([sg * np.clip(ax / 5, 0, 1), -.25 * smooth(-7, -11, y), .55 * smooth(-6, 0, z)]); M['heavy'] = N * (.85 * np.exp(-((y + 7.4) / 4.2) ** 2) * smooth(1.6, 4.6, ax) + .5 * q((0, -12, -3), (4, 2, 4)))[:, None] * smooth(-10, -6, z)[:, None]
    return {k: v for k, v in M.items() if kinds is None or k in kinds}
