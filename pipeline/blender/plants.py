"""Step 2: plants as leaf cards, and the pictures of whole trees that the game shows far away.

  python pipeline/blender/plants.py <outDir> [--no-pictures] [--preview]

Reads leaf_color.png and leaf_data.png from <outDir>. Writes plants.glb with <id>_near, <id>_mid and, for low plants, <id>_far,
and tree_color.png and tree_data.png: two views of each tree. Vertex colour carries sway, occlusion and leaf (1) or bark (0).
Metres, x forward, y left, z up, origin on the ground.
"""
from kit import *

TREES = ['datePalm', 'washingtonia', 'ghaf', 'neem', 'umbrella', 'oldGhaf', 'tallTree', 'youngTree']
# Side length in metres of the square picture of each tree. streetMat.ts holds the same numbers.
PICTURE = {'datePalm': 9.6, 'washingtonia': 9.0, 'ghaf': 8.4, 'neem': 8.0, 'umbrella': 8.4, 'oldGhaf': 9.2, 'tallTree': 8.6, 'youngTree': 5.4}


def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


class Plant:
    def __init__(s, seed): s.v, s.n, s.u, s.c, s.t, s.k = [], [], [], [], [], 0; s.r = np.random.default_rng(seed)

    def grid(s, P, N, U, C):
        """A bent sheet: P has shape rows, columns, 3."""
        a, b = P.shape[:2]; i = (np.arange(a - 1)[:, None] * b + np.arange(b - 1)).ravel() + s.k; s.v.append(P.reshape(-1, 3)); s.n.append(unit(N).reshape(-1, 3)); s.u.append(U.reshape(-1, 2)); s.c.append(np.broadcast_to(C, (a, b, 3)).reshape(-1, 3)); s.t.append(np.stack([np.stack([i, i + 1, i + b], 1), np.stack([i + 1, i + b + 1, i + b], 1)], 1).reshape(-1, 3)); s.k += a * b

    def uv(s, cell, x, y, m=3):
        """x, y from 0 to 1 inside the cell, y up. The answer counts from the top left, as glTF does."""
        cx, cy, w, h = CELLS[cell]; return np.stack([(cx + m + x * (w - 2 * m)) / ATLAS, (cy + h - m - y * (h - 2 * m)) / ATLAS], -1)

    def trunk(s, pts, radii, cell, sides=10, wrap=1, metres=1.6, ao=1.0, dark=0.0, flip=1):
        """A bark tube. wrap pictures go round, one picture covers `metres` of height."""
        pts = np.asarray(pts, float); T = unit(np.gradient(pts, axis=0)); ref = np.array([1.0, 0, 0]); X = unit(ref - T * (T @ ref)[:, None]); Y = np.cross(T, X); a = np.linspace(0, 2 * pi, sides + 1); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]) / metres
        # The picture repeats in height, so a new row starts wherever it ends.
        rows = [(pts[0], X[0], Y[0], radii[0], 0.0, 0.0)]; out = [];
        for i in range(1, len(pts)):
            l0, l1 = L[i - 1], L[i]; cut = [c for c in range(int(math.floor(l0)) + 1, int(math.ceil(l1)))]
            for c in cut:
                f = (c - l0) / (l1 - l0); q = tuple(p0 + (p1 - p0) * f for p0, p1 in ((pts[i - 1], pts[i]), (X[i - 1], X[i]), (Y[i - 1], Y[i]), (radii[i - 1], radii[i]))); rows.append((*q, 1.0, c)); out.append(rows); rows = [(*q, 0.0, c)]
            rows.append((pts[i], X[i], Y[i], radii[i], l1 - math.floor(l1) if l1 != math.floor(l1) or l1 == 0 else 1.0, l1))
        out.append(rows); H = max(pts[:, 2].max(), 0.1)
        for rows in out:
            if len(rows) < 2: continue
            dirs = [np.cos(a)[:, None] * q[1] + np.sin(a)[:, None] * q[2] for q in rows]; P = np.stack([q[0] + d * q[3] for q, d in zip(rows, dirs)]); per = max(1, sides // wrap); ux = np.arange(sides + 1) / sides * wrap
            for w in range(wrap):  # one strip per picture round the trunk
                j0, j1 = w * sides // wrap, (w + 1) * sides // wrap; sl = slice(j0, j1 + 1); U = np.stack([s.uv(cell, np.linspace(0, 1, j1 - j0 + 1), np.full(j1 - j0 + 1, q[4]), 1) for q in rows]); s.grid(P[:, sl], np.stack(dirs)[:, sl], U, np.array([0, ao, 0]) - dark * np.stack([np.full((j1 - j0 + 1, 3), [0, q[5] / L[-1], 0]) for q in rows]))

    def leaf(s, cell, base, direction, up, length, width, droop, seg, vee, centre, bend=0.6, ao=(0.55, 1), sway=(0.1, 1), y=(0, 1), cols=2, twist=0.0, x=(0, 1)):
        """A long card that starts at base and bends towards the ground by droop radians. vee lifts both edges."""
        d = unit(direction); up = unit(np.asarray(up, float) - d * np.dot(up, d)); side = np.cross(d, up); pos = np.array(base, float); rows, nor, el = [], [], math.asin(np.clip(d[2], -1, 1)); hd = unit(np.array([d[0], d[1], 0]) + 1e-6); t = np.linspace(0, 1, seg + 1); step = length / seg
        for i, u in enumerate(t):
            e = max(-1.5, el - droop * u ** 1.25); dd = hd * math.cos(e) + np.array([0, 0, math.sin(e)]); sd = unit(np.cross(dd, [0, 0, 1])) if abs(dd[2]) < 0.995 else side; uu = np.cross(sd, dd); tw = twist * u; sd, uu = sd * math.cos(tw) + uu * math.sin(tw), uu * math.cos(tw) - sd * math.sin(tw)
            if i: pos = pos + dd * step
            x_ = np.linspace(-1, 1, cols + 1); v = vee * (1 - 0.75 * u); rows.append(pos + np.outer(x_ * width / 2 * math.cos(v), sd) + np.outer(np.abs(x_) * width / 2 * math.sin(v), uu)); nor.append(np.outer(np.ones(cols + 1), uu) - np.outer(x_ * math.sin(v) * 0.8, sd))
        P = np.stack(rows); N = unit(np.stack(nor)); O = unit(P - np.asarray(centre)); N = np.where((N * O).sum(-1, keepdims=True) < -0.2, -N, N); U = np.stack([s.uv(cell, x[0] + (x[1] - x[0]) * np.linspace(0, 1, cols + 1), np.full(cols + 1, y[0] + (y[1] - y[0]) * u)) for u in t]); f = lambda q: q[0] + (q[1] - q[0]) * t
        s.grid(P, N * (1 - bend) + O * bend, U, np.stack([np.broadcast_to(np.stack([f(sway), f(ao), np.ones(seg + 1)], 1)[:, None], (seg + 1, cols + 1, 3))])[0])

    def card(s, cell, c, outward, size, centre, ao, sway=0.7, seg=2, bulge=0.18, spin=0.5, bend=0.8, x=(0, 1), y=(0, 1), lie=0.75, rise=(0.2, 0.9)):
        """A leafy twig on the crown. The picture grows outwards, and the sheet leans so that it is seen from most sides. rise: how much twigs point up, below 0 they hang."""
        o = unit(outward); r = s.r; side = unit(np.cross(o, [0, 0, 1]) + r.normal(0, 0.25, 3)); up = unit(o * (1 - lie * r.uniform(0.3, 1)) + np.array([0, 0, 1]) * r.uniform(*rise) + r.normal(0, spin, 3) * 0.6); up = unit(up); side = unit(np.cross(up, unit(o + r.normal(0, spin, 3)))); nrm = np.cross(side, up); nrm = nrm if np.dot(nrm, o) > 0 else -nrm
        g = np.linspace(0, 1, seg + 1); P = np.stack([[c + side * (a - 0.5) * size + up * (b - 0.35) * size - nrm * bulge * size * ((2 * a - 1) ** 2 + (1.6 * b - 0.6) ** 2) for a in g] for b in g]); O = unit(P - centre); U = np.stack([s.uv(cell, x[0] + (x[1] - x[0]) * g, np.full(seg + 1, y[0] + (y[1] - y[0]) * b)) for b in g]); d = np.linalg.norm(P - centre, axis=-1); s.grid(P, O * bend + nrm * (1 - bend), U, np.stack([np.full(d.shape, sway), np.clip(ao * (0.8 + 0.25 * (d / (d.max() + 1e-6))), 0, 1), np.ones(d.shape)], -1))

    def object(s, name):
        v, n, u, c, t = (np.concatenate(q) for q in (s.v, s.n, s.u, s.c, s.t)); me = new_mesh(name, v, t); me.shade_smooth(); me.normals_split_custom_set_from_vertices(unit(n).tolist()); l = me.uv_layers.new(name='UVMap'); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); q = u[li].astype(np.float32); q[:, 1] = 1 - q[:, 1]; l.data.foreach_set('uv', q.ravel())
        me.attributes.new('_COL', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1))], 1).astype(np.float32).ravel()); me.attributes.new('nrm', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', unit(n).astype(np.float32).ravel()); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob


GOLD = 2.399963


def date_palm(lod):
    s = Plant(3); r = s.r; H = 5.4; lean = np.array([0.16, 0.05, 0]); z = np.array([0, 0.25, 0.8, 2, 3.4, 4.6, H]); pts = np.stack([lean[0] * (z / H) ** 1.6, lean[1] * z / H, z], 1); top = pts[-1] + [0, 0, 0.35]; near = lod == 'near'
    s.trunk(pts if near else pts[[0, 3, 6]], np.array([0.36, 0.29, 0.25, 0.235, 0.235, 0.25, 0.29]) if near else np.array([0.32, 0.24, 0.28]), 'date_bark', 12 if near else 6, 2 if near else 1, 1.9)
    s.trunk([pts[-1], pts[-1] + [0, 0, 0.35], pts[-1] + [0, 0, 0.75]], [0.29, 0.34, 0.12], 'date_bark', 10 if near else 5, 1, 1.9, 0.6)
    n = 64 if near else 30
    for i in range(n):
        u = (i + 0.5) / n; az = i * GOLD + r.uniform(-0.15, 0.15); el = math.radians(86 - 108 * u ** 1.05 + r.uniform(-6, 6)); L = (2.7 + 1.15 * math.sin(pi * min(1, u * 1.15 + 0.1))) * r.uniform(0.92, 1.08); d = np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)])
        s.leaf('frond', top + d * 0.14 + [0, 0, 0.22 - 0.35 * u], d, [0, 0, 1], L, L * 0.27 * (1 if near else 1.45), r.uniform(0.85, 1.25) + 0.25 * (u < 0.5) - 0.35 * (u > 0.8), 7 if near else 4, 0.62 - 0.2 * u, top + [0, 0, -0.5], 0.55, (0.42 + 0.25 * (1 - u), 1 - 0.25 * u), (0.05, 1), twist=r.uniform(-0.5, 0.5))
    for i in range(22 if near else 8):  # dead fronds hang under the crown
        az = i * GOLD * 1.7 + 1; el = math.radians(r.uniform(-62, -25)); d = np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)]); L = r.uniform(1.5, 2.5); s.leaf('dry_frond', pts[-1] + d * 0.2 + [0, 0, r.uniform(-0.15, 0.2)], d, [0, 0, 1], L, L * 0.26 * (1 if near else 1.5), r.uniform(0.7, 1.2), 4 if near else 2, 0.4, top, 0.5, (0.4, 0.75), (0.02, 0.6))
    if near:
        for i in range(46):  # cut leaf bases
            az = i * GOLD; zz = H - 1.1 + 1.25 * i / 46; c = np.array([lean[0], lean[1], zz]); d = np.array([math.cos(az), math.sin(az), 0.0]); L = r.uniform(0.22, 0.4); s.leaf('date_bark', c + d * 0.2, d + [0, 0, 0.9], [0, 0, 1], L, 0.13, 0.0, 1, 0.5, c - [0, 0, 0.3], 0.4, (0.45, 0.85), (0, 0), (0.02, 0.09), x=(0.05, 0.3))
    for i in range(7 if near else 3):  # fruit
        az = i * GOLD * 2.1 + 0.6; d = np.array([math.cos(az), math.sin(az), 0]); c = pts[-1] + d * 0.62 + [0, 0, -0.42 + r.uniform(-0.12, 0.12)]
        for q in range(2 if near else 1): sd = np.array([-d[1], d[0], 0]) * math.cos(q * 1.57) + d * math.sin(q * 1.57); g = np.linspace(0, 1, 2); P = np.stack([[c + sd * (a - 0.5) * 0.62 + np.array([0, 0, (b - 0.5) * 0.75]) for a in g] for b in g]); s.grid(P, np.broadcast_to(d + [0, 0, 0.4], P.shape), np.stack([s.uv('dates', g, np.full(2, b)) for b in g]), [0.12, 0.85, 0.35])
    return s


