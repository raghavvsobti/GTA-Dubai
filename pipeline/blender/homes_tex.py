"""Tileable PBR sets for the five homes, built from height fields. No photo pixels go in.

  python homes_tex.py OUT [set ...]

Every set writes <set>_albedo.png and <set>_nra.png (normal x, normal y with +Y up, roughness, occlusion). SETS gives the size of a tile in metres and in pixels.
"""
import os, re, sys
import numpy as np
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../art/textures/make_textures.py')
SETS = {  # metres, pixels
    'oak_wide': (2.4, 4096), 'porcelain': (2.4, 4096), 'calacatta': (2.4, 4096), 'ceramic': (2.0, 2048), 'veneer': (1.6, 2048), 'slab': (2.0, 2048), 'rug': (.8, 2048),
    'linen': (.24, 1024), 'boucle': (.32, 1024), 'zellige': (.6, 1024), 'cane': (.16, 1024),
}
K = {'__name__': 'k'}; argv, sys.argv = sys.argv, ['x', sys.argv[1] if len(sys.argv) > 1 else '/tmp', '4096']
s = open(SRC).read(); exec(compile(s[:s.index('def asphalt()')], SRC, 'exec'), K); sys.argv = argv
noise, cells, rnd, blur, save, S, mix, rgb = (K[k] for k in ('noise', 'cells', 'rnd', 'blur', 'save', 'S', 'mix', 'rgb')); F = np.float32


def grid():
    n = K['N']; a = (np.arange(n, dtype=F) + .5) / n; return np.meshgrid(a, a)  # u, v in 0..1, v runs down
def warp(a, dx, dy):
    """Read a tile at shifted places, whole pixels are enough at these sizes."""
    n = K['N']; y, x = np.mgrid[0:n, 0:n]; return a[(y + np.asarray(dy)).astype(np.int32) % n, (x + np.asarray(dx)).astype(np.int32) % n]


def grain(seed, rings=26, along=.05):
    """Long wood grain along u, the sets turn it to v at the end: growth bands bent by slow noise, pores and flecks. 0..1 bands, pores, tone."""
    U, V = grid(); bend = noise(seed, 1, 7, 2.2, 6., 1.); fine = noise(seed + 1, 40, 900, .8, 26., 1.); ph = V * rings + bend * 1.5 + noise(seed + 2, 6, 60, 1.6, 12., 1.) * .16
    t = ph - np.floor(ph); band = np.where(t < .82, (t / .82) ** 2.2, (1 - t) / .18).astype(F); pores = S(1.35, 2.3, noise(seed + 3, 220, 1500, 0., 22., 1.)) * (.35 + .65 * band); return band, pores, fine


def oak_wide():
    """Engineered oak, planks 200 mm wide and 1.2 m long, brushed and oiled."""
    U, V = grid(); n = K['N']; rows = 12; r = (V * rows).astype(int); off = np.random.default_rng(3).permutation(12) / 12; x = (U * 2 + off[r]) % 2; k = x.astype(int); ids = r * 2 + k; fx, fy = (x - k) * 1.2, (V * rows - r) * .2
    band, pores, fine = grain(11); R = np.random.default_rng(5); sx, sy = (R.random(24) * n).astype(int)[ids], (R.random(24) * n).astype(int)[ids]; band, pores, fine = (warp(a, sx, sy) for a in (band, pores, fine))
    e = np.minimum(np.minimum(fx, 1.2 - fx), np.minimum(fy, .2 - fy)).astype(F); bev = S(.0002, .0022, e); knot = noise(17, 2, 9, 1.)
    c = mix(rgb(.47, .315, .185), rgb(.335, .205, .112), (band * .55 + .12 * np.clip(fine, -2, 2) + .12)[..., None].clip(0, 1)); c *= (.86 + .28 * rnd(ids, 7))[..., None]; c *= mix(rgb(1.03, 1, .95), rgb(.97, 1, 1.06), rnd(ids, 8)[..., None]); c *= (1 - .42 * pores)[..., None] * (1 + .03 * knot)[..., None]; c *= (.25 + .75 * bev)[..., None]
    h = bev * .0011 - pores * .00010 - band * .00006 + fine * .000012; save('oak_wide', 2.4, h.T, c.transpose(1, 0, 2), (.47 + .10 * band + .16 * pores + .02 * fine).T)
def veneer():
    """Flat cut veneer with a satin finish. Neutral light oak, the material tints it."""
    band, pores, fine = grain(31, 22); c = mix(rgb(.60, .47, .34), rgb(.44, .32, .21), (band * .6 + .10 * np.clip(fine, -2, 2) + .1)[..., None].clip(0, 1)) * (1 - .35 * pores)[..., None]; save('veneer', 1.6, (-pores * .00005 - band * .00002).T, c.transpose(1, 0, 2), (.42 + .08 * band + .1 * pores).T)
