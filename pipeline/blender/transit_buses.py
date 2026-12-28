"""Buses of Dubai: city, articulated, double deck, feeder, school, staff, tour coach, open top. Sizes: data/vehicles_heavy.json. Liveries from photos, plain lettering, no logo."""
from transit_body import *


def bus_shell(l, w, h, rake=.18, r=.2, lean=.25, back=.05, sill=.30, tuck=.05, tip=0.0):
    hw = w / 2; sec = [(hw - .05, sill), (hw - .005, sill + .14), (hw, 1.05), (hw - tuck * .3, h * .62), (hw - tuck, h - .42), (hw - tuck - .05, h - .22), (hw - tuck - .17, h - .08), (hw - .5, h - .02), (0, h)]
    rd = lambda y, z, r: r * (1 - math.sqrt(max(0, 1 - max(0, min(1, (y - (np.interp(z, [p[1] for p in sec], [p[0] for p in sec]) - r)) / r)) ** 2)))
    f = lambda y, z: l / 2 - tip * max(0, 1 - z / 1.0) - rake * max(0, (z - 1.0) / (h - 1.0)) ** 1.5 - lean * (y / hw) ** 2 * .5 - rd(y, z, r) - .3 * max(0, (z - (h - .3)) / .3) ** 2.2
    b = lambda y, z: -l / 2 + rd(y, z, r * .6) + back * max(0, z - 1) / h + .14 * max(0, (z - (h - .25)) / .25) ** 2 + .04 * (y / hw) ** 2
    s = Shell(sec, f, b); s.fz = [1.0, 1.3, 1.7, 2.1, 2.5, h - .2, h - .12, h - .05] + ([2.9, 3.3] if h > 3.4 else []); return s


def windows(b, k, xs, z0, z1, gap=.035, r=.05, style=GLASS, lvl=1):
    for a, c in zip(xs, xs[1:]): b.add(k, rr(a + gap, z0, c - gap, z1, r), style, lvl)
def door(b, k, x, w, z0, z1, frame=BLACK, leaves=2, solid=None):
    """Glazed door, `leaves` wide. solid: a style for the leaves, then the pane starts at half height, so a closed door never looks like a hole."""
    b.add(k, rect(x - w / 2, z0, x + w / 2, z1), frame, 1)
    for i in range(leaves):
        a = x - w / 2 + w * i / leaves; c = a + w / leaves
        if solid: b.add(k, rect(a + .018, z0 + .03, c - .018, z1 - .02), solid, 1); b.add(k, rect(a + .05, z0 + .80, c - .05, z1 - .07), RUB, 1); b.add(k, rect(a + .07, z0 + .82, c - .07, z1 - .09), GLASS, 1); b.add(k, rect(a + .09, z0 + .12, c - .09, z0 + .70).difference(rect(a + .10, z0 + .13, c - .10, z0 + .69)), RUB, 0)
        else: b.add(k, rr(a + .05, z0 + .14, c - .05, z1 - .06, .04), GLASS, 1)
def head(b, y, z, w=.34, h=.17):
    b.add('f', both(rr(y - w / 2 - .05, z - h / 2 - .04, y + w / 2 + .06, z + h / 2 + .04, .06)), BLACK, 1); b.add('f', both(rr(y - w / 2, z - h / 2, y + w * .28, z + h / 2, .05)), lampface(b.m), 2); q = rr(y + w * .32, z - h / 2, y + w / 2 + .02, z + h / 2, .02); b.add('f', q, INDL, 1); b.add('f', flipx(q), INDR, 1)
    if b.m.L == 0: # two units behind one glass
        r = min(h * .42, w * .19)
        for e in (1, -1):
            b.after.append(lambda e=e: [bowl(b.m, b.s, 'f', e * (y - w * .5 + w * k), z, r, HEAD) for k in (.20, .58)])
        b.after.append(lambda: cover(b, 'f', both(rr(y - w / 2 - .01, z - h / 2 - .01, y + w / 2 + .03, z + h / 2 + .01, .05))))
def tails(b, y, z, w=.14, h=.62):
    b.add('b', both(rr(y - w / 2 - .02, z - h / 2 - .02, y + w / 2 + .02, z + h / 2 + .02, .04)), BLACK, 1); b.add('b', both(rr(y - w / 2, z - h * .02, y + w / 2, z + h / 2, .03)), TAIL, 2); b.add('b', both(rr(y - w / 2, z - h / 2, y + w / 2, z - h * .30, .02)), REV, 0)
    q = rr(y - w / 2, z - h * .28, y + w / 2, z - h * .05, .02); b.add('b', flipx(q), INDL, 1); b.add('b', q, INDR, 1) # the reader's left at the back is the left side of the bus
    if b.m.L == 0: # round units on the red part
        r = min(w * .42, h * .13); [b.after.append(lambda e=e, k=k: bowl(b.m, b.s, 'b', e * y, z + h * k, r, TAIL, st(0x5a0a0c, .25, .2), .012, 12)) for e in (1, -1) for k in (.13, .37)]
