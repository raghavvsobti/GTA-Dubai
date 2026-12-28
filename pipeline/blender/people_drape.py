"""Repairs for the clothes of the street people of people_fine.py: scarves that lie on the shoulders and move with them, no second layer under a hem, hands in the colour of the face, shade where a scarf frames a face. All lengths in cm."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from people_avatar import weld
from people_rig import SEAT

SKIN, HAIRY = 7, 6
SCARF = {'m_a21': 5, 'm_a19': 5, 'f_a06': 7}  # head -> the part that its scarf belongs to. The scarf of f_a10 and f_c02 is one piece with the gown
ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))


def tree(V, T): return BVHTree.FromPolygons([tuple(v) for v in V], [tuple(map(int, t)) for t in T])


def lining(V, T, N, X, ao, some, top=999.):
    """Triangles without the inner layer of skirts, gowns, coats, trouser legs and scarves: in a step it comes through the outer one. Its normals look at the other side of the hem, and another layer lies close behind it. Lids that close a hem from below go too. some = the cloth, by vertex."""
    c = V[T].mean(1); n = N[T].mean(1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); a = ao[T].mean(1); on = some[T].all(1); q = np.flatnonzero(on & (c[:, 1] < top)); b = tree(V, T); gone = np.zeros(len(T), bool)
    for i in q:
        if n[i, 1] < -.6 and top < 999: gone[i] = True; continue
        p = Vector(c[i]); d = Vector(n[i]); h = b.ray_cast(p - d * .02, -d, 4.5)
        if h[0] is None or not on[h[2]] or n[h[2]] @ n[i] > -.3 or b.ray_cast(p + d * .3, d, 70.)[0] is None: continue
        m = Vector(n[h[2]]); gone[i] = a[h[2]] > a[i] + .04 or b.ray_cast(h[0] + m * .3, m, 70.)[0] is None
    # what is left alone among them goes too
    k = weld(V)[T]; E = {}
    for i in q:
        for j in range(3): E.setdefault(tuple(sorted((k[i, j], k[i, (j + 1) % 3]))), []).append(i)
    for _ in range(4):
        near = np.zeros(len(T)); alike = np.zeros(len(T))
        for l in E.values():
            for i in l:
                for j in l:
                    if i != j and n[i] @ n[j] > .3: near[i] += 1; alike[i] += gone[j]
        gone |= (near > 0) & (alike >= np.maximum(2, near * .6))
    return T[~gone], int(gone.sum())


def cloth_of(head, X, U, picture, ph):
    """Vertices of cloth in the picture of a head: a scarf is grey, skin is not. ph = 0 for what is worn always."""
    k = SCARF.get(head); q = (X[:, 0] == (k or -1)) & (ph == 0)
    if k == SKIN: c = picture[np.clip((U[:, 1] * picture.shape[0]).astype(int), 0, picture.shape[0] - 1), np.clip((U[:, 0] * picture.shape[1]).astype(int), 0, picture.shape[1] - 1)]; q &= c[:, 0] < c[:, 2] * 1.42 + .02
    return q


def matched(V, X, U, C, picture, w, hands, e):
    """Hands and arms in the colour of the cheeks."""
    lin = lambda q: (picture[np.clip((U[q, 1] * picture.shape[0]).astype(int), 0, picture.shape[0] - 1), np.clip((U[q, 0] * picture.shape[1]).astype(int), 0, picture.shape[1] - 1)] ** 2.2 * C[q])
    cheek = (X[:, 0] == SKIN) & (V[:, 1] > e - 6) & (V[:, 1] < e - 1.5) & (np.abs(V[:, 0]) > 2.2) & (np.abs(V[:, 0]) < 5) & (V[:, 2] > 5); hand = (X[:, 0] == 0) & (w[:, hands].sum(1) > .8)
    if cheek.sum() < 8 or hand.sum() < 50: return C, None
    f = np.median(lin(cheek), 0) / np.maximum(np.median(lin(hand), 0), 1e-3); g = np.clip(f * .97, .4, 1.6); C = C.copy(); C[X[:, 0] == 0] *= g; return C, g


def drape(V, T, N, w, X, scarf, e, name):
    """Lays the lower part of a scarf on the clothes: nearer to them, never inside, and with their bones, so that it goes with shoulder and chest."""
    _, r, k = np.unique(weld(V), return_index=True, return_inverse=True); k = r[k]; body = T[X[T[:, 0], 0] == 1]; b = tree(V, body); s = np.flatnonzero(scarf); low = ramp(e - V[:, 1], 9, 19); D = np.zeros_like(V); W = w.copy()
    for i in s:
        if low[i] <= 0: continue
        at, n, f, d = b.find_nearest(Vector(V[i]))
        if at is None: continue
        t = body[f]; m = N[t].mean(0); m /= max(np.linalg.norm(m), 1e-9); at = np.array(at); h = (V[i] - at) @ m; side = np.linalg.norm(V[i] - at)
        want = 1. + max(h - 1., 0) * .45 if h > 0 else 1.
        if side < 1e-6 or h < 0: go = at + m * want
        else: go = at + (V[i] - at) / side * (1. + max(side - 1., 0) * .45)
        D[i] = (go - V[i]) * low[i]; q = np.linalg.norm(V[t] - at, axis=1); q = 1 / np.maximum(q, .2); W[i] = w[i] * (1 - low[i]) + (w[t] * (q / q.sum())[:, None]).sum(0) * low[i]
    # even: neighbours in the net move alike. Seams of the picture count as one place
    E = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = k[E[scarf[E].all(1)]]; E = np.unique(np.sort(E, 1), axis=0); E = E[E[:, 0] != E[:, 1]]; D, W = D[k], W[k]
    for _ in range(4):
        for A in (D, W):
            z = np.zeros_like(A); c = np.zeros(len(A))
            for a, bb in ((0, 1), (1, 0)): np.add.at(z, E[:, a], A[E[:, bb]]); np.add.at(c, E[:, a], 1)
            q = c > 0; A[q] = A[q] * .5 + z[q] / c[q, None] * .5
        D, W = D[k], W[k]
    V = V.copy(); w = w.copy(); V[s] += D[s]; w[s] = W[s]
    for i in s:  # evening may have pushed some of it in again
        if low[i] <= .2: continue
        at, n, f, d = b.find_nearest(Vector(V[i])); m = N[body[f]].mean(0); m /= max(np.linalg.norm(m), 1e-9); h = (V[i] - np.array(at)) @ m
        if h < .8 and d < 6: V[i] += m * (.8 - h)
    return V, T, w


def under(V, T, N, X, scarf, e):
    """What a scarf covers goes, with collar and lapels, and the clothes give way at its edge."""
    b = tree(V, T[scarf[T].all(1)]); V = V.copy(); hid = np.zeros(len(V), bool); on = np.isin(X[:, 0], (0, 1)) & (V[:, 1] < e - 6) & (V[:, 1] > e - 80)
    for i in np.flatnonzero(on):
        for out in (N[i], np.array([V[i, 0] * .3, 6., V[i, 2]]) / max(1e-6, np.linalg.norm([V[i, 0] * .3, 6., V[i, 2]]))):  # away from the cloth, and up and away from the body
            h = b.ray_cast(Vector(V[i] - out * 2.5), Vector(out), 9.)
            if h[0] is not None: hid[i] = True; V[i] -= N[i] * max(0, 3.6 - h[3]) * (out is N[i]); break
    k = weld(V); full = hid[T].all(1); edge = np.zeros(k.max() + 1, bool); edge[k[T[~full & on[T].all(1)]]] = True; return V, T[~(full & ~edge[k[T]].any(1))]  # one row stays under its edge


def framed(V, T, X, C, ao, cloth, e):
    """Skin that a scarf frames gets darker towards the cloth, as a face in a hood does."""
    from scipy.spatial import cKDTree
    d = cKDTree(V[cloth]).query(V)[0]; q = (X[:, 0] == SKIN) & ~cloth & (V[:, 1] > e - 14); f = .5 + .5 * ramp(d, .3, 3.2); ao = ao.copy(); ao[q] *= f[q]; return ao
