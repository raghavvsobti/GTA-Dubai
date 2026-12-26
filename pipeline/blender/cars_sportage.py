"""Kia Sportage, NQ5. Sizes: 4660 x 1865 x 1660 mm, wheelbase 2755 mm (docs/VEHICLES.md)."""
from cars_suv import *

UP = soft([(-.600, .790), (.600, .790), (.625, .845), (-.625, .850)], .012); CI = soft([(-.56, .310), (.56, .310), (.635, .470), (.600, .600), (-.600, .600), (-.635, .470)], .03); MID = soft([(-.545, .655), (.545, .655), (.560, .755), (-.560, .755)], .02); FI = soft([(.730, .345), (.865, .390), (.870, .470), (.760, .455)], .016); GR = UP


def face(c): # slim dark band between the lamps, wide net below
    ladder(c, UP, [], col=GLOSS, frame=None, mesh=False); F, ad = c.F, c.ad; c.sy('trim', Cut(c.B, mapped(half(MID), c.front), .001).mesh, GLOSS); S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    if c.q < 4: ad('trim', sweep([F(z, .772 + .012 * ease((abs(z) - .22) / .06), .001) for z in np.linspace(-.60, .60, 21)], [(-.006, -.012), (-.006, .004), (-.002, .009), (.002, .009), (.006, .004), (.006, -.012)], (1, 0, 0), deg=40), SATIN)
    slats(c, CI, 9); S('trim', [c.fr(z, y) for z, y in LineString([(.655, .600), (.690, .470), (.610, .300)]).segmentize(.05).coords], .003, .020, .013, SATIN); blade(c, .262, .50, h=.05)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.2, .995), v) for v in np.linspace(c.rear(.56, 1.0)[1], c.mid, 11)], .002, rbar(.028, .012, .004, 3), deg=60), GLOSS); diffuser(c, [(-.74, .26), (.74, .26), (.66, .440), (-.66, .440)], sty=PLAS); blade(c, .340, .50, h=.08, rear=True); c.sy('trim', strip(c.RS, [c.rf(z, .53) for z in np.linspace(.66, .80, 5)], .0015, rbar(.030, .006, .002), deg=60), st(0x7a0709, .15))


def tails(c): # bent lamp, its light line turns down
    r, s_ = c.rear, c.side; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.010, rbar(w, .010, .003), deg=60, **k), sty)
    S('tail', [r(z, .993) for z in np.linspace(.56, .70, 6)] + [r(.745, .960), r(.770, .900)], .012, REDL); S('tail', [s_(x, y) for x, y in ((-2.04, 1.010), (-2.11, .960), (-2.17, .895))], .012, REDL); S('brake', [r(z, .965) for z in np.linspace(.62, .71, 5)], .012, REDL); S('right', [s_(x, y) for x, y in ((-2.09, 1.005), (-2.15, .960))], .012, AMB); S('reverse', [r(z, y) for z, y in ((.660, .935), (.735, .895))], .014, CLR)


def tail_lamp(c):
    r, s_ = c.rear, c.side; return Polygon([r(.53, .978), r(.53, 1.012), r(.76, 1.022), s_(-1.95, 1.052), s_(-1.95, 1.030), s_(-2.13, .872), r(.80, .855), r(.720, .862), r(.620, .950)]).buffer(-.008).buffer(.008)


CAR = dict(id='sportage', xf=1.435, xr=-1.320, wr=.355, arch=.402, ap=2.15, foot=.32, doors=(.940, -.115, -1.130), width=.896, swell=.026, lip=.9265, lipw=.026, fall=.09, housing=.82, under=(.25, 1.36), cards=.46, step=None, cladding=PLAS, sill=.375, sillsty=PLAS, gate=.70, apron=.595, apronR=.640, handle=.910,
    side=[(.066, .245), (.016, .295, .03), (.004, .47, .9), (.000, .74, .9), (.014, .875, .10), (.028, .930, .08), (.095, 1.000)], nose=((.25, .08), (.42, .012), (.58, 0), (.78, .010), (.88, .034), (.94, .075), (1.000, .15)), tail=((.25, .10), (.45, .02), (.62, 0), (.84, .008), (.95, .030), (1.000, .048)),
    plan=dict(nose=(2.290, .46, 2.232), front=(2.030, .44), rear=(-2.150, .36), tail=-2.283, crown=.010, bow=.008), rise=lambda x: .006 + (1.0 - x) * .022 + .026 * ease((-1.0 - x) / .8) - .066 * ease((x - 1.0) / 1.2),
    house=dict(top=lambda x: 1.542 - .034 * ((x + .45) / 1.05) ** 2, screen=lambda t: 1.030 - .850 * t - .05 * t * (1 - t), side=lambda t: .798 - .172 * t + .066 * t * (1 - t), rear=lambda t: -2.225 + .530 * t - .10 * t * (1 - t), quarter=(-1.880, .420), corner=.19, round=.026, panes=(.080, .895)), belt=CHROME, beltend=-1.90,
    roof=[(.175, 1.522), (.100, 1.570, .15), (-.32, 1.618, 1.6), (-1.05, 1.606, 2.2), (-1.650, 1.544, .14), (-1.725, 1.482)], roofw=.60, rails=(-.24, -1.48), spoiler=(-1.610, 1.554, .545),
    bonnet=dict(mid=[(2.232, .872), (2.188, .940, .080), (1.70, 1.022, 2.4), (.985, 1.080)], half=.7985, sweep=1.30, lines=[(0, -.004), (.26, -.002, .16, 1), (.44, .016, .08, 1), (.62, .006, .20, 1)]),
    lamp=soft([(.640, .735), (.720, .625), (.800, .600), (.862, .720), (.885, .855), (.76, .862), (.645, .838)], .012), drl=[([(.880, .842), (.800, .800), (.752, .720), (.790, .622)], .013, False)], eyes=[(.700, .800, .020), (.715, .745, .020), (.745, .690, .018)], blink=[([(.862, y) for y in np.linspace(.735, .815, 4)], .009)], grille=UP, follow=True,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI], bumper=dict(side=[(.100, .210), (.036, .235, .02), (.004, .34, .15), (0, .500, .08), (.024, .575, .04), (.064, .604)], plan=(2.3295, .46, 2.050, .42, 1.615), width=.9205, bow=.040), bumperR=dict(side=[(.10, .27), (.030, .30, .02), (.004, .41, .10), (0, .580, .04), (.055, .630)], plan=(2.3295, .52, 2.190, .34, 1.500), width=.9205, bow=.030),
    plates=((2.3345, .455), (-2.3340, .575)), face=face, back=back, mirror=(.760, 1.140, .980), mirrorfoot=(.770, 1.040, .795), fin=(-1.40, 1.590), eye=(-.05, 1.33, -.38),
    cabin=dict(dash=.58, top=1.020, screen=.93, floor=.36, floor_x=(.95, -1.95), seats=(-.12, -.92), hip=.70, zs=.38, w=.70, leather=st(0x3a3a3d, .7), second=st(0x4d4b49, .7), trim=st(0x1c1d1f, .2)))
