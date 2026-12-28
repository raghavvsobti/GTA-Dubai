"""The writing on the Museum of the Future as one distance field over the whole ring: 4096 x 1024, once around the ring, once around the tube (see sights_icons_ring.py). It repeats without a seam in both directions.

  python pipeline/blender/sights_icons_script.py <folder of the npm package @fontsource/amiri> <out.png>
  basisu -ktx2 -mipmap -linear -q 255 -max_endpoints 16128 -max_selectors 16128 <out.png> -output_file public/assets/textures/museum_script.ktx2

Red, green and blue are the same: 0.5 is the edge of a letter, 1.0 lies REACH metres inside, 0.0 as far outside.
Words: the lines of Sheikh Mohammed bin Rashid Al Maktoum about the future that stand on the real wall, as published in many articles. The artist Mattar bin Lahej wrote them there by hand.
Here the letters come from the open font Amiri Bold (SIL OFL 1.1), stretched and curved, and the small signs between them are drawn below. Their places are our own. Nothing is traced from a photo.
"""
import sys, io, os
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sights_icons_ring import SIZE, grid, normals

REACH = 0.6; PX = 40; ALEF = 0.62  # metres of the field, pixels per unit of the strip, height of an alef as a share of the font size
A = 'المستقبل سيكون لمن يستطيع تخيّله وتصميمه وتنفيذه'; B = 'المستقبل لا ينتظر المستقبل يمكن تصميمه وبناؤه اليوم'; C = 'لن نعيش مئات السنين ولكن يمكن أن نبدع شيئًا يستمر لمئات السنين'; D = 'سرّ تجدّد الحياة وتطوّر الحضارة وتقدّم البشرية هو في كلمة واحدة الابتكار'; LINES = (A, B, C, D)
FONT = None


def font(px):
    global FONT
    if FONT is None: FONT = io.BytesIO(); t = TTFont(f'{sys.argv[1]}/files/amiri-arabic-700-normal.woff2'); t.flavor = None; t.save(FONT)
    FONT.seek(0); return ImageFont.truetype(FONT, px, layout_engine=ImageFont.Layout.RAQM)


