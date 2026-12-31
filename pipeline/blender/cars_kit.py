"""Car bodies built panel by panel.

A sheet is one smooth surface laid over a cage of feature lines. Each station has a section: straight or crowned pieces between the lines and a true round at every line. Panels are cut out of a sheet
with a gap, a rolled edge and a flange that turns inward, as pressed steel has it. Normals come from the sheet itself, so a cut never bends a reflection. Nothing here is reduced afterwards:
lower levels of detail take fewer stations and fewer points per round.
Game space: x forward, y up, z to the right, metres. Only the right half is modelled, `Car.sym` mirrors it.
"""
import json, math, os
import numpy as np
import shapely
from shapely.geometry import Polygon, MultiPolygon, box as rect, LineString, Point
from scipy.interpolate import CubicSpline

A = np.array


def lin(h):
    if not isinstance(h, int): return tuple(h)
    v = [((h >> s) & 255) / 255 for s in (16, 8, 0)]; return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v)


def st(c, r=.5, m=0., a=1.): return (*lin(c), r, m, a)


def cur(*pts):
    """Smooth curve through (u, value) points; two points or a number give a line."""
    if len(pts) == 1 and not isinstance(pts[0], (tuple, list)): return lambda u, v=float(pts[0]): v
    p = sorted(pts); x = A([q[0] for q in p], float); y = A([q[1] for q in p], float)
    if len(p) == 2: return lambda u: float(y[0] + (y[1] - y[0]) * (u - x[0]) / (x[1] - x[0]))
    c = CubicSpline(x, y, bc_type='natural'); d0, d1 = float(c(x[0], 1)), float(c(x[-1], 1))
    return lambda u: float(y[0] + d0 * (u - x[0]) if u < x[0] else y[-1] + d1 * (u - x[-1]) if u > x[-1] else c(u))


def fn(v): return v if callable(v) else (lambda u, v=v: v)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


class Line:
    """Feature line of a sheet: place a(u), b(u) in the section, radius of the round, crown of the piece that follows, points of the round and of that piece."""
    def __init__(s, a, b, r=0., crown=0., seg=2, arc=None): s.a, s.b, s.r, s.crown, s.seg, s.arc = fn(a), fn(b), fn(r), fn(crown), seg, arc


LEVEL = [0] # 0 car of the player, 1 traffic at arm's length, 2 near, 3 middle, 4 far
SHARE = (1., .5, .34, .2, .09)


