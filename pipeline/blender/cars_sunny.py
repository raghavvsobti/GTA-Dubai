"""Nissan Sunny, N18. Sizes: 4496 x 1740 x 1455 mm, wheelbase 2618 mm (docs/VEHICLES.md)."""
from cars_suv import *

UP = soft([(-.405, .598), (.405, .598), (.460, .705), (-.460, .705)], .012); CI = soft([(-.17, .418), (.17, .418), (.265, .465), (.360, .548), (-.360, .548), (-.265, .465)], .02); CL = soft([(-.56, .215), (.56, .215), (.52, .305), (-.52, .305)], .02); FI = soft([(.665, .300), (.803, .318), (.810, .400), (.705, .395)], .016)


def face(c):
    ladder(c, UP, [.630, .665], col=GLOSS, h=.010, frame=None); slats(c, CI, 5); slats(c, CL, 3); F, ad = c.F, c.ad; S = lambda n, P, o, w, h, sty: c.sy(n, strip(c.BS, P, o, rbar(w, h, .004, 3), deg=60), sty)
    V_ = [(.505, .716), (.470, .650), (.430, .585), (.385, .525), (.300, .455), (.190, .402), (0, .392)] # broad bright V from the lamps down to the middle of the bumper, one piece
    ribbon(c, V_, [(-.026, -.010), (-.026, .004), (-.020, .013), (.004, .015), (.018, .008), (.022, -.002), (.022, -.010)], CHROME, .592, lift=.002)
    lip(c, 0.205, 0.75)


def back(c):
    diffuser(c, [(-.72, .185), (.72, .185), (.66, .290), (-.66, .290)], sty=PLAS); g = soft([(.700, .395), (.800, .400), (.808, .470), (.716, .452)], .012); inlay(c, c.RS, mapped(g, c.rf), .003, .003, GLOSS); inlay(c, c.RS, mapped(g.buffer(-.012), c.rf), .006, .002, st(0x8a0a0c, .12))
    G = c.G; q = lambda t, x: (t, G.find(t, 0, x, 0, c.gR)) # black pillar behind the last pane: the roof seems to float
    c.sy('trim', Cut(G, Polygon([q(t, -1.338 + .30 * t) for t in np.linspace(.06, .93, 7)] + [q(t, -1.350 + .30 * t - .13 * t) for t in np.linspace(.93, .06, 7)]), .0015).mesh, GLOSS)


def tails(c):
    """Light guide in the shape of a boomerang under the upper edge, brake bar below it, indicator and reversing lamp in the lower corner."""
    r, s_ = c.rear, c.side; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), **k), sty)
    S('tail', [s_(-1.835, 1.012), s_(-1.90, .972), s_(-1.950, .928), r(.690, .898), r(.600, .912), r(.50, .922), r(.388, .927)], .013, REDL, deg=50); S('brake', [r(z, y) for z, y in ((.665, .962), (.58, .956), (.50, .952), (.415, .948))], .020, REDL)
    S('right', [r(z, y) for z, y in ((.660, .874), (.60, .876), (.53, .888))], .014, AMB); S('reverse', [r(z, y) for z, y in ((.655, .851), (.60, .853), (.53, .868))], .013, CLR)


def tail_lamp(c):
    """Bent like a boomerang: one arm to the lid, one up the wing."""
    r, s_ = c.rear, c.side; return Polygon([r(.362, .926), r(.405, .972), r(.536, .984), r(.665, 1.000), s_(-1.95, 1.012), s_(-1.80, 1.036), s_(-1.845, .982), s_(-1.925, .925), s_(-1.895, .872), r(.700, .846), r(.640, .828), r(.518, .856), r(.405, .876)]).buffer(-.010).buffer(.020).buffer(-.010) # corners measured in a photo of the real car


