"""Airport taxi van, single cab pickup with goods, motorbikes, cyclist and e-scooter. Sizes: data/vehicles_heavy.json."""
from transit_body import *
from transit_buses import tails, wipers, floor, arches
from transit_trucks import tailbar, GALV, ALU, GREY

ORANGE = st(0xe4641c, .4); HELMET = st(0xe9ebec, .25); LEATHER = st(0x1b1c1f, .6); ALLOY = st(0xa9aeb1, .3, .7)


def low_shell(l, w, prof, tail, sec, r=.22, x0=0.0):
    """prof, tail: [(height, distance from the end)...] in the middle of the car."""
    P = np.array(sec); pz, px = zip(*prof); tz, tx = zip(*tail); hw = w / 2; hz = lambda z: np.interp(z, P[:, 1], P[:, 0]); rd = lambda y, z, q: q * (1 - math.sqrt(max(0, 1 - max(0, min(1, (y - (hz(z) - q)) / q)) ** 2)))
    s = Shell(sec, lambda y, z: l / 2 - float(np.interp(z, pz, px)) - .12 * (y / hw) ** 2 - .10 * (y / hw) ** 6 - rd(y, z, r), lambda y, z: x0 + float(np.interp(z, tz, tx)) + rd(y, z, .12) + .05 * (y / hw) ** 2); s.fz = sorted({z for z in (*pz, *tz) if sec[0][1] < z < sec[-1][1]}); s.rows = s.fz; return s


def taxi_van(m):
    l, w, h = 4.775, 1.80, 1.73; f = l / 2; hw = w / 2; C = st(0xe6d9b2, .28, .05); sec = [(hw - .07, .20), (hw - .02, .32), (hw, .62), (hw - .02, 1.0), (hw - .13, 1.36), (hw - .19, 1.56), (hw - .27, 1.66), (hw - .5, h), (0, h + .02)]
    sh = low_shell(l, w, [(.20, .10), (.34, .02), (.52, 0), (.70, .05), (.80, .14), (.90, .42), (.98, .86), (1.02, 1.02), (1.3, 1.44), (1.52, 1.82), (1.62, 2.10), (1.68, 2.45), (1.72, 2.95)], [(.20, -f + .06), (.45, -f), (.7, -f + .02), (1.0, -f + .05), (1.5, -f + .22), (1.62, -f + .30), (1.68, -f + .5), (1.72, -f + .9)], sec, .18); b = Body(m, sh, C); r = .325; ws = (f - .93, f - 3.68)
    b.wall(rect(-99, 0, 99, .28), PLASTIC, 1); b.wall(rect(-99, 1.555, 99, 9), PAINT, 2); b.add('fb', rect(-9, 1.62, 9, 9), PAINT, 2); arches(b, m, ws, r, hw, .4, .05); W = [((f - 1.36, .99), (f - 1.72, 1.42), (f - 1.98, 1.47), (f - 1.98, 1.0)), ((f - 2.06, 1.0), (f - 2.06, 1.47), (f - 2.94, 1.47), (f - 2.94, 1.02)), ((f - 3.03, 1.02), (f - 3.03, 1.47), (f - 4.10, 1.42), (f - 4.34, 1.07))]
    for q in W: b.wall(poly(*q).buffer(.028, quad_segs=1), BLACK, 1); b.wall(poly(*q), GLASS, 2)
    for x in (f - 1.22, f - 2.02, f - 3.02): b.wall(line((x, .30), (x, .97), w=.012), PLASTIC, 0)
    b.wall(line((f - 1.22, .30), (f - 3.0, .30), w=.012), PLASTIC, 0); [b.wall(rr(x, .86, x + .16, .895, .012), CHROME, 0) for x in (f - 1.96, f - 2.96)]
    b.add('f', rr(-.74, 1.05, .74, 1.56, .07), BLACK, 1); b.add('f', rr(-.715, 1.075, .715, 1.54, .07), GLASS, 2); b.add('f', poly((-.50, .60), (.50, .60), (.42, .76), (-.42, .76)), BLACK, 1); [b.add('f', rect(-.45, z, .45, z + .014), CHROME, 0) for z in (.65, .71)]; b.add('f', rr(-.55, .26, .55, .42, .04), BLACK, 1)
    q = poly((.50, .66), (.80, .68), (.84, .84), (.72, .86), (.54, .78)); b.add('f', both(q.buffer(.012, quad_segs=1)), BLACK, 1); b.add('f', both(q), HEAD, 2); g = rect(.76, .6, .9, .9).intersection(q); b.add('f', g, INDL, 1); b.add('f', flipx(g), INDR, 1)
    tails(b, .77, .98, .14, .42); b.add('b', rr(-.62, 1.06, .62, 1.50, .07), DARKGLASS, 1); b.add('b', rect(-9, 0, 9, .32), PLASTIC, 1); b.add('b', rect(-.55, .68, .55, .71), CHROME, 0); b.add('b', rect(-9, .40, 9, .62), RED, 2)
    b.build((TRIM, .7)); b.text('lr', 'TAXI', .16, -.55, .60, INK, 0); b.text('lr', 'تاكسي', .17, .45, .62, INK, 0); plate(m, sh.front(.2, .48) + .012, .50, 1); plate(m, sh.back(.1, .78) - .012, .80, -1); wipers(m, sh, 1.08, .4); [mirror(m, f - 1.30, e * hw, 1.02, .16, .10, .16, PLASTIC) for e in (1, -1)]
    for x in ws: axle(m, x, w - .04, r, .2, rim=ALLOY, holes=6)
    if m.L < 2: # roof sign
        X = -.42; m.add(box((X, 0, h + .10), (.18, .70, .16)), st(0xf5c518, .4, 0, 9), bevel=.03 if m.L == 0 else 0)
        if m.L == 0: [text(m, t, .070, pl(X + (.092 if pl is front else -.092), h + z, u), INK) for pl in (front, back) for t, u, z in (('TAXI', -.19, .066), ('تاكسي', .17, .072))]
    if m.L == 0: [seat(m, f - 1.98, e * .42, .16, .5) for e in (1, -1)]; person(m, f - 1.94, .42, .62, arms=.42); steering(m, f - 1.50, .42, .92, .18, .4); m.add(box((f - 1.26, 0, .80), (.36, 1.46, .26)), PLASTIC); [seat(m, f - x, 0, .18, 1.35) for x in (2.85, 3.7)]; floor(m, f - 1.1, -f + .2, 1.6, .34)


