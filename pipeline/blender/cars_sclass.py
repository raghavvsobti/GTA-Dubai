"""Mercedes-Benz S 500, V223 long. Sizes: 5289 x 1954 x 1503 mm, wheelbase 3216 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.350, .430), (.350, .430), (.445, .560), (.475, .690), (.440, .792), (-.440, .792), (-.475, .690), (-.445, .560)], .05); LOW = Polygon([p for p in GR.buffer(.004).exterior.coords if p[1] < .596] or [(0, 0)] * 3); CI = soft([(-.56, .225), (.56, .225), (.50, .325), (-.50, .325)], .02); FI = soft([(.710, .285), (.905, .310), (.925, .425), (.800, .395)], .025)


def face(c):
    A_, B_ = c.F, c.Fb; base = lambda z, y: max(A_(z, y)[0], B_(z, min(y, .585))[0] - max(0, y - .585) * .16); c.F = lambda z, y, o=0.: A([base(z, y) + o, y, z]) # the grille reaches down into the bumper
    ladder(c, GR, [.525, .615, .705], h=.024, fw=1.15); slats(c, CI, 4)
    S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty); S('trim', [c.fr(z, y) for z, y in LineString([(.0, .352), (.50, .352), (.70, .345)]).segmentize(.06).coords], .001, .012, .012, CHROME); S('trim', [c.fr(z, y) for z, y in ((.715, .330), (.80, .345), (.905, .365))], -.004, .012, .014, CHROME); lip(c, .200, .82)
    c.q < 3 and c.sy('trim', strip(c.B, [c.side(x, .345) for x in np.linspace(1.25, -.95, 12)], .001, rbar(.014, .010, .003), deg=60), CHROME)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.56, .945), v) for v in np.linspace(c.rear(.44, .94)[1], c.mid, 9)], .003, rbar(.024, .014, .004, 3), deg=60), CHROME); diffuser(c, [(-.60, .20), (.60, .20), (.56, .300), (-.56, .300)], fins=3)
    for z in (.70,): c.sy('trim', strip(c.RS, [c.rf(z + dz, y) for dz, y in ((-.10, .235), (.09, .235), (.11, .300), (-.08, .300))], .002, rbar(.012, .010, .003), closed=True, deg=50), CHROME); c.sy('trim', Cut(c.RS, mapped(soft([(z - .10, .235), (z + .09, .235), (z + .11, .300), (z - .08, .300)], .01), c.rf), .002).mesh, DARK)
    c.sy('trim', strip(c.RS, [c.rf(z, .330) for z in np.linspace(0, .84, 12)], .002, rbar(.012, .008, .003), deg=60), CHROME)


def tails(c):
    a, b, c_, d = c.tl.bounds; vs = lambda m0, m1, k=6: np.linspace(b + (d - b) * m0, b + (d - b) * m1, k); lu = lambda f_: a + (c_ - a) * f_; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty)
    for t in (.80, .60, .40): S('tail', [(lu(t + .10 - .25 * abs(f - .55)), vs(.12, .90, 9)[int(f * 8)]) for f in np.linspace(0, 1, 9)], .009, REDL, deg=50)
    S('brake', [(lu(.72), v) for v in vs(.42, .92)], .020, REDL); S('right', [(lu(.50), v) for v in vs(.30, .88)], .014, AMB); S('reverse', [(lu(.30), v) for v in vs(.30, .70)], .012, CLR)


def tail_lamp(c):
    """Lying triangle: slim at the lid, deeper at the corner."""
    r, s_ = c.rear, c.side; return Polygon([r(.42, .892), r(.42, .925), r(.78, .930), s_(-2.24, .950), s_(-2.20, .925), s_(-2.36, .805), r(.88, .775), r(.76, .800)]).buffer(-.008).buffer(.008)


CAR = dict(id='sclass', xf=1.775, xr=-1.441, wr=.359, arch=.396, ap=2.1, foot=.27, doors=(1.150, -.055, -1.300), width=.962, swell=.020, lip=.9705, lipw=.014, fall=.09, housing=.86, under=(.24, 1.5), cards=.45, step=None, sill=.285, sillsty=PAINT, gate=.62, apron=.560, apronR=.650, handle=.872,
    side=[(.075, .195), (.018, .235, .03), (.002, .45, 1.4), (.006, .800, .30), (.022, .890, .12), (.088, .962)], nose=((.20, .10), (.33, .015), (.48, 0), (.66, .012), (.80, .050), (.88, .10), (.962, .19)), tail=((.20, .14), (.33, .03), (.48, 0), (.66, .012), (.78, .030), (.90, .050), (.962, .055)),
    plan=dict(nose=(2.622, .46, 2.560), front=(2.230, .56), rear=(-2.440, .42), tail=-2.590, crown=.014, bow=.006), rise=lambda x: .020 * (1.0 - x) - .125 * ease((x - 1.1) / 1.50),
    house=dict(top=lambda x: 1.424 - .044 * ((x + .20) / 1.05) ** 2, screen=lambda t: 1.215 - .800 * t - .05 * t * (1 - t), side=lambda t: .865 - .255 * t + .075 * t * (1 - t), rear=lambda t: -1.900 + .800 * t - .10 * t * (1 - t), quarter=(-1.600, .420), corner=.17, round=.030, panes=(.080, .890), back=(.10, .93, .64, .53)),
    boot=dict(mid=[(-2.548, 1.024), (-2.562, 1.078, .014), (-2.25, 1.096, 1.4), (-1.840, 1.138)], half=.8705, lines=[(0, 0, 0, 1), (.44, -.004, .22, 1), (.66, -.014, .25, 1)]),
    roof=[(.405, 1.404), (.320, 1.450, .18), (-.20, 1.501, 2.0), (-.70, 1.492, 1.8), (-1.150, 1.385)], roofw=.62,
    bonnet=dict(mid=[(2.545, .806), (2.500, .868, .09), (1.90, .980, 2.4), (1.180, 1.045)], half=.8705, lift=.25, sweep=1.35, lines=[(0, .002), (.22, -.006, .25, 1), (.40, .012, .07, 1), (.62, .002, .22, 1)]),
    lamp=soft([(.525, .690), (.78, .655), (.92, .680), (.950, .780), (.86, .790), (.66, .770), (.525, .755)], .014), drl=[([(.545, .742), (.68, .755), (.84, .772), (.935, .768)], .010, False)], eyes=[(z, y, .019) for z, y in ((.62, .710), (.715, .706), (.81, .712))], blink=[([(z, .756 + .06 * (z - .72)) for z in np.linspace(.74, .92, 5)], .006)], grille=GR,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI, LOW], bumper=dict(side=[(.100, .190), (.030, .210, .02), (.004, .32, .20), (0, .48, .10), (.024, .570, .05), (.065, .590)], plan=(2.6445, .46, 2.260, .52, 1.985), width=.9645, bow=.055), bumperR=dict(side=[(.09, .22), (.030, .25, .02), (.004, .37, .10), (0, .580, .05), (.050, .640)], plan=(2.6445, .52, 2.500, .40, 1.655), width=.9645, bow=.035),
    plates=((2.6490, .275), (-2.596, .800)), face=face, back=back, belt=CHROME, beltend=-1.72, frame=CHROME, mirror=(.950, 1.075, .985), mirrorfoot=(.960, .985, .835), fin=(-1.08, 1.398), eye=(.02, 1.20, -.39),
    cabin=dict(dash=.72, top=1.000, screen=1.13, floor=.245, floor_x=(1.15, -1.70), seats=(-.06, -1.05), hip=.575, zs=.39, w=.725, leather=st(0xb89c78, .55), second=st(0x3a2c22, .55), trim=st(0x3c281a, .16)))
