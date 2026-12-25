"""Finished garments for people.py. The cloth of people_cloth.py falls on a body that lowers its arms, so folds run from the armpit as they do in a real shirt. Then come edges, collar, buttons, one unfolding for everything and the pictures: folds from Blender, seams and stitches per texel."""
import numpy as np
import bpy
import people_bl as bl, people_cloth as pc, people_parts as pp
from people_cloth import JA, LE, LS, along, g, groove, stitches
from people_face import fbm, smooth

SEAT = pp.SEAT['a']
RAISE = dict(shirt=34, tee=36, hoodie=30, kurta=32, kandura=24, blazer=14, over=26)


def raised(V, deg):
    """Points of clothes or body with both arms lifted sideways."""
    W = pp.weights(V, 'a'); N = list(JA); out = V.copy()
    for s, n in ((1, 'L'), (-1, 'R')):
        w = sum(W[:, N.index(k)] for k in N if k[-1] == n and k[:3] in ('arm', 'for', 'twi', 'han', 'ind', 'res', 'thu')); a = np.radians(deg) * s * w; c = g('armL') * [s, 1, 1]; d = V - c; R = np.column_stack([d[:, 0] * np.cos(a) - d[:, 1] * np.sin(a), d[:, 0] * np.sin(a) + d[:, 1] * np.cos(a), d[:, 2]]); out += (c + R - V) * (w > 0)[:, None]
    return out


def lowered(V, deg):
    """The other way round: where a point of a garment cut for lifted arms lies when the arms hang."""
    R = V.copy()
    for _ in range(40): R -= (raised(R, deg) - V) * .6
    return R


def fall(V, Q, body, pin, rest, deg, frames=78, grow=.02, stiff=16, bend=.5, mass=.25, thick=.30, speed=5):
    """Cloth that falls while the arms go down. V = cut for lifted arms, rest = where pinned points end."""
    s = bpy.context.scene; s.frame_start = 1; s.frame_end = frames; s.gravity = (0, 0, -9.81); S = .01
    def moving(a, b, T, name):
        o = bl.obj(a * S, T, name); o.shape_key_add(name='Basis'); k = o.shape_key_add(name='down'); k.data.foreach_set('co', bl.B(b * S).astype(np.float32).ravel()); k.value = 0; k.keyframe_insert('value', frame=4); k.value = 1; k.keyframe_insert('value', frame=40); return o
    o = moving(V + np.random.default_rng(2).normal(0, .03, V.shape) * (1 - pin)[:, None], rest, Q, 'cloth'); vg = o.vertex_groups.new(name='pin'); lv = np.round(pin * 10).astype(int)
    for k in np.unique(lv[lv > 0]): vg.add(np.nonzero(lv == k)[0].tolist(), float(k / 10), 'REPLACE')
    m = o.modifiers.new('c', 'CLOTH'); c = m.settings; c.quality = speed; c.mass = mass; c.tension_stiffness = c.compression_stiffness = stiff; c.shear_stiffness = stiff * .5; c.bending_stiffness = bend; c.tension_damping = c.compression_damping = c.shear_damping = 5; c.bending_damping = .5; c.air_damping = 2.5; c.vertex_group_mass = 'pin'; c.pin_stiffness = 1; c.shrink_min = c.shrink_max = -grow; q = m.collision_settings; q.collision_quality = 3; q.distance_min = thick * S; q.use_self_collision = False; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    B = moving(raised(body[0], deg), body[0], body[1], 'body'); B.modifiers.new('k', 'COLLISION'); B.collision.thickness_outer = .002; B.collision.cloth_friction = 6; B.collision.damping = .6
    for f in range(1, frames + 1): s.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = np.zeros(len(V) * 3, np.float32); e.to_mesh().vertices.foreach_get('co', q); out = bl.G(q.reshape(-1, 3)).astype(float) / S; bl.drop(o, B); return out


