"""Trucks, vans, ambulance and fire engine. Sizes: data/vehicles_heavy.json. Plain lettering, no maker's badge and no company brand."""
from transit_body import *
from transit_buses import head, tails, wipers, door, windows, grille, stripes, floor, arches

AMB = st(0xffa21a, .25, 0, 8); LIME = st(0xc6e021, .35, 0); SAND = st(0xb99a68, .95); GALV = st(0xa9adae, .45, .6); ALU = st(0xc3c7c9, .32, .75); GREY = st(0x7d8285, .6, .2); TARP = st(0x2f4a63, .8)


def cab(m, xf, lc, w, h, z0=.42, zb=1.42, zt=2.34, base=PAINT, wheel=None, r=.5, rake=.16, deep=False, crew=False, sign=None, mir=.46):
    """Cab over the engine, from xf backwards. deep: roof spoiler of a road tractor. crew: second row with its own doors."""
    hw = w / 2; ox = xf - lc / 2; l = lc; sec = [(hw - .07, z0), (hw - .02, z0 + .12), (hw, z0 + .5), (hw - .02, zb), (hw - .07, zt), (hw - .12, h - .16), (hw - .24, h - .04), (hw - .5, h), (0, h + .02)]
    P = np.array(sec); hz = lambda z: np.interp(z, P[:, 1], P[:, 0]); rd = lambda y, z, q: q * (1 - math.sqrt(max(0, 1 - max(0, min(1, (y - (hz(z) - q)) / q)) ** 2)))
    f = lambda y, z: xf - .05 * max(0, 1 - (z - z0) / .5) - rake * max(0, (z - zb) / (h - zb)) ** 1.3 - .10 * (y / hw) ** 2 - rd(y, z, .16) - .28 * max(0, (z - (h - .3)) / .3) ** 2.2
    sh = Shell(sec, f, lambda y, z: xf - lc + rd(y, z, .05) + .10 * max(0, (z - (h - .2)) / .2) ** 2); sh.fz = [z0 + .5, zb, (zb + zt) / 2, zt, h - .2, h - .1, h - .04]; b = Body(m, sh, base)
    b.wall(rect(-99, 0, 99, z0 + .16), PLASTIC, 1); b.add('f', rect(-9, 0, 9, z0 + .14), PLASTIC, 1); b.add('f', rr(-hw + .16, z0 + .62, hw - .16, zb - .10, .06), BLACK, 2); grille(b, m, hw - .22, z0 + .68, int((zb - z0 - .85) / .085), .085, 'f'); b.add('f', rr(-hw + .10, zb - .05, hw - .10, zt + .06, .1), BLACK, 1); b.add('f', rr(-hw + .14, zb, hw - .14, zt, .09), GLASS, 2)
    y = hw - .30; b.add('f', both(rr(y - .24, z0 + .24, y + .20, z0 + .50, .05)), BLACK, 1); b.add('f', both(rr(y - .20, z0 + .28, y + .06, z0 + .46, .04)), lampface(m), 2)
    if m.L == 0:
        for e in (1, -1): b.after.append(lambda e=e: [bowl(m, sh, 'f', e * (y + k), z0 + .37, .058, HEAD, n=12) for k in (-.135, -.005)])
        b.after.append(lambda: cover(b, 'f', both(rr(y - .21, z0 + .27, y + .18, z0 + .47, .04))))
        b.wall(rr(xf - 1.02, z0 + .04, xf - .52, z0 + .12, .02), BLACK, 0); b.add('f', line((-hw + .12, zb - .075), (hw - .12, zb - .075), w=.012), PLASTIC, 0) # step and seam of the front flap
    q = rr(y + .08, z0 + .28, y + .17, z0 + .46, .02); b.add('f', q, INDL, 1); b.add('f', flipx(q), INDR, 1); b.add('f', rr(-.42, z0 + .20, .42, z0 + .48, .03), BLACK, 1)
    if wheel is not None: b.wall(arch(wheel, r + .08), None, 1); well(m, wheel, r + .08, hw)
    a = xf - (lc if not crew else 1.62); n = [(xf - .30, a + .16)] + ([(a - .06, xf - lc + .16)] if crew else [])
    for i, (x1, x0) in enumerate(n): # side windows and door seams
        top = x1 - .16 if i == 0 else x1; b.wall(poly((x0, zb + .04), (x1, zb + (-.10 if i == 0 else .04)), (top, zt - .02), (x0, zt - .02)).buffer(.03, quad_segs=1), BLACK, 1); b.wall(poly((x0, zb + .04), (x1, zb + (-.10 if i == 0 else .04)), (top, zt - .02), (x0, zt - .02)), GLASS, 2)
        b.wall(line((x1 + .06, z0 + .2), (x1 + .06, zb - .1), w=.014), PLASTIC, 0); b.wall(line((x0 - .07, z0 + .2), (x0 - .07, zt + .06), w=.014), PLASTIC, 0); b.wall(rr(x0 + .00, zb - .19, x0 + .22, zb - .10, .03), BLACK, 0); b.after.append(lambda x0=x0: [m.add(box((x0 + .11, e * (hw + .004), zb - .135), (.17, .022, .028)), base, bevel=.006) for e in (1, -1)] if m.L == 0 else None)
    b.build((TRIM, zb - .35)); plate(m, f(.1, z0 + .34) + .015, z0 + .34, 1); wipers(m, sh, zb + .02, .45)
    for e in (1, -1): mirror(m, xf - .22, e * (hw - .06), zb + .42, mir, .18)
    if m.L == 0:
        fl = zb - .30; seat(m, xf - 1.02, .52, fl - .30, .52); seat(m, xf - 1.02, -.52, fl - .30, .52); person(m, xf - 1.0, .52, fl + .22, arms=.42); steering(m, xf - .50, .52, fl + .50, .2, .7); m.add(box((xf - .42, 0, zb - .28), (.4, w - .35, .5)), PLASTIC); m.add(box((xf - lc / 2 - .1, 0, fl - .32), (lc - .35, w - .2, .06)), FLOOR)
        if crew: seat(m, xf - 2.3, 0, fl - .30, 1.8)
        for e in (1, -1): m.add(box((xf - .62, e * (hw + .0), z0 + .06), (.5, .10, .05)), PLASTIC) if wheel is None else None
    if m.L < 2: # tinted visor over the windscreen, and the mirrors that show the kerb
        V = [tuple(Vector(sh.end(1, o)(u, z, z)[0])) for z, o in ((zt + .10, .03), (zt - .05, .09)) for u in np.linspace(-hw + .14, hw - .14, 7 if m.L == 0 else 3)]; k = len(V) // 2; F = [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]; m.add((V, F), DARKGLASS[:5] + (0,), angle=60, solid=False); m.add((V, [f[::-1] for f in F]), DARKGLASS[:5] + (0,), angle=60, solid=False)
        if m.L == 0: [m.add(box((xf - .24, e * (hw + .13), zb + .42 + mir * .72), (.09, .17, .17)), PLASTIC, bevel=.02) for e in (1, -1)]
    if deep and m.L < 2: m.add(loft([[(x, y, z) for y, z in ((-hw + .22, h - .05), (hw - .22, h - .05), (hw - .30, h + k), (-hw + .30, h + k))] for x, k in ((xf - .62, .02), (xf - 1.2, .46), (xf - lc + .06, .74))]), base, angle=50, bevel=.03 if m.L == 0 else 0)
    if sign and m.L < 2: lampbar(m, xf - .62, 0, h, 1.0, sign, .22, .12)
    return b, sh