def wipers(m, s, z, y=.5):
    if m.L == 0: [m.add(tube([(s.front(abs(a), z) + .03, a, z), (s.front(abs(c), z + .55) + .035, c, z + .55)], .012, 4), BLACK, solid=False) for a, c in ((y, y - .42), (-y + .1, -y - .32))]
def cabin(m, x, y=.62, z=.75, shirt=SHIRT): seat(m, x - .1, y, z - .42, .5); person(m, x - .05, y, z + .08, shirt=shirt, arms=.46); steering(m, x + .48, y, z + .42, .24, .9); m.add(box((x + .75, 0, z - .05), (.5, 2.0, .65)), PLASTIC)
def rows(m, x0, x1, z, pitch=.78, style=SEAT, y=.72, w=.92, skip=(), h=.68, over=()):
    """over: wheels under the floor; seats above them stand higher."""
    x = x0
    while x > x1:
        for e in (1, -1):
            if not any(a < x < b and e == s for a, b, s in skip): seat(m, x, e * y, z + (.32 if any(abs(x - q) < .78 for q in over) else 0), w, style, h)
        x -= pitch
def floor(m, x0, x1, w, z, style=FLOOR): m.add(box(((x0 + x1) / 2, 0, z - .03), (x0 - x1, w, .06)), style)
def poles(m, xs, z0, z1, y=.32):
    for x in xs: e = 1 if int(x * 3) % 2 else -1; m.add(cyl((x, y * e, z0), (x, y * e, z1), .017, n=5, cap0=False, cap1=False), lit(YELLOW), angle=80, solid=False)
def stripes(b, x, z0, z1, n, w, style, slant=.5, where='lr', lvl=0):
    for i in range(n): a = x + i * w * 2; b.add(where, poly((a, z0), (a + w, z0), (a + w + slant, z1), (a + slant, z1)), style, lvl)
def lit(style, k=.17):
    """The colour in the light of the saloon. Part 9 glows at night, so it takes a small share only, else seats look like neon. Not for the floor: it shows in the wheel arches."""
    return (*(c * k for c in style[:3]), *style[3:-1], 9)
def lining_lamps(m, l, z): m.add(box((0, 0, z), (l - 1.6, .22, .03)), st(0xfff4e0, .4, 0, 9)); m.add(box((0, 0, z + .03), (l - 1.5, 2.1, .02)), lit(st(0xe8e4d8, .8, 0, 9), .30))
def arches(b, m, wheels, r, hw, d=.62, more=.07):
    for x in wheels: b.wall(arch(x, r + more), None, 1); well(m, x, r + more, hw, d)
def grille(b, m, y, z, n, step=.09, where='b'):
    if m.L == 0: [b.add(where, rect(-y, z + i * step, y, z + step * .4 + i * step), FRAME, 0) for i in range(n)]


DRED, AC = st(0x8f1016, .3, .05), st(0xe2e3e0, .4)
def rta(b, l, h, zb, zt, x0, x1, tail=True):
    """White over a red skirt, black window band, slanted stripes at the back."""
    b.wall(rect(-99, 0, 99, .78), RED); b.wall(rect(-99, .78, 99, .84), DRED, 1)
    if tail: b.wall(poly((-l / 2 - 1, .84), (-l / 2 + 1.5, .84), (-l / 2 + .4, h + 1), (-l / 2 - 1, h + 1)), RED, 2); stripes(b, -l / 2 + 1.75, .84, zb - .02, 5, .09, RED, .28, lvl=1)
    b.wall(rect(x0, zb - .06, x1, zt + .10), BLACK)
def rta_front(b, zb, zt, h, hw=1.18):
    b.add('f', rect(-9, 0, 9, .5), RED); b.add('f', rr(-hw, zb - .12, hw, h - .30, .1), BLACK); b.add('f', rr(-hw + .05, zb - .05, hw - .05, zt + .02, .08), GLASS, 2); b.add('f', rr(-hw + .2, zt + .08, hw - .2, zt + .30, .03), BOARD, 1); head(b, hw - .30, .72, .38, .16); b.add('f', rr(-.5, .36, .5, .62, .03), BLACK, 1)
