"""Tesla Model Y. Sizes: 4751 x 1921 x 1624 mm, wheelbase 2890 mm (docs/VEHICLES.md)."""
from cars_suv import *

CI = soft([(-.60, .235), (.60, .235), (.66, .320), (-.66, .335)], .025); FI = soft([(.770, .330), (.880, .385), (.900, .490), (.820, .460)], .018); GLASS = st(0x08090b, .05)


def face(c): # closed nose: only the joint of the bonnet, the lamps and the low intake
    slats(c, CI, 4); slats(c, FI, 0); lip(c, .215, .66)


def back(c):
    diffuser(c, [(-.76, .25), (.76, .25), (.64, .430), (-.64, .430)], sty=PLAS, fins=3); c.sy('trim', strip(c.RS, [c.rf(z, .520) for z in np.linspace(.68, .84, 5)], .0015, rbar(.024, .006, .002), deg=60), st(0x7a0709, .15))
    c.sy('paint', strip(c.B, [(c.yu(-2.3, 1.150), v) for v in np.linspace(c.rear(.74, 1.1)[1], c.mid, 13)], .006, rbar(.030, .046, .010, 3), deg=60), PAINT) # small lip on the lid


def tails(c):
    r, s_ = c.rear, c.side; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), deg=60, **k), sty)
    S('tail', [r(z, y) for z, y in ((.56, 1.006), (.68, .996), (.76, .970))] + [s_(x, y) for x, y in ((-2.12, .955), (-2.02, .975), (-1.96, .995))], .012, REDL); S('tail', [r(.72, .900), r(.80, .880)] + [s_(x, y) for x, y in ((-2.12, .880), (-2.05, .910))], .012, REDL); S('brake', [r(z, y) for z, y in ((.62, .975), (.71, .955), (.77, .935))], .015, REDL); S('right', [s_(x, y) for x, y in ((-2.14, .918), (-2.08, .930), (-2.03, .945))], .012, AMB); S('reverse', [r(z, y) for z, y in ((.68, .935), (.74, .918), (.79, .905))], .012, CLR)


def tail_lamp(c):
    r, s_ = c.rear, c.side; return Polygon([r(.51, 1.000), r(.51, 1.026), r(.76, 1.012), s_(-1.88, 1.040), s_(-1.90, 1.005), s_(-2.05, .865), r(.80, .850), r(.68, .880), r(.60, .960)]).buffer(-.010).buffer(.010)


CAR = dict(id='modely', follow=True, rooftint=GLASS, xf=1.5155, xr=-1.3745, wr=.356, arch=.394, ap=2.05, foot=.30, doors=(.990, -.120, -1.165), width=.937, swell=.022, lip=.9545, lipw=.020, fall=.05, housing=.82, under=(.23, 1.42), cards=.46, step=None, cladding=PLAS, sill=.325, sillsty=PLAS, gate=.70, apron=.560, apronR=.660, handle=.880,
    side=[(.076, .205), (.018, .255, .03), (.004, .46, 1.2), (.004, .72, .8), (.028, .870, .30), (.105, .985)], nose=((.20, .10), (.36, .015), (.50, 0), (.64, .012), (.75, .045), (.85, .105), (.985, .22)), tail=((.20, .13), (.38, .03), (.56, 0), (.78, .008), (.92, .026), (.985, .036)),
    plan=dict(nose=(2.364, .42, 2.319), front=(1.954, .64), rear=(-2.124, .46), tail=-2.342, crown=.016, bow=.012), rise=lambda x: .006 + (1.0 - x) * .030 + .060 * ease((-.90 - x) / 1.10) - .092 * ease((x - 1.0) / 1.25),
    house=dict(top=lambda x: 1.542 - .070 * ((x + .20) / 1.05) ** 2, screen=lambda t: 1.180 - 1.000 * t - .05 * t * (1 - t), side=lambda t: .838 - .215 * t + .080 * t * (1 - t), rear=lambda t: -2.150 + .800 * t - .02 * t * (1 - t), quarter=(-1.820, .620), corner=.24, round=.030, panes=(.080, .885), back=(.12, .93, .62, .52)), belt=GLOSS, frame=GLOSS, beltend=-1.86,
    roof=[(.165, 1.518), (.090, 1.560, .18), (-.32, 1.622, 1.9), (-.90, 1.592, 1.7), (-1.360, 1.470)], roofw=.60,
    bonnet=dict(mid=[(2.278, .790), (2.222, .850, .11), (1.70, .990, 2.0), (1.130, 1.062)], half=.8225, sweep=1.5, lines=[(0, -.002), (.26, -.002, .30, 1), (.50, .004, .12, 1), (.66, .000, .20, 1)]),
    lamp=soft([(.560, .660), (.70, .640), (.82, .665), (.905, .815), (.84, .800), (.70, .728)], .012), drl=[([(.585, .672), (.70, .706), (.80, .766), (.878, .802)], .010, False)], eyes=[(.715, .676, .020), (.785, .702, .020)], blink=[([(z, .690 + .9 * (z - .80)) for z in np.linspace(.815, .872, 4)], .007)], grille=None,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI], bumper=dict(flush=2.04, side=[(.100, .185), (.034, .210, .02), (.004, .32, .20), (.004, .48, .10), (.022, .568, .010), (.038, .581)], plan=(2.3710, .42, 1.954, .64, 1.710), width=.9370, bow=.045), bumperR=dict(flush=2.24, side=[(.09, .24), (.030, .27, .02), (.004, .39, .10), (0, .625, .02), (.012, .652, .006), (.030, .660)], plan=(2.3750, .50, 2.170, .46, 1.570), width=.9370, bow=.048),
    plates=((2.3800, .400), (-2.3520, .775)), face=face, back=back, mirror=(.880, 1.115, .990), mirrorfoot=(.870, 1.010, .840), fin=None, eye=(0, 1.30, -.38),
    cabin=dict(dash=.62, top=.985, screen=1.00, floor=.310, floor_x=(1.05, -1.95), seats=(-.08, -.90), hip=.66, zs=.38, w=.72, leather=st(0x222326, .6), second=st(0x222326, .6), trim=st(0x7a5a3a, .4)))
