"""Clothes for people.py. A garment starts as a loose shell around body a, falls onto it in Blender's cloth solver, and gets its seams, pockets and hems from the place that each point had before it fell."""
import numpy as np
import bpy
import people_bl as bl
from people_parts import ARM, FORE, HAND, bones, fbm, outside, rot, smooth
from people_sculpt import Clay, F, spline

JA = bones('a'); g = lambda n: JA[n][1]
LS, LE = np.linalg.norm(g('foreL') - g('armL')), np.linalg.norm(g('handL') - g('foreL'))


def along(V):
    """Way along the arm in cm from the shoulder joint, the angle around it (0 = outside of the arm), and the point on the left side."""
    X = V * np.column_stack([np.where(V[:, 0] < 0, -1, 1), np.ones(len(V)), np.ones(len(V))]); a = X - g('armL'); s = a @ ARM; b = X - g('foreL'); t = b @ FORE; low = t > 0; u = np.where(low[:, None], b - t[:, None] * FORE, a - s[:, None] * ARM); o = np.array([-ARM[1], ARM[0], 0]); return np.where(low, LS + t, np.minimum(s, LS)), np.arctan2(u[:, 2], u @ o), X


def loft(c, rows, k=0, how='add', p=2.3):
    """Tube around the middle of the body. rows: y, half width, half depth, z of the centre."""
    r = np.array(rows, float); r = r[np.argsort(r[:, 0])]
    def f(X, Y, Z):
        y = np.clip(Y, r[0, 0], r[-1, 0]); a, b, z = (np.interp(y, r[:, 0], r[:, i]).astype(F) for i in (1, 2, 3)); q = (np.abs(X / a) ** p + np.abs((Z - z) / b) ** p) ** (1 / p); return np.maximum((q - 1) * np.minimum(a, b), np.maximum(r[0, 0] - Y, Y - r[-1, 0]))
    m = r[:, 1:3].max(0); c.field([0, r[0, 0], r[:, 3].min() - m[1]], [m[0], r[-1, 0], r[:, 3].max() + m[1]], f, k, how)


def open_at(V, Q, tests):
    """Removes faces where a test (distance, positive = away) is over 0 and pulls the new edge onto the line."""
    for f, axis in tests:
        d = f(V); keep = (d[Q] < 0).sum(1) >= 2; Q2 = Q[keep]; used = np.zeros(len(V), bool); used[Q2.ravel()] = True; e = np.sort(np.stack([Q2, np.roll(Q2, -1, 1)], -1).reshape(-1, 2), 1); _, i, n = np.unique(e, axis=0, return_index=True, return_counts=True); rim = np.unique(e[i[n == 1]]); m = np.zeros(len(V), bool); m[rim] = True; m &= np.abs(d) < 2.2; V = V.copy(); ax = np.broadcast_to(np.asarray(axis(V) if callable(axis) else axis, float), V.shape); V[m] -= (ax * d[:, None])[m]; idx = np.cumsum(used) - 1; V = V[used]; Q = idx[Q2]
    return V, Q


def biggest(V, Q):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = len(V); e = np.stack([Q, np.roll(Q, -1, 1)], -1).reshape(-1, 2); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False); k = np.argmax(np.bincount(l)); used = l == k; idx = np.cumsum(used) - 1; return V[used], idx[Q[used[Q[:, 0]]]]


def fall(V, Q, body, pin, frames=45, grow=.03, stiff=18, bend=.6, mass=.25, start=None, thick=.35, speed=4):
    """Cloth. pin = 0..1 per vertex. grow = how much larger the cloth is than its first shape, which makes folds. start = first place, if it differs from the cut."""
    s = bpy.context.scene; s.frame_start = 1; s.frame_end = frames; s.gravity = (0, 0, -9.81); S = .01; o = bl.obj(V * S if start is None else start * S, Q, 'cloth')
    if start is not None: o.shape_key_add(name='Basis'); r = o.shape_key_add(name='rest'); r.data.foreach_set('co', bl.B(V * S).astype(np.float32).ravel())
    vg = o.vertex_groups.new(name='pin'); lv = np.round(pin * 10).astype(int)
    for k in np.unique(lv[lv > 0]): vg.add(np.nonzero(lv == k)[0].tolist(), float(k / 10), 'REPLACE')
    m = o.modifiers.new('c', 'CLOTH'); c = m.settings; c.quality = speed; c.mass = mass; c.tension_stiffness = c.compression_stiffness = stiff; c.shear_stiffness = stiff * .5; c.bending_stiffness = bend; c.tension_damping = c.compression_damping = c.shear_damping = 5; c.bending_damping = .5; c.air_damping = 3; c.vertex_group_mass = 'pin'; c.pin_stiffness = 1; c.shrink_min = c.shrink_max = -grow
    if start is not None: c.rest_shape_key = r
    m.collision_settings.collision_quality = 2; m.collision_settings.distance_min = thick * S; m.collision_settings.use_self_collision = False; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; B = bl.obj(body[0] * S, body[1], 'body'); B.modifiers.new('k', 'COLLISION'); B.collision.thickness_outer = .002; B.collision.cloth_friction = 8; B.collision.damping = .6
    for f in range(1, frames + 1): s.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = np.zeros(len(V) * 3, np.float32); e.to_mesh().vertices.foreach_get('co', q); out = bl.G(q.reshape(-1, 3)).astype(float) / S; bl.drop(o, B); return out


