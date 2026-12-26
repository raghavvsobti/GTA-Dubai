"""Toyota Land Cruiser, 300 series. Sizes: 4985 x 1980 x 1945 mm, wheelbase 2850 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.50, .735), (.50, .735), (.575, .86), (.575, 1.03), (.55, 1.075), (-.55, 1.075), (-.575, 1.03), (-.575, .86)], .035); CI = soft([(-.60, .485), (.60, .485), (.54, .600), (-.54, .600)], .02); FI = soft([(.70, .520), (.90, .535), (.905, .665), (.76, .665)], .022)


def face(c):
    ladder(c, GR, [y + d for y in (.805, .895, .985) for d in (.017, -.017)]); slats(c, CI, 3); fl = [c.fr(z, .592) for z in np.linspace(.775, .885, 5)]; S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    S('trim', fl, -.022, .050, .020, CHROME); S('head', fl, -.013, .030, .008, LED); c.q < 3 and c.sy('trim', strip(c.BS, [c.fr(*p) for p in dense(FI.buffer(.007), .05).simplify(.002).exterior.coords[:-1]], .0045, rbar(.012, .009, .003, 2), closed=True, deg=60), CHROME); blade(c, 0.43, 0.56)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.4, 1.015), v) for v in np.linspace(c.rear(.62, 1.0)[1], c.mid, 9)], .004, rbar(.045, .014, .005, 3), deg=60), CHROME); c.sy('trim', strip(c.RS, [c.rf(z, .60) for z in np.linspace(.67, .83, 5)], .0015, rbar(.036, .006, .002), deg=60), st(0x7a0709, .15)); blade(c, 0.465, 0.58, rear=True)


CAR = dict(id='lc300', xf=1.543, xr=-1.307, wr=.398, arch=.462, doors=(1.00, -.11, -1.19), width=.940, swell=.032,
    side=[(.055, .405), (.012, .455, .02), (.002, .70, 1.5), (.004, .955, .16), (.036, 1.082, .13), (.118, 1.150)], nose=((.40, .06), (.70, .012), (.84, 0), (1.0, .016), (1.08, .046), (1.13, .10), (1.15, .17)), tail=((.40, .05), (.80, .006), (1.0, 0), (1.10, .010), (1.15, .03)),
    plan=dict(nose=(2.440, .50, 2.420), front=(2.330, .28), rear=(-2.40, .17), tail=-2.440, crown=.010), rise=lambda x: .008 + (1.0 - x) * .0085 + .055 * ease((-.70 - x) / .95),
    house=dict(top=lambda x: 1.812 - .014 * ((x + .8) / 1.2) ** 2, screen=lambda t: 1.150 - .845 * t - .05 * t * (1 - t), side=lambda t: .835 - .150 * t + .060 * t * (1 - t), rear=lambda t: -2.400 + .265 * t - .07 * t * (1 - t), quarter=(-1.985, .185), corner=.15, round=.045),
    roof=[(.300, 1.802), (.225, 1.862, .13), (-.25, 1.914, 1.6), (-1.35, 1.918, 2.8), (-2.04, 1.872, .12), (-2.115, 1.795)], roofw=.684, rails=(-.16, -1.84), spoiler=(-1.985, 1.880, .615),
    bonnet=dict(mid=[(2.396, 1.083), (2.345, 1.170, .075), (1.80, 1.238, 2.6), (1.10, 1.262)], half=.8235, sweep=1.75, lines=[(0, -.016), (.20, -.013, .20, 1), (.33, .016, .12, 1), (.58, .012, .22, 1)]),
    lamp=soft([(.622, .930), (.80, .925), (.925, .945), (.938, 1.055), (.90, 1.066), (.622, 1.066)], .018), drl=[([(.640, 1.046), (.638, .952), (.70, .946), (.80, .944), (.880, .952), (.912, .962), (.918, 1.00), (.922, 1.036)], .013, True)], eyes=[(z, 1.002, .028) for z in (.690, .768, .846)], blink=[([(z, 1.052) for z in np.linspace(.68, .90, 6)], .009)], grille=GR,
    taillamp=lamp_box(.60, 1.050, 1.163, -2.16, .03), openings=[CI, FI], bumper=dict(side=[(.11, .375), (.045, .40, .02), (.004, .52, .10), (0, .685, .06), (.030, .722, .03), (.085, .738)], plan=(2.4925, .52, 2.335, .26, 1.75)), bumperR=dict(side=[(.10, .41), (.030, .44, .02), (.004, .56, .10), (0, .755, .02), (.075, .785)], plan=(2.4925, .50, 2.440, .20, 1.6), bow=.012),
    plates=((2.5035, .662), (-2.4495, .925)), face=face, back=back, mould=(.598, CHROME), mirror=(.785, 1.292, 1.045), mirrorfoot=(.80, 1.185, .850), fin=(-1.74, 1.902), eye=(0, 1.53, -.42),
    cabin=dict(dash=.70, top=1.195, screen=1.10, floor=.52, floor_x=(1.02, -2.15), seats=(-.06, -.88), hip=.90, leather=st(0xb39c7c, .55), second=st(0x4a3d30, .6), trim=st(0x3a2a1e, .18)))

if __name__ == '__main__':
    import sys
    a = sys.argv[1:]; C = build(CAR); print(C.tris(), sum(C.tris().values())); C.write(a[0] + '/lc300', a[1] + '/lc300')