def rta_back(b, m, zb, zt, hw=1.0):
    b.add('b', rect(-9, 0, 9, 9), RED)
    b.add('b', rect(-9, 0, 9, .5), RED); b.add('b', rr(-hw, zb + .35, hw, zt + .02, .08), DARKGLASS, 1); b.add('b', rect(-.72, .62, .72, 1.18), BLACK, 1); tails(b, hw + .08, 1.12); b.add('b', rr(-.35, zt + .06, .35, zt + .24, .02), BOARD, 1); grille(b, m, .68, .67, 6)


def bus_city(m):
    l, h = 12.185, 3.06; sh = bus_shell(l, 2.55, h - .2); b = Body(m, sh, WHITE); zb, zt = 1.12, h - .72; r = .5; wheels = (3.36, -2.645); doors = [(4.72, 1.15), (.35, 1.25)]; rta(b, l, h, zb, zt, -l / 2 + .55, 99); arches(b, m, wheels, r, 1.27)
    marks = sorted([-l / 2 + .75, *[l / 2 - 2.0 - i * 1.42 for i in range(int((l - 3.2) / 1.42) + 1)]]); windows(b, 'lr', marks, zb, zt); b.wall(rr(l / 2 - 1.95, zb - .25, l / 2 - .62, zt, .06), GLASS, 1); [door(b, 'r', x, w, .36, zt + .02) for x, w in doors]; rta_front(b, zb, zt, h); rta_back(b, m, zb, zt)
    b.build((TRIM, .38)); b.text('f', '8', .15, -.72, zt + .115, AMBER); b.text('f', 'السطوة', .15, .15, zt + .115, AMBER); b.text('b', '8', .13, 0, zt + .085, AMBER); b.text('lr', 'BUS', .15, -.9, .56, WHITE); b.text('lr', 'حافلة', .15, 1.7, .57, WHITE)
    plate(m, sh.front(.2, .44) + .015, .49, 1); plate(m, -l / 2 - .012, .44, -1); wipers(m, sh, zb - .1); lampbar(m, -.6, 0, h - .22, 1.7, AC, 3.6, .22); [mirror(m, l / 2 - .22, e * 1.2, 1.95, .42, .26) for e in (1, -1)]
    for x in wheels: axle(m, x, 2.46, r, .28, dual=x < 0)
    if m.L == 0:
        floor(m, l / 2 - .3, -l / 2 + .1, 2.4, .36); cabin(m, l / 2 - 1.15); rows(m, l / 2 - 2.9, -l / 2 + .7, .42, .84, lit(SEAT), over=wheels, skip=[(x - w * .75, x + w * .75 + .1, -1) for x, w in doors]); poles(m, np.arange(-l / 2 + 1.5, l / 2 - 2, 1.7), .4, h - .35); lining_lamps(m, l, h - .29)
        for e in (1, -1): m.add(tube([(l / 2 - 2.4, e * .4, h - .72), (-l / 2 + .8, e * .4, h - .72)], .015, 4), YELLOW, solid=False)