CAR = dict(id='sunny', rearkit=dict(tips=[(.50, .070, .056, .027, 0)], badge=.965), xf=1.388, xr=-1.230, wr=.302, arch=.342, ap=2.15, foot=.240, doors=(.905, -.100, -1.060), width=.855, swell=.018, lip=.8635, lipw=.016, fall=.08, housing=.80, under=(.20, 1.32), cards=.41, sensors=(.500, (.20, .66)), step=None, sill=.258, sillsty=PAINT, gate=.58, apron=.560, apronR=.660, handle=.792,
    side=[(.066, .170), (.018, .210, .03), (.004, .36, .9), (.012, .62, .30), (.022, .735, .05), (.012, .775, .05), (.030, .835, .06), (.086, .905)], nose=((.17, .10), (.30, .015), (.45, 0), (.60, .010), (.70, .035), (.80, .085), (.905, .16)), tail=((.17, .14), (.30, .03), (.45, 0), (.60, .008), (.72, .028), (.84, .058), (.905, .070)),
    plan=dict(nose=(2.224, .40, 2.165), front=(1.880, .48), rear=(-1.985, .60), tail=-2.232, crown=.012, bow=.040, taper=.030), rise=lambda x: (.036 if x > 1 else .044) * (1.0 - x) - .100 * ease((x - .92) / 1.35),
    house=dict(top=lambda x: 1.384 - .042 * ((x + .30) / .82) ** 2, screen=lambda t: 1.010 - .840 * t - .05 * t * (1 - t), side=lambda t: .772 - .212 * t + .070 * t * (1 - t), rear=lambda t: -1.690 + .700 * t - .16 * t * (1 - t), quarter=(-1.330, .300), bow=(-1.400, -.88, 1.5), fin=.62, corner=.13, taper=.045, round=.024, panes=(.085, .885), back=(.085, .94, .650, .515)),
    boot=dict(mid=[(-2.158, 1.040), (-2.128, 1.092, .05), (-2.03, 1.110, .5), (-1.630, 1.124)], half=.7705, lines=[(0, 0, 0, 1), (.38, -.003, .20, 1), (.56, -.010, .22, 1)]),
    roof=[(.160, 1.366), (.086, 1.408, .16), (-.32, 1.453, 1.8), (-.80, 1.436, 1.2), (-1.000, 1.360)], roofw=.55,
    bonnet=dict(mid=[(2.160, .722), (2.112, .785, .08), (1.62, .896, 1.8), (.935, .992)], half=.7705, lift=.24, sweep=1.65, lines=[(0, -.004), (.22, -.006, .12, 1), (.40, .016, .05, 1), (.58, .002, .18, 1)]),
    lamp=soft([(.520, .640), (.68, .610), (.815, .640), (.838, .742), (.770, .752), (.62, .716), (.520, .712)], .010), drl=[([(.535, .652), (.68, .624), (.80, .650), (.822, .728)], .010, False)], eyes=[(z, y, .021) for z, y in ((.615, .672), (.715, .682))], blink=[([(z, .708 + .20 * (z - .66)) for z in np.linspace(.66, .80, 5)], .008)], grille=UP,
    relief=[crease([(-2.05, .925), (-1.2, .888), (1.6, .800)], .016, .030, .17, lo=-2.12, hi=1.45, run=.35)], rows=[.70, .72, .74, .76, .775, .79, .80, .81, .82, .83, .84, .85, .86, .87, .88], tailsegs=(9, 7), taillamp=tail_lamp, taillight=tails, openings=[CI, CL, FI], bumper=dict(flush=1.88, side=[(.100, .165), (.030, .185, .02), (.004, .30, .20), (0, .46, .10), (.026, .555, .05), (.065, .575)], plan=(2.2475, .42, 1.900, .46, 1.555), width=.855, bow=.050), bumperR=dict(flush=2.108, side=[(.09, .20), (.030, .23, .02), (.004, .35, .10), (0, .620, .02), (.012, .647, .006), (.030, .655)], plan=(2.2475, .44, 2.020, .58, 1.410), width=.854, bow=.052, taper=.034, run=.34, segs=(8, 4, 6), rows=[.36, .375, .39, .405, .52, .535, .55, .57, .585, .60]),
    plates=((2.2540, .312), (-2.228, .822)), face=face, back=back, belt=CHROME, beltend=-1.435, frame=None, mirror=(.765, 1.005, .895), mirrorfoot=(.775, .920, .745), fin=(-.92, 1.388), flap=(-1.500, .905, -1), eye=(-.06, 1.18, -.35),
    cabin=dict(dash=.49, top=.925, screen=.90, floor=.210, floor_x=(.90, -1.40), seats=(-.16, -.88), hip=.535, zs=.35, w=.635, leather=st(0x2a2b2e, .85), second=st(0x3a3c41, .85), trim=st(0x1d1e20, .3), band=st(0xc9c0ad, .6), vents='round'))
