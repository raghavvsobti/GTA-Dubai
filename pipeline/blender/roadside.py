"""Guard rails, precast barriers, the median fence, tall lamps and flexible posts of the motorways, columns of bridges and of the metro.

  python pipeline/blender/roadside.py <outDir>

Writes raw/roadside.glb with <id>_near, <id>_mid and <id>_far. x runs along the road, y points to the traffic, z up, metres.
Rail, wall and fence are one panel from x = 0 to 1 in the far model and 0 to 4 (fence 3) in the others. The game puts one after the other.
Proportions are measured from openly licensed dashcam pictures (KartaView, CC BY-SA 4.0). No picture is part of the models.
Part 1 glows at night. Part 5 takes the colour of the instance.
"""
from kit import *

globals().update({k: v for k, v in PROPS.items() if k not in globals()})
ZINC, POST, BOLT = st(0xa9aeb0, .46, .6), st(0x8c8a84, .62, .25), st(0x5c6062, .5, .6)
CONC, GROOVE = st(0xb4b6b3, .9, 0, 5), st(0x65635d, .95)
POLE, DARK, BLACK = st(0xa7aaa8, .5, .45), st(0x4c4a47, .5, .4), st(0x17181a, .6)
GLOW, AMBER, RED = st(0xfff0d2, .4, 0, 1), st(0xe39a12, .3), st(0xc9351f, .5)
# W profile, y towards the traffic, from the lower to the upper edge. The top edge is 0.76 m above the road.
W = [(0, .445), (.028, .455), (.074, .503), (.083, .522), (.074, .545), (.022, .585), (.012, .602), (.022, .619), (.074, .659), (.083, .682), (.074, .701), (.028, .749), (0, .759)]


def beam(m, a, b, prof, y=.05, s=ZINC): m.add(extrude([(y + p, z) for p, z in prof], a, b, 'x', closed=False), s, angle=55, solid=False)


def post(m, x, near):
    m.add(box((x, -.10, .36), (.15, .16, .82)), POST, .012 if near else 0, 2)
    m.add(box((x, .01, .60), (.13, .08, .30)), ZINC if near else POST, .006 if near else 0)


def rail(m, lod):
    if lod == 'far': beam(m, 0, 1, [(0, .45), (.08, .53), (.08, .68), (0, .76)]); m.add(box((.02, -.08, .28), (.04, .12, .56)), POST); return
    near = lod == 'near'; beam(m, 0, 4, W if near else [W[0], W[3], W[6], W[9], W[12]]); post(m, 0, near)
    if near:
        beam(m, -.16, .16, W, .054)  # the lap over the joint
        for z in (.522, .682):
            for x in (-.11, -.04, .04, .11): V, F = lathe([(.019, 0), (.019, .008), (.008, .014)], 8); m.add(([(p[0] + x, .137 + p[2], z - p[1]) for p in V], F), BOLT)
        m.add(cyl((0, .06, .602), (0, .092, .602), .022, .016, 10), BOLT); m.add(box((0, .072, .80), (.07, .012, .07)), st(0x777b7c, .5, .5), .003); m.add(box((0, .080, .80), (.055, .006, .055)), AMBER)


def rail_end(m, lod):
    """The spoon at the end of a row. It starts at x = 0 and points along x."""
    near = lod == 'near'; prof = W if near else [W[0], W[3], W[6], W[9], W[12]]; n = 6 if near else 2; rings = []
    for i in range(n + 1): t = i / n; k = 1 - .75 * t ** 2; rings.append([(.62 * t, .05 + p * k - .16 * t * t, .602 + (z - .602) * (1 + .12 * math.sin(t * pi))) for p, z in prof])
    m.add(loft(rings, False, False, closed=False), ZINC, angle=55, solid=False); post(m, 0, near)
    if near: m.add(cyl((.62, -.10, .43), (.62, -.10, .775), .024, n=8), ZINC, angle=60)
    m.add(box((.625, -.055, .60), (.012, .10, .30)), AMBER)


NJ = [(.29, 0), (.29, .08), (.165, .33), (.105, .86), (-.105, .86), (-.165, .33), (-.29, .08), (-.29, 0)]


