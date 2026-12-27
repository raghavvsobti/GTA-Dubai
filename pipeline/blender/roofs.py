"""What stands on the roofs, hangs on the walls and waits in front of the shops of Dubai. Own shapes, no brand and no real sign.

  python pipeline/blender/roofs.py <outDir> [name]

With a name it writes only that thing, to roofs/<name>.glb. transit_join.mjs joins such files.
Writes raw/roofs.glb with <id>_near, <id>_mid and <id>_far. x forward, y left, z up, metres, origin on the roof, the wall or the pavement.
Things on a wall have x pointing away from it. Part 1 glows at night, part 5 takes the colour of the instance.
"""
from kit import *

globals().update({k: v for k, v in PROPS.items() if k not in globals()})
STEEL, INOX, DARK, BLACK, CONC = st(0x9ea4a6, .42, .75), st(0xb4b8ba, .3, .85), st(0x3b3f42, .5, .4), st(0x17181a, .6), st(0xb9b3a6, .9)
CREAM, GALV, COPPER, RUBBER, WHITE = st(0xcfcabd, .5, .1), st(0xa9adad, .38, .7), st(0x8a5a3c, .5, .6), st(0x222325, .8), st(0xd9d7cf, .45)
TINT = lambda rough=.7: (1, 1, 1, rough, 0, 5)
N = lambda l, *a: a[l]


def fan(m, x, y, z, r, l, up=True):
    """Round opening with blades and a wire guard. up: it blows upward, else along x."""
    p = (lambda u, v, w: (x + u, y + v, z + w)) if up else (lambda u, v, w: (x + w, y + u, z + v)); q = 20 if l == 0 else 10 if l == 1 else 6; ring = lambda R, w: [p(R * math.cos(2 * pi * k / q), R * math.sin(2 * pi * k / q), w) for k in range(q)]
    m.add(loft([ring(r * 1.05, 0), ring(r * 1.05, .10), ring(r, .10), ring(r * .98, .012)], False, False), DARK, angle=40, solid=False); m.add(loft([ring(r * .99, .012), ring(.01, .012)], False, False), BLACK, solid=False)
    if l == 0:
        for k in range(5):
            a = 2 * pi * k / 5; c, s = math.cos(a), math.sin(a); m.add(([p(c * .10 * r - s * .10 * r, s * .10 * r + c * .10 * r, .03), p(c * .94 * r - s * .20 * r, s * .94 * r + c * .20 * r, .035), p(c * .94 * r + s * .24 * r, s * .94 * r - c * .24 * r, .07), p(c * .10 * r + s * .10 * r, s * .10 * r - c * .10 * r, .05)], [(0, 1, 2, 3)]), GALV, solid=False)
        for f in (.30, .62, .98): m.add(tube([p(f * r * math.cos(t), f * r * math.sin(t), .105) for t in np.linspace(0, 2 * pi, 17)], .008, 3), DARK, angle=70)
        for k in range(4): a = pi * k / 4; m.add(tube([p(-r * math.cos(a), -r * math.sin(a), .11), p(r * math.cos(a), r * math.sin(a), .11)], .008, 3), DARK, angle=70)


def fins(m, x0, x1, y, z0, z1, l, s):
    """Coil face on a side wall: dark ground with upright fins."""
    m.add(box(((x0 + x1) / 2, y, (z0 + z1) / 2), (x1 - x0, .02, z1 - z0)), BLACK)
    n = N(l, int((x1 - x0) / .11), int((x1 - x0) / .45), 0)
    for k in range(n): m.add(box((x0 + (k + .5) * (x1 - x0) / n, y + s * .014, (z0 + z1) / 2), (.03 if l == 0 else .12, .02, z1 - z0)), GALV)