def washingtonia(lod):
    s = Plant(5); r = s.r; H = 6.1; near = lod == 'near'; z = np.array([0, 0.2, 0.7, 2.5, 4.5, H]); pts = np.stack([0.10 * (z / H) ** 2, -0.12 * z / H, z], 1); top = pts[-1] + [0, 0, 0.15]
    s.trunk(pts if near else pts[[0, 2, 5]], np.array([0.42, 0.30, 0.235, 0.20, 0.18, 0.18]) if near else np.array([0.36, 0.23, 0.18]), 'fan_bark', 12 if near else 6, 1, 1.25)
    n = 46 if near else 24
    for i in range(n):
        u = (i + 0.5) / n; az = i * GOLD; el = math.radians(84 - 112 * u + r.uniform(-6, 6)); d = np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)]); L = r.uniform(1.75, 2.1) * (0.8 + 0.2 * min(1, u * 3)); s.leaf('fan', top + d * 0.12 + [0, 0, 0.35 - 0.45 * u], d, [0, 0, 1], L, L * (1.0 if near else 1.25), r.uniform(0.55, 0.95), 5 if near else 3, 0.42, top, 0.5, (0.42, 1 - 0.22 * u), (0.05, 1), cols=4 if near else 2, twist=r.uniform(-0.6, 0.6))
    for i in range(34 if near else 11):  # the brown skirt
        az = i * GOLD; k = i / (34 if near else 11); d = np.array([math.cos(az), math.sin(az), -1.5 - k]); L = r.uniform(1.1, 1.5); s.leaf('dry_fan', pts[-1] + np.array([math.cos(az), math.sin(az), 0]) * 0.17 + [0, 0, 0.15 - 0.75 * k], d, [0, 0, 1], L, L * (0.55 if near else 0.95), 0.3, 2 if near else 1, 0.3, top, 0.5, (0.4, 0.8), (0.02, 0.35), (1, 0.18))
    return s


