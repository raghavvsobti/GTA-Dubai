"""Relief on the walls of ordinary buildings: window types, shop fronts, curtain wall, stone, roller shutter and old plaster, built as shapes and written as maps.

  python pipeline/blender/facade_parts.py <outDir> [name ...]

A cell is 2.56 m square and 1024 pixels wide, a shop front takes two cells for 5.76 by 2.88 m. Each cell gives two pictures (rows from the top):
  <name>_a.npy  colour in linear light, and height: 0 is 25 cm behind the wall, .5 the wall, 1 is 25 cm in front of it
  <name>_b.npy  normal to the right, normal up, roughness, shade
Roughness also says what a surface is: under .12 it is glass, over .72 it takes the paint of the house and its colour is a factor around .5.
Places in the atlas: CELLS below, the same numbers stand in src/render/facade.ts.
"""
from facade_kit import *

S = 2.56
CELLS = dict(slide=(0, 0), bronze=(1, 0), fan=(2, 0), french=(3, 0), mashrab=(0, 1), arch=(1, 1), grille=(2, 1), villa=(3, 1), front_a=(0, 2), front_b=(2, 2), curtain=(0, 3), stone=(1, 3), shutter=(2, 3), old=(3, 3))
SIZE = dict(front_a=(5.76, 2.88), front_b=(5.76, 2.88), curtain=(3.0, 3.8), stone=(2.4, 2.4), shutter=(2.4, 2.4))
P = lambda k=1.: np.array([.5 * k] * 3, F)
ALU, BRONZE, WHITE, RUBBER, STONE, WOOD, INOX = 0xb4b8ba, 0x4a3d33, 0xe9e8e2, 0x17181a, 0xc9bda6, 0x7a4e2c, 0xc4c8ca


class Part(Mesh):
    streaks = ()

    def wall(self, holes=(), w=S, h=S, y=0., deep=.24, col=None):
        """Wall with square holes [(x0, x1, z0, z1)...] and their sides. Everything here takes the paint."""
        xs = sorted({-w / 2 - .02, w / 2 + .02, *[v for q in holes for v in q[:2]]}); zs = sorted({-.02, h + .02, *[v for q in holes for v in q[2:]]}); c = P() if col is None else col
        for a, b in zip(xs, xs[1:]):
            for e, f in zip(zs, zs[1:]):
                if not any(q[0] <= a + 1e-6 and q[1] >= b - 1e-6 and q[2] <= e + 1e-6 and q[3] >= f - 1e-6 for q in holes): self.add([(a, y, e), (b, y, e), (b, y, f), (a, y, f)], [(0, 1, 2, 3)], c, .92)
        for x0, x1, z0, z1 in holes: self.add([(x, yy, z) for yy in (y, y + deep) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], c, .92); self.add([(x0, y + deep, z0), (x1, y + deep, z0), (x1, y + deep, z1), (x0, y + deep, z1)], [(0, 1, 2, 3)], P(.5), .92)

    def bar(self, x0, x1, z0, z1, y0, y1, col, rough=.42, metal=0.): self.box((x0 + x1) / 2, (y0 + y1) / 2, z0, x1 - x0, y1 - y0, z1 - z0, col, rough, metal)

    def frame(self, x0, x1, z0, z1, y, t, d, col, rough=.42):
        """Four profiles around an opening, front face at y, with a small step on the inside."""
        for a, b, c, e in ((x0, x0 + t, z0, z1), (x1 - t, x1, z0, z1), (x0, x1, z0, z0 + t), (x0, x1, z1 - t, z1)): self.bar(a, b, c, e, y, y + d, col, rough)
        i, s = t, .008
        for a, b, c, e in ((x0 + i, x0 + i + s, z0 + i, z1 - i), (x1 - i - s, x1 - i, z0 + i, z1 - i), (x0 + i, x1 - i, z0 + i, z0 + i + s), (x0 + i, x1 - i, z1 - i - s, z1 - i)): self.bar(a, b, c, e, y + d * .45, y + d, RUBBER, .6)

    def glass(self, x0, x1, z0, z1, y, col=0x20282c): self.add([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], col, .02)

    def sash(self, x0, x1, z0, z1, y, col, t=.05, handle=0):
        self.frame(x0, x1, z0, z1, y, t, .035, col); self.glass(x0 + t, x1 - t, z0 + t, z1 - t, y + .022)
        if handle: x = x0 + t / 2 if handle < 0 else x1 - t / 2; self.box(x, y - .008, (z0 + z1) / 2 - .07, .018, .016, .14, RUBBER, .4)

    def sill(self, x0, x1, z, col=STONE, out=.055, t=.045):
        """Stone sill with a slope and a drip edge."""
        self.add([(x0, -out, z - t), (x1, -out, z - t), (x1, .2, z - t), (x0, .2, z - t), (x0, -out, z - .012), (x1, -out, z - .012), (x1, .2, z), (x0, .2, z)], CUBE_F, col, .6)

    def mould(self, x0, x1, z0, z1, t=.10, out=.03, col=None, bottom=False):
        c = P(1.08) if col is None else col; Q = [(x0 - t, x0, z0, z1 + t), (x1, x1 + t, z0, z1 + t), (x0 - t, x1 + t, z1, z1 + t)] + ([(x0 - t, x1 + t, z0 - t, z0)] if bottom else [])
        for a, b, e, f in Q: self.bar(a, b, e, f, -out, .05, c, .9)
        for a, b, e, f in Q: k = .03; self.bar(a + (k if b - a < f - e else 0), b - (k if b - a < f - e else 0), e + (k if b - a >= f - e else 0), f - (k if b - a >= f - e else 0), -out - .014, 0, c, .9)