def chassis(m, x0, x1, z=.92, w=.84, tank=None, r=.5):
    if m.L == 2: m.add(box(((x0 + x1) / 2, 0, z), (x0 - x1, w, .26)), FRAME); return
    for e in (1, -1): m.add(box(((x0 + x1) / 2, e * w / 2, z), (x0 - x1, .09, .27)), FRAME)
    if m.L == 0:
        for x in np.arange(x1 + .3, x0, 1.1): m.add(box((float(x), 0, z), (.09, w, .2)), FRAME)
        m.add(cyl((x0 - .5, 0, z - .22), (x1 + 1.2, 0, r + .05), .06, n=6), FRAME, angle=80, solid=False)
    if tank: x, l = tank; m.add(extrude([(p[0] + .86, p[1] + .72) for p in rrect(.56, .58, .14, 3 if m.L == 0 else 1)], x - l / 2, x + l / 2), ALU, angle=50); m.add(box((x, -.86, .72), (l * .7, .5, .5)), PLASTIC, bevel=.03 if m.L == 0 else 0)
def tailbar(m, x, w, z=.78):
    """Lamps, plate and striped board at the back."""
    m.add(box((x + .05, 0, z), (.08, w - .1, .16)), FRAME)
    for e in (1, -1):
        s = -1 if m.L else 1; y = e * (w / 2 - .26); quadd(m, [(x, y + .17, z - .07), (x, y - .17, z - .07), (x, y - .17, z + .07), (x, y + .17, z + .07)], TAIL)
        if m.L < 2: k = e * .13; quadd(m, [(x - .004, y + k + .035, z - .06), (x - .004, y + k - .035, z - .06), (x - .004, y + k - .035, z + .06), (x - .004, y + k + .035, z + .06)], INDL if e > 0 else INDR)
        if m.L == 0: # reflective chevrons
            for i in range(4): u = e * (.12 + i * .13); quadd(m, [(x - .003, u + .05, z - .07), (x - .003, u - .02, z - .07), (x - .003, u + .02, z + .07), (x - .003, u + .09, z + .07)], RED if i % 2 else LIME)
    plate(m, x - .012, z - .16, -1)
def guards(m, xs, w, r=.5):
    """Mudguards and side rails."""
    if m.L: return
    for x in xs:
        A = [pi * (.08 + .84 * j / 7) for j in range(8)]
        for e in (1, -1): V = [(x + (r + .09) * cos(a), e * (w / 2 - o), r + (r + .09) * sin(a)) for o in (.02, .60) for a in A]; F = [(j, j + 1, 9 + j, 8 + j) for j in range(7)]; m.add((V + [(p[0] * 1.0, p[1], p[2] - .015) for p in V], [f if e < 0 else f[::-1] for f in F] + [tuple(16 + q for q in (f[::-1] if e < 0 else f)) for f in F]), PLASTIC, angle=70, solid=False)
def under(m, x0, x1, w):
    if m.L < 2: [m.add(box(((x0 + x1) / 2, e * (w / 2 - .04), z), (x0 - x1, .04, .10)), ALU) for e in (1, -1) for z in (.55, .82)]
def lamps_side(m, xs, w, z):
    if m.L == 0: [m.add(box((x, e * (w / 2 + .005), z), (.10, .02, .04)), st(0xd9731a, .4)) for x in xs for e in (1, -1)]
def paintbox(m, x0, x1, w, z0, z1, layers=(), base=WHITE, back=(), front=(), r=.03, texts=()):
    """A box body whose walls take painted shapes. x0 is the front."""
    hw = w / 2; sec = [(hw, z0), (hw, z1 - r), (hw - r, z1), (0, z1 + .005)]; s = Shell(sec, lambda y, z: x0, lambda y, z: x1, [0]); b = Body(m, s, base)
    for q in layers: b.wall(*q)
    for q in back: b.add('b', *q)
    for q in front: b.add('f', *q)
    b.build(None, belly=FRAME); [b.text(*t) for t in texts]; return b


# ---------------------------------------------------------------- road tractor and container trailer
def tractor(m):
    xf = 2.23; w = 2.5; fa, ra = xf - 1.40, xf - 5.10; b, sh = cab(m, xf, 2.28, w, 3.18, wheel=fa, deep=True, zb=1.62, zt=2.56, r=.51); chassis(m, xf - 1.9, xf - 5.85, tank=(xf - 3.2, 1.1)); axle(m, fa, w - .06, .51, .31, rim=ALU, holes=10); axle(m, ra, w - .06, .51, .29, dual=True, holes=10); guards(m, [ra], w - .02, .51)
    m.add(box((ra + .3, 0, 1.16), (1.0, .92, .1)), PLASTIC); tailbar(m, xf - 5.85, 1.9, .84)
    if m.L == 0:
        for e in (1, -1): m.add(box((xf - 2.42, e * 1.12, 2.28), (.34, .05, 1.75)), PAINT) # side deflectors
        m.add(cyl((xf - 2.5, -.95, .9), (xf - 2.5, -.95, 2.9), .07, n=8), CHROME, angle=70); m.add(box((xf - 2.45, 0, 1.5), (.28, 1.5, .8)), PLASTIC)
def corrugated(m, x0, x1, y, z0, z1, style, n, d=.036):
    if m.L: quadd(m, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)][::(1 if y < 0 else -1)] if x1 > x0 else [(x1, y, z0), (x0, y, z0), (x0, y, z1), (x1, y, z1)][::(1 if y < 0 else -1)], style); return
    e = sg_(y); p = (x0 - x1) / n; X = [(x0 - p * (i + k), 0 if j < 2 else d) for i in range(n) for j, k in enumerate((0, .30, .5, .8))] + [(x1, 0)]; V = [(x, y - e * o, z) for z in (z0, z1) for x, o in X]; q = len(X); m.add((V, [((i, i + 1, q + i + 1, q + i) if e > 0 else (q + i, q + i + 1, i + 1, i)) for i in range(q - 1)]), style, angle=20, solid=False)
def container(m, x0, x1, z0, style, name):
    w, h = 2.438, 2.59; hw = w / 2; dark = tuple(v * .55 for v in style[:3]) + style[3:]; z1 = z0 + h
    for e in (1, -1):
        corrugated(m, x0 - .12, x1 + .12, e * (hw - .02), z0 + .15, z1 - .10, style, 40); m.add(box(((x0 + x1) / 2, e * (hw - .05), z0 + .08), (x0 - x1, .10, .16)), style); m.add(box(((x0 + x1) / 2, e * (hw - .05), z1 - .05), (x0 - x1, .10, .10)), style)
        for x in (x0 - .08, x1 + .08): m.add(box((x, e * (hw - .08), (z0 + z1) / 2), (.16, .16, h)), style)
    quadd(m, [(x0, hw, z1 - .01), (x1, hw, z1 - .01), (x1, -hw, z1 - .01), (x0, -hw, z1 - .01)], style); quadd(m, [(x0 - .02, -hw, z0), (x0 - .02, hw, z0), (x0 - .02, hw, z1), (x0 - .02, -hw, z1)], style); quadd(m, [(x1 + .02, hw, z0), (x1 + .02, -hw, z0), (x1 + .02, -hw, z1), (x1 + .02, hw, z1)], style)
    if m.L == 0:
        for y in (-.95, -.35, .35, .95): m.add(cyl((x1 - .02, y, z0 + .1), (x1 - .02, y, z1 - .1), .02, n=6), GALV, angle=80); m.add(box((x1 - .03, y + .12, z0 + 1.05), (.03, .30, .04)), GALV)
        m.add(box((x1 + .0, 0, z0 + 1.3), (.03, .02, 2.4)), dark); text(m, name, .11, back(x1 - .002, z1 - .62, -.62), WHITE)
        for e in (1, -1): text(m, name, .26, side(e * (hw + .02), z1 - .58, x1 + 1.6), WHITE)