def finer(V, Q, attrs, n=2):
    o = bl.obj(V, Q, 's', attrs); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; r = bl.arrays(o, True); bl.drop(o); return r


def NECK(tilt=.42, y=148.0, z=-1.5, r=7.7):
    """Above a tilted plane and near the axis of the neck."""
    q = lambda V: ((V[:, 1] - y) + tilt * (V[:, 2] - z)) / np.hypot(1, tilt); w = lambda V: np.hypot(V[:, 0], (V[:, 2] + 2.2) * .92); f = lambda V: np.minimum(q(V), r - w(V))
    return f, lambda V: np.where((q(V) < r - w(V))[:, None], np.array([0, 1, tilt]) / np.hypot(1, tilt), -np.column_stack([V[:, 0], 0 * V[:, 0], V[:, 2] + 2.2]) / np.maximum(w(V), .1)[:, None])



LIFT = 0.
def onarm(X, m=0.):
    if not LIFT: return np.minimum(*outside(X)) - m
    a = X - g('armL'); s = a @ ARM; return np.where((s > 10) & (np.linalg.norm(a - s[..., None] * ARM, axis=-1) < 14), 1., -1.) - m


class lifted:
    """While this is open, everything here speaks of a body with its arms lifted by some degrees, as a tailor cuts sleeves."""
    def __init__(self, deg): self.deg = deg
    def __enter__(self):
        global ARM, FORE, LIFT
        self.old = ARM, FORE, dict(JA); a = np.radians(self.deg); R = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); o = g('armL'); ARM, FORE, LIFT = R @ ARM, R @ FORE, self.deg
        for n in ('foreL', 'handL'): p, at = JA[n]; JA[n] = (p, o + R @ (at - o))
    def __exit__(self, *a):
        global ARM, FORE, LIFT
        ARM, FORE, J = self.old; LIFT = 0.; JA.clear(); JA.update(J)


SLEEVE = lambda s: (lambda V: np.where(onarm(along(V)[2]) > 0, along(V)[0] - s, -9), lambda V: np.where((along(V)[0] > LS)[:, None], FORE, ARM) * np.column_stack([np.where(V[:, 0] < 0, -1, 1), np.ones(len(V)), np.ones(len(V))]))
HEM = lambda y: (lambda V: y - V[:, 1], [0, -1, 0])


def sleeve(c, r, to, k=4):
    """r = radius at the shoulder, above the elbow, below it, at the end."""
    A, B = g('armL'), g('foreL'); P = [A + [-5.5, -2.2, 0], A + ARM * 2 + [-.6, -.2, 0], A + ARM * 7, A + ARM * 15]; R = [r[0] * .78, r[0] * .84, r[0] * .95, (r[0] + r[1]) / 2]
    if to > LS: P += [B - ARM * 2, B + FORE * 5, B + FORE * (to - LS + 5)]; R += [r[1], r[2], r[3]]
    else: P += [A + ARM * (to + 5)]; R += [r[1]]
    c.tube(P, R, k, n=3)


def torso(c, w, d, low, hem=None):
    """Loose top. w, d = extra width and depth over the body, low = lowest y, hem = half width and depth down there."""
    r = [[low, *(hem or (17.6 + w, 12.8 + d)), -.6], [98, 17.4 + w, 12.6 + d, -.6], [112, 16.8 + w, 12.0 + d, -.4], [124, 18.0 + w, 12.6 + d, -.9], [132, 18.2 + w * .8, 12.3 + d * .7, -1.4], [139, 16.4 + w * .5, 10.4 + d * .4, -1.8], [145, 11.5, 8.6, -2], [152, 7.9, 7.6, -1.6]]
    if low < 80: r.insert(1, [80, *(np.array(hem) * .55 + np.array([17.4 + w, 12.6 + d]) * .45), -.6])
    loft(c, r); c.tube([[3, 145.2, -2.8], [10, 142.6, -2.6], [16.0, 140.4, -1.8]], [5.4, 5.7, 5.8], 3)


