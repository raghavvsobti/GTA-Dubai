"""Cars of the Dubai Metro, the Dubai Tram and the Palm Monorail.

  python pipeline/blender/transit_trains.py <outDir> [ids...]     writes <outDir>/trains.glb with nodes <id>_near and <id>_far. The metro also has <id>_mid: its near model has window frames, door leaves, a face with lamps and more

x forward, z 0 = rail top (beam top for the monorail), origin under the middle of a car. Lengths are those of CONSIST in src/core/rail.ts.
Metro: 85.5 m for five cars, 2.78 m wide, 3.879 m high (published). Tram: 44 m, 2.65 m wide (published), height estimated. Monorail: three cars (published), size estimated from the maker's medium class.
Liveries follow photos, without any logo. Parts: 0 fixed, 2 window, 3 lamp, 9 lit board.
"""
from transit_kit import *

WHITE, BLUE, SKY, PALE = st(0xe9ecec, .32, .15), st(0x1f63b4, .3, .1), st(0x4f9ad8, .3, .1), st(0xa9d0ec, .3, .1)
WIN, DARKG, GREY, UNDER, GOLDL, LAMPS, BOARD = st(0x10161b, .06, .1, 2), st(0x0d1115, .05, .1), st(0xa9aeb0, .45, .3), st(0x26282a, .75, .2), st(0xc79a3a, .3, .6), st(0xffffff, .15, 0, 3), st(0xff9a2a, .5, 0, 9)
VIOLET, SILVER, TEAL = st(0x2f3f9e, .3, .1), st(0xc4c9ca, .35, .45), st(0x1c7f94, .3, .15)


class Spec:
    def __init__(s, **k): s.__dict__.update(k)


def edges(lo, hi, marks, step):
    """Cuts between lo and hi: every mark, and never wider apart than step."""
    c = sorted({round(v, 4) for v in [lo, hi, *marks] if lo - 1e-6 <= v <= hi + 1e-6}); o = [c[0]]
    for v in c[1:]: n = max(1, math.ceil((v - o[-1]) / step)); a = o[-1]; o += [a + (v - a) * (i + 1) / n for i in range(n)]
    return o


def car(m, s, L, nose=False, gold=False, fine=False):
    """Body from a cross section [(half width, height)...] from the skirt to the ridge. paint(x, z, side point index) gives the style of a panel."""
    B = s.len / 2 - s.gap; sec = s.sec if L == 0 else s.sec[::2] + ([] if len(s.sec) % 2 else [s.sec[-1]]); zs = [p[1] for p in sec]; hw = lambda z: float(np.interp(z, zs, [p[0] for p in sec]))
    Z = [z for i, z in enumerate(zs)]; Z = sorted({round(z, 4) for z in Z + (s.zcut if L == 0 else s.zfar)}); front = s.nose
    fx = (lambda y, z: B - front(y, z)) if nose else (lambda y, z: B); marks = [v for a, b, k in s.doors for v in ([a, b] if L else [a, a + (.03 if fine else .06), (a + b) / 2 - (.012 if fine else .02), (a + b) / 2 + (.012 if fine else .02), b - (.03 if fine else .06), b])] + ([v for a, b in s.windows for v in (a, b)] if L == 0 else [])
    lim = (B - s.rake) if nose else B; marks = [v for v in marks if -B < v < lim]
    X = edges(-B, lim, marks, 3.0 if L == 0 else 99); groups = {}
    def emit(q, style): groups.setdefault(style, []).append(q)
    for e in (1, -1):
        for i in range(len(Z) - 1):
            z0, z1 = Z[i], Z[i + 1]; y0, y1 = hw(z0), hw(z1); zm = (z0 + z1) / 2; R = X + ([None] if nose else [])
            for a, b in zip(R, R[1:]):
                st_ = s.paint((a + b) / 2 if b is not None else lim + .4, zm, nose, gold, L, *((fine,) if s.fine else ())); p = [(a, y0), (b, y0), (b, y1), (a, y1)]
                q = [(x if x is not None else fx(y, z), e * y, z) for (x, y), z in zip(p, (z0, z0, z1, z1))]; emit(q if e < 0 else q[::-1], st_)
    if nose:
        n = 26 if fine else 10 if L == 0 else 4
        if fine: Z = edges(Z[0], Z[-1], Z, .11)
        for i in range(len(Z) - 1):
            for j in range(n):
                z0, z1 = Z[i], Z[i + 1]; t0, t1 = (math.sin(pi / 2 * (2 * v / n - 1)) for v in (j, j + 1)); q = [(fx(t * hw(z), z), t * hw(z), z) for t, z in ((t0, z0), (t1, z0), (t1, z1), (t0, z1))]; emit(q, s.face((t0 + t1) / 2 * hw((z0 + z1) / 2), (z0 + z1) / 2, L))
    for style, qs in groups.items():
        # panels of one colour share their points, so curved sides shade smoothly
        ids, V, F = {}, [], []
        for q in qs:
            f = []
            for p in q:
                k = tuple(round(v, 3) for v in p)
                if k not in ids: ids[k] = len(V); V.append(p)
                if ids[k] not in f: f.append(ids[k])
            if len(f) > 2: F.append(tuple(f))
        m.add((V, F), style, angle=40, solid=False)
    for x in ([-B] if nose else [-B, B]): # end wall and the bellows
        r = [(x, y, z) for y, z in sec] + [(x, -y, z) for y, z in reversed(sec) if y > .01]; f = tuple(range(len(r))); m.add((r, [f if x > 0 else f[::-1]]), s.wall, solid=False)
        m.add(box((x + sg_(x) * s.gap / 2, 0, s.bellow[0]), (s.gap + .02, s.bellow[1], s.bellow[2])), UNDER)
    s.extra(m, s, L, nose, gold, B, fx)
    if fine: s.fine(m, s, nose, gold, B, fx, hw)