class Sheet:
    def __init__(s, us, lines, place, q=0):
        """us: stations. place(u, a, b) gives the point in space."""
        s.us = A(sorted(us), float); s.lines, s.place, s.q = lines, place, q; s.n = [max(1, math.ceil(l.seg * SHARE[q] - .01)) for l in lines[:-1]]
        s.k = [0 if i in (0, len(lines) - 1) else max(1, (l.arc or 5) if q == 0 else 2 if q == 1 else 1) # levels below keep the exact normals, so a chamfer still looks round
        for i, l in enumerate(lines)]
        P = []; N = []; L = []
        for u in s.us:
            p, t = s.section(u); e = 1e-4; pa, pb = s.section(u - e)[0], s.section(u + e)[0]; tu = (pb - pa) / (2 * e); n = np.cross(tu, t); P.append(p); N.append(unit(n)); L.append(np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        s.P, s.N = A(P), A(N); s.L = A(L); mid = np.abs(s.P[:, 0, 2]) < 1e-6; s.N[mid, 0, 2] = 0; s.N[mid, 0] = unit(s.N[mid, 0]) if mid.any() else s.N[mid, 0] # no fold at the middle of the car
        s.v = s.L.mean(axis=0); s.v = np.maximum.accumulate(s.v + np.arange(len(s.v)) * 1e-6)
    def out(s, d):
        """Makes the normals look along d at the middle of the sheet."""
        i, j = len(s.us) // 2, s.P.shape[1] // 2
        if np.dot(s.N[i, j], d) < 0: s.N = -s.N
        return s
    def section(s, u):
        L = s.lines; Q = A([[l.a(u), l.b(u)] for l in L]); m = len(L); c = [L[i].crown(u) for i in range(m - 1)]; D = np.diff(Q, axis=0); ln = np.linalg.norm(D, axis=1); nn = np.c_[-D[:, 1], D[:, 0]] / np.maximum(ln, 1e-9)[:, None]
        f = lambda i, t: Q[i] + D[i] * t + nn[i] * c[i] * 4 * t * (1 - t); g = lambda i, t: D[i] + nn[i] * c[i] * 4 * (1 - 2 * t)
        lo, hi = [0.] * (m - 1), [1.] * (m - 1)
        for i in range(1, m - 1):
            r = L[i].r(u); a, b = unit(D[i - 1]), unit(D[i]); th = math.acos(max(-1, min(1, float(a @ b)))); d = max(r, 1e-5) * math.tan(min(th, 3.0) / 2); d = min(d, .47 * ln[i - 1], .47 * ln[i]); hi[i - 1] = 1 - d / max(ln[i - 1], 1e-9); lo[i] = d / max(ln[i], 1e-9)
        p2, t2 = [], []
        for i in range(m - 1):
            for j in range(s.n[i] + 1): t = lo[i] + (hi[i] - lo[i]) * j / s.n[i]; p2.append(f(i, t)); t2.append(unit(g(i, t)))
            if i + 1 < m - 1:
                p, ta = p2[-1], t2[-1]; t = lo[i + 1]; q, tb = f(i + 1, t), unit(g(i + 1, t)); al = math.acos(max(-1, min(1, float(ta @ tb)))); ch = np.linalg.norm(q - p); h = ch / max(2 * math.sin(al / 2), 1e-9) * 4 / 3 * math.tan(al / 4) if al > 1e-4 else ch / 3
                B = [p, p + ta * h, q - tb * h, q]; k = s.k[i + 1]
                for j in range(1, k): w = j / k; z = 1 - w; p2.append(B[0] * z ** 3 + B[1] * 3 * z * z * w + B[2] * 3 * z * w * w + B[3] * w ** 3); dv = (B[1] - B[0]) * z * z + (B[2] - B[1]) * 2 * z * w + (B[3] - B[2]) * w * w; t2.append(unit(dv) if np.linalg.norm(dv) > 1e-12 else ta)
        P = A([s.place(u, *q) for q in p2], float); e = 1e-4; T = A([(A(s.place(u, *(q + t * e)), float) - A(s.place(u, *(q - t * e)), float)) for q, t in zip(p2, t2)]); s.level(P, T); return P, unit(T)
    @staticmethod
    def level(P, T, w=.20):
        """Both halves of the car meet in one surface: what comes to the middle at a slant is rounded over the last w metres. Else the mirror image jumps in the middle of nose and tail."""
        for e, d in ((0, 1), (-1, -1)):
            if abs(P[e, 2]) > 1e-6 or not abs(T[e, 2]) > .5 * np.linalg.norm(T[e]): continue
            k = T[e, :2] / T[e, 2]; z = np.abs(P[::d, 2]); n = int(np.argmax(z >= w)) if (z >= w).any() else len(z); z = z[:n]
            if d > 0: P[:n, :2] += np.outer((w - z) ** 2 / (2 * w), k); T[:n, :2] -= np.outer((w - z) / w * T[:n, 2], k)
            else: j = np.arange(len(P) - 1, len(P) - 1 - n, -1); P[j, :2] += np.outer((w - z) ** 2 / (2 * w), k); T[j, :2] -= np.outer((w - z) / w * T[j, 2], k)
    def row(s, i, end=0.):
        """Path length of line i (0 its start, 1 its end when the line has a round)."""
        j = sum(s.n[:i]) + i + sum(max(0, k - 1) for k in s.k[1:i]); a = s.v[min(j - 1, len(s.v) - 1)] if i else 0.; b = s.v[min(j - 1 + s.k[i], len(s.v) - 1)] if 0 < i < len(s.lines) - 1 else (s.v[-1] if i else 0.); return a + (b - a) * end
    def at(s, u, v):
        """Point and normal at a place of the domain."""
        i = int(np.clip(np.searchsorted(s.us, u) - 1, 0, len(s.us) - 2)); j = int(np.clip(np.searchsorted(s.v, v) - 1, 0, len(s.v) - 2)); a = (u - s.us[i]) / (s.us[i + 1] - s.us[i]); b = (v - s.v[j]) / (s.v[j + 1] - s.v[j])
        w = ((1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b); f = lambda G: G[i, j] * w[0] + G[i + 1, j] * w[1] + G[i, j + 1] * w[2] + G[i + 1, j + 1] * w[3]; return f(s.P), unit(f(s.N))
    def find(s, u, axis, val, lo=0., hi=1e9):
        """Path length where the section at u has the coordinate `val` on an axis of space."""
        i = int(np.clip(np.searchsorted(s.us, u) - 1, 0, len(s.us) - 2)); a = (u - s.us[i]) / (s.us[i + 1] - s.us[i]); c = s.P[i, :, axis] * (1 - a) + s.P[i + 1, :, axis] * a; k = (s.v >= lo - 1e-9) & (s.v <= hi + 1e-9); x, y = c[k], s.v[k]
        if x[0] > x[-1]: x, y = x[::-1], y[::-1]
        return float(np.interp(val, x, y))


# meshes ------------------------------------------------------------------------------------------------------------------------------------------------
class Mesh:
    def __init__(s, P=None, N=None, F=None): s.P = A(P if P is not None else [], float).reshape(-1, 3); s.N = A(N if N is not None else [], float).reshape(-1, 3); s.F = A(F if F is not None else [], int).reshape(-1, 3)
    def __add__(s, o): return Mesh(np.r_[s.P, o.P], np.r_[s.N, o.N], np.r_[s.F, o.F + len(s.P)])
    def move(s, d): return Mesh(s.P + A(d, float), s.N, s.F)
    def rot(s, axis, deg, at=(0, 0, 0)):
        a = math.radians(deg); c, n = math.cos(a), math.sin(a); R = A({0: [[1, 0, 0], [0, c, -n], [0, n, c]], 1: [[c, 0, n], [0, 1, 0], [-n, 0, c]], 2: [[c, -n, 0], [n, c, 0], [0, 0, 1]]}[axis]); o = A(at, float); return Mesh((s.P - o) @ R.T + o, s.N @ R.T, s.F)
    def flipz(s): m = A([1, 1, -1.]); return Mesh(s.P * m, s.N * m, s.F[:, ::-1])
    def flip(s): return Mesh(s.P, -s.N, s.F[:, ::-1])
    def fix(s):
        """Triangle order that agrees with the normals."""
        if not len(s.F): return s
        a, b, c = (s.P[s.F[:, i]] for i in range(3)); n = np.cross(b - a, c - a); bad = (n * (s.N[s.F[:, 0]] + s.N[s.F[:, 1]] + s.N[s.F[:, 2]])).sum(1) < 0; s.F[bad] = s.F[bad][:, ::-1]; s.F = s.F[np.linalg.norm(n, axis=1) > 1e-11]; return s


def facet(P, F, deg=35, out=None):
    """Mesh with normals that are smooth across edges flatter than `deg`. F may hold triangles and quads."""
    P = A(P, float); T = []
    for f in F: T += [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)]
    T = A(T, int); key = {}; wd = np.zeros(len(P), int)
    for i, p in enumerate(np.round(P * 2e5).astype(int)): wd[i] = key.setdefault(tuple(p), i)
    a, b, c = (P[T[:, i]] for i in range(3)); n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1); ok = ar > 1e-13; T, n, ar = T[ok], n[ok], ar[ok]
    if out is not None and ((P[T].mean(axis=1) - A(out, float)) * n).sum() < 0: T = T[:, ::-1]; n = -n
    u = n / ar[:, None]; inc = {}
    for t, f in enumerate(T):
        for v in f: inc.setdefault(wd[v], []).append(t)
    cs = math.cos(math.radians(deg)); Q, N, G, seen = [], [], [], {}
    for t, f in enumerate(T):
        g = []
        for v in f:
            l = A(inc[wd[v]]); l = l[(u[l] @ u[t]) >= cs]; m = unit(n[l].sum(axis=0)); k = (wd[v], *np.round(m * 500).astype(int))
            if k not in seen: seen[k] = len(Q); Q.append(P[v]); N.append(m)
            g.append(seen[k])
        G.append(g)
    return Mesh(Q, N, G)


def tri2(poly):
    """Triangles of a flat polygon with its own points only."""
    return [list(g.exterior.coords)[:3] for g in getattr(shapely.constrained_delaunay_triangles(poly), 'geoms', [])]


def loft(rings, closed=True, caps=(True, True), deg=35):
    """Skin over rings with the same number of points."""
    R = A(rings, float); m, k = R.shape[:2]; P = R.reshape(-1, 3); F = []; mid = P.mean(axis=0)
    for i in range(m - 1):
        for j in range(k if closed else k - 1): a, b = i * k + j, i * k + (j + 1) % k; F.append((a, b, b + k, a + k))
    for e, on in ((0, caps[0]), (m - 1, caps[1])):
        if on and closed: c = len(P); P = np.r_[P, [R[e].mean(axis=0)]]; F += [((e * k + (j + 1) % k, e * k + j, c) if e == 0 else (e * k + j, e * k + (j + 1) % k, c)) for j in range(k)]
    return facet(P, F, deg, mid if closed else None)