def neighbours(T, n):
    from scipy.sparse import coo_matrix, diags
    e = np.stack([T, np.roll(T, -1, 1)], -1).reshape(-1, 2); A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; return diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A


def edges(P, T, n=8):
    """Open edges as calm lines."""
    P = P.copy()
    for l in pc.rim(P, T):
        l = np.array(l); q = P[l]
        for _ in range(n): q = (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4
        P[l] = q
    A = neighbours(T, len(P)); r = np.zeros(len(P)); r[np.concatenate([np.array(l) for l in pc.rim(P, T)] or [np.zeros(0, int)])] = 1; near = np.clip(A @ (A @ r) * 2, 0, 1) * (1 - r)
    for _ in range(3): P = P + (A @ P - P) * (near * .7)[:, None]
    return P


def outside_of(V, T, inner, gap, reach=4.):
    """Pushes V out of an inner layer until it keeps the gap (a number, or one per point) and spreads the push softly."""
    from mathutils import Vector
    t = bl.tree(*inner); D = np.zeros((len(V), 3)); w = np.zeros(len(V)); gap = np.broadcast_to(gap, (len(V),))
    for i in range(len(V)):
        p, n, _, d = t.find_nearest(Vector(V[i]), reach)
        if p is None: continue
        n = np.array(n); s = (V[i] - np.array(p)) @ n
        if s < gap[i]: D[i] = n * min(gap[i] - s, 3.); w[i] = 1
    A = neighbours(T, len(V)); E = D.copy()
    for _ in range(5): E = A @ E; L = np.linalg.norm(E, axis=1); K = np.linalg.norm(D, axis=1); E = np.where((K > L)[:, None], D, E)
    return V + E


# ---- parts ------------------------------------------------------------------------------------------------------
_sk = None
def skin():
    """Distance to head and neck, in the space of the body."""
    global _sk
    if _sk is None: from people_hair import Skull; _sk = Skull(0., .22)
    return _sk


def off_neck(P, gap):
    s = skin(); q = P.reshape(-1, 3) - SEAT
    for _ in range(3): d = s.dist(q); m = (d < gap) & (q[:, 1] < -7.5); q[m] += s.out(q[m]) * (gap - d[m])[:, None]
    return (q + SEAT).reshape(P.shape)


def round_neck(a, front, back, gap):
    """Curve round the neck at a distance from the skin. a = angle, 0 = front, pi = back."""
    s = skin(); y = back + (front - back) * (.5 + .5 * np.cos(a)) ** 1.15; D = np.column_stack([np.sin(a), 0 * a, np.cos(a)]); c = np.column_stack([0 * a, y - SEAT[1], np.interp(y, [140, 152], [-10.2, -8.9])]); r = np.full(len(a), 3.)
    for _ in range(40): r += np.clip(gap - s.dist(c + D * r[:, None]), -.5, .5) * .8
    return c + D * r[:, None] + SEAT, D


def grid(G, thick=.14, edge=None):
    """Sheet with two sides, measured in cm: V, T, uv per corner, distance to the edge. G = rows x columns x 3."""
    V, T = pc.sheet(G, thick); r, c = G.shape[:2]; du = np.linalg.norm(np.diff(G, axis=1), axis=2); u = np.concatenate([np.zeros((r, 1)), np.cumsum(du, 1)], 1); u = np.broadcast_to(u.mean(0), (r, c)); dv = np.linalg.norm(np.diff(G, axis=0), axis=2); v = np.concatenate([np.zeros((1, c)), np.cumsum(dv, 0)], 0); W = v[-1]; e = np.minimum(np.minimum(u, u[:, -1:] - u), W - v) if edge is None else edge(u, v, W); uv = np.stack([u, W.max() - v], -1).reshape(-1, 2); uv = np.vstack([uv, uv]); return dict(V=V, T=T, uv=uv[T], e=np.tile(e.ravel(), 2))


COLLAR = dict(  # angle of the opening, height of the seam in front and behind, distance from the neck, stand in front and behind, leaf behind and at the point, spread of the point
    shirt=(.42, 145.6, 151.2, .42, 2.3, 3.2, 4.3, 6.9, 2.5), over=(.62, 144.8, 151.0, 1.10, 2.0, 2.9, 4.8, 7.4, 2.9), polo=(.26, 145.6, 150.6, .50, 1.7, 2.6, 3.9, 5.8, 1.9))
def collar(kind, base, n=52):
    """Stand and leaf. The leaf lies down on the shoulders of the garment `base`."""
    from mathutils import Vector
    if kind == 'band': a = np.linspace(.09, 2 * np.pi - .09, n); S, D = round_neck(a, 146.0, 151.0, .45); h = np.interp(np.cos(a), [-1, 1], [2.9, 2.4])[:, None]; up = np.array([0, 1., 0]); return grid(off_neck(np.stack([S + up * h * t + D * o for t, o in ((1, .0), (.94, .12), (.6, .14), (.2, .16), (-.35, .30))]), .22), .2)
    a0, yf, yb, gap, s0, s1, l0, l1, spread = COLLAR[kind]; a = np.linspace(a0, 2 * np.pi - a0, n); S, D = round_neck(a, yf, yb, gap); f = np.minimum(a, 2 * np.pi - a); tip = smooth(1.35, a0, f)[:, None]; up = np.array([0, 1., 0]); st = (s0 + (s1 - s0) * smooth(a0, 1.8, f))[:, None]; L = (l0 + (l1 - l0) * tip[:, 0] ** 1.3)[:, None]; side = np.column_stack([np.where(a < np.pi, 1., -1.), 0 * a, 0 * a]); C = S + up * st; rows = [S - up * .9 + D * .15, S + up * st * .35 + D * .02, S + up * st * .75, C + up * .02, C + up * .16 + D * .18, C + up * .12 + D * .42]; t = bl.tree(*base)
    for k in np.linspace(.12, 1, 8):
        p = C + D * (.55 + (1.0 - .35 * tip) * k ** .8) - up * L * k * .93 + side * tip * spread * k ** 1.1
        for i in range(n):
            q, no, _, d = t.find_nearest(Vector(p[i]), 9)
            if q is None: continue
            q, no = np.array(q), np.array(no); s = (p[i] - q) @ no; want = .30 + .22 * (1 - k); p[i] += no * ((want - s) if s < want else (want - s) * smooth(.45, 1, k) * .85 * (s < 3))
        rows.append(p)
    G = np.stack(rows); w = np.array([0, 0, .2, .3, .3, .4] + [1] * 8)[:, None, None]
    for _ in range(3): Z = G.copy(); Z[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4; Z[:, 1:-1] = (Z[:, :-2] + 2 * Z[:, 1:-1] + Z[:, 2:]) / 4; G = G + (Z - G) * w
    G = off_neck(G, .25); return grid(G, .15)


def neckband(V, T, n=56):
    """Ribbed edge of a T-shirt."""
    q, R = pc.ring_of(V, T, n); D = np.column_stack([np.sin(q), 0 * q, np.cos(q)]); up = np.array([0, 1., 0]); R = np.vstack([R, R[:1]]); D = np.vstack([D, D[:1]]); G = np.stack([R - D * 1.25 + up * 1.25, R - D * 1.15 + up * 1.36, R - D * .55 + up * .80, R + D * .02 + up * .10, R + D * .25 - up * .35]); return grid(off_neck(G, .2)[:, ::-1][:, ::-1], .16, lambda u, v, W: v)


def buttons(V, T, ys, x=0., r=.55, h=.16, holes=4):
    """Turned buttons with a rim, a dish and sewing holes."""
    from mathutils import Vector
    t = bl.tree(V, T); Vs, Ts, C, n = [], [], [], 0; k = 18; a = np.arange(k) / k * 2 * np.pi; prof = [(1.0, 0), (1.0, .7), (.93, 1.), (.80, .95), (.70, .55), (0, .5)]
    for y in ys:
        p, no, *_ = t.ray_cast(Vector((x, y, 40)), Vector((0, 0, -1)))
        if p is None: continue
        no = np.array(no); no *= np.sign(no[2]); u = np.cross([0, 1, 0], no); u /= np.linalg.norm(u); w = np.cross(no, u); c = np.array(p) + no * .04; ring = np.outer(np.cos(a), u) + np.outer(np.sin(a), w); P = np.vstack([c + ring * r * s + no * h * z for s, z in prof[:-1]] + [c + no * h * .5]); i = np.arange(k); j = (i + 1) % k; F = [np.vstack([np.column_stack([m * k + i, m * k + j, m * k + k + j]), np.column_stack([m * k + i, m * k + k + j, m * k + k + i])]) for m in range(4)] + [np.column_stack([4 * k + i, 4 * k + j, np.full(k, 5 * k)])]; Vs.append(P); Ts.append(np.vstack(F) + n); C.append(np.ones(len(P))); n += len(P)
        for m in range(holes): b = m * np.pi / 2 + .785; o = c + (np.cos(b) * u + np.sin(b) * w) * r * .30 + no * (h * .5 + .012); q = np.arange(6) / 6 * 2 * np.pi; Vs.append(np.vstack([o + (np.outer(np.cos(q), u) + np.outer(np.sin(q), w)) * r * .10, o])); i = np.arange(6); Ts.append(np.column_stack([i, (i + 1) % 6, np.full(6, 6)]) + n); C.append(np.full(7, .06)); n += 7
    return np.vstack(Vs), np.vstack(Ts), np.concatenate(C)


# ---- garments ---------------------------------------------------------------------------------------------------
WHITE, PEARL, HORN, HIDE, STEEL = (1, 1, 1, 1), (.70, .68, .62, 0), (.05, .035, .025, 0), (.050, .024, .013, 0), (.45, .42, .36, 0)
TRIS = dict(shirt=(8200, 3900, 1900, 950), tee=(6200, 2900, 1400, 750), hoodie=(8600, 4000, 1900, 950), kurta=(9000, 4200, 2000, 1000), kandura=(9000, 4200, 2000, 1000), blazer=(8200, 3900, 1900, 900), over=(8200, 3900, 1900, 900), trousers=(5600, 2600, 1250, 650), jeans=(5600, 2600, 1250, 650))


def sim(kind, body):
    """Cut, fall and calm edges. Returns points, quads and the place of every point in the cut."""
    if kind in ('trousers', 'jeans'): P, Q, R = pc.make(kind, body)
    else:
        with pc.lifted(RAISE[kind]): V, Q, rest, pin, o = pc.make(kind, body, True)
        P = fall(V, Q, body, pin, lowered(rest, RAISE[kind]), RAISE[kind], **o); R = lowered(V, RAISE[kind])
    T = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); return edges(P, T), Q, R


def tuck(k, P):
    """Shirts go in under the belt, everything else hangs outside the trousers. The neck sits a little tighter than the cut."""
    V = P.copy(); x, y, z = P.T; trunk = np.abs(x) < 23; q = ((np.abs(x) / 16.9) ** 2.3 + (np.abs(z + .75) / 12.75) ** 2.3) ** (1 / 2.3)
    if k == 'shirt': f = np.where(trunk, np.minimum(1, (.955 + .035 * np.clip(y - 99.6, 0, 99)) / np.maximum(q, 1e-6)), 1)
    else: lim = np.interp(y, [45, 62, 96, 101], [1.10, 1.24, 1.105, 1.07]) + (.05 if k in ('blazer', 'over') else 0); f = np.where(trunk & (q > .55), 1 + (np.maximum(1, lim / np.maximum(q, 1e-6)) - 1) * smooth(108, 101, y), 1)
    V[:, 0] *= f; V[:, 2] = (z + .75) * f - .75; r = np.hypot(V[:, 0], V[:, 2] + 1.2); w = smooth(142, 150.5, y) * smooth(15, 11, r); V[:, 0] *= 1 - .11 * w; V[:, 2] = (V[:, 2] + 1.2) * (1 - .09 * w) - 1.2; V[:, 1] -= 2.7 * w; return V


def base(kind, load):
    """The cloth part of a garment as it is worn, with the layers below it."""
    d = load('sim_' + kind); P, Q, R = d['P'], d['Q'], d['R']; V = pc.tailor(kind, P) if kind in ('trousers', 'jeans') else tuck(kind, P); T = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    if kind in ('over', 'blazer'): i = base(dict(over='tee', blazer='shirt')[kind], load); V = outside_of(V, T, (i[0], i[3]), .55 if kind == 'over' else .7)
    if kind not in ('trousers', 'jeans'): r = np.hypot(V[:, 0], V[:, 2] + 2); m = (V[:, 1] > 143) & (r < 11); V[m] = off_neck(V[m], .22)
    return V, Q, R, T


def finish(kind, load, body, size, say=print):
    """Everything for one garment: levels with one unfolding, pictures. Returns arrays for the file and (normal, shade)."""
    V, Q, R, T = base(kind, load); low = kind in ('trousers', 'jeans'); n = TRIS[kind]; hV, hT, hA = pc.finer(V, Q, dict(R=R), 1)
    if kind == 'shirt': m = (V[:, 1] > 96.5) | (np.abs(V[:, 0]) > 21); T = T[m[T].any(1)]
    v, t, A = bl.reduce(V, T, n[0], None, dict(R=R)); r = A['R']; c = r[t].mean(1); s, th, X = along(c); arm = np.zeros(len(t)) if low else pc.onarm(X, 1.5)
    f = (c[:, 2] > -.8) * 1; seg = bl.calm(t, f + 2 * (c[:, 0] > 0) if low else np.where(arm > 0, 2 + (c[:, 0] > 0), f)); side = None if low else np.where(np.abs(th) > 1.5, 1 + (th > 0), 0) * (seg > 1); uv, isl = bl.unfold(v, t, seg, side); say(kind, len(t), 'islands', isl.max() + 1)
    P = [dict(V=v, T=t, uv=uv, isl=isl, R=r, e=np.full(len(v), 9.), col=np.tile(WHITE, (len(v), 1)), at=v, part=np.zeros(len(v)))]; hi = [(hV, hT)]
    def add(q, part, col=WHITE, at=None): k = len(q['V']); d = dict(V=q['V'], T=q['T'], uv=q['uv'], isl=bl.islands(q['T'], q['uv']) * 0 + sum(p['isl'].max() + 1 for p in P), R=np.tile([0, -99., 0], (k, 1)), e=q.get('e', np.full(k, 9.)), col=np.tile(col, (k, 1)) if np.ndim(col) == 1 else col, at=q['V'] if at is None else at, part=np.full(k, float(part))); P.append(d); hi.append((q['V'], q['T']))
    def dots(b, col, part): V2, T2, k = b; add(dict(V=V2, T=T2, uv=np.zeros((len(T2), 3, 2)) + np.array([[0, 0], [.01, 0], [0, .01]])), part, np.array(col) * np.column_stack([k, k, k, 1 + 0 * k]))
    neck = lambda q: np.minimum(q['V'], [99, 146.5, 99]); tri = (V, T)
    if kind == 'shirt': q = collar('shirt', tri); add(q, 1, at=neck(q)); dots(buttons(V, T, np.arange(103, 141, 8.2)), PEARL, 3)
    if kind == 'over': q = collar('over', tri); add(q, 1, at=neck(q)); dots(buttons(V, T, np.arange(86, 138, 9.5), -6.2, .7, .2), HORN, 3)
    if kind == 'tee': add(neckband(V, T), 1); q = collar('polo', tri); add(q, 2, at=neck(q)); dots(buttons(V, T, (133.5, 138.)), PEARL, 4)
    if kind in ('kurta', 'kandura'): q = collar('band', tri); add(q, 1, at=neck(q)); dots(buttons(V, T, np.arange(116, 146, 7.5) if kind == 'kurta' else np.arange(112, 146, 8.), r=.45), PEARL, 3)
    if kind == 'blazer': v2, t2 = pc.lapel(V, T); v2 = outside_of(v2, t2, tri, .3); u2, i2 = bl.unfold(v2, t2, (bl.normals(v2, t2)[t2].mean(1)[:, 2] > 0) * 1); add(dict(V=v2, T=t2, uv=u2), 1, at=neck(dict(V=v2))); P[-1]['isl'] = i2 + P[-1]['isl']; dots(buttons(V, T, (108.6,), -.9, 1.0, .25), HORN, 3)
    if low:
        a = np.linspace(-np.pi, np.pi, 57); sg = lambda q: np.sign(q) * np.abs(q) ** (2 / 2.3); X2, Z2 = sg(np.sin(a)) * 16.9, sg(np.cos(a)) * 12.75; add(grid(np.stack([np.column_stack([X2 * k, np.full(57, y), Z2 * k - .75]) for y, k in ((100.5, .99), (100.42, 1.012), (98.9, 1.018), (97.3, 1.016), (97.2, .995))]), .1), 1, HIDE)
        b = [(-2.2, 1.9), (2.0, 1.9), (2.0, -1.9), (-2.2, -1.9)]; ring = [];  # frame of the buckle and its pin
        for o, z in ((1., 12.42), (1., 12.70), (.72, 12.72), (.72, 12.45)): ring.append(np.array([[x * o - (.0), 98.85 + y * o, z] for x, y in b + b[:1]]))
        G = np.stack(ring + ring[:1]); add(grid(G, .02), 1, STEEL); add(grid(np.array([[[-2.0, 99.05, 12.6], [1.6, 99.05, 12.86]], [[-2.0, 98.65, 12.6], [1.6, 98.65, 12.86]]]), .12), 1, STEEL)
        for x in (-13.6, -7.4, 7.4, 13.6, 0): z = -.75 + (1 if x else -1) * 12.75 * (1 - (abs(x) / 16.9) ** 2.3) ** (1 / 2.3) * (1.03 if x else 1.045); o = np.array([x, 0, z + .75]); o /= np.linalg.norm(o); w = np.cross([0, 1, 0], o); add(grid(np.array([[np.array([x, y, z]) + o * k + w * u for u in (-.45, .45)] for y, k in ((101.2, -.1), (101.0, .28), (98.9, .34), (96.9, .28), (96.6, -.1))]), .12), 1, at=None)
    J = {k: np.concatenate([p[k] for p in P]) for k in ('V', 'R', 'e', 'col', 'at', 'part', 'uv', 'isl')}; off = np.cumsum([0] + [len(p['V']) for p in P]); J['T'] = np.vstack([p['T'] + o for p, o in zip(P, off)]); small = np.array([J['part'][J['T'][J['isl'] == k][0, 0]] >= 3 or (low and J['part'][J['T'][J['isl'] == k][0, 0]] == 1) for k in range(J['isl'].max() + 1)]); uv, texel = bl.pack(J['uv'], J['isl'], np.where(small, .35, 1.), size, 16); say('  texels per cm', round(texel, 1))
    # pictures
    h, o = [], 0; HV = np.vstack([q for q, _ in hi]); HT = np.vstack([t2 + b for (_, t2), b in zip(hi, np.cumsum([0] + [len(q) for q, _ in hi]))]); b = bl.bake((HV, HT), (J['V'], J['T']), uv, size, .9, True, 24, 5., [body] if not low else [], 16); say('  baked')
    y, x, (p, e), tr = bl.places(J['T'], uv, size, (J['R'], J['e'][:, None]), 12); e = e[:, 0]; cut = p[:, 1] > -50; d = np.zeros(len(y), np.float32); trim = pc.trim_legs if low else pc.trim
    for i in range(0, len(y), 1 << 20): j = slice(i, i + (1 << 20)); q = np.nonzero(cut[j])[0] + i; d[q] = trim(kind, p[q])
    rib = J['part'][J['T'][tr][:, 0]]; d += np.where(~cut & (rib < 3) & (e < 8), stitches(e - .55, (x + y) / texel) + groove(e - .06, .08, .05), 0) if kind != 'tee' else np.where(rib == 1, .045 * np.sin(x / texel * 2 * np.pi / .24), 0) + np.where(rib == 2, stitches(e - .5, (x + y) / texel), 0)
    H = np.zeros((size, size), np.float32); H[y, x] = d; nrm = pp.relief(b[..., :3], H, np.full((size, size), 1 / texel, np.float32)); nrm[-12:, -12:] = (.5, .5, 1)
    ao = b[..., 3]; seam = np.zeros((size, size), np.float32); seam[y, x] = np.clip(-d / .14, 0, 1); from scipy.ndimage import gaussian_filter; sh = np.clip(.45 + .55 * ao, 0, 1) * (1 - .30 * seam) * (1 - .16 * gaussian_filter(seam, .12 * texel)); wear = np.zeros((size, size), np.float32)
    if low: q = p; zone = np.exp(-((q[:, 1] - 74) / 14) ** 2) * smooth(1, 6, q[:, 2]) + .8 * np.exp(-((q[:, 1] - 50) / 7) ** 2) * smooth(1, 5, q[:, 2]) + .7 * np.exp(-((q[:, 1] - 86) / 8) ** 2) * smooth(-2, -8, q[:, 2]) + .6 * smooth(.5, 0, np.abs(q[:, 1] - 6.4)); n1 = fbm(q, .45, 3); wear[y, x] = np.clip(.18 + .62 * zone * (1 + .35 * n1) + .10 * n1, 0, 1) + .35 * np.clip(d / .12, 0, 1)
    else: n1 = fbm(p, .35, 3); wear[y, x] = np.clip(.3 + .1 * n1, 0, 1)
    shade = np.dstack([sh, np.clip(wear, 0, 1), np.full_like(sh, .5)])
    # levels
    out = {}; W = np.where(J['part'] > 0, .5, .12); L = [(J['V'], J['T'], uv, {k: J[k] for k in ('col', 'at', 'part')})]
    for q in n[1:]: keep = J['part'][J['T'][:, 0]] < (3 if q > n[3] else 2 + (kind != 'tee')); T3 = J['T'][keep]; u = np.unique(T3); i = np.zeros(len(J['V']), int); i[u] = np.arange(len(u)); L.append(bl.lower(J['V'][u], i[T3], uv[keep], min(q, len(T3)), W[u], {k: J[k][u] for k in ('col', 'at', 'part')}))
    for l, (v, t, u, a) in enumerate(L):
        nv = bl.normals(v, t); sky = bl.ao_verts(v, t, nv, [body] if not low else [], 32, 7.); a = {k: (q[:, None] if q.ndim == 1 else q) for k, q in a.items()}
        if l < 2: w = np.unique(np.round(v, 3), axis=0, return_index=True, return_inverse=True); b0 = a['part'][t[:, 0], 0] == 0; p2, src, f = pc.lips(v, t[b0], nv); f = np.where(f < len(v), f, f); v, nv, sky = np.vstack([v, p2]), np.vstack([nv, nv[src]]), np.r_[sky, sky[src] * .5]; a = {k: np.vstack([q, q[src]]) for k, q in a.items()}; first = np.zeros((len(v), 2)); first[t.ravel()] = u.reshape(-1, 2); first[len(v) - len(src):] = first[src]; t = np.vstack([t, f]); u = np.concatenate([u, first[f]])
        k = np.column_stack([t.ravel(), np.round(u.reshape(-1, 2) * 65536).astype(np.int64)]); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); o = t.ravel()[i]; out.update({f'V{l}': v[o], f'T{l}': inv.reshape(-1, 3), f'uv{l}': u.reshape(-1, 2)[i], f'N{l}': nv[o], f'ao{l}': sky[o], f'col{l}': a['col'][o], f'at{l}': a['at'][o], f'part{l}': a['part'][o, 0]}); say('  level', l, len(t))
    return dict(cm=size / texel, **out), nrm, shade