def wall(m, lod):
    """Precast barrier with a joint and two drain slots a segment."""
    if lod == 'far': m.add(extrude(NJ, 0, 1, 'x', cap=False), CONC, angle=25); return
    near = lod == 'near'
    if not near: m.add(extrude(NJ, 0, 4, 'x'), CONC, angle=25); m.add(box((2, .285, .045), (.5, .012, .07)), GROOVE); return
    # the slots are real holes in the foot: three feet carry the profile above them
    top = [p for p in NJ if p[1] > .1]; lo = [(.288, .105), *top, (-.288, .105)]; m.add(extrude(lo, .012, 3.988, 'x'), CONC, .014, 2, 25)
    for a, b in ((.012, .8), (1.25, 2.75), (3.2, 3.988)): m.add(extrude([(.29, 0), (.29, .11), (-.29, .11), (-.29, 0)], a, b, 'x'), CONC, .01, 1, 25)
    m.add(box((2, 0, .02), (3.9, .30, .04)), GROOVE)
    for x in (1.0, 3.0): m.add(cyl((x, 0, .855), (x, 0, .866), .03, n=10), GROOVE)
    for s in (-1, 1): m.add(box((.35, s * .128, .72), (.10, .03, .06)), AMBER, .004)


def fence(m, lod):
    """Posts and the frame of the mesh. The mesh itself is one sheet that the game draws."""
    if lod == 'far': return m.add(box((.5, 0, 1.0), (1, .01, .03)), POST)
    near = lod == 'near'; n = 8 if near else 4; m.add(tube([(0, 0, 0), (0, 0, 1.85), (0, .06, 2.05), (0, .22, 2.22)] if near else [(0, 0, 0), (0, 0, 1.9), (0, .22, 2.22)], .03, n), POLE, angle=60)
    for z in ((.12, 1.05, 1.9) if near else (1.9,)): m.add(tube([(0, .03, z), (3, .03, z)], .012, 6 if near else 3), POLE, angle=60)
    if near: m.add(box((0, 0, .03), (.24, .24, .1)), CONC, .02)


# The pole is 20 m high and the game stretches it. The head sits on its top, so it keeps its shape.
def mast(m, lod):
    n = {'near': 20, 'mid': 10, 'far': 5}[lod]
    if lod == 'far': m.add(cyl((0, 0, 0), (0, 0, 20), .19, .10, n, False, False), POLE); return
    m.add(lathe([(.215, .0), (.19, 8.7), (.19, 8.72), (.155, 8.95), (.155, 9.0), (.095, 20)], n, cap0=False), POLE, angle=40)
    if lod == 'near':
        m.add(extrude(rrect(.62, .62, .05, 3), .0, .04, 'z'), BOLT, .008); m.add(extrude(rrect(.95, .95, .06, 3), -.4, .02, 'z'), CONC, .03); m.add(box((.205, 0, .95), (.05, .16, .55)), st(0x8f9290, .5, .4), .01)
        for a in range(8): x, y = .26 * math.cos(a * pi / 4), .26 * math.sin(a * pi / 4); m.add(cyl((x, y, .04), (x, y, .12), .02, n=6), BOLT)


def tee(m, lod):
    """Two arms in a flat V across the road, each with a long lamp."""
    near = lod == 'near'; m.add(cyl((0, 0, -.35), (0, 0, .10), .115, .10, 14 if near else 6), POLE, angle=40)
    for s in (-1, 1):
        if lod == 'far': m.add(box((0, s * .72, .05), (.18, 1.45, .10)), DARK); continue
        m.add(tube([(0, 0, -.02), (0, s * .45, .04), (0, s * .72, .08)], [.055, .05, .045], 10 if near else 5), POLE, angle=60)
        P = [(.045, .02), (.13, .0), (.15, .035), (.12, .09), (.0, .115), (-.12, .09), (-.15, .035), (-.13, .0), (-.045, .02)]
        rings = [[(x * k, s * y, .055 + (y - .6) * .07 + z * (.55 + .45 * k)) for x, z in P] for y, k in ((.60, .45), (.70, .85), (.95, 1), (1.25, .95), (1.42, .6))]; m.add(loft(rings if s > 0 else [r[::-1] for r in rings]), st(0x8d908e, .45, .45), angle=40)
        m.add(box((0, s * 1.02, .080), (.20, .56, .02), 0, 0), GLOW)