def step_lip(d, w, a): return a * smooth(-w, w, d)
def groove(d, w, a): return -a * np.exp(-(d / w) ** 2)
def stitches(d, t, w=.09, a=.03): return -a * np.exp(-(d / w) ** 2) * (.55 + .45 * np.sin(t * 2 * np.pi / .55))


def trim(kind, R):
    """Raised and pressed-in lines, in cm, from the place before the fall."""
    x, y, z = R.T; ax = np.abs(x); s, th, X = along(R); front = smooth(2, 4, z); hole = outside(X)[0] - 1.5; arm = smooth(-1, 1, np.minimum(hole, outside(X)[1])); trunk = 1 - arm
    h = (groove(hole, .16, .16) + groove(hole - .8, .10, .05)) * (ax > 10) * (y > 126); h += groove(np.abs(z + .8), .14, .10) * trunk * (ax > 9) * (y < 128); h += groove((np.pi - np.abs(th)) * 5, .14, .10) * arm
    def pocket(x0, x1, y0, y1, a=.10): d = np.maximum(np.maximum(x0 - ax, ax - x1), np.maximum(y0 - y, y - y1)); return (a * smooth(.12, -.12, d) + groove(d, .14, .10) + stitches(d + .45, x + y)) * front * trunk
    end = LS + LE
    if kind == 'shirt':
        h += trunk * front * (step_lip(1.65 - ax, .10, .13) + stitches(ax - 1.3, y) + groove(ax - 1.75, .12, .07)); h += pocket(5.2, 14.6, 121, 132.5) * (x > 0); h += arm * (step_lip(s - (end - 5.0), .12, .20) + groove(s - (end - 5.15), .16, .16) + stitches(s - (end - 4.5), th * 4)); h += groove(y - 141 - .12 * ax, .14, .08) * (z < 0) * trunk
    if kind == 'over': h += pocket(7.5, 16.5, 119, 131, .14) + pocket(7.5, 16.5, 129.4, 131.6, .12); h += arm * (step_lip(s - (end - 5.0), .12, .20) + groove(s - (end - 5.15), .16, .16)); h += groove(y - 141 - .12 * ax, .14, .08) * (z < 0) * trunk; h += groove(y - 80.6, .12, .07)
    if kind == 'tee': h += arm * (groove(s - 18.6, .12, .06) + groove(s - 18.2, .10, .05)); h += groove(y - 91.5, .12, .06) + groove(y - 91.1, .10, .05)
    if kind == 'hoodie': h += arm * groove(s - (end - 6), .25, .30); h += arm * smooth(end - 6.2, end - 5.6, s) * .07 * np.sin(th * 34); rib = smooth(95.6, 95, y); h += groove(y - 95.4, .25, .30) + rib * .07 * np.sin(np.arctan2(z, x) * 90); d = np.maximum(np.maximum(ax - (15 - .75 * np.clip(y - 101, 0, 20)), 97 - y), y - 113.5); h += front * trunk * (.22 * smooth(.25, -.25, d) + groove(d, .2, .14) + stitches(d + .6, x + y, .1, .05))
    if kind == 'kurta': h += trunk * front * (y > 112) * (step_lip(1.7 - ax, .10, .14) + stitches(ax - 1.3, y) + groove(ax - 1.8, .12, .08)) + trunk * front * groove(np.maximum(ax - 1.8, 0) + np.abs(y - 112), .15, .12); h += arm * groove(s - (end - 1.6), .12, .07) + groove(y - 56.5, .12, .07); h += pocket(5.2, 14.2, 122, 133) * (x > 0) * .8
    if kind == 'kandura': h += trunk * front * (y > 108) * (step_lip(1.7 - ax, .10, .12) + stitches(ax - 1.3, y) + groove(ax - 1.8, .12, .08)); h += arm * groove(s - (end - 1.8), .12, .08) + groove(y - 9.5, .12, .08); h += pocket(5.2, 14.2, 122, 133.5) * (x > 0) * .8
    if kind == 'blazer': h += pocket(6, 17.5, 97.5, 104); h += front * trunk * groove(np.maximum(np.maximum(6 - ax, ax - 17.5), np.abs(y - 104)), .22, .28); h += pocket(6.5, 14.5, 127, 129.6) * (x > 0); h += trunk * front * groove(ax - 9.5 - .08 * (y - 120), .14, .06) * (y > 104) * (y < 132); h += trunk * (z < 0) * groove(ax, .14, .10)
    return h


