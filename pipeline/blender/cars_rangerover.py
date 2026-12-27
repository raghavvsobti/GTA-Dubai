"""Land Rover Range Rover, L460. Sizes: 5052 x 2047 x 1870 mm, wheelbase 2997 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.585, .915), (.585, .915), (.590, 1.030), (-.590, 1.036)], .014); CI = soft([(-.80, .430), (.80, .430), (.74, .560), (.55, .600), (-.55, .600), (-.74, .560)], .02)


def face(c):
    ladder(c, GR, [.944, .975, 1.006], h=.013, frame=SATIN, fw=.5, mesh=False); slats(c, CI, 4); F, ad = c.F, c.ad; S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    S('trim', [c.fr(z, y) for z, y in LineString([(0, .625), (.60, .625), (.85, .570)]).segmentize(.06).coords], .002, .014, .012, SATIN); blade(c, 0.385, 0.66)
    if c.q < 3: [c.sy('trim', strip(c.B, [c.side(x, y) for y in np.linspace(.70, .985, 7)], .001, rbar(.034, .014, .005, 3), deg=60), SATIN) for x in (.80, .725, .650)]; c.sy('trim', strip(c.B, [c.side(x, .545) for x in np.linspace(1.08, -.80, 12)], .002, rbar(.020, .012, .004), deg=60), SATIN) # three upright blades on the front door


def back(c): # dark panel across the tailgate, the lamps hide in it when they are off
    c.sy('trim', Cut(c.B, mapped(rect(.001, .955, .80, 1.075), c.rear), .002).mesh, GLOSS); blade(c, 0.445, 0.68, rear=True); c.sy('trim', strip(c.RS, [c.rf(z, .64) for z in np.linspace(.66, .84, 5)], .0015, rbar(.030, .006, .002), deg=60), st(0x7a0709, .15))


def tails(c):
    a, b, c_, d = c.tl.bounds; vm = c.rear(.93, .9)[1]; U = lambda f0, f1, k=9: np.linspace(a + (c_ - a) * f0, a + (c_ - a) * f1, k); S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty); q = b + (d - b) * .5
    S('tail', [(u, q) for u in U(.06, .94, 13)], .016, REDL); S('brake', [(u, b + (d - b) * .26) for u in U(.60, .92)], .022, REDL); S('right', [(u, b + (d - b) * .26) for u in U(.32, .56)], .020, AMB); S('reverse', [(u, b + (d - b) * .26) for u in U(.10, .27)], .020, CLR)


CAR = dict(id='rangerover', xf=1.651, xr=-1.346, wr=.400, arch=.452, ap=2.15, foot=.36, doors=(1.000, -.110, -1.180), width=.985, swell=.016, lip=1.0175, lipw=.022, fall=.10, housing=.88, sill=.460, sillsty=BLK, gate=.80, apron=.700, apronR=.720, step=None, handle=.985, cards=.55,
    side=[(.070, .355), (.014, .405, .02), (.002, .68, 1.8), (.004, .965, .35), (.024, 1.075, .10), (.095, 1.140)], nose=((.36, .06), (.60, .010), (.80, 0), (.98, .012), (1.06, .040), (1.10, .075), (1.14, .14)), tail=((.36, .06), (.60, .012), (.80, 0), (1.00, .008), (1.14, .035)),
    plan=dict(nose=(2.482, .56, 2.450), front=(2.250, .34), rear=(-2.300, .36), tail=-2.490, crown=.010, bow=.006), rise=lambda x: .006 + (1.0 - x) * .006,
    house=dict(top=lambda x: 1.782 - .020 * ((x + .55) / 1.25) ** 2, screen=lambda t: 1.080 - .790 * t - .05 * t * (1 - t), side=lambda t: .858 - .160 * t + .060 * t * (1 - t), rear=lambda t: -2.440 + .330 * t - .08 * t * (1 - t), quarter=(-2.120, .165), corner=.17, round=.030, panes=(.060, .900)), blackpillars=True, beltend=-2.18, belt=GLOSS,
    roof=[(.265, 1.766), (.190, 1.818, .14), (-.25, 1.862, 1.6), (-1.25, 1.856, 2.8), (-2.02, 1.812, .14), (-2.095, 1.745)], roofw=.69, spoiler=(-1.965, 1.822, .600),
    bonnet=dict(mid=[(2.430, 1.082), (2.385, 1.150, .065), (1.80, 1.206, 2.8), (1.050, 1.236)], half=.8705, sweep=1.10, lines=[(0, -.004), (.30, -.004, .20, 1), (.44, .008, .08, 1), (.64, .004, .20, 1)]),
    lamp=soft([(.660, .925), (.90, .918), (.965, .935), (.972, 1.030), (.90, 1.046), (.660, 1.044)], .012), drl=[([(.678, 1.024), (.676, .944), (.90, .938), (.950, .950), (.955, 1.012)], .010, False)], eyes=[(z, .985, .024) for z in (.725, .795, .865)], blink=[([(z, 1.030) for z in np.linspace(.72, .93, 6)], .006)], grille=GR,
    taillamp=lamp_box(.835, .745, 1.075, -2.335, .0), taillight=tails, tailglass=st(0x2a0405, .04, 0, .45), openings=[CI], bumper=dict(side=[(.10, .335), (.040, .36, .02), (.004, .48, .10), (0, .640, .06), (.024, .690, .03), (.075, .708)], plan=(2.5260, .60, 2.300, .36, 1.850), width=1.012, bow=.030), bumperR=dict(side=[(.10, .38), (.030, .41, .02), (.004, .52, .10), (0, .690, .02), (.060, .715)], plan=(2.5260, .56, 2.340, .36, 1.545), width=1.012, bow=.018),
    plates=((2.5310, .500), (-2.4975, .860)), face=face, back=back, mirror=(.800, 1.285, 1.065), mirrorfoot=(.815, 1.178, .870), fin=(-1.82, 1.836), eye=(-.02, 1.50, -.43),
    cabin=dict(dash=.66, top=1.170, screen=1.02, floor=.47, floor_x=(1.00, -2.15), seats=(-.08, -.94), hip=.86, zs=.42, w=.78, leather=st(0xb59a7c, .55), second=st(0x3a2c24, .6), trim=st(0x2a211b, .18)))