def bow(m, lod):
    """Bridge lamp: a straight foot that bends over the road in one sweep, 13 m high with 3.8 m reach."""
    k = {'near': 18, 'mid': 9, 'far': 3}[lod]; n = {'near': 14, 'mid': 7, 'far': 3}[lod]; P, R = ([(0, 0, .0), (0, .0, 5.2)], [.13, .11]) if lod == 'far' else ([(0, 0, .0), (0, 0, 1.6), (0, .0, 5.2)], [.13, .13, .11])
    for i in range(1, k + 1): t = i / k; P.append((0, 3.1 * t ** 2.15, 5.2 + 7.7 * (1 - (1 - t) ** 1.45))); R.append(.11 - .055 * t)
    m.add(tube(P, R, n), DARK, angle=60)
    if lod == 'near': m.add(lathe([(.17, 0), (.17, 1.7), (.13, 1.95)], 14), DARK, angle=40); m.add(extrude(rrect(.5, .5, .04, 2), 0, .04, 'z'), BOLT, .006)
    if lod == 'far': m.add(box((0, 3.45, 12.94), (.28, .9, .08)), DARK)
    else: m.add(loft([[(x * w, y, 12.9 + z) for x, z in ((-.16, .0), (.16, .0), (.12, .08), (-.12, .08))] for y, w in ((3.0, .5), (3.25, 1), (3.75, .95), (3.95, .5))]), DARK, angle=40)
    m.add(box((0, 3.5, 12.895), (.22, .5, .012)), GLOW)


def flex(m, lod):
    n = {'near': 14, 'mid': 8, 'far': 4}[lod]; o = st(0xd9481c, .5)
    if lod == 'far': m.add(cyl((0, 0, 0), (0, 0, .78), .045, .04, n), o); return
    m.add(lathe([(.11, 0), (.11, .02), (.05, .05), (.042, .10), (.042, .74), (.03, .78)], n), o, angle=40)
    for a, b in ((.44, .52), (.60, .68)): m.add(lathe([(.0435, a), (.0435, b)], n, cap0=False, cap1=False), st(0xf0efe9, .25), angle=80, solid=False)


def around(P, n):
    """The outline P, corners in turn, met by n rays from the middle. So outlines of different shape join ring by ring."""
    out = []
    for i in range(n):
        a = (i + .5) / n * 2 * pi; dx, dy = math.cos(a), math.sin(a); best = None
        for (x0, y0), (x1, y1) in zip(P, P[1:] + P[:1]):
            ex, ey = x1 - x0, y1 - y0; q = dx * ey - dy * ex
            if abs(q) < 1e-9: continue
            t, u = (x0 * ey - y0 * ex) / q, (x0 * dy - y0 * dx) / q
            if t > 0 and -1e-6 <= u <= 1 + 1e-6 and (best is None or t < best): best = t
        out.append((dx * best, dy * best))
    return out


def metro_head(m, lod):
    """Head of a metro column: from the round shaft to a long diamond with a flat end, the red mark on it. Top at 0, bottom at -1, 2.6 m to each side. The game stretches it."""
    n = {'near': 48, 'mid': 24, 'far': 12}[lod]; pale, D = st(0xbfc2c1, .8), [(1.45, .55), (.55, 2.6), (-.55, 2.6), (-1.45, .55), (-1.45, -.55), (-.55, -2.6), (.55, -2.6), (1.45, -.55)][::-1]
    P = around(D, n); C = [(math.cos((i + .5) / n * 2 * pi), math.sin((i + .5) / n * 2 * pi)) for i in range(n)]; ring = lambda k, z: [(c[0] * (1 - k) + p[0] * k, c[1] * (1 - k) + p[1] * k, z) for p, c in zip(P, C)]
    m.add(loft([ring(0, -1), ring(.03, -.97), ring(1, -.40), ring(1, -.03), [(p[0] * .97, p[1] * .985, 0) for p in P]]), pale, angle=28)
    if lod == 'near':
        for y in (-1.5, 1.5): m.add(box((0, y, .02), (.9, .7, .12)), pale, .02)
        m.add(cyl((0, 0, -1.10), (0, 0, -1.0), 1.03, 1.03, 48), pale, angle=40)
    for s in (-1, 1):
        hexa = lambda k, y: ([(x * k, y, -.215 + z * k) for x, z in ((-.50, 0), (-.28, .165), (.28, .165), (.50, 0), (.28, -.165), (-.28, -.165))][::s], [(0, 1, 2, 3, 4, 5)])
        m.add(hexa(1, s * 2.604), st(0xf1efe9, .5), solid=False); m.add(hexa(.80, s * 2.609), st(0xb5202c, .45), solid=False)