def trailer(m):
    x1 = -6.02; x0 = x1 + 13.6; w = 2.5; f = x1 + 12.5; container(m, f, f - 12.19, 1.30, st(0x1e4e79, .5, .2), 'DXBU 240715')
    for e in (1, -1): m.add(loft([[(x, e * .48 + k, z) for k, z in ((-.06, a), (.06, a), (.06, 1.24), (-.06, 1.24))] for x, a in ((x0, 1.08), (x0 - 3.6, 1.05), (x0 - 4.4, .82), (x1 + .1, .82))]), FRAME, angle=30)
    for x in ((x0 - .3, x0 - 5, x0 - 9, x1 + .4) if m.L < 2 else ()): m.add(box((x, 0, 1.2), (.14, w - .06, .18)), FRAME)
    A = (x1 + 1.75, x1 + 3.06, x1 + 4.37); [axle(m, x, w - .04, .51, .37, rim=ALU, holes=10) for x in A]; guards(m, A, w, .51); under(m, x1 + 9.6, x1 + 5.2, w); tailbar(m, x1, w, .90); lamps_side(m, np.linspace(x1 + 1, x0 - 1, 5), w - .06, 1.12)
    if m.L < 2: [m.add(box((x1 + 10.2, e * .85, .72), (.12, .12, 1.0)), GALV) for e in (1, -1)]; m.add(box((x1 + .1, 0, .52), (.1, 2.2, .12)), ALU); [m.add(box((x1 + .16, e * .6, .72), (.06, .08, .4)), FRAME) for e in (1, -1)]


# ---------------------------------------------------------------- rigid trucks
def rigid(m, l, fronts, rears, w=2.5, lc=1.95, h=2.95, base=PAINT, tank=True, **k):
    """Cab, frame, axles and lamps. fronts, rears: axle places from the front bumper."""
    m.round = {2: 28, 3: 20}.get(len(fronts) + len(rears), 18)
    xf = l / 2; b, sh = cab(m, xf, lc, w - .04, h, wheel=xf - fronts[0], r=.51, base=base, **k); chassis(m, xf - lc + .1, -l / 2 + .05, tank=(xf - fronts[-1] - 1.25, .9) if tank else None)
    for a in fronts: axle(m, xf - a, w - .06, .51, .30, holes=10)
    for a in rears: axle(m, xf - a, w - .06, .51, .28, dual=True, holes=10)
    guards(m, [xf - a for a in rears] + [xf - a for a in fronts[1:]], w, .51); tailbar(m, -l / 2, w - .1, .86); return b, sh, xf


def truck_tipper(m):
    l = 8.9; b, sh, xf = rigid(m, l, (1.40, 3.15), (5.95, 7.30), h=2.98, sign=AMB); x0, x1 = xf - 2.12, -l / 2 + .05; w = 2.44; z0, z1 = 1.28, 2.62
    # skip: slanted walls, ribs, a hood over the cab, a heap of sand
    r = lambda x, o, a, c: [(x, y, z) for y, z in ((-w / 2 + .25 + o, a), (w / 2 - .25 - o, a), (w / 2 - o, a + .3), (w / 2 - o, c), (-w / 2 + o, c), (-w / 2 + o, a + .3))]; m.add(loft([r(x0, 0, z0, z1), r(x1 + .5, 0, z0, z1), r(x1, 0, z0 + .45, z1)]), PAINT, angle=20)
    m.add(loft([[(x, y, z) for y, z in ((-1.18, a), (1.18, a), (1.18, a + .07), (-1.18, a + .07))] for x, a in ((x0 + .02, 3.0), (xf - .85, 3.18))]), PAINT, angle=20); m.add(box((x0 + .02, 0, 2.8), (.08, 2.36, .5)), PAINT)
    if m.L < 2:
        for x in np.linspace(x0 - .35, x1 + .65, 7 if m.L == 0 else 4): [m.add(box((float(x), e * (w / 2 + .03), (z0 + z1) / 2 + .1), (.10, .08, z1 - z0 - .24)), PAINT) for e in (1, -1)]
        [m.add(box(((x0 + x1) / 2, e * (w / 2 + .02), z1), (x0 - x1, .10, .12)), PAINT) for e in (1, -1)]; X = np.linspace(x0 - .1, x1 + .1, 9 if m.L == 0 else 5); Y = np.linspace(-w / 2 + .06, w / 2 - .06, 7 if m.L == 0 else 3); H = lambda x, y: z1 - .12 + .42 * max(0, 1 - ((x - (x0 + x1) / 2) / 2.9) ** 2) * (1 - (y / 1.2) ** 2) + .05 * math.sin(x * 5 + y * 3); nx, ny = len(X), len(Y); m.add(([(float(x), float(y), H(x, y)) for x in X for y in Y], [(i * ny + j, i * ny + j + 1, (i + 1) * ny + j + 1, (i + 1) * ny + j) for i in range(nx - 1) for j in range(ny - 1)]), SAND, angle=70, solid=False)
    else: m.add(box(((x0 + x1) / 2, 0, z1 + .06), (x0 - x1 - .8, 1.9, .3)), SAND)
def truck_mixer(m):
    l = 9.2; b, sh, xf = rigid(m, l, (1.40, 3.15), (5.80, 7.15), h=2.98, sign=AMB); n = (24, 12, 7)[m.L]; a, c = Vector((xf - 2.75, 0, 1.92)), Vector((-l / 2 + 1.1, 0, 2.72)); d = (c - a).normalized(); L_ = (c - a).length; u = Vector((0, 1, 0)); v = d.cross(u)
    prof = [(0, .55), (.12, .80), (1.15, 1.14), (2.6, 1.12), (L_ - .75, .72), (L_ - .1, .52), (L_, .50)]; ring = lambda t, r: [tuple(a + d * t + (u * cos(q) + v * sin(q)) * r) for q in (2 * pi * k / n for k in range(n))]; m.add(loft([ring(t, r) for t, r in prof]), WHITE, angle=40, solid=False)
    if m.L == 0: # two spiral bands in the colour of the cab
        R = lambda t: float(np.interp(t, [p[0] for p in prof], [p[1] for p in prof])) + .012
        for s in (0, pi):
            V = []; k = 46
            for i in range(k + 1): t = .15 + (L_ - .5) * i / k; q = s + i * .24; V += [tuple(a + d * (t + o) + (u * cos(q) + v * sin(q)) * R(t + o)) for o in (0, .28)]
            m.add((V, [(2 * i + 2, 2 * i + 3, 2 * i + 1, 2 * i) for i in range(k)]), PAINT, angle=80, solid=False)
    if m.L < 2:
        m.add(box((a.x + .2, 0, 1.45), (.5, 1.3, .9)), FRAME); m.add(box((c.x + .35, 0, 1.7), (.3, 1.5, 1.3)), FRAME); m.add(loft([[(c.x - .1 + s * cos(t), s * .95 * sin(t), z) for t in (2 * pi * k / 8 for k in range(8))] for s, z in ((.28, 3.25), (.62, 3.88))], True, False), PAINT, angle=40); m.add(loft([[(c.x - .1 + s * cos(t), s * .95 * sin(t), z) for t in (2 * pi * k / 8 for k in range(8))][::-1] for s, z in ((.27, 3.27), (.60, 3.87))], False, False), GREY, angle=40, solid=False)
        m.add(tube([(c.x - .3, 0, 2.5), (-l / 2 + .30, 0, 1.9), (-l / 2 + .22, .1, 1.45)], [.26, .22, .20], 8 if m.L == 0 else 5), GREY, angle=60); m.add(cyl((xf - 2.4, -.9, 2.35), (xf - 2.4, .9, 2.35), .28, n=12 if m.L == 0 else 6), ALU, angle=50); [m.add(tube([(-l / 2 + .75, -.95, 1.05), (-l / 2 + .75, -.95, 3.3)], .02, 4), GALV, solid=False), m.add(tube([(-l / 2 + .75, -.6, 1.05), (-l / 2 + .75, -.6, 3.3)], .02, 4), GALV, solid=False)]
        [m.add(box((-l / 2 + .75, -.78, 1.3 + .3 * i), (.03, .35, .03)), GALV) for i in range(7 if m.L == 0 else 0)]
