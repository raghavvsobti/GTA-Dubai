"""BMW X5, G05. Sizes: 4922 x 2004 x 1745 mm, wheelbase 2975 mm (docs/VEHICLES.md)."""
from cars_suv import *

ONE = soft([(.030, .720), (.255, .705), (.345, .815), (.325, .935), (.070, .955), (.030, .880)], .035)
CI = soft([(-.50, .335), (.50, .335), (.58, .490), (.46, .540), (-.46, .540), (-.58, .490)], .03); FI = soft([(.660, .370), (.880, .430), (.915, .610), (.845, .620), (.690, .480)], .025)


def face(c): # two frames with upright bars
    F, ad, q = c.F, c.ad, c.q; g = dense(ONE, .06).exterior.coords[:-1]; fr = [(-.016, -.012), (-.016, .010), (-.010, .020), (.002, .022), (.012, .016), (.016, .004), (.017, -.040)]
    for s_ in (1, -1):
        P = [F(s_ * z, y, .003) for z, y in (g if s_ > 0 else g[::-1])]
        if q < 4: ad('trim', sweep(P, fr, (1, 0, 0), closed=True, deg=40), CHROME)
        for z in np.linspace(.060, .315, 7) if q < 3 else (): b = LineString([(z, 0), (z, 2)]).intersection(ONE).bounds; ad('trim', sweep([F(s_ * z, y, -.012) for y in np.linspace(b[1], b[3], 4)], [(-.006, -.03), (-.006, .002), (0, .010), (.006, .002), (.006, -.03)], (1, 0, 0), deg=40), SATIN)
    c.sy('trim', Cut(c.B, mapped(ONE, c.front).buffer(.010), -.050).mesh, DARK)
    if q < 2: c.sy('trim', well(c.B, mapped(ONE, c.front), .050), GLOSS)
    slats(c, CI, 5); slats(c, FI, 0); blade(c, .285, .52, h=.05)
    c.q < 3 and c.sy('trim', strip(c.B, [c.side(x, y) for x, y in ((1.120, .620), (1.095, .720), (1.060, .840))], .002, rbar(.040, .010, .004, 3), deg=60), GLOSS)


def back(c):
    diffuser(c, [(-.80, .30), (.80, .30), (.70, .455), (-.70, .455)], fins=4); c.sy('trim', strip(c.RS, [c.rf(z, .545) for z in np.linspace(.70, .86, 5)], .0015, rbar(.030, .006, .002), deg=60), st(0x7a0709, .15)); c.sy('trim', strip(c.B, [(c.yu(-2.3, .930), v) for v in np.linspace(c.rear(.30, .93)[1], c.mid, 7)], .002, rbar(.008, .008, .003), deg=60), CHROME)
    if c.q < 3: [c.sy('trim', sweep([(-2.405, .345 + dy, .560 + dz) for dz, dy in rrect(.200, .070, .025, 3)], [(-.006, -.05), (-.006, .008), (.006, .008), (.006, -.05)], (-1, 0, 0), closed=True, deg=40), CHROME)]


def tails(c): # flat L of light, bent down at the outer end
    a, b, c_, d = c.tl.bounds; U = lambda f0, f1, k=9: np.linspace(a + (c_ - a) * f0, a + (c_ - a) * f1, k); S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty); r = lambda z, y: c.rear(z, y); s_ = c.side
    S('tail', [r(z, 1.022) for z in np.linspace(.58, .80, 7)] + [s_(x, 1.052) for x in (-2.18, -2.08, -1.99)], .013, REDL, deg=60); S('tail', [r(z, .958) for z in np.linspace(.62, .80, 7)] + [s_(x, .985) for x in (-2.18, -2.11)], .013, REDL, deg=60); S('brake', [r(z, .990) for z in np.linspace(.70, .83, 6)], .015, REDL); S('right', [r(z, .990) for z in np.linspace(.62, .68, 4)], .013, AMB); S('reverse', [r(z, .990) for z in np.linspace(.575, .605, 3)], .013, CLR)