def crown(s, lod, cell, lobes, stems, cards, size, rise=(0.2, 0.9), sway=0.8):
    """A tree with a full crown: a dark core of big cards that closes the view through it, then a shell of small twigs on uneven round lobes. The light comes in between the lobes, not through holes.
    lobes: x, y, z, radius, half height. stems: x, y, radius, height of the fork. cards: number on the near shape."""
    r = s.r; near = lod == 'near'; P = np.array([q[:3] for q in lobes], float); W = np.array([[q[3], q[3], q[4]] for q in lobes], float); w = W[:, 0] * (W[:, 0] + W[:, 2]); C = (P * w[:, None]).sum(0) / w.sum(); z0, z1 = (P[:, 2] - W[:, 2]).min(), (P[:, 2] + W[:, 2]).max()
    for a, (x0, y0, r0, zs) in enumerate(stems):
        d = np.array([x0, y0]); fork = np.array([x0 * 3.2, y0 * 3.2, zs]); s.trunk([[x0, y0, 0], [x0 * 1.2, y0 * 1.2, zs * 0.12], [x0 * 2.0 + 0.05, y0 * 2.0 - 0.03, zs * 0.55], fork], np.array([1.45, 1.05, 0.88, 0.78]) * r0, 'bark', 9 if near else 5, 1, 1.4, 0.85)
        near_by = np.argsort(np.linalg.norm(P - fork, axis=1) + 0.4 * ((np.arange(len(P)) + a) % len(stems) != 0) * 4)[:max(2, math.ceil(len(P) / len(stems)))]
        for i in near_by:
            e = fork + (P[i] - fork) * 0.9; m = (fork + e) / 2 + [0, 0, 0.12]; s.trunk([fork, m, e], [r0 * 0.6, r0 * 0.38, r0 * 0.14], 'bark', 6 if near else 3, 1, 1.4, 0.5)
            if near:
                for k in range(2): s.trunk([m + (e - m) * 0.4 * k, P[i] + np.clip(r.normal(0, 0.5, 3), -0.8, 0.8) * W[i]], [r0 * 0.2, r0 * 0.05], 'bark', 3, 1, 1.4, 0.45)
    n = cards if near else round(cards * 0.36); k = 1 if near else 1.62; at = np.repeat(np.arange(len(P)), np.maximum(3, np.round(n * w / w.sum()).astype(int))); inside = lambda p: np.linalg.norm((p - P) / W, axis=1).min()
    for j, i in enumerate(at):
        core = j % 5 == 0; best = None
        for _ in range(6):  # a twig belongs on the outside of the whole crown, not where two lobes meet
            o = unit(r.normal(0, 1, 3)); o = unit(o * [1, 1, 0.55 if o[2] < 0 else 1]); p = P[i] + o * W[i] * (r.uniform(0.25, 0.55) if core else r.uniform(0.80, 1.04)); q = inside(p)
            if best is None or q > best[1]: best = (p, q, o)
            if core or q > 0.78: break
        p, q, o = best; c = P[i] * 0.55 + C * 0.45 - [0, 0, W[i][2] * 0.35]; h = (p[2] - z0) / (z1 - z0); ao = 0.24 + 0.05 * h if core else 0.30 + 0.34 * np.clip((q - 0.45) / 0.55, 0, 1) + 0.22 * h + 0.16 * o[2]
        s.card(cell, p, unit((p - c) / [1, 1, 0.9]), size * r.uniform(0.78, 1.22) * k * (1.35 if core else 1), c, np.clip(ao, 0.2, 1), sway * (0.5 if core else 1), 2 if near and not core and j % 2 else 1, 0.17 if near and not core and j % 2 else 0.0, 0.5, 0.86, lie=0.6, rise=rise)
    return s


