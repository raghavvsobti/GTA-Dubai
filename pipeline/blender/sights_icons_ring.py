"""The ring of the Museum of the Future as a surface, shared by the model (sights_icons.py) and the writing on it (sights_icons_script.py).

Fitted to the outlines of the ring in 13 photos from all sides (KartaView drives of 2022 and 2023, Wikimedia Commons 2022 to 2025): the mean miss is 1 to 3 pixels in pictures of 1920. The underside is hidden in most of them, so it is less sure.
Axes: x along the long side to the north east, y to its left (towards Sheikh Zayed Road), z up, metres. t runs around the ring from the thick north east end over the top, p around the tube: 0 at the outer edge, a quarter turn at the front, half a turn at the edge of the hole.
"""
import numpy as np

OUT_X, OUT_Z = [0.6, 64.2, -10.8, -0.9, -2.0, -0.1, -1.3], [44.8, 7.1, 30.5, -0.3, 0.6, 1.2, 0.5]
IN_X, IN_Z = [-20.6, 27.6, -21.3, 4.9, 1.0, -4.7, 0.9], [41.8, 12.1, 10.8, -0.1, 1.4, 0.1, -1.8]
DEPTH, POWER, YAW, Y0 = [13.2, 5.5, -1.7, 0.0, 0.1], 2.475, np.radians(-11.89), 6.6
SIZE = (4096, 1024)  # the picture of the writing: once around the ring, once around the tube


def _wave(v, t): return v[0] + sum(v[2 * k - 1] * np.cos(k * t) + v[2 * k] * np.sin(k * t) for k in range(1, len(v) // 2 + 1))


def point(t, p):
    a, b = (np.sign(f(p)) * np.abs(f(p)) ** (2 / POWER) for f in (np.cos, np.sin)); ox, oz, ix, iz, d = (_wave(v, t) for v in (OUT_X, OUT_Z, IN_X, IN_Z, DEPTH))
    x, z, y = (ox + ix) / 2 + (ox - ix) / 2 * a, (oz + iz) / 2 + (oz - iz) / 2 * a, d * b + Y0; return np.stack([x * np.cos(YAW) - y * np.sin(YAW), x * np.sin(YAW) + y * np.cos(YAW), z], -1)


def grid(nt, np_, fine=1024):
    """Points on nt steps around the ring and np_ steps of equal length around the tube, from the edge of the hole over the front, both ends included: [nt + 1, np_ + 1, 3]."""
    t = np.linspace(0, 2 * np.pi, nt + 1); w = np.linspace(0, 4, fine + 1); k = np.minimum(np.floor(w), 3); w -= k; q = np.pi - np.pi / 2 * (k + w ** 1.4 / (w ** 1.4 + (1 - w) ** 1.4));  # closer steps where the shape is steep in p
    G = point(t[:, None], q[None]); s = np.concatenate([np.zeros((nt + 1, 1)), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)], 1); s /= s[:, -1:]
    o = np.empty((nt + 1, np_ + 1, 3)); u = np.linspace(0, 1, np_ + 1)
    for i in range(nt + 1): o[i] = point(t[i], np.interp(u, s[i], q))
    o[-1] = o[0]; o[:, -1] = o[:, 0]; return o


def normals(G):
    """Outward normals of a grid that closes on itself in both directions."""
    a = np.empty_like(G); a[1:-1] = G[2:] - G[:-2]; a[0] = a[-1] = G[1] - G[-2]; b = np.empty_like(G); b[:, 1:-1] = G[:, 2:] - G[:, :-2]; b[:, 0] = b[:, -1] = G[:, 1] - G[:, -2]
    n = np.cross(a, b); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9; c = G[:, :-1].mean(1, keepdims=True); return n * np.sign(((G - c) * n).sum())