def bus_artic(m, rear=False):
    """The front part ends at the hinge, 10.4 m behind the front bumper. The rear part is 7.55 m long."""
    l, h = (7.55, 3.1) if rear else (10.4, 3.1); sh = bus_shell(l, 2.55, h - .2); zb, zt = 1.12, h - .72; r = .5
    if rear: sh.front = lambda y, z: l / 2 - .32
    else: sh.back = lambda y, z: -l / 2 + .32
    b = Body(m, sh, WHITE); wheels = (-.75,) if rear else (2.95, -2.75); doors = [(1.9, 1.25)] if rear else [(4.38, 1.05), (.1, 1.25)]; rta(b, l, h, zb, zt, -l / 2 + (.55 if rear else 0), 99, rear); arches(b, m, wheels, r, 1.27)
    n = int((l - (1.6 if rear else 2.6)) / 1.4); a0, a1 = (-l / 2 + .75, l / 2 - .5) if rear else (-l / 2 + .5, l / 2 - 2.0); windows(b, 'lr', list(np.linspace(a0, a1, n + 1)), zb, zt); [door(b, 'r', x, w, .36, zt + .02) for x, w in doors]
    if rear: rta_back(b, m, zb, zt)
    else: b.wall(rr(l / 2 - 1.95, zb - .25, l / 2 - .62, zt, .06), GLASS, 1); door(b, 'r', *doors[0], .36, zt + .02); rta_front(b, zb, zt, h)
    b.build((TRIM, .38))
    if rear: b.text('b', '29', .13, 0, zt + .085, AMBER); plate(m, -l / 2 - .012, .44, -1)
    else: b.text('f', '29', .15, -.72, zt + .115, AMBER); b.text('f', 'ديرة', .15, .2, zt + .115, AMBER); plate(m, sh.front(.2, .44) + .015, .49, 1); wipers(m, sh, zb - .1); [mirror(m, l / 2 - .22, e * 1.2, 1.95, .42, .26) for e in (1, -1)]
    b.text('lr', 'BUS', .15, -l / 2 + 2.6 if not rear else .5, .56, WHITE)
    # the folding part: every half reaches a little into the other
    s = 1 if rear else -1; n = (7, 3, 1)[m.L]
    for i in range(n): x = s * (l / 2 - .32 + (i + .5) * .42 / n); k = .06 if i % 2 else 0; m.add(box((x, 0, .45 + (h - .85) / 2), (.42 / n + .004, 2.36 - k * 2, h - .75 - k)), PLASTIC if i % 2 else BLACK)
    lampbar(m, .3 if rear else -.4, 0, h - .22, 1.7, AC, 2.6, .22)
    for x in wheels: axle(m, x, 2.46, r, .28, dual=rear or x < 0)
    if m.L == 0:
        floor(m, l / 2 - .3, -l / 2 + .3, 2.4, .36); rows(m, l / 2 - (.9 if rear else 2.9), -l / 2 + .7, .42, .84, lit(SEAT), over=wheels, skip=[(x - w * .75, x + w * .75 + .1, -1) for x, w in doors]); poles(m, np.arange(-l / 2 + 1.2, l / 2 - 1, 1.7), .4, h - .35); lining_lamps(m, l, h - .29)
        if not rear: cabin(m, l / 2 - 1.15)