def slider(m, x0, x1, z0, z1, col, y=.12, screen=False):
    """Two sliding panes in tracks, one behind the other."""
    m.frame(x0, x1, z0, z1, y, .045, .10, col); mid = (x0 + x1) / 2; [m.bar(x0 + .04, x1 - .04, z0 + .045, z0 + .058, y + .02 + k * .04, y + .026 + k * .04, col) for k in range(2)]; m.sash(mid - .025, x1 - .045, z0 + .05, z1 - .045, y + .055, col, .05); m.sash(x0 + .045, mid + .025, z0 + .05, z1 - .045, y + .015, col, .05, 1); [m.box(x, y - .002, z0 + .014, .03, .006, .008, RUBBER) for x in (x0 + .25, x1 - .25)]
def slide(m): m.wall([(-.8, .8, .62, 2.12)]); slider(m, -.8, .8, .62, 2.12, ALU); m.sill(-.88, .88, .62); m.streaks = ((-.86, -.6, .56, 1.), (.5, .88, .56, .9), (-.3, .1, .56, .5))
def bronze(m):
    m.wall([(-.82, .82, .60, 2.05)]); slider(m, -.82, .82, .60, 2.05, BRONZE); m.bar(-.80, -.02, .65, 2.0, .105, .112, 0x3a3f40, .66); m.bar(-.95, .95, 2.05, 2.20, -.025, .02, P(1.06), .9); m.bar(-.88, .88, .54, .60, -.05, .16, P(.98), .9); m.streaks = ((-.9, .9, .54, .8),)
    for z in np.arange(.7, 2., .3): m.bar(-.80, -.02, z, z + .003, .103, .106, 0x505658, .66)
def fan(m):
    x0, x1, z0, z1, k = -.75, .75, .55, 2.2, 1.72; m.wall([(x0, x1, z0, z1)]); m.mould(x0, x1, z0, z1, .11, .035); m.frame(x0, x1, z0, z1, .11, .05, .09, WHITE); m.bar(x0 + .05, x1 - .05, k - .03, k + .03, .112, .2, WHITE); [m.sash(a, b, z0 + .05, k - .03, .13, WHITE, .055, h) for a, b, h in ((x0 + .05, -.005, 1), (.005, x1 - .05, -1))]; [m.sash(a, b, k + .03, z1 - .05, .13, WHITE, .045) for a, b in ((x0 + .05, -.005), (.005, x1 - .05))]; m.sill(-.90, .90, z0, STONE, .07, .06); m.streaks = ((-.9, -.62, .49, .8), (.62, .9, .49, .8))