def section(w, d, r, k): return [(x, y) for x, y in rrect(d, w, r, k)]


def pier_shaft(m, lod):
    """One metre of a bridge column, 1.7 m along the road and 2.4 m across, round corners and a shallow groove on each face."""
    k = {'near': 6, 'mid': 3, 'far': 1}[lod]; m.add(extrude(section(2.4, 1.7, .55, k), 0, 1, 'z', cap=False), CONC, angle=50, solid=False)
    if lod == 'near': [m.add(box((s * .851, y, .5), (.012, .07, 1)), GROOVE) for s in (-1, 1) for y in (-.35, .35)]


def pier_head(m, lod):
    """The flared top of a bridge column. Top at 0, 2.6 m high. A short curve out of the shaft, then a flat slope that ends in an upright edge, 5.4 m wide and 3.6 m along the road."""
    k = {'near': 6, 'mid': 3, 'far': 1}[lod]; P = {'near': [(0, 0), (.12, .015), (.24, .055), (.35, .12), (.46, .22), (.56, .35), (.84, .985), (.87, 1)], 'mid': [(0, 0), (.3, .08), (.56, .35), (.85, 1)], 'far': [(0, 0), (.45, .2), (.85, 1)]}[lod]
    R = [[(x, y, -2.6 + 2.6 * h) for x, y in section(2.4 + 3.0 * t, 1.7 + 1.9 * t, .55 - .3 * t, k)] for h, t in P]; R.append([(x, y, 0) for x, y, _ in R[-1]]); m.add(loft(R, cap0=False), CONC, angle=32)


# Petrol station with an invented brand, "Rimal" (sands). Colours, name and mark are our own.
PLUM, SUN, WHITE_, GREY_ = st(0x4a1f3d, .35, .1), st(0xe08a2c, .35, .1), st(0xf1f0ec, .32, .05), st(0x9a9c9b, .5, .2)
CANOPY = 5.15


def dunes(m, at, w, h, steps):
    """The mark: a sun over two dunes, on a surface at(u, v)."""
    c = [(u / steps * 2 - 1) for u in range(steps + 1)]; low = lambda t: h * (-.42 + .16 * math.cos(3.0 * t + .5)); top = lambda t: h * (-.10 + .22 * math.sin(2.6 * t + .9))
    for f, g, s in ((low, lambda t: -h * .5, PLUM), (top, lambda t: low(t) + .07 * h, SUN)):
        V = [tuple(at(w * .5 * t, k(t))) for t in c for k in (g, f)]; m.add((V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(steps)]), s, solid=False)
    n = max(6, steps * 2); V = [tuple(at(.13 * w + .13 * h * math.cos(2 * pi * i / n), .34 * h + .13 * h * math.sin(2 * pi * i / n))) for i in range(n)]; m.add((V, [tuple(range(n))]), SUN, solid=False)


def fuel_roof(m, lod):
    """The canopy and the slab under it, 24 m by 16 m. The game stretches it to the mapped size."""
    near = lod == 'near'; X, Y, z = 12, 8, CANOPY; m.add(box((0, 0, .02), (25.5, 18.5, .10)), st(0xa29f97, .85, 0, 5), 0)
    if lod == 'far': m.add(box((0, 0, z + .55), (24, 16, 1.1)), WHITE_); m.add(box((0, 0, z + .20), (24.06, 16.06, .34)), PLUM); return
    m.add(box((0, 0, z + .62), (23.6, 15.6, .9)), WHITE_)
    # the edge: a white band, a plum band with a thin orange line above it
    for a, b, o, s in ((.42, 1.12, 0, WHITE_), (.02, .36, .03, PLUM), (.36, .42, .045, SUN)):
        for q, w, c in ((0, 24, -Y), (0, 24, Y)): m.add(box((0, c + math.copysign(1, c) * (o - .07), z + (a + b) / 2), (w + 2 * o, .14, b - a)), s, .02 if near else 0, 1)
        for c in (-X, X): m.add(box((c + math.copysign(1, c) * (o - .07), 0, z + (a + b) / 2), (.14, 16 + 2 * o, b - a)), s, .02 if near else 0, 1)
    if near:
        for i in range(12): m.add(box((-11 + 2 * i, 0, z + .165), (.03, 15.7, .012)), GREY_)
        for i in range(4): m.add(cyl((-9 + 6 * i, 6.6, z + 1.05), (-9 + 6 * i, 6.6, z + 1.35), .10, n=10), GREY_)
        for i in range(-3, 4): m.add(box((4 * i, 0, .073), (.02, 18.4, .006)), GROOVE)
    for i in range(4):
        for j in range(3): x, y = -9 + 6 * i, -5 + 5 * j; near and m.add(box((x, y, z + .15), (.62, .62, .06)), GREY_, .015); m.add(box((x, y, z + .115), (.50, .50, .02)), GLOW)