def tank_body(m, x0, x1, zc, a, b_, style, bands=(), n=None):
    n = n or (28, 14, 8)[m.L]; e = lambda x, k: [(x, a * k * sg_(cos(t)) * abs(cos(t)) ** .85, zc + b_ * k * sg_(sin(t)) * abs(sin(t)) ** .85) for t in (2 * pi * j / n for j in range(n))]; R = [e(x0, .55), e(x0 - .06, .86), e(x0 - .2, 1)] + [e(x1 + .2, 1), e(x1 + .06, .86), e(x1, .55)] if m.L < 2 else [e(x0, .9), e(x1, .9)]; m.add(loft([r[::-1] for r in R]), style, angle=50, solid=False)
    if m.L < 2:
        for x in np.linspace(x0 - .3, x1 + .3, 4 if m.L == 0 else 3): m.add(loft([e(x + d, k)[::-1] for d, k in ((.05, 1.0), (.05, 1.02), (-.05, 1.02), (-.05, 1.0))], False, False), ALU, angle=30, solid=False)
        m.add(box(((x0 + x1) / 2, 0, zc + b_ + .05), (x0 - x1 - .5, .5, .05)), GALV); [m.add(cyl((x, 0, zc + b_ - .02), (x, 0, zc + b_ + .16), .26, n=12 if m.L == 0 else 6), GALV, angle=50) for x in np.linspace(x0 - 1, x1 + 1, 3)]; m.add(box(((x0 + x1) / 2, 0, zc - b_ - .08), (x0 - x1 - .4, 1.0, .24)), FRAME)
    if m.L == 0:
        for x in (x1 - .03,): [m.add(tube([(x, y, .95), (x, y, zc + b_), (x + .3, y, zc + b_ + .32)], .018, 4), GALV, solid=False) for y in (-.75, -.4)]; [m.add(box((x, -.575, 1.1 + .28 * i), (.03, .35, .03)), GALV) for i in range(6)]
        [m.add(tube([(x0 - .4, y, zc + b_ + .36), (x1 + .3, y, zc + b_ + .36)], .016, 4), GALV, solid=False) for y in (-.3, .3)]
    return lambda y, z0, x: (lambda u, v: (x - sg_(y) * u, sg_(y) * (a * (max(0, 1 - (abs((z0 + v - zc) / b_)) ** (2 / .85))) ** (.85 / 2) + .012), z0 + v))
def curved(m, s, h, at, style, lvl=0):
    if m.L <= lvl: g = letters(s, h).simplify(h * .012); [m.add(flat(q, at), style, solid=False, angle=60) for q, _ in split(g, [], list(np.arange(g.bounds[1] + .045, g.bounds[3], .045)))]
def truck_water(m):
    l = 8.8; b, sh, xf = rigid(m, l, (1.40,), (5.40, 6.75), h=2.90); x0, x1 = xf - 2.2, -l / 2 + .15; at = tank_body(m, x0, x1, 2.02, 1.20, .84, PAINT); under(m, xf - 3.2, xf - 4.7, 2.44)
    bay = (x0 - x1 - .6) / 3 # the words stand between the straps
    for e in (1, -1): curved(m, 'WATER', .30, at(e, 1.94, (x0 + x1) / 2 + bay * e), BLUE); curved(m, 'مياه', .32, at(e, 1.96, (x0 + x1) / 2 - bay * e), BLUE)
    if m.L == 0: m.add(cyl((x1 - .1, .35, 1.2), (x1 - .1, .35, 1.75), .14, n=8), RED, angle=60); m.add(tube([(x1 - .1, .5, 1.5), (x1 - .15, .9, 1.1), (x1 - .05, .9, .8)], .05, 6), PLASTIC, solid=False); text(m, 'WATER', .16, back(x1 - .02, 2.2, 0), BLUE)
def adr(m, x, z):
    """Marks of a petrol tanker: orange plate 30 over 1202 (diesel, 400 x 300 mm) and the red diamond of class 3 (300 mm sides)."""
    p, d = back(x, z, .46), back(x, z, -.10); O, R = st(0xf07a12, .45), st(0xc8141a, .4); put = lambda g, k, o, sty: m.add(flat(g, lambda u, v: (k(u, v)[0] - o, *k(u, v)[1:])), sty, solid=False)
    put(rect(-.200, -.150, .200, .150), p, 0, INK); [put(rect(-.186, a, .186, b), p, .004, O) for a, b in ((-.136, -.007), (.007, .136))]; text(m, '30', .098, back(x - .007, z + .0245, .46), INK, steps=1); text(m, '1202', .098, back(x - .007, z - .1185, .46), INK, steps=1)
    dia = lambda r: Polygon([(0, r), (-r, 0), (0, -r), (r, 0)]); put(dia(.222), d, 0, WHITE); put(dia(.212), d, .004, R); put(dia(.192).difference(dia(.185)), d, .007, WHITE)
    put(Polygon([(-.050, .030), (-.066, .062), (-.052, .098), (-.040, .080), (-.030, .118), (-.004, .150), (-.006, .112), (.014, .094), (.022, .116), (.044, .088), (.062, .062), (.046, .030), (.024, .034), (.026, .056), (.008, .046), (-.004, .072), (-.022, .050), (-.024, .034)]).buffer(.004, 1).buffer(-.004, 1).simplify(.0015), d, .007, WHITE); put(rect(-.066, .008, .066, .018), d, .007, WHITE); text(m, '3', .080, back(x - .007, z - .125, -.10), WHITE, steps=1)
def truck_fuel(m):
    l = 9.6; b, sh, xf = rigid(m, l, (1.40,), (6.05, 7.40), h=2.92, base=st(0xf0f1ef, .3, .05)); x0, x1 = xf - 2.2, -l / 2 + .15; at = tank_body(m, x0, x1, 2.02, 1.22, .86, st(0xd3d7d9, .22, .85)); under(m, xf - 3.2, xf - 5.2, 2.44); bay = (x0 - x1 - .6) / 3
    for e in (1, -1):
        if m.L < 2: k = at(e, 1.72, (x0 + x1) / 2); n = 7; V = [k(u, v) for v in np.linspace(0, .3, n) for u in (-3.0, 3.0)]; m.add((V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n - 1)]), RED, solid=False, angle=60)
        xm = (x0 + x1) / 2; [curved(m, t, .17, lambda u, v, k=at(e, 1.785, xm + d * e): (k(u, v)[0], k(u, v)[1] + e * .008, k(u, v)[2]), WHITE) for t, d in (('DIESEL', bay), ('ديزل', -bay))]; [curved(m, t, .16, at(e, 2.28, xm + d * e), RED) for t, d in (('FLAMMABLE', bay), ('قابل للاشتعال', -bay))]
    if m.L == 0: m.add(box((-1.0, -1.05, .82), (1.4, .4, .5)), ALU, bevel=.02); adr(m, x1 - .058, 1.98)
