"""Ford F-150 crew cab, fourteenth generation of 2021. Sizes: 5885 x 2030 x 1961 mm, wheelbase 3693 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.610, .805), (.610, .805), (.640, .840), (.640, 1.120), (.610, 1.145), (-.610, 1.145), (-.640, 1.120), (-.640, .840)], .02); CI = soft([(-.58, .420), (.58, .420), (.62, .535), (-.62, .535)], .02); FI = soft([(.780, .470), (.935, .480), (.935, .640), (.800, .640)], .02); STEEL = st(0xc6c9cc, .16, 1.)


def face(c):
    ladder(c, GR, [], h=.02, fw=.9); F, S = c.F, lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    for y in (.910, 1.035): c.q < 4 and c.ad('trim', sweep([F(z, y, -.004) for z in np.linspace(-.632, .632, 13)], [(-.034, -.03), (-.034, .004), (-.024, .014), (.024, .014), (.034, .004), (.034, -.03)], (1, 0, 0), deg=40), CHROME)
    slats(c, CI, 3); S('head', [c.fr(z, .560) for z in np.linspace(.820, .915, 5)], -.012, .034, .008, LED); lip(c, .400, .80, BLK)


def back(c):
    c.sy('trim', Cut(c.B, mapped(rect(.0, 1.010, .735, 1.120), c.rear), .003).mesh, SATIN); c.sy('trim', Cut(c.RS, mapped(half(rect(-.80, .640, .80, .735)), c.rf), .003).mesh, BLK); c.ad('trim', rbox(.02, .035, .16, .006, (-2.880, 1.175, 0)), BLK); c.ad('brake', rbox(.012, .020, .30, .004, (-.830, 1.862, 0)), REDL)


def tails(c):
    a, b, c_, d = c.tl.bounds; U = lambda f0, f1, k=9: np.linspace(a + (c_ - a) * f0, a + (c_ - a) * f1, k); S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty); v = lambda f: b + (d - b) * f
    S('tail', [(u, v(.84)) for u in U(.06, .94, 13)] + [(U(.94, .94, 2)[0], v(f)) for f in (.6, .3)] + [(u, v(.14)) for u in U(.94, .06, 13)], .016, REDL, closed=True, deg=50); S('brake', [(u, v(.49)) for u in U(.62, .84)], .050, REDL); S('right', [(u, v(.49)) for u in U(.40, .56)], .050, AMB); S('reverse', [(u, v(.49)) for u in U(.16, .33)], .050, CLR)


CAR = dict(id='f150', xf=1.9775, xr=-1.7155, wr=.405, arch=.468, ap=2.5, doors=(1.170, .045, -.800), width=.966, swell=.024, lip=1.0100, lipw=.024, fall=.09, housing=.88, sill=.500, gate=.810, apron=.775, apronR=.765, step=.415, handle=1.070, cards=.58,
    side=[(.055, .395), (.010, .445, .02), (.002, .70, 1.6), (.008, 1.050, .20), (.024, 1.120, .10), (.070, 1.200)], nose=((.40, .05), (.72, .008), (.85, 0), (1.04, .012), (1.12, .030), (1.165, .062), (1.200, .11)), tail=((.40, .05), (.75, .008), (.95, 0), (1.200, .004)),
    plan=dict(nose=(2.885, .58, 2.868), front=(2.740, .20), rear=(-2.800, .08), tail=-2.862, crown=.006, bow=.002), rise=lambda x: .004 + .022 * ease((.6 - x) / 1.0),
    house=dict(top=lambda x: 1.868 - .012 * ((x + .08) / .85) ** 2, screen=lambda t: 1.345 - .850 * t - .05 * t * (1 - t), side=lambda t: .872 - .140 * t + .060 * t * (1 - t), rear=lambda t: -.905 + .080 * t - .02 * t * (1 - t), quarter=(-1., 0), corner=.12, panes=(.070, .905), back=(.14, .86, .62, .60)), belt=CHROME, beltend=-.81,
    under=(.42, 1.10), bed=dict(x0=-.955, x1=-2.780, w=.790, floor=.740),
    roof=[(.485, 1.852), (.410, 1.904, .13), (.10, 1.944, 1.8), (-.40, 1.942, 1.6), (-.790, 1.878)], roofw=.72,
    bonnet=dict(mid=[(2.835, 1.160), (2.795, 1.232, .060), (2.25, 1.280, 2.8), (1.310, 1.306)], half=.8765, sweep=.90, lines=[(0, .000), (.30, .002, .12, 1), (.40, .018, .05, 1), (.62, .010, .14, 1)]),
    lamp=soft([(.680, .840), (.92, .838), (.958, .860), (.962, 1.100), (.92, 1.122), (.680, 1.122)], .016), drl=[([(.905, 1.092), (.706, 1.092), (.704, .870), (.905, .868)], .020, True)], eyes=[(.790, 1.028, .034), (.790, .935, .034)], blink=[([(.925, y) for y in np.linspace(.900, 1.065, 5)], .014)], grille=GR,
    taillamp=lamp_box(.835, .830, 1.165, -2.690, .0), taillight=tails, openings=[CI, FI], bumper=dict(side=[(.10, .360), (.040, .385, .02), (.004, .50, .10), (0, .710, .06), (.020, .762, .03), (.066, .782)], plan=(2.9425, .60, 2.760, .20, 2.200), width=1.0050, bow=.020, sty=STEEL), bumperR=dict(side=[(.08, .49), (.020, .51, .02), (0, .58, .10), (0, .725, .02), (.050, .750)], plan=(2.9425, .66, 2.880, .10, 1.940), width=1.0000, bow=.010, sty=STEEL),
    plates=((2.9475, .620), (-2.9490, .625)), face=face, back=back, mirror=(1.020, 1.345, 1.085), mirrorfoot=(1.040, 1.236, .885), fin=None, eye=(.22, 1.56, -.45),
    cabin=dict(dash=.88, top=1.240, screen=1.29, floor=.54, floor_x=(1.20, -.90), seats=(.12, -.52), hip=.93, rearhip=.96, zs=.45, w=.79, leather=st(0x3a3632, .6), second=st(0x4a4038, .6), trim=st(0x2c2c2e, .25)))