def trim_legs(kind, R):
    x, y, z = R.T; ax = np.abs(x); cx = np.interp(y, [8, 49, 92], [9.9, 9.6, 9.2]); t = np.arctan2(z - .3, ax - cx); h = groove(np.abs(t) * 9, .16, .12) * (y < 97) + groove((np.pi - np.abs(t)) * 8, .16, .12) * (y < 84); h += .16 * smooth(96.6, 97, y) + groove(y - 96.5, .14, .12); back = z < -1
    m = 13.2 + (96.5 - y) * .34; h += (z > -1) * (y < 97) * (y > 82) * (groove(ax - m, .16, .16) + .06 * smooth(.2, -.2, m - ax)); fly = (z > 0) * (y > 80) * (y < 97); h += fly * (groove(ax, .14, .12) + groove(np.abs(x + 3.2 - np.clip(85 - y, 0, 9) ** 1.6 * .12), .12, .06) * (x < 0)); h += groove(ax, .15, .10) * back * (y > 78) * (y < 97); h += groove(y - 7.3, .12, .07)
    if kind == 'jeans': d = np.maximum(np.maximum(5.2 - ax, ax - 15.6), np.maximum(80.5 - y, y - 92.5)); h += back * (.12 * smooth(.15, -.15, d) + groove(d, .16, .12) + stitches(d + .5, x + y, .1, .05)); h += back * groove(np.abs(y - 94.2 + .12 * ax), .15, .09)
    else: h += back * groove(np.maximum(np.maximum(5.5 - ax, ax - 15), np.abs(y - 89.5)), .18, .2)
    return h