def rrect(w, h, r, n=4):
    """Rounded rectangle around 0 as points."""
    r = min(r, w / 2 - 1e-5, h / 2 - 1e-5); o = []; n = n if LEVEL[0] == 0 else min(n, 2) if LEVEL[0] == 1 else 1
    if LEVEL[0] > 2: return [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)]
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1): a = math.radians(a0 + 90 * i / n); o.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return o


def rbox(l, h, w, r=.005, at=(0, 0, 0), n=2, axis=0):
    """Box with rounded edges: l along x, h along y, w along z."""
    if LEVEL[0] > 1: P = [(at[0] + x * l / 2, at[1] + y * h / 2, at[2] + z * w / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]; return outward(facet(P, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], 25, A(at, float)), at)
    n = min(n, 1) if LEVEL[0] else n
    d = [l, h, w]; L = d[axis]; o = [i for i in range(3) if i != axis]; r = min(r, min(d) / 2 - 1e-5); rings = []
    for s in (-1, 1):
        for i in range(n + 1):
            a = math.radians(90 * (i / n if s < 0 else 1 - i / n)); e = r * (1 - math.sin(a)); x = s * (L / 2 - r + r * math.cos(a)); q = rrect(d[o[0]] - 2 * e, d[o[1]] - 2 * e, max(r - e, 1e-4), n); g = np.zeros((len(q), 3)); g[:, axis] = x; g[:, o[0]] = [p[0] for p in q]; g[:, o[1]] = [p[1] for p in q]; rings.append(g + A(at, float))
    return loft(rings, deg=50 if n > 1 else 25)


def outward(m, c):
    """Turns a mesh so that it looks away from the point c."""
    a, b, d = (m.P[m.F[:, i]] for i in range(3)); n = np.cross(b - a, d - a); return m if (n * ((a + b + d) / 3 - A(c, float))).sum() > 0 else m.flip()


def lathe(prof, seg=32, axis=0, at=(0, 0, 0), deg=35, a0=0, a1=360, see=None):
    """Turned part: prof holds (radius, way along the axis). `see` is the point its faces look at."""
    big = max(r for r, _ in prof); full = abs(a1 - a0) >= 360; q = LEVEL[0]; least = ((0, 40, 26, 18, 14) if big > .2 else (0, 20, 14, 10, 8) if big > .045 else (0, 12, 8, 6, 6))[q] # a wheel cover with eight sides is no wheel cover
    if q: seg = max(6, round(seg * (1, .6, .4, .3, .3)[q]), round(least * min(1, abs(a1 - a0) / 360)))
    k = seg if full else seg + 1; o = [i for i in range(3) if i != axis]; R = []
    for r, x in prof:
        g = np.zeros((k, 3)); an = np.radians(a0 + (a1 - a0) * np.arange(k) / seg); g[:, axis] = x; g[:, o[0]] = max(r, 1e-5) * np.cos(an); g[:, o[1]] = max(r, 1e-5) * np.sin(an); R.append(g + A(at, float))
    m = loft(R, closed=full, caps=(False, False), deg=deg); return m if see is None else outward(m, see).flip()