def pickup_goods(m):
    l, w = 5.33, 1.80; f = l / 2; hw = w / 2; r = .37; cb = f - 2.72; sec = [(hw - .06, .30), (hw - .01, .42), (hw, .78), (hw - .02, 1.06), (hw - .10, 1.40), (hw - .16, 1.62), (hw - .24, 1.71), (hw - .45, 1.77), (0, 1.79)]
    sh = low_shell(l, w, [(.30, .08), (.44, 0), (.70, .01), (.90, .04), (1.0, .12), (1.06, .50), (1.10, 1.04), (1.14, 1.14), (1.4, 1.50), (1.6, 1.80), (1.70, 2.02), (1.76, 2.3), (1.79, 2.5)], [(.30, cb), (1.4, cb + .02), (1.7, cb + .10), (1.79, cb + .2)], sec, .16); b = Body(m, sh, PAINT); ws = (f - .99, f - 4.08); b.wall(rect(-99, 0, 99, .38), PLASTIC, 1); arches(b, m, ws[:1], r, hw, .4, .07)
    q = poly((f - 1.44, 1.10), (f - 1.80, 1.54), (cb + .20, 1.56), (cb + .14, 1.10)); b.wall(q.buffer(.025, quad_segs=1), BLACK, 1); b.wall(q, GLASS, 2); [b.wall(line((x, .40), (x, 1.08), w=.012), PLASTIC, 0) for x in (f - 1.40, cb + .10)]; b.wall(rr(cb + .20, .96, cb + .38, 1.0, .012), PLASTIC, 0)
    b.add('f', rr(-.70, 1.16, .70, 1.64, .06), BLACK, 1); b.add('f', rr(-.675, 1.18, .675, 1.62, .06), GLASS, 2); b.add('f', poly((-.52, .62), (.52, .62), (.60, .92), (-.60, .92)), BLACK, 1); [b.add('f', rect(-.54, z, .54, z + .018), CHROME, 0) for z in (.70, .78, .86)]; q = rr(.62, .74, .86, .93, .04); b.add('f', both(q.buffer(.018, quad_segs=1)), BLACK, 1); b.add('f', both(q), HEAD, 2); g = rect(.79, .74, .85, .93); b.add('f', g, INDL, 1); b.add('f', flipx(g), INDR, 1); b.add('b', rr(-.55, 1.15, .55, 1.52, .05), DARKGLASS, 1); b.build((TRIM, .8)); plate(m, sh.front(.2, .5) + .012, .52, 1); wipers(m, sh, 1.18, .4); [mirror(m, f - 1.42, e * hw, 1.10, .2, .10, .16) for e in (1, -1)]
    # bed
    x0, x1 = cb - .04, -f + .02; z0, z1 = .52, 1.02
    for e in (1, -1):
        s = -e; g = rect(min(x0, x1), z0, max(x0, x1), z1).difference(arch(ws[1], r + .07)) if m.L < 2 else rect(x1, z0, x0, z1)
        for k, (y, d) in enumerate(((hw - .01, 1), (hw - .08, -1))):
            V, F = flat(g if d > 0 else rect(x1, .74, x0, z1), lambda u, v, y=y: (u, e * y, v)); m.add((V, F if (d > 0) == (e < 0) else [t[::-1] for t in F]), PAINT, solid=False)
        m.add(box(((x0 + x1) / 2, e * (hw - .045), z1), (x0 - x1, .09, .03)), PLASTIC); m.add(box((x1 + .02, e * (hw - .09), .80), (.05, .13, .36)), TAIL)
    m.add(box((x1 + .02, 0, .78), (.05, 1.44, .48)), PAINT, bevel=.01 if m.L == 0 else 0); m.add(box(((x0 + x1) / 2, 0, .74), (x0 - x1, w - .1, .05)), PLASTIC); m.add(box((x1 - .0, 0, .46), (.10, 1.6, .14)), CHROME); m.add(box((x0 - .02, 0, .88), (.05, w - .1, .5)), PAINT); plate(m, x1 - .06, .47, -1)
    if m.L == 0: well(m, ws[1], r + .07, hw - .02, .28)
    for x in ws: axle(m, x, w - .03, r, .24, rim=ALLOY, holes=6)
    # goods: boxes, sacks, a net of straps
    CB, SK = st(0xa9804f, .85), st(0xdcd6c4, .9); G = [((x0 - .42, .38, 1.02), (.62, .66, .56), CB), ((x0 - .42, -.36, 1.0), (.62, .60, .52), CB), ((x0 - 1.10, .30, 1.00), (.60, .80, .50), st(0x3d6f94, .7)), ((x0 - 1.10, -.45, .96), (.60, .52, .42), CB), ((x0 - .70, 0.0, 1.50), (.80, .86, .42), CB), ((x0 - 1.72, 0, .92), (.5, 1.2, .30), SK), ((x0 - 1.72, .1, 1.18), (.46, 1.0, .24), SK)]
    for c, d, s in (G if m.L < 2 else [((x0 - .9, 0, 1.18), (1.7, 1.3, .9), CB)]): m.add(box(c, d), s, bevel=.015 if m.L == 0 and s is not SK else .07 if m.L == 0 else 0)
    if m.L == 0: [m.add(tube([(x0 - x, -hw + .06, 1.04), (x0 - x, -.45, 1.73), (x0 - x, .45, 1.73), (x0 - x, hw - .06, 1.04)], .012, 4), ORANGE, solid=False) for x in (.45, .95)]; [seat(m, f - 2.0, e * .4, .26, .48) for e in (1, -1)]; person(m, f - 1.98, .4, .72, arms=.42); steering(m, f - 1.54, .4, 1.0, .18, .5); m.add(box((f - 1.32, 0, .92), (.3, 1.4, .26)), PLASTIC); floor(m, f - 1.1, cb + .1, 1.6, .42)