def bus_double(m, opened=False):
    m.round = 28 if opened else 16; l, h = (11.0, 4.15) if opened else (13.0, 4.2); sh = bus_shell(l, 2.55, h - (.62 if opened else 0), rake=.42, r=.22, tuck=.06); b = Body(m, sh, RED if opened else WHITE); r = .5; wheels = (l / 2 - 2.75, -l / 2 + 3.1) + (() if opened else (-l / 2 + 1.75,)); z1, z2, z3, z4 = 1.10, 2.02, 2.72, 3.62
    if opened:
        b.wall(rect(-99, 0, 99, .62), DRED); b.wall(poly((-l / 2 - 1, 2.15), (l / 2 + 1, 2.15), (l / 2 + 1, 2.5), (-l / 2 - 1, 2.8)), CREAM, 2); b.wall(rect(-99, 2.1, 99, 2.16), YELLOW, 1); b.wall(rect(-l / 2 + .7, z1 - .05, 99, z2 + .06), BLACK)
        T = [(-4.6, .5), (-3.9, .34), (-3.4, .42), (-2.7, .62), (-2.45, 1.0), (-2.3, .55), (-1.5, .36), (-.8, .52)]; b.wall(shapely.union_all([rect(x - .16, 2.72, x + .16, 2.80 + q * .42) for x, q in T] + [poly((x - .16, 2.80 + q * .42), (x + .16, 2.80 + q * .42), (x, 2.88 + q * .48)) for x, q in T]), st(0xe99a2c, .35), 1) # a skyline of our own
    else:
        b.wall(rect(-99, 0, 99, .78), RED); b.wall(rect(-l / 2 + .55, z1 - .06, 99, z2 + .10), BLACK); b.wall(rect(-l / 2 + .55, z3 - .06, 99, z4 + .08), BLACK); b.wall(poly((-l / 2 - 1, .84), (-l / 2 + 2.3, .84), (-l / 2 + .5, h + 1), (-l / 2 - 1, h + 1)), RED, 2); stripes(b, -l / 2 + 2.0, 2.14, 2.62, 6, .10, RED, -.26, lvl=1)
    arches(b, m, wheels, r, 1.27); marks = list(np.linspace(-l / 2 + .8, l / 2 - 1.95, int((l - 3.2) / 1.45) + 1)); windows(b, 'lr', marks, z1, z2); b.wall(rr(l / 2 - 1.9, z1 - .25, l / 2 - .62, z2, .06), GLASS, 1)
    if not opened: windows(b, 'lr', marks, z3, z4); b.wall(rr(l / 2 - 1.9, z3, l / 2 - .8, z4, .06), GLASS, 1)
    D = [(l / 2 - 1.28, 1.1)] + ([] if opened else [(.2, 1.25)]); [door(b, 'r', x, w, .36, z2 + .02) for x, w in D]
    if not opened: b.add('b', rect(-9, 0, 9, 9), RED); b.add('f', rect(-9, 0, 9, .5), RED)
    b.add('f', rr(-1.17, z1 - .14, 1.17, z2 + .42, .1), BLACK); b.add('f', rr(-1.12, z1 - .07, 1.12, z2 + .06, .08), GLASS, 2); b.add('f', rr(-.95, z2 + .13, .95, z2 + .36, .03), BOARD, 1); head(b, .88, .72, .38, .16); b.add('f', rr(-.5, .36, .5, .62, .03), BLACK, 1)
    if not opened: b.add('f', rr(-1.12, z3 - .1, 1.12, z4 + .12, .1), BLACK, 2); b.add('f', rr(-1.06, z3, 1.06, z4 + .04, .08), GLASS, 2); b.add('b', rr(-.95, z3, .95, z4, .08), DARKGLASS, 1)
    b.add('b', rect(-.75, .6, .75, 1.35), BLACK, 1); tails(b, 1.08, 1.2); b.add('b', rr(-.35, z2 + .1, .35, z2 + .28, .02), BOARD, 1); grille(b, m, .7, .65, 7, .1)
    if opened: b.wall(rect(-99, 3.35, 99, 99), None); b.add('fb', rect(-9, 3.35, 9, 9), None)
    b.build((TRIM, .38)); t = ('CITY TOUR', 'جولة المدينة') if opened else ('X22', 'المارينا'); b.text('f', t[0], .11 if opened else .13, -.54 if opened else -.68, z2 + .18, AMBER); b.text('f', t[1], .11 if opened else .13, .54 if opened else .18, z2 + .185, AMBER)
    if opened: b.text('lr', 'CITY TOUR', .30, 2.4, 2.86, WHITE, 1); b.text('lr', 'جولة المدينة', .25, 2.4, 2.24, RED, 0)
    else: b.text('lr', 'BUS', .15, -2.2, .56, WHITE); b.text('b', 'X22', .13, 0, z2 + .13, AMBER)
    plate(m, sh.front(.2, .44) + .015, .49, 1); plate(m, -l / 2 - .012, .44, -1); wipers(m, sh, z1 - .1); [mirror(m, l / 2 - .22, e * 1.2, 1.8, .42, .26) for e in (1, -1)]
    for x in wheels: axle(m, x, 2.46, r, .28, dual=x == wheels[1])
    if m.L == 0 or opened: m.add(box((-.3, 0, 2.38), (l - .9, 2.36, .08)), FLOOR)
    if m.L == 0: floor(m, l / 2 - .3, -l / 2 + .1, 2.4, .36); cabin(m, l / 2 - 1.15); rows(m, l / 2 - 2.9, -l / 2 + .7, .42, 1.0, lit(SEAT), over=wheels, skip=[(x - w * .75, x + w * .75 + .1, -1) for x, w in D]); rows(m, l / 2 - 1.5, -l / 2 + .7, 2.42, .9 if opened else 1.0, st(0xd98a1f, .7) if opened else lit(SEAT)); lining_lamps(m, l, 2.30); [lining_lamps(m, l, h - .30) for _ in (0,) if not opened]
    if opened and m.L < 2: # rail and a low windscreen
        q = [(l / 2 - .9, 1.17, 3.55), (-l / 2 + .25, 1.17, 3.55), (-l / 2 + .25, -1.17, 3.55), (l / 2 - .9, -1.17, 3.55)]; m.add(tube(q, .02, 4), CHROME, solid=False); [m.add(cyl((float(x), e * 1.17, 3.3), (float(x), e * 1.17, 3.55), .015, n=4), CHROME, solid=False) for e in (1, -1) for x in np.arange(-l / 2 + .4, l / 2 - 1, 1.2)]
        for d in (0, 1): V = [(l / 2 - .72, -1.1, 3.35), (l / 2 - .72, 1.1, 3.35), (l / 2 - .95, 1.1, 3.95), (l / 2 - .95, -1.1, 3.95)]; quadd(m.glass if m.cut else m, V[::-1] if d else V, GLASS if m.cut else DARKGLASS)
    if opened: # a sun roof over the front rows
        m.add(box((l / 2 - 2.9, 0, 4.10), (3.6, 2.34, .1)), CREAM, bevel=.03 if m.L == 0 else 0)
        if m.L < 2: [m.add(cyl((l / 2 - 2.9 + d, e * 1.12, 3.3), (l / 2 - 2.9 + d, e * 1.12, 4.08), .025, n=5), CHROME, solid=False) for d in (-1.6, 1.6) for e in (1, -1)]