def strip(text, bold=0.012, tall=1.18):
    """One line as a distance field in units of its alef: array, pixels per unit, row of the baseline."""
    k = int(PX / ALEF); F = font(k * 2); o = dict(direction='rtl', language='ar'); pad = k; x0, y0, x1, y1 = F.getbbox(text, anchor='ls', **o)
    im = Image.new('L', (x1 - x0 + 4 * pad, y1 - y0 + 4 * pad)); ImageDraw.Draw(im).text((2 * pad - x0, 2 * pad - y0), text, font=F, fill=255, anchor='ls', **o)
    im = im.resize((im.width // 2, int(im.height / 2 * tall)), Image.LANCZOS); a = np.asarray(im) > 127; d = (edt(a) - edt(~a)) / PX + bold; return d.astype(np.float32), (2 * pad - y0) / 2 * tall


def sign(draw, w=3.0):
    """A small sign, drawn on a square of w units."""
    n = 192; im = Image.new('L', (n, n)); draw(ImageDraw.Draw(im), lambda x, y: (n / 2 + x * n / w, n / 2 - y * n / w), n / w); a = np.asarray(im) > 127; return ((edt(a) - edt(~a)) * w / n).astype(np.float32), w


def brush(P, r):  # a stroke that swells and thins: points and radii, smoothed
    def f(d, at, k):
        q = np.linspace(0, 1, len(P)); u = np.linspace(0, 1, 80); X = np.array(P, float); o = np.stack([np.polyval(np.polyfit(q, X[:, i], min(len(P) - 1, 4)), u) for i in (0, 1)], 1); R = np.interp(u, np.linspace(0, 1, len(r)), r)
        for (x, y), s in zip(o, R): a, b = at(x, y); d.ellipse((a - s * k, b - s * k, a + s * k, b + s * k), fill=255)
    return f


def rhomb(*C):
    def f(d, at, k):
        for x, y, s in C: d.polygon([at(x - .92 * s, y - .30 * s), at(x + .16 * s, y - .86 * s), at(x + .92 * s, y + .30 * s), at(x - .16 * s, y + .86 * s)], fill=255)
    return f


def both(*F): return lambda *a: [f(*a) for f in F]


SIGNS = dict(  # each reaches about one unit from its middle
    leaf=brush([(-.95, -.30), (-.4, -.16), (.2, .06), (.95, .42)], (.03, .13, .16, .03)),
    hook=brush([(-.10, .95), (-.24, .30), (-.10, -.45), (.45, -.75), (.62, -.40)], (.04, .15, .17, .13, .03)),
    vee=both(brush([(-.75, .55), (-.35, .35), (-.05, -.50)], (.05, .17, .06)), brush([(-.05, -.50), (.18, .30), (.55, .62), (.92, .35)], (.06, .15, .15, .03))),
    curl=brush([(.75, .62), (.05, .80), (-.55, .25), (-.35, -.50), (.55, -.62)], (.03, .14, .17, .14, .03)),
    dot=rhomb((0, 0, .8)), dots=rhomb((-.52, -.12, .52), (.52, .12, .52)), three=rhomb((-.52, -.35, .5), (.52, -.15, .5), (0, .58, .5)))


def write(out, scale=1):
    nu, nv = SIZE[0] // scale, SIZE[1] // scale; G = grid(nu, nv); N = normals(G); G, N = G[:nu, :nv], N[:nu, :nv]; X = G.reshape(-1, 3); M = N.reshape(-1, 3); F = np.full(len(X), -9.0, np.float32); T = np.degrees(2 * np.pi * np.arange(nu) / nu)
    fine = grid(720, 256); fn = normals(fine); ft = np.linspace(0, 360, 721)

    def lay(P, U, text, size, bold=0.012, reach=1.35, start=0.0):
        """Text along a line on the skin. P: points from the right end of the line to its left end as seen from outside, U: up at each point, size: height of an alef in metres, one number or one per point."""
        P, U = np.asarray(P), np.asarray(U); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); q = np.linspace(0, s[-1], max(int(s[-1] / .15), 8)); z = np.interp(q, s, np.broadcast_to(np.asarray(size, float), s.shape)); P = np.stack([np.interp(q, s, P[:, i]) for i in range(3)], 1); U = np.stack([np.interp(q, s, U[:, i]) for i in range(3)], 1); w = np.hanning(min(int(z.max() * 5) * 2 + 1, len(q) // 2 * 2 - 1)); w /= w.sum(); soft = lambda v: np.stack([np.convolve(np.pad(v[:, i], len(w) // 2, 'reflect', reflect_type='odd'), w, 'valid') for i in range(3)], 1); P, U = soft(P), soft(U); U /= np.linalg.norm(U, axis=1, keepdims=True)
        run = np.concatenate([[0], np.cumsum(np.diff(q) / z[1:])]); t = text
        while strip(t)[0].shape[1] / PX - 3 / ALEF < run[-1] - .8 and len(t) < 400: t += ' ' + text
        words = t.split(' ')
        while len(words) > 1 and strip(' '.join(words))[0].shape[1] / PX - 3 / ALEF > run[-1] + .3: words.pop()
        a, base = strip(' '.join(words), bold); have = a.shape[1] / PX - 2.8 / ALEF; k = have / run[-1]; run = run * k; z = z / max(k, .8) if k > 1.25 else z
        d, j = cKDTree(P).query(X, distance_upper_bound=float(z.max()) * reach * 1.3); m = np.isfinite(d); i = np.nonzero(m)[0]; j = j[m]; ok = (j > 0) & (j < len(P) - 1); i, j = i[ok], j[ok]; D = X[i] - P[j]; e0, e, e1 = (((X[i] - P[j + o]) ** 2).sum(1) for o in (-1, 0, 1)); part = np.clip(.5 * (e0 - e1) / np.maximum(e0 - 2 * e + e1, 1e-6), -.5, .5); up = (D * U[j]).sum(1); h = np.sign(up) * np.linalg.norm(D, axis=1) / z[j]
        c = a.shape[1] - (run[j] + part * (run[j + 1] - run[j - 1]) / 2 + 1.4 / ALEF) * PX; r = base - h * PX; v = map_coordinates(a, [r, c], order=1, cval=-9) * z[j]; F[i] = np.maximum(F[i], v)

    def level(z, v0, v1, n=90):  # a level line around the thick end, from the front past the north east end to the back
        P, V = [], []; k = np.r_[540:720, 0:181]
        for v in np.linspace(v0, v1, n): c = v * 256; i = int(c); f = c - i; Q = fine[k, i] * (1 - f) + fine[k, min(i + 1, 256)] * f; o = np.argsort(Q[:, 2]); P.append([np.interp(z, Q[o, 2], Q[o, b]) for b in range(3)]); V.append(c)
        P = np.array(P); d, j = cKDTree(fine.reshape(-1, 3)).query(P); W = fn.reshape(-1, 3)[j]; U = np.array([0, 0, 1.]) - W * W[:, 2:]; return P, U

    def along(t0, t1, v, out):  # a line along an arm; out: +1 where up points away from the hole on the front (v below a half)
        t = np.linspace(t0, t1, 80); c = v * 256; i = int(c); f = c - i; pick = lambda A, i: np.stack([np.interp(t, ft, A[:, i, b], period=360) for b in range(3)], 1); P = pick(fine, i) * (1 - f) + pick(fine, i + 1) * f; W = pick(fn, i); E = np.gradient(P, axis=0); U = np.cross(W, E); U *= np.sign((U * (pick(fine, i + 3) - pick(fine, max(i - 3, 0)))).sum(1, keepdims=True)) * out; return P, U

    def across(z, v0, v1, n=40):  # a level line across the slim south west end, from its right (back) to its left (front)
        P = []; k = np.arange(250, 451)
        for v in np.linspace(v0, v1, n): Q = fine[k, int(round(v * 256))]; o = np.argsort(Q[:, 2]); P.append([np.interp(z, Q[o, 2], Q[o, b]) for b in range(3)])
        P = np.array(P); d, j = cKDTree(fine.reshape(-1, 3)).query(P); W = fn.reshape(-1, 3)[j]; return P, np.array([0, 0, 1.]) - W * W[:, 2:]

    taper = lambda big, n=90, lo=.55: big * np.interp(np.linspace(0, 1, n), [0, .12, .88, 1], [lo, 1, 1, lo])
    long = lambda t: t.replace('المستقبل', 'المستقبـــل').replace('سيكون', 'سيكـــون').replace('ينتظر', 'ينتـــظر').replace('الحياة', 'الحيـــاة').replace('الابتكار', 'الابتكـــار').replace('يمكن', 'يمكـــن').replace('الحضارة', 'الحضـــارة').replace('البشرية', 'البشـــرية').replace('السنين', 'السنيـــن').replace('تصميمه', 'تصميـــمه').replace('يستطيع', 'يستطيـــع')
    A, B, C, D = (long(t) for t in LINES)
    # the thick end: four great lines
    for z, v0, v1, big, text in ((62.0, .13, .87, 9.5, B), (45.5, .10, .90, 12.5, A), (29.0, .10, .90, 11.5, D), (18.5, .18, .82, 6.0, C)): lay(*level(z, v0, v1), text, taper(big), -.022)
    # the arms: front, back and outer rim
    for a in ((137, 62, .215, 1, 6.4, C), (132, 70, .345, 1, 6.6, A), (62, 137, .785, -1, 6.4, B), (70, 132, .655, -1, 6.6, D), (120, 64, .50, 1, 6.0, D)): lay(*along(*a[:4]), a[5], a[4], -.02)
    for a in ((222, 292, .20, -1, 5.4, B), (222, 288, .375, -1, 5.8, C), (292, 222, .80, 1, 5.4, A), (288, 222, .625, 1, 5.8, D)): lay(*along(*a[:4]), a[5], a[4], -.02)
    # the slim end, read from the south west
    for z, big, text in ((52.5, 8.0, 'المستقبل'), (41.0, 9.0, 'لا ينتظر'), (29.0, 7.6, long('الابتكار'))): lay(*across(z, .74, .26), text, big, -.022)
    # inside the hole
    for a in ((300, 60, .07, 1, 2.6, C), (62, 300, .93, -1, 2.6, D)):
        t = np.linspace(a[0] - 360 if a[0] > a[1] else a[0], a[1], 9) if a[0] > a[1] else np.linspace(a[0], a[1], 9)
        for p, q in zip(t, t[1:]): lay(*along(p, q, a[2], a[3]), a[5], a[4], -.02)
    # which way is up for loose words and signs: level around the thick end and across the slim one, along the ring on both arms
    E = np.roll(G, -1, 0) - np.roll(G, 1, 0); E = (E / np.linalg.norm(E, axis=-1, keepdims=True)).reshape(-1, 3); Z = np.array([0, 0, 1.]) - M * M[:, 2:]; lz = np.linalg.norm(Z, axis=1, keepdims=True); Z /= lz + 1e-6; Y = np.cross(M, E); side = np.repeat([[1, 1 - 2 * (k >= nv / 2)] for k in range(nv)], 1, 0)[:, 1]; side = np.tile(side, nu); s_ = np.where(np.abs(M[:, 2]) < .75, np.sign((Y * Z).sum(1)), -np.sign(Y[:, 1]) * side); Y *= s_[:, None]
    ring = np.clip((12 - X[:, 0]) / 14, 0, 1) * np.clip((X[:, 0] + 50) / 8, 0, 1); ring = np.maximum(ring, np.clip((np.abs(M[:, 2]) - .75) / .1, 0, 1))[:, None]; U = Z * (1 - ring) + Y * ring; U -= M * (U * M).sum(1, keepdims=True); U /= np.linalg.norm(U, axis=1, keepdims=True) + 1e-6
    tree = cKDTree(X); rng = np.random.default_rng(11); area = np.linalg.norm(np.roll(G, -1, 0) - G, axis=-1) * np.linalg.norm(np.roll(G, -1, 1) - G, axis=-1); area = area.reshape(-1)

    def near(i, r, turn=0.0):  # skin around a point as flat metres: rows, right, up
        o, n = X[i], M[i]; u = U[i] * np.cos(turn) + np.cross(n, U[i]) * np.sin(turn); j = np.array(tree.query_ball_point(o, r)); j = j[(M[j] * n).sum(1) > .25]; e = X[j] - o; l = np.linalg.norm(e, axis=1); a, b = e @ np.cross(u, n), e @ u; k = l / np.maximum(np.hypot(a, b), 1e-3); c = np.clip((M[j] * n).sum(1), -1, 1); k *= 1 + np.arccos(c) ** 2 / 24; return j, a * k, b * k

    # middle sized words wherever one fits between the lines
    v_ = np.tile(np.arange(nv) / nv, nu); slim = np.maximum(np.clip((8 - X[:, 0]) / 8, 0, 1), np.abs(v_ - .5) > .39)  # small ones only on the arms and in the hole
    W = [strip(w, -.008) for w in dict.fromkeys(' '.join((A, B, C, D)).split(' ')) if len(w) > 2]; P = np.zeros(len(X)); put = 0
    for size, tries in ((7.6, 9000), (6.0, 10000), (4.8, 6000)):
        P = np.clip(-F - size * .10, 0, 2) * area * (np.minimum(slim, 1) if size < 4 else 1); P /= P.sum(); pick = rng.choice(len(X), tries, p=P)
        for i in pick:
            if F[i] > -size * .1: continue
            a, base = W[int(rng.integers(len(W)))]; w = (a.shape[1] / PX - 2.8 / ALEF) * size; z = size * rng.uniform(.88, 1.12)
            if w > 20: continue
            j, x, y = near(i, np.hypot(w, size * 1.5) / 2 + 1, rng.normal(0, .07)); v = map_coordinates(a, [base - (y / z + .42) * PX, a.shape[1] / 2 + x / z * PX], order=1, cval=-9) * z; hit = v > 0
            if hit.sum() < 8 or (area[j][hit & (F[j] > -.55)].sum() > .015 * area[j][hit].sum()): continue
            F[j] = np.maximum(F[j], v); put += 1

    # signs in the gaps that are left, the widest first
    S = {k: sign(f) for k, f in SIGNS.items()}; free = -F * (1 + .35 * slim); order = 0; names = ['leaf', 'hook', 'curl', 'leaf', 'hook', 'dot', 'vee']
    while order < 5000:
        i = int(np.argmax(free)); c = float(min(free[i], 1.9))
        if c < 1.45: break
        k = names[int(rng.integers(len(names)))]; s = c * (.86 if k not in ('dot', 'dots') else .50); j, x, y = near(i, c * 2.2 + .6, rng.normal(0, .25)); a, w = S[k]; h = len(a); v = map_coordinates(a, [h / 2 - y / s * h / w, h / 2 + x / s * h / w], order=1, cval=-1.5) * s
        F[j] = np.maximum(F[j], v); free[j] = np.minimum(free[j], np.maximum(-F[j], 0) * (1 + .35 * slim[j])); free[j[np.hypot(x, y) < c * 1.05]] = 0; free[i] = 0; order += 1
    print('words', put, end=' ')
    print('signs', order, 'ink', round(float((F > 0).mean()), 3)); d = gaussian_filter(np.clip(F.reshape(nu, nv), -1.2, 1.2), (3.2 / scale, 2.2 / scale), mode='wrap').T[::-1] + .03; g = np.clip(127.5 + d / REACH * 127.5, 0, 255).astype(np.uint8); Image.fromarray(np.stack([g] * 3, -1)).save(out, optimize=True)


if __name__ == '__main__': write(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1)