def tiles(n, size, gap, seed, tilt=.0004):
    U, V = grid(); x, y = U * n, V * n; ix, iy = x.astype(int), y.astype(int); ids = iy * n + ix; q = size / n; e = np.minimum(np.minimum(x - ix, 1 - x + ix), np.minimum(y - iy, 1 - y + iy)).astype(F) * q; body = S(gap * .5, gap * .5 + .0012, e)
    return ids, body, ((rnd(ids, seed) - .5) * (x - ix - .5) + (rnd(ids, seed + 1) - .5) * (y - iy - .5)).astype(F) * tilt
def porcelain():
    """Polished 60 by 60 cream porcelain, the floor of most flats in Dubai."""
    U, V = grid(); ids, body, t = tiles(4, 2.4, .002, 1); n = K['N']; R = np.random.default_rng(9); sx, sy = (R.random(16) * n).astype(int)[ids], (R.random(16) * n).astype(int)[ids]
    cloud = warp(noise(41, 2, 22, 1.9), sx, sy); v = U * 3 + V * 2 + noise(42, 1.5, 40, 2.) * .3; v = np.abs(v - np.floor(v) - .5); vein = warp(np.exp(-v * 60) + .35 * np.exp(-v * 9), sx, sy) * S(-.2, 1.2, warp(noise(43, 2, 9, 1.4), sx, sy)); speck = noise(44, 300, 1800, .4)
    c = rgb(.70, .635, .545) * (1 + .035 * cloud + .008 * speck)[..., None]; c = mix(c, rgb(.56, .475, .375), (vein * .35)[..., None]); c *= (.975 + .05 * rnd(ids, 3))[..., None]; c = mix(rgb(.42, .37, .31) * (1 + .06 * speck)[..., None], c, body[..., None])
    save('porcelain', 2.4, body * .0009 + t * body + noise(45, 2, 14, 2.) * .00002, c, mix(.78, .14 + .02 * np.clip(cloud, -2, 2), body))
def calacatta():
    """Large white marble, 1.2 m slabs, grey and golden veins."""
    ids, body, t = tiles(2, 2.4, .0012, 1); n = K['N']; R = np.random.default_rng(4); sx, sy = (R.random(4) * n).astype(int)[ids], (R.random(4) * n).astype(int)[ids]; c, r = _marble(sx, sy); c = mix(rgb(.52, .50, .47), c, body[..., None]); save('calacatta', 2.4, body * .0006 + t * body * .5, c, mix(.7, r, body))
def _marble(sx=0, sy=0):
    """Long diagonal veins: bent plane waves with a changing width, soft clouds beside them and fine golden branches."""
    U, V = grid(); W = noise(61, 1, 4, 2.6) * .11 + noise(62, 4, 60, 2.0) * .016 + noise(60, 40, 400, 1.6) * .004; c = rgb(.835, .82, .79) * (1 + .02 * noise(63, 1, 10, 2.))[..., None]; r = np.full_like(U, .10)
    for q, (a, b, amp, w, col, k) in enumerate(((1, 2, 1., .020, (.30, .285, .265), .78), (2, 1, .8, .008, (.50, .43, .33), .6), (-1, 3, .9, .006, (.45, .42, .39), .5), (3, 4, .7, .0035, (.55, .45, .31), .55))):
        ph = U * a + V * b + W * amp * (1 + q * .3) + noise(65 + q, 2, 14, 2.) * .025 + q * .37; d = np.abs(ph - np.floor(ph) - .5); m = S(-1.6, 1.1, noise(70 + q, 1, 7, 1.5)); wide = w * (.25 + 1.5 * m * S(-1, 1.5, noise(75 + q, 6, 50, 1.4)))
        v = np.exp(-(d / (wide + 1e-4)) ** 1.3) * (.15 + .85 * m) * k; haze = np.exp(-d / (.035 + .07 * m)) * m * (.30 if q < 1 else .10); c = mix(c, rgb(.62, .605, .585), haze[..., None]); c = mix(c, rgb(*col), v[..., None]); r = r + .05 * v
    return warp(c, sx, sy), warp(r, sx, sy)
def slab():
    """The same marble without joints, for worktops and tables."""
    c, r = _marble(); save('slab', 2.0, noise(65, 1, 6, 2.) * .00001, c, r)
def ceramic():
    """Older 40 by 40 floor tiles with a speckled matt glaze and grey joints."""
    ids, body, t = tiles(5, 2.0, .004, 1, .0008); sp = noise(71, 90, 700, .5); m = noise(72, 5, 60, 1.6); c = rgb(.60, .53, .44) * (1 + .05 * m)[..., None]; c = mix(c, rgb(.38, .30, .22), (S(1.1, 1.9, sp) * .5)[..., None]) * (.95 + .10 * rnd(ids, 3))[..., None]; c = mix(rgb(.33, .30, .265) * (1 + .1 * sp)[..., None], c, body[..., None])
    save('ceramic', 2.0, body * .0014 + t * body + sp * .00001, c, mix(.88, .34 + .05 * np.clip(m, -2, 2), body))