def french(m):
    x0, x1, z0, z1 = -.8, .8, .16, 2.34; m.wall([(x0, x1, z0, z1)]); m.frame(x0, x1, z0, z1, .13, .05, .09, ALU); [m.sash(a, b, z0 + .05, z1 - .05, .15, ALU, .07, h) for a, b, h in ((x0 + .05, -.004, 1), (.004, x1 - .05, -1))]; [m.box(s * .05, .13, 1.12, .014, .03, .14, INOX, .3) for s in (-1, 1)]; m.sill(-.9, .9, z0, STONE, .10, .05)
    for z in (.26, 1.16): m.bar(-.88, .88, z, z + .035, -.105, -.07, 0x2a2c2e, .5)
    [m.cyl(x, -.0875, .28, .009, .9, 0x2a2c2e, 8, rough=.5) for x in np.linspace(-.84, .84, 17)]; [m.bar(s * .87 - .02, s * .87 + .02, .24, 1.2, -.11, .0, 0x2a2c2e, .5) for s in (-1, 1)]; m.lathe(0, -.0875, .70, [(.10, -.006), (.115, 0), (.10, .006)], 0x2a2c2e, 24, .5, axis='y'); m.streaks = ((-.9, .9, .1, .6),)
def mashrab(m):
    x0, x1, z0, z1 = -.78, .78, .42, 2.16; m.wall([(x0, x1, z0, z1)]); m.glass(x0, x1, z0, z1, .22, 0x14100c); m.frame(x0, x1, z0, z1, -.045, .09, .16, WOOD, .6); m.bar(-.035, .035, z0, z1, -.04, .06, WOOD, .6); m.bar(x0, x1, 1.62, 1.69, -.042, .06, WOOD, .6); m.bar(x0 - .06, x1 + .06, z1, z1 + .09, -.09, .05, WOOD, .6); m.bar(x0 - .06, x1 + .06, z0 - .08, z0, -.09, .05, WOOD, .6)
    q = .115
    for sx in (-1, 1):
        a, b = (x0 + .08, -.035) if sx < 0 else (.035, x1 - .08)
        for z in np.arange(z0 + .13, z1 - .08, q): m.bar(a, b, z - .008, z + .008, -.004, .012, lin(WOOD) * 1.15, .6)
        for x in np.arange(a + .055, b, q): m.bar(x - .008, x + .008, z0 + .08, z1 - .08, -.002, .014, lin(WOOD) * 1.15, .6)
        for z in np.arange(z0 + .13, z1 - .08, q):
            for x in np.arange(a + .055, b, q): m.cyl(x, -.015, z, .034, .03, lin(WOOD) * 1.25, 8, .024, axis='y', rough=.6); m.box(x + q / 2, .0, z + q / 2 - .028, .040, .014, .056, lin(WOOD) * 1.05, .6, turn=0) if x + q / 2 < b and z + q / 2 < z1 - .1 else None
def arch(m):
    x1, z0, zc, y = .62, .40, 1.62, 0; n = 24; A = [(x1 * math.cos(t), zc + x1 * math.sin(t)) for t in np.linspace(0, pi, n + 1)]; O = [(x1, z0)] + A + [(-x1, z0)]; m.wall([(-x1, x1, z0, zc + x1)]) if 0 else None
    m.add([(-1.3, 0, -.02), (1.3, 0, -.02), (1.3, 0, z0), (-1.3, 0, z0)], [(0, 1, 2, 3)], P(), .92); [m.add([(s * x1, 0, z0), (s * 1.3, 0, z0), (s * 1.3, 0, zc), (s * x1, 0, zc)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], P(), .92) for s in (-1, 1)]
    for a, b in zip(A, A[1:]): m.add([(a[0], 0, a[1]), (a[0] * 2.1, 0, 2.6 if a[1] > zc + .01 else zc), (b[0] * 2.1, 0, 2.6 if b[1] > zc + .01 else zc), (b[0], 0, b[1])], [(0, 1, 2, 3)], P(), .92)
    m.add([(p[0], yy, p[1]) for yy in (0, .26) for p in O], [(i, i + 1, i + 1 + len(O), i + len(O)) for i in range(len(O) - 1)], P(), .92); m.glass(-x1, x1, z0, zc + x1, .19)
    for k, (w, out) in enumerate(((.13, .028), (.075, .045))):
        R = [(x1 + w, z0 - .02)] + [((x1 + w) * math.cos(t), zc + (x1 + w) * math.sin(t)) for t in np.linspace(0, pi, n + 1)] + [(-x1 - w, z0 - .02)]; I = [(x1, z0 - .02)] + A + [(-x1, z0 - .02)]; L = len(R); V = [(p[0], -out, p[1]) for p in I] + [(p[0], -out, p[1]) for p in R] + [(p[0], 0, p[1]) for p in R] + [(p[0], .02, p[1]) for p in I]; m.add(V, [q for i in range(L - 1) for q in ((i, i + 1, L + i + 1, L + i), (L + i, L + i + 1, 2 * L + i + 1, 2 * L + i), (3 * L + i, 3 * L + i + 1, i + 1, i))], P(1.1), .9)
    m.bar(-.03, .03, z0, zc + x1 - .02, .14, .2, WHITE); m.bar(-x1, x1, zc - .03, zc + .03, .14, .2, WHITE); [m.bar(-x1, x1, z - .012, z + .012, .15, .2, WHITE) for z in (z0 + .42, z0 + .82)]; [m.tube([(0, .165, zc), (.6 * math.cos(t), .165, zc + .6 * math.sin(t))], .012, WHITE, 6, rough=.42) for t in (pi / 4, 3 * pi / 4)]; m.tube([(p[0] * .97, .165, zc + (p[1] - zc) * .97) for p in A], .025, WHITE, 8, rough=.42); [m.bar(s * .6 - .02, s * .6 + .02, z0, zc, .14, .2, WHITE) for s in (-1, 1)]; m.sill(-.82, .82, z0, STONE, .07, .06); m.streaks = ((-.8, -.5, .33, .8), (.5, .8, .33, .8))
