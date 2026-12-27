"""Toyota Fortuner, second generation with the face of 2021. Sizes: 4795 x 1855 x 1835 mm, wheelbase 2745 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.395, .800), (.395, .800), (.425, .905), (-.425, .915)], .015); CI = soft([(-.52, .430), (.52, .430), (.60, .540), (.46, .680), (-.46, .680), (-.60, .540)], .03); FI = soft([(.690, .500), (.845, .540), (.862, .695), (.770, .685)], .02)


def face(c):
    ladder(c, GR, [.835, .868], h=.014, frame=None, mesh=False, col=SATIN); slats(c, CI, 5); F = c.F; S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .004, 3), deg=60), sty)
    if c.q < 4: c.ad('trim', sweep([F(z, .776 + .012 * max(0, abs(z) - .25), .001) for z in np.linspace(-.43, .43, 17)], [(-.018, -.012), (-.018, .006), (-.010, .016), (.010, .016), (.018, .006), (.017, -.012)], (1, 0, 0), deg=40), CHROME)
    S('trim', [c.fr(z, y) for z, y in LineString([(.480, .700), (.640, .555), (.660, .470), (.835, .505)]).segmentize(.04).coords], .003, .026, .016, CHROME); S('head', [c.fr(z, .590 + .10 * (z - .75)) for z in np.linspace(.735, .835, 5)], -.012, .026, .008, LED); blade(c, .385, .46)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.30, 1.070), v) for v in np.linspace(c.rear(.52, 1.06)[1], c.mid, 9)], .004, rbar(.044, .014, .005, 3), deg=60), CHROME); blade(c, .440, .46, rear=True); c.sy('trim', strip(c.RS, [c.rf(z, .62) for z in np.linspace(.62, .78, 5)], .0015, rbar(.032, .006, .002), deg=60), st(0x7a0709, .15))


def tail_lamp(c):
    """Slim lamp, wide round the corner and pointed at its end."""
    r, s_ = c.rear, c.side; return Polygon([r(.50, 1.030), r(.50, 1.098), r(.70, 1.128), s_(-1.96, 1.180), s_(-1.90, 1.155), s_(-2.04, 1.070), r(.76, 1.018)]).buffer(-.008).buffer(.008)


CAR = dict(id='fortuner', xf=1.4125, xr=-1.3325, wr=.385, arch=.438, ap=2.2, doors=(.930, -.085, -1.130), width=.874, swell=.034, lip=.9225, lipw=.026, fall=.12, housing=.80, sill=.470, gate=.66, apron=.735, apronR=.790, step=.395, handle=1.005, cards=.55,
    side=[(.060, .385), (.014, .435, .02), (.004, .62, 1.0), (.016, .930, .10), (.034, 1.010, .10), (.112, 1.095)], nose=((.38, .06), (.68, .010), (.80, 0), (.92, .022), (1.00, .060), (1.06, .115), (1.095, .175)), tail=((.38, .05), (.78, .006), (.95, 0), (1.06, .008), (1.095, .024)),
    plan=dict(nose=(2.345, .42, 2.290), front=(2.130, .40), rear=(-2.230, .28), tail=-2.338, crown=.010, bow=.006), rise=lambda x: .004 + (1.0 - x) * .020 + .050 * ease((-.95 - x) / .85) - .055 * ease((x - 1.2) / 1.0),
    house=dict(top=lambda x: 1.706 - .016 * ((x + .55) / 1.2) ** 2, screen=lambda t: 1.050 - .850 * t - .05 * t * (1 - t), side=lambda t: .778 - .148 * t + .060 * t * (1 - t), rear=lambda t: -2.290 + .420 * t - .09 * t * (1 - t), quarter=(-1.905, .150), corner=.16, round=.030, panes=(.080, .900)), belt=CHROME, beltend=-1.92,
    roof=[(.205, 1.690), (.130, 1.742, .14), (-.28, 1.786, 1.6), (-1.15, 1.778, 2.6), (-1.830, 1.722, .13), (-1.905, 1.655)], roofw=.63, rails=(-.20, -1.68), spoiler=(-1.785, 1.728, .565),
    bonnet=dict(mid=[(2.292, .942), (2.248, 1.020, .07), (1.75, 1.130, 2.4), (1.010, 1.190)], half=.7625, sweep=1.45, lines=[(0, -.008), (.24, -.006, .20, 1), (.42, .018, .09, 1), (.58, .006, .18, 1)]),
    lamp=soft([(.455, .845), (.70, .815), (.845, .850), (.862, .945), (.72, .930), (.455, .895)], .010), drl=[([(.475, .882), (.62, .902), (.76, .924), (.850, .932)], .009, False)], eyes=[(.635, .858, .022), (.735, .866, .022)], blink=[([(z, .838 + .15 * (z - .76)) for z in np.linspace(.775, .845, 4)], .008)], grille=GR,
    taillamp=tail_lamp, openings=[CI, FI], bumper=dict(side=[(.11, .345), (.045, .37, .02), (.004, .50, .10), (0, .660, .06), (.028, .715, .03), (.075, .738)], plan=(2.3975, .46, 2.130, .38, 1.625), width=.9165, bow=.045), bumperR=dict(side=[(.10, .38), (.030, .41, .02), (.004, .53, .10), (0, .730, .02), (.065, .770)], plan=(2.3975, .50, 2.260, .28, 1.545), width=.9165, bow=.018),
    plates=((2.4025, .590), (-2.3475, .905)), face=face, back=back, mirror=(.725, 1.240, .985), mirrorfoot=(.745, 1.135, .790), follow=True, fin=(-1.55, 1.766), eye=(-.02, 1.46, -.38),
    cabin=dict(dash=.62, top=1.130, screen=1.00, floor=.50, floor_x=(.95, -2.02), seats=(-.12, -.90), hip=.86, zs=.39, w=.70, leather=st(0x2a2423, .55), second=st(0x352d29, .6), trim=st(0x2a1f18, .18)))