def make(kind, body, cut=False):
    """Returns the fallen garment: V, quads, R = place before the fall. cut = only the cut: V, quads, where pinned points go, pins, stuff."""
    c = Clay([0, -2, -34], [62, 156, 34], dict(kandura=1.05, kurta=1.0, trousers=.92, jeans=.92).get(kind, .88)); long = LS + LE + .8; low = kind in ('trousers', 'jeans')
    if kind == 'shirt': torso(c, .9, 1.2, 92); sleeve(c, (7.4, 6.4, 5.9, 4.6), long); open_ = lambda V: np.where(V[:, 2] > 0, np.interp(V[:, 1], [138.6, 139.5, 145, 150], [-9, .15, 2.2, 4.2]) - np.abs(V[:, 0]), -9); t = [NECK(), SLEEVE(long), HEM(94), (open_, lambda V: np.column_stack([-np.sign(V[:, 0]), 0 * V[:, 0], 0 * V[:, 0]]))]; o = dict(grow=.008, bend=.8)
    if kind == 'tee': torso(c, 1.6, 1.7, 84); sleeve(c, (7.7, 7.5), 20); t = [NECK(.5, 146.2), SLEEVE(20), HEM(89)]; o = dict(grow=0., bend=1.2)
    if kind == 'hoodie': torso(c, 3.2, 3.2, 88); sleeve(c, (9.2, 8.2, 7.8, 5.6), long); t = [NECK(.42, 147.4), SLEEVE(long), HEM(91)]; o = dict(grow=.045, bend=4, mass=.4)
    if kind == 'kurta': torso(c, 1.6, 1.8, 46, (22.5, 16.5)); sleeve(c, (7.8, 7.0, 6.6, 5.8), long); t = [NECK(), SLEEVE(long), HEM(55), (lambda V: np.where(np.abs(V[:, 0]) > 9, (78 - V[:, 1]) * .045 - np.abs(V[:, 2] + .6), -9), [0, 0, 0])]; o = dict(grow=.02, bend=.35)
    if kind == 'kandura': torso(c, 2.4, 2.6, 0, (27, 21)); sleeve(c, (8.6, 8.4, 8.2, 8.0), long); t = [NECK(), SLEEVE(long), HEM(8)]; o = dict(grow=.02, bend=.4)
    if kind == 'blazer':
        torso(c, 2.7, 2.9, 82, (20.6, 15.6)); c.tube([[4, 145.6, -3], [17.6, 141.6, -1.8]], [5.8, 6.6], 2.5); sleeve(c, (8.4, 7.7, 7.2, 6.1), LS + LE - 1.5)
        def vee(V): w = np.interp(V[:, 1], [86, 100, 108.5, 109.5, 128, 141, 150], [7.5, 1.6, .1, .1, 4.4, 7.4, 8.4]); return np.where(V[:, 2] > 0, w - np.abs(V[:, 0]), -9)
        t = [NECK(.30, 148.6, r=8.2), SLEEVE(LS + LE - 1.5), HEM(86), (vee, lambda V: np.column_stack([-np.sign(V[:, 0]), 0 * V[:, 0], 0 * V[:, 0]]))]; o = dict(grow=.012, bend=9, mass=.4, stiff=40)
    if kind == 'over':
        torso(c, 2.2, 2.2, 74, (20.2, 15.0)); sleeve(c, (8.2, 7.4, 6.8, 5.5), long)
        def gap(V): w = np.interp(V[:, 1], [76, 100, 125, 140, 146], [7.0, 5.0, 3.8, 3.4, 4.6]); return np.where(V[:, 2] > 0, w - np.abs(V[:, 0]), -9)
        t = [NECK(.42, 147.8, r=8.0), SLEEVE(long), HEM(79), (gap, lambda V: np.column_stack([-np.sign(V[:, 0]), 0 * V[:, 0], 0 * V[:, 0]]))]; o = dict(grow=.02, bend=2, mass=.35)
    if low:
        r = dict(trousers=(8.9, 8.0, 8.3), jeans=(8.7, 7.4, 7.4))[kind]; loft(c, [[80, 18.6, 13.6, -1], [90, 18.9, 13.6, -1.2], [99, 16.6, 12.4, -.8], [106, 16.4, 12.3, -.6]]); c.tube([g('legL') + [.4, 1, -.3], g('legL') + [.4, -22, .4], g('shinL') + [0, 0, .2], [10.0, 26, -.9], [10.1, 0, -.6]], [10.0, r[0], r[1], (r[1] + r[2]) / 2, r[2]], 1.2); c.field([0, 4, -20], [2, 81, 20], lambda X, Y, Z: X - .8 * smooth(80, 74, Y), .5, 'cut'); t = [(lambda V: V[:, 1] - 100, [0, 1, 0]), HEM(4.8)]; o = dict(grow=.03 if kind == 'trousers' else .035, bend=.6 if kind == 'trousers' else 2.0)
    V, Q = c.mesh(True); V, Q = biggest(*open_at(V, Q, t)); x, y, z = V.T; start = None; s, _, X = along(V); mid = np.abs(x) < 24
    if low: pin = smooth(96.5, 98.5, y)
    else:
        pin = smooth(1.5, .0, -t[0][0](V)) * (np.abs(x) < 11)
        if kind == 'shirt': pin = np.maximum(pin, smooth(97.0, 95.5, y) * mid)
        if kind == 'hoodie': pin = np.maximum(pin, smooth(94, 92.5, y) * mid * .6)
        if kind == 'blazer': pin = np.maximum(pin, (np.abs(x) < 5) * (z > 0) * smooth(111, 107, y) * smooth(98, 103, y) * .9)
    # tucked in or ribbed: the waist is held narrow and a little high, so the cloth above it folds over
    if kind == 'shirt': k = smooth(104, 96, y) * mid; start = V.copy(); start[:, 0] *= 1 - .115 * k; start[:, 2] = (start[:, 2] + .6) * (1 - .10 * k) - .6; start[:, 1] += 2.2 * smooth(118, 96, y) * mid
    if kind == 'hoodie': k = smooth(100, 91, y) * mid; start = V.copy(); start[:, 0] *= 1 - .10 * k; start[:, 2] *= 1 - .10 * k; start[:, 1] += 2.5 * k
    if start is not None:  # cuffs hold the sleeve up on the wrist
        k = smooth(long - 14, long, s) * (np.abs(x) > 20); A = g('foreL') + (s - LS)[:, None] * FORE; w = (X - A) * (1 - .30 * smooth(long - 7, long - 4, s))[:, None] + A - FORE * (3.0 * k)[:, None]; m = k > 0; start[m] = (w * np.column_stack([np.where(x < 0, -1, 1), np.ones(len(V)), np.ones(len(V))]))[m]; pin = np.maximum(pin, (s > long - 4.6) * (np.abs(x) > 20) * 1.)
    if cut: return V, Q, V if start is None else start, pin, {**dict(shirt=dict(frames=80), kandura=dict(frames=80), kurta=dict(frames=80)).get(kind, {}), **o}
    P = fall(V, Q, body, pin, start=start, frames=50 if kind != 'kandura' else 60, **o)
    if low:  # the cloth knots between the thighs, so iron it there
        e = np.stack([Q, np.roll(Q, -1, 1)], -1).reshape(-1, 2); n = np.zeros(len(P)); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1); w = np.clip(1.5 * np.exp(-(x / 6.5) ** 2 - ((y - 81) / 9) ** 2), 0, 1)[:, None] + .8 * smooth(15, 9, y)[:, None]; w = np.clip(w, 0, 1)
        for _ in range(14): m = np.zeros_like(P); np.add.at(m, e[:, 0], P[e[:, 1]]); np.add.at(m, e[:, 1], P[e[:, 0]]); P = P + (m / n[:, None] - P) * w * .7 * (np.abs(y - 5.6) > .5)[:, None]
    return P, Q, V