def grille(m):
    x0, x1, z0, z1 = -.8, .8, .70, 2.02; m.wall([(x0, x1, z0, z1)]); slider(m, x0, x1, z0, z1, ALU, .13); m.bar(-.9, .9, .64, .70, -.04, .16, P(.95), .9); c = 0xb9b7ad; [m.cyl(x, -.03, z0 - .02, .008, z1 - z0 + .04, c, 8, rough=.5) for x in np.linspace(x0 + .04, x1 - .04, 13)]; [m.bar(x0 - .03, x1 + .03, z, z + .028, -.036, -.026, c, .5) for z in (z0 + .02, 1.34, z1 - .05)]
    for k in range(6): x = x0 + .165 + k * .254; m.lathe(x, -.03, 1.53, [(.062, -.005), (.073, 0), (.062, .005)], c, 20, .5, axis='y')
    [m.box(s * .82, -.015, z, .03, .05, .03, c, .5) for s in (-1, 1) for z in (.74, 1.94)]; m.streaks = ((-.9, .9, .62, 1.),)
def villa(m):
    x0, x1, z0, z1 = -.62, .62, .34, 2.24; m.wall([(x0, x1, z0, z1)]); m.mould(x0, x1, z0, z1, .15, .04, STONE, True); m.frame(x0, x1, z0, z1, .12, .05, .09, BRONZE); m.sash(x0 + .05, x1 - .05, z0 + .05, 1.72, .14, BRONZE, .055, 1); m.sash(x0 + .05, x1 - .05, 1.76, z1 - .05, .14, BRONZE, .05); m.bar(x0, x1, 1.72, 1.76, .125, .2, BRONZE); m.bar(x0 - .24, x1 + .24, z1 + .15, z1 + .23, -.09, .02, STONE, .6); m.streaks = ((-.85, .85, .16, .7),)


def pull(m, x, z0=.75, z1=1.55, y=.05): m.cyl(x, y - .07, z0, .016, z1 - z0, INOX, 12, rough=.25); [m.cyl(x, y - .07, z, .009, .07, INOX, 8, axis='y', rough=.25) for z in (z0 + .08, z1 - .08)]
def door(m, x0, x1, z0, z1, y, col, side):
    m.frame(x0, x1, z0, z1, y, .075, .045, col); m.bar(x0 + .07, x1 - .07, z0, z0 + .20, y + .004, y + .045, col); m.glass(x0 + .075, x1 - .075, z0 + .2, z1 - .075, y + .03); pull(m, x1 - .11 if side > 0 else x0 + .11, y=y); m.box(x1 - .037 if side > 0 else x0 + .037, y - .006, 1.02, .028, .012, .09, INOX, .3); h = x0 + .037 if side > 0 else x1 - .037; [m.cyl(h, y - .006, z, .014, .10, INOX, 8, rough=.3) for z in (z0 + .1, z1 - .2)]; m.box((x0 + x1) / 2, y - .03, z1 - .06, .26, .05, .05, 0x8a8d8f, .4)