def truck_refuse(m):
    l = 9.5; G = st(0x2f7d46, .4, .05); b, sh, xf = rigid(m, l, (1.45,), (5.55, 6.90), h=2.95, base=WHITE, sign=AMB); x0, x1 = xf - 2.15, -l / 2 + 1.75; w = 2.46
    paintbox(m, x0, x1, w, 1.10, 3.32, [(rect(-99, 1.1, 99, 1.62), G), *[(rect(x, 1.1, x + .09, 3.3), st(0xd9dbd7, .5), 0) for x in np.linspace(x1 + .3, x0 - .4, 7)]], WHITE, front=[(rect(-9, 0, 9, 9), WHITE)], texts=[] if m.L else [('lr', 'KEEP DUBAI CLEAN', .26, (x0 + x1) / 2, 2.55, G), ('lr', 'حافظوا على نظافة دبي', .25, (x0 + x1) / 2, 2.08, G)])
    # loader at the back: slanted, open at the bottom, with a blade and a lift
    P = [(x1, 1.0), (x1, 3.46), (x1 - .75, 3.46), (x1 - 1.62, 2.35), (x1 - 1.72, 1.55), (x1 - 1.72, .92), (x1 - .5, .72)]
    for e in (1, -1): V = [(x, e * w / 2, z) for x, z in P]; quadd(m, V if e < 0 else V[::-1], G); V = [(x, e * (w / 2 - .1), z) for x, z in P]; quadd(m, V[::-1] if e < 0 else V, st(0x26352b, .8))
    for i, (p, q) in enumerate(zip(P, P[1:] + P[:1])):
        if i != 4: quadd(m, [(p[0], w / 2, p[1]), (p[0], -w / 2, p[1]), (q[0], -w / 2, q[1]), (q[0], w / 2, q[1])][::-1] if i < 6 else [(p[0], w / 2, p[1]), (p[0], -w / 2, p[1]), (q[0], -w / 2, q[1]), (q[0], w / 2, q[1])], G if i < 3 else FRAME)
    if m.L < 2: quadd(m, [(x1 - .5, w / 2 - .1, 1.0), (x1 - .5, -w / 2 + .1, 1.0), (x1 - .6, -w / 2 + .1, 2.4), (x1 - .6, w / 2 - .1, 2.4)], st(0x1c211e, .9)); [m.add(tube([(x1 - .6, e * 1.27, 3.1), (x1 - 1.5, e * 1.27, 1.8)], .05, 6), ALU, angle=70) for e in (1, -1)]; m.add(box((x1 - 1.66, 0, .98), (.12, 1.7, .18)), GALV); lampbar(m, x1 - .5, 0, 3.46, .3, AMB, .2, .04); stp = [m.add(box((x1 - 1.62, e * 1.0, .5), (.32, .4, .04)), GALV) for e in (1, -1)]
def truck_flatbed(m):
    l = 9.5; b, sh, xf = rigid(m, l, (1.40,), (5.95, 7.30), h=2.90); x0, x1 = xf - 2.15, -l / 2; w = 2.46; m.add(box(((x0 + x1) / 2, 0, 1.22), (x0 - x1, w, .16)), st(0x6b5236, .85)); [m.add(box(((x0 + x1) / 2, e * (w / 2), 1.22), (x0 - x1, .06, .2)), FRAME) for e in (1, -1)]; m.add(box((x0 - .04, 0, 1.75), (.08, w, .95)), PAINT); under(m, xf - 3.2, xf - 5.1, 2.44)
    n = (14, 8, 5)[m.L]; PIPE = st(0x2f3a40, .45, .1); R = .235; L_ = 6.9; q = x0 - .25
    for row, cnt in enumerate((4, 3, 2) if m.L < 2 else (1,)):
        for i in range(cnt):
            y = (i - (cnt - 1) / 2) * (R * 2 + .02); z = 1.30 + R + row * R * 1.76; a, c = (q, y, z), (q - L_, y, z)
            if m.L == 2: m.add(box(((q + q - L_) / 2, 0, 1.85), (L_, 1.6, 1.05)), PIPE); break
            m.add(cyl(a, c, R, n=n, cap0=False, cap1=False), PIPE, angle=70, solid=False)
            for x, d in ((q, 1), (q - L_, -1)): V, F = loft([[(x, y + r * cos(t), z + r * sin(t)) for t in (2 * pi * k / n for k in range(n))] for r in (R, R * .86)], False, False); m.add((V, F if d > 0 else [f[::-1] for f in F]), PIPE, solid=False); m.add(disc((x - d * .04, y, z), (d, 0, 0), R * .87, n), st(0x0c0d0e, .9), solid=False)
    if m.L == 0:
        for x in np.linspace(q - .5, q - L_ + .5, 4): m.add(tube([(float(x), -1.2, 1.3), (float(x), -.98, 1.5), (float(x), -.5, 2.42), (float(x), .5, 2.42), (float(x), .98, 1.5), (float(x), 1.2, 1.3)], .022, 4), st(0xe0a81a, .7), solid=False); [m.add(box((float(x), e * 1.17, 1.65), (.08, .06, .75)), FRAME) for e in (1, -1)]
        m.add(box((q - L_ - .02, .4, 1.6), (.03, .3, .2)), RED)
def truck_recovery(m):
    l = 7.6; w = 2.3; xf = l / 2; r = .42; b, sh = cab(m, xf, 1.72, 2.1, 2.42, z0=.36, zb=1.26, zt=2.02, wheel=xf - 1.12, r=r, rake=.22, mir=.38); chassis(m, xf - 1.6, -l / 2 + .7, .80, .8, r=r); axle(m, xf - 1.12, 2.06, r, .24, holes=6); axle(m, xf - 5.2, 2.10, r, .22, dual=True, holes=6)
    x0, x1 = xf - 1.86, -l / 2 # bed: flat, then a slope at the end
    m.add(loft([[(x, y, z) for y, z in ((-w / 2, a - .1), (w / 2, a - .1), (w / 2, a), (-w / 2, a))] for x, a in ((x0, 1.12), (x1 + .9, 1.08), (x1, .78))]), st(0x8d9294, .5, .5), angle=15)
    for e in (1, -1): m.add(loft([[(x, e * (w / 2 - .04) + k, z) for k, z in ((-.05, a - .14), (.05, a - .14), (.05, a + .13), (-.05, a + .13))] for x, a in ((x0, 1.12), (x1 + .9, 1.08), (x1 + .05, .80))]), PAINT, angle=20)
    m.add(box((x0 - .02, 0, 1.55), (.08, w - .1, .86)), PAINT); tailbar(m, x1 + .55, 2.0, .62); guards(m, [xf - 5.2], w - .1, r)
    if m.L < 2:
        m.add(tube([(x0 - .02, -1.0, 2.0), (x0 - .02, -1.0, 2.38), (x0 - .02, 1.0, 2.38), (x0 - .02, 1.0, 2.0)], .035, 5), GALV, angle=70); lampbar(m, xf - 1.05, 0, 2.44, 1.3, AMB, .26, .14); m.add(cyl((x0 - .35, -.3, 1.28), (x0 - .35, .3, 1.28), .13, n=8), FRAME, angle=60)
        for y in (-.62, .62): m.add(box(((x0 + x1) / 2 + .3, y, 1.13), (x0 - x1 - 1.4, .32, .02)), GALV)
    if m.L == 0: [text(m, 'RECOVERY', .16, side(e * (w / 2 + .015), 1.02, -.6), INK) for e in (1, -1)]; [m.add(cyl((x0 - .35, -.02, 1.28), (x0 - 2.0, -.02, 1.14), .012, n=4), GALV, solid=False)]
def small(m, l, w=1.98, h=2.12, base=PAINT, wb=3.35, sign=None, lc=1.60):
    """Light truck of the Canter type."""
    xf = l / 2; r = .385; b, sh = cab(m, xf, lc, w, h, z0=.34, zb=1.16, zt=1.84, wheel=xf - 1.08, r=r, rake=.24, base=base, sign=sign, mir=.34); chassis(m, xf - 1.5, -l / 2 + .1, .72, .74, r=r); axle(m, xf - 1.08, w - .06, r, .22, holes=6); axle(m, xf - 1.08 - wb, w, r, .20, dual=True, holes=6); guards(m, [xf - 1.08 - wb], w, r); tailbar(m, -l / 2, w - .1, .66); return b, xf
