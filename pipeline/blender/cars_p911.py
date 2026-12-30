"""Porsche 911 Carrera, 992. Sizes: 4519 x 1852 x 1298 mm, wheelbase 2450 mm (docs/VEHICLES.md)."""
from cars_suv import *

CI = soft([(-.40, .160), (.40, .160), (.40, .335), (-.40, .335)], .02); CO = soft([(.440, .160), (.800, .165), (.872, .270), (.866, .392), (.455, .368)], .025)
LZ, LY = .678, .604 # middle of the head lamp: tall and round, upright in the wing
ROUND = Polygon([(LZ + .114 * math.cos(t) - .006 * math.sin(t), LY + .126 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 36, endpoint=False)])


LX, LH = [-1.95, -1.72, -1.40, -1.10, -.75, -.45, -.20, .05, .17, .45], [.862, .952, 1.078, 1.160, 1.239, 1.281, 1.296, 1.280, 1.252, 1.180]


def line(x): # the roof of the car in one curve, from the screen over the driver to the engine lid
    X = np.linspace(-1.95, .45, 481); Y = np.interp(X, LX, LH); k = np.ones(31) / 31
    return np.interp(x, X, np.convolve(np.pad(Y, 15, mode='edge'), k, 'valid'))


RISE = lambda x: .010 + .078 * ease((-.30 - x) / 1.00) - .085 * ease((-1.55 - x) / .65) - .100 * ease((x - 1.22) / .88)


def top(x): # middle of the roof; behind it the height stays, the rear window falls
    return float(line(max(x, -.79)))


def rear(t): # where the rear window reaches the share t of the height
    X = np.linspace(-.79, -1.74, 200); y0 = np.array([.833 + RISE(x) for x in X]); T = (line(X) - y0) / (line(-.79) - y0)
    return float(np.interp(t, T[::-1], X[::-1]))


def face(c):
    slats(c, CI, 2); slats(c, CO, 4); lip(c, .150, .78); c.sy('head', strip(c.BS, [c.fr(z, .362 + .055 * (z - .5)) for z in np.linspace(.530, .835, 9)], -.012, rbar(.013, .010, .003), deg=60), LED)


def haunch(c, x1): # coupes: paint from behind the side window to the rear window, over the step between glasshouse and wing
    if c.q > 3: return
    B, G, s = c.B, c.G, c.s; ub = Prof(*s.side).len - .012; vF, vR = B.row(2, .5), B.row(3, .5); rows = []
    for x in np.linspace(s.beltend + .02, x1, (26, 9, 6, 4)[c.q]):
        a, n = G.at(.03, G.find(.03, 0, x, G.row(1, 0), c.gR)); u = ub - .004; b, m = B.at(u, B.find(u, 0, x, vF, vR)); d = np.linalg.norm(b - a); h = lambda w: a * (1 - 3 * w * w + 2 * w ** 3) + b * (3 * w * w - 2 * w ** 3) + A([0, -.55, .55]) * d * w * (1 - w) ** 2 - A([0, -.45, .70]) * d * w * w * (1 - w)
        rows.append([a + A([0, .004, -.002]), *[h(w) for w in ((.0, .2, .4, .6, .8, 1.) if c.q < 2 else (0., .5, 1.))], b + A([0, -.012, -.003])])
    m = loft(rows, closed=False, deg=75); c.sy('paint', m if m.N[:, 1].sum() > 0 else m.flip(), PAINT)


def back(c): # lamp band across the tail, grille of upright bars in the engine lid
    c.sy('trim', Cut(c.B, mapped(rect(.0, .762, .50, .802), c.rear), .0015).mesh, GLOSS); c.sy('tail', strip(c.B, [c.rear(z, .791) for z in np.linspace(.002, .50, 9)], .002, rbar(.009, .006, .002), deg=60), REDL); diffuser(c, [(-.84, .222), (.84, .222), (.885, .335), (.82, .412), (-.82, .412), (-.885, .335)], tone=BLK); inlay(c, c.RS, mapped(soft([(.66, .372), (.83, .368), (.815, .394), (.67, .396)], .006), c.rf), .009, .002, st(0x8a0a0c, .12))
    D = c.D; haunch(c, -1.72)
    if c.q < 3: u0, u1 = (c.tp.at(0, x, c.tp.key[2]) for x in (-2.02, -1.74)); g = soft([(u0, -.01, 0), (u0, D.find(u0, 2, .40)), (u1, D.find(u1, 2, .34)), (u1, -.01, 0)], .02); c.sy('trim', Cut(D, g, .0015).mesh, DARK); [c.sy('trim', strip(D, [(u, D.find(u, 2, .035 + i * .052)) for u in np.linspace(u0 + .02, u1 - .02, 5)], .003, rbar(.012, .010, .003), deg=60), GLOSS) for i in range(7)]
    tip(c, c.Rb(.545, .28)[0] - .016, .272, .545, .172, .098, .049)