# ---------------------------------------------------------------- two wheels
def tyre(m, x, r, w, rim=ALLOY, spokes=5, wire=False):
    """Motorbike or bicycle wheel in the middle plane."""
    n = (24, 12, 7)[m.L]; A = [2 * pi * k / n for k in range(n)]; ring = lambda R, y: [(x + R * cos(a), y, r + R * sin(a)) for a in A]; h = w / 2; ri = r - max(.03, w * .8)
    def lo(P, s, a=60): m.wheelpart(loft([ring(*p) for p in P], False, False), s, x, r, a)
    if m.L == 2: V, F = loft([ring(r, h), ring(r, -h)], True, True); m.wheelpart((V, F), RUB, x, r); return
    lo([(ri, -h * .7), (r - h * .5, -h), (r, -h * .45), (r, h * .45), (r - h * .5, h), (ri, h * .7)][::-1], RUB); lo([(ri, h * .7), (ri - .018, h * .5), (ri - .018, -h * .5), (ri, -h * .7)][::-1], rim)
    k = 14 if wire else spokes
    for i in range(k if m.L == 0 else min(k, 5)):
        a = 2 * pi * i / k; c, s = cos(a), sin(a); q = .0022 if wire else .016; V, F = box((0, 0, 0), (ri - .02, q * 2.4, q * 2)); m.wheelpart(([(x + (p[0] + (ri - .02) / 2 + .01) * c - p[1] * s, p[2], r + (p[0] + (ri - .02) / 2 + .01) * s + p[1] * c) for p in V], F), rim, x, r)
    V, F = cyl((x, -h * .9, r), (x, h * .9, r), .03 if wire else .05, n=8); m.wheelpart((V, F), PLASTIC if wire else rim, x, r)