def ring(n, R, z, rr, hh, seed, off=0.0):
    """n lobes on a circle, each a little different."""
    r = np.random.default_rng(seed); return [(math.cos(a) * R * (1 + e), math.sin(a) * R * (1 + e), z + d, rr * (1 + g), hh * (1 + g)) for a, e, d, g in ((2 * pi * i / n + off + r.uniform(-0.25, 0.25), r.uniform(-0.12, 0.12), r.uniform(-0.28, 0.28), r.uniform(-0.14, 0.14)) for i in range(n))]


def neem(lod):
    """A round, thick crown on one short stem: the shade tree of the streets."""
    return crown(Plant(7), lod, 'neem', [(0.1, -0.05, 5.35, 1.45, 1.15), (0, 0, 4.2, 1.6, 1.2)] + ring(6, 1.45, 4.05, 1.22, 1.05, 71) + ring(3, 0.9, 5.2, 1.05, 0.95, 72, 0.6), [(0.03, 0.0, 0.14, 2.35)], 400, 0.98)
def ghaf(lod):
    """The tree of the country: two or three slim stems and a wide soft crown whose twigs hang at the rim."""
    return crown(Plant(9), lod, 'ghaf', [(0.15, 0.1, 4.75, 1.55, 0.95), (-0.1, 0, 3.9, 1.6, 0.95)] + ring(6, 1.75, 3.75, 1.28, 0.95, 91) + ring(4, 2.35, 3.0, 0.85, 0.70, 92, 0.4), [(0.09, 0.03, 0.115, 1.9), (-0.10, 0.06, 0.095, 2.1), (0.0, -0.12, 0.08, 1.8)], 430, 0.92, (-0.75, 0.55), 1.0)
