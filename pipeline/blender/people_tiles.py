"""Small pictures and shapes made in code: the iris, the threads of the cloth, glasses."""
import numpy as np

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); unit = lambda v: np.asarray(v, float) / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
KINDS = ('poplin', 'jersey', 'denim', 'twill', 'grain'); NAMES = ['iris_c'] + ['beard_c'] + [f'weave_{k}_{s}' for k in KINDS for s in 'cn']


def fbm(P, f, seed=0, octaves=4):
    """Smooth noise at points, about -1..1. f = waves per cm."""
    from scipy.ndimage import map_coordinates
    g = np.random.default_rng(seed).normal(size=(48, 48, 48)).astype(np.float32); out = 0; a = 1
    for o in range(octaves): out = out + a * map_coordinates(g, (P * f * 2 ** o + o * 7.3).reshape(-1, 3).T, order=1, mode='grid-wrap').reshape(P.shape[:-1]); a *= .5
    return out / 1.6


def iris(d, seed=2):
    """Colour of the eyeball for unit directions d around z = forward (N, 3)."""
    r = np.random.default_rng(seed); a = np.arccos(np.clip(d[:, 2], -1, 1)); R = a / .50; t = np.arctan2(d[:, 1], d[:, 0]); T = np.stack([np.cos(t) * 3, np.sin(t) * 3, 0 * t], -1); fib = fbm(np.stack([np.cos(t) * 17, np.sin(t) * 17, R * 2.2], -1), 1.0, 51, 3); fib2 = fbm(np.stack([np.cos(t) * 2.4, np.sin(t) * 2.4, R * 2.], -1), 1.0, 52, 2); pup = .34; q = np.clip((R - pup) / (1 - pup), 0, 1)
    k = np.array([.062, .026, .011]) * (1 + .60 * fib[:, None]) * (1 + .3 * fib2[:, None]); k = k * (1 + 1.1 * np.exp(-((q - .22) / .13) ** 2)[:, None] * [1.2, .9, .6]); k *= (1 - .78 * smooth(.72, 1.02, R))[:, None]; k *= smooth(pup - .03, pup + .05, R)[:, None] * .97 + .03
    s = np.array([.50, .465, .43]) * (1 - .10 * smooth(1.3, 3.2, R)[:, None] * [.2, 1, 1.1]); v = np.abs(fbm(d * 5.5 + 2 * fbm(d, 2.2, 54, 2)[:, None], 1.1, 53, 3)); s = s * (1 - .30 * (smooth(.045, .0, v) * smooth(1.35, 2.6, R))[:, None] * [.25, 1, 1]); e = smooth(.94, 1.07, R)[:, None]; return k * (1 - e) + s * e


def relief(nrm, h, uvcm, k=1.):
    """Adds the slope of a height picture (cm) to tangent space normals in 0..1. uvcm = cm per texel."""
    n = nrm * 2 - 1; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * uvcm) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * uvcm) * k; n = np.stack([n[..., 0] - gx * n[..., 2], n[..., 1] - gy * n[..., 2], n[..., 2]], -1); return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6) * .5 + .5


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
    s, w, h = weave(kind, size); cm = 1 / dict(poplin=.42, jersey=.36, denim=.30, twill=.36, grain=.30)[kind] / size; f = np.dstack([np.full((size, size, 2), .5, np.float32), np.ones((size, size), np.float32)]); return np.dstack([s] * 3), w, relief(f, h.astype(np.float32), cm)


def merge(l):
    n = 0; T = []
    for q in l: T.append(q['T'] + n); n += len(q['V'])
    K = [k for k in l[0] if k != 'T' and all(k in q for q in l)]; return dict(T=np.vstack(T), **{k: np.concatenate([q[k] for q in l]) for k in K})