def rod(m, a, b, r, s, n=6):
    m.add(cyl(a, b, r, n=n if m.L == 0 else 4), s, angle=70, solid=False)
def blob(m, rows, s, n=8, angle=60):
    """Loft along x: [(x, z, half width, half height)...]."""
    n = n if m.L == 0 else 6; m.add(loft([[(x, w * cos(a), z + h * sin(a)) for a in (2 * pi * k / n for k in range(n))] for x, z, w, h in rows]), s, angle=angle, solid=False)
def rider(m, x, z, lean, shirt, knee, foot, arms=.45, helmet=HELMET, legs_=TROUSER, w=.14, grips=None):
    if m.L == 2: q = drv(shirt); m.add(box((x + .12 * lean, 0, z + .30), (.26, .42, .60)), q, solid=False); m.add(box((x + .2 * lean + .05, 0, z + .74), (.22, .2, .24)), drv(helmet or HAIR), solid=False); return
    person(m, x, 0, z, shirt=shirt, lean=lean, helmet=helmet, arms=arms, limbs=[((knee[0], e * w, knee[1]), (foot[0], e * (w - .01), foot[1]), legs_, .072) for e in (1, -1)], grips=grips)
def lamp_disc(m, x, z, r, d, s, y=0.0):
    if m.L < 2: m.add(disc((x, y, z), (d, 0, 0), r, 10 if m.L == 0 else 6), s, solid=False)
def small_plate(m, x, z):
    if m.L == 0: plate(m, x, z, -1, 0, .26, .13)


def bike_delivery(m):
    """Commuter motorbike with a box and a rider in high visibility yellow."""
    r = .30; a, c = .67, -.68; tyre(m, a, r, .09); tyre(m, c, r, .11)
    [rod(m, (a, e * .09, r), (a - .24, e * .09, .92), .02, CHROME) for e in (1, -1)]; rod(m, (a - .26, -.33, 1.02), (a - .26, .33, 1.02), .016, PLASTIC); [rod(m, (c, e * .10, r), (c + .5, e * .09, .36), .022, PLASTIC) for e in (1, -1)]
    blob(m, [(.40, .82, .05, .05), (.32, .84, .13, .11), (.05, .82, .15, .12), (-.12, .76, .08, .06)], PAINT); blob(m, [(-.06, .80, .09, .04), (-.2, .80, .13, .05), (-.62, .83, .12, .045), (-.75, .86, .06, .03)], LEATHER); blob(m, [(-.35, .68, .07, .07), (-.6, .72, .09, .07), (-.86, .78, .04, .04)], PAINT)
    if m.L < 2:
        blob(m, [(.30, .42, .06, .08), (.2, .44, .13, .17), (-.1, .42, .14, .16), (-.22, .42, .07, .1)], ALLOY); m.add(tube([(.28, -.10, .40), (.1, -.15, .22), (-.3, -.17, .24), (-.85, -.18, .38)], [.02, .022, .04, .045], 6), CHROME, angle=70, solid=False); blob(m, [(.60, .84, .05, .06), (.52, .84, .10, .10), (.42, .86, .09, .09)], PAINT); lamp_disc(m, .605, .84, .062, 1, HEAD); rod(m, (.05, 0, .68), (-.30, 0, .34), .025, FRAME); m.add(loft([[(a + (r + .035) * cos(q), y, r + (r + .035) * sin(q)) for y in (-.05, .05)] for q in np.linspace(.5, 2.4, 6)], False, False), PAINT, solid=False)
        for e in (1, -1): rod(m, (a - .24, e * .2, 1.02), (a - .22, e * .28, 1.18), .008, PLASTIC); m.add(box((a - .22, e * .30, 1.20), (.03, .12, .07)), PLASTIC); m.add(box((.50, e * .16, .82), (.05, .06, .04)), INDL if e > 0 else INDR); m.add(box((-.84, e * .15, .74), (.05, .06, .04)), INDL if e > 0 else INDR)
        m.add(box((-.90, 0, .77), (.04, .14, .07)), TAIL); small_plate(m, -.93, .62)
    B = (-.74, 0, 1.13); m.add(box(B, (.50, .52, .50)), ORANGE, bevel=.03 if m.L == 0 else 0)
    if m.L == 0: m.add(box((-.74, 0, 1.36), (.52, .55, .05)), st(0xb84a10, .5), bevel=.015); m.add(box((-.62, 0, .87), (.5, .3, .02)), FRAME); [text(m, 'DELIVERY', .062, side(e * .262, 1.16, -.74), WHITE) for e in (1, -1)]; [text(m, 'توصيل', .10, side(e * .262, 1.0, -.74), WHITE) for e in (1, -1)]; text(m, 'DELIVERY', .062, back(-.992, 1.16, 0), WHITE); text(m, 'توصيل', .10, back(-.992, 1.0, 0), WHITE)
    rider(m, -.22, .86, .10, HIVIS, (.16, .74), (-.02, .30), .52, grips=(.41, .27, 1.02))