def sweep(path, prof, up=None, closed=False, caps=True, deg=35, scale=None):
    """Section `prof` [(side, up)...] along a path. `up` is one vector or one per point."""
    P = A(path, float); n = len(P)
    if LEVEL[0] and n > 3 and scale is None: # fewer points where the path is nearly straight
        tol = (0, .0015, .006, .02, .06)[LEVEL[0]]; keep = {0, n - 1} | ({n // 3, 2 * n // 3} if closed else set())
        while True:
            K = sorted(keep); new = set()
            for a, b in zip(K, K[1:]):
                if b - a < 2: continue
                d = P[b] - P[a]; l = max(np.linalg.norm(d), 1e-9); e = np.linalg.norm(np.cross(P[a + 1:b] - P[a], d / l), axis=1); j = int(np.argmax(e))
                if e[j] > tol: new.add(a + 1 + j)
            if not new: break
            keep |= new
        K = sorted(keep); P = P[K]; n = len(P); up = A(up, float)[K] if up is not None and np.ndim(up) == 2 else up
    T = np.empty_like(P)
    for i in range(n): T[i] = unit(P[(i + 1) % n if closed else min(i + 1, n - 1)] - P[i]) * (closed or i < n - 1) + unit(P[i] - P[(i - 1) % n if closed else max(i - 1, 0)]) * (closed or i > 0)
    T = unit(T); U = np.tile(A((0, 1, 0) if up is None else up, float), (n, 1)) if up is None or np.ndim(up) == 1 else A(up, float); U = unit(U - T * (U * T).sum(1, keepdims=True)); S = np.cross(T, U); q = A(prof, float); R = []
    for i in range(n):
        k = 1 / max(.5, float(unit(P[(i + 1) % n] - P[i]) @ T[i])) if closed or 0 < i < n - 1 else 1. # keeps the width in bends
        sc = scale(i / (n - 1)) if scale else 1.; R.append(P[i] + S[i] * q[:, :1] * sc * k + U[i] * q[:, 1:] * sc)
    if closed: R.append(R[0])
    m = loft(R, caps=(caps and not closed,) * 2, deg=deg); C = A([r.mean(axis=0) for r in R]); a, b, d = (m.P[m.F[:, i]] for i in range(3)); w = np.cross(b - a, d - a); c = (a + b + d) / 3; j = np.argmin(((c[:, None] - C[None]) ** 2).sum(2), axis=1); return m if (w * (c - C[j])).sum() > 0 else m.flip()


def tube(path, r, k=8, closed=False, up=None, caps=True):
    if up is None: d = A(path[-1], float) - A(path[0], float); up = (0, 1, 0) if abs(unit(d)[1]) < .8 else (1, 0, 0)
    return sweep(path, [(r * math.cos(2 * math.pi * i / k), r * math.sin(2 * math.pi * i / k)) for i in range(k)], up, closed, caps, deg=60 if k > 5 else 80)


def slab(poly, place, depth, bevel=.002, back=False, steps=2):
    """Plate with a rounded front edge. poly is flat (shapely), place(a, b, h) puts a point at height h over the base."""
    P, F = [], []; g = poly if isinstance(poly, Polygon) else max(poly.geoms, key=lambda q: q.area); g = shapely.geometry.polygon.orient(g)
    for r, s in [(g.exterior, 1)] + [(i, 1) for i in g.interiors]: # holes run clockwise, so the same formula points into the plate
        q = A(r.coords)[:-1]; d = unit(np.roll(q, -1, 0) - q); e = unit(q - np.roll(q, 1, 0)); no = unit(np.c_[(d + e)[:, 1], -(d + e)[:, 0]]); k = 1 / np.maximum(.35, (no * np.c_[d[:, 1], -d[:, 0]]).sum(1)); m = len(q); base = len(P)
        rings = [(0, 0.)] + ([(bevel * (1 - math.cos(math.radians(90 * i / steps))), depth - bevel + bevel * math.sin(math.radians(90 * i / steps))) for i in range(steps + 1)] if bevel else [(0, depth)])
        for ins, h in rings: P += [place(*(p - n_ * k_ * ins), h) for p, n_, k_ in zip(q, no, k)]
        for a in range(len(rings) - 1): F += [(base + a * m + j, base + a * m + (j + 1) % m, base + (a + 1) * m + (j + 1) % m, base + (a + 1) * m + j) for j in range(m)]
    idx = {}
    def pt(p, h):
        k = (round(p[0], 6), round(p[1], 6), h)
        if k not in idx: idx[k] = len(P); P.append(place(p[0], p[1], h))
        return idx[k]
    for t in tri2(g.buffer(-bevel, join_style='mitre') if bevel else g): F.append(tuple(pt(p, depth) for p in (t if Polygon(t).exterior.is_ccw else t[::-1])))
    if back:
        for t in tri2(g): F.append(tuple(pt(p, 0.) for p in (t[::-1] if Polygon(t).exterior.is_ccw else t)))
    m = facet(P, F, 40); o = A(place(0, 0, 1.)) - A(place(0, 0, 0.)); a, b, d = (m.P[m.F[:, i]] for i in range(3)); w = np.cross(b - a, d - a); big = np.abs(unit(w) @ unit(o)) > .95; return m if (w[big] @ o).sum() > 0 else m.flip()


# panels ------------------------------------------------------------------------------------------------------------------------------------------------
def soft(pts, r=.02, res=3):
    """Polygon with rounded corners. A point may carry a radius of its own as third value."""
    P = [tuple(map(float, p[:2])) for p in pts]; o = []; n = len(P)
    for i, p in enumerate(P):
        rr = pts[i][2] if len(pts[i]) > 2 else r; a, b, c = A(P[i - 1]), A(p), A(P[(i + 1) % n])
        if rr <= 0: o.append(p); continue
        u, w = unit(a - b), unit(c - b); th = math.acos(max(-1, min(1, float(u @ w))))
        if th > 3.1: o.append(p); continue
        d = min(rr / math.tan(th / 2), .48 * np.linalg.norm(a - b), .48 * np.linalg.norm(c - b)); rr = d * math.tan(th / 2); ce = b + unit(u + w) * rr / math.sin(th / 2); s, e = b + u * d, b + w * d; a0 = math.atan2(*(s - ce)[::-1]); da = (math.atan2(*(e - ce)[::-1]) - a0 + math.pi) % (2 * math.pi) - math.pi; k = max(2, int(math.ceil(abs(da) / math.pi * 4 * res)))
        o += [tuple(ce + rr * A([math.cos(a0 + da * j / k), math.sin(a0 + da * j / k)])) for j in range(k + 1)]
    return Polygon(o).buffer(0)


def dense(poly, d):
    """More points on long straight edges, so that a mapped outline follows the sheet."""
    f = lambda r: [r.interpolate(t).coords[0] for t in sorted(set([r.project(Point(c)) for c in r.coords[:-1]] + list(np.arange(0, r.length, d))))]
    return Polygon(f(poly.exterior), [f(i) for i in poly.interiors])


class Cut:
    """Part of a sheet inside an outline of its domain."""
    def __init__(s, sh, poly, off=0.):
        s.sh = sh; P, N, F, idx = [], [], [], {}; poly = poly.simplify((0, .001, .005, .016, .05)[sh.q]).buffer(0) if sh.q else poly; U, W = sh.us, sh.v; g = poly.intersection(rect(U[0], W[0], U[-1], W[-1])); shapely.prepare(g); O = sh.P + sh.N * off
        def put(k, p, n):
            if k not in idx: idx[k] = len(P); P.append(p); N.append(n)
            return idx[k]
        x0, y0, x1, y1 = g.bounds
        for i in range(len(U) - 1):
            if U[i + 1] <= x0 or U[i] >= x1: continue
            for j in range(len(W) - 1):
                if W[j + 1] <= y0 or W[j] >= y1: continue
                c = rect(U[i], W[j], U[i + 1], W[j + 1])
                if g.contains(c):
                    q = [put((round(U[a], 7), round(W[b], 7)), O[a, b], sh.N[a, b]) for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]; F += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]; continue
                if not g.intersects(c): continue
                d = g.intersection(c); w = lambda G, a, b: G[i, j] * (1 - a) * (1 - b) + G[i + 1, j] * a * (1 - b) + G[i, j + 1] * (1 - a) * b + G[i + 1, j + 1] * a * b
                for e in getattr(d, 'geoms', [d]):
                    if e.geom_type != 'Polygon' or e.area < 1e-10: continue
                    for t in tri2(e):
                        q = []
                        for u, v in t: a, b = (u - U[i]) / (U[i + 1] - U[i]), (v - W[j]) / (W[j + 1] - W[j]); q.append(put((round(u, 7), round(v, 7)), w(O, a, b), unit(w(sh.N, a, b))))
                        if len(set(q)) == 3: F.append(tuple(q))
        s.uv = A(list(idx.keys())); s.mesh = Mesh(P, N, F).fix(); s.F = s.mesh.F
    def loops(s):
        """Border as closed rows of point numbers."""
        e = set(); nx = {}; out = []
        for f in s.F: e |= {(f[0], f[1]), (f[1], f[2]), (f[2], f[0])}
        for a, b in e:
            if (b, a) not in e: nx.setdefault(a, []).append(b)
        while nx:
            a = next(iter(nx)); l = [a]; c = nx[a].pop()
            if not nx[a]: del nx[a]
            while c != a and c in nx:
                l.append(c); d = nx[c].pop()
                if not nx[c]: del nx[c]
                c = d
            if len(l) > 2 and c == a: out.append(l)
        return out
    def rim(s, edge=.0025, depth=.016, steps=3, only=None):
        """Rolled edge and flange along the border."""
        m = Mesh(); M = s.mesh
        for l in s.loops():
            p, n = M.P[l], M.N[l]; k = len(l); keep = np.ones(k, bool) if only is None else A([bool(only(*s.uv[i])) for i in l])
            if not keep.any(): continue
            d = unit(np.roll(p, -1, 0) - p); e = unit(p - np.roll(p, 1, 0)); t0, t1 = unit(np.cross(d, n)), unit(np.cross(e, n)); t = unit(t0 + t1); w = 1 / np.maximum(.45, (t * t0).sum(1)); R, NN = [], []
            for i in range(steps + 1): a = math.radians(90 * i / steps); R.append(p + t * (edge * math.sin(a) * w)[:, None] - n * edge * (1 - math.cos(a))); NN.append(unit(n * math.cos(a) + t * math.sin(a)))
            R.append(p + t * (edge * w)[:, None] - n * depth); NN.append(t); F = []
            for i in range(len(R) - 1):
                for j in range(k):
                    j2 = (j + 1) % k
                    if keep[j] and keep[j2]: a, b, c, g = i * k + j, i * k + j2, (i + 1) * k + j2, (i + 1) * k + j; F += [(a, b, c), (a, c, g)]
            m = m + Mesh(np.concatenate(R), np.concatenate(NN), F).fix()
        return m


# the car -----------------------------------------------------------------------------------------------------------------------------------------------
class Car:
    """Meshes by node name with a style per part, written in the raw format of art/export.mjs."""
    gap = .0028 # half of the joint between two panels, a livery in a light colour may ask for more
    def __init__(s, id, q=0): LEVEL[0] = q; s.id, s.q = id, q; s.far, s.end, s.wheels = [], -9., []; s.nodes = {}; s.isl = 0; s.moves = {}; s.extras = {}; s.quads = {}
    def add(s, node, m, sty):
        if s.q > 2 and node == 'cabin': return s
        if s.q > 1 and len(m.F) and node in ('trim', 'cabin', 'paint') and np.linalg.norm(np.ptp(m.P, axis=0)) < (0, 0, .09, .34, .9)[s.q]: return s # too small to see at this distance
        if len(m.F): s.nodes.setdefault(node, []).append((m, sty, s.isl)); s.isl += 1
        return s
    def sym(s, node, m, sty): s.add(node, m, sty); return s.add({'left': 'right', 'right': 'left'}.get(node, node), m.flipz(), sty)
    def plates(s, *at):
        """Number plates: x, y, side they look to, place across the car."""
        P, N, T, I = [], [], [], []
        for i, (x, y, d, *z) in enumerate(at):
            for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1)): P.append((x, y + e * .055, -a * d * .26 + (z[0] if z else 0))); N.append((d, 0, 0)); T.append(((a + 1) / 2, (e + 1) / 2))
            I += [tuple(i * 4 + j for j in f) for f in ((0, 1, 2), (0, 2, 3))]
        s.quads['plates'] = (P, N, T, I)
    def tris(s): return {k: sum(len(m.F) for m, *_ in l) for k, l in s.nodes.items()}
    def panel(s, sh, poly, sty, node='paint', gap=None, edge=.004, depth=.016, only=None):
        """Pressed panel: outline in the domain of the sheet, half of the gap taken off all round."""
        q = s.q; e = edge if q == 0 else 0.; gap = (s.gap if gap is None else gap) if q < 3 else 0; g = poly.buffer(-(gap + e), join_style='mitre', mitre_limit=3) if gap + e else poly
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type != 'Polygon' or p.area < 1e-5: continue
            c = Cut(sh, p); node == 'paint' and hasattr(s, 'skins') and sh is s.c.B and s.skins.append(p); s.sym(node, c.mesh + c.rim(e or .001, depth, 3 if q == 0 else 1, only) if q < 2 else c.mesh, sty)
        return s
    def write(s, base, out):
        """Puts the meshes into a copy of an exported car: wheels, steering wheel and the like stay as they are there."""
        for k in ('lit', 'beacon'): s.nodes.setdefault('trim', []).extend(s.nodes.pop(k, [])) # the car of the player keeps its lit signs in one mesh
        J = json.load(open(base + '.json')); B = open(base + '.bin', 'rb').read(); bin_ = bytearray()
        def push(a): o = len(bin_); bin_.extend(a.tobytes()); return o
        for n in J['nodes']:
            k = n['name']
            for z in ('target', 'maxError', 'hold'): n.pop(z, None)
            if k in s.moves: n['matrix'][12:15] = [float(x) for x in s.moves[k]]
            if k in s.quads: # textured faces: points, normals, picture coordinates, triangles
                P, N, T, I = s.quads[k]; n['mesh'] = {'attrs': {q: {'size': z, 'offset': push(A(v, np.float32).ravel()), 'count': int(np.size(v))} for q, z, v in (('position', 3, P), ('normal', 3, N), ('uv', 2, T))}, 'index': {'offset': push(A(I, np.uint32).ravel()), 'count': int(np.size(I))}}; continue
            if k in s.nodes:
                L = s.nodes[k]; P = np.concatenate([m.P for m, *_ in L]); N = np.concatenate([m.N for m, *_ in L]); I, b = [], 0
                for m, *_ in L: I.append(m.F + b); b += len(m.P)
                rep = lambda f: np.concatenate([np.tile(A(f(y, i), float), (len(m.P), 1)) for m, y, i in L]); at = {'position': P, 'normal': N, 'color': rep(lambda y, i: y[:3] + (y[5],) if k == 'glass' else y[:3])}
                if k in ('paint', 'trim', 'cabin'): at['aORM'] = rep(lambda y, i: (1., y[3], y[4]))
                at['aFin'] = rep(lambda y, i: (0.,)); at['aIsl'] = rep(lambda y, i: (float(i),)); I = np.concatenate(I).astype(np.uint32).ravel()
                n['mesh'] = {'attrs': {q: {'size': v.shape[1], 'offset': push(v.astype(np.float32).ravel()), 'count': int(v.size)} for q, v in at.items()}, 'index': {'offset': push(I), 'count': int(I.size)}}
            elif 'mesh' in n:
                M = n['mesh']
                for v in M['attrs'].values(): v['offset'] = push(np.frombuffer(B, np.float32, v['count'], v['offset']))
                M['index']['offset'] = push(np.frombuffer(B, np.uint32, M['index']['count'], M['index']['offset']))
        J['nodes'][0]['extras'].update(s.extras); J['id'] = s.id; J['nodes'][0]['name'] = s.id; J['exact'] = True; json.dump(J, open(out + '.json', 'w')); open(out + '.bin', 'wb').write(bin_)