def truck_box(m):
    l = 6.2; b, xf = small(m, l); x0, x1 = xf - 1.72, -l / 2 + .02; w = 2.05; F = st(0xb9bdbf, .4, .6)
    paintbox(m, x0, x1, w, .98, 2.95, [(rect(-99, .98, 99, 1.06), F, 1), (rect(-99, 2.87, 99, 2.93), F, 1), (rect(x0 - .06, 0, 99, 9), F, 1), (rect(-99, 0, x1 + .06, 9), F, 1), (poly((x1 + .4, 1.4), (x0 - .4, 1.4), (x0 - .9, 1.72), (x1 + .4, 1.72)), BLUE, 0)], st(0xeceeec, .42, .05), back=[(rect(-1.0, 1.04, 1.0, 2.86), F, 1), (rect(-.94, 1.1, -.01, 2.8), WHITE, 1), (rect(.01, 1.1, .94, 2.8), WHITE, 1)], texts=[] if m.L else [('lr', 'DELIVERY', .22, (x0 + x1) / 2 - .1, 1.45, WHITE), ('lr', 'توصيل', .24, (x0 + x1) / 2, 2.05, BLUE)])
    if m.L == 0: [m.add(cyl((x1 - .015, y, 1.1), (x1 - .015, y, 2.8), .016, n=5), GALV, angle=80) for y in (-.5, -.12, .12, .5)]