def bus_open(m): bus_double(m, True)


def bus_feeder(m):
    l, h = 8.5, 3.0; sh = bus_shell(l, 2.4, h - .16); b = Body(m, sh, WHITE); zb, zt = 1.10, h - .70; r = .45; wheels = (2.35, -2.35); rta(b, l, h, zb, zt, -l / 2 + .5, 99); arches(b, m, wheels, r, 1.19)
    windows(b, 'lr', list(np.linspace(-l / 2 + .7, l / 2 - 1.95, 5)), zb, zt); b.wall(rr(l / 2 - 1.9, zb - .25, l / 2 - .62, zt, .06), GLASS, 1); D = [(l / 2 - 1.2, 1.05), (.25, 1.2)]; [door(b, 'r', x, w, .36, zt + .02) for x, w in D]; rta_front(b, zb, zt, h, 1.10); rta_back(b, m, zb, zt, .92)
    b.build((TRIM, .38)); b.text('f', 'F13', .14, -.62, zt + .115, AMBER); b.text('f', 'مترو', .14, .25, zt + .115, AMBER); b.text('lr', 'BUS', .14, -.95, .56, WHITE); plate(m, sh.front(.2, .44) + .015, .49, 1); plate(m, -l / 2 - .012, .44, -1); wipers(m, sh, zb - .1); lampbar(m, -.3, 0, h - .18, 1.5, AC, 2.2, .18); [mirror(m, l / 2 - .22, e * 1.13, 1.9, .4, .25) for e in (1, -1)]
    for x in wheels: axle(m, x, 2.32, r, .26, dual=x < 0, holes=6)
    if m.L == 0: floor(m, l / 2 - .3, -l / 2 + .1, 2.25, .36); cabin(m, l / 2 - 1.1, .56); rows(m, l / 2 - 2.8, -l / 2 + .6, .42, .82, lit(SEAT), y=.66, w=.86, over=wheels, skip=[(x - w * .75, x + w * .75 + .1, -1) for x, w in D]); poles(m, np.arange(-l / 2 + 1.5, l / 2 - 2, 1.5), .4, h - .3); lining_lamps(m, l, h - .25)


