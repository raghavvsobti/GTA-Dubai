"""Clothes that no avatar has: the open black cloak with a gold edge (bisht) over a kandura, and a long skirt for an evening dress. Both are cut from meshes of the avatars, so they move with the same weights."""
import numpy as np
from people_avatar import Mesh, soft_normals, smooth, weld
from people_rig import SEAT, bones


def cut(m, f):
    """Keeps the part of the mesh where f, a number per vertex, is above 0. The edge is a clean line."""
    T = m.T; s = f[T] > 0; n = s.sum(1); A = {k: getattr(m, k) for k in ('V', 'N', 'uv', 'W')}; new = {k: [] for k in A}; tri, mat, o = [T[n == 3]], [m.m[n == 3]], len(m.V)
    def mid(i, j):
        nonlocal o
        t = (f[i] / (f[i] - f[j]))[:, None]; [new[k].append(A[k][i] * (1 - t) + A[k][j] * t) for k in A]; o += len(i); return np.arange(o - len(i), o)
    for r in range(3):
        i, j, k = r, (r + 1) % 3, (r + 2) % 3; q = (n == 1) & s[:, i]; a, b, c = T[q][:, i], T[q][:, j], T[q][:, k]; tri.append(np.column_stack([a, mid(a, b), mid(a, c)])); mat.append(m.m[q])
        q = (n == 2) & ~s[:, i]; a, b, c = T[q][:, i], T[q][:, j], T[q][:, k]; x, y = mid(b, a), mid(c, a); tri += [np.column_stack([x, b, c]), np.column_stack([x, c, y])]; mat += [m.m[q]] * 2
    p = Mesh(*[np.vstack([A[k], *new[k]]) for k in ('V', 'N', 'uv', 'W')], np.vstack(tri), np.concatenate(mat), {}); p.N /= np.maximum(np.linalg.norm(p.N, axis=1, keepdims=True), 1e-9); return p.part(np.ones(len(p.T), bool))


def rim(P, body='a'):
    """Centimetres from the edge of the cloak at the front and at the neck. Below 0 there is no cloak. P = places on the body."""
    x, y, z = np.moveaxis(P, -1, 0); e = SEAT[body]; low = e[1] - y; zc = e[2] - 6.; open_ = np.interp(low, [18, 34, 60, 150], [6.2, 6.0, 7.5, 12.5]); front = np.where(z > zc, np.abs(x) - open_, 99.); neck = np.where(low < 34, np.hypot(x * .92, z - (e[2] - 8.5)) - 8.2, 99.); return np.minimum(front, neck)


def cloak(a, m, R):
    q = m.part((R == 1) | (R == 2)); q = q.finer(); f = rim(q.V, a.body); q = cut(q, f); w = weld(q.V); N = soft_normals(q.V, q.T, w); V = q.V; arm = q.W[:, [i for i, n in enumerate(bones(a.body)) if n[:3] in ('arm', 'for', 'twi', 'han')]].sum(1)
    fall = smooth(125, 8, V[:, 1]) * (1 - arm); d = .7 + .8 * smooth(SEAT[a.body][1] - 34, SEAT[a.body][1] - 52, V[:, 1]) + 4.2 * fall + 3.2 * arm * smooth(30, 60, np.abs(V[:, 0])); q.V = V + N * d[:, None]; q.V[:, 1] = np.where(arm > .5, q.V[:, 1] - 1.2 * arm * (N[:, 1] < 0), np.maximum(q.V[:, 1], 3.5)); q.N = soft_normals(q.V, q.T, w); return q


def cloak_picture(P, c, n, J, body='a'):
    """P = place on the body per pixel. Black wool with the folds of the cloth below, a braid of gold thread along the edge and at the sleeves."""
    L = c[..., :3] @ np.float32([.2126, .7152, .0722]); k = np.clip(L / np.nanmedian(L[np.isfinite(P[..., 0])]), .4, 1.6) ** 1.5; d = rim(np.nan_to_num(P, nan=500.), body).astype(np.float32); u = np.nan_to_num(P[..., 1]).copy()
    low = np.nan_to_num(SEAT[body][1] - P[..., 1], nan=99.); u = np.where((low < 34) & (np.abs(P[..., 0]) > 4), np.nan_to_num(P[..., 0] + P[..., 2]), u)
    for s in 'LR':
        ax = J['hand' + s][1] - J['fore' + s][1]; ax = ax / np.linalg.norm(ax); t = (P - J['fore' + s][1]) @ ax; r = np.linalg.norm(P - J['fore' + s][1] - t[..., None] * ax, axis=-1); t = np.where((r < 16) & (np.abs(P[..., 0]) > 18), t, np.nan); e = np.nan_to_num(np.nanmax(t) - t, nan=99.); u = np.where(e < 4, np.nan_to_num(P[..., 2] + P[..., 1]), u); d = np.minimum(d, e + .15)
    band = lambda a, b: np.clip((d - a) / .10, 0, 1) * np.clip((b - d) / .10, 0, 1); th = .5 + .5 * np.sin((u + d * .8) * 2 * np.pi / .30); leaf = np.clip((np.cos(u * 2 * np.pi / 1.7) * .45 + .75 - np.abs(d - 1.35) * 1.3) * 3, 0, 1); g = np.clip(band(-.5, .45) + band(2.25, 2.6) + band(3.0, 3.15) + band(.45, 2.25) * (.45 + .55 * leaf), 0, 1) * (.70 + .30 * th)
    gold = np.float32([.74, .56, .27]) * (.75 + .45 * th)[..., None]; black = np.float32([.052, .050, .053]) * k[..., None]; out = np.zeros_like(c); out[..., :3] = black * (1 - g[..., None]) + gold * g[..., None]; out[..., 3] = .72 * (1 - g) + .42 * g; return out, n