def road_service(m):
    l = 6.9; Y = st(0xf2b705, .35, .05); b, xf = small(m, l, 2.1, 2.2, Y, 3.7, AMB); w = 2.2; x0, x1 = xf - 1.72, -l / 2 + .02; m.add(box(((x0 + x1) / 2, 0, .98), (x0 - x1, w, .12)), FRAME)
    for e in (1, -1): m.add(box(((x0 + x1) / 2, e * (w / 2 - .03), 1.22), (x0 - x1, .06, .40)), Y); [quadd(m, [(x0 - .3 - i * .5 + d, e * (w / 2 + .002), z) for d, z in (((0, 1.05), (.25, 1.05), (.45, 1.38), (.2, 1.38)) if e < 0 else ((.2, 1.38), (.45, 1.38), (.25, 1.05), (0, 1.05)))], INK) for i in range(1, 9)] if m.L == 0 else None
    # arrow board, raised, seen from behind
    x = x1 + .55; m.add(box((x, 0, 2.38), (.10, 2.0, 1.40)), BOARD, bevel=.02 if m.L == 0 else 0); [m.add(box((x + .1, y, 1.4), (.08, .08, .9)), FRAME) for y in (-.6, .6)]
    A = [(-.72 + .18 * i, 0) for i in range(7)] + [(.36 - .16 * i, s * .16 * i) for i in (1, 2) for s in (1, -1)]
    if m.L < 2: [m.add(disc((x - .056, -(u - .05), 2.60 + v), (-1, 0, 0), .06, 8 if m.L == 0 else 5), AMBER, solid=False) for u, v in A]
    else: m.add(box((x - .05, 0, 2.60), (.02, 1.3, .12)), AMBER)
    if m.L == 0:
        for i in range(8): m.add(lathe([(.17, 1.05), (.15, 1.08), (.03, 1.72), (.01, 1.74)], 8, (.4 - (i % 4) * .42, -.55 + (i // 4) * .45)), st(0xe8601c, .6), angle=50); m.add(lathe([(.098, 1.40), (.074, 1.55)], 8, (.4 - (i % 4) * .42, -.55 + (i // 4) * .45), False, False), WHITE, angle=60, solid=False)
        m.add(box((-1.6, .7, 1.3), (.8, .5, .5)), GREY, bevel=.02); [b.text(k, 'ROAD SERVICE', .074, xf - .78, .94, INK) for k in 'lr']; text(m, 'خدمة الطرق', .2, back(x - .056, 1.90, 0), AMBER)


def fire_engine(m):
    l = 8.3; R = st(0xb8101a, .22, .08); xf = l / 2; w = 2.5; b, sh = cab(m, xf, 2.95, w - .04, 2.95, wheel=xf - 1.42, r=.51, base=R, crew=True, rake=.1); chassis(m, xf - 2.7, -l / 2 + .1, .86); axle(m, xf - 1.42, w - .06, .51, .30, holes=10); axle(m, xf - 5.75, w - .06, .51, .28, dual=True, holes=10); x0, x1 = xf - 3.02, -l / 2; SH = st(0xb4b9bb, .3, .75)
    lay = [(rect(-99, .6, 99, .92), WHITE, 1), (rect(-99, 1.12, 99, 1.26), LIME, 1), (arch(xf - 5.75, .62), PLASTIC, 1)]
    for a, c in ((x0 - .1, x0 - 1.35), (x0 - 3.55, x1 + .15)): lay += [(rect(c, 1.30, a, 2.62), SH, 1)] + [(rect(c, 1.36 + i * .1, a, 1.375 + i * .1), GREY, 0) for i in range(13)] + [(rect(c, .62, a, 1.12), SH, 1)]
    a, c = x0 - 1.45, x0 - 3.45; lay += [(rect(c, 1.55, a, 2.62), SH, 1)] + [(rect(c, 1.6 + i * .1, a, 1.615 + i * .1), GREY, 0) for i in range(10)]
    paintbox(m, x0, x1, w, .60, 2.86, lay, R, back=[(rect(-9, .6, 9, .92), WHITE, 1), (rect(-.95, .98, .95, 2.6), SH, 1), *[(rect(-.95, 1.04 + i * .1, .95, 1.055 + i * .1), GREY, 0) for i in range(16)]] + [(poly((-1.25 + i * .5, .6), (-1.0 + i * .5, .6), (-.75 + i * .5, .92), (-1.0 + i * .5, .92)), R, 0) for i in range(6)])
    b.decal('l', rect(-99, 1.12, 99, 1.26).intersection(rect(xf - 2.93, 1, xf - .02, 1.3)), LIME) if m.L < 2 else None; b.decal('r', rect(xf - 2.93, 1.12, xf - .02, 1.26), LIME) if m.L < 2 else None
    b.text('lr', 'FIRE', .24, xf - 2.35, .80, WHITE); b.text('lr', 'إطفاء', .2, xf - .62, .82, WHITE); b.text('f', 'إطفاء', .15, .45, 2.48, WHITE); b.text('f', 'FIRE', .15, -.45, 2.48, WHITE); lampbar(m, xf - .62, .68, 2.96, .9, BLUEB, .3, .16); lampbar(m, xf - .62, -.68, 2.96, .9, REDB, .3, .16); tailbar(m, x1 - .02, 2.4, .5)
    if m.L < 2:
        [m.add(box((x1 + .15, e * 1.05, 2.92), (.2, .2, .14)), BLUEB) for e in (1, -1)]
        for y in (-.62, -.14, .14, .62): m.add(box(((x0 + x1) / 2 + .5, y, 3.10), (5.0, .05, .09)), ALU)
        for i in range(14 if m.L == 0 else 0): [m.add(cyl((x0 + .35 - i * .34, y, 3.10), (x0 + .35 - i * .34, y + .48, 3.10), .016, n=5), ALU, angle=80) for y in (-.62, .14)]
        [m.add(box((x, 0, 2.97), (.08, 1.6, .2)), GREY) for x in (x0 - .5, x1 + 1.0)]; m.add(cyl((x0 - 1.2, 0, 3.0), (x0 - .75, 0, 3.33), .07, n=8), R, angle=60)
    else: m.add(box(((x0 + x1) / 2, 0, 3.1), (4.6, 1.3, .18)), ALU)


# ---------------------------------------------------------------- vans
def van_shell(l, w, h, prof, z0=.24, r=.16, tuck=.12, back=.04, roof=.10):
    """prof: [(z, distance behind the front bumper)...] in the middle of the van."""
    hw = w / 2; sec = [(hw - .08, z0), (hw - .02, z0 + .14), (hw, .62), (hw - .02, 1.05), (hw - tuck * .55, (1.05 + h) / 2 + .05), (hw - tuck, h - .28), (hw - tuck - .07, h - .12), (hw - tuck - .22, h - .03), (hw - .6, h), (0, h + .01)]; P = np.array(sec); pz, px = zip(*prof); hz = lambda z: np.interp(z, P[:, 1], P[:, 0]); rd = lambda y, z, q: q * (1 - math.sqrt(max(0, 1 - max(0, min(1, (y - (hz(z) - q)) / q)) ** 2)))
    s = Shell(sec, lambda y, z: l / 2 - float(np.interp(z, pz, px)) - .16 * (y / hw) ** 2 - .10 * (y / hw) ** 6 - rd(y, z, r), lambda y, z: -l / 2 + rd(y, z, .10) + back * max(0, z - .9) + .05 * (y / hw) ** 2 + roof * max(0, (z - (h - .14)) / .14) ** 2); s.fz = [z for z in pz if z0 < z < h]; s.rows = s.fz; return s
SPR = [(.24, .10), (.36, .02), (.55, 0), (.78, .03), (.92, .09), (1.02, .22), (1.10, .46), (1.18, .80), (1.24, .98), (1.6, 1.32), (2.0, 1.69), (2.14, 1.84), (2.3, 2.15), (2.45, 2.5), (2.55, 2.9), (2.62, 3.4)]
def sprinter(m, h, base, layers=(), glass_back=True, roof=None, rear_dark=False):
    l, w = 5.93, 2.02; sh = van_shell(l, w, h, [(z if z < 2.1 else 2.1 + (z - 2.1) * (h - 2.1) / .52, x) for z, x in SPR]); b = Body(m, sh, base); r = .345; ws = (l / 2 - 1.0, l / 2 - 4.66); b.wall(rect(-99, 0, 99, .40), PLASTIC, 1)
    for q in layers: b.add(*q)
    b.wall(rect(-99, .62, l / 2 - 1.9, .70), PLASTIC, 0); arches(b, m, ws, r, w / 2, .45, .06); f = l / 2
    b.wall(poly((f - 1.13, 1.22), (f - 1.28, 1.30), (f - 1.86, 1.95), (f - 2.22, 1.95), (f - 2.22, 1.24)).buffer(.03, quad_segs=1), BLACK, 1); b.wall(poly((f - 1.30, 1.24), (f - 1.36, 1.32), (f - 1.88, 1.92), (f - 2.20, 1.92), (f - 2.20, 1.24)), GLASS, 2)
    for x in (f - 1.24, f - 2.27): b.wall(line((x, .42), (x, 1.2 if x > f - 2 else 2.0), w=.014), PLASTIC, 0)
    b.add('r', line((f - 2.36, .45), (f - 2.36, 2.08), (f - 3.62, 2.08), (f - 3.62, .45), w=.014), PLASTIC, 0); b.after.append(lambda: [m.add(box((x, e * (sh.hw(1.08) + .006), 1.08), (.19, .024, .03)), PLASTIC, bevel=.006) for x, S in ((f - 2.10, (1, -1)), (f - 2.50, (-1,))) for e in S] if m.L == 0 else None)
    b.add('f', rr(-.88, 1.23, .88, 2.02, .06), BLACK, 1); b.add('f', rr(-.85, 1.26, .85, 1.99, .06), GLASS, 2); b.add('f', rr(-.52, .66, .52, .86, .04), BLACK, 1); b.add('f', rr(-.62, .34, .62, .48, .04), BLACK, 1); q = poly((.60, .70), (.94, .76), (.97, .98), (.88, 1.0), (.62, .86)); b.add('f', both(q.buffer(.02, quad_segs=1)), BLACK, 1); b.add('f', both(q), lampface(m), 2); g = rect(.90, .78, .97, .98).intersection(q); b.add('f', g, INDL, 1); b.add('f', flipx(g), INDR, 1)
    b.after.append(lambda: ([bowl(m, sh, 'f', e * y, z, c, HEAD, n=12) for e in (1, -1) for y, z, c in ((.685, .785, .050), (.80, .85, .046))], cover(b, 'f', both(q.buffer(.012, quad_segs=1)))) if m.L == 0 else None)
    tails(b, .87, 1.22, .12, .62); b.add('b', rect(-.006, .5, .006, h - .3), PLASTIC, 0); b.add('b', rect(-9, 0, 9, .44), PLASTIC, 1)
    if glass_back: b.add('b', both(rr(.06, 1.32, .72, 1.95, .05)), DARKGLASS, 1)
    van_tail(m, b, l, w, h, (.79, .56, h - .32), .40, True); b.add('b', LineString([(-.79, .56), (-.79, h - .32), (.79, h - .32), (.79, .56), (-.79, .56)]).buffer(.0065, cap_style='flat', join_style='mitre'), PLASTIC, 0)
    b.build((TRIM, .8)); plate(m, sh.front(.2, .56) + .015, .57, 1); plate(m, -l / 2 - .012, .80, -1); wipers(m, sh, 1.27, .5); [mirror(m, f - 1.42, e * 1.0, 1.32, .30, .13, .14) for e in (1, -1)]
    for x in ws: axle(m, x, w - .05, r, .22, rim=st(0xb4b8ba, .35, .5), holes=6)
    if m.L == 0: [seat(m, f - 2.08, e * .5, .42, .5) for e in (1, -1)]; person(m, f - 2.05, .5, .92, arms=.44); steering(m, f - 1.58, .5, 1.22, .19, .5); m.add(box((f - 1.2, 0, 1.05), (.42, 1.6, .36)), PLASTIC); m.add(box((f - 2.42, 0, 1.3), (.04, 1.75, 1.7)), TRIM); m.add(box((f - 1.7, 0, .5), (1.5, 1.8, .05)), FLOOR)
    return b, sh
def van_tail(m, b, l, w, h, gate, y0=.42, doors=False):
    """What a van has at its back: bumper with a step, seam and hinges of the gate, handle, wiper, third brake lamp and a rain gutter. gate = half width, bottom, top."""
    if m.L: return
    X = lambda y, z: -l / 2 + .04 * max(0, z - .9) + .05 * (y / (w / 2)) ** 2 + .10 * max(0, (z - (h - .14)) / .14) ** 2; g, z0, z1 = gate; DK = st(0x2b2d2f, .6)
    m.add(box((-l / 2 + .010, 0, y0 + .035), (.11, w - .16, .17)), DK, .028, 2); m.add(box((-l / 2 - .038, 0, y0 + .118), (.05, .92, .010)), st(0x3c3f42, .8), .003)
    if doors: # two wings: hinges outside, a rod lock on the right one
        for s_ in (-1, 1):
            for z in (z0 + .22, (z0 + z1) / 2, z1 - .16): m.add(box((X(g, z) - .010, s_ * (g + .015), z), (.030, .085, .045)), DK, .006)
        m.add(cyl((X(.10, z0) - .016, -.085, z0 + .05), (X(.10, z1) - .016, -.085, z1 - .05), .010, n=6), STEEL, solid=False); m.add(box((X(.1, 1.0) - .024, -.085, z0 + .42), (.022, .030, .17)), BLACK, .005)
    else:
        for y in (-.42, .42): m.add(box((X(y, z1) - .012, y, z1 + .035), (.034, .10, .030)), DK, .006)
        m.add(box((X(0, 1.0) - .012, 0, z0 + .355), (.030, .50, .034)), DK, .008); m.add(cyl((X(0, 1.20) - .004, .06, 1.195), (X(0, 1.2) - .034, .06, 1.195), .020, n=8), BLACK, solid=False); m.add(tube([(X(0, 1.2) - .028, .06, 1.195), (X(.3, 1.26) - .024, -.20, 1.235), (X(.5, 1.3) - .020, -.50, 1.250)], .008, 4), BLACK, solid=False)
    m.add(box((X(0, z1) - .016, 0, z1 + (.085 if not doors else .10)), (.030, .30, .026)), TAIL, .006)
    for s_ in (-1, 1): m.add(box((X(.7, y0) - .004, s_ * (w / 2 - .27), y0 + .035), (.10, .16, .034)), TAIL, .004)


def van_panel(m): sprinter(m, 2.59, PAINT)
def ambulance(m):
    l = 5.93; f = l / 2; O = st(0xd8231f, .32); YL = st(0xf0d21c, .35); L_ = [('lr', rect(-99, .72, 99, .98), YL, 2)] + [('lr', rect(-l / 2 + i * .52, .72, -l / 2 + .26 + i * .52, .85), O, 0) for i in range(11)] + [('lr', rect(-l / 2 + .26 + i * .52, .85, -l / 2 + .52 + i * .52, .98), O, 0) for i in range(11)] + [('lr', poly((-9, 2.12), (f - 2.4, 2.12), (f - 2.6, 2.22), (-9, 2.22)), O, 1), ('f', rect(-9, .88, 9, .95), O, 0), ('lr', rr(-l / 2 + .5, 1.42, -l / 2 + 1.5, 1.98, .05), DARKGLASS, 1), ('b', rect(-9, .50, 9, .72), YL, 1)]
    b, sh = sprinter(m, 2.60, WHITE, L_); b.text('lr', 'AMBULANCE', .23, -.38, 1.62, O, 1); b.text('lr', 'إسعاف', .26, -.38, 1.16, O, 1); b.text('b', 'AMBULANCE', .12, 0, 2.12, O); b.text('b', 'إسعاف', .13, 0, 1.08, O)
    if m.L == 0: g = shapely.affinity.scale(letters('AMBULANCE', .13).simplify(.002), -1, 1, origin=(0, 0)); b.decal('f', shapely.affinity.translate(g, 0, 1.03), O) # mirrored: a driver in front reads it in the mirror
    lampbar(m, f - 2.25, .42, 2.46, .78, REDB, .3, .15); lampbar(m, f - 2.25, -.42, 2.46, .78, BLUEB, .3, .15); m.add(box((-l / 2 + .28, 0, 2.62), (.2, 1.2, .12)), BLUEB); m.add(box((-.4, 0, 2.66), (1.0, .8, .14)), AC_, bevel=.03 if m.L == 0 else 0)
AC_ = st(0xe2e3e0, .4)
def van_hiace(m):
    l, w, h = 5.38, 1.88, 2.275; f = l / 2; sh = van_shell(l, w, h, [(.24, .12), (.36, .03), (.52, 0), (.72, .02), (.86, .07), (.96, .18), (1.04, .34), (1.12, .52), (1.4, .80), (1.75, 1.14), (1.9, 1.32), (2.05, 1.60), (2.17, 1.98), (2.24, 2.5), (2.275, 3.1)], r=.15, tuck=.11); b = Body(m, sh, PAINT); r = .33; ws = (f - .98, f - 4.19); b.wall(rect(-99, 0, 99, .36), PLASTIC, 1); arches(b, m, ws, r, w / 2, .4, .055)
    b.wall(poly((f - .80, 1.13), (f - .92, 1.20), (f - 1.44, 1.72), (f - 1.82, 1.72), (f - 1.82, 1.14)).buffer(.025, quad_segs=1), BLACK, 1); b.wall(poly((f - .95, 1.15), (f - 1.0, 1.21), (f - 1.46, 1.69), (f - 1.80, 1.69), (f - 1.80, 1.15)), GLASS, 2)
    for a, c in ((f - 1.94, f - 3.12), (f - 3.2, f - 4.28), (f - 4.36, f - 5.14)): b.wall(rr(c, 1.14, a, 1.72, .06), DARKGLASS, 1)
    for x in (f - .88, f - 1.88): b.wall(line((x, .40), (x, 1.12), w=.013), PLASTIC, 0)
    b.wall(line((f - 1.94, .40), (f - 3.16, .40), (f - 3.16, 1.8), w=.013), PLASTIC, 0); b.wall(rect(-99, .60, f - 1.2, .625), PLASTIC, 0); b.after.append(lambda: [m.add(box((x, e * (sh.hw(1.02) + .006), 1.02), (.18, .024, .03)), PLASTIC, bevel=.006) for x, S in ((f - 1.76, (1, -1)), (f - 2.08, (-1,))) for e in S] if m.L == 0 else None)
    b.add('f', rr(-.80, 1.12, .80, 1.80, .07), BLACK, 1); b.add('f', rr(-.775, 1.15, .775, 1.77, .07), GLASS, 2); b.add('f', rr(-.55, .60, .55, .80, .03), CHROME, 1); b.add('f', rr(-.52, .63, .52, .77, .03), BLACK, 1); b.add('f', rr(-.62, .32, .62, .46, .04), BLACK, 1); q = poly((.56, .66), (.86, .68), (.89, .92), (.80, .95), (.60, .82)); b.add('f', both(q.buffer(.015, quad_segs=1)), BLACK, 1); b.add('f', both(q), lampface(m), 2); g = rect(.80, .7, .9, .95).intersection(q); b.add('f', g, INDL, 1); b.add('f', flipx(g), INDR, 1)
    b.after.append(lambda: ([bowl(m, sh, 'f', e * y, z, c, HEAD, n=12) for e in (1, -1) for y, z, c in ((.655, .745, .044), (.745, .80, .040))], cover(b, 'f', both(q.buffer(.012, quad_segs=1)))) if m.L == 0 else None)
    tails(b, .81, 1.15, .11, .55); b.add('b', rr(-.68, 1.22, .68, 1.80, .08), DARKGLASS, 1); b.add('b', rect(-9, 0, 9, .42), PLASTIC, 1); b.add('b', rr(-.30, .80, .30, .965, .02), st(0x24272a, .5), 0)
    van_tail(m, b, l, w, h, (.72, .62, 1.96)); b.add('b', LineString([(-.70, .62), (-.74, 1.10), (-.70, 1.96), (.70, 1.96), (.74, 1.10), (.70, .62), (-.70, .62)]).buffer(.0065, cap_style='flat', join_style='mitre'), PLASTIC, 0)
    b.build((TRIM, .8)); plate(m, sh.front(.2, .5) + .015, .53, 1); plate(m, -l / 2 - .012, .88, -1); wipers(m, sh, 1.17, .45); [mirror(m, f - 1.12, e * .92, 1.18, .26, .12, .13) for e in (1, -1)]
    for x in ws: axle(m, x, w - .05, r, .2, rim=st(0xb4b8ba, .35, .5), holes=6)
    if m.L == 0: [seat(m, f - 1.62, e * .45, .38, .5) for e in (1, -1)]; person(m, f - 1.58, .45, .86, arms=.44); steering(m, f - 1.12, .45, 1.14, .19, .5); m.add(box((f - .82, 0, .98), (.4, 1.5, .3)), PLASTIC); m.add(box((f - 1.95, 0, 1.15), (.04, 1.6, 1.4)), TRIM); m.add(box((f - 1.3, 0, .46), (1.4, 1.6, .05)), FLOOR)


ALL = dict(truck_container=tractor, truck_container_rear=trailer, truck_tipper=truck_tipper, truck_mixer=truck_mixer, truck_water=truck_water, truck_fuel=truck_fuel, truck_refuse=truck_refuse, truck_flatbed=truck_flatbed, truck_recovery=truck_recovery, truck_box=truck_box, van_hiace=van_hiace, van_panel=van_panel, ambulance=ambulance, fire_engine=fire_engine, road_service=road_service)