def bus_school(m):
    m.round = 22; l, h = 11.26, 3.1; Y, YD = st(0xf4a900, .4, .05), st(0x15171a, .5); sh = bus_shell(l, 2.5, h - .06, rake=.10, r=.16, lean=.12, tuck=.04, sill=.42); b = Body(m, sh, Y); zb, zt = 1.42, 2.36; r = .5; wheels = (3.05, -2.75)
    for z in (.86, 1.30, 2.48): b.wall(rect(-99, z, 99, z + .055), YD, 1)
    arches(b, m, wheels, r, 1.24, more=.1); xs = list(np.linspace(-l / 2 + .35, l / 2 - 2.0, 9)); b.wall(rect(xs[0], zb - .04, 99, zt + .04), YD); windows(b, 'lr', xs, zb, zt, .05); b.wall(rr(l / 2 - 1.9, zb, l / 2 - .55, zt, .05), GLASS, 1); door(b, 'r', l / 2 - 1.15, .95, .46, zt, YD, 2, Y)
    [b.wall(rect(x, zb + .49, x2, zb + .515), YD, 0) for x, x2 in zip(xs, xs[1:])]
    b.add('f', rr(-1.1, zb - .08, 1.1, zt + .06, .08), YD); b.add('f', rr(-1.04, zb - .02, 1.04, zt, .07), GLASS, 2); b.add('fb', rect(-1.0, zt + .16, 1.0, h - .22), WHITE, 1); head(b, .82, .92, .34, .2); b.add('f', rr(-.5, .78, .5, 1.12, .03), YD, 1)
    b.add('b', rr(-.9, zb + .05, .9, zt, .07), DARKGLASS, 1); tails(b, 1.02, 1.05, .15, .5); [b.add(k, both(Point(1.06, h - .32).buffer(.085, quad_segs=3)), TAIL if k == 'b' else st(0xd9731a, .3), 1) for k in 'fb']
    for i in range(7): b.add('fb', poly((-1.25 + i * .4, .46), (-1.05 + i * .4, .46), (-.85 + i * .4, .66), (-1.05 + i * .4, .66)), YD, 0)
    b.build((TRIM, .6))
    for k in 'fb': b.text(k, 'SCHOOL BUS', .088, -.54, zt + .27, INK, 1); b.text(k, 'حافلة مدرسية', .096, .475, zt + .275, INK, 0)
    b.text('lr', 'SCHOOL BUS', .21, 1.35, 1.0, INK, 1); b.text('lr', 'حافلة مدرسية', .21, -.98, 1.02, INK, 0); b.text('lr', 'No. 12', .12, -l / 2 + 1.3, .56, INK)
    if m.L < 2: # stop arm behind the driver's window, folded
        x = l / 2 - 2.35; o = [(x + .24 * cos(pi / 8 + pi / 4 * k), 1.29, 1.12 + .24 * sin(pi / 8 + pi / 4 * k)) for k in range(8)]; m.add((o, [tuple(range(8))[::-1]]), RED, solid=False); m.add((o, [tuple(range(8))]), RED, solid=False)
        if m.L == 0: text(m, 'STOP', .10, side(1.30, 1.13, x), WHITE); text(m, 'قف', .10, side(1.30, .97, x), WHITE)
    plate(m, sh.front(.2, .62) + .015, .70, 1); plate(m, -l / 2 - .012, .74, -1); wipers(m, sh, zb - .02); lampbar(m, -1.2, 0, h - .08, 1.5, AC, 1.6, .08); [mirror(m, l / 2 - .15, e * 1.18, 2.0, .42, .26) for e in (1, -1)]
    for x in wheels: axle(m, x, 2.4, r, .27, dual=x < 0, rim=st(0xd9d9d6, .4, .3), holes=6)
    if m.L == 0: floor(m, l / 2 - .3, -l / 2 + .1, 2.36, .92); cabin(m, l / 2 - 1.1, .6, 1.2); rows(m, l / 2 - 2.6, -l / 2 + .5, .92, .74, st(0x34507a, .85), h=.74); [m.add(box((l / 2 - 1.15, -1.02 + .22 * i, .62 + .15 * i), (.86, .24, .04)), YELLOW if i else FLOOR) for i in (0, 1)]


def bus_staff(m):
    l, h = 6.99, 2.635; sh = bus_shell(l, 2.08, h - .03, rake=.62, r=.18, lean=.22, tuck=.07, sill=.34, tip=.06); b = Body(m, sh, PAINT); zb, zt = 1.22, 2.02; r = .385; wheels = (2.28, -1.70)
    b.wall(rect(-99, 0, 99, .44), PLASTIC, 1); b.wall(rect(-l / 2 + .3, zb - .05, 99, zt + .05), BLACK); b.wall(rect(-99, .98, 99, 1.02), st(0x9aa0a4, .3, .4), 1); arches(b, m, wheels, r, 1.02, .5)
    windows(b, 'lr', list(np.linspace(-l / 2 + .4, l / 2 - 1.75, 5)), zb, zt); b.wall(poly((l / 2 - 1.68, zb), (l / 2 - .52, zb), (l / 2 - .86, zt), (l / 2 - 1.68, zt)), GLASS, 1); b.add('r', line((l / 2 - 2.7, .42), (l / 2 - 1.85, .42), (l / 2 - 1.85, zb - .05), (l / 2 - 2.7, zb - .05), (l / 2 - 2.7, .42)), PLASTIC, 0); b.add('l', line((l / 2 - 1.62, .5), (l / 2 - 1.62, zb - .05)), PLASTIC, 0)
    b.add('f', rr(-.96, zb - .06, .96, zt + .18, .1), BLACK); b.add('f', rr(-.92, zb, .92, zt + .12, .1), GLASS, 2); head(b, .68, .80, .36, .19); b.add('f', rr(-.42, .72, .42, .90, .04), BLACK, 1); b.add('f', rect(-9, 0, 9, .42), PLASTIC, 1); b.add('b', rr(-.8, zb + .02, .8, zt, .08), DARKGLASS, 1); tails(b, .86, .98, .13, .5); b.add('b', rect(-9, 0, 9, .46), PLASTIC, 1); b.add('b', rect(-.007, .6, .007, zt), PLASTIC, 0)
    b.build((TRIM, .5)); plate(m, sh.front(.2, .5) + .015, .54, 1); plate(m, -l / 2 - .012, .66, -1); wipers(m, sh, zb - .02, .4); lampbar(m, -.6, 0, h - .05, 1.2, AC, 1.3, .05); [mirror(m, l / 2 - .5, e * 1.0, 1.42, .3, .17) for e in (1, -1)]
    for x in wheels: axle(m, x, 1.98, r, .2, dual=x < 0, rim=st(0xc9cccd, .35, .5), holes=6)
    if m.L == 0: floor(m, l / 2 - .5, -l / 2 + .1, 1.9, .56); cabin(m, l / 2 - 1.55, .5, .86); rows(m, l / 2 - 2.5, -l / 2 + .45, .58, .76, st(0x5b5f66, .85), .56, .74)