def leaflet(m, x, z, w, h, y, col, lines=6):
    """Paper on the inside of the glass: a heading and lines nobody can read."""
    m.bar(x - w / 2, x + w / 2, z, z + h, y - .001, y, col, .6); c = 0x2a2c30 if sum(lin(col)) > .9 else 0xf0ede2; m.bar(x - w * .4, x + w * .4, z + h * .82, z + h * .92, y - .0015, y, c, .6); [m.bar(x - w * .4, x + w * (.05 + .3 * ((k * 7) % 5) / 5), z + h * (.12 + .62 * k / lines), z + h * (.12 + .62 * k / lines) + h * .035, y - .0015, y, c, .6) for k in range(lines)]
def front(m, col, doors, posts, riser, papers, transom=2.32):
    W, H, y = 5.76, 2.88, .10; m.wall([(-W / 2 + .09, W / 2 - .09, .12, H - .06)], W, H, 0, .5); m.bar(-W / 2, W / 2, 0, .10, -.16, .3, 0xa8a39a, .68); m.bar(-W / 2, W / 2, .10, .125, -.02, .3, 0x8f8a80, .6); x0, x1, z0, z1 = -W / 2 + .09, W / 2 - .09, .12, H - .06
    m.frame(x0, x1, z0, z1, y - .02, .06, .12, col); X = sorted([x0 + .03, x1 - .03, *posts]); m.bar(x0, x1, transom - .035, transom + .035, y - .015, y + .1, col)
    for a, b in zip(X, X[1:]):
        c = (a + b) / 2; m.glass(a, b, transom, z1, y + .035); d = [q for q in doors if q[0] - .02 <= a and q[1] + .02 >= b]
        if d: m.glass(a, b, z0, transom, y + .15, 0x20282c); door(m, a + .032, b - .032, z0 + .015, transom - .04, y - .005, col, d[0][2] if (c < (d[0][0] + d[0][1]) / 2 or len(d[0]) < 4) else -d[0][2]); continue
        zz = z0 + riser; m.glass(a, b, zz, transom, y + .035); m.bar(a, b, zz, zz + .05, y - .01, y + .1, col)
        if riser > .3:
            n = max(1, round((b - a) / .30))
            for i in range(n):
                for k in range(2): m.bar(a + i * (b - a) / n + .004, a + (i + 1) * (b - a) / n - .004, z0 + k * riser / 2 + .004, z0 + (k + 1) * riser / 2 - .004, y - .012, y + .1, lin(0x7a4236) * m.r.uniform(.8, 1.15), .3)
    [m.bar(x - .032, x + .032, z0, z1, y - .025, y + .1, col) for x in posts]; [m.bar(x - .012, x + .012, z0, z1, y - .04, y - .02, lin(col) * .85, .4) for x in posts]; [leaflet(m, *q[:4], y + .033, *q[4:]) for q in papers]; m.bar(x0 + .3, x1 - .3, H - .035, H - .02, -.03, .02, 0x9a9c9e, .4)
    m.cyl(-W / 2 + .05, -.05, 1.9, .03, .10, 0x3a3c3e, 10, rough=.5); m.bar(W / 2 - .07, W / 2 - .02, 1.25, 1.36, -.012, 0, 0xe6e4dc, .5)
def front_a(m): front(m, ALU, [(-.95, .95, 1, 2)], [-1.9 + .0, -.95, 0, .95, 1.9], .10, [(-1.42, 1.15, .30, .42, 0xf2efe6), (1.25, 1.5, .42, .60, 0x1f5f8f), (1.28, 1.0, .30, .20, 0xf0c22a, 2), (-.35, 1.45, .16, .22, 0xf2efe6, 4), (2.45, .3, .5, .70, 0xc8352b)])
def front_b(m): front(m, BRONZE, [(1.35, 2.3, -1)], [-1.55, -.10, 1.35, 2.3], .52, [(-2.35, 1.6, .55, .62, 0x2f7d3c), (-.82, .8, .42, .30, 0xf2efe6, 4), (.62, 1.7, .50, .40, 0xe88a1f, 3), (1.83, 1.55, .20, .26, 0xf2efe6, 4)])
def curtain(m):
    W, H = SIZE['curtain']; m.add([(-W, .2, -.1), (W, .2, -.1), (W, .2, H + .1), (-W, .2, H + .1)], [(0, 1, 2, 3)], RUBBER, .6)
    for i in (-1, 1): x0, x1 = (-W / 2, 0) if i < 0 else (0, W / 2); m.glass(x0 + .012, x1 - .012, .92, H - .012, .03); m.add([(x0 + .012, .034, .012), (x1 - .012, .034, .012), (x1 - .012, .034, .90), (x0 + .012, .034, .90)], [(0, 1, 2, 3)], 0x3a444a, .14)
    [m.bar(x - .026, x + .026, 0, H, -.045, .05, P(1.), .8) for x in (-W / 2, 0, W / 2)]; [m.bar(x - .010, x + .010, 0, H, -.06, -.04, P(1.1), .8) for x in (-W / 2, 0, W / 2)]; [m.bar(-W / 2, W / 2, z - .024, z + .024, -.018, .05, P(1.), .8) for z in (0, .91, H)]; m.frame(.10, W / 2 - .09, 2.75, H - .10, -.004, .035, .04, P(.95), .8)