def chiller(m, l):
    """Packaged chiller, 5.2 by 2.2 m, on two beams with rubber feet."""
    b = N(l, .02, 0, 0)
    for y in (-.8, .8): m.add(box((0, y, .16), (5.4, .16, .20)), DARK, b)
    if l < 2: [m.add(box((x, y, .03), (.3, .3, .06)), RUBBER) for x in (-2.4, -.8, .8, 2.4) for y in (-.8, .8)]
    m.add(box((0, 0, 1.16), (5.2, 2.1, 1.80)), CREAM, b); m.add(box((0, 0, 2.10), (5.26, 2.2, .10)), CREAM, b)
    for s in (-1, 1):
        for k in range(3): fins(m, -2.42 + k * 1.68, -.98 + k * 1.68, s * 1.06, .62, 1.98, l, s)
    for x in (-1.95, -.65, .65, 1.95):
        for y in (-.52, .52): fan(m, x, y, 2.15, .44, l)
    if l < 2:
        m.add(box((2.63, .3, 1.2), (.06, .9, 1.4)), GALV, b * .4); m.add(box((2.67, .62, 1.2), (.03, .04, .22)), BLACK)
        for y, c in ((-.55, .09), (-.85, .09)): m.add(tube([(2.6, y, .95), (3.1, y, .95), (3.1, y, .12), (4.0, y, .12)], c, N(l, 9, 5, 3)), GALV, angle=60)
    if l == 0: [m.add(cyl((3.1, y, .55), (3.1, y, .62), .13, n=10), COPPER) for y in (-.55, -.85)]; m.add(box((2.68, .3, 1.62), (.01, .3, .12)), st(0xc8a21a, .5))


def pack(m, l):
    """Rooftop unit of a shop or a flat: a box with two fans, a duct that goes into the roof."""
    b = N(l, .015, 0, 0); m.add(box((0, 0, .12), (1.7, 1.1, .12)), DARK); m.add(box((0, 0, .72), (1.8, 1.15, 1.06)), CREAM, b); m.add(box((0, 0, 1.27), (1.86, 1.21, .05)), CREAM, b)
    for s in (-1, 1): fins(m, -.82, .1, s * .58, .3, 1.15, l, s)
    fan(m, -.42, 0, 1.29, .42, l)
    m.add(extrude([(.9, .35), (1.5, .35), (1.8, .1), (1.8, 0), (2.4, 0), (2.4, .45), (1.75, 1.0), (.9, 1.0)], -.36, .36, 'y'), GALV, b * .6)
    if l == 0: [m.add(box((x, 0, .67), (.03, .78, .70)), GALV) for x in (1.05, 1.38)]; m.add(box((.52, .582, .74), (.62, .012, .8)), GALV, .004); m.add(tube([(.3, .6, .4), (.3, .72, .4), (.3, .72, .04), (-1.6, .72, .04)], .025, 6), COPPER, angle=70)


def split(m, l):
    """Row of three outdoor units on a steel frame, as on the roofs of older flats."""
    b = N(l, .015, 0, 0)
    for y in (-.95, 0, .95):
        m.add(box((0, y, .58), (.34, .84, .66)), WHITE, b); fan(m, .172, y - .12, .58, .25, l, False)
        if l == 0: [m.add(box((.178, y + .30, .38 + k * .06), (.01, .16, .014)), DARK) for k in range(7)]; m.add(tube([(-.05, y + .44, .4), (-.12, y + .52, .36), (-.14, y + .52, .04), (-.6, y + .5, .04)], .018, 5), RUBBER, angle=70)
    for x in (-.14, .14): m.add(box((x, 0, .22), (.04, 2.9, .04)), GALV)
    if l < 2: [m.add(box((x, y, .1), (.04, .04, .22)), GALV) for x in (-.14, .14) for y in (-1.4, -.47, .47, 1.4)]


