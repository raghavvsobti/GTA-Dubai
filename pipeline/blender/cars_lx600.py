"""Lexus LX 600 of 2022. Sizes: 5100 x 1990 x 1885 mm, wheelbase 2850 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.545, .560), (.545, .560), (.500, .740), (.560, 1.060), (.530, 1.095), (-.530, 1.095), (-.560, 1.060), (-.500, .740)], .03); LOW = soft([(-.500, .430), (.500, .430), (.575, .560), (.505, .730), (-.505, .730), (-.575, .560)], .02); FI = soft([(.700, .500), (.880, .520), (.905, .700), (.800, .665)], .02)


def face(c): # spindle grille of seven floating bars, it runs down into the bumper
    A_, B_ = c.F, c.Fb; base = lambda z, y: max(A_(z, y)[0], B_(z, min(y, .690))[0] - max(0, y - .690) * .12); c.F = lambda z, y, o=0.: A([base(z, y) + o, y, z]); g = soft([(-.500, .435), (.500, .435), (.580, .560), (.505, .745), (.565, 1.060), (.535, 1.098), (-.535, 1.098), (-.565, 1.060), (-.505, .745), (-.580, .560)], .03)
    ladder(c, g, [.490, .575, .660, .745, .830, .915, 1.000], col=SATIN, h=.040, frame=None, mesh=False); S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    S('trim', [c.fr(z, y) for z, y in LineString([(.690, .470), (.800, .690), (.915, .725)]).segmentize(.05).coords], .003, .020, .014, CHROME); S('head', [c.fr(z, .600) for z in np.linspace(.790, .880, 5)], -.012, .026, .008, LED); blade(c, .380, .52)


def back(c):
    c.sy('tail', strip(c.B, [(c.yu(-2.4, 1.122), v) for v in np.linspace(c.rear(.62, 1.1)[1], c.mid, 11)], .001, rbar(.020, .010, .003), deg=60), REDL); c.sy('trim', strip(c.B, [(c.yu(-2.4, 1.020), v) for v in np.linspace(c.rear(.60, 1.0)[1], c.mid, 9)], .004, rbar(.034, .014, .005, 3), deg=60), CHROME); c.sy('trim', strip(c.RS, [c.rf(z, .60) for z in np.linspace(.67, .83, 5)], .0015, rbar(.036, .006, .002), deg=60), st(0x7a0709, .15)); blade(c, .465, .58, rear=True)


def tail_lamp(c):
    r, s_ = c.rear, c.side; return Polygon([r(.58, 1.080), r(.58, 1.150), r(.80, 1.158), s_(-2.05, 1.175), s_(-2.03, 1.135), s_(-2.17, 1.040), r(.80, 1.035)]).buffer(-.010).buffer(.010)


CAR = dict(id='lx600', xf=1.550, xr=-1.300, wr=.405, arch=.466, doors=(.990, -.115, -1.190), width=.945, swell=.034, lip=.9895, brighthandles=False, belt=CHROME, frame=CHROME, beltend=-2.05,
    side=[(.055, .395), (.012, .445, .02), (.002, .70, 1.4), (.006, .950, .16), (.034, 1.070, .13), (.112, 1.145)], nose=((.40, .06), (.70, .010), (.86, 0), (1.0, .020), (1.08, .055), (1.12, .11), (1.145, .18)), tail=((.40, .05), (.80, .006), (1.0, 0), (1.10, .010), (1.145, .03)),
    plan=dict(nose=(2.490, .48, 2.440), front=(2.290, .36), rear=(-2.420, .22), tail=-2.478, crown=.010, bow=.004), rise=lambda x: .006 + (1.0 - x) * .010 + .050 * ease((-.70 - x) / .95) - .020 * ease((x - 1.5) / .9),
    house=dict(top=lambda x: 1.784 - .014 * ((x + .7) / 1.2) ** 2, screen=lambda t: 1.130 - .860 * t - .05 * t * (1 - t), side=lambda t: .840 - .155 * t + .060 * t * (1 - t), rear=lambda t: -2.430 + .335 * t - .08 * t * (1 - t), quarter=(-2.060, .270), corner=.16, round=.040),
    roof=[(.265, 1.766), (.190, 1.820, .13), (-.25, 1.864, 1.6), (-1.35, 1.860, 2.8), (-2.02, 1.812, .12), (-2.095, 1.740)], roofw=.684, rails=(-.16, -1.84), spoiler=(-1.965, 1.822, .615),
    bonnet=dict(mid=[(2.432, 1.090), (2.382, 1.166, .070), (1.80, 1.226, 2.6), (1.080, 1.252)], half=.8285, sweep=1.60, lines=[(0, -.004), (.22, -.004, .20, 1), (.42, .016, .10, 1), (.62, .010, .20, 1)]),
    lamp=soft([(.612, .960), (.78, .915), (.925, .930), (.945, 1.050), (.84, 1.062), (.612, 1.052)], .014), drl=[([(.690, .955), (.80, .936), (.90, .945), (.930, 1.032)], .011, False)], eyes=[(z, 1.004, .026) for z in (.685, .760, .835)], blink=[([(z, 1.048) for z in np.linspace(.67, .88, 6)], .007)], grille=GR,
    taillamp=tail_lamp, openings=[LOW, FI], bumper=dict(side=[(.11, .355), (.045, .38, .02), (.004, .50, .10), (0, .670, .06), (.028, .715, .03), (.085, .735)], plan=(2.5500, .50, 2.320, .34, 1.755), width=.9875, bow=.040), bumperR=dict(side=[(.10, .40), (.030, .43, .02), (.004, .55, .10), (0, .755, .02), (.075, .785)], plan=(2.5500, .50, 2.460, .24, 1.6), width=.9875, bow=.014),
    plates=((2.5550, .600), (-2.4875, .900)), face=face, back=back, mould=(.585, CHROME), mirror=(.775, 1.285, 1.050), mirrorfoot=(.790, 1.178, .855), fin=(-1.74, 1.846), eye=(-.02, 1.52, -.42),
    cabin=dict(dash=.68, top=1.185, screen=1.08, floor=.51, floor_x=(1.02, -2.15), seats=(-.06, -.90), hip=.89, leather=st(0x7c3a28, .5), second=st(0x2a1f1c, .6), trim=st(0x3a2418, .18)))
