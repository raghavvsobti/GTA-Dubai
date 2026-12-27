"""Porsche 911 Carrera, 992. Sizes: 4519 x 1852 x 1298 mm, wheelbase 2450 mm (docs/VEHICLES.md)."""
from cars_suv import *

CI = soft([(-.42, .185), (.42, .185), (.40, .265), (-.40, .265)], .02); CO = soft([(.500, .190), (.800, .225), (.815, .345), (.540, .325)], .02)
ROUND = Polygon([(.640 + .108 * math.cos(t) + .010 * math.sin(t), .606 + .106 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 36, endpoint=False)])


def line(x): # the roof of the car in one curve, from the screen over the driver to the engine lid
    X = np.linspace(-1.95, .30, 451); Y = np.interp(X, [-1.95, -1.72, -1.40, -1.10, -.75, -.45, -.28, -.08, .04, .30], [.925, .968, 1.095, 1.195, 1.275, 1.298, 1.291, 1.262, 1.236, 1.190]); k = np.ones(31) / 31
    return np.interp(x, X, np.convolve(np.pad(Y, 15, mode='edge'), k, 'valid'))


ROOF = (-.790, -.620, -.380, -.080, -.010); CROWN = (.001, .026, .030, .014, 0.)
RISE = lambda x: .010 + .078 * ease((-.30 - x) / 1.00) - .050 * ease((-1.55 - x) / .65) - .125 * ease((x - 1.45) / .60)


def top(x): # upper edge of the glasshouse: the line less the crown of the roof panel; behind the roof it stays, the rear window falls
    return float(line(max(x, -.79)) - np.interp(max(x, -.79), ROOF, CROWN) + .004)


def rear(t): # where the rear window reaches the share t of the height
    X = np.linspace(-.79, -1.74, 200); y0 = np.array([.833 + RISE(x) for x in X]); T = (line(X) - y0) / (line(-.79) - y0)
    return float(np.interp(t, T[::-1], X[::-1]))


def face(c):
    slats(c, CI, 3); slats(c, CO, 3); lip(c, .165, .76); c.sy('head', strip(c.BS, [c.fr(z, .385 + .03 * (z - .5)) for z in np.linspace(.520, .800, 8)], .000, rbar(.024, .010, .003), deg=60), LED)


def haunch(c, x1): # coupes: paint from behind the side window to the rear window, over the step between glasshouse and wing
    if c.q > 3: return
    B, G, s = c.B, c.G, c.s; ub = Prof(*s.side).len - .012; vF, vR = B.row(2, .5), B.row(3, .5); rows = []
    for x in np.linspace(s.beltend + .02, x1, (14, 9, 6, 4)[c.q]):
        a = G.at(.03, G.find(.03, 0, x, G.row(1, 0), c.gR))[0]; u = ub - .004; b = B.at(u, B.find(u, 0, x, vF, vR))[0]; rows.append([a + A([0, .001, -.002]), a * .5 + b * .5 + A([0, .004, 0]), b + A([0, -.012, -.003])])
    m = loft(rows, closed=False, deg=60); c.sy('paint', m if m.N[:, 1].sum() > 0 else m.flip(), PAINT)


def back(c): # lamp band across the tail, grille of upright bars in the engine lid
    c.sy('trim', Cut(c.B, mapped(rect(.0, .776, .50, .838), c.rear), .0015).mesh, GLOSS); c.sy('tail', strip(c.B, [c.rear(z, .807) for z in np.linspace(.002, .50, 9)], .002, rbar(.014, .006, .002), deg=60), REDL); diffuser(c, [(-.80, .18), (.80, .18), (.70, .345), (-.70, .345)], fins=4)
    D = c.D; haunch(c, -1.72)
    if c.q < 3: u0, u1 = (c.tp.at(0, x, c.tp.key[2]) for x in (-2.02, -1.74)); g = soft([(u0, -.01, 0), (u0, D.find(u0, 2, .40)), (u1, D.find(u1, 2, .34)), (u1, -.01, 0)], .02); c.sy('trim', Cut(D, g, .0015).mesh, DARK); [c.sy('trim', strip(D, [(u, D.find(u, 2, .035 + i * .052)) for u in np.linspace(u0 + .02, u1 - .02, 5)], .003, rbar(.012, .010, .003), deg=60), GLOSS) for i in range(7)]
    if c.q < 3:
        for z in (.33, .45): c.sy('trim', lathe([(.040, 0), (.043, -.05), (.048, -.052), (.049, -.046), (.049, .03)], 20 if c.fine else 10, axis=0, at=(c.Rb(z, .262)[0] + .042, .262, z)), CHROME)


