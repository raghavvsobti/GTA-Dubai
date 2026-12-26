"""GMC Yukon, fifth generation of 2021. Sizes: 5334 x 2057 x 1943 mm, wheelbase 3071 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.520, .775), (.520, .775), (.610, .850), (.620, 1.095), (.590, 1.125), (-.590, 1.125), (-.620, 1.095), (-.610, .850)], .035); CI = soft([(-.66, .420), (.66, .420), (.66, .530), (-.66, .530)], .02); FI = soft([(.780, .450), (.945, .465), (.945, .655), (.780, .655)], .025)


def face(c):
    ladder(c, GR, [.845, .915, .985, 1.055], col=CHROME, h=.030, fw=1.25); slats(c, CI, 3); S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    S('head', [c.fr(z, .585) for z in np.linspace(.800, .925, 5)], -.012, .034, .008, LED); c.q < 3 and c.sy('trim', strip(c.BS, [c.fr(*p) for p in dense(FI.buffer(.007), .05).simplify(.002).exterior.coords[:-1]], .0045, rbar(.014, .010, .003, 2), closed=True, deg=60), SATIN); blade(c, .365, .66)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.55, 1.105), v) for v in np.linspace(c.rear(.66, 1.08)[1], c.mid, 9)], .004, rbar(.050, .016, .006, 3), deg=60), CHROME); blade(c, .415, .66, rear=True); c.sy('trim', strip(c.RS, [c.rf(z, .60) for z in np.linspace(.70, .86, 5)], .0015, rbar(.036, .006, .002), deg=60), st(0x7a0709, .15))
    if c.q < 3: [c.sy('trim', lathe([(.036, 0), (.039, -.06), (.044, -.062), (.045, -.056), (.045, .03)], 18 if c.fine else 10, axis=0, at=(-2.62, .375, z)), CHROME) for z in (.72, .82)]


def tails(c): # tall upright lamp: bright edge like a C, brake bar inside
    a, b, c_, d = c.tl.bounds; U = lambda f0, f1, k=9: np.linspace(a + (c_ - a) * f0, a + (c_ - a) * f1, k); S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty); v = lambda f: b + (d - b) * f
    S('tail', [(u, v(.80)) for u in U(.05, .95, 13)], .018, REDL); S('tail', [(u, v(.50)) for u in U(.05, .95, 13)], .012, REDL); S('brake', [(u, v(.24)) for u in U(.56, .94)], .026, REDL); S('right', [(u, v(.24)) for u in U(.32, .50)], .024, AMB); S('reverse', [(u, v(.24)) for u in U(.08, .26)], .024, CLR)


CAR = dict(id='yukon', xf=1.682, xr=-1.389, wr=.405, arch=.466, ap=2.6, doors=(1.080, -.025, -1.180), width=.982, swell=.022, lip=1.0235, lipw=.026, fall=.09, housing=.90, sill=.490, gate=.78, apron=.745, apronR=.755, step=.400, handle=1.055, cards=.57, brighthandles=False,
    side=[(.055, .375), (.010, .425, .02), (.002, .70, 1.8), (.006, 1.040, .20), (.024, 1.120, .10), (.100, 1.195)], nose=((.38, .05), (.70, .008), (.85, 0), (1.04, .014), (1.12, .034), (1.165, .070), (1.195, .12)), tail=((.38, .05), (.75, .008), (.95, 0), (1.12, .008), (1.195, .030)),
    plan=dict(nose=(2.612, .56, 2.590), front=(2.450, .24), rear=(-2.500, .20), tail=-2.608, crown=.010, bow=.004), rise=lambda x: .006 + (1.0 - x) * .006,
    house=dict(top=lambda x: 1.862 - .012 * ((x + .8) / 1.4) ** 2, screen=lambda t: 1.215 - .800 * t - .05 * t * (1 - t), side=lambda t: .872 - .148 * t + .060 * t * (1 - t), rear=lambda t: -2.575 + .300 * t - .07 * t * (1 - t), quarter=(-2.215, .080), corner=.15, round=.045), belt=CHROME, beltend=-2.24, frame=CHROME,
    roof=[(.405, 1.846), (.330, 1.898, .13), (-.15, 1.934, 1.8), (-1.45, 1.932, 3.0), (-2.215, 1.892, .12), (-2.290, 1.825)], roofw=.72, rails=(-.05, -2.05), spoiler=(-2.160, 1.898, .660),
    bonnet=dict(mid=[(2.558, 1.150), (2.515, 1.225, .060), (1.95, 1.272, 2.8), (1.180, 1.298)], half=.8625, sweep=1.10, lines=[(0, .010), (.30, .012, .12, 1), (.40, .000, .05, -1), (.62, .010, .14, 1)]),
    lamp=soft([(.672, .815), (.90, .812), (.958, .835), (.968, 1.085), (.92, 1.108), (.672, 1.108)], .016), drl=[([(.900, 1.078), (.700, 1.078), (.698, .845), (.900, .842)], .020, True)], eyes=[(.790, 1.005, .034), (.790, .915, .034)], blink=[([(.925, y) for y in np.linspace(.875, 1.050, 5)], .014)], grille=GR,
    taillamp=lamp_box(.805, .800, 1.140, -2.42, .0), taillight=tails, openings=[CI, FI], bumper=dict(side=[(.10, .330), (.040, .355, .02), (.004, .48, .10), (0, .690, .06), (.024, .732, .03), (.070, .750)], plan=(2.6670, .60, 2.465, .24, 1.905), width=1.0185, bow=.022), bumperR=dict(side=[(.10, .37), (.030, .40, .02), (.004, .52, .10), (0, .715, .02), (.060, .745)], plan=(2.6670, .58, 2.560, .20, 1.610), width=1.0185, bow=.012),
    plates=((2.6720, .600), (-2.6175, .930)), face=face, back=back, mirror=(.860, 1.345, 1.085), mirrorfoot=(.875, 1.232, .890), fin=(-1.85, 1.918), eye=(.08, 1.56, -.45),
    cabin=dict(dash=.78, top=1.235, screen=1.16, floor=.52, floor_x=(1.10, -2.32), seats=(.02, -.86), hip=.92, zs=.45, w=.79, leather=st(0x3a3532, .55), second=st(0x4a4038, .6), trim=st(0x33261c, .18)))
