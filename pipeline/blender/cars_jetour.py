"""Jetour T2. Sizes: 4785 x 2006 x 1880 mm, wheelbase 2800 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.560, .845), (.560, .845), (.560, 1.070), (-.560, 1.070)], .025); CI = soft([(-.56, .420), (.56, .420), (.62, .560), (.56, .635), (-.56, .635), (-.62, .560)], .025); FI = soft([(.755, .460), (.900, .460), (.900, .640), (.755, .640)], .025)


def face(c): # closed dark panel with a line of light between the lamps
    ad, F, q = c.ad, c.F, c.q; c.sy('trim', Cut(c.B, mapped(half(GR), c.front).buffer(.012), -.020).mesh, GLOSS); S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    if q < 4: [ad('trim', sweep([F(z, y, .001) for z in np.linspace(-.92, .92, 23)], [(-.009, -.012), (-.009, .005), (-.005, .010), (.005, .010), (.009, .005), (.009, -.012)], (1, 0, 0), deg=40), SATIN) for y in (.830, 1.088)]
    if q < 3: [ad('trim', sweep([F(z, y, -.018) for z in np.linspace(-.552, .552, 13)], [(-.005, -.012), (-.005, .004), (.005, .004), (.005, -.012)], (1, 0, 0), deg=40), st(0x2a2c2f, .3, .7)) for y in np.linspace(.875, 1.045, 6)]
    slats(c, CI, 5); S('head', [c.fr(z, .550) for z in np.linspace(.775, .880, 5)], -.012, .036, .008, LED); blade(c, .355, .52, h=.09)
    q < 4 and [c.sy('trim', lathe([(.024, -.02), (.024, .035), (.014, .046), (.0135, .02)], 14 if c.fine else 8, axis=0, at=tuple(c.Fb(.42, .390))), st(0xa02a1c, .4))] # tow hooks


def back(c): # box on the tailgate, upright lamps
    n = 2 if c.fine else 1
    if c.q < 4: c.ad('trim', rbox(.120, .440, .640, .040, (-2.325, 1.010, .02), n), BLK); c.ad('paint', rbox(.030, .350, .550, .014, (-2.378, 1.010, .02), n), PAINT); c.ad('trim', rbox(.012, .030, .180, .004, (-2.390, .885, .02), 1), BLK)
    else: c.ad('trim', rbox(.120, .440, .640, .04, (-2.325, 1.010, .02), 1), BLK)
    blade(c, .420, .60, rear=True); c.sy('trim', strip(c.RS, [c.rf(z, .62) for z in np.linspace(.76, .88, 5)], .0015, rbar(.036, .006, .002), deg=60), st(0x7a0709, .15))


def tails(c): # square frame of light, brake inside
    a, b, c_, d = c.tl.bounds; lu = lambda f: a + (c_ - a) * f; lv = lambda f: b + (d - b) * f; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty); U = lambda f, g: np.linspace(lu(f), lu(g), 9)
    S('tail', [(u, lv(.12)) for u in U(.07, .93)] + [(lu(.93), lv(f)) for f in (.35, .6)] + [(u, lv(.88)) for u in U(.93, .07)] + [(lu(.07), lv(f)) for f in (.6, .35)], .014, REDL, closed=True, deg=50); S('brake', [(u, lv(.5)) for u in U(.58, .82)], .050, REDL); S('right', [(u, lv(.5)) for u in U(.37, .52)], .050, AMB); S('reverse', [(u, lv(.5)) for u in U(.17, .31)], .050, CLR)


CAR = dict(id='jetour', xf=1.4625, xr=-1.3375, wr=.378, arch=.438, ap=3.0, doors=(.930, -.085, -1.130), width=.938, swell=.012, lip=.9980, lipw=.050, fall=.035, housing=.86, cladding=PLAS, sill=.500, sillsty=PLAS, gate=.76, apron=.760, apronR=.780, step=.400, handle=1.055, cards=.57, under=(.36, 1.46, 1.25),
    side=[(.050, .405), (.010, .455, .02), (.002, .72, 1.8), (.004, 1.040, .20), (.016, 1.100, .08), (.075, 1.165)], nose=((.40, .05), (.72, .006), (.90, 0), (1.06, .006), (1.11, .020), (1.145, .050), (1.165, .085)), tail=((.40, .04), (.80, .004), (1.0, 0), (1.12, .004), (1.165, .016)),
    plan=dict(nose=(2.345, .66, 2.336), front=(2.240, .16), rear=(-2.170, .14), tail=-2.262, crown=.006, bow=.003), rise=lambda x: .004 + (1.0 - x) * .004,
    house=dict(top=lambda x: 1.782 - .008 * ((x + .7) / 1.2) ** 2, screen=lambda t: 1.035 - .620 * t - .04 * t * (1 - t), side=lambda t: .862 - .110 * t + .040 * t * (1 - t), rear=lambda t: -2.235 + .130 * t - .03 * t * (1 - t), quarter=(-1.930, .050), corner=.12, round=.030, panes=(.075, .905)), belt=None, beltend=-1.96,
    roof=[(.425, 1.768), (.350, 1.812, .12), (-.10, 1.834, 2.0), (-1.45, 1.832, 3.0), (-1.985, 1.806, .10), (-2.050, 1.752)], roofw=.72, rails=(.02, -1.86), spoiler=(-1.920, 1.812, .660),
    bonnet=dict(mid=[(2.306, 1.124), (2.270, 1.180, .050), (1.80, 1.212, 3.0), (.985, 1.236)], half=.8235, sweep=.60, lines=[(0, .000), (.44, .000, .10, 1), (.50, .016, .04, 1), (.66, .014, .10, 1)]),
    lamp=soft([(.590, .850), (.895, .850), (.905, .870), (.905, 1.050), (.895, 1.066), (.590, 1.066)], .020), drl=[([(.655, .885), (.835, .885), (.835, 1.030), (.655, 1.030), (.655, .893)], .014, False)], eyes=[(.706, .958, .034), (.785, .958, .034)], blink=[([(.872, y) for y in np.linspace(.885, 1.030, 4)], .010)], grille=GR,
    taillamp=lamp_box(.730, .900, 1.130, -2.120, .0), taillight=tails, openings=[CI, FI], bumper=dict(side=[(.10, .350), (.040, .375, .02), (.004, .50, .10), (0, .700, .06), (.018, .745, .03), (.050, .765)], plan=(2.3920, .64, 2.270, .18, 1.700), width=.9900, bow=.016), bumperR=dict(side=[(.09, .40), (.026, .43, .02), (.004, .54, .10), (0, .735, .02), (.050, .765)], plan=(2.3150, .60, 2.230, .16, 1.560), width=.9900, bow=.010),
    plates=((2.3970, .520), (-2.3200, .660)), face=face, back=back, mirror=(.760, 1.300, 1.050), mirrorfoot=(.775, 1.192, .860), fin=(-1.70, 1.824), eye=(.02, 1.47, -.42),
    cabin=dict(dash=.66, top=1.200, screen=1.04, floor=.50, floor_x=(1.00, -2.05), seats=(-.06, -.88), hip=.88, zs=.43, w=.77, leather=st(0x5a4a3c, .6), second=st(0x2c2c2e, .6), trim=st(0x26282b, .3)))