def fuel_post(m, lod):
    near = lod == 'near'; m.add(extrude(rrect(.46, .46, .06, 4 if near else 1), 0, CANOPY + .2, 'z'), WHITE_, angle=40)
    if lod == 'far': return
    m.add(extrude(rrect(.48, .48, .06, 4 if near else 1), 3.6, 4.1, 'z'), PLUM, angle=40); m.add(extrude(rrect(.60, .60, .06, 3 if near else 1), 0, .9, 'z'), st(0x77797a, .35, .7), .015 if near else 0, angle=40)


def fuel_pump(m, lod):
    """An island 5.2 m long with one pump for both sides, two steel hoops and a bin."""
    near = lod == 'near'
    if lod == 'far': m.add(box((0, 0, .09), (5.0, 1.24, .2)), CONC)
    else: m.add(extrude(rrect(5.2, 1.24, .5, 6 if near else 2), 0, .19, 'z'), CONC, .02 if near else 0)
    if lod == 'far': m.add(box((0, 0, 1.2), (1.15, .62, 2.0)), WHITE_); m.add(box((0, 0, 2.1), (1.2, .66, .3)), PLUM); return
    m.add(extrude(rrect(5.24, 1.28, .5, 6 if near else 2), .02, .12, 'z', cap=False), st(0xd9a514, .6), solid=False)
    b = .025 if near else 0; m.add(box((0, 0, .72), (1.10, .56, 1.06)), WHITE_, b); m.add(box((0, 0, 1.55), (1.10, .50, .60)), DARK, b); m.add(box((0, 0, 2.02), (1.22, .62, .34)), PLUM, b); near and m.add(box((0, 0, 1.84), (1.24, .64, .03)), SUN)
    for s in (-1, 1):
        m.add(box((-.12, s * .255, 1.60), (.52, .02, .34)), st(0x9fc4d8, .2, 0, 1)); m.add(box((.36, s * .255, 1.55), (.22, .02, .26)), BLACK)
        for i, c in enumerate((PLUM, SUN, st(0x2f7d4f, .4))):
            x = -.36 + .30 * i; m.add(box((x, s * .29, 1.02), (.20, .05, .40)), c, .01 if near else 0)
            if near: m.add(tube([(x, s * .32, 1.12), (x, s * .40, 1.02), (x + .02, s * .37, .90)], .022, 5), BLACK, angle=60); m.add(tube([(x + .02, s * .36, .92), (x + .05, s * .46, .45), (x + .10, s * .40, .34), (x + .13, s * .33, .60), (x + .13, s * .28, 1.24)], .016, 4), BLACK, angle=60)
        m.add(tube([(s * 2.1, -.42, .1), (s * 2.1, -.42, .95), (s * 2.1, -.30, 1.08), (s * 2.1, .30, 1.08), (s * 2.1, .42, .95), (s * 2.1, .42, .1)], .045, 10 if near else 4), st(0xc9cbcc, .3, .9), angle=60)
    if near: m.add(box((1.35, 0, .62), (.36, .36, .86)), DARK, .03)
    if near: m.add(text_plate(('95', .11), lambda u, v: (-.12 + u, -.268, 1.60 + v)), BLACK, solid=False); m.add(text_plate(('95', .11), lambda u, v: (-.12 - u, .268, 1.60 + v)), BLACK, solid=False)


def text_plate(t, at, tol=.012):
    from transit_kit import flat
    from transit_letters import letters
    return flat(letters(t[0], t[1], True, 2), at, t[1] * tol)