def stone(m):
    a, b = 1.2, .6
    for k in range(4):
        for i in range(-1, 3): x = -1.2 + i * a + (k % 2) * a / 2; c = P(1.) * m.r.uniform(.90, 1.10) if i < 1 or 1 else P(); c = P(1.) * (.9 + .2 * ((i % 2 * 3 + k * 5) % 7) / 7); m.bar(x + .004, x + a - .004, k * b + .004, (k + 1) * b - .004, -.0 - .012, .05, c, .8); [m.cyl(x + q, -.0125, k * b + .05, .007, .01, RUBBER, 8, axis='y') for q in (.12, a - .12)]
    m.add([(-2, .03, -.1), (2, .03, -.1), (2, .03, 2.6), (-2, .03, 2.6)], [(0, 1, 2, 3)], P(.35), .95)
def shutter(m):
    n = 24
    for k in range(-1, n + 1):
        z = k * .1; Q = [(0, .02), (.012, .0), (.03, -.014), (.05, -.018), (.07, -.014), (.088, .0), (.094, .02), (.1, .022)]
        for (a, ya), (b, yb) in zip(Q, Q[1:]): m.add([(-1.3, ya, z + a), (1.3, ya, z + a), (1.3, yb, z + b), (-1.3, yb, z + b)], [(0, 1, 2, 3)], P(1.) if yb < .019 else P(.6), .8)
def old(m): m.wall()


def noise(n, period, seed, oct=5):
    """Tiling noise from random waves, 0 to 1."""
    r = np.random.default_rng(seed); fx, fy = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n); q = np.hypot(fx, fy); a = np.where((q > .5) & (q < period * 2 ** oct), 1 / np.maximum(q, period) ** 1.7, 0); x = np.fft.ifft2(a * np.exp(2j * pi * r.random((n, n)))).real; x = (x - x.mean()) / x.std(); return np.clip(.5 + x * .2, 0, 1).astype(F)