def umbrella(lod):
    """An acacia of the plain: thin forked stems under one wide flat layer."""
    return crown(Plant(41), lod, 'ghaf', [(0.1, 0, 4.75, 1.5, 0.48)] + ring(5, 1.55, 4.62, 1.15, 0.44, 411) + ring(7, 2.55, 4.35, 0.92, 0.38, 412, 0.3), [(0.10, 0.03, 0.105, 2.3), (-0.09, -0.05, 0.095, 2.6)], 400, 0.80, (-0.25, 0.6), 0.9)
def old_ghaf(lod):
    """Old and wide, heavier to one side, with arms that nearly reach the ground."""
    return crown(Plant(43), lod, 'ghaf', [(0.35, 0.15, 4.75, 1.55, 1.0), (-0.3, 0.1, 3.8, 1.6, 1.0)] + ring(7, 2.0, 3.65, 1.25, 0.92, 431) + [(2.9, -0.5, 2.45, 0.95, 0.72), (-2.6, 1.0, 2.55, 0.95, 0.70), (0.3, 2.75, 2.75, 0.85, 0.62), (-1.2, -2.5, 2.6, 0.90, 0.65)], [(0.12, 0.05, 0.17, 1.5), (-0.14, 0.09, 0.13, 1.8), (0.02, -0.16, 0.11, 1.5)], 480, 0.95, (-0.8, 0.5), 1.0)
def tall_tree(lod):
    """Upright, lobes one above the other round a stem that shows only at the foot."""
    return crown(Plant(47), lod, 'neem', [(0.05, 0, 6.65, 0.95, 0.90), (0, 0.05, 5.4, 1.2, 1.0), (0, 0, 4.0, 1.3, 1.0)] + ring(4, 0.95, 5.0, 0.95, 0.85, 471) + ring(5, 1.15, 3.4, 1.0, 0.80, 472, 0.5), [(0.03, 0.02, 0.135, 1.9)], 400, 0.92)
def young_tree(lod):
    """Thin stem and a small closed crown, as in new rows beside a road."""
    return crown(Plant(53), lod, 'neem', [(0.02, 0, 3.55, 0.75, 0.70)] + ring(4, 0.55, 2.95, 0.68, 0.58, 531), [(0.02, 0.0, 0.055, 2.0)], 150, 0.70)


def dry_grass(lod):
    """A tuft: upright pictures of blades that cross each other. The game colours them dry."""
    s = Plant(61); r = s.r; n, k = {'near': (11, 1), 'mid': (6, 1.15), 'far': (3, 1.4)}[lod]
    for i in range(n):
        az = i * GOLD; el = math.radians(r.uniform(66, 88)); d = np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)]); b = np.array([math.cos(az), math.sin(az), 0]) * r.uniform(0, 0.34); L = r.uniform(0.42, 0.80)
        s.leaf('grass', b, d, [math.sin(az * 2.3), math.cos(az * 2.3), 0.1], L, L * 0.60 * k, r.uniform(0.1, 0.35), 2 if lod == 'near' else 1, 0, np.array([0, 0, -0.3]), 0.8, (0.6, 1), (0.02, 0.7), cols=1)
    return s


def scrub(lod):
    """A low desert shrub: fine dry twigs that spread from one foot, the ground shows through. A few small leaves near the tips."""
    s = Plant(63); r = s.r; n, k = {'near': (30, 1), 'mid': (13, 1.3), 'far': (5, 1.9)}[lod]
    for cx, cy, R, w in ((0, 0, 0.72, 1.0), (0.42, 0.26, 0.50, 0.55), (-0.30, 0.40, 0.44, 0.45)):
        for i in range(max(2, round(n * w))):
            a = i * GOLD + cx * 9; el = math.radians(r.uniform(18, 74)); d = np.array([math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)]); L = R * r.uniform(0.75, 1.2); f = np.array([cx, cy, 0.0]) + [d[0] * 0.05, d[1] * 0.05, 0]
            s.leaf('grass', f, d, [math.sin(a * 2.3), math.cos(a * 2.3), 0.4], L, L * 0.62 * k, r.uniform(-0.25, 0.3), 2 if lod == 'near' else 1, 0, np.array([cx, cy, -0.3]), 0.8, (0.5, 1), (0.02, 0.5), cols=1)
            if lod == 'near' and i % 2 == 0: s.trunk([f, f + d * L * 0.45 + [0, 0, 0.02], f + d * L * 0.86], [0.008, 0.005, 0.002], 'bark', 3, 1, 1.4, 0.9)
            if lod == 'near' and i % 5 == 0: s.card('ghaf', f + d * L * 0.85, d, 0.15 * r.uniform(0.7, 1.2) * k, np.array([cx, cy, -0.2]), 0.9, 0.45, 1, 0, 0.7, 0.75, lie=0.4)
    return s


