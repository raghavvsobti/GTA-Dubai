"""Nissan Patrol, Y62 with the face of 2020. Sizes: 5175 x 1995 x 1940 mm, wheelbase 3075 mm (docs/VEHICLES.md)."""
from cars_suv import *

GR = soft([(-.36, .762), (.36, .762), (.500, .885), (.552, 1.055), (.535, 1.090), (-.535, 1.090), (-.552, 1.055), (-.500, .885)], .035); CI = soft([(-.64, .490), (.64, .490), (.56, .598), (-.56, .598)], .02); FI = soft([(.735, .520), (.925, .545), (.930, .690), (.815, .690)], .025)


def face(c):
    ladder(c, GR, [.835, .905, .975, 1.040], col=BLK, h=.012, frame=None); slats(c, CI, 3); F, ad = c.F, c.ad; S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .003, 3), deg=60), sty)
    if c.q < 4: # the broad bright U round the grille, open at the top, with a dark step inside
        U = [(z, y) for z, y in ((-.572, 1.085), (-.566, 1.030), (-.520, .885), (-.468, .815), (-.385, .752), (-.25, .738), (0, .736), (.25, .738), (.385, .752), (.468, .815), (.520, .885), (.566, 1.030), (.572, 1.085))]; U = list(LineString(U).segmentize(.05).coords)
        ad('trim', sweep([F(z, y, .001) for z, y in U], [(-.034, -.030), (-.034, .006), (-.028, .019), (-.004, .026), (.020, .021), (.028, .008), (.027, -.004), (.020, -.006)], (1, 0, 0), deg=40), CHROME); ad('trim', sweep([F(z, 1.094, .001) for z in np.linspace(-.56, .56, 13)], [(-.010, -.01), (-.010, .006), (.010, .006), (.010, -.01)], (1, 0, 0), deg=40), GLOSS)
    fl = [c.fr(z, .578 + .010 * (z - .8)) for z in np.linspace(.800, .905, 5)]; S('trim', fl, -.022, .046, .020, CHROME); S('head', fl, -.013, .026, .008, LED); c.q < 3 and c.sy('trim', strip(c.BS, [c.fr(*p) for p in dense(FI.buffer(.007), .05).simplify(.002).exterior.coords[:-1]], .0045, rbar(.012, .009, .003, 2), closed=True, deg=60), CHROME); blade(c, 0.43, 0.54)


def back(c):
    c.sy('trim', strip(c.B, [(c.yu(-2.49, 1.045), v) for v in np.linspace(c.rear(.64, 1.03)[1], c.mid, 9)], .004, rbar(.060, .016, .006, 3), deg=60), CHROME); c.sy('trim', strip(c.RS, [c.rf(z, .62) for z in np.linspace(.70, .86, 5)], .0015, rbar(.036, .006, .002), deg=60), st(0x7a0709, .15)); blade(c, 0.47, 0.6, rear=True)
    if c.q < 3: c.sy('trim', strip(c.B, [c.side(x, y) for x, y in ((1.150, .800), (1.135, .880), (1.110, .955), (1.072, 1.020))], .002, rbar(.026, .010, .004, 3), deg=60), CHROME) # vent on the front wing


def tails(c):
    """Lamp in the shape of a hook: bright edge outside and below, brake bar inside."""
    a, b, c_, d = c.tl.bounds; vs = lambda m0, m1, k=7: np.linspace(b + (d - b) * m0, b + (d - b) * m1, k); lu = lambda f_: a + (c_ - a) * f_; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.013, rbar(w, .010, .003), **k), sty)
    S('tail', [(lu(.90), v) for v in vs(.96, .10, 9)] + [(lu(f), v) for f, v in zip(np.linspace(.86, .14, 5), vs(.06, .05, 5))] + [(lu(.10), v) for v in vs(.10, .96, 9)], .013, REDL, deg=50); S('brake', [(lu(.70), v) for v in vs(.18, .92)], .022, REDL); S('right', [(lu(.48), v) for v in vs(.18, .92)], .016, AMB); S('reverse', [(lu(.29), v) for v in vs(.40, .92)], .016, CLR)


