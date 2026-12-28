"""Clay for the animals of the outings: distance fields on a grid, brushes, surface nets. Units are cm. Axes: x = the person's left, y = up, z = forward."""
import numpy as np

F = np.float32


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * F(.25)


def rot(rx=0, ry=0, rz=0):
    """Degrees, applied x then y then z."""
    a, b, c = np.radians([rx, ry, rz]); X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]]); Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


def spline(pts, n=8):
    """Catmull-Rom through points of any width."""
    p = np.asarray(pts, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for t in np.arange(n) / n: out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack([out, p[-1:]])


class Clay:
    """mirror: the grid holds x >= 0 and every tool works on both sides."""
    def __init__(self, lo, hi, step, mirror=True):
        self.step = step; self.mirror = mirror; self.used = False; lo = np.array(lo, float); hi = np.array(hi, float)
        if mirror: lo[0] = -1.5 * step
        self.ax = [np.arange(a, b + step, step, dtype=F) for a, b in zip(lo, hi)]; self.d = np.full([len(a) for a in self.ax], 50, F)

    def _box(self, lo, hi):
        s = tuple(slice(max(0, np.searchsorted(a, l) - 1), min(len(a), np.searchsorted(a, h) + 1)) for a, l, h in zip(self.ax, lo, hi))
        X, Y, Z = np.meshgrid(*[a[q] for a, q in zip(self.ax, s)], indexing='ij', sparse=True); return s, X, Y, Z

    def _op(self, lo, hi, f, k, how):
        m = 2.2 * k + 3 * self.step if self.used else 99; self.used = True; s, X, Y, Z = self._box(np.asarray(lo) - m, np.asarray(hi) + m); v = f(X, Y, Z).astype(F); d = self.d[s]
        if how == 'add': self.d[s] = smin(d, v, k) if k else np.minimum(d, v)
        elif how == 'cut': self.d[s] = -smin(-d, v, k) if k else np.maximum(d, -v)
        elif how == 'and': self.d[s] = -smin(-d, -v, k) if k else np.maximum(d, v)

    def ell(self, c, r, k=.5, R=None, how='add'):
        c = np.asarray(c, F); r = np.asarray(r, F); R = np.eye(3) if R is None else R; e = np.sqrt((R ** 2) @ (np.asarray(r, float) ** 2)); T = R.T.astype(F)
        def f(X, Y, Z):
            x, y, z = X - c[0], Y - c[1], Z - c[2]; p = [T[i, 0] * x + T[i, 1] * y + T[i, 2] * z for i in range(3)]
            a = np.sqrt(sum((q / s) ** 2 for q, s in zip(p, r))); b = np.sqrt(sum((q / (s * s)) ** 2 for q, s in zip(p, r))); return a * (a - 1) / np.maximum(b, 1e-6)
        self._op(c - e, c + e, f, k, how); return self

    @staticmethod
    def _path(P, r):
        def f(X, Y, Z):
            best = None
            for a, b, ra, rb in zip(P[:-1], P[1:], r[:-1], r[1:]):
                v = b - a; t = np.clip(((X - a[0]) * v[0] + (Y - a[1]) * v[1] + (Z - a[2]) * v[2]) / max(v @ v, 1e-9), 0, 1).astype(F)
                q = np.sqrt((X - a[0] - t * v[0]) ** 2 + (Y - a[1] - t * v[1]) ** 2 + (Z - a[2] - t * v[2]) ** 2) - (ra + t * (rb - ra)); best = q if best is None else np.minimum(best, q)
            return best
        return f

    def tube(self, pts, r, k=.5, how='add', n=1):
        P = np.asarray(pts, float); r = np.full(len(P), r) if np.isscalar(r) else np.asarray(r, float)
        if n > 1: q = spline(np.column_stack([P, r]), n); P, r = q[:, :3], q[:, 3]
        P = P.astype(F); m = r.max(); self._op(P.min(0) - m, P.max(0) + m, self._path(P, r), k, how); return self

    def field(self, lo, hi, f, k=.1, how='add'): self._op(lo, hi, f, k, how); return self

    def brush(self, pts, s, amt, n=1):
        """Raise (+) or press in (-) the surface by amt along a path. s = softness, a number or one per point."""
        P = np.atleast_2d(np.asarray(pts, float)); s = np.full(len(P), s, float) if np.isscalar(s) else np.asarray(s, float); a = np.full(len(P), amt, float) if np.isscalar(amt) else np.asarray(amt, float)
        if n > 1: q = spline(np.column_stack([P, s, a]), n); P, s, a = q[:, :3], q[:, 3], q[:, 4]
        if len(P) == 1: P, s, a = np.repeat(P, 2, 0), np.repeat(s, 2), np.repeat(a, 2)
        m = s.max() * 2.6; sl, X, Y, Z = self._box(P.min(0) - m, P.max(0) + m); best = None
        for i in range(len(P) - 1):
            p, v = P[i].astype(F), (P[i + 1] - P[i]).astype(F); t = np.clip(((X - p[0]) * v[0] + (Y - p[1]) * v[1] + (Z - p[2]) * v[2]) / max(float(v @ v), 1e-9), 0, 1).astype(F)
            q = ((X - p[0] - t * v[0]) ** 2 + (Y - p[1] - t * v[1]) ** 2 + (Z - p[2] - t * v[2]) ** 2) / (s[i] + t * (s[i + 1] - s[i])) ** 2; w = np.exp(-q) * (a[i] + t * (a[i + 1] - a[i])); best = w if best is None else np.where(np.abs(w) > np.abs(best), w, best)
        self.d[sl] -= best.astype(F); return self

    def smooth(self, lo, hi, n=1):
        s, *_ = self._box(lo, hi)
        for _ in range(n):
            for ax in range(3):
                d = self.d[s]; e = np.pad(d, [(1, 1) if i == ax else (0, 0) for i in range(3)], 'edge'); sl = lambda a, b: tuple(slice(a, b) if i == ax else slice(None) for i in range(3)); self.d[s] = (e[sl(0, -2)] + 2 * d + e[sl(2, None)]) / 4
        return self

    def full(self):
        """Grid over both sides. Samples 0 and 1 lie left of the middle and only serve the border."""
        if not self.mirror: return self.d, [a[0] for a in self.ax]
        d = self.d[2:]; return np.concatenate([d[::-1], d], 0), [-self.ax[0][-1], self.ax[1][0], self.ax[2][0]]

    def mesh(self, quads=False): d, o = self.full(); return nets(d, np.array(o), self.step, quads)


def sample(d, o, h, p):
    """Trilinear value of the grid at points."""
    q = (p - o) / h; i = np.clip(np.floor(q).astype(int), 0, np.array(d.shape) - 2); f = (q - i).astype(F); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + d[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return r


def grad(d, o, h, p, w=.75):
    e = h * w; g = np.stack([sample(d, o, h, p + v) - sample(d, o, h, p - v) for v in np.eye(3) * e], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def nets(d, o, h, quads=False):
    """Naive surface nets: one vertex per cell that the surface crosses, then two steps onto the surface. Returns vertices and triangles, outside = positive."""
    s = d < 0; n = d.shape; c = s[:-1, :-1, :-1].astype(np.int8)
    for a, b, e in [(1, 0, 0), (0, 1, 0), (0, 0, 1), (1, 1, 0), (1, 0, 1), (0, 1, 1), (1, 1, 1)]: c = c + s[a:n[0] - 1 + a, b:n[1] - 1 + b, e:n[2] - 1 + e]
    act = (c > 0) & (c < 8); idx = np.full(act.shape, -1, np.int32); I = np.argwhere(act); idx[act] = np.arange(len(I)); P = np.zeros((len(I), 3)); W = np.zeros(len(I)); T = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; e = np.eye(3, dtype=int)
        for a in (0, 1):
            for b in (0, 1):
                A = I + a * e[u] + b * e[v]; B = A + e[ax]; da = d[A[:, 0], A[:, 1], A[:, 2]]; db = d[B[:, 0], B[:, 1], B[:, 2]]; m = (da < 0) != (db < 0); t = da[m] / (da[m] - db[m]); q = A[m].astype(float); q[:, ax] += t; P[m] += q; W[m] += 1
        # one quad for every grid edge that crosses the surface
        lo = [slice(1, k - 1) for k in n]; hi = list(lo); lo[ax] = slice(0, n[ax] - 1); hi[ax] = slice(1, n[ax]); A, B = s[tuple(lo)], s[tuple(hi)]; X = A != B; off = np.ones(3, int); off[ax] = 0; C = np.argwhere(X) + off
        g = lambda q: idx[q[:, 0], q[:, 1], q[:, 2]]; Q = np.stack([g(C - e[u] - e[v]), g(C - e[v]), g(C), g(C - e[u])], 1); f = A[X]; Q[~f] = Q[~f][:, ::-1]; T.append(Q)
    V = o + P / W[:, None] * h; Q = np.vstack(T)
    for _ in range(2): V -= grad(d, o, h, V) * sample(d, o, h, V)[:, None] * .8
    if quads: return V, Q
    m = np.linalg.norm(V[Q[:, 0]] - V[Q[:, 2]], axis=1) <= np.linalg.norm(V[Q[:, 1]] - V[Q[:, 3]], axis=1); return V, np.vstack([Q[m][:, [0, 1, 2]], Q[m][:, [0, 2, 3]], Q[~m][:, [0, 1, 3]], Q[~m][:, [1, 2, 3]]])