# ---- threads ----------------------------------------------------------------------------------------------------
def weave(kind, size=1024):
    """Small picture of the threads that repeats. Returns shade, share of white yarn (denim) and height."""
    r = np.random.default_rng(4); Y, X = np.mgrid[0:size, 0:size].astype(np.float32) / size; n = dict(poplin=(40, 34), denim=(45, 30), twill=(36, 36), jersey=(22, 30), grain=(1, 1))[kind]
    from scipy.ndimage import gaussian_filter
    tile = lambda s, seed: (lambda q: q / q.std())(gaussian_filter(np.random.default_rng(seed).normal(size=(size, size)).astype(np.float32), s, mode='wrap'))
    if kind == 'grain':  # leather: cells with soft edges
        from scipy.spatial import cKDTree
        p = r.random((900, 2)); q = np.vstack([p + [a, b] for a in (-1, 0, 1) for b in (-1, 0, 1)]); d, _ = cKDTree(q).query(np.column_stack([X.ravel(), Y.ravel()]), k=2); e = (d[:, 1] - d[:, 0]).reshape(size, size) * 30; h = smooth(0, .45, e) * .02 + .003 * tile(3, 1); return .42 + .10 * smooth(0, .3, e), 0 * h, h
    if kind == 'jersey':  # rows of stitches: columns of small V
        a, b = n; x, y = X * a, Y * b; f = x - np.floor(x); s = np.abs(f - .5) * 2; k = y + .9 * s; q = k - np.floor(k); h = np.sqrt(np.clip(1 - (2 * q - 1) ** 2, 0, 1)) * (1 - .55 * smooth(.70, 1., s)) * (1 - .5 * smooth(.22, 0, s)); fib = tile(1.1, 5) * .05; h = h + fib; return .30 + .24 * h, 0 * h, h * .030
    a, b = n; x, y = X * a, Y * b; i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; step = dict(poplin=2, denim=3, twill=4)[kind]
    over = ((i + j) % 2 == 0) if kind == 'poplin' else ((i - j) % 3 != 0) if kind == 'denim' else ((i + j) % 4 < 2); rw = 1 + .12 * r.normal(size=a)[i % a]; rf = 1 + .12 * r.normal(size=b)[j % b]; wa = np.sqrt(np.clip(1 - ((u - .5) / .52) ** 2, 0, 1)); we = np.sqrt(np.clip(1 - ((v - .5) / .52) ** 2, 0, 1)); hw = wa * (.55 + .45 * np.cos((v - .5) * 2.2)) * rw; hf = we * (.55 + .45 * np.cos((u - .5) * 2.2)) * rf; top = np.where(over, hw, hf); low = np.where(over, hf, hw) - .45; h = np.maximum(top, low); white = np.where(over & (top > low), 0., 1.); tw = np.where(over, np.sin((v * 1.5 + u) * 12.6), np.sin((u * 1.5 + v) * 12.6)) * .05; h = h + tw + .04 * tile(1.0, 6); slub = 1 + .045 * np.where(over, r.normal(size=(a,))[i % a], r.normal(size=(b,))[j % b]) + .03 * tile(6, 7)
    return np.clip((.28 + .26 * np.clip(h, 0, 1.2)) * slub, 0, 1), white * np.clip(h, 0, 1), h * .022


def weave_pictures(kind, size=1024):
    s, w, h = weave(kind, size); cm = 1 / dict(poplin=.42, jersey=.36, denim=.30, twill=.36, grain=.30)[kind] / size; f = np.dstack([np.full((size, size, 2), .5, np.float32), np.ones((size, size), np.float32)]); return np.dstack([s] * 3), w, pp.relief(f, h.astype(np.float32), cm)