sg_ = lambda v: -1 if v < 0 else 1
def on_nose(m, fx, w, z0, z1, style, n=8):
    """A band w to each side of the middle that follows the curved front."""
    Y = np.linspace(-w, w, n + 1); m.add(([(fx(y, z) + .012, float(y), z) for z in (z0, (z0 + z1) / 2, z1) for y in Y], [(r * (n + 1) + i, r * (n + 1) + i + 1, (r + 1) * (n + 1) + i + 1, (r + 1) * (n + 1) + i) for r in (0, 1) for i in range(n)]), style, solid=False)
def bogie(m, x, w, L, z=.45, r=.42):
    m.add(box((x, 0, z), (2.9, w, .5)), UNDER)
    if L == 0:
        for a in (-1.05, 1.05):
            for e in (-1, 1): m.add(cyl((x + a, e * (w / 2 + .02), r), (x + a, e * (w / 2 - .1), r), r, n=14), st(0x55585a, .4, .7), angle=50, solid=False); m.add(cyl((x + a, e * (w / 2 + .1), r), (x + a, e * (w / 2 + .02), r), .16, n=8), UNDER, angle=50, solid=False)


# ---------------------------------------------------------------- metro
def metro_paint(x, z, nose, gold, L, fine=False):
    d = next((d for d in METRO.doors if d[0] < x < d[1]), None)
    if .62 < z < .80: return BLUE
    if z < .62: return GREY
    if d:
        a, b, _ = d; t = min(x - a, b - x); mid = abs(x - (a + b) / 2)
        if L == 0 and (t < (.03 if fine else .06) or mid < (.012 if fine else .02)) and z < 3.02: return UNDER
        if 1.62 < z < 2.88: return WIN
        if z < 3.02: return GOLDL if gold and z > 2.88 else BLUE
    if 1.62 < z < 2.88: return DARKG if L == 0 and not any(a < x < b for a, b in METRO.windows) and not nose else WIN
    if 2.88 < z < 3.56:
        if gold and z < 3.02: return GOLDL
        if L: return BLUE
        h = math.sin(math.floor(x * 1.9) * 12.98 + math.floor(z * 3.4) * 78.2) * 43758.5; h -= math.floor(h); t = (x + 8.5) / 17
        return PALE if h > .90 - .5 * max(0, t - .72) * 3 else SKY if h > .62 else BLUE
    return WHITE