def tails(c):
    a, b, c_, d = c.tl.bounds; m = (a + c_) / 2; vs = lambda m0, m1, k=8: np.linspace(b + (d - b) * m0, b + (d - b) * m1, k); S = lambda n, f, P, w, sty: c.sy(n, strip(c.B, [(a + (c_ - a) * f, v) for v in P], -.010, rbar(w, .010, .003), deg=50), sty)
    S('tail', .72, vs(.04, .97, 12), .012, REDL); S('brake', .46, vs(.46, .92), .012, REDL); S('right', .46, vs(.10, .40), .012, AMB); S('reverse', .24, vs(.62, .92), .010, CLR)


def tail_lamp(c): r, s_ = c.rear, c.side; return Polygon([r(.495, .770), r(.495, .842), r(.78, .852), s_(-1.86, .862), s_(-1.84, .835), s_(-1.96, .800), r(.80, .775)]).buffer(-.006).buffer(.006)


CAR = dict(id='p911', coupe=True, xf=1.2645, xr=-1.1855, wr=.345, arch=.374, ap=2.05, foot=.22, doors=(.660, -.600, -.600), width=.872, swell=.052, lip=.9205, lipw=.010, fall=.14, housing=.78, under=(.19, 1.35), cards=.36, step=None, sill=.225, sillsty=PAINT, gate=.60, apron=.500, apronR=.520, handle=.760,
    side=[(.075, .145), (.022, .185, .03), (.004, .38, 1.0), (.004, .600, .50), (.026, .720, .20), (.110, .835)], nose=((.15, .10), (.28, .015), (.40, 0), (.50, .020), (.60, .075), (.70, .165), (.835, .33)), tail=((.15, .14), (.28, .03), (.42, 0), (.60, .008), (.72, .030), (.835, .072)),
    plan=dict(nose=(2.236, .40, 2.165), front=(1.900, .66), rear=(-1.920, .60), tail=-2.196, crown=.006, bow=.030), rise=RISE,
    house=dict(top=top, screen=lambda t: .700 - .660 * t - .05 * t * (1 - t), side=lambda t: .735 - .195 * t + .080 * t * (1 - t), rear=rear, quarter=(-1.130, .420), corner=.24, round=.040, panes=(.090, .885), back=(.10, .93, .50, .42)),
    boot=dict(mid=[(-2.150, .872), (-2.160, .902, .010), (-1.98, .938, 1.5), (-1.690, .972)], half=.7605, lines=[(0, 0, 0, 1), (.38, -.004, .25, 1), (.56, -.020, .30, 1)]),
    roof=[(-.010, 1.196), (-.080, 1.210, .16), (-.38, 1.226, 1.4), (-.62, 1.222, 1.2), (-.790, 1.197)], roofw=.50,
    bonnet=dict(mid=[(1.925, .704), (1.60, .778, 2.2), (.690, .908)], half=.7605, seam=(.46, .66), lines=[(0, 0), (.24, -.006, .30, 1), (.50, -.018, .16, -1), (.68, .004, .10, 1)]),
    lamp=ROUND, drl=[([(.640 + dz, .606 + dy) for dz, dy in ((s * .050 - .020, t * .040), (s * .050 + .020, t * .040))], .014, False) for s in (-1, 1) for t in (-1, 1)], eyes=[(.640, .606, .036)], blink=[([(.640 + .090 * math.cos(t), .606 + .088 * math.sin(t)) for t in np.linspace(-.3, 1.2, 7)], .008)], grille=None,
    taillamp=tail_lamp, taillight=tails, openings=[CI, CO], bumper=dict(side=[(.090, .135), (.030, .155, .02), (.004, .26, .20), (0, .37, .10), (.022, .470, .08), (.060, .510)], plan=(2.2595, .40, 1.870, .64, 1.480), width=.9135, bow=.060), bumperR=dict(side=[(.09, .17), (.030, .20, .02), (.004, .32, .10), (0, .440, .05), (.045, .525)], plan=(2.2595, .46, 1.930, .62, 1.395), width=.9135, bow=.050),
    plates=((2.2640, .330), (-2.2650, .430)), face=face, back=back, belt=CHROME, beltend=-1.10, frame=CHROME, mirror=(.480, .945, .890), mirrorfoot=(.500, .860, .730), fin=None, eye=(-.26, 1.03, -.35),
    cabin=dict(dash=.33, top=.875, screen=.64, floor=.175, floor_x=(.72, -1.25), seats=(-.36, -.90), hip=.400, rearback=.36, rearhip=.50, zs=.35, w=.62, leather=st(0x1b1c1f, .55), second=st(0x232326, .6), trim=st(0x8a8f93, .3, .8)))