def glasses():
    """Frame, bridge and temples. Lenses come as a second piece."""
    def pipe(P, r, closed=False, n=6):
        P = np.asarray(P, float); D = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else unit(np.gradient(P, axis=0)); U = unit(np.cross(D, [0.02, 1, .03])); W = np.cross(U, D); a = np.arange(n) / n * 2 * np.pi; V = (P[:, None] + (np.cos(a)[None, :, None] * U[:, None] * r[0] + np.sin(a)[None, :, None] * W[:, None] * r[1])).reshape(-1, 3); m = len(P); i = np.arange(m if closed else m - 1); T = []
        for k in range(n): j = (k + 1) % n; b = (i + 1) % m; T += [np.column_stack([i * n + k, b * n + k, b * n + j]), np.column_stack([i * n + k, b * n + j, i * n + j])]
        return dict(V=V, T=np.vstack(T), N=unit(V - np.repeat(P, n, 0)))
    a = np.arange(28) / 28 * 2 * np.pi; s = lambda v, p=.62: np.sign(v) * np.abs(v) ** p; f = []; L = []
    for sd in (1, -1):
        R = np.column_stack([(3.35 + 2.55 * s(np.cos(a))) * 1.0, -.30 + 1.95 * s(np.sin(a)) - .16 * np.cos(a), 2.15 - .055 * (2.55 * s(np.cos(a)) + .6) ** 2 * (np.cos(a) > 0)]); R[:, 0] *= sd; f.append(pipe(R, (.24, .17), True)); c = R.mean(0) + [0, 0, .12]; k = len(R); i = np.arange(k); T = np.column_stack([i, (i + 1) % k, np.full(k, k)]); V = np.vstack([R, c]); T = T if sd > 0 else T[:, ::-1]; L.append(dict(V=V, T=T, N=np.tile([0, 0, 1.], (k + 1, 1)))); f.append(pipe([[5.85 * sd, .35, 1.70], [6.75 * sd, .45, 1.1], [7.35 * sd, .35, -1.6], [7.6 * sd, .1, -6.4], [7.7 * sd, -.4, -8.8], [7.5 * sd, -1.9, -10.4]], (.11, .30)))
    f.append(pipe([[-.95, .15, 2.15], [-.4, .5, 2.42], [.4, .5, 2.42], [.95, .15, 2.15]], (.19, .17))); return merge(f), merge(L)


def beard(f):
    """Beard of one avatar as a layer for all male heads, whose pictures have the same layout: brightness of the strands and, in alpha, where they are."""
    from PIL import Image
    from scipy import ndimage as nd
    c = np.asarray(Image.open(f).convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32) / 255; L = c @ [.2126, .7152, .0722]; Y, X = np.mgrid[0:1024, 0:1024] / 1024; soft = nd.gaussian_filter(L, 3); a = smooth(.42, .24, soft); red = nd.gaussian_filter(c[..., 0] - c[..., 1], 3); a = a * smooth(.27, .20, red); a *= smooth(.300, .375, Y) * smooth(.555, .485, Y) * smooth(.235, .195, np.abs(X - .5)); a *= 1 - np.exp(-(((X - .5) / .050) ** 4 + ((Y - .412) / .013) ** 4)); a *= smooth(.368, .378, Y + .2 * np.maximum(np.abs(X - .5) - .05, 0)); m = nd.gaussian_filter(L, 12); s = np.clip(.5 + (L - m) * 4, 0, 1); a = nd.gaussian_filter(a, 5); r = nd.gaussian_filter(np.random.default_rng(7).normal(size=a.shape), (1.6, .7)); r /= r.std(); return np.dstack([s, s, s, np.clip(a + (r * .30 + (s - .5) * .6) * 4 * a * (1 - a), 0, 1)])


def write(tmp, root):
    import glob, os
    from PIL import Image
    S = 1024; q = (np.arange(S) + .5) / S * 2 - 1; X, Y = np.meshgrid(q, q); r = np.hypot(X, Y); a = r * 1.62; k = np.sin(a) / np.maximum(r, 1e-6); out = dict(iris_c=np.clip(iris(np.stack([X * k, Y * k, np.cos(a)], -1).reshape(-1, 3)).reshape(S, S, 3), 0, 1) ** (1 / 2.2))
    for n in KINDS: c, w, m = weave_pictures(n); out[f'weave_{n}_c'] = np.dstack([c, w]) if n == 'denim' else c; out[f'weave_{n}_n'] = m
    out['beard_c'] = beard(glob.glob(f'{glob.escape(root)}/Assets/Avatars/Adults/Male_Adult_19/Textures/*head_color*')[0])[::-1]
    for n, v in out.items():
        for s in (1024, 512): os.makedirs(f'{tmp}/{s}', exist_ok=True); b = v if s == S else v.reshape(s, 2, s, 2, -1).mean((1, 3)); Image.fromarray((np.clip(b[::-1], 0, 1) * 255 + .5).astype(np.uint8)).save(f'{tmp}/{s}/{n}.png')