def metro_face(y, z, L):
    if 1.52 < z < 3.42 and abs(y) < 1.24 - .1 * max(0, z - 2.2): return WIN if METRO.finely and 1.62 < z < 2.95 and abs(y) < 1.12 - .1 * max(0, z - 2.2) else DARKG
    if z < .8: return GREY if z < .62 else BLUE
    return BLUE if z > 3.02 else WHITE
def ring(m, hw, e, x, z, w, h, r, style, wide=.05, lift=.012, n=4, square=.02):
    """Frame of a pane on the curved side: round inside, nearly square outside, so that it hides the corners of the pane."""
    I, O = rrect(w, h, r, n), rrect(w + wide * 2, h + wide * 2, square, n); k = len(I); q = lambda p, l: (x + p[0], e * (hw(z + p[1]) + l), z + p[1])
    V = [q(p, 0.) for p in O] + [q(p, lift) for p in O] + [q(p, lift) for p in I] + [q(p, .001) for p in I]; F = [(a * k + i, a * k + (i + 1) % k, a * k + k + (i + 1) % k, a * k + k + i) for a in range(3) for i in range(k)]
    m.add((V, F if e < 0 else [f[::-1] for f in F]), style, angle=35, solid=False)
def patch(m, fx, y, z, w, h, r, style, lift=.012, n=4, rows=1):
    """Rounded plate that follows the face of the train."""
    P = rrect(w, h, r, n); k = len(P); V = [(fx(y + a * q, z + b * q) + lift, y + a * q, z + b * q) for q in [(j + 1) / rows for j in range(rows)] for a, b in P] + [(fx(y, z) + lift, y, z)]; c = len(V) - 1
    m.add((V, [(i, (i + 1) % k, c) for i in range(k)] + [(j * k + i, (j + 1) * k + i, (j + 1) * k + (i + 1) % k, j * k + (i + 1) % k) for j in range(rows - 1) for i in range(k)]), style, angle=60, solid=False)
SEAM, STEELR, LENS = st(0x15181a, .6), st(0xb9bec0, .3, .75), st(0xdfe8ee, .05, .1, 3)
def metro_fine(m, s, nose, gold, B, fx, hw):
    for e in (1, -1):
        for a, b in (w for w in s.windows if not nose or w[1] < B - 2.4): ring(m, hw, e, (a + b) / 2, 2.25, b - a - .12, 1.08, .13, SEAM, .07)
        for a, b, _ in s.doors:
            c = (a + b) / 2; w = (b - a) / 2
            for d in (-1, 1):
                ring(m, hw, e, c + d * w / 2, 2.22, w - .22, 1.08, .12, BLUE, .075, .010) # a leaf with its pane
                m.add(tube([(c + d * .10, e * (hw(z) + .035), z) for z in (1.28, 1.42, 1.56)], .012, 5), STEELR, angle=70, solid=False)
            m.add(box((c, e * (hw(.80) + .02), .80), (b - a, .07, .035)), STEELR); m.add(box((c, e * (hw(3.03) + .012), 3.045), (b - a + .1, .05, .05)), STEELR, bevel=.008) # step and rail over the leaves
            m.add(cyl((b + .16, e * (hw(1.36) - .01), 1.36), (b + .16, e * (hw(1.36) + .015), 1.36), .045, n=10, cap0=False), YELLOW_, angle=50, solid=False)
        for x in np.arange(-B + 1.0, B - (2.6 if nose else .5), 2.1): # joints of the skirt and flaps in it
            if not any(a - .1 < x < b + .1 for a, b, _ in s.doors): m.add(([(x + q, e * (hw(z) + .003), z) for z in (.64, 1.1, 1.60) for q in (-.007, .007)], [(0, 1, 3, 2)[::-1 if e > 0 else 1], (2, 3, 5, 4)[::-1 if e > 0 else 1]]), SEAM, solid=False)
        for x in (-3.3, 1.9): [m.add(box((x, e * (hw(.9 + .05 * i) + .006), .90 + .05 * i), (.62, .02, .02)), SEAM) for i in range(5)]
        m.add(tube([(x, e * (hw(3.60) + .012), 3.60) for x in (-B + .1, B - (2.7 if nose else .1))], .022, 5), STEELR, angle=70, solid=False) # gutter
    for x in (-4.2, 3.4): # cooling units: two fans and slats
        for d in (-.75, .75): m.add(lathe([(.46, 3.93), (.46, 3.965), (.40, 3.965), (.38, 3.935), (.08, 3.94), (.02, 3.955)], 16, (x + d, 0), cap0=False), UNDER, angle=40)
        for e in (1, -1): [m.add(box((x - 1.3 + .26 * i, e * .755, 3.86), (.16, .02, .07)), SEAM) for i in range(11)]
    m.add(box((-.4, 0, 3.90), (1.2, .5, .06)), WHITE, bevel=.02); m.add(tube([(-1.9, .5, 3.87), (-1.9, .5, 4.0), (-1.7, .5, 4.02)], .015, 5), SEAM, angle=70, solid=False)
    if not nose: return
    for e in (1, -1):
        patch(m, fx, e * .90, 1.02, .52, .44, .10, SEAM, .008, 4, 5)
        for z, r in ((1.12, .085), (.93, .062)):
            for y in (e * .78, e * 1.0): patch(m, fx, y, z, r * 2.3, r * 2.3, r * 1.15, STEELR, .014, 4, 2); patch(m, fx, y, z, r * 1.95, r * 1.95, r * .975, LENS if e * y < .9 or z > 1 else TAILM, .019, 4, 2)
        m.add(tube([(fx(e * .22, 1.62) + .03, e * .22, 1.62), (fx(e * .62, 2.35) + .03, e * .62, 2.35)], .012, 5), SEAM, angle=70, solid=False); m.add(tube([(fx(e * .58, 2.05) + .036, e * .58, 2.05), (fx(e * .66, 2.75) + .036, e * .66, 2.75)], .009, 4), SEAM, angle=70, solid=False)
    for i in range(4): on_nose(m, fx, .55 - .03 * i, .66 + .05 * i, .68 + .05 * i, SEAM)
    on_nose(m, fx, 1.16, 1.47, 1.50, STEELR, 20)
    for t, y in (('METRO', -.23), ('مترو', .27)): text(m, t, .10, lambda u, v, y=y: (fx(y + u, 3.18 + v) + .02, y + u, 3.18 + v), AMBER_)