def tail_lamp(c):
    r, s_ = c.rear, c.side; return Polygon([r(.54, .975), r(.54, 1.045), r(.80, 1.060), s_(-1.95, 1.085), s_(-1.93, 1.040), s_(-2.09, .955), r(.80, .925), r(.62, .935)]).buffer(-.012).buffer(.012)


CAR = dict(id='x5', xf=1.586, xr=-1.389, wr=.374, arch=.424, ap=2.2, foot=.33, doors=(1.000, -.120, -1.205), width=.950, swell=.038, lip=.9960, lipw=.022, fall=.13, housing=.86, under=(.27, 1.45), cards=.50, step=None, sill=.375, sillsty=BLK, gate=.74, apron=.660, apronR=.700, handle=.945,
    side=[(.070, .270), (.018, .320, .03), (.004, .55, 1.0), (.012, .830, .18), (.026, .940, .10), (.105, 1.055)], nose=((.27, .08), (.48, .012), (.64, 0), (.80, .012), (.90, .045), (.98, .10), (1.055, .19)), tail=((.27, .10), (.50, .02), (.70, 0), (.90, .008), (.99, .026), (1.055, .045)),
    plan=dict(nose=(2.418, .44, 2.350), front=(2.130, .50), rear=(-2.260, .38), tail=-2.412, crown=.012, bow=.008), rise=lambda x: .006 + (1.0 - x) * .018 + .030 * ease((-1.1 - x) / .9) - .072 * ease((x - 1.05) / 1.25),
    house=dict(top=lambda x: 1.622 - .030 * ((x + .50) / 1.10) ** 2, screen=lambda t: 1.080 - .880 * t - .05 * t * (1 - t), side=lambda t: .838 - .178 * t + .070 * t * (1 - t), rear=lambda t: -2.340 + .490 * t - .10 * t * (1 - t), quarter=(-1.880, .300), corner=.20, round=.040, panes=(.080, .895)), belt=CHROME, frame=CHROME, beltend=-1.93,
    roof=[(.190, 1.602), (.115, 1.652, .15), (-.35, 1.702, 1.6), (-1.15, 1.692, 2.2), (-1.800, 1.624, .14), (-1.880, 1.560)], roofw=.63, rails=(-.24, -1.62), spoiler=(-1.755, 1.634, .575),
    bonnet=dict(mid=[(2.362, .948), (2.312, 1.000, .060), (1.80, 1.078, 2.4), (1.030, 1.142)], half=.8425, sweep=1.40, lines=[(0, -.006), (.22, -.006, .20, 1), (.37, .014, .07, 1), (.60, .006, .20, 1)]),
    lamp=soft([(.455, .850), (.72, .812), (.905, .835), (.942, .940), (.86, .945), (.66, .930), (.455, .915)], .012), drl=[([(.505, .862), (.585, .850), (.665, .858), (.665, .900)], .010, False), ([(.715, .848), (.80, .842), (.885, .858), (.905, .920)], .010, False)], eyes=[(.590, .888, .022), (.790, .890, .022)], blink=[([(z, .928) for z in np.linspace(.70, .88, 5)], .006)], grille=ONE, follow=True,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI], bumper=dict(side=[(.100, .245), (.036, .270, .02), (.004, .38, .15), (0, .560, .08), (.026, .640, .04), (.075, .668)], plan=(2.4600, .44, 2.160, .46, 1.780), width=.9900, bow=.045), bumperR=dict(side=[(.10, .29), (.030, .32, .02), (.004, .44, .10), (0, .640, .04), (.055, .692)], plan=(2.4600, .54, 2.320, .36, 1.590), width=.9900, bow=.030),
    plates=((2.4650, .470), (-2.4235, .830)), face=face, back=back, mirror=(.780, 1.200, 1.035), mirrorfoot=(.795, 1.098, .845), fin=(-1.55, 1.672), eye=(-.04, 1.42, -.42),
    cabin=dict(dash=.62, top=1.085, screen=.98, floor=.40, floor_x=(1.00, -2.05), seats=(-.10, -.93), hip=.76, zs=.40, w=.745, leather=st(0x6a4630, .5), second=st(0x2a2523, .6), trim=st(0x1e1a18, .2)))
