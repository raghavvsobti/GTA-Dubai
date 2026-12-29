"""MINI Cooper, three doors, F56. Sizes: 3821 x 1727 x 1414 mm, wheelbase 2495 mm (docs/VEHICLES.md)."""
from cars_suv import *

ROUND = ring(.640, .660, .112, 36); GR = soft([(-.330, .420), (.330, .420), (.430, .530), (.405, .660), (-.405, .660), (-.430, .530)], .05); CI = soft([(-.48, .195), (.48, .195), (.54, .290), (-.54, .290)], .02); FOG = ring(.640, .355, .052, 20); TOP = st(0x0b0c0e, .12)


def rim(c, g, sh, f, o, w, h, sty): c.sy('trim', strip(sh, [f(*p) for p in g.buffer(.004).exterior.coords[:-1]], o, rbar(w, h, .004, 3), closed=True, deg=60), sty)


def face(c):
    ladder(c, GR, [.565], col=BLK, h=.055, frame=CHROME, fw=.9); slats(c, CI, 3)
    if c.q < 4: rim(c, ROUND, c.B, c.front, .003, .018, .014, CHROME)
    if c.q < 3: rim(c, FOG, c.BS, c.fr, .003, .014, .010, CHROME); p, n = c.BS.at(*c.fr(.640, .355)); c.sy('head', lathe([(.044, -.014), (.043, .000), (.022, .007), (0, .009)], 18 if c.fine else 10, axis=0).rot(1, -math.degrees(math.atan2(n[2], n[0]))).move(p + n * .002), CLR)
    if c.q < 3: c.sy('trim', strip(c.B, [c.side(x, .690 + .10 * (.98 - x)) for x in np.linspace(.990, .870, 5)], .002, rbar(.040, .012, .005, 3), deg=60), CHROME) # small side trim


def back(c):
    rim(c, TL, c.B, c.rear, .003, .016, .012, CHROME) if c.q < 4 else 0; c.sy('trim', strip(c.B, [(c.yu(-1.8, .800), v) for v in np.linspace(c.rear(.26, .8)[1], c.mid, 7)], .004, rbar(.034, .016, .006, 3), deg=60), CHROME); diffuser(c, [(-.44, .19), (.44, .19), (.38, .320), (-.38, .320)], sty=GLOSS)
    if c.q < 3: [c.sy('trim', lathe([(.036, 0), (.039, -.05), (.043, -.052), (.044, -.046), (.044, .03)], 18 if c.fine else 10, axis=0, at=(-1.868, .235, .070)), CHROME)]
    c.sy('trim', strip(c.RS, [c.rf(z, .400) for z in np.linspace(.62, .74, 5)], .0015, rbar(.026, .006, .002), deg=60), st(0x7a0709, .15))


TL = soft([(.580, .715), (.735, .725), (.745, .900), (.585, .905)], .045)
def tail_lamp(c): return mapped(TL, c.rear)


def tails(c): # frame of light around, brake and blinker inside
    r = c.rear; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), deg=60, **k), sty)
    S('tail', [r(*p) for p in TL.buffer(-.016).simplify(.001).exterior.coords[:-1]], .012, REDL, closed=True); S('brake', [r(z, .855) for z in np.linspace(.620, .712, 5)], .030, REDL); S('right', [r(z, .812) for z in np.linspace(.620, .712, 5)], .026, AMB); S('reverse', [r(z, .770) for z in np.linspace(.620, .712, 5)], .026, CLR)


CAR = dict(id='mini', follow=True, coupe=True, xf=1.2205, xr=-1.2745, wr=.312, arch=.345, ap=2.05, foot=.24, doors=(.800, -.330, -.330), width=.842, swell=.020, lip=.8565, lipw=.024, fall=.09, housing=.77, under=(.19, 1.20, .70), cards=.38, step=None, cladding=PLAS, sill=.265, sillsty=PLAS, gate=.60, apron=.450, apronR=.500, handle=.800, rooftint=TOP,
    side=[(.064, .165), (.016, .205, .03), (.004, .36, .9), (.000, .58, .9), (.012, .735, .20), (.030, .820, .12), (.090, .905)], nose=((.16, .09), (.30, .015), (.42, 0), (.58, .008), (.70, .030), (.80, .075), (.905, .16)), tail=((.16, .10), (.30, .02), (.45, 0), (.62, .004), (.80, .020), (.905, .042)),
    plan=dict(nose=(1.880, .36, 1.815), front=(1.560, .50), rear=(-1.700, .34), tail=-1.862, crown=.014, bow=.014), rise=lambda x: .006 + (.8 - x) * .012 - .042 * ease((x - .90) / .85),
    house=dict(top=lambda x: 1.330 - .024 * ((x + .50) / .95) ** 2, screen=lambda t: .905 - .660 * t - .05 * t * (1 - t), side=lambda t: .756 - .168 * t + .062 * t * (1 - t), rear=lambda t: -1.830 + .330 * t - .09 * t * (1 - t), quarter=(-1.560, .110), corner=.20, round=.040, panes=(.085, .895)), belt=CHROME, beltend=-1.64,
    roof=[(.205, 1.312), (.130, 1.358, .14), (-.25, 1.412, 1.5), (-.95, 1.404, 2.0), (-1.460, 1.350, .12), (-1.530, 1.296)], roofw=.56, spoiler=(-1.415, 1.360, .510),
    bonnet=dict(mid=[(1.832, .805), (1.790, .856, .080), (1.35, .930, 2.0), (.850, .982)], half=.7495, sweep=1.4, lines=[(0, .004), (.24, .004, .16, 1), (.36, -.008, .06, -1), (.58, .000, .20, 1)]),
    lamp=ROUND, drl=[([(.640 + .088 * math.cos(t), .660 + .088 * math.sin(t)) for t in np.linspace(-.5, math.pi + .5, 15)], .012, False)], eyes=[(.640, .652, .050)], blink=[([(.640 + .088 * math.cos(t), .660 + .088 * math.sin(t)) for t in np.linspace(math.pi + .75, 2 * math.pi - .75, 8)], .010)], grille=GR,
    taillamp=tail_lamp, taillight=tails, openings=[CI], bumper=dict(side=[(.090, .150), (.030, .170, .02), (.004, .25, .20), (0, .340, .10), (.018, .420, .05), (.045, .445)], plan=(1.9100, .38, 1.600, .48, 1.370), width=.8505, bow=.050), bumperR=dict(side=[(.09, .18), (.030, .21, .02), (.004, .31, .10), (0, .450, .05), (.040, .495)], plan=(1.9100, .48, 1.740, .34, 1.430), width=.8505, bow=.036),
    plates=((1.9150, .345), (-1.8740, .655)), face=face, back=back, mirror=(.660, 1.010, .880), mirrorfoot=(.650, .925, .725), fin=(-1.20, 1.392), eye=(-.12, 1.120, -.34),
    cabin=dict(dash=.44, top=.915, screen=.80, floor=.215, floor_x=(.85, -1.45), seats=(-.20, -.86), hip=.50, zs=.34, w=.62, leather=st(0x26282c, .7), second=st(0x40454c, .7), trim=st(0x1a1b1e, .2)))