def fuel_name(m, lod):
    """The name on the edge of the canopy. It faces -y."""
    z = CANOPY + .77
    if lod != 'far': dunes(m, lambda u, v: (-1.75 + u, -.012, z + v), .95, .62, 10 if lod == 'near' else 4)
    tol = .02 if lod == 'near' else .07
    if lod == 'far': m.add(box((-.05, -.006, z), (1.4, .012, .28)), PLUM); m.add(box((1.75, -.006, z - .04), (1.3, .012, .24)), PLUM); return
    for t, h, x in (('Rimal', .36, -.05), ('\u0631\u0645\u0627\u0644', .44, 1.75)): m.add(text_plate((t, h), lambda u, v: (x + u, -.012, z - h * .5 + v), tol), PLUM, solid=False)


def fuel_sign(m, lod):
    """The tall sign beside the road, 9.6 m high. The broad sides face along x."""
    near = lod == 'near'; b = .03 if near else 0; m.add(box((0, 0, .10), (1.1, 3.0, .5)), CONC, .03 if near else 0); m.add(box((0, 0, 3.0), (.52, 2.30, 5.6)), PLUM, b); m.add(box((0, 0, 7.7), (.56, 2.36, 3.8)), WHITE_, b); m.add(box((0, 0, 5.80), (.60, 2.40, .10)), SUN, .01 if near else 0)
    for s in (-1, 1):
        at = lambda u, v, o=0.0: (s * (.292 + o), s * u, v)
        if lod == 'far': m.add(([at(-.75, 7.95), at(.75, 7.95), at(.75, 8.85), at(-.75, 8.85)], [(0, 1, 2, 3)]), SUN, solid=False); continue
        dunes(m, lambda u, v: at(u, 8.62 + v), 1.75, 1.25, 12 if near else 2); tol = .02; flat = lambda u, v, w, h: ([at(u - w / 2, v - h / 2), at(u + w / 2, v - h / 2), at(u + w / 2, v + h / 2), at(u - w / 2, v + h / 2)], [(0, 1, 2, 3)])
        m.add(text_plate(('\u0631\u0645\u0627\u0644', .52), lambda u, v: at(u, 7.16 + v), tol) if near else flat(0, 7.34, 1.3, .30), PLUM, solid=False); m.add(text_plate(('Rimal', .42), lambda u, v: at(u, 6.32 + v), tol) if near else flat(0, 6.47, 1.2, .26), PLUM, solid=False)
        for i, t in enumerate(('98', '95', '91')): z = 4.7 - 1.05 * i; m.add(box((s * .27, 0, z), (.02, 1.9, .82)), BLACK, .008 if near else 0); m.add(text_plate((t, .48), lambda u, v: (s * .288, s * (u - .45), z - .24 + v), tol) if near else flat(-.45, z, .56, .36), st(0xffd9a0, .4, 0, 1), solid=False); m.add(box((s * .284, s * .45, z), (.012, .62, .34)), st(0xffb347, .4, 0, 1))


class Mirror(Model):
    """The same piece for the other end of a row."""
    def add(s, vf, style, *a, **k): return super().add(([(p[0], -p[1], p[2]) for p in vf[0]], [tuple(reversed(f)) for f in vf[1]]), style, *a, **k)


# id: builder, reach of the baked shade, stands on the ground
ALL = dict(rail=(rail, .4, True), railEnd=(rail_end, .4, True), railEndL=(rail_end, .4, True), wall=(wall, .5, True), fence=(fence, .3, True), mast=(mast, .6, True), tee=(tee, .3, False), bow=(bow, .4, True), flex=(flex, .2, True), fuelRoof=(fuel_roof, 1.2, True), fuelPost=(fuel_post, .5, True), fuelPump=(fuel_pump, .5, True), fuelName=(fuel_name, .05, False), fuelSign=(fuel_sign, .5, True), metroHead=(metro_head, .8, False), pierShaft=(pier_shaft, .5, False), pierHead=(pier_head, .8, False))


def main():
    out = sys.argv[1]; os.makedirs(os.path.join(out, 'raw'), exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); reset(); objs = []
    for n, (f, d, g) in ALL.items():
        for lod in ('near', 'mid', 'far')[:2 if n == 'metroHead' else 3]: m = (Mirror if n[-1] == 'L' else Model)(); f(m, lod); ob, t = to_object(f'{n}_{lod}', m, d, 32 if lod == 'near' else 16, g); objs.append(ob); print(f'[roadside] {ob.name}: {t} triangles', flush=True)
    for o in list(bpy.context.scene.objects):
        if o not in objs: bpy.data.objects.remove(o)
    export(os.path.join(out, 'raw/roadside.glb'))


main()