def zellige():
    """Small glazed wall tiles, 60 by 200 mm, stacked upright. White, the material tints them."""
    U, V = grid(); x, y = U * 10, V * 3; ix, iy = x.astype(int), y.astype(int); ids = iy * 10 + ix; e = np.minimum(np.minimum(x - ix, 1 - x + ix) * .06, np.minimum(y - iy, 1 - y + iy) * .2).astype(F); body = S(.0007, .0035, e); m = noise(81, 4, 30, 1.6); t = ((rnd(ids, 1) - .5) * (x - ix - .5) * .0012 + (rnd(ids, 2) - .5) * (y - iy - .5) * .002).astype(F)
    c = rgb(.80, .79, .76) * (.86 + .22 * rnd(ids, 3))[..., None] * (1 + .03 * m)[..., None]; c = mix(rgb(.62, .60, .56), c, S(.2, .8, body)[..., None]); save('zellige', .6, body * .0022 + t * body + m * .00012 * body, c, mix(.8, .12 + .03 * np.clip(m, 0, 2), body))
def weave(n, seed, slub=.35, over=1, bend=.10):
    """Plain weave with n threads per tile. Height 0..1, warp or weft on top, thread ids."""
    U, V = grid(); wob = noise(seed, 3, 40, 1.4) * bend; x, y = U * n + wob, V * n + noise(seed + 1, 3, 40, 1.4) * bend; ix, iy = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = x - ix, y - iy; up = ((ix // over + iy // over) % 2).astype(F)
    tw = 1 + slub * (noise(seed + 2, 8, 120, 1.2, .08, 1.) * .3); a, b = np.sqrt(np.clip(1 - ((fx - .5) * 2.1 / tw) ** 2, 0, 1)), np.sqrt(np.clip(1 - ((fy - .5) * 2.1 / tw) ** 2, 0, 1)); lift = np.cos((y - .5) * np.pi) ** 2, np.cos((x - .5) * np.pi) ** 2
    ha, hb = a * (.45 + .55 * up * lift[0] + .1 * (1 - up)), b * (.45 + .55 * (1 - up) * lift[1] + .1 * up); h = np.maximum(ha, hb).astype(F); return h, ha > hb, ix % n, iy % n
def linen():
    h, a, i, j = weave(150, 91, .9); R = np.random.default_rng(1); q = np.where(a, R.random(150)[i], R.random(150)[j]).astype(F); f = noise(94, 200, 500, .2); c = rgb(.80, .79, .77) * (.80 + .20 * h)[..., None] * (.92 + .12 * q)[..., None] * (1 + .04 * f)[..., None]; save('linen', .24, blur(h, 3) * .00022 + f * .000008, c, .90 + .04 * (1 - h), ao_k=.6)
def boucle():
    """Looped upholstery cloth."""
    d, b, i = cells(101, 62, .95, .5); d2, b2, i2 = cells(105, 110, .95, .4); l = np.sqrt(np.clip(1 - (d / .72) ** 2, 0, 1)); m = np.sqrt(np.clip(1 - (d2 / .75) ** 2, 0, 1)); tw = noise(103, 120, 420, .3); h = np.maximum(l * (.6 + .4 * rnd(i, 1)), m * .7 * (.5 + .5 * rnd(i2, 2))).astype(F) + tw * .05
    c = rgb(.80, .775, .73) * (.62 + .40 * h.clip(0, 1))[..., None] * (.93 + .14 * rnd(i, 4))[..., None]; save('boucle', .32, blur(h, 4) * .0021, c, .95, ao_k=.8, nk=.8)
def rug():
    """Hand tufted wool: short pile in soft rows with a carved line pattern."""
    U, V = grid(); d, b, i = cells(111, 210, .9, .4); p = np.sqrt(np.clip(1 - (d / .8) ** 2, 0, 1)); f = noise(112, 200, 900, .4); row = .5 + .5 * np.cos(V * 64 * 2 * np.pi + noise(113, 3, 20, 1.5) * .5); big = noise(114, 2, 14, 1.8)
    h = p * .0016 + row * .0009 + big * .0006; c = rgb(.72, .68, .61) * (.66 + .30 * p + .10 * row)[..., None] * (.92 + .16 * rnd(i, 2))[..., None] * (1 + .05 * f + .04 * big)[..., None]; save('rug', .8, h, c, .96, ao_k=.8)
def cane():
    """Cane webbing for chairs and lamp shades: flat strips over a dark ground."""
    h, a, i, j = weave(16, 141, 0, 1, .015); f = noise(144, 60, 420, .5) * .6; h = blur(h, 14); c = mix(rgb(.16, .10, .055), rgb(.60, .43, .245), S(.25, .7, h)[..., None]) * (1 + .07 * f)[..., None]; save('cane', .16, h * .0011, c, .55)


if __name__ == '__main__':
    for name in sys.argv[2:] or SETS: K['N'] = SETS[name][1]; globals()[name]()