def bus_coach(m):
    m.round = 18; l, h = 12.3, 3.75; sh = bus_shell(l, 2.55, h - .06, rake=.55, r=.24, lean=.3, tuck=.06); b = Body(m, sh, PAINT); zb, zt = 1.78, 2.95; r = .5; wheels = (3.35, -2.35, -3.65); STR = st(0xc99a3d, .3, .4)
    b.wall(rect(-99, 0, 99, .5), PLASTIC, 1); b.wall(rect(-l / 2 + .4, zb - .07, 99, zt + .10), BLACK); b.wall(poly((-99, .98), (1.0, .98), (4.4, 1.71), (4.0, 1.71), (.8, 1.12), (-99, 1.12)), STR, 1); b.wall(poly((-99, 1.2), (.6, 1.2), (3.4, 1.71), (3.0, 1.71), (.5, 1.30), (-99, 1.30)), st(0x8c8f94, .3, .4), 0); arches(b, m, wheels, r, 1.27)
    windows(b, 'lr', list(np.linspace(-l / 2 + .55, l / 2 - 2.1, 7)), zb, zt, .02, style=DARKGLASS); b.add('l', rr(l / 2 - 2.0, zb - .28, l / 2 - .78, zt - .45, .06), GLASS, 1); door(b, 'r', l / 2 - 1.42, .98, .42, zt - .5, BLACK, 1)
    for x in (-1.6, -.3, 1.0): b.wall(line((x, .52), (x + 1.24, .52), (x + 1.24, .97), (x, .97), (x, .52)), PLASTIC, 0) # luggage doors
    b.add('f', rr(-1.19, .98, 1.19, zt + .30, .14), BLACK); b.add('f', rr(-1.13, 1.05, 1.13, zt + .02, .12), GLASS, 2); b.add('f', rr(-.7, zt + .06, .7, zt + .24, .03), BOARD, 1); head(b, .86, .72, .44, .17); b.add('f', rr(-.6, .38, .6, .62, .04), BLACK, 1); b.add('b', rr(-1.0, zb + .1, 1.0, zt, .1), DARKGLASS, 1); b.add('b', rect(-.8, .7, .8, 1.3), BLACK, 1); tails(b, 1.08, 1.35, .15, .8); grille(b, m, .76, .75, 6)
    b.build((TRIM, 1.0)); b.text('f', 'TOURIST', .11, -.32, zt + .10, AMBER); b.text('f', 'سياحة', .11, .4, zt + .10, AMBER); b.text('b', 'TOUR', .16, 0, 1.5, STR); plate(m, sh.front(.2, .44) + .015, .50, 1); plate(m, -l / 2 - .012, .52, -1); wipers(m, sh, 1.02, .55); lampbar(m, -1.0, 0, h - .08, 1.7, AC, 3.0, .08)
    for e in (1, -1): # horn mirrors
        if m.L < 2: m.add(tube([(l / 2 - .55, e * 1.0, zt + .1), (l / 2 - .05, e * 1.2, zt + .05), (l / 2, e * 1.27, zt - .35)], [.045, .04, .035], 5), PLASTIC, angle=80, solid=False); m.add(box((l / 2 - .02, e * 1.27, zt - .55), (.10, .2, .46)), PLASTIC, bevel=.03 if m.L == 0 else 0)
    for x in wheels: axle(m, x, 2.46, r, .28, dual=x == wheels[1], rim=CHROME)
    if m.L == 0: floor(m, l / 2 - .6, -l / 2 + .1, 2.4, 1.25); cabin(m, l / 2 - 1.5, .62, 1.05); rows(m, l / 2 - 2.6, -l / 2 + .5, 1.25, .86, st(0x6b2a30, .85), h=.8)


ALL = dict(bus_city=bus_city, bus_artic=bus_artic, bus_artic_rear=lambda m: bus_artic(m, True), bus_double=bus_double, bus_feeder=bus_feeder, bus_school=bus_school, bus_staff=bus_staff, bus_coach=bus_coach, bus_open=bus_open)
