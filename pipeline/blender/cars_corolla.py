"""Toyota Corolla sedan, E210. Sizes: 4630 x 1780 x 1435 mm, wheelbase 2700 mm (docs/VEHICLES.md)."""
from cars_suv import *

UP = soft([(-.37, .606), (.37, .606), (.37, .628), (-.37, .634)], .008); CI = soft([(-.665, .205), (.665, .205), (.640, .300), (.520, .430), (-.520, .430), (-.640, .300)], .03); FI = soft([(.710, .250), (.810, .275), (.827, .430), (.765, .415)], .014)


def face(c):
    ladder(c, UP, [], col=GLOSS, h=.012, frame=None, mesh=False); slats(c, CI, 6); F, ad = c.F, c.ad; S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    if c.q < 4: ad('trim', sweep([F(z, .640 + .02 * max(0, abs(z) - .25), .001) for z in np.linspace(-.42, .42, 17)], [(-.004, -.012), (-.005, .003), (-.002, .007), (.002, .007), (.005, .003), (.004, -.012)], (1, 0, 0), deg=40), CHROME)
    S('head', [c.fr(*p) for p in LineString([(.735, .300), (.752, .415)]).segmentize(.05).coords], -.012, .014, .012, LED); lip(c, 0.198, 0.77)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.25, .880), v) for v in np.linspace(c.rear(.47, .88)[1], c.mid, 9)], .003, rbar(.022, .010, .004, 3), deg=60), CHROME)
    c.sy('trim', strip(c.RS, [c.rf(z, .425) for z in np.linspace(.66, .80, 5)], .0015, rbar(.030, .006, .002), deg=60), st(0x7a0709, .15)); diffuser(c, [(-.72, .18), (.72, .18), (.60, .330), (-.60, .330)], fins=4)


def tails(c):
    a, b, c_, d = c.tl.bounds; vs = lambda m0, m1, k=8: np.linspace(b + (d - b) * m0, b + (d - b) * m1, k); lu = lambda f_: a + (c_ - a) * f_; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty)
    S('tail', [(lu(.30 + .32 * t), v) for t, v in zip(np.linspace(1, 0, 11), vs(.08, .94, 11))], .010, REDL, deg=50); S('brake', [(lu(.52 + .22 * t), v) for t, v in zip(np.linspace(1, 0, 8), vs(.18, .86))], .016, REDL); S('right', [(lu(.72 + .12 * t), v) for t, v in zip(np.linspace(1, 0, 6), vs(.16, .55, 6))], .010, AMB); S('reverse', [(lu(.62), v) for v in vs(.60, .84, 5)], .012, CLR)


def tail_lamp(c):
    """Slim and long, it runs far round the corner."""
    r, s_ = c.rear, c.side; return Polygon([r(.46, .852), r(.46, .888), r(.74, .914), s_(-1.86, .935), s_(-1.92, .895), s_(-2.06, .845), r(.78, .808), r(.62, .826)]).buffer(-.008).buffer(.008)


CAR = dict(id='corolla', xf=1.380, xr=-1.320, wr=.317, arch=.355, ap=2.15, foot=.245, doors=(.900, -.130, -1.110), width=.875, swell=.022, lip=.8835, lipw=.016, fall=.09, housing=.80, under=(.20, 1.36), cards=.40, step=None, sill=.250, sillsty=PAINT, gate=.60, apron=.545, apronR=.640, handle=.772,
    side=[(.066, .165), (.016, .205, .03), (.006, .36, .9), (.000, .56, .6), (.016, .690, .10), (.034, .780, .12), (.086, .868)], nose=((.17, .10), (.30, .015), (.45, 0), (.60, .012), (.70, .045), (.78, .10), (.868, .18)), tail=((.17, .14), (.30, .03), (.45, 0), (.60, .006), (.70, .028), (.80, .060), (.868, .074)),
    plan=dict(nose=(2.290, .40, 2.225), front=(1.920, .56), rear=(-2.168, .38), tail=-2.295, crown=.012, bow=.005), rise=lambda x: (.035 if x > 1 else .043) * (1.0 - x) - .118 * ease((x - .92) / 1.40),
    house=dict(top=lambda x: 1.364 - .050 * ((x + .30) / .82) ** 2, screen=lambda t: .995 - .860 * t - .05 * t * (1 - t), side=lambda t: .792 - .228 * t + .070 * t * (1 - t), rear=lambda t: -1.745 + .745 * t - .18 * t * (1 - t), quarter=(-1.330, .270), bow=(-1.500, -.93, 1.5), kick=(-1.225, -1.500, .46), corner=.13, round=.030, panes=(.085, .885), back=(.10, .93, .60, .49)),
    boot=dict(mid=[(-2.229, .998), (-2.246, 1.066, .012), (-2.04, 1.072, 1.0), (-1.685, 1.096)], half=.7905, lines=[(0, 0, 0, 1), (.40, -.004, .20, 1), (.58, -.012, .25, 1)]),
    roof=[(.125, 1.344), (.051, 1.389, .16), (-.34, 1.434, 1.6), (-.74, 1.419, 1.2), (-1.010, 1.316)], roofw=.56,
    bonnet=dict(mid=[(2.224, .652), (2.172, .718, .10), (1.65, .850, 2.0), (.920, .958)], half=.7905, lift=.35, sweep=1.65, lines=[(0, -.004), (.20, -.002, .25, 1), (.38, .013, .07, 1), (.58, .002, .20, 1)]),
    lamp=soft([(.420, .612), (.66, .584), (.82, .600), (.866, .690), (.790, .684), (.62, .650), (.420, .640)], .010), drl=[([(.44, .626), (.62, .608), (.78, .606), (.835, .640)], .009, False)], eyes=[(z, y, .014) for z, y in ((.60, .627), (.68, .635), (.76, .650))], blink=[([(z, .664 + .14 * (z - .72)) for z in np.linspace(.72, .845, 5)], .007)], grille=UP,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI], bumper=dict(flush=1.92, side=[(.100, .160), (.030, .180, .02), (.004, .29, .20), (0, .44, .10), (.030, .540, .05), (.075, .560)], plan=(2.3145, .42, 1.940, .50, 1.565), width=.875, bow=.050), bumperR=dict(flush=2.168, side=[(.09, .19), (.030, .22, .02), (.004, .34, .10), (0, .600, .02), (.012, .627, .006), (.030, .635)], plan=(2.3145, .50, 2.200, .34, 1.500), width=.874, bow=.035),
    plates=((2.3195, .345), (-2.295, .765)), face=face, back=back, belt=GLOSS, beltend=-1.27, frame=GLOSS, mirror=(.765, .985, .915), mirrorfoot=(.770, .898, .762), fin=(-1.00, 1.334), eye=(-.08, 1.15, -.36),
    cabin=dict(dash=.47, top=.905, screen=.88, floor=.205, floor_x=(.90, -1.48), seats=(-.17, -.94), hip=.515, zs=.36, w=.655, leather=st(0x26272a, .8), second=st(0x34353a, .8), trim=st(0x1b1c1e, .3)))