def tails(c):
    a, b, c_, d = c.tl.bounds; m = (a + c_) / 2; vs = lambda m0, m1, k=8: np.linspace(b + (d - b) * m0, b + (d - b) * m1, k); S = lambda n, f, P, w, sty: c.sy(n, strip(c.B, [(a + (c_ - a) * f, v) for v in P], -.010, rbar(w, .010, .003), deg=50), sty)
    S('tail', .72, vs(.04, .97, 12), .012, REDL); S('brake', .46, vs(.46, .92), .012, REDL); S('right', .46, vs(.10, .40), .012, AMB); S('reverse', .24, vs(.62, .92), .010, CLR)


def tail_lamp(c): r, s_ = c.rear, c.side; return Polygon([r(.495, .758), r(.495, .806), r(.78, .812), s_(-1.86, .822), s_(-1.84, .804), s_(-1.95, .756), r(.80, .718), r(.62, .718)]).buffer(-.006).buffer(.006)


CAR = dict(id='p911', coupe=True, xf=1.2645, xr=-1.1855, wr=.345, arch=.374, ap=2.05, foot=.22, doors=(.760, -.520, -.520), width=.872, swell=.052, lip=.9205, lipw=.010, fall=.14, housing=.78, under=(.19, 1.35), cards=.36, step=None, sill=.225, sillsty=PAINT, gate=.60, apron=.500, apronR=.520, handle=.760,
    side=[(.075, .145), (.022, .185, .03), (.004, .38, 1.0), (.004, .600, .50), (.018, .690, .20), (.048, .775, .12), (.110, .835)], nose=((.15, .10), (.28, .015), (.40, 0), (.50, .010), (.60, .036), (.70, .078), (.74, .108), (.77, .148), (.80, .198), (.835, .270)), tail=((.15, .14), (.28, .03), (.42, 0), (.60, .008), (.72, .034), (.835, .098)),
    plan=dict(nose=(2.247, .40, 2.172), front=(1.921, .66), rear=(-1.920, .60), tail=-2.222, crown=.006, bow=.030), rise=RISE,
    house=dict(top=top, screen=lambda t: .925 - .710 * t + .05 * t * (1 - t), side=lambda t: .725 - .225 * t + .075 * t * (1 - t), dome=(.072, .50), wrap=.120, rear=rear, quarter=(-1.130, .420), taper=.115, belly=.026, bow=(-1.150, -.560, 2.0), apillar=.026, edge=.058, corner=.30, round=.060, panes=(.090, .885), back=(.040, .95, .600, .480)),
    boot=dict(mid=[(-2.135, .800), (-2.150, .824, .010), (-1.98, .864, 1.5), (-1.690, .950)], half=.7605, lines=[(0, 0, 0, 1), (.38, -.004, .25, 1), (.56, -.020, .30, 1)]),
    roof=[(.165, 1.196), (.080, 1.210, .16), (-.38, 1.226, 1.4), (-.62, 1.222, 1.2), (-.790, 1.197)], niche=(), valley=lambda x, y, z: -.085 * (1 - ease((z - .28) / .46)) * ease((y - .50) / .25) * ease((x - .85) / .75), roofw=.50,
    bonnet=dict(mid=[(1.966, .652), (1.90, .681, .5), (1.80, .716, .8), (1.66, .752, 1.), (1.45, .790, 1.5), (.905, .888)], crest=((.30, 0), (.50, .16), (.68, .80), (.72, .97)), half=.7605, seam=(.46, .66), lines=[(0, 0), (.24, -.003, .40, 1), (.50, -.006, .30, 1), (.68, 0, .16, 1)]),
    lamp=ROUND, drl=[([(LZ + dz, LY + dy) for dz, dy in ((s * .054 - .019, t * .046), (s * .054 + .019, t * .046))], .014, False) for s in (-1, 1) for t in (-1, 1)], eyes=[(LZ, LY, .038)], blink=[([(LZ + .100 * math.cos(t), LY + .114 * math.sin(t)) for t in np.linspace(-.3, 1.2, 7)], .008)], grille=None,
    taillamp=tail_lamp, taillight=tails, openings=[CI, CO], bumper=dict(side=[(.090, .135), (.030, .155, .02), (.004, .26, .20), (0, .37, .10), (.022, .470, .08), (.060, .510)], plan=(2.2595, .40, 1.870, .64, 1.480), width=.9135, bow=.060), bumperR=dict(side=[(.09, .17), (.030, .20, .02), (.004, .32, .10), (0, .440, .05), (.045, .525)], plan=(2.2595, .46, 1.930, .62, 1.395), width=.9135, bow=.050),
    plates=((2.2700, .300), (-2.2740, .322)), face=face, back=back, belt=GLOSS, beltend=-1.10, frame=GLOSS, mirror=(.480, .945, .890), mirrorfoot=(.500, .860, .730), fin=None, eye=(-.26, 1.060, -.35),
    cabin=dict(dash=.33, top=.875, screen=.64, floor=.175, floor_x=(.72, -1.25), seats=(-.36, -.90), hip=.400, rearback=.36, rearhip=.50, zs=.35, w=.62, leather=st(0x1b1c1f, .55), second=st(0x232326, .6), trim=st(0x8a8f93, .3, .8)))