YELLOW_, TAILM, AMBER_ = st(0xe0a81a, .5), st(0x7a0c10, .15, 0, 0), st(0xffa02c, .5, 0, 9)
def metro_extra(m, s, L, nose, gold, B, fx):
    for x in (-s.len * .33, s.len * .33): bogie(m, x, 2.1, L)
    m.add(box((0, 0, .5), (s.len * .36, 2.2, .42)), UNDER)
    if L == 0:
        for x in (-4.2, 3.4): m.add(box((x, 0, 3.86), (3.0, 1.5, .14)), st(0xcdd1d2, .5, .2), bevel=.04)
        for a, b, _ in s.doors: [m.add(box(((a + b) / 2, e * 1.30, 3.10), (.5, .04, .05)), BOARD) for e in (1, -1)]
    if nose and s.finely:
        on_nose(m, fx, .50, 3.06, 3.30, SEAM, 12); m.add(box((B - .28, 0, .48), (.7, .8, .32)), UNDER, bevel=.08)
    elif nose:
        for e in (1, -1):
            for z, w, h in ((1.12, .34, .15), (.94, .26, .08)): y = e * .92; m.add(([(fx(y + a * w / 2, z + c * h / 2) + .015, y + a * w / 2, z + c * h / 2) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)]), LAMPS, solid=False)
        z = 3.18; on_nose(m, fx, .42, z - .1, z + .1, BOARD)
        m.add(box((B - .28, 0, .48), (.7, .8, .32)), UNDER, bevel=.06)
