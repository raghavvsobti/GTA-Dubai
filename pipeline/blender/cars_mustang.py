"""Ford Mustang GT, S550 with the face of 2018. Sizes: 4789 x 1916 x 1381 mm, wheelbase 2720 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.520, .560), (.520, .560), (.560, .660), (.520, .742), (-.520, .742), (-.560, .660)], .01); CI = soft([(-.60, .215), (.60, .215), (.66, .300), (.600, .345), (-.600, .345), (-.66, .300)], .02); LOW = soft([(-.505, .440), (.505, .440), (.566, .620), (-.566, .620)], .01); FI = soft([(.755, .235), (.905, .275), (.915, .470), (.840, .440)], .02)


def face(c):
    A_, B_ = c.F, c.Fb; base = lambda z, y: max(A_(z, y)[0], B_(z, min(y, .575))[0] - max(0, y - .575) * .10); c.F = lambda z, y, o=0.: A([base(z, y) + o, y, z]); g = soft([(-.500, .448), (.500, .448), (.560, .655), (.520, .742), (-.520, .742), (-.560, .655)], .02)
    ladder(c, g, [], frame=None, mesh=True); c.q < 4 and c.ad('trim', sweep([c.F(z, y, .001) for z, y in dense(g, .08).exterior.coords[:-1]], [(-.008, -.01), (-.008, .006), (.008, .006), (.008, -.01)], (1, 0, 0), closed=True, deg=40), GLOSS); slats(c, CI, 4); lip(c, .200, .80); lip(c, .172, .74)
    if c.q < 2: c.sy('trim', strip(c.O, [(u, c.O.find(u, 2, .27)) for u in np.linspace(c.s_hood(1.46), c.s_hood(1.28), 5)], .001, rbar(.10, .006, .002), deg=50), BLK) # vents in the bonnet


def back(c):
    c.sy('trim', Cut(c.B, mapped(rect(.0, .770, .455, .955), c.rear), .002).mesh, GLOSS); diffuser(c, [(-.68, .20), (.68, .20), (.58, .400), (-.58, .400)], fins=4)
    if c.q < 3:
        for z in (.60, .72): c.sy('trim', lathe([(.044, 0), (.047, -.05), (.052, -.052), (.053, -.046), (.053, .03)], 20 if c.fine else 10, axis=0, at=(-2.345, .275, z)), CHROME)
        c.ad('paint', loft([[(x + .022 * (z / .7) ** 2, y - .016 * (z / .7) ** 2, z) for x, y in ((-2.130, 1.042), (-2.225, 1.074), (-2.300, 1.090), (-2.308, 1.080), (-2.290, 1.040))] for z in np.linspace(-.70, .70, 13)], caps=(True, True), deg=40).fix(), PAINT)


def tails(c): # three upright bars on either side
    a, b, c_, d = c.tl.bounds; vs = lambda m0, m1, k=5: np.linspace(b + (d - b) * m0, b + (d - b) * m1, k); w = (d - b); lu = lambda f_: a + (c_ - a) * f_; S = lambda n, us, v, wd, sty: c.sy(n, strip(c.B, [(lu(u), v) for u in us], -.010, rbar(wd, .012, .004)), sty)
    for i, f in enumerate((.20, .50, .80)): S('tail', np.linspace(.16, .90, 7), b + w * f, .046, REDL); S('brake', np.linspace(.22, .84, 7), b + w * f + .034, .014, REDL)
    S('right', np.linspace(.20, .86, 7), b + w * .80 - .034, .012, AMB); S('reverse', np.linspace(.20, .50, 4), b + w * .35, .012, CLR)


def tail_lamp(c): r = c.rear; return Polygon([r(.470, .775), r(.470, .950), r(.860, .945), r(.820, .775)]).buffer(-.010).buffer(.010)


CAR = dict(id='mustang', coupe=True, xf=1.4645, xr=-1.2555, wr=.343, arch=.378, ap=2.1, foot=.25, doors=(.800, -.640, -.640), width=.932, swell=.034, lip=.9515, lipw=.014, fall=.10, housing=.83, under=(.21, 1.45), cards=.42, step=None, sill=.262, sillsty=PAINT, gate=.62, apron=.575, apronR=.560, handle=.838,
    side=[(.075, .170), (.020, .212, .03), (.006, .42, 1.0), (.014, .760, .20), (.026, .820, .08), (.092, .910)], nose=((.17, .10), (.30, .015), (.45, 0), (.62, .008), (.72, .030), (.80, .07), (.910, .15)), tail=((.17, .14), (.30, .03), (.45, 0), (.62, .010), (.78, .012), (.90, .020), (.910, .024)),
    plan=dict(nose=(2.372, .46, 2.310), front=(1.960, .52), rear=(-2.180, .34), tail=-2.350, crown=.010, bow=.006), rise=lambda x: .018 * (.9 - x) * (x < .9) + .050 * ease((-.45 - x) / .80) - .115 * ease((x - 1.0) / 1.35),
    house=dict(top=lambda x: 1.306 - .050 * ((x + .25) / .80) ** 2, screen=lambda t: .800 - .720 * t - .05 * t * (1 - t), side=lambda t: .800 - .240 * t + .070 * t * (1 - t), rear=lambda t: -1.830 + .990 * t - .10 * t * (1 - t), quarter=(-1.060, .320), corner=.18, round=.030, panes=(.090, .885), back=(.10, .93, .57, .47)),
    boot=dict(mid=[(-2.318, .990), (-2.326, 1.036, .012), (-2.05, 1.048, 1.2), (-1.760, 1.068)], half=.8405, lines=[(0, 0, 0, 1), (.42, -.002, .20, 1), (.64, -.008, .25, 1)]),
    roof=[(.040, 1.290), (-.030, 1.334, .15), (-.34, 1.380, 1.6), (-.62, 1.372, 1.4), (-.885, 1.296)], roofw=.55,
    bonnet=dict(mid=[(2.318, .752), (2.278, .815, .07), (1.70, .925, 2.6), (.780, .990)], half=.8405, lift=.18, sweep=.95, lines=[(0, .004), (.24, .004, .10, 1), (.36, .022, .06, 1), (.60, .000, .18, 1)]),
    lamp=soft([(.585, .645), (.80, .615), (.900, .650), (.925, .762), (.80, .752), (.585, .728)], .010), drl=[([(z - .012, .650), (z + .022, .728)], .013, False) for z in (.640, .700, .760)], eyes=[(.850, .695, .026)], blink=[([(z, .740 + .06 * (z - .80)) for z in np.linspace(.80, .90, 4)], .008)], grille=GR,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI, LOW], bumper=dict(side=[(.100, .160), (.030, .182, .02), (.004, .30, .20), (0, .46, .10), (.020, .585, .05), (.055, .605)], plan=(2.3945, .46, 1.990, .48, 1.675), width=.9455, bow=.050), bumperR=dict(side=[(.09, .20), (.030, .23, .02), (.004, .36, .10), (0, .500, .05), (.045, .565)], plan=(2.3945, .54, 2.240, .32, 1.470), width=.9455, bow=.035),
    plates=((2.3990, .390), (-2.4010, .480)), face=face, back=back, belt=GLOSS, beltend=-1.12, frame=None, mirror=(.600, 1.020, .940), mirrorfoot=(.620, .935, .790), fin=(-.80, 1.300), eye=(-.28, 1.10, -.37),
    cabin=dict(dash=.40, top=.945, screen=.74, floor=.200, floor_x=(.80, -1.45), seats=(-.34, -1.00), hip=.455, rearback=.42, rearhip=.54, zs=.37, w=.685, leather=st(0x1e1f22, .55), second=st(0x2a2a2d, .6), trim=st(0x9aa0a4, .3, .8)))
