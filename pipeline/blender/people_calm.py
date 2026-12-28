"""Pictures of faces for the street, and clothes that cover. The library lit its faces for a close view: in the sun of a street the painted shade in sockets and beard comes on top of the real one."""
import numpy as np


def calm(im):
    """Takes about half of the painted shade out of the face and lifts what is nearly black in brows and beard. Lips, freckles and wrinkles stay."""
    from PIL import Image
    from scipy.ndimage import gaussian_filter
    A = np.asarray(im.convert('RGB'), np.float32) / 255; h, w = A.shape[:2]; y, x = np.mgrid[0:h, 0:w]; u, v = x / w - .5, y / h; d = np.sqrt((u / .185) ** 2 + ((v - .345) / np.where(v < .345, .125, .20)) ** 2); k = np.clip((1.12 - d) / .24, 0, 1); k = (k * k * (3 - 2 * k))[..., None]
    Y = A @ np.float32([.3, .59, .11]); core = (d < .8); m = np.percentile(Y[core], 62); W = (d < 1.15).astype(np.float32); s = .030 * w; B = gaussian_filter(Y * W, s) / np.maximum(gaussian_filter(W, s), 1e-3)
    g = np.where(B < m, (m / np.maximum(B, .05)) ** .50, (m / np.maximum(B, .05)) ** .35); Z = Y * np.minimum(g, 1.7); r = Z / m; r = np.where(r < .70, .70 - (.70 - r) * .66, r); f = np.clip(r * m / np.maximum(Y, .02), .6, 3.2)[..., None]
    # what was black has no colour of its own: it takes some from the skin round it
    tone = np.median(A[core & (Y > m * .9)], 0); lift = np.clip((f - 1.2) / 1.6, 0, .55); O = A * f; O = O * (1 - lift) + (tone / m) * (r * m)[..., None] * lift; return Image.fromarray((np.clip(A * (1 - k) + O * k, 0, 1) * 255 + .5).astype(np.uint8))


def part(V, T, N, U, w, X, C, ao, ph, pick, kind, light, colour):
    """The triangles in pick become another part with vertices of their own."""
    q = T[pick]; j, inv = np.unique(q, return_inverse=True); n = len(V); T = T.copy(); T[pick] = inv.reshape(-1, 3) + n; x = X[j].copy(); x[:, 0] = kind
    if light is not None: x[:, 1] = light
    c = C[j].copy() if colour is None else np.tile(colour, (len(j), 1)); return np.vstack([V, V[j]]), T, np.vstack([N, N[j]]), np.vstack([U, U[j]]), np.vstack([w, w[j]]), np.vstack([X, x]), np.vstack([C, c]), np.append(ao, np.maximum(ao[j], .7)), np.append(ph, ph[j])


def cover(name, body, V, T, N, U, w, X, C, ao, ph, picture, e):
    """A blouse under a jacket with a low neckline, and trousers in place of bare legs under a short skirt."""
    P = V[T].mean(1); bare = np.isin(X[T, 0], (0, 7)).all(1) & (ph[T] == 0).all(1); h, wd = picture.shape[:2]; at = lambda j: picture[np.clip((U[j, 1] * h).astype(int), 0, h - 1), np.clip((U[j, 0] * wd).astype(int), 0, wd - 1)] ** 2.2
    got = (V, T, N, U, w, X, C, ao, ph)
    if name == 'f_party_02':
        q = bare & (P[:, 1] < e * .56) & (P[:, 1] > 9) & (np.abs(P[:, 0]) < 32); c = np.median(at(np.unique(T[q])), 0); got = part(*got, q, 2, float(c @ np.float32([.2126, .7152, .0722])), None)
    if name in ('business_f04', 'f_a08'):
        top = e - (13.5 if name == 'business_f04' else 16); q = bare & (P[:, 1] < top - np.maximum(0, 4 - np.abs(P[:, 0])) * .5) & (P[:, 1] > e * .62) & (np.abs(P[:, 0]) < 11) & (P[:, 2] > 0); c = np.median(at(np.unique(T[q])), 0) if q.any() else np.ones(3); got = part(*got, q, 4, None, np.minimum(np.float32([.74, .72, .68]) / np.maximum(c, .05), 4)) if q.any() else got
    return got