def bike_touring(m):
    """Large touring motorbike with fairing, screen and three cases."""
    r = .32; a, c = .84, -.86; tyre(m, a, r, .13); tyre(m, c, r, .17); [rod(m, (a, e * .11, r), (a - .27, e * .11, .92), .028, CHROME) for e in (1, -1)]; [rod(m, (c, e * .14, r), (c + .55, e * .12, .40), .03, FRAME) for e in (1, -1)]
    blob(m, [(.98, .86, .06, .08), (.88, .88, .22, .18), (.62, .88, .30, .24), (.42, .82, .24, .22), (.30, .74, .16, .14)], PAINT); blob(m, [(.42, .92, .08, .06), (.30, .92, .18, .13), (.02, .88, .19, .13), (-.18, .80, .11, .06)], PAINT); blob(m, [(-.12, .80, .12, .05), (-.3, .78, .20, .07), (-.62, .84, .20, .08), (-.98, .90, .16, .06)], LEATHER); blob(m, [(-.5, .66, .12, .10), (-.9, .74, .14, .10), (-1.10, .78, .06, .05)], PAINT)
    if m.L < 2:
        [m.add(box((.36, e * .27, .50), (.34, .22, .20)), ALLOY, bevel=.04 if m.L == 0 else 0) for e in (1, -1)]; m.add(box((.12, 0, .46), (.62, .36, .32)), FRAME, bevel=.04 if m.L == 0 else 0); m.add(loft([[(a + (r + .04) * cos(q), y, r + (r + .04) * sin(q)) for y in (-.075, .075)] for q in np.linspace(.3, 2.5, 7)], False, False), PAINT, solid=False)
        lamp_disc(m, .985, .88, .075, 1, HEAD); rod(m, (.42, -.42, 1.06), (.42, .42, 1.06), .018, CHROME); V = [(.70, -.22, 1.10), (.70, .22, 1.10), (.46, .17, 1.46), (.46, -.17, 1.46)]; g = m.glass if m.cut else m; [quadd(g, V[::-1] if d else V, GLASS if m.cut else DARKGLASS) for d in (0, 1)]
        for e in (1, -1): rod(m, (.55, e * .24, 1.0), (.55, e * .40, 1.12), .01, PLASTIC); m.add(box((.55, e * .44, 1.13), (.05, .16, .09)), PLASTIC); m.add(tube([(.4, e * .30, .42), (.1, e * .24, .28), (-.5, e * .22, .28), (-1.12, e * .24, .34)], [.03, .03, .045, .055], 6), CHROME, angle=70, solid=False); m.add(box((.82, e * .22, .92), (.06, .05, .05)), INDL if e > 0 else INDR); m.add(box((-1.17, e * .17, .80), (.05, .07, .05)), INDL if e > 0 else INDR)
        m.add(box((-1.19, 0, .84), (.05, .26, .07)), TAIL); small_plate(m, -1.20, .66)
    for e in (1, -1): m.add(box((-.88, e * .33, .66), (.52, .22, .34)), PAINT, bevel=.05 if m.L == 0 else 0)
    m.add(box((-1.00, 0, 1.12), (.40, .48, .30)), PAINT, bevel=.06 if m.L == 0 else 0); rider(m, -.30, .84, .06, LEATHER, (.10, .72), (-.02, .32), .60, BLACK, LEATHER, .20, (.42, .35, 1.06))


