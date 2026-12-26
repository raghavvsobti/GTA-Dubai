"""Mitsubishi Pajero, fourth generation. Sizes: 4900 x 1875 x 1870 mm, wheelbase 2780 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.385, .800), (.385, .800), (.440, .870), (.445, 1.025), (.420, 1.045), (-.420, 1.045), (-.445, 1.025), (-.440, .870)], .025); CI = soft([(-.50, .425), (.50, .425), (.56, .570), (-.56, .570)], .025); FOG = ring(.755, .545, .058, 20)


def face(c):
    ladder(c, GR, [.880, .962], h=.026, col=SATIN, fw=1.0); slats(c, CI, 4); blade(c, .375, .54)
    if c.q < 3: p, n = c.BS.at(*c.fr(.755, .545)); c.sy('head', lathe([(.050, -.016), (.049, .000), (.026, .008), (0, .010)], 18 if c.fine else 10, axis=0).rot(1, -math.degrees(math.atan2(n[2], n[0]))).move(p - n * .010), CLR)


def back(c): # spare wheel in a painted cover, a little to the driver's side
    k = 40 if c.fine else 28; at = (-2.255, 1.030, .04); R = .372
    c.ad('trim', lathe([(R - .02, .05), (R + .002, .03), (R + .006, -.02), (R + .006, -.135), (R - .006, -.158)], k, axis=0, at=at), RUB); c.ad('paint', outward(lathe([(R - .006, -.156), (R - .030, -.176), (R * .62, -.188), (R * .59, -.180), (.09, -.186), (0, -.188)], k, axis=0, at=at), (-1.8, 1.03, .04)), PAINT)
    c.sy('trim', strip(c.RS, [c.rf(z, .610) for z in np.linspace(.70, .84, 5)], .0015, rbar(.044, .006, .002), deg=60), st(0x7a0709, .15)); blade(c, .450, .50, rear=True)


def tails(c):
    a, b, c_, d = c.tl.bounds; U = lambda f0, f1, k=9: np.linspace(a + (c_ - a) * f0, a + (c_ - a) * f1, k); S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty); v = lambda f: b + (d - b) * f
    S('tail', [(u, v(.78)) for u in U(.05, .95, 13)], .020, REDL); S('tail', [(u, v(.52)) for u in U(.70, .95, 7)], .020, REDL); S('brake', [(u, v(.26)) for u in U(.62, .94)], .034, REDL); S('right', [(u, v(.40)) for u in U(.36, .56)], .050, AMB); S('reverse', [(u, v(.40)) for u in U(.08, .28)], .050, CLR)


CAR = dict(id='pajero', xf=1.610, xr=-1.170, wr=.388, arch=.444, ap=2.4, doors=(.920, -.095, -1.090), width=.878, swell=.018, lip=.9325, lipw=.046, fall=.06, housing=.82, sill=.485, gate=.68, apron=.735, apronR=.775, step=.400, handle=1.030, cards=.55, mould=(.590, CHROME), under=(.37, 1.40, 1.30),
    side=[(.055, .400), (.012, .450, .02), (.002, .70, 1.6), (.006, .985, .20), (.024, 1.070, .10), (.090, 1.135)], nose=((.40, .06), (.70, .010), (.85, 0), (.99, .016), (1.06, .044), (1.10, .080), (1.135, .14)), tail=((.40, .05), (.80, .006), (1.0, 0), (1.09, .008), (1.135, .024)),
    plan=dict(nose=(2.392, .46, 2.360), front=(2.220, .32), rear=(-2.130, .22), tail=-2.240, crown=.010, bow=.006), rise=lambda x: .006 + (1.0 - x) * .012 - .020 * ease((x - 1.2) / 1.0),
    house=dict(top=lambda x: 1.758 - .012 * ((x + .6) / 1.2) ** 2, screen=lambda t: .985 - .700 * t - .05 * t * (1 - t), side=lambda t: .788 - .124 * t + .050 * t * (1 - t), rear=lambda t: -2.215 + .230 * t - .06 * t * (1 - t), quarter=(-1.880, .080), corner=.14, round=.050, panes=(.075, .900)), blackpillars=False, belt=None, beltend=-1.90,
    roof=[(.300, 1.744), (.225, 1.792, .13), (-.20, 1.824, 1.8), (-1.30, 1.822, 2.8), (-1.875, 1.784, .12), (-1.950, 1.722)], roofw=.65, rails=(-.12, -1.74), spoiler=(-1.820, 1.790, .590),
    bonnet=dict(mid=[(2.350, 1.056), (2.306, 1.130, .065), (1.80, 1.188, 2.6), (.970, 1.222)], half=.7665, sweep=1.15, lines=[(0, -.004), (.34, -.002, .12, 1), (.44, .014, .06, 1), (.60, .008, .16, 1)]),
    lamp=soft([(.505, .850), (.74, .832), (.850, .850), (.862, 1.010), (.80, 1.032), (.525, 1.022)], .022), drl=[([(.545, .868), (.70, .856), (.820, .866)], .010, False)], eyes=[(.620, .942, .044), (.735, .940, .040)], blink=[([(.822, y) for y in np.linspace(.900, .995, 4)], .022)], grille=GR,
    taillamp=lamp_box(.735, .870, 1.180, -2.060, .0), taillight=tails, openings=[CI], bumper=dict(side=[(.11, .345), (.045, .37, .02), (.004, .50, .10), (0, .670, .06), (.026, .715, .03), (.070, .738)], plan=(2.4495, .50, 2.260, .32, 1.840), width=.9225, bow=.032), bumperR=dict(side=[(.10, .40), (.030, .43, .02), (.004, .55, .10), (0, .730, .02), (.060, .765)], plan=(2.3000, .54, 2.190, .24, 1.420), width=.9225, bow=.014),
    plates=((2.4545, .640), (-2.3050, .570)), face=face, back=back, mirror=(.735, 1.272, .985), mirrorfoot=(.750, 1.165, .795), fin=(-1.62, 1.812), eye=(-.02, 1.47, -.38),
    cabin=dict(dash=.62, top=1.170, screen=1.00, floor=.51, floor_x=(.98, -2.00), seats=(-.12, -.90), hip=.87, zs=.38, w=.71, leather=st(0x8a7a64, .6), second=st(0x9a8a72, .6), trim=st(0x3a3028, .2)))