def depth(tris, a, b, c, sign, grid=.01):
    """Depth picture of triangles along axis c: returns f(p, q) with the outermost value at p on axis a and q on axis b, nan where nothing is."""
    lo = tris[..., [a, b]].min((0, 1)) - grid; n = (np.ceil((tris[..., [a, b]].max((0, 1)) - lo) / grid) + 2).astype(int); Z = np.full(n, -np.inf)
    for t in tris:
        p = (t[:, [a, b]] - lo) / grid; i0, j0 = np.floor(p.min(0)).astype(int); i1, j1 = np.ceil(p.max(0)).astype(int); d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
        if abs(d) < 1e-9: continue
        x, y = np.meshgrid(np.arange(i0, i1 + 1), np.arange(j0, j1 + 1), indexing='ij'); u = ((x - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (y - p[0, 1])) / d; v = ((p[1, 0] - p[0, 0]) * (y - p[0, 1]) - (x - p[0, 0]) * (p[1, 1] - p[0, 1])) / d
        w = np.where((u > -.02) & (v > -.02) & (u + v < 1.02), sign * (t[0, c] + u * (t[1, c] - t[0, c]) + v * (t[2, c] - t[0, c])), -np.inf); S = Z[i0:i1 + 1, j0:j1 + 1]; np.maximum(S, w, out=S)
    def f(p, q):
        i, j = int(round((p - lo[0]) / grid)), int(round((q - lo[1]) / grid)); r = Z[max(0, i - 1):i + 2, max(0, j - 1):j + 2]; return sign * r.max() if r.size and np.isfinite(r.max()) else math.nan
    return f


def hull(C, sill=None, dark=lin(0x0b0d10)):
    """Farthest level: one closed skin laid over the finished body, never cut down from it. Windows, lamps, grille and plates are faces of their own. C is the body of the level before it."""
    tri = lambda names, keep=lambda m, y: True: np.concatenate([m.P[m.F] for k in names for m, y, _ in C.nodes.get(k, []) if keep(m, y)] or [np.zeros((0, 3, 3))]); O = Car(C.id, 4); O.quads = dict(C.quads); O.extras = C.extras
    big = lambda m, y: np.ptp(m.P[:, 0]) > .5 or np.ptp(np.abs(m.P[:, 2])) > .45 or np.ptp(m.P[:, 1]) > .3; T = tri(('paint', 'glass', 'head', 'tail'), big); T = T[T[..., 0].min(1) > C.end - .001]; glass = tri(('glass',), lambda m, y: np.ptp(m.P[:, 1]) > .2 and y[5] >= .06)
    side, top = depth(T, 0, 1, 2, 1), depth(T, 0, 2, 1, 1); x0, x1 = T[..., 0].min() + .012, T[..., 0].max() - .012; h = lambda x: top(x, .02); y0 = sill or np.percentile(tri(('paint',))[..., 1], 2) + .02
    gl, gs_ = glass[..., 1].min(), glass[np.abs(glass[..., 2]).min(1) > .45]; belt = gs_[..., 1].min() - .01; roof = max(h(x) for x in np.linspace(x0, x1, 60)); lid = gs_[..., 1].max() + .012; wide = np.abs(glass[..., 2]).max(1) < 9
    mid = glass[(np.abs(glass[..., 2]).max(1) < 1.2) & (np.abs(glass[..., 2]).min(1) < .35)]; fr, re = (mid[mid[..., 0].mean(1) > gs_[..., 0].mean()], mid[mid[..., 0].mean(1) < gs_[..., 0].mean()]); f0, f1 = fr[..., 0].max(), fr[..., 0].min(); r0, r1 = (re[..., 0].min(), re[..., 0].max()) if len(re) else (x0, x0 + .2)
    # stations: ends, bonnet, feet and heads of both windows, pillars
    r1, f1 = max(r1, r0 + .045), min(f1, f0 - .045); foot = {r0: re[..., 1].min() - .01 if len(re) else belt, f0: fr[..., 1].min() - .01}
    def step(e, d): # where the face stands: above the bumper the body ends further in
        a, b = h(e - d * .42), h(e - d * .03); L = [x for x in np.linspace(e - d * .42, e - d * .03, 60) if h(x) > (a + b) / 2]; x = max(L, key=lambda v: v * d) if L else e - d * .2; return x - d * .012, x + d * .02
    X = []; saloon = getattr(C, 'saloon', False); ends = lambda e, d: (e - d * .16,) if saloon else (e, e - d * .05, *step(e, d))
    for x in sorted({float(x) for x in (*ends(x0, -1), r0, r1, (r1 * 2 + f1) / 3, (r1 + f1 * 2) / 3, f1, f0, (f0 * 2 + x1) / 3, (f0 + x1 * 2) / 3, *ends(x1, 1))}, key=lambda x: (x not in foot, x)):
        if all(abs(x - v) > .012 for v in X): X.append(x)
    X.sort()
    def ring_(x):
        t = foot[x] if x in foot else h(x); t = t if t == t else belt; low = min(belt, t - .03); ys = [y0, y0 + (low - y0) * .30, y0 + (low - y0) * .72, low]; z = [side(x, y) for y in ys]; good = [v for v in z if v == v] or [.7]; z = [v if v == v else good[0] for v in z]
        if t > belt + .10: y4 = min(lid, t - .035); z4 = side(x, y4); z4 = z4 if z4 == z4 else z[3] * .8; e = [(y4, z4), (t - (t - y4) * .22, z4 * .84), (t, 0)]
        else: e = [(low + (t - low) * .5, z[3] * .985), (t - (t - low) * .12, z[3] * .72), (t, 0)]
        return [(x, y, v) for y, v in zip(ys, z)] + [(x, y, v) for y, v in e]
    R = [ring_(x) for x in X]
    if saloon: # the ends of a saloon: every row stands where bumper, lamps and lid really end
        for d, i in ((-1, 0), (1, -1)):
            f_ = depth(T, 2, 1, 0, d, .02); a = R[i]; e = []
            for j, (x, y, z) in enumerate(a):
                y_ = y if j < 6 else y - .03; w = [f_(q, max(y_ - .02 * (j > 3), y0 + .01)) for q in (.25, .40, .55)]; w = [v for v in w if v == v and v * d > x * d]; v = (max(w, key=lambda v: v * d) if w else x + d * .05) - d * .012; zs = side(v - d * .07, y_); e.append((v, y if j < 6 else y - .02, 0. if j == 6 else min(zs if zs == zs else z * .92, z)))
            for j in range(2, 7): x, y, z = e[j]; b = e[j - 1][0]; e[j] = (min(max(x * d, b * d - .09), b * d) * d, y, z) # upwards the face only leans back
            for j in range(4, 6): e[j] = (*e[j][:2], min(e[j][2], e[j - 1][2]))
            def slim(L): # one clear outline from above, inner walls do not count
                w = max(p[2] for p in L[:3]); return [(p[0], p[1], w * k) for p, k in zip(L, (.955, 1, .995, .97, .93, .70, 0))]
            R[i] = slim(a); e = slim(e)
            R = [e] + R if d < 0 else R + [e]; X = [x0] + X if d < 0 else X + [x1]
    xl, xr_ = gs_[..., 0].min(), gs_[..., 0].max(); paint, dk = [], []
    for i in range(len(R) - 1):
        a, b = R[i], R[i + 1]; xm = (X[i] + X[i + 1]) / 2
        for j in range(6):
            win = (j == 3 and xl - .05 < xm < xr_ + .05 and min(a[4][1], b[4][1]) > belt + .02 and max(a[4][1], b[4][1]) > belt + .12) or (j >= 4 and (f1 - .02 < xm < f0 + .02 or r0 - .02 < xm < r1 + .02)); (dk if win else paint).append((a[j], b[j], b[j + 1], a[j + 1]))
    ends_ = {}
    for i, s_ in ((0, -1), (-1, 1)):
        a = R[i]; c = [(p[0], p[1], 0.) for p in a]
        for j in range(6): p = (a[j], a[j + 1], c[j + 1], c[j]) if j < 5 else (a[j], a[j + 1], c[j]); paint.append(p if s_ < 0 else p[::-1]); ends_.setdefault(s_, []).append(p if len(p) == 4 else (*p, p[2]))
    def put(polys, node, sty):
        P, F = [], []
        for q in polys: o = len(P); P += [tuple(p) for p in q]; F += [(o, o + 1, o + 2)] + ([(o, o + 2, o + 3)] if len(q) == 4 else [])
        P = A(P); key = {tuple(np.round(p, 4)): i for i, p in reversed(list(enumerate(P)))}; F = A([[key[tuple(np.round(P[v], 4))] for v in f] for f in F]); F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        m = facet(P, F, 48); O.nodes.setdefault(node, []).append((m, sty, O.isl)); O.nodes[node].append((m.flipz(), sty, O.isl + 1)); O.isl += 2
    put(paint, 'paint', st(0xffffff, .3)); put(dk, 'trim', st(0x0b0d10, .12))
    skin = np.concatenate([m.P[m.F] for l in O.nodes.values() for m, *_ in l])
    # lamps, grille and openings as flat faces just in front of the skin
    for k in ('head', 'tail', 'brake', 'right'):
        L = [m.P for m, *_ in C.nodes.get(k, []) if m.P[:, 2].mean() > .12 and m.P[:, 1].mean() < belt + .1]
        for s_ in (1, -1):
            Q = [p for p in L if (p[:, 0].mean() > 0) == (s_ > 0) and abs(p[:, 0].mean()) > 1.2]
            if not Q or (k == 'right' and s_ > 0): continue
            if saloon: # a lamp runs round the corner of the car, in the rows between bumper and lid
                t_ = max(q[:, 1].max() for q in Q); p = np.concatenate([q for q in Q if q[:, 1].mean() > t_ - .17]); a, b = (R[-1], R[-2]) if s_ > 0 else (R[0], R[1]); y1, y2 = np.percentile(p[:, 1], (8, 92)); y2 = min(max(y2, y1 + .08), a[4][1] - .01); y1 = min(y1, y2 - .08); at = lambda L, y: A([np.interp(y, [q[1] for q in L[:5]], [q[n] for q in L[:5]]) for n in (0, 2)])
                def lamp_(f, y): e_, s2 = at(a, y), at(b, y); return (e_[0] + s_ * .012, y, e_[1] * f) if f < 1 else (*(e_ + (s2 - e_) * (f - 1) + A([s_ * .010, .012])).tolist(),)
                full = lambda f, y: (lambda q: q if f < 1 else (q[0], y, q[1]))(lamp_(f, y)); fs = dict(head=(.52, 1., 1.75), tail=(.45, 1., 1.75), brake=(.72, 1., 1.35), right=(.46, .66))[k]; g = [full(f, y) for y in (y1, y2) for f in fs]; n_ = len(fs); g = g if k in ('head', 'tail') else [(x + s_ * .005, y, z + .005) for x, y, z in g]
                m = facet(g, [(i, i + 1, n_ + i + 1, n_ + i) for i in range(n_ - 1)], 60); m = m if m.N[:, 0].sum() * s_ > 0 else m.flip(); O.sym(k, m, C.nodes[k][0][1])
                continue
            p = np.concatenate(Q); lo, hi = p.min(0), p.max(0); face = depth(skin, 2, 1, 0, s_, .02); za, zb = lo[2], hi[2]; X_ = lambda z, y: face(z, y) if face(z, y) * s_ > .8 else math.nan
            while zb > za + .05 and any(math.isnan(X_(zb + .02, y)) for y in (lo[1], hi[1])): zb -= .02
            q = [(X_(z, y) + s_ * .012, y, z) for z, y in ((za, lo[1]), (zb, lo[1]), (zb, hi[1]), (za, hi[1]))]
            if zb > za + .05 and np.isfinite(A(q)).all(): O.sym(k, facet(q, [(0, 1, 2, 3)] if s_ < 0 else [(3, 2, 1, 0)]), C.nodes[k][0][1])
    D = [m.P for m, y, _ in C.nodes.get('trim', []) if m.P[:, 0].min() > x1 - .55 and np.ptp(m.P[:, 2]) > .5 and np.ptp(m.P[:, 1]) > .07 and max(y[:3]) < .05]
    front = depth(skin, 2, 1, 0, 1, .02)
    for p in D[:2] if saloon else []:
        lo, hi = p.min(0), p.max(0); a, b = max(lo[1], y0 + .02), hi[1]; w = min(hi[2], .62, min(p[2] for p in R[-1][:4]) - .04); g = [(front(max(abs(z), .02), y), y, z) for y in (a, b) for z in (-w, 0, w)]
        if b > a + .02 and np.isfinite(A(g)).all(): m = facet([(x + .015, y, z) for x, y, z in g], [(0, 3, 4, 1), (1, 4, 5, 2)]); m = m if m.N[:, 0].sum() > 0 else m.flip(); O.nodes.setdefault('trim', []).append((m, st(0x08090a, .5), O.isl)); O.isl += 1
    for p in [] if saloon else D[:2]: lo, hi = p.min(0), p.max(0); X_ = x1 + .02; O.nodes.setdefault('trim', []).append((Mesh([(X_, lo[1], lo[2]), (X_, lo[1], hi[2]), (X_, hi[1], hi[2]), (X_, hi[1], lo[2])], [(1, 0, 0)] * 4, [(0, 2, 1), (0, 3, 2)]).fix(), st(0x08090a, .5), O.isl)); O.isl += 1
    out_ = depth(skin, 0, 1, 2, 1)
    for x, y, r in C.wheels: # tyre and rim as flat discs on the skin
        z = max([v for v in (out_(x + d, y + e) for d in (-.3, 0, .3) for e in (0, .15, .28)) if v == v] or [.85]) + .012
        for q, k, sty, e in ((r, 10, st(0x0c0c0d, .9), 0), (r * .66, 6, st(0x85888c, .35, .6), .006)): p = [(x + q * math.cos(2 * math.pi * i / k), y + q * math.sin(2 * math.pi * i / k), z + e) for i in range(k)]; m = facet(p, [tuple(range(k))]); O.nodes.setdefault('trim', []).extend([(m, sty, O.isl), (m.flipz(), sty, O.isl + 1)]); O.isl += 2
    for node, m, sty in C.far: O.nodes.setdefault(node, []).append((m, sty, O.isl)); O.isl += 1
    return O


# shapes that cars share ---------------------------------------------------------------------------------------------------------------------------------
class Prof:
    """Outline of straight pieces and rounds as a function of its own length, exact at every station. pts: (p, q, radius)."""
    def __init__(s, *pts):
        P = [A(p[:2], float) for p in pts]; s.seg = []; at = P[0]; u = 0.; s.key = [0.]
        def straight(a, b):
            nonlocal u
            l = np.linalg.norm(b - a)
            if l > 1e-9: s.seg.append((u, u + l, 'l', a, unit(b - a))); u += l; s.key.append(u)
        for i in range(1, len(P) - 1):
            r = pts[i][2] if len(pts[i]) > 2 else 0; a, b = unit(P[i] - P[i - 1]), unit(P[i + 1] - P[i]); th = math.acos(max(-1, min(1, float(a @ b))))
            if r <= 0 or th < 1e-3: straight(at, P[i]); at = P[i]; continue
            d = min(r * math.tan(th / 2), .49 * np.linalg.norm(P[i] - P[i - 1]), .49 * np.linalg.norm(P[i + 1] - P[i])); r = d / math.tan(th / 2); p = P[i] - a * d; straight(at, p); n = A([-a[1], a[0]]); sg = 1. if n @ b > 0 else -1.; ce = p + n * sg * r
            s.seg.append((u, u + r * th, 'a', ce, (r, math.atan2(*(p - ce)[::-1]), sg))); u += r * th; s.key.append(u); at = P[i] + b * d
        straight(at, P[-1]); s.len = u
    def __call__(s, u):
        for g in s.seg:
            if u <= g[1]: break
        w = u - g[0]
        if g[2] == 'l': return g[3] + g[4] * w
        r, a, sg = g[4]; a += sg * w / r; return g[3] + r * A([math.cos(a), math.sin(a)])
    def us(s, step=.1, arc=5):
        o = []; q = LEVEL[0]; step *= (1, 1.5, 3, 6, 20)[q]; arc = arc if q == 0 else 2 if q == 1 else 1
        if q > 3: return [0.] + [(g[0] + g[1]) / 2 for g in s.seg if g[2] == 'a' and g[1] - g[0] > .004] + [s.len] # only the middle of each round
        for g in s.seg: k = arc if g[2] == 'a' else max(1, int(math.ceil((g[1] - g[0]) / step))); o += [g[0] + (g[1] - g[0]) * i / k for i in range(k)]
        return o + [s.len]
    def at(s, i, val, lo=0., hi=None):
        """Station where coordinate i has the value."""
        u = np.linspace(lo, hi if hi is not None else s.len, 1500); c = A([s(x)[i] for x in u]); return float(u[np.argmin(np.abs(c - val))])


def ring(cz, cy, r, n=40): return Polygon([(cz + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)])


def arch(cx, cy, r, p=2., n=48, foot=0.):
    """Wheel opening with a foot that runs down past the sill."""
    o = []
    for i in range(n + 1): a = math.pi * i / n; c, q = math.cos(a), math.sin(a); k = (abs(c) ** p + abs(q) ** p) ** (-1 / p); o.append((cx + c * r * k, cy + q * r * k))
    return Polygon([(cx + r, foot)] + o + [(cx - r, foot)])


def mapped(poly, f, d=.03):
    """Outline drawn in a flat view, taken into the domain of a sheet with f(a, b) -> (u, v)."""
    g = dense(poly, d); return Polygon([f(*c) for c in g.exterior.coords[:-1]], [[f(*c) for c in i.coords[:-1]] for i in g.interiors]).buffer(0)


def seal(sh, poly, r=.005, off=-.004, k=6, half=False):
    """Rubber strip along an outline of the domain. half: the outline ends at the middle of the car and stays open there."""
    c = A(poly.exterior.coords)[:-1]; q = [sh.at(u, v) for u, v in c]
    if half: z = A([abs(p[2]) < 1e-3 for p, _ in q]); i = next(j for j in range(len(q)) if z[j] and not z[(j + 1) % len(q)]); q = q[i:] + q[:i]; j = next(j for j in range(1, len(q)) if abs(q[j][0][2]) < 1e-3); q = q[:j + 1]
    keep = [0]
    for i in range(1, len(q)): # straight runs need few points
        d = q[i][0] - q[keep[-1]][0]; l = np.linalg.norm(d); nx = q[(i + 1) % len(q)][0] - q[i][0]
        if l > .004 and (l > .16 or unit(d) @ unit(nx) < .9994 or i == len(q) - 1 and half): keep.append(i)
    return sweep([q[i][0] + q[i][1] * off for i in keep], [(r * math.cos(2 * math.pi * i / k), r * math.sin(2 * math.pi * i / k)) for i in range(k)], [q[i][1] for i in keep], closed=not half, caps=False, deg=70)


def well(sh, poly, depth): return Cut(sh, poly).rim(.0004, depth, 1).flip()


def strip(sh, dom, off, prof, closed=False, deg=40, up=None):
    """Section swept along points of the domain, `off` over the sheet."""
    q = [sh.at(*d) for d in dom]; return sweep([p + n * off for p, n in q], prof, [n for p, n in q] if up is None else up, closed=closed, deg=deg)


def rbar(w, h, r=.002, n=2): return rrect(w, h, r, n)


def flare(sh, f, cx, cy, r, p, a0, a1, z0, w=.048, fall=.05, n=34, inner=.80):
    """Arch lip that stands proud of the body and falls back to it behind a crisp edge."""
    rows = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n; c, s = math.cos(a), math.sin(a); k = (abs(c) ** p + abs(s) ** p) ** (-1 / p); at = lambda g: (cx + c * (r * k + g), cy + s * (r * k + g)); pt = lambda g, z: (*at(g), z); zb = lambda g: sh.at(*f(*at(g)))[0][2]; b, m = zb(w + fall), zb(w + fall * .5)
        rows.append([pt(0, inner), pt(0, z0 - .006), pt(.0015, z0 - .0015), pt(.006, z0), pt(w - .006, z0 - .003), pt(w, z0 - .006), pt(w + .006, z0 - .012), pt(w + fall * .5, m + (z0 - m) * .30), pt(w + fall * .8, zb(w + fall * .8) + (z0 - b) * .07), pt(w + fall, b - .0006)])
    m = loft(rows, closed=False, deg=24); return m if m.N[:, 2].sum() > 0 else m.flip()
