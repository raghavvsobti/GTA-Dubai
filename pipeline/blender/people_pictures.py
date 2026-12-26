"""Pictures of the avatars for close views. The library has 2048 texels. Here they grow to 4096 with real detail: strands that follow the painted hair, pores and fine lines in the skin. Colour with roughness in alpha, and the relief."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
LUM = np.array([.2126, .7152, .0722], np.float32)


def read(f, size=None, box=False):
    """float32 0..1, row 0 at the top. Channels one by one, so that alpha never touches the colour."""
    im = Image.open(f); L = [c if size is None or c.size == (size, size) else c.resize((size, size), Image.BOX if box else Image.LANCZOS) for c in im.split()]; a = np.stack([np.asarray(c, np.float32) for c in L], -1) / 255; return a if a.shape[-1] > 1 else np.repeat(a, 3, 2)


def write(a, f): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, compress_level=1)


def flow(L, s=2.5):
    """Direction along the lines of a picture, and how clear it is."""
    g = nd.gaussian_filter(L, 1.); x, y = nd.sobel(g, 1), nd.sobel(g, 0); a, b, c = (nd.gaussian_filter(q, s) for q in (x * x, y * y, x * y)); t = .5 * np.arctan2(2 * c, a - b) + np.pi / 2; k = np.sqrt((a - b) ** 2 + 4 * c * c) / (a + b + 1e-9); return np.cos(t), np.sin(t), k


def strands(dx, dy, size, seed=1, steps=11, stride=1.6):
    """Noise pulled along a flow: looks like single hairs. Mean 0, spread 1. dx, dy may be smaller than the result."""
    r = np.random.default_rng(seed); n = r.normal(size=(size, size)).astype(np.float32); n = nd.gaussian_filter(n, .55); z = lambda q: np.array(Image.fromarray(q.astype(np.float32)).resize((size, size), Image.BILINEAR)); X, Y = z(dx), z(dy); k = np.maximum(np.hypot(X, Y), 1e-3); X /= k; Y /= k; out = n.copy(); gy, gx = np.mgrid[0:size, 0:size].astype(np.float32)
    for s in (1, -1):
        px, py = gx.copy(), gy.copy(); ox, oy = X * s, Y * s
        for i in range(steps):
            px += ox * stride; py += oy * stride; ix, iy = np.clip(px, 0, size - 1).astype(np.int32), np.clip(py, 0, size - 1).astype(np.int32); vx, vy = X[iy, ix], Y[iy, ix]; f = np.where(vx * ox + vy * oy < 0, -1, 1).astype(np.float32); ox, oy = vx * f, vy * f; out += n[iy, ix] * (1 - i / steps)
    out -= out.mean(); return out / out.std()


_P = {}
def pores(size, seed=3):
    """Relief of skin as a tile, about 0..1 deep: pores of several sizes and the net of fine lines between them."""
    if size in _P: return _P[size]
    from scipy.spatial import cKDTree
    n = 1024; r = np.random.default_rng(seed); gy, gx = np.mgrid[0:n, 0:n].reshape(2, -1).T[:, ::-1].T; Q = np.column_stack([gx, gy]) + .5; h = np.zeros(n * n, np.float32); w = nd.gaussian_filter(r.normal(size=(2, n, n)), (0, 6, 6), mode='wrap').reshape(2, -1).T; Q = Q + w / w.std() * 1.2
    for step, deep, wide in ((9.5, 1., .33), (6., .5, .30)): m = int(n / step); g = (np.stack(np.meshgrid(np.arange(m), np.arange(m)), -1).reshape(-1, 2) + r.uniform(.05, .95, (m * m, 2))) * n / m; d, _ = cKDTree(g, boxsize=n).query(np.mod(Q, n), k=2, workers=2); h -= deep * smooth(wide * step, .05 * step, d[:, 0]).astype(np.float32) * np.repeat(1, 1); h -= .30 * smooth(.13 * step, 0, d[:, 1] - d[:, 0]).astype(np.float32)
    t = nd.gaussian_filter(h.reshape(n, n), .6, mode='wrap'); k = -(-size // n); _P[size] = np.tile(t, (k, k))[:size, :size]; return _P[size]


def slope(n, h, k):
    """Adds the slope of a height to a relief picture, n in 0..1 with row 0 at the top."""
    v = n[..., :3] * 2 - 1; v[..., 0] -= (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * k; v[..., 1] += (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * k; v /= np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6); return v * .5 + .5


def crisp(a, k=.55): return np.clip(a + k * (a - nd.gaussian_filter(a, (1.2, 1.2, 0))), 0, 1)


def flatten(c, tone, k):
    """Takes painted light and red patches out of the skin, wide ones only. k = how much."""
    q = np.array(Image.fromarray((c * 255).astype(np.uint8)).resize((512, 512), Image.BOX), np.float32) / 255; L = q @ LUM; w = smooth(.35, .6, L / float(tone @ LUM)); g = lambda a: nd.gaussian_filter(a, 22); m = np.stack([g(q[..., i] * w) for i in range(3)], -1) / np.maximum(g(w), .02)[..., None]; f = np.clip(tone / np.maximum(m, .05), .6, 1.6) ** k; f = 1 + (f - 1) * np.clip(g(w) * 2.5, 0, 1)[..., None]; return np.stack([np.array(Image.fromarray(f[..., i].astype(np.float32)).resize(c.shape[:2], Image.BICUBIC)) for i in range(3)], -1)


def head(pic, tone, zone, size=4096, flat=.3):
    """tone = colour of the cheek, 0..1. zone = picture (0..1) of where hair may be, row 0 at the top. Returns colour with roughness, and the relief."""
    c0 = read(pic['head_color'])[..., :3]; L0 = c0 @ LUM; dx, dy, clear = flow(L0); up = lambda q: np.array(Image.fromarray(q.astype(np.float32)).resize((size, size), Image.BICUBIC)); c = crisp(read(pic['head_color'], size)[..., :3]); n = read(pic['head_normal'], size)[..., :3]; z = up(zone.astype(np.float32)); lt = float(tone @ LUM)
    g0 = nd.gaussian_filter(c0, (1.5, 1.5, 0)); red = g0[..., 0] / (g0[..., 1] + .02) - tone[0] / tone[1]; hair = up(smooth(.70, .36, g0 @ LUM / lt) * smooth(.45, .12, red)) * z; c = np.clip(c * (1 + (flatten(c, tone, flat) - 1) * (1 - hair)[..., None]), 0, 1); comb = up(smooth(.22, .62, nd.gaussian_filter(clear, 2))); s = strands(dx * (clear + .02), dy * (clear + .02), size); k = np.clip(s, -2.4, 2.4) * hair * comb; c *= (1 + .13 * k)[..., None]; c += np.maximum(k, 0)[..., None] * .006
    if 'head_specular' in pic: sp = read(pic['head_specular'], size)[..., :3] @ LUM; q = np.percentile(sp[(z > .1)][::97], 97) + 1e-3; sp = np.clip(sp / q, 0, 1.3)
    else: sp = np.full((size, size), .35, np.float32)
    skin = (1 - hair) * smooth(.03, .12, c @ LUM); p = pores(size); c *= (1 + .035 * (p + .25) * skin)[..., None]; rough = .60 - .20 * sp * skin + .03 * (1 - np.clip(p + 1, 0, 1)) * skin; rough = rough * (1 - hair) + (.46 - .04 * k) * hair; n = slope(n, p * skin * (.55 + .45 * sp), .16); n = slope(n, k, .07); return np.dstack([np.clip(c, 0, 1), np.clip(rough, .05, 1)]), n


def body(pic, size=2048, part='body'):
    c = read(pic[part + '_color'], size); a = c[..., 3] if c.shape[2] == 4 else None; c = crisp(c[..., :3], .35); n = read(pic[part + '_normal'], size)[..., :3] if part + '_normal' in pic else np.tile(np.float32([.5, .5, 1]), (size, size, 1)); sp = read(pic[part + '_specular'], size)[..., :3] @ LUM if part + '_specular' in pic else np.zeros((size, size), np.float32); return np.dstack([c, np.clip(1 - sp * 1.5, 0, 1)]), n, a


def locks(pic, size=2048):
    """Hair and lashes cut out by alpha. The colour grows over the edge, so that no dark rim is left."""
    im = read(pic['opacity_color'], size); a = im[..., 3] if im.shape[2] == 4 else np.ones((size, size), np.float32); c = im[..., :3].copy(); m = a > .35
    if m.any() and not m.all(): i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); c = c[i[0], i[1]]
    dx, dy, k = flow(c @ LUM); s = strands(dx * (k + .02), dy * (k + .02), size, 5); c = c * (1 + .16 * np.clip(s, -2, 2) * (c @ LUM < .5))[..., None]; return np.dstack([np.clip(c, 0, 1), a]), slope(np.tile(np.float32([.5, .5, 1]), (size, size, 1)), s, .10)
