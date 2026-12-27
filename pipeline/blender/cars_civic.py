"""Honda Civic sedan, eleventh generation of 2022. Sizes: 4678 x 1802 x 1415 mm, wheelbase 2735 mm (docs/VEHICLES.md)."""
from cars_suv import *

UP = soft([(-.440, .600), (.440, .600), (.440, .652), (-.440, .656)], .008); CI = soft([(-.62, .215), (.62, .215), (.560, .390), (.44, .440), (-.44, .440), (-.560, .390)], .03); FI = soft([(.700, .260), (.825, .290), (.840, .420), (.730, .400)], .018)


def face(c):
    ladder(c, UP, [.622, .638], col=BLK, h=.007, frame=None, mesh=False); slats(c, CI, 7); lip(c, .190, .78)


def back(c):
    c.sy('trim', strip(c.RS, [c.rf(z, .430) for z in np.linspace(.66, .80, 5)], .0015, rbar(.026, .006, .002), deg=60), st(0x7a0709, .15)); diffuser(c, [(-.70, .19), (.70, .19), (.60, .325), (-.60, .325)], sty=BLK)


def tails(c): # one bent line of light over the whole lamp
    r, s_ = c.rear, c.side; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.012, rbar(w, .010, .003), deg=60, **k), sty)
    S('tail', [r(z, .895) for z in np.linspace(.52, .74, 8)] + [s_(x, y) for x, y in ((-2.10, .905), (-2.00, .912), (-1.92, .908))], .012, REDL); S('tail', [r(z, .838) for z in np.linspace(.60, .74, 6)] + [s_(x, .835) for x in (-2.10, -2.04)], .010, REDL); S('brake', [r(z, .867) for z in np.linspace(.62, .745, 6)], .014, REDL); S('right', [s_(x, .870) for x in (-2.12, -2.07, -2.02)], .012, AMB); S('reverse', [r(z, .866) for z in np.linspace(.555, .600, 3)], .012, CLR)


def tail_lamp(c):
    r, s_ = c.rear, c.side; return Polygon([r(.48, .862), r(.50, .912), r(.74, .920), s_(-1.86, .930), s_(-1.86, .900), s_(-1.99, .820), r(.74, .810), r(.58, .820)]).buffer(-.010).buffer(.010)


CAR = dict(id='civic', xf=1.419, xr=-1.316, wr=.327, arch=.364, ap=2.1, foot=.245, doors=(.905, -.165, -1.135), width=.884, swell=.022, lip=.8945, lipw=.014, fall=.10, housing=.80, under=(.20, 1.36), cards=.40, step=None, sill=.255, sillsty=PAINT, gate=.60, apron=.520, apronR=.600, handle=.785,
    side=[(.066, .160), (.016, .200, .03), (.004, .36, .9), (.000, .58, .7), (.012, .715, .08), (.030, .790, .10), (.086, .875)], nose=((.17, .10), (.30, .015), (.44, 0), (.58, .008), (.68, .035), (.77, .085), (.875, .18)), tail=((.17, .14), (.30, .03), (.45, 0), (.62, .006), (.78, .034), (.875, .052)),
    plan=dict(nose=(2.312, .42, 2.245), front=(1.950, .56), rear=(-2.183, .36), tail=-2.315, crown=.012, bow=.008), rise=lambda x: (.037 if x > 1 else .043) * (1.0 - x) - .100 * ease((x - .92) / 1.40),
    house=dict(top=lambda x: 1.340 - .052 * ((x + .30) / .86) ** 2, screen=lambda t: 1.005 - .910 * t - .05 * t * (1 - t), side=lambda t: .798 - .228 * t + .070 * t * (1 - t), rear=lambda t: -1.875 + .865 * t - .20 * t * (1 - t), quarter=(-1.480, .420), bow=(-1.700, -1.02, 1.12), corner=.13, round=.024, panes=(.085, .885), back=(.085, .94, .650, .500)),
    boot=dict(mid=[(-2.252, .991), (-2.272, 1.030, .010), (-2.12, 1.032, 1.0), (-1.820, 1.054)], half=.7995, lines=[(0, 0, 0, 1), (.40, -.003, .20, 1), (.58, -.010, .25, 1)]),
    roof=[(.085, 1.318), (.011, 1.363, .16), (-.36, 1.414, 1.6), (-.76, 1.396, 1.2), (-1.020, 1.300)], roofw=.56,
    bonnet=dict(mid=[(2.250, .682), (2.200, .738, .09), (1.65, .858, 2.2), (.945, .952)], half=.7995, sweep=1.5, lines=[(0, -.004), (.24, -.003, .25, 1), (.46, .008, .08, 1), (.62, .002, .20, 1)]),
    lamp=soft([(.470, .600), (.70, .588), (.84, .596), (.878, .690), (.80, .690), (.62, .672), (.470, .662)], .010), drl=[([(.488, .652), (.66, .662), (.80, .678), (.852, .680)], .009, False)], eyes=[(z, .628, .018) for z in (.600, .675, .750)], blink=[([(z, .606 + .02 * (z - .7)) for z in np.linspace(.62, .80, 5)], .006)], grille=UP,
    taillamp=tail_lamp, taillight=tails, openings=[CI, FI], bumper=dict(flush=1.95, side=[(.100, .155), (.030, .175, .02), (.004, .28, .20), (0, .43, .10), (.024, .515, .05), (.060, .535)], plan=(2.3385, .44, 1.970, .50, 1.610), width=.885, bow=.048), bumperR=dict(flush=2.183, side=[(.09, .19), (.030, .22, .02), (.004, .34, .10), (0, .560, .02), (.012, .587, .006), (.030, .595)], plan=(2.3385, .52, 2.215, .34, 1.505), width=.882, bow=.030),
    plates=((2.3435, .490), (-2.320, .745)), face=face, back=back, belt=GLOSS, beltend=-1.685, frame=GLOSS, mirror=(.700, .985, .925), mirrorfoot=(.680, .885, .785), fin=(-1.02, 1.322), eye=(-.14, 1.12, -.36),
    cabin=dict(dash=.44, top=.900, screen=.84, floor=.200, floor_x=(.90, -1.50), seats=(-.21, -.96), hip=.485, zs=.36, w=.665, leather=st(0x26272a, .8), second=st(0x37383c, .8), trim=st(0x1b1c1e, .3)))