def finish(name, a, b, m):
    """Dirt that the eye expects: rain marks under edges, dust in corners, cracks in old plaster."""
    h, w = a.shape[:2]; W, H = SIZE.get(name, (S, S)); paint = np.clip((b[..., 2] - .7) / .06, 0, 1)[..., None]; glass = np.clip((.14 - b[..., 2]) / .04, 0, 1)[..., None]; nz = lambda p, s, o=5: noise(1024, p, s, o)[:h, :1024] if w == 1024 else np.concatenate([noise(1024, p, s, o), noise(1024, p, s + 1, o)], 1)[:h]
    ao = b[..., 3:4]; a[..., :3] *= 1 - (1 - glass) * (1 - ao) * .35; a[..., :3] *= 1 + (1 - glass) * (nz(3, 5)[..., None] - .5) * .16
    for x0, x1, z, k in m.streaks:
        i0, i1, j = int((x0 / W + .5) * w), int((x1 / W + .5) * w), int((1 - z / H) * h); r = np.random.default_rng(int(z * 100) + i0); n = i1 - i0; c = np.convolve(r.random(n + 24), np.ones(9) / 9, 'same')[12:n + 12]; c = np.clip((c - .42) * 5, 0, 1); L = np.convolve(r.random(n + 80), np.ones(41) / 41, 'same')[40:n + 40]; y = np.arange(h - j)[:, None] / (h * (.10 + .55 * L[None])); s = np.clip(1 - y, 0, 1) ** 1.5 * c[None] * np.clip(np.arange(h - j)[:, None] / 6, 0, 1); a[j:, i0:i1, :3] *= 1 - paint[j:, i0:i1] * (s * .34 * k)[..., None] * np.array([.8, .95, 1.1], F)
    if name == 'old':
        from PIL import Image, ImageDraw
        n = h; r = np.random.default_rng(4); im = Image.new('L', (n * 2, n * 2)); pen = ImageDraw.Draw(im)
        def line(p, q, k, L, w):  # a hair crack: short bent pieces that fork and get thinner
            for i in range(L):
                k += r.uniform(-.7, .7); p1, q1 = p + .005 * math.cos(k), q + .005 * math.sin(k); [pen.line([((v + dy) * 2 * n, (u + dx) * 2 * n) for u, v in ((p, q), (p1, q1))], 255, max(1, round(w * (1 - i / L) + .8))) for dx in (-1, 0, 1) for dy in (-1, 0, 1)]; p, q = p1 % 1, q1 % 1
                if r.random() < .022: line(p, q, k + r.choice([-1.1, 1.1]), L // 2, w * .6)
        for _ in range(6): line(r.random(), r.random(), r.uniform(0, 6.3), 110, 4)
        c = np.asarray(im.resize((n, n), Image.BOX), F) / 255; patch = np.clip((noise(n, 2, 12, 2) - .70) * 22, 0, 1); peel = np.clip((noise(n, 4, 15, 5) - .73) * 30, 0, 1)
        a[..., :3] *= (1 - .55 * c)[..., None] * (1 + .12 * patch)[..., None] * (1 - .30 * peel)[..., None]; hgt = noise(n, 5, 21, 6) * .002 - peel * .003 + patch * .0015 - c * .002; g = lambda ax, s: (np.roll(hgt, -1, ax) - np.roll(hgt, 1, ax)) * n / (2 * S) * s; b[..., 0] = .5 - .5 * np.clip(g(1, 1), -.9, .9); b[..., 1] = .5 + .5 * np.clip(g(0, 1), -.9, .9); a[..., 3] = .5 + 2 * hgt; b[..., 3] *= 1 - .4 * c
    return a, b


def main():
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or CELLS:
        bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; W, H = SIZE.get(name, (S, S)); w = 2048 if name.startswith('front') else 1024; h = 1024; q = float(os.environ.get('SCALE', '1')); w, h = int(w * q), int(h * q)
        m = Part(list(CELLS).index(name) + 3); globals()[name](m); m.done(name, None).data.materials.append(surface()); cam = bpy.data.cameras.new('eye'); c = bpy.data.objects.new('eye', cam); s.collection.objects.link(c); s.camera = c; c.location = (0, -2, H / 2); c.rotation_euler = (pi / 2, 0, 0); cam.type = 'ORTHO'; cam.ortho_scale = max(W, H * w / h); s.render.pixel_aspect_x = 1; s.render.pixel_aspect_y = (H / h) / (W / w); cam.ortho_scale = W if W / w * h >= H or True else H; cam.sensor_fit = 'HORIZONTAL'; cam.clip_end = 9
        def attr(k): return lambda t: (lambda n: (setattr(n, 'attribute_name', k), n.outputs['Color'])[1])(t.nodes.new('ShaderNodeAttribute'))
        def normal(t): b = t.nodes.new('ShaderNodeBevel'); b.samples = 2; b.inputs['Radius'].default_value = .006; v = t.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = v.inputs[2].default_value = (.5, .5, .5); t.links.new(b.outputs[0], v.inputs[0]); return v.outputs[0]
        def shade(t): n = t.nodes.new('ShaderNodeAmbientOcclusion'); n.samples = 3; n.inputs['Distance'].default_value = .35; return n.outputs['Color']
        p = os.path.join(out, name + '.exr'); R = lambda k, f: render(w, h, k, p, emit(f)); col, mat, nor, ao, dep = R(6, attr("col")), R(6, attr("mat")), R(10, normal), R(16, shade), R(1, depth_of)[..., 0] * 64
        a = np.concatenate([col[..., :3], np.clip(.5 + 2 * (2 - dep), 0, 1)[..., None]], 2); b = np.stack([nor[..., 0], nor[..., 2], mat[..., 0], ao[..., 0]], 2); a, b = finish(name, a, b, m) if q == 1 else (a, b); np.save(os.path.join(out, name + '_a.npy'), a.astype(np.float16)); np.save(os.path.join(out, name + '_b.npy'), b.astype(np.float16)); print(f'[parts] {name}: {len(m.f)} faces, height {(a[..., 3].min() - .5) / 2:.2f} to {(a[..., 3].max() - .5) / 2:.2f} m', flush=True)


if __name__ == '__main__': main()
