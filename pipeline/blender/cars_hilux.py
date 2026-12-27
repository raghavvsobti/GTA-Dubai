"""Toyota Hilux double cab, eighth generation with the face of 2021. Sizes: 5325 x 1855 x 1815 mm, wheelbase 3085 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.515, .560), (.515, .560), (.600, .690), (.545, .945), (-.545, .945), (-.600, .690)], .03); LOW = soft([(-.440, .445), (.440, .445), (.590, .640), (.570, .760), (-.570, .760), (-.590, .640)], .02); FI = soft([(.715, .480), (.850, .500), (.862, .640), (.760, .640)], .02)


def face(c):
    A_, B_ = c.F, c.Fb; base = lambda z, y: max(A_(z, y)[0], B_(z, min(y, .700))[0] - max(0, y - .700) * .16); c.F = lambda z, y, o=0.: A([base(z, y) + o, y, z]); g = soft([(-.440, .450), (.440, .450), (.590, .630), (.560, .955), (-.560, .955), (-.590, .630)], .04)
    ladder(c, g, [.545, .640, .735, .870], col=BLK, h=.014, frame=CHROME, fw=1.05); c.q < 3 and c.ad('trim', sweep([c.F(z, .800, -.006) for z in np.linspace(-.55, .55, 13)], [(-.024, -.03), (-.024, .006), (-.016, .014), (.016, .014), (.024, .006), (.024, -.03)], (1, 0, 0), deg=40), GLOSS)
    c.sy('head', strip(c.BS, [c.fr(z, .570) for z in np.linspace(.750, .845, 5)], -.012, rbar(.028, .008, .003, 3), deg=60), LED); blade(c, .385, .44)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.58, 1.040), v) for v in np.linspace(c.rear(.13, 1.03)[1], c.mid, 5)], .004, rbar(.050, .018, .006, 3), deg=60), BLK); c.sy('trim', Cut(c.RS, mapped(half(rect(-.72, .600, .72, .700)), c.rf), .003).mesh, BLK)
    if c.q < 4: # sports bar behind the cab
        P = lambda s_: [(-1.62, 1.150, s_ * .775), (-1.30, 1.330, s_ * .745), (-1.02, 1.430, s_ * .700), (-.96, 1.440, s_ * .640)]; c.ad('trim', tube([*P(1), (-.955, 1.442, 0), *P(-1)[::-1]], .032, 12 if c.fine else 6), CHROME); c.sy('trim', tube([(-1.02, 1.12, .765), (-1.02, 1.42, .705)], .026, 10 if c.fine else 5), CHROME)
    c.ad('brake', rbox(.012, .018, .26, .004, (-.700, 1.715, 0)), REDL)


def tails(c):
    a, b, c_, d = c.tl.bounds; U = lambda f0, f1, k=9: np.linspace(a + (c_ - a) * f0, a + (c_ - a) * f1, k); S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty); v = lambda f: b + (d - b) * f
    S('tail', [(u, v(.80)) for u in U(.06, .94, 13)] + [(u, v(f)) for u, f in zip(U(.95, .95, 3), (.6, .4, .2))], .014, REDL, deg=50); S('brake', [(u, v(.45)) for u in U(.62, .86)], .034, REDL); S('right', [(u, v(.45)) for u in U(.36, .56)], .034, AMB); S('reverse', [(u, v(.45)) for u in U(.10, .30)], .034, CLR)


CAR = dict(id='hilux', xf=1.6825, xr=-1.4025, wr=.385, arch=.438, ap=2.2, doors=(1.075, .065, -.690), width=.874, swell=.034, lip=.9225, lipw=.026, fall=.12, housing=.80, sill=.480, gate=.745, apron=.755, apronR=.735, step=.400, handle=1.015, cards=.56,
    side=[(.060, .395), (.014, .445, .02), (.004, .62, 1.0), (.012, .940, .12), (.030, 1.020, .10), (.080, 1.110)], nose=((.38, .06), (.70, .010), (.80, 0), (.92, .018), (1.00, .050), (1.06, .100), (1.110, .160)), tail=((.38, .05), (.70, .010), (.85, 0), (1.110, .006)),
    plan=dict(nose=(2.605, .44, 2.555), front=(2.390, .40), rear=(-2.500, .10), tail=-2.578, crown=.006, bow=.002), rise=lambda x: .006 + (1.0 - x) * .012 * (x > -.8) + .0216 * (x <= -.8) - .060 * ease((x - 1.45) / 1.0),
    house=dict(top=lambda x: 1.722 - .018 * ((x + .05) / .75) ** 2, screen=lambda t: 1.215 - .860 * t - .05 * t * (1 - t), side=lambda t: .782 - .140 * t + .060 * t * (1 - t), rear=lambda t: -.800 + .110 * t - .03 * t * (1 - t), quarter=(-.9, 0), corner=.13, panes=(.080, .900), back=(.14, .86, .56, .52)), belt=None, beltend=-.70,
    under=(.40, 1.05), bed=dict(x0=-.850, x1=-2.500, w=.715, floor=.690),
    roof=[(.345, 1.706), (.270, 1.758, .14), (.02, 1.798, 1.6), (-.36, 1.794, 1.2), (-.660, 1.732)], roofw=.63,
    bonnet=dict(mid=[(2.545, .985), (2.500, 1.055, .07), (2.00, 1.140, 2.4), (1.180, 1.196)], half=.7965, sweep=1.40, lines=[(0, -.008), (.24, -.006, .20, 1), (.42, .016, .09, 1), (.60, .006, .18, 1)]),
    lamp=soft([(.600, .855), (.80, .845), (.852, .870), (.868, .985), (.76, .985), (.600, .955)], .012), drl=[([(.618, .940), (.74, .962), (.850, .970)], .009, False)], eyes=[(.680, .900, .025), (.775, .905, .025)], blink=[([(z, .870 + .04 * (z - .70)) for z in np.linspace(.70, .84, 4)], .007)], grille=GR,
    taillamp=lamp_box(.770, .790, 1.115, -2.445, .0), taillight=tails, openings=[LOW, FI], bumper=dict(side=[(.11, .345), (.045, .37, .02), (.004, .50, .10), (0, .680, .06), (.028, .735, .03), (.075, .760)], plan=(2.6625, .48, 2.400, .38, 1.900), width=.9165, bow=.045), bumperR=dict(side=[(.08, .47), (.020, .49, .02), (0, .56, .10), (0, .690, .02), (.050, .715)], plan=(2.6625, .60, 2.600, .12, 1.620), width=.9100, bow=.012, sty=st(0xc4c7ca, .22, .9)),
    plates=((2.6675, .520), (-2.6685, .610)), face=face, back=back, mirror=(.905, 1.245, .985), mirrorfoot=(.925, 1.140, .790), fin=None, follow=True, eye=(.14, 1.46, -.38),
    cabin=dict(dash=.78, top=1.140, screen=1.16, floor=.51, floor_x=(1.10, -.80), seats=(.04, -.44), hip=.87, rearhip=.90, zs=.38, w=.705, leather=st(0x2b2c2f, .8), second=st(0x333438, .8), trim=st(0x1b1c1e, .3)))