SEC = [(1.22, .34), (1.32, .62), (1.37, 1.1), (1.39, 1.62), (1.375, 2.3), (1.325, 2.88), (1.24, 3.2), (1.05, 3.56), (.72, 3.75), (.36, 3.85), (0, 3.879)]
METRO = Spec(len=16.8, gap=.32, sec=SEC, zcut=[.8, 3.02, 2.6], zfar=[.62, .8, 1.62, 2.88, 3.56], doors=[(-6.25, -4.45, 0), (-.9, .9, 0), (4.45, 6.25, 0)], windows=[(-7.7, -6.6), (-4.1, -2.75), (-2.6, -1.25), (1.25, 2.6), (2.75, 4.1), (6.6, 7.7)], rake=2.5, wall=GREY, bellow=(2.0, 1.7, 2.5), paint=metro_paint, face=metro_face, extra=metro_extra, fine=metro_fine, finely=False,
    nose=lambda y, z: .02 + (1.62 * max(0, (z - 1.25) / 2.63) ** 1.7 if z > 1.25 else .22 * ((1.25 - z) / .9) ** 2) + .72 * abs(y / 1.39) ** 2.8)
MEND = Spec(**{**METRO.__dict__, 'len': 17.55})


# ---------------------------------------------------------------- tram
def tram_paint(s):
    def f(x, z, nose, gold, L):
        d = next((d for d in s.doors if d[0] < x < d[1]), None)
        if z < .34: return UNDER
        if d and z < 2.62:
            a, b, _ = d
            if L == 0 and (min(x - a, b - x) < .06 or abs(x - (a + b) / 2) < .02): return UNDER
            return WIN if z > .62 else TEAL
        if 1.12 < z < 2.62: return WIN if any(a < x < b for a, b in s.windows) or L else DARKG
        if z < .52: return TEAL
        return TEAL if 2.62 < z < 2.80 else WHITE
    return f
def tram_face(y, z, L): return DARKG if 1.02 < z < 2.72 and abs(y) < 1.16 else UNDER if z < .34 else TEAL if z < .52 else WHITE
def tram_extra(m, s, L, nose, gold, B, fx):
    if s.bogie is not None: bogie(m, s.bogie, 2.0, L, .3, .3)
    m.add(box((-.2 if nose else 0, 0, 3.36), (B * (1.1 if nose else 1.6), 1.7, .42)), SILVER, bevel=.08 if L == 0 else 0)
    if nose:
        for e in (1, -1): z, y, w, h = .82, e * .84, .46, .13; m.add(([(fx(y + a * w / 2, z + c * h / 2) + .015, y + a * w / 2, z + c * h / 2 + abs(y + a * w / 2) * .08) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)]), LAMPS, solid=False)
        z = 2.56; on_nose(m, fx, .6, z - .1, z + .1, BOARD)
        if L == 0: [m.add(box((B - 1.9, e * 1.42, 2.3), (.12, .22, .26)), DARKG, bevel=.03) for e in (1, -1)]
TSEC = [(1.18, .12), (1.27, .34), (1.31, .52), (1.325, 1.12), (1.32, 1.8), (1.29, 2.62), (1.22, 2.9), (1.05, 3.1), (.7, 3.18), (0, 3.2)]
def tram(l, doors, windows, bogie, **k):
    s = Spec(len=l, gap=.22, sec=TSEC, zcut=[.62, 2.8], zfar=[.34, .52, 1.12, 2.62], doors=doors, windows=windows, bogie=bogie, rake=2.0, fine=None, finely=False, wall=DARKG, bellow=(1.7, 2.1, 2.5), face=tram_face, extra=tram_extra, nose=lambda y, z: .02 + 1.35 * max(0, (z - .75) / 2.45) ** 1.5 + .12 * max(0, .75 - z) + .75 * abs(y / 1.32) ** 2.4, **k); s.paint = tram_paint(s); return s
TEND, TLINK, TMID = tram(7.4, [(-2.3, -1.0, 0)], [(-3.4, -2.45), (-.85, 1.5)], .4), tram(5.84, [(-2.35, -1.05, 0), (1.05, 2.35, 0)], [(-.95, .95)], None), tram(5.84, [], [(-2.6, -.9), (-.8, .8), (.9, 2.6)], 0)