def tank(m, l):
    """Water tank made of pressed panels, 3 by 2 by 2 m, on a steel grid."""
    b = N(l, .012, 0, 0); m.add(box((0, 0, .15), (3.1, 2.1, .14)), DARK); m.add(box((0, 0, 1.22), (3.0, 2.0, 2.0)), WHITE, b)
    if l < 2:
        for i in range(3):
            for j in range(2):
                for s in (-1, 1): m.add(loft([[(-1 + i + a * .46, s * y, .72 + j + c * .46) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, k in ((1.0, 1),)] + [[(-1 + i + a * .30, s * 1.05, .72 + j + c * .30) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]], False, True), WHITE, solid=False, angle=20)
        for i in range(2):
            for j in range(2):
                for s in (-1, 1): m.add(loft([[(s * x, -.5 + i + a * k, .72 + j + c * k) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for x, k in ((1.5, .46), (1.55, .30))], False, True), WHITE, solid=False, angle=20)
        m.add(cyl((.8, .4, 2.22), (.8, .4, 2.32), .32, n=N(l, 16, 8, 6)), WHITE); m.add(tube([(1.5, -.6, .4), (1.75, -.6, .4), (1.75, -.6, .06), (3.2, -.6, .06)], .05, N(l, 7, 4, 3)), GALV, angle=60)
    if l == 0:
        for i in range(4): [m.add(box((-1.5 + i, s * 1.012, 1.22), (.05, .03, 2.0)), GALV) for s in (-1, 1)]
        for k in range(7): m.add(box((-1.1, 1.14, .4 + k * .3), (.40, .025, .025)), GALV)
        for x in (-1.3, -.9): m.add(box((x, 1.14, 1.3), (.03, .03, 2.3)), GALV)


def drum(m, l):
    """Two round plastic tanks on a low stand, the common thing on a villa."""
    q = N(l, 24, 12, 7)
    for y in (-.75, .75):
        P = [(.60, .30), (.62, .34), (.60, .60), (.62, .64), (.60, .90), (.62, .94), (.60, 1.2), (.62, 1.24), (.60, 1.42), (.44, 1.60), (.24, 1.66), (.24, 1.74), (.20, 1.76), (.001, 1.77)] if l == 0 else [(.61, .3), (.61, 1.42), (.24, 1.66), (.001, 1.76)]
        m.add(shift(lathe(P, q), 0, y, 0), WHITE if y < 0 else st(0xc9b48c, .5), angle=35)
    m.add(box((0, 0, .24), (1.3, 2.9, .08)), GALV)
    for x in (-.55, .55): [m.add(box((x, y, .1), (.08, .08, .2)), GALV) for y in (-1.35, 0, 1.35)]
    if l < 2: m.add(tube([(.62, -.75, .42), (.85, -.75, .42), (.85, .75, .42), (.62, .75, .42)], .025, N(l, 6, 3, 3)), GALV, angle=70); m.add(tube([(.85, 0, .42), (.85, 0, .05), (2.0, 0, .05)], .025, N(l, 6, 3, 3)), GALV, angle=70)


def shift(g, x, y, z): return [(a + x, b + y, c + z) for a, b, c in g[0]], g[1]


def lift_house(m, l):
    """Lift and stair house, 4 by 3.4 by 3 m, with a door, a louvre, a lamp and a rail."""
    b = N(l, .02, 0, 0); w = (1, 1, 1, .85, 0, 5); m.add(box((0, 0, 1.45), (4.0, 3.4, 2.9)), w, b); m.add(box((0, 0, 2.98), (4.3, 3.7, .18)), CONC, b); m.add(box((0, 0, 3.10), (3.9, 3.3, .06)), st(0x9b968b, .95)); m.add(box((2.0, .8, 1.06), (.05, 1.0, 2.12)), GALV, b * .5); m.add(box((2.0, -.75, 1.9), (.04, 1.1, .8)), BLACK)
    if l < 2:
        [m.add(box((2.03, -.75, 1.56 + k * .11), (.05, 1.06, .035), 0, .5), GALV) for k in range(N(l, 7, 4, 0))]; m.add(box((2.02, .8, 2.20), (.10, 1.2, .08)), CONC); m.add(box((2.45, .8, .08), (.9, 1.4, .16)), CONC, b)
        m.add(box((2.06, 1.55, 2.15), (.12, .10, .16)), DARK, b * .4); m.add(box((2.10, 1.55, 2.10), (.07, .07, .09)), (1, .9, .7, .4, 0, 1))
        for y in (-1.5, 0, 1.5): m.add(box((-2.02, y, 1.4), (.04, .12, 2.8)), w)
    if l == 0:
        m.add(box((2.04, 1.18, 1.05), (.03, .03, .18)), BLACK); m.add(box((2.03, .8, .30), (.012, .8, .3)), INOX)
        for k in range(9): m.add(box((-1.2, 1.82, .4 + k * .32), (.42, .025, .025)), GALV)
        for x in (-1.42, -.98): m.add(box((x, 1.82, 1.75), (.03, .03, 3.3)), GALV)
        m.add(tube([(1.2, 1.2, 3.1), (1.2, 1.2, 4.9)], .025, 5), GALV, angle=70); [m.add(tube([(1.2, 1.2 - s, 4.1 + k * .22), (1.2, 1.2 + s, 4.1 + k * .22)], .008, 3), GALV, angle=70) for k, s in enumerate((.42, .36, .30, .24))]


def skylight(m, l):
    """Ridge of glass on a white kerb, 3.2 by 1.8 m."""
    b = N(l, .02, 0, 0); m.add(box((0, 0, .2), (3.3, 1.9, .4)), CREAM, b); g = st(0x2b3b42, .06, .5); m.add(extrude([(-.88, .40), (.88, .40), (0, 1.0)], -1.58, 1.58, 'x'), g)
    for k in range(N(l, 6, 4, 0)):
        x = -1.58 + k * 3.16 / (N(l, 6, 4, 2) - 1); [m.add(tube([(x, s * .90, .40), (x, 0, 1.01)], .03, 4), WHITE, angle=60) for s in (-1, 1)]
    if l < 2: m.add(tube([(-1.6, 0, 1.01), (1.6, 0, 1.01)], .035, 4), WHITE, angle=60); [m.add(tube([(-1.6, s * .89, .42), (1.6, s * .89, .42)], .03, 4), WHITE, angle=60) for s in (-1, 1)]


def laundry(m, l):
    """Two posts, four lines and a week of washing."""
    rng = np.random.default_rng(5); C = [0xe8e4da, 0x8f2f2a, 0x2f5a86, 0xd8b04a, 0xdfe6ea, 0x4b6b4f, 0xc77f9a, 0xeee9dc, 0x37405a]
    for s in (-1, 1): m.add(cyl((s * 2.2, 0, 0), (s * 2.2, 0, 1.95), .03, n=N(l, 8, 4, 3)), GALV); m.add(box((s * 2.2, 0, 1.92), (.04, 1.7, .04)), GALV)
    for i, y in enumerate((-.75, -.25, .25, .75)):
        z = lambda x: 1.92 - .10 * (1 - (x / 2.2) ** 2)
        if l < 2: m.add(tube([(x, y, z(x)) for x in np.linspace(-2.2, 2.2, N(l, 7, 3, 2))], .006, 3), WHITE, angle=70)
        x = -2.0 + rng.random() * .4
        while x < 1.5:
            w, h = .35 + rng.random() * .75, .45 + rng.random() * .75; n = N(l, 7, 3, 1); ph = rng.random() * 6; wv = lambda u, q: y + .05 * q * math.sin(u * 13 + ph) + .03 * q * math.sin(u * 5)
            if l < 2 or i % 3 == 0: m.add(loft([[(x + w * k / n, wv(x + w * k / n, q) if l < 2 else y, z(x) - .01 - h * q) for k in range(n + 1)] for q in N(l, (0, .33, .7, 1), (0, 1), (0, 1))], False, False, closed=False), st(C[int(rng.integers(len(C)))], .95), angle=60, solid=False)
            x += w + .06 + rng.random() * .4


def vents(m, l):
    """Row of kitchen exhausts: two with turning caps, one goose neck, a duct on feet."""
    q = N(l, 14, 8, 5)
    for x, h in ((-1.2, .8), (-.4, 1.05)):
        m.add(cyl((x, 0, 0), (x, 0, h), .13, n=q), GALV); m.add(shift(lathe([(.14, h), (.24, h + .08), (.27, h + .2), (.22, h + .33), (.001, h + .38)], q), x, 0, 0), GALV, angle=40)
        if l == 0: [m.add(tube([(x + r * math.cos(2 * pi * k / 10), r * math.sin(2 * pi * k / 10), h + z) for r, z in ((.24, .08), (.275, .2), (.225, .33))], .012, 3), DARK, angle=70) for k in range(10)]
    m.add(tube([(.4, 0, 0), (.4, 0, .75), (.46, 0, .93), (.6, 0, 1.0), (.74, 0, .93), (.80, 0, .78)], .12, q), GALV, angle=50)
    if l < 2: m.add(box((.2, .55, .34), (3.0, .42, .34)), GALV, N(l, .01, 0, 0)); [m.add(box((x, .55, .09), (.05, .5, .18)), DARK) for x in (-1.1, .2, 1.5)]
    if l == 0: [m.add(box((x, .55, .34), (.03, .47, .39)), GALV) for x in (-.8, -.05, .7, 1.45)]


def wall_ac(m, l):
    """Outdoor unit on two brackets, with its hose and a stain guard. The wall is at x 0."""
    b = N(l, .015, 0, 0); m.add(box((.25, 0, .02 + .31), (.30, .80, .58)), WHITE, b); fan(m, .402, -.10, .33, .235, l, False)
    for y in (-.28, .28): m.add(box((.21, y, .02), (.42, .04, .04)), GALV); l < 2 and m.add(tube([(.38, y, .02), (.02, y, -.26)], .014, 4), GALV, angle=70)
    if l == 0: [m.add(box((.403, .29, .14 + k * .055), (.008, .15, .012)), DARK) for k in range(8)]; m.add(box((.25, .405, .40), (.18, .012, .20)), GALV, .003); m.add(tube([(.25, .42, .20), (.2, .50, .16), (.06, .52, .2), (.03, .52, .75), (-.05, .52, .8)], .022, 6), RUBBER, angle=70); m.add(tube([(.2, .2, .04), (.12, .22, -.1), (.03, .22, -.5)], .008, 4), st(0xd8d6cc, .5), angle=70)


def wall_lamp(m, l):
    """Bracket lamp beside a shop door, 2.45 m up."""
    m.add(box((.02, 0, 2.45), (.04, .12, .22)), DARK, N(l, .006, 0, 0)); m.add(shift(lathe([(.05, 2.30), (.075, 2.32), (.075, 2.52), (.05, 2.54)], N(l, 14, 8, 5)), .15, 0, 0), (1, .86, .62, .4, 0, 1), angle=40)
    if l < 2: m.add(shift(lathe([(.02, 2.60), (.10, 2.56), (.10, 2.535), (.02, 2.535)], N(l, 14, 8, 5)), .15, 0, 0), DARK, angle=40); m.add(tube([(.03, 0, 2.48), (.08, 0, 2.60), (.15, 0, 2.61)], .012, 5), DARK, angle=70)


def shop_board(m, l):
    """Folding board on the pavement. Lines stand for writing, there are no words."""
    b = N(l, .006, 0, 0)
    for s in (-1, 1):
        a = lambda z, d=0: s * (.27 - .23 * z / 1.02 + d)
        m.add(loft([[(a(z, d), y, z) for z, y in ((.04, -.29), (.04, .29), (1.02, .29), (1.02, -.29))] for d in (-.012, .012)], True, True), st(0x5b3b24, .6), b); m.add(([(a(z, .0145), y, z) for z, y in ((.14, -.25), (.14, .25), (.97, .25), (.97, -.25))], [(0, 1, 2, 3)]), st(0x1c2420, .85), solid=False)
        if l == 0:
            for z, w, c in ((.88, .34, 0xe9dfae), (.76, .26, 0xe8e6df), (.68, .30, 0xe8e6df), (.60, .22, 0xe8e6df), (.52, .28, 0xe8e6df), (.36, .18, 0xd98a5a)): m.add(([(a(q, .016), y, q) for q, y in ((z - .018, -w / 2), (z - .018, w / 2), (z + .018, w / 2), (z + .018, -w / 2))], [(0, 1, 2, 3)]), st(c, .9), solid=False)


def pots(m, l):
    """Three clay pots with stiff leaves, as beside many shop doors."""
    rng = np.random.default_rng(3); q = N(l, 14, 8, 5)
    for y, r, h, c in ((-.42, .20, .40, 0xa65c3a), (.02, .16, .30, 0xc9c2b2), (.40, .22, .44, 0x8e4d33)):
        m.add(shift(lathe([(r * .66, 0), (r * .95, h * .86), (r * 1.08, h * .87), (r * 1.08, h), (r * .92, h), (r * .88, h * .9), (.001, h * .9)] if l < 2 else [(r * .7, 0), (r, h), (.001, h)], q), 0, y, 0), st(c, .85), angle=35)
        for k in range(N(l, 16, 9, 4)):
            a, t, e = rng.random() * 2 * pi, .10 + rng.random() * .38, .40 + rng.random() * .45; w = N(l, .028, .04, .07); d = np.array([math.cos(a), math.sin(a)]); s = np.array([-d[1], d[0]]) * w; P = [(0, h * .9, 1), (.35, h + e * .5, 1.1), (1, h + e, .05)]
            m.add(loft([[tuple(np.append(d * (t * f + .03) + s * g * u + (0, y), z)) for g in (-1, 1)] for f, z, u in P], False, False, closed=False), st((0x3f6b34, 0x55803a, 0x2f5a35)[k % 3], .6), angle=80, solid=False)


def cloth(m, l, prof, W, ribs, sag, drop, stripes, trim=None, shape='wave'):
    """Fabric on ribs. prof: line from the wall to the front rail as (out, up). It hangs a little between the ribs, has small folds towards the front and ends in a loose valance."""
    n = N(l, 24, 12, 1); sub = N(l, 4, 1, 1); rows = N(l, 9, 3, 2); q = np.linspace(0, 1, rows); X = np.interp(q, np.linspace(0, 1, len(prof)), [p[0] for p in prof]); Z = np.interp(q, np.linspace(0, 1, len(prof)), [p[1] for p in prof]); rng = np.random.default_rng(int(W * 100) + ribs); ph = rng.random(8) * 6.3
    def at(y, f, x, z):
        g = abs(math.sin(math.pi * (y / W + .5) * ribs)) if l < 2 else .5; fold = (.010 * math.sin(y * 31 + ph[0] + 2 * f) + .007 * math.sin(y * 53 + ph[1] - 3 * f)) * f if l == 0 else 0
        return (x, y, z - sag * g * math.sin(math.pi * min(1, .12 + f * .88)) + fold)
    for k in range(n):
        Y = np.linspace(-W / 2 + W * k / n, -W / 2 + W * (k + 1) / n, sub + 1); c = TINT(.9) if not stripes or k % 2 or l == 2 else st(0xe9e5da, .9)
        m.add(loft([[at(y, f, x, z) for y in Y] for f, x, z in zip(q, X, Z)], False, False, closed=False), c, angle=60, solid=False)
        d = lambda y: drop - (.07 * (1 - abs(math.sin(math.pi * (y - Y[0]) / (Y[-1] - Y[0])))) if shape == 'wave' and l < 2 else 0); sw = lambda y, v: .035 * v * math.sin(y * 9 + ph[2]) + .018 * v * math.sin(y * 23 + ph[3]) if l == 0 else 0
        V = np.linspace(-W / 2 + W * k / n, -W / 2 + W * (k + 1) / n, N(l, 8, 4, 1) + 1); lip = lambda y, v: (X[-1] + .012 + sw(y, v), y, at(y, 1, 0, Z[-1])[2] - d(y) * v); m.add(loft([[lip(y, v) for y in V] for v in N(l, (0, .5, .86), (0, .86), (0, 1))], False, False, closed=False), c, angle=60, solid=False)
        if l < 2: m.add(loft([[lip(y, v) for y in V] for v in (.86, 1)], False, False, closed=False), trim or c, angle=60, solid=False)


def awning_fixed(m, l):
    """Striped cloth over a steel frame, 3.9 m wide, with scallops. x points away from the wall, z 0 is the floor of the shop."""
    P = [(.02, 3.22), (.65, 3.02), (1.30, 2.76)]; cloth(m, l, P, 3.9, 4, .045, .27, True, TINT(.9))
    for s in (-1, 1): m.add(([(.02, s * 1.94, 3.21), (1.30, s * 1.94, 2.75), (1.30, s * 1.94, 2.52), (.02, s * 1.94, 2.74)], [(0, 1, 2, 3)]), TINT(.9), solid=False)
    if l < 2:
        for y in np.linspace(-1.92, 1.92, N(l, 5, 3, 2)): m.add(tube([(.02, y, 3.19), (1.30, y, 2.735)], .014, N(l, 6, 3, 3)), GALV, angle=70); l == 0 and m.add(tube([(.02, y, 2.66), (1.29, y, 2.72)], .012, 6), GALV, angle=70)
        m.add(tube([(1.30, -1.94, 2.735), (1.30, 1.94, 2.735)], .017, N(l, 6, 4, 3)), GALV, angle=70); m.add(box((.02, 0, 3.24), (.03, 3.9, .05)), GALV)


def awning_roll(m, l):
    """Awning that rolls into a case, on two folding arms, 4 m wide, one colour with a pale edge."""
    cloth(m, l, [(.12, 3.12), (.80, 2.93), (1.55, 2.70)], 3.96, 1, .030, .22, False, st(0xe9e5da, .9), 'flat'); m.add(box((.09, 0, 3.13), (.16, 4.06, .15)), CREAM, N(l, .02, .012, 0)); m.add(box((1.56, 0, 2.70), (.05, 4.0, .06)), CREAM, N(l, .01, 0, 0))
    if l < 2:
        for s in (-1, 1): m.add(tube([(.12, s * 1.72, 3.03), (.78, s * .98, 2.83), (1.53, s * 1.66, 2.68)], .020, N(l, 7, 4, 3)), CREAM, angle=70); l == 0 and m.add(shift(lathe([(.001, -.035), (.035, -.03), (.035, .03), (.001, .035)], 10), .78, s * .98, 2.83), DARK, angle=40)


def awning_dome(m, l):
    """Round awning on five hoops, 3.8 m wide."""
    R = 1.02; arc = [(.02 + R * math.sin(a), 2.62 + .62 * math.cos(a)) for a in np.linspace(0, pi / 2, N(l, 9, 5, 4))]; cloth(m, l, arc, 3.8, 4, .025, .20, False, st(0xd9b45a, .8), 'wave')
    for s in (-1, 1): m.add(([(.02, s * 1.9, 2.62)] + [(x, s * 1.9, z) for x, z in arc], [tuple(range(len(arc) + 1))]), TINT(.9), solid=False)
    if l == 0: [m.add(tube([(x - .012, y, z - .012) for x, z in arc], .012, 5), GALV, angle=70) for y in np.linspace(-1.88, 1.88, 5)]


def pipes(m, l):
    """Rain pipe with brackets and a bundle of cables, one piece of 6.6 m for two storeys. The wall is at x 0."""
    q = N(l, 10, 6, 4); W = st(0xd3cfc4, .55); m.add(tube([(.085, 0, 0), (.085, 0, 6.6)], .055, q), W, angle=60)
    if l < 2:
        for z in (.5, 2.4, 4.3, 6.2): m.add(cyl((.085, 0, z - .05), (.085, 0, z + .05), .066, n=q), W); m.add(box((.03, 0, z), (.06, .17, .035)), GALV)
        for y, r, w in ((.17, .013, .012), (.20, .010, .020), (.235, .012, .015)): m.add(tube([(.018 + w * math.sin(z * 2.1 + y * 40) * .4, y + w * math.sin(z * 1.3 + y * 60), z) for z in np.linspace(0, 6.6, N(l, 15, 5, 2))], r, N(l, 5, 3, 3)), RUBBER, angle=70)
    if l == 0: [m.add(box((.02, .20, z), (.035, .11, .018)), GALV) for z in np.linspace(.4, 6.3, 8)]


# id: builder, reach of the baked shade, stands on something
ROOFS = dict(chiller=(chiller, .8, True), pack=(pack, .6, True), split=(split, .4, True), panelTank=(tank, .8, True), drums=(drum, .6, True), liftHouse=(lift_house, 1., True), skylight=(skylight, .5, True), laundry=(laundry, .5, True), vents=(vents, .5, True), wallAc=(wall_ac, .35, False), wallLamp=(wall_lamp, .2, False), shopBoard=(shop_board, .3, True), pots=(pots, .3, True),
             awnFixed=(awning_fixed, .5, False), awnRoll=(awning_roll, .5, False), awnDome=(awning_dome, .5, False), pipes=(pipes, .15, False))


def main():
    out = sys.argv[1]; os.makedirs(os.path.join(out, 'raw'), exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); reset(); objs = []; one = sys.argv[2:3]; os.makedirs(os.path.join(out, 'roofs'), exist_ok=True)
    for n, (f, d, g) in ROOFS.items():
        if one and n not in one: continue
        for l, lod in enumerate(('near', 'mid', 'far')): m = Model(); f(m, l); ob, t = to_object(f'{n}_{lod}', m, d, (48, 24, 16)[l], g); objs.append(ob); print(f'[roofs] {ob.name}: {t} triangles', flush=True)
    for o in list(bpy.context.scene.objects):
        if o not in objs: bpy.data.objects.remove(o)
    export(os.path.join(out, f'roofs/{one[0]}.glb' if one else 'raw/roofs.glb'))


main()