def cyclist(m):
    """Road bicycle with a rider, helmet and lamps."""
    r = .335; a, c = .54, -.45; tyre(m, a, r, .03, BLACK, wire=True); tyre(m, c, r, .03, BLACK, wire=True); H, S, B = (.36, 0, .86), (-.17, 0, .82), (.0, 0, .27)
    for p, q, w in ((H, S, .016), ((.38, 0, .78), B, .02), (S, B, .017)): rod(m, p, q, w, PAINT)
    if m.L < 2:
        for e in (1, -1): rod(m, S, (c, e * .04, r), .009, PAINT); rod(m, B, (c, e * .05, r), .01, PAINT); rod(m, (.40, e * .03, .72), (a, e * .04, r), .012, PAINT); m.add(tube([(.44, 0, .93), (.44, e * .2, .93), (.52, e * .21, .90), (.50, e * .21, .80), (.42, e * .21, .79)], .012, 5), BLACK, angle=70, solid=False)
        rod(m, (.36, 0, .84), (.44, 0, .93), .014, BLACK); rod(m, S, (-.20, 0, .95), .013, BLACK); blob(m, [(-.06, .97, .02, .015), (-.2, .97, .06, .02), (-.32, .98, .07, .02)], LEATHER); V, F = cyl((0, -.05, .27), (0, -.06, .27), .09, n=14); m.add((V, F), CHROME, angle=60); m.add(box((.47, 0, .90), (.04, .04, .03)), HEAD); m.add(box((-.23, 0, .86), (.03, .04, .04)), TAIL)
        rod(m, (0, -.07, .27), (.14, -.08, .20), .012, CHROME); rod(m, (0, .07, .27), (-.14, .08, .34), .012, CHROME)
    if m.L == 2: rider(m, -.12, .92, .8, st(0x2a7fb8, .7), None, None); return
    K = st(0x1d2026, .7); person(m, -.20, 0, .96, shirt=st(0x2a7fb8, .7), lean=.80, helmet=HELMET, arms=.40, limbs=[((.18, .09, .84), (-.16, .09, .41), K, .066), ((.20, -.09, .66), (.12, -.09, .27), K, .066)], kind='bike', grips=(.50, .205, .92))


def scooter(m):
    """Electric scooter with a standing rider."""
    r = .11; a, c = .47, -.46; tyre(m, a, r, .05, FRAME, 3); tyre(m, c, r, .05, FRAME, 3); m.add(box((-.02, 0, .15), (.72, .16, .05)), PLASTIC, bevel=.015 if m.L == 0 else 0); rod(m, (.33, 0, .16), (a - .02, 0, .24), .028, PAINT); rod(m, (a + .01, 0, .16), (.36, 0, 1.12), .022, PAINT); rod(m, (.36, -.23, 1.13), (.36, .23, 1.13), .016, PLASTIC)
    if m.L < 2: m.add(box((.41, 0, 1.03), (.04, .05, .05)), HEAD); m.add(box((-.55, 0, .20), (.02, .07, .04)), TAIL); m.add(loft([[(c + (r + .02) * cos(q), y, r + (r + .02) * sin(q)) for y in (-.035, .035)] for q in np.linspace(.7, 2.9, 5)], False, False), PLASTIC, solid=False); m.add(box((.36, 0, 1.15), (.05, .10, .03)), BOARD)
    if m.L == 2: rider(m, -.06, .98, .04, SHIRT, None, None); m.add(box((-.06, 0, .58), (.16, .24, .8)), drv(TROUSER), solid=False); return
    person(m, -.12, 0, .99, False, SHIRT, .06, HELMET, .47, limbs=[((-.02, .09, .62), (-.24, .05, .25), TROUSER, .078), ((-.02, -.09, .60), (-.05, -.05, .25), TROUSER, .078)], kind='bike', grips=(.36, .185, 1.13))


ALL = dict(taxi_van=taxi_van, pickup_goods=pickup_goods, bike_delivery=bike_delivery, bike_touring=bike_touring, cyclist=cyclist, scooter=scooter)