CAR = dict(id='patrol', xf=1.688, xr=-1.388, wr=.418, arch=.462, flapside=1, doors=(1.030, -.075, -1.210), width=.947, swell=.036, lip=.9925, lipw=.032,
    side=[(.060, .405), (.016, .455, .02), (.002, .71, 1.5), (.006, .965, .20), (.036, 1.090, .16), (.126, 1.162)], nose=((.40, .07), (.70, .016), (.86, 0), (1.0, .020), (1.09, .055), (1.14, .11), (1.162, .18)), tail=((.40, .06), (.80, .010), (.98, 0), (1.10, .016), (1.162, .04)),
    plan=dict(nose=(2.535, .50, 2.505), front=(2.385, .34), rear=(-2.400, .36), tail=-2.545, crown=.013, bow=.030, taper=.024), rise=lambda x: .008 + (1.0 - x) * .0075 + .062 * ease((-.95 - x) / 1.0),
    house=dict(top=lambda x: 1.803 - .017 * ((x + .8) / 1.25) ** 2, screen=lambda t: 1.215 - .915 * t - .06 * t * (1 - t), side=lambda t: .840 - .158 * t + .070 * t * (1 - t), rear=lambda t: -2.465 + .330 * t - .10 * t * (1 - t), quarter=(-2.120, .330), corner=.22, taper=.040, round=.075),
    roof=[(.300, 1.793), (.222, 1.852, .14), (-.25, 1.900, 1.6), (-1.35, 1.902, 2.8), (-2.07, 1.858, .13), (-2.150, 1.785)], roofw=.684, rails=(-.16, -1.88), spoiler=(-2.020, 1.866, .605),
    bonnet=dict(mid=[(2.482, 1.098), (2.425, 1.188, .085), (1.90, 1.252, 2.6), (1.165, 1.274)], half=.8265, sweep=1.75, lines=[(0, .006), (.22, .000, .25, 1), (.40, .021, .10, 1), (.62, .008, .22, 1)]),
    lamp=soft([(.604, .955), (.76, .918), (.935, .960), (.958, 1.068), (.910, 1.084), (.604, 1.080)], .018), drl=[([(.626, 1.064), (.76, 1.066), (.888, 1.069), (.928, 1.055), (.922, .985), (.850, .958), (.76, .938)], .013, True)], eyes=[(z, 1.004, .029) for z in (.686, .766, .846)], blink=[([(z, 1.049) for z in np.linspace(.66, .88, 6)], .008)], grille=GR,
    taillamp=lamp_box(.630, .985, 1.176, -2.215, .06), taillight=tails, openings=[CI, FI], bumper=dict(side=[(.115, .375), (.045, .40, .02), (.004, .52, .10), (0, .690, .06), (.032, .728, .03), (.088, .745)], plan=(2.5825, .52, 2.390, .32, 1.895)), bumperR=dict(side=[(.10, .41), (.030, .44, .02), (.004, .57, .10), (0, .770, .02), (.080, .800)], plan=(2.5825, .50, 2.440, .36, 1.68), bow=.036, taper=.036, run=.36), apron=.742, apronR=.815,
    plates=((2.5935, .652), (-2.5375, .905)), face=face, back=back, mould=(.590, CHROME), frame=CHROME, mirror=(.850, 1.300, 1.052), mirrorfoot=(.865, 1.195, .855), fin=(-1.82, 1.888), eye=(.03, 1.53, -.42),
    cabin=dict(dash=.76, top=1.205, screen=1.16, floor=.53, floor_x=(1.08, -2.25), seats=(-.03, -.88), hip=.90, leather=st(0x9a7a58, .55), second=st(0x3a2c22, .6), trim=st(0x5b4636, .18)))

if __name__ == '__main__':
    import sys
    a = sys.argv[1:]; C = build(CAR); print(C.tris(), sum(C.tris().values())); C.write(a[0] + '/patrol', a[1] + '/patrol')