def rim(V, T):
    """Ordered loops of open edges."""
    e = np.stack([T, np.roll(T, -1, 1)], -1).reshape(-1, 2); k = {tuple(q) for q in e.tolist()}; nx = {b: a for a, b in k if (b, a) not in k}; out = []
    while nx:
        a = next(iter(nx)); l = [a]; b = nx.pop(a)
        while b != a and b in nx: l.append(b); b = nx.pop(b)
        out.append(l)
    return [l for l in out if len(l) > 5]


def lips(V, T, N, skip=None, deep=1.3, thick=.32):
    """Turns open edges inwards, so that hems have a thickness. Returns extra vertices, the index they copy, triangles."""
    cen = np.zeros_like(V); cnt = np.zeros(len(V))
    for i in range(3): np.add.at(cen, T[:, i], V[T].mean(1)); np.add.at(cnt, T[:, i], 1)
    d = cen / np.maximum(cnt, 1)[:, None] - V; d -= N * (d * N).sum(1, keepdims=True); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); P = []; src = []; F2 = []; n = len(V)
    for l in rim(V, T):
        if skip and skip(V[l].mean(0)): continue
        l = np.array(l); a = n + len(src); P.append(V[l] + d[l] * deep - N[l] * thick); src += l.tolist(); m = len(l); i = np.arange(m); j = (i + 1) % m; F2 += [np.column_stack([l[i], l[j], a + j]), np.column_stack([l[i], a + j, a + i])]
    if not P: return np.zeros((0, 3)), np.zeros(0, int), np.zeros((0, 3), int)
    return np.vstack(P), np.array(src), np.vstack(F2)


def ring_of(V, T, n=48):
    """Neck edge as n points by angle, 0 = front, going to the left of the person."""
    best = max((l for l in rim(V, T) if V[l][:, 1].mean() > 138 and np.abs(V[l][:, 0].mean()) < 3), key=len); P = V[best]; a = np.arctan2(P[:, 0], P[:, 2] + 1.8); o = np.argsort(a); a, P = a[o], P[o]; q = np.arange(n) / n * 2 * np.pi - np.pi; R = np.stack([np.interp(q, a, P[:, i], period=2 * np.pi) for i in range(3)], 1)
    for _ in range(3): R = (np.roll(R, 1, 0) + 2 * R + np.roll(R, -1, 0)) / 4
    return q, R


