"""Hyundai Tucson, NX4. Sizes: 4630 x 1865 x 1665 mm, wheelbase 2755 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.410, .600), (.410, .600), (.395, .835), (-.395, .840)], .02); CI = soft([(-.55, .275), (.55, .275), (.60, .400), (-.60, .400)], .025); FI = soft([(.725, .440), (.860, .475), (.880, .600), (.790, .580)], .018)
GEM = lambda z, y, w, h: Polygon([(z - w * .5, y), (z - w * .1, y - h * .5), (z + w * .5, y - h * .1), (z + w * .15, y + h * .5)])


def face(c): # grille of dark facets, the outer ones are the running lights
    F, ad, q = c.F, c.ad, c.q; c.sy('trim', Cut(c.B, mapped(half(GR), c.front).buffer(.012), -.030).mesh, DARK); q < 4 and ad('trim', sweep([F(z, y, .001) for z, y in dense(GR, .10).exterior.coords[:-1]], [(-.006, -.010), (-.006, .003), (0, .006), (.006, .003), (.008, -.034)], (1, 0, 0), closed=True, deg=40), GLOSS)
    if q < 3:
        for r in range(4):
            for k in range(4): z = .050 + k * .096 + (r % 2) * .016; y = .628 + r * .058; g = mapped(GEM(z, y, .088, .050).intersection(half(GR)), c.front); g.area > 1e-5 and c.sy('trim', Cut(c.B, g, -.012 - .006 * ((r + k) % 2)).mesh, st(0x34373b, .22, .8))
    slats(c, CI, 4); slats(c, FI, 2, SATIN); blade(c, .245, .50, h=.045)


def back(c):
    c.sy('tail', strip(c.B, [(c.yu(-2.2, 1.010), v) for v in np.linspace(c.rear(.60, 1.0)[1], c.mid, 11)], .001, rbar(.018, .010, .003), deg=60), REDL); diffuser(c, [(-.74, .26), (.74, .26), (.64, .430), (-.64, .430)], sty=PLAS, fins=0); blade(c, .335, .48, h=.07, rear=True); c.sy('trim', strip(c.RS, [c.rf(z, .52) for z in np.linspace(.66, .80, 5)], .0015, rbar(.030, .006, .002), deg=60), st(0x7a0709, .15))


def tails(c): # two claws under the light bar
    r, s_ = c.rear, c.side; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.010, rbar(w, .010, .003), deg=60, **k), sty)
    S('tail', [r(z, 1.006) for z in np.linspace(.615, .80, 7)], .013, REDL); S('tail', [r(z, y) for z, y in ((.680, .985), (.700, .900), (.712, .815))], .020, REDL); S('tail', [s_(x, y) for x, y in ((-2.150, .995), (-2.170, .910), (-2.180, .830))], .020, REDL); S('brake', [r(z, y) for z, y in ((.720, .985), (.735, .910), (.745, .840))], .013, REDL); S('right', [s_(x, y) for x, y in ((-2.105, .995), (-2.125, .930), (-2.135, .860))], .013, AMB); S('reverse', [r(z, y) for z, y in ((.645, .980), (.662, .930), (.672, .880))], .011, CLR)


def tail_lamp(c):
    r, s_ = c.rear, c.side; return Polygon([r(.60, .985), r(.60, 1.030), r(.78, 1.034), s_(-1.96, 1.065), s_(-1.97, 1.045), s_(-2.075, .990), s_(-2.12, .815), s_(-2.19, .810), s_(-2.17, .965), r(.770, .965), r(.760, .795), r(.690, .795), r(.655, .960)]).buffer(-.006).buffer(.006)


CAR = dict(id='tucson', xf=1.435, xr=-1.320, wr=.355, arch=.402, ap=2.7, foot=.32, doors=(.940, -.115, -1.130), width=.894, swell=.026, lip=.9265, lipw=.026, fall=.07, housing=.82, under=(.25, 1.36), cards=.46, step=None, cladding=PLAS, sill=.375, sillsty=PLAS, gate=.70, apron=.570, apronR=.640, handle=.900,
    side=[(.066, .245), (.016, .295, .03), (.004, .47, .9), (.006, .66, .25), (.020, .790, .06), (.024, .890, .08), (.095, .990)], nose=((.25, .08), (.42, .012), (.55, 0), (.72, .012), (.84, .040), (.91, .085), (.990, .17)), tail=((.25, .10), (.45, .02), (.62, 0), (.82, .008), (.93, .030), (.990, .048)),
    plan=dict(nose=(2.275, .42, 2.205), front=(1.990, .48), rear=(-2.130, .36), tail=-2.268, crown=.010, bow=.008), rise=lambda x: .006 + (1.0 - x) * .026 + .036 * ease((-1.0 - x) / .8) - .080 * ease((x - 1.0) / 1.2),
    house=dict(top=lambda x: 1.546 - .034 * ((x + .45) / 1.05) ** 2, screen=lambda t: 1.030 - .850 * t - .05 * t * (1 - t), side=lambda t: .796 - .172 * t + .066 * t * (1 - t), rear=lambda t: -2.210 + .500 * t - .10 * t * (1 - t), quarter=(-1.800, .330), corner=.19, round=.030, panes=(.080, .895)), belt=SATIN, frame=SATIN, beltend=-1.86,
    roof=[(.175, 1.526), (.100, 1.574, .15), (-.32, 1.622, 1.6), (-1.05, 1.612, 2.2), (-1.660, 1.550, .14), (-1.735, 1.488)], roofw=.60, rails=(-.24, -1.48), spoiler=(-1.620, 1.560, .545),
    bonnet=dict(mid=[(2.212, .846), (2.165, .915, .085), (1.70, 1.012, 2.4), (.985, 1.078)], half=.7965, sweep=1.45, lines=[(0, -.006), (.24, -.004, .20, 1), (.44, .012, .08, 1), (.60, .004, .20, 1)]),
    lamp=Polygon([(.402, .600), (.66, .592), (.800, .660), (.880, .800), (.70, .834), (.396, .834)]).buffer(-.008).buffer(.008), drl=[([(.44 + k * .115 + r * .022, .640 + r * .062), (.525 + k * .115 + r * .022, .660 + r * .062)], .026, False) for r in range(3) for k in range(3 if r else 2)], eyes=[], blink=[([(z, .806 + .02 * (z - .7)) for z in np.linspace(.70, .845, 4)], .007)], grille=GR, follow=True,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI], bumper=dict(side=[(.100, .210), (.036, .235, .02), (.004, .34, .15), (0, .475, .08), (.026, .552, .04), (.070, .580)], plan=(2.3145, .44, 2.010, .46, 1.615), width=.9205, bow=.045), bumperR=dict(side=[(.10, .27), (.030, .30, .02), (.004, .41, .10), (0, .580, .04), (.055, .630)], plan=(2.3145, .52, 2.180, .34, 1.500), width=.9205, bow=.030),
    plates=((2.3195, .455), (-2.3190, .555)), face=face, back=back, mirror=(.760, 1.130, .980), mirrorfoot=(.770, 1.030, .795), fin=(-1.40, 1.594), eye=(-.05, 1.33, -.38),
    cabin=dict(dash=.58, top=1.015, screen=.93, floor=.36, floor_x=(.95, -1.95), seats=(-.12, -.92), hip=.70, zs=.38, w=.70, leather=st(0x4a4744, .7), second=st(0x5a5650, .7), trim=st(0x1c1d1f, .2)))