def bush(seed, cell, R, H, n, size, lod, low=None):
    s = Plant(seed); r = s.r; near = lod == 'near'; n = n if near else max(5, n // 4 if lod == 'mid' else n // 13); k = {'near': 1, 'mid': 1.6, 'far': 2.3}[lod]
    for i in range(n):  # every fourth twig sits deep and dark, the rest make an uneven outside
        u = (i + 0.5) / n; a = i * GOLD; q = math.sqrt(1 - (u * 0.94) ** 2); o = np.array([math.cos(a) * q, math.sin(a) * q, u]); core = near and i % 4 == 1; w = 0.34 if core else r.uniform(0.62, 0.84); p = o * [R * w, R * w, H * w] + [0, 0, H * 0.10]; ce = cell if low is None or u > 0.25 and not core else low
        s.card(ce, p, o, size * r.uniform(0.75, 1.15) * k, np.array([0, 0, H * 0.05]), 0.34 if core else 0.42 + 0.34 * u + 0.24 * (w - 0.62) / 0.22, 0.45, 2 if near and not core else 1, 0.15 if near and not core else 0, 0.45, 0.8, lie=0.5)
    return s


def solid(s, L, W, H, cell, nx, ny, nz, round_=0.12, rough=0.025, base=0.0, m=1.2):
    """A clipped block with soft edges. The picture covers m metres and never runs out of its cell."""
    r = s.r; C = np.array([0, 0, H * 0.35])
    def face(f, a, b, na, nb):
        for i in range(max(1, math.ceil(a / m))):
            for j in range(max(1, math.ceil(b / m))):
                a0, a1 = i * m, min(a, (i + 1) * m); b0, b1 = j * m, min(b, (j + 1) * m); ka = max(1, round(na * (a1 - a0) / a)); kb = max(1, round(nb * (b1 - b0) / b)); A = np.linspace(a0, a1, ka + 1); B = np.linspace(b0, b1, kb + 1); P = np.stack([[f(x, y) for x in A] for y in B]); lim = np.array([L / 2 - round_, W / 2 - round_, H - round_]); q = np.clip(P, [-lim[0], -lim[1], 0], lim); d = P - q; N = unit(np.where(np.abs(d) < 1e-6, 0, d) + 1e-9); P = q + N * np.minimum(round_, np.linalg.norm(d, axis=-1, keepdims=True))
                P = P + N * (np.sin(P[..., :1] * 9.1 + P[..., 1:2] * 7.3) * np.sin(P[..., 2:] * 8.7 + P[..., :1] * 5.1)) * rough; N = unit(N + unit(P - C) * 0.35); s.grid(P, N, np.stack([s.uv(cell, (A - a0) / m, np.full(len(A), (y - b0) / m)) for y in B]), np.stack([np.zeros(P.shape[:2]), 0.5 + 0.5 * np.clip(P[..., 2] / H, 0, 1), np.full(P.shape[:2], 0.5)], -1))
    face(lambda x, y: np.array([x - L / 2, y - W / 2, H]), L, W, nx, ny)
    for sg in (1, -1): face(lambda x, y: np.array([(x - L / 2) * -sg, sg * W / 2, y + base]), L, H - base, nx, nz)
    for sg in (1, -1): face(lambda x, y: np.array([sg * L / 2, (x - W / 2) * sg, y + base]), W, H - base, ny, nz)


def hedge(lod):
    s = Plant(21); near = lod == 'near'; k = {'near': (14, 6, 6), 'mid': (4, 2, 2), 'far': (1, 1, 1)}[lod]; solid(s, 2.02, 0.86, 0.86, 'hedge', *k, round_=0.10 if lod != 'far' else 0.02, m=1.1)
    if near:
        for i in range(120):
            f = i % 4; r = s.r; x = r.uniform(-1, 1); y, z, o = ((r.uniform(-0.4, 0.4), 0.84, [0, 0, 1]), (0.41, r.uniform(0.15, 0.84), [0, 1, 0.3]), (r.uniform(-0.4, 0.4), 0.84, [0, 0, 1]), (-0.41, r.uniform(0.15, 0.84), [0, -1, 0.3]))[f]; s.card('neem', np.array([x, y, z]), o, r.uniform(0.16, 0.24), np.array([x * 0.8, 0, 0.3]), r.uniform(0.7, 1), 0.25, 1, 0, 0.5, 0.7, x=(0.25, 0.75), y=(0.4, 0.9))
    return s


def flowers(lod):
    s = Plant(23); near = lod == 'near'; k = {'near': (10, 5, 1), 'mid': (3, 2, 1), 'far': (1, 1, 1)}[lod]; solid(s, 2.02, 1.02, 0.15, 'bed', *k, round_=0.14 if lod != 'far' else 0.02, rough=0.05 if near else 0.02, m=1.02)
    for i in range(70 if near else 14 if lod == 'mid' else 0): r = s.r; s.card('petals', np.array([r.uniform(-0.97, 0.97), r.uniform(-0.48, 0.48), 0.12]), [r.normal(0, 0.3), r.normal(0, 0.3), 1], r.uniform(0.20, 0.28) * (1 if near else 1.6), np.array([0, 0, -0.4]), 0.95, 0.4, 1, 0, 0.35, 0.6, lie=0.1)
    return s


MAKE = {'datePalm': date_palm, 'washingtonia': washingtonia, 'ghaf': ghaf, 'neem': neem, 'bougainvillea': lambda l: bush(31, 'bougainvillea', 0.95, 1.5, 76, 0.80, l, 'neem'), 'hedge': hedge, 'shrub': lambda l: bush(33, 'shrub', 0.62, 0.95, 40, 0.62, l), 'flowers': flowers, 'scrub': scrub, 'dryGrass': dry_grass,
        'umbrella': umbrella, 'oldGhaf': old_ghaf, 'tallTree': tall_tree, 'youngTree': young_tree}


def leaf_material(out, kind):
    """Shows one plain quantity of the leaf cards. kind: color, normal or data. The leaf picture cuts the outline."""
    m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new
    def pic(f): i = N('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(out, f), check_existing=True); i.image.colorspace_settings.name = 'sRGB' if 'color' in f else 'Non-Color'; i.image.alpha_mode = 'CHANNEL_PACKED'; return i
    c, d = pic('leaf_color.png'), pic('leaf_data.png'); a = N('ShaderNodeAttribute'); a.attribute_name = '_COL'; sp = N('ShaderNodeSeparateColor'); L(a.outputs['Color'], sp.inputs[0]); ds = N('ShaderNodeSeparateColor'); L(d.outputs['Color'], ds.inputs[0])
    if kind == 'color': res = c.outputs['Color']
    elif kind == 'normal': g = N('ShaderNodeAttribute'); g.attribute_name = 'nrm'; tr = N('ShaderNodeVectorTransform'); tr.vector_type = 'NORMAL'; tr.convert_from = 'WORLD'; tr.convert_to = 'CAMERA'; L(g.outputs['Vector'], tr.inputs[0]); q = N('ShaderNodeVectorMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = (0.5, 0.5, -0.5); q.inputs[2].default_value = (0.5,) * 3; L(tr.outputs[0], q.inputs[0]); res = q.outputs[0]
    else: g = N('ShaderNodeCombineColor'); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L(ds.outputs[2], mu.inputs[0]); L(sp.outputs[2], mu.inputs[1]); L(mu.outputs[0], g.inputs[0]); oc = N('ShaderNodeMath'); oc.operation = 'MULTIPLY_ADD'; oc.inputs[1].default_value = 0.45; oc.inputs[2].default_value = 0.55; L(d.outputs['Alpha'], oc.inputs[0]); o2 = N('ShaderNodeMath'); o2.operation = 'MULTIPLY'; L(oc.outputs[0], o2.inputs[0]); L(sp.outputs[1], o2.inputs[1]); L(o2.outputs[0], g.inputs[1]); res = g.outputs[0]
    e = N('ShaderNodeEmission'); L(res, e.inputs[0]); tp = N('ShaderNodeBsdfTransparent'); mx = N('ShaderNodeMixShader'); th = N('ShaderNodeMath'); th.operation = 'GREATER_THAN'; th.inputs[1].default_value = 0.4; L(c.outputs['Alpha'], th.inputs[0]); L(th.outputs[0], mx.inputs[0]); L(tp.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); o = N('ShaderNodeOutputMaterial'); L(mx.outputs[0], o.inputs[0]); return m


def pictures(out, objs):
    from PIL import Image
    s = bpy.context.scene; s.cycles.transparent_max_bounces = 64; mats = {k: leaf_material(out, k) for k in ('color', 'normal', 'data')}; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; s.collection.objects.link(cam); s.camera = cam; Z = 512; col, dat = np.zeros((2 * Z, len(TREES) * Z, 4)), np.zeros((2 * Z, len(TREES) * Z, 4))
    for i, n in enumerate(TREES):
        for o in objs.values(): o.hide_render = True
        ob = objs[n + '_near']; ob.hide_render = False; q = PICTURE[n]; cam.data.ortho_scale = q
        for v in range(2):
            a = v * 1.9 + 0.4; tilt = 0.06; cam.location = (math.cos(a) * 40 * math.cos(tilt), math.sin(a) * 40 * math.cos(tilt), q / 2 - 0.12 + 40 * math.sin(tilt)); cam.rotation_euler = (pi / 2 - tilt, 0, a + pi / 2); R = {}
            for k, m in mats.items(): ob.data.materials.clear(); ob.data.materials.append(m); R[k] = shoot(os.path.join(out, 'pass.exr'), Z, Z, 24)
            A = R['color'][..., 3]; un = lambda x: bleed(x[..., :3] / np.maximum(x[..., 3:], 1e-3), A, 0.3); r = (slice(v * Z, (v + 1) * Z), slice(i * Z, (i + 1) * Z)); N = un(R['normal']) * 2 - 1; N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-6; D = un(R['data'])
            col[r] = np.concatenate([to_srgb(np.clip(un(R['color']), 0, 1)), A[..., None]], 2); dat[r] = np.stack([N[..., 0] * 0.5 + 0.5, N[..., 1] * 0.5 + 0.5, D[..., 0], D[..., 1]], 2); print(f'[plants] picture {n} {v}', flush=True)
        ob.data.materials.clear()
    b8 = lambda a: (a * 255 + 0.5).clip(0, 255).astype(np.uint8); Image.fromarray(b8(col)).save(os.path.join(out, 'tree_color.png')); Image.fromarray(b8(dat)).save(os.path.join(out, 'tree_data.png'))


def preview(out, objs):
    """One lit picture of every plant, to judge the shapes without the game."""
    s = bpy.context.scene; m = leaf_material(out, 'color'); t = m.node_tree; e = next(n for n in t.nodes if n.type == 'EMISSION'); src = e.inputs[0].links[0].from_socket; mx = next(n for n in t.nodes if n.type == 'MIX_SHADER'); d = t.nodes.new('ShaderNodeBsdfDiffuse'); tr = t.nodes.new('ShaderNodeBsdfTranslucent'); a = t.nodes.new('ShaderNodeMixShader'); a.inputs[0].default_value = 0.3; [t.links.new(src, n.inputs[0]) for n in (d, tr)]; t.links.new(d.outputs[0], a.inputs[1]); t.links.new(tr.outputs[0], a.inputs[2]); t.links.new(a.outputs[0], mx.inputs[2])
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4; sun.rotation_euler = (0.7, 0.3, 0.4); s.collection.objects.link(sun); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.45, 0.62, 0.9, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.7; g = bpy.data.objects.new('g', new_mesh('g', np.array([[-90, -90, 0], [90, -90, 0], [90, 90, 0], [-90, 90, 0.]]), np.array([[0, 1, 2], [0, 2, 3]]))); s.collection.objects.link(g)
    for j, lod in enumerate(('near', 'mid')):
        for i, (n, y) in enumerate((('umbrella', -21), ('oldGhaf', -12.5), ('ghaf', -4), ('neem', 3.5), ('tallTree', 9.5), ('youngTree', 14), ('datePalm', 19.5), ('washingtonia', 26), ('bougainvillea', -9), ('shrub', -6.5), ('hedge', -3), ('hedge', -0.98), ('bougainvillea', 2), ('scrub', 4.5), ('dryGrass', 6.5), ('flowers', 9))): o = objs[f'{n}_{lod}'].copy(); o.location = (-j * 11 - (0 if i < 8 else -9), y - 1.5, j * 8.4 - (0 if i < 8 or j == 0 else 60)); o.rotation_euler[2] = 0.3 if i < 8 else pi / 2; o.data.materials.clear(); o.data.materials.append(m); s.collection.objects.link(o)
    for o in objs.values(): o.hide_render = True
    cam = bpy.data.objects.new('pc', bpy.data.cameras.new('pc')); cam.data.lens = 30; cam.location = (32, 0, 6.5); cam.rotation_euler = (pi / 2 - 0.02, 0, pi / 2); s.collection.objects.link(cam); s.camera = cam; s.cycles.transparent_max_bounces = 48; s.cycles.max_bounces = 4
    from PIL import Image
    a = shoot(os.path.join(out, 'pass.exr'), 2000, 860, 16); sky = np.array([0.45, 0.62, 0.9]); Image.fromarray((to_srgb((a[..., :3] + sky * (1 - a[..., 3:])) * 0.9) * 255).astype(np.uint8)).save(os.path.join(out, 'preview.png'))


def main():
    out = sys.argv[1]; reset(); objs = {}
    for n, f in MAKE.items():
        for lod in ('near', 'mid') if n in TREES else ('near', 'mid', 'far'): o = f(lod).object(f'{n}_{lod}'); objs[o.name] = o; print(f'[plants] {o.name}: {len(o.data.polygons)} triangles', flush=True)
    if '--preview' in sys.argv: preview(out, objs); return
    if '--no-pictures' not in sys.argv: pictures(out, objs)
    for o in objs.values(): o.hide_render = False; o.data.attributes.remove(o.data.attributes['nrm'])
    os.makedirs(os.path.join(out, 'raw'), exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'raw/plants.glb'), export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True, export_attributes=True, export_vertex_color='NONE', export_all_vertex_colors=False, export_materials='NONE', export_apply=False, export_animations=False, export_cameras=False)


main()