def sheet(rows, thick=.22):
    """Grid of points (rows, cols, 3) as cloth with two sides. The normal is row direction x column direction."""
    G = np.asarray(rows, float); r, c = G.shape[:2]; i = np.arange(r * c).reshape(r, c); V = G.reshape(-1, 3); T = np.vstack([np.column_stack([i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel()]), np.column_stack([i[:-1, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()])]); W = V - bl.normals(V, T) * thick; E = []
    for l in [i[0], i[:, -1], i[-1][::-1], i[:, 0][::-1]]: E += [np.column_stack([l[1:], l[:-1], l[:-1] + r * c]), np.column_stack([l[1:], l[:-1] + r * c, l[1:] + r * c])]
    return np.vstack([V, W]), np.vstack([T, T[:, ::-1] + r * c] + E)


def collar(kind, V, T):
    """Collar on the neck edge of a fallen garment. kinds: shirt, polo, band."""
    q, R = ring_of(V, T, 96); up = np.array([0, 1., 0]); out = R - [0, 0, -1.6]; out[:, 1] = 0; out /= np.linalg.norm(out, axis=1, keepdims=True); f = np.abs(q) / np.pi; i = np.nonzero(np.abs(q) > (.055 if kind != 'polo' else .13))[0]; i = np.concatenate([i[q[i] > 0], i[q[i] < 0]]); i = i[::2] if len(i) > 60 else i  # from the front left round the back to the front right
    R, out, f, a = R[i], out[i], f[i], q[i]; st = 3.1 if kind != 'polo' else 2.4
    if kind == 'band': return sheet(np.stack([R - up * 1.0 + out * .25, R + up * .2 + out * .30, R + up * 2.0 + out * .05, R + up * 3.0 - out * .15])[::-1], .25)
    lean = (-.35 * (1 - f))[:, None]; top = R + up * (st * (.62 + .38 * smooth(0, .35, f)))[:, None] + out * (.05 + lean); L = (4.4 + (3.6 if kind == 'shirt' else 2.6) * smooth(.45, .04, f))[:, None]; tip = smooth(.30, .03, f)[:, None]; side = np.column_stack([np.sign(a), 0 * a, 0 * a]); crest = top + up * .28 + out * .28; rows = [R - up * .8 + out * .15, R + up * .8 + out * .25, top, crest]
    for t in (.12, .3, .55, .8, 1.0): rows.append(crest + out * (.35 + (1.15 + .5 * tip) * t ** .8) - up * L * t + side * tip * t * 2.4)
    return sheet(np.stack(rows), .16)


def lapel(V, T):
    """Lapels and collar of the blazer, laid onto its front."""
    from mathutils import Vector
    t = bl.tree(V, T)
    def on(x, y, lift): h = t.ray_cast(Vector((x, y, 40)), Vector((0, 0, -1)))[0]; return np.array([x, y, (h[2] if h is not None and h[2] > 0 else 8.) + lift])
    e = np.array([[.3, 110], [2.0, 117], [4.2, 126], [6.2, 134], [7.6, 141], [8.0, 146.5]]); y = np.linspace(110, 146.5, 22); x0 = np.interp(y, e[:, 1], e[:, 0]) - .45; wd = np.interp(y, [110, 114, 122, 131, 135.4, 135.6, 137.6, 137.8, 142, 146.5], [.3, 2.2, 5.4, 8.2, 9.0, 8.9, 5.0, 6.6, 6.8, 5.4]); out = []
    for s in (1, -1): G = np.array([[on(x0[i] + wd[i] * u, y[i] + .2 - u * (wd[i] > 4), .45 + .5 * np.sin(np.pi * min(1, u * 1.2 + .1)) - .15 * u) for u in np.linspace(0, 1, 6)] for i in range(len(y))]); G[:, 0, 2] -= .5; G[..., 0] *= s; out.append(sheet(G if s < 0 else G[:, ::-1], .25))
    P = []
    for a in np.linspace(-1, 1, 33):  # neck part of the collar, from one lapel round the back to the other
        b = a * 2.35; y1 = 146.6 + 2.2 * np.cos(b * .5) ** 2; c0 = np.array([np.sin(b) * (7.6 + .5 * np.cos(b)), y1, -2.6 - np.cos(b) * 7.4]); o = np.array([np.sin(b), 0, -np.cos(b)]); P.append([c0 - o * .2 - [0, 1.2, 0], c0 + [0, 1.6, 0], c0 + [0, 2.2, 0] + o * .5, c0 + [0, .8, 0] + o * 1.6, c0 + [0, -1.8, 0] + o * 2.9, c0 + [0, -3.6, 0] + o * 4.0])
    out.append(sheet(np.array(P), .25)); return join(out)


def join(l):
    n = 0; V, T = [], []
    for v, t in l: V.append(v); T.append(np.asarray(t) + n); n += len(v)
    return np.vstack(V), np.vstack(T)


def buttons(V, T, ys, x=0., r=.58, z=.18):
    """Flat round buttons down the front."""
    from mathutils import Vector
    t = bl.tree(V, T); out = []; a = np.arange(10) / 10 * 2 * np.pi; i = np.arange(10); j = (i + 1) % 10
    for y in ys:
        h, no, *_ = t.ray_cast(Vector((x, y, 40)), Vector((0, 0, -1)))
        if h is None: continue
        no = np.array(no); no *= np.sign(no[2]); u = np.cross([0, 1, 0], no); u /= np.linalg.norm(u); w = np.cross(no, u); c = np.array(h) + no * .02; d = np.outer(np.cos(a), u) + np.outer(np.sin(a), w)
        out.append((np.vstack([c + d * r, c + d * r * .92 + no * z, c + d * r * .6 + no * z * .7, c + no * z * .6]), np.vstack([np.column_stack([k * 10 + i, k * 10 + j, k * 10 + 10 + j]) for k in (0, 1)] + [np.column_stack([k * 10 + i, k * 10 + 10 + j, k * 10 + 10 + i]) for k in (0, 1)] + [np.column_stack([20 + i, 20 + j, np.full(10, 30)])])))
    return join(out)


def tailor(k, V):
    """The solver leaves everything a size too wide. Narrows sleeves, waist and neck, and tucks shirts in under the belt."""
    V = V.copy(); x, y, z = V.T
    if k in ('trousers', 'jeans', 'shirt'):
        q = ((np.abs(x) / 16.9) ** 2.3 + (np.abs(z + .75) / 12.75) ** 2.3) ** (1 / 2.3); lim = (.985 + .012 * np.clip(97 - y, 0, 99)) if k != 'shirt' else .955 + .035 * np.clip(y - 99.6, 0, 99); f = np.minimum(1, lim / np.maximum(q, 1e-6)); f = np.where(np.abs(x) > 21, 1, f) if k == 'shirt' else 1 + (f - 1) * smooth(82, 90, y); V[:, 0] *= f; V[:, 2] = (z + .75) * f - .75
        if k != 'shirt': return V
    if k != 'hood':
        s, _, X = along(V); S = np.column_stack([np.where(x < 0, -1, 1), np.ones(len(V)), np.ones(len(V))]); A = np.where((s > LS)[:, None], g('foreL') + (s - LS)[:, None] * FORE, g('armL') + s[:, None] * ARM); w = smooth(-1, 3, onarm(X)) * smooth(0, 9, s) * smooth(10.5, 8.8, np.linalg.norm(X - A, axis=1)); f = 1 - w * (.05 if k == 'kandura' else .17) * smooth(LS + LE - 4, LS + LE - 14, s); V = (A + (X - A) * f[:, None]) * S; V[:, 0] -= np.sign(x) * np.clip(np.abs(V[:, 0]) - 15, 0, 6) * .17 * smooth(130, 138, y); V[:, 1] -= .16 * np.clip(np.abs(x) - 8, 0, 13) * smooth(131, 141, y)
        if k != 'shirt':  # what hangs over the trousers stays outside of them
            q = ((np.abs(V[:, 0]) / 16.9) ** 2.3 + (np.abs(V[:, 2] + .75) / 12.75) ** 2.3) ** (1 / 2.3); lim = np.interp(y, [45, 62, 96, 101, 106], [1.10, 1.24, 1.105, 1.07, .9]) + (.05 if k in ('blazer', 'over') else 0); f = np.where((np.abs(x) < 22.5) & (onarm(X) < 1) & (q > .55), np.maximum(1, lim / np.maximum(q, 1e-6)), 1); V[:, 0] *= f; V[:, 2] = (V[:, 2] + .75) * f - .75
    r = np.hypot(V[:, 0], V[:, 2] + 1.2); w = smooth(142, 150.5, y) * smooth(15, 11, r); V[:, 0] *= 1 - .11 * w; V[:, 2] = (V[:, 2] + 1.2) * (1 - .09 * w) - 1.2; V[:, 1] -= 2.7 * w; return V


def belt():
    a = np.linspace(-np.pi, np.pi, 41); sg = lambda v: np.sign(v) * np.abs(v) ** (2 / 2.3); X, Z = sg(np.sin(a)) * 16.9, sg(np.cos(a)) * 12.75; return sheet(np.stack([np.column_stack([X * k, np.full(41, y), Z * k - .75]) for y, k in ((100.4, .985), (100.2, 1.005), (97.3, 1.01), (97.0, .99))]), .1)


def hood():
    """The hood of the hoodie as it lies on the back and round the neck."""
    c = Clay([0, 126, -21], [15, 158, 12], .35); c.tube([[0, 143.6, 7.0], [4.5, 146, 5.4], [8.0, 149.2, .5], [7.8, 151, -5], [4, 151, -9.4], [0, 151, -10.6]], [1.7, 1.9, 2.3, 2.5, 2.6, 2.6], 0, n=5); c.ell([0, 143.5, -11.5], [9.6, 9.5, 4.6], 3, rot(14, 0, 0)); c.ell([0, 149.8, -9.6], [6.2, 5.0, 3.6], 1.2, how='cut'); c.ell([0, 155, -2.0], [7.0, 12, 7.2], 1.0, how='cut')
    c.brush([[5.5, 147, -14.5], [4, 141, -16.6], [0, 138, -17]], .8, .5, 5); c.brush([[8.5, 148, -9], [7.5, 141, -13], [3.5, 136.5, -14.5]], .6, -.5, 5); c.brush([[0, 134, -16], [0, 150, -15]], .16, -.12); c.brush([[0, 145.2, 6.8], [4.2, 147.8, 4.8], [7.2, 151, .5], [6.8, 153.2, -5]], .16, -.10, 5); return c