def legs(a, m, R, om, oR):
    """Bare legs and shoes of another avatar in place of boots. Returns the triangles of the body that stay, and the legs with the number of the part per vertex."""
    J = list(bones(a.body)); part = lambda q: q.W[:, [i for i, n in enumerate(J) if n[:3] in ('leg', 'shi', 'foo', 'toe')]].sum(1)[q.T].mean(1) > .6; low = m.V[m.T][..., 1].max(1)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    w = weld(m.V)[m.T]; n = w.max() + 1; c = connected_components(coo_matrix((np.ones(len(w) * 2), (np.r_[w[:, 0], w[:, 1]], np.r_[w[:, 1], w[:, 2]])), (n, n)), directed=False)[1][w[:, 0]]; top_of = np.full(c.max() + 1, -1e9); np.maximum.at(top_of, c, low); boot = top_of[c] < 66  # boots end below the knee, a skirt begins at the waist
    own = part(m) & (np.isin(R, (0, 3, 4, 5)) | boot) & (low < 75); print('boots', int(boot.sum())); hem = m.V[m.T[part(m) & np.isin(R, (1, 2)) & ~own]][..., 1].min(); top = min(hem + 9, 72)
    k = part(om) & np.isin(oR, (0, 3)); q = om.part(k); r = np.zeros(len(om.V)); r[om.T[oR == 3]] = 3; reg = r[np.unique(om.T[k])]; q.D = {'reg': np.repeat(reg[:, None], 3, 1)}; q = q.part((q.V[q.T][..., 1] < top).any(1)); return ~own, q


def skirt(a, m, R, other, om, oR, top=84., hem=5.):
    """The long skirt of another avatar from the hips down. It starts where the dress is, and gets wider. Returns the triangles of the body that stay, and the skirt."""
    q = om.part(oR == 2); q = cut(q, top - q.V[:, 1]); q = q.finer(); w = weld(q.V); V = q.V.copy(); d = m.V[np.unique(m.T[R != 0])]; d = d[(np.abs(d[:, 1] - top) < 4) & (np.abs(d[:, 0]) < 26)]; mid = d.mean(0)[[0, 2]]; polar = lambda P: (np.arctan2(P[:, 2] - mid[1], P[:, 0] - mid[0]), np.hypot(P[:, 2] - mid[1], P[:, 0] - mid[0]))
    t, r = polar(d); n = 24; low = m.V[np.unique(m.T[R != 0])]; low = low[(np.abs(low[:, 1] - top + 14) < 5) & (np.abs(low[:, 0]) < 26)]; tl, rl = polar(low); ring = np.array([np.percentile(r[np.abs((t - x + np.pi) % (2 * np.pi) - np.pi) < .35], 90) for x in np.arange(n) / n * 2 * np.pi - np.pi]); ring = (np.roll(ring, 1) + 2 * ring + np.roll(ring, -1)) / 4; T, P = polar(V); at = np.interp(T, np.arange(n + 1) / n * 2 * np.pi - np.pi, np.append(ring, ring[0])) + .5
    u = smooth(top, top - 34, V[:, 1]); wide = 1 + .20 * smooth(top - 20, hem, V[:, 1]); ringl = np.array([np.max(rl[np.abs((tl - x + np.pi) % (2 * np.pi) - np.pi) < .4], initial=0) for x in np.arange(n) / n * 2 * np.pi - np.pi]); lo = np.interp(T, np.arange(n + 1) / n * 2 * np.pi - np.pi, np.append(ringl, ringl[0])) + 1.0; f = np.clip((top - V[:, 1]) / 14, 0, 1); P2 = np.maximum(at * (1 - u) + P * wide * u, at * (1 - f) + lo * f * smooth(top - 26, top - 18, V[:, 1])); V[:, [0, 2]] = mid + (V[:, [0, 2]] - mid) * (P2 / np.maximum(P, 1e-6))[:, None]; q.V = V; q.N = soft_normals(V, q.T, w); y = m.V[m.T].mean(1); return ~((R != 0) & (R != 3) & (m.V[m.T][..., 1].max(1) < top - 5) & (np.abs(y[:, 0]) < 30)), q