# ---------------------------------------------------------------- monorail
def mono_paint(x, z, nose, gold, L):
    d = next((d for d in MONO.doors if d[0] < x < d[1]), None)
    if z < .62: return GREY if L or not (abs(x) % 4.6 > 4.5 or z < -1.1) else UNDER
    if z < .74: return SILVER
    if d and z < 2.92:
        a, b, _ = d
        if L == 0 and (min(x - a, b - x) < .05 or abs(x - (a + b) / 2) < .015): return UNDER
        if 1.75 < z < 2.6 and .18 < min(x - a, b - x) and (abs(x - (a + b) / 2) > .12 or L): return WIN
    if .74 < z < 1.42: return VIOLET
    if 1.75 < z < 2.6 and (L or any(a < x < b for a, b in MONO.windows)): return WIN
    return WHITE
def mono_face(y, z, L):
    if z < .35: return UNDER if abs(y) < .62 else GREY
    if 1.05 < z < 3.05 and abs(y) < 1.3: return DARKG
    return GREY if z < .74 else VIOLET if z < 1.42 else WHITE
def mono_extra(m, s, L, nose, gold, B, fx):
    for e in (1, -1): m.add(([(-B, e * .62, -1.35), (B - .8, e * .62, -1.35), (B - .8, e * .62, .4), (-B, e * .62, .4)], [(0, 1, 2, 3) if e > 0 else (3, 2, 1, 0)]), UNDER, solid=False); m.add(([(-B, e * .62, -1.35), (B - .8, e * .62, -1.35), (B - .8, e * 1.30, -1.35), (-B, e * 1.30, -1.35)], [(0, 1, 2, 3) if e < 0 else (3, 2, 1, 0)]), UNDER, solid=False)
    if L == 0: [m.add(box((x, 0, 3.76), (3.4, 1.5, .16)), SILVER, bevel=.05) for x in (-3.6, 2.2)]
    if nose:
        for e in (1, -1): z, y, w, h = .86, e * .98, .36, .14; m.add(([(fx(y + a * w / 2, z + c * h / 2) + .015, y + a * w / 2, z + c * h / 2) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)]), LAMPS, solid=False)
        z = 2.9; on_nose(m, fx, .5, z - .08, z + .08, BOARD)
MSEC = [(1.30, -1.35), (1.42, -1.1), (1.45, .35), (1.49, .74), (1.495, 1.42), (1.48, 2.0), (1.44, 2.6), (1.34, 3.05), (1.12, 3.42), (.75, 3.66), (.35, 3.74), (0, 3.75)]
MONO = Spec(len=13.9, gap=.35, sec=MSEC, zcut=[.62, 1.75, 2.92, 1.05], zfar=[.35, .74, 1.42, 1.75, 2.6], doors=[(-4.3, -2.9, 0), (2.9, 4.3, 0)], windows=[(-6.2, -4.7), (-2.5, -.95), (-.75, .75), (.95, 2.5), (4.7, 6.2)], rake=2.6, fine=None, finely=False, wall=GREY, bellow=(2.1, 1.5, 2.4), paint=mono_paint, face=mono_face, extra=mono_extra,
    nose=lambda y, z: .02 + (1.5 * max(0, (z - 1.0) / 2.75) ** 2.0 if z > 1 else .30 * ((1.0 - z) / 2.35) ** 1.5) + .95 * abs(y / 1.49) ** 2.6)
OEND = Spec(**{**MONO.__dict__, 'len': 14.8})

ALL = dict(metro_end=(MEND, 1, 0), metro_mid=(METRO, 0, 0), metro_gold=(MEND, 1, 1), tram_end=(TEND, 1, 0), tram_link=(TLINK, 0, 0), tram_mid=(TMID, 0, 0), mono_end=(OEND, 1, 0), mono_mid=(MONO, 0, 0))
if __name__ == '__main__':
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); reset(); sheet = []
    for i in ids or ALL:
        n = []
        s, nose, gold = ALL[i]
        for L, name, fine in ((0, 'near', True), (0, 'mid', False), (1, 'far', False)) if s.fine else ((0, 'near', False), (1, 'far', False)):
            METRO.finely = s.finely = fine; m = Model(); car(m, s, L, bool(nose), bool(gold), fine); ob, t = to_object(f'{i}_{name}', m, 1.2, 24, False, .45); n.append(t); co = np.array([v.co[:] for v in ob.data.vertices])
        print(f'[trains] {i:12s} {n}  size {np.ptp(co, axis=0).round(2).tolist()}', flush=True)
    export(os.path.join(out, 'trains.glb'))
