"""Toyota Camry, XV70. Sizes: 4885 x 1840 x 1445 mm, wheelbase 2825 mm (docs/VEHICLES.md)."""
from cars_suv import *

UP = soft([(-.42, .592), (.42, .592), (.42, .634), (-.42, .640)], .012); CI = soft([(-.80, .215), (.80, .215), (.70, .390), (.585, .520), (-.585, .520), (-.70, .390)], .035); FI = soft([(.835, .270), (.880, .270), (.905, .480), (.850, .470)], .014)


def face(c):
    ladder(c, UP, [.613], col=GLOSS, h=.014, frame=None, mesh=False); slats(c, CI, 11); F, ad = c.F, c.ad; S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    if c.q < 4: ad('trim', sweep([F(z, .650 + .02 * max(0, abs(z) - .3), .001) for z in np.linspace(-.46, .46, 17)], [(-.007, -.012), (-.008, .003), (-.003, .009), (.003, .009), (.008, .003), (.007, -.012)], (1, 0, 0), deg=40), CHROME)
    S('trim', [c.fr(*p) for p in LineString([(.612, .515), (.727, .395), (.822, .230)]).segmentize(.03).coords], .003, .014, .012, CHROME); lip(c, 0.205, 0.8)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.38, .905), v) for v in np.linspace(c.rear(.60, .90)[1], c.mid, 9)], .003, rbar(.034, .012, .005, 3), deg=60), CHROME)
    c.sy('trim', strip(c.RS, [c.rf(z, .435) for z in np.linspace(.66, .80, 5)], .0015, rbar(.030, .006, .002), deg=60), st(0x7a0709, .15)); ad = c.ad; diffuser(c, [(-.70, .19), (.70, .19), (.66, .300), (.56, .345), (-.56, .345), (-.66, .300)], fins=4)
    if c.q < 3: c.sy('trim', lathe([(.034, 0), (.036, -.05), (.040, -.052), (.041, -.046), (.041, .03)], 20 if c.fine else 10, axis=0, at=(-2.40, .255, .60)), CHROME)


def tails(c):
    a, b, c_, d = c.tl.bounds; vs = lambda m0, m1, k=7: np.linspace(b + (d - b) * m0, b + (d - b) * m1, k); lu = lambda f_: a + (c_ - a) * f_; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty)
    S('tail', [(lu(.84), v) for v in vs(.18, .94, 9)] + [(lu(f), v) for f, v in zip(np.linspace(.78, .22, 4), vs(.955, .985, 4))], .012, REDL, deg=50); S('brake', [(lu(.62), v) for v in vs(.22, .88)], .020, REDL); S('right', [(lu(.40), v) for v in vs(.30, .88)], .014, AMB); S('reverse', [(lu(.20), v) for v in vs(.36, .86)], .014, CLR)


def tail_lamp(c):
    """Lamp of the Camry: pointed towards the lid, high at the side."""
    r, s_ = c.rear, c.side; return Polygon([r(.60, .862), r(.60, .925), r(.78, .950), s_(-2.02, .960), s_(-2.06, .925), s_(-2.24, .800), r(.80, .770)]).buffer(-.010).buffer(.010)


CAR = dict(id='camry', xf=1.4775, xr=-1.3475, wr=.334, arch=.374, ap=2.15, foot=.255, doors=(.950, -.150, -1.160), width=.905, swell=.020, lip=.9135, lipw=.016, fall=.09, housing=.80, under=(.21, 1.4), cards=.40, step=None, sill=.262, sillsty=PAINT, gate=.62, apron=.560, apronR=.665, handle=.795,
    side=[(.070, .172), (.016, .215, .03), (.002, .40, 1.2), (.012, .690, .30), (.030, .800, .10), (.086, .885)], nose=((.17, .10), (.30, .015), (.45, 0), (.62, .015), (.74, .055), (.82, .11), (.885, .19)), tail=((.17, .14), (.30, .03), (.45, 0), (.62, .015), (.70, .035), (.82, .055), (.885, .054)),
    plan=dict(nose=(2.418, .42, 2.36), front=(2.06, .52), rear=(-2.270, .36), tail=-2.392, crown=.012, bow=.005), rise=lambda x: .034 * (1.0 - x) + .010 * ease((-1.2 - x) / .9) - .118 * ease((x - 1.0) / 1.45),
    house=dict(top=lambda x: 1.372 - .046 * ((x + .28) / .85) ** 2, screen=lambda t: 1.030 - .815 * t - .05 * t * (1 - t), side=lambda t: .822 - .232 * t + .070 * t * (1 - t), rear=lambda t: -1.800 + .690 * t - .10 * t * (1 - t), quarter=(-1.480, .330), corner=.16, round=.030, panes=(.085, .885), back=(.10, .93, .60, .50)),
    boot=dict(mid=[(-2.350, .996), (-2.364, 1.056, .012), (-2.10, 1.064, 1.2), (-1.740, 1.094)], half=.8205, lines=[(0, 0, 0, 1), (.42, -.004, .20, 1), (.62, -.012, .25, 1)]),
    roof=[(.205, 1.350), (.130, 1.396, .16), (-.30, 1.443, 1.6), (-.72, 1.430, 1.3), (-1.110, 1.325)], roofw=.58,
    bonnet=dict(mid=[(2.352, .668), (2.300, .735, .10), (1.75, .868, 2.0), (.985, .975)], half=.8205, lift=.35, sweep=1.55, lines=[(0, -.006), (.24, -.004, .25, 1), (.44, .012, .08, 1), (.62, .002, .20, 1)]),
    lamp=soft([(.445, .612), (.70, .588), (.86, .622), (.892, .716), (.800, .706), (.62, .668), (.445, .650)], .012), drl=[([(.47, .640), (.62, .656), (.78, .692), (.875, .708)], .009, False), ([(.47, .619), (.69, .600), (.84, .628)], .008, False)], eyes=[(z, y, .017) for z, y in ((.60, .632), (.69, .636), (.78, .652))], blink=[([(z, .676 + .16 * (z - .74)) for z in np.linspace(.74, .87, 5)], .008)], grille=UP,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI], bumper=dict(side=[(.100, .165), (.030, .185, .02), (.004, .30, .20), (0, .46, .10), (.030, .555, .05), (.075, .575)], plan=(2.4425, .42, 2.075, .50, 1.672), width=.9075, bow=.050), bumperR=dict(side=[(.09, .20), (.030, .23, .02), (.004, .36, .10), (0, .590, .05), (.050, .655)], plan=(2.4425, .50, 2.330, .34, 1.545), width=.9075, bow=.035),
    plates=((2.4475, .360), (-2.396, .790)), face=face, back=back, belt=CHROME, beltend=-1.53, frame=CHROME, mirror=(.790, 1.000, .945), mirrorfoot=(.800, .915, .790), fin=(-1.04, 1.336), eye=(-.12, 1.16, -.37),
    cabin=dict(dash=.52, top=.925, screen=.94, floor=.215, floor_x=(.95, -1.55), seats=(-.20, -.98), hip=.520, zs=.37, w=.68, leather=st(0x2a2725, .55), second=st(0x3a3532, .6), trim=st(0x2d2a28, .18)))

if __name__ == '__main__':
    import sys
    a = sys.argv[1:]; C = build(CAR); print(C.tris(), sum(C.tris().values())); C.write(a[0] + '/camry', a[1] + '/camry')
