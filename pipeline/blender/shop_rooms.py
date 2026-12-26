"""The rooms behind the shop windows and behind the windows of flats and offices: 52 shops and 12 upper rooms, no brands.

  python pipeline/blender/shop_rooms.py <outDir> [name ...]

Each room is drawn once through its window: 5.76 m wide, 2.88 m high, the eye 5 m in front of the glass. The picture keeps the light of the lamps in the room as colour and the way behind the glass as alpha (0 at the glass, 1 at 5 m).
The shader walks along the real view ray through that depth, so shelves and tables move against each other when you drive by.
Order and size of the cells: ROOMS and cell() below, the same numbers stand in src/render/facade.ts. tools/facades.sh packs the cells into the two layers of 4096 pixels.
"""
from facade_kit import *

W, H, EYE, DEEP = 5.76, 2.88, 5.0, 5.0
ROOMS = ('bakery pharmacy laundry cafeteria supermarket grocery barber ladies tailor textiles phones electronics optics travel typing hardware '
         'perfume jewellery flowers juice grill thali clinic dental books toys shoes bags sweets nuts fish butchery '
         'fruit gym pets agency furniture carpets kitchen cargo clothes linen lighting paints sanitary tyres exchange coffee '
         'music bikes water dining flat1 flat2 flat3 flat4 flat5 flat6 office1 office2 office3 office4 hotel lobby').split()
WHITE, CREAM, STEEL, DARK, BLACK, WOOD, PINE, OAK, GREY = 0xe6e3dc, 0xe0d3b8, 0xb9bcbe, 0x3a3c3f, 0x151617, 0x6b4427, 0xb98a55, 0x94683c, 0x8d8c88
MIX = [0xc8352b, 0xe0a021, 0x2f7d3c, 0x2a5da8, 0xe8e2d2, 0x7d3a86, 0xd9682a, 0x46a3b0, 0xf0d23c, 0x2b2b30, 0xb8c9d4, 0x8c1f3f]
EARTH = [0x8a5a33, 0xb98a55, 0x5b3a22, 0xd8b98a, 0x7a2e22, 0xc99a3c, 0x3f2a1c, 0xe4d2ae]
PASTEL = [0xf0c9d2, 0xbfe0e8, 0xf3e6b8, 0xcfe5c4, 0xd9cdea, 0xf6d9bd]
SILK = [0xa8174b, 0x0f6d72, 0xc78a18, 0x5d1f74, 0x1b7a3f, 0xc9391f, 0x1f3f95, 0xd97fa6, 0xe3c65b, 0x7b0f22, 0xe9ddc9, 0x2aa1a8]


class Room(Mesh):
    """Walls, floor, ceiling, lamps and the furniture that shops share."""
    lamps = None

    def shell(self, wall=WHITE, floor=0xc9c2b4, ceil=0xe9e7e2, D=4.4, side=None, tile=.6, floor2=None, lamp='panel', warm=0, power=1., back=None):
        self.D = D; side = wall if side is None else side; back = wall if back is None else back; self.lamps = []; r = self.r
        self.box(0, D + .05, 0, W + .4, .1, H, back, .8); [self.box(s * (W / 2 + .05), D / 2, 0, .1, D, H, side, .8) for s in (-1, 1)]; self.box(0, D / 2, H - .02, W, D, .1, ceil, .9); self.box(0, D / 2, -.12, W, D, .1, 0x6f6a62, .8)
        n = int(W / tile) + 1; k = int(D / tile) + 1; a, b = lin(floor), lin(floor2 if floor2 is not None else floor)
        for i in range(n):
            for j in range(k): x0, x1, y0, y1 = max(-W / 2, -W / 2 + i * tile + .003), min(W / 2, -W / 2 + (i + 1) * tile - .003), j * tile + .003, min(D, (j + 1) * tile - .003); x1 > x0 and y1 > y0 and self.box((x0 + x1) / 2, (y0 + y1) / 2, -.03, x1 - x0, y1 - y0, .03, (a if (i + j) % 2 else b) * (.94 + .1 * r.random()), .25 if tile > .3 else .4)
        self.box(0, D - .01, 0, W, .02, .1, 0x8a857c, .6); [self.box(s * (W / 2 - .01), D / 2, 0, .02, D, .1, 0x8a857c, .6) for s in (-1, 1)]
        C = [(.86, .94, 1.), (1., .93, .82), (1., .80, .58)][warm]
        if lamp == 'panel':
            for x in (-1.45, 1.45) if W > 4 else (0,):
                for y in np.arange(.9, D - .3, 1.35): self.box(x, y, H - .035, .62, .62, .02, C, .4, 0, 1.); self.box(x, y, H - .03, .68, .68, .012, 0xd0cfca, .5); self.lamps.append((x, y, H - .06, 1.1, C, 26 * power))
        elif lamp == 'tube':
            for x in (-1.5, 0, 1.5):
                self.box(x, D / 2, H - .06, .10, D * .75, .04, 0xdfdfdb, .5); self.box(x, D / 2, H - .085, .035, D * .72, .03, C, .4, 0, 1.6); self.lamps.append((x, D / 2, H - .12, D * .5, C, 40 * power))
        elif lamp == 'spot':
            for x in (-2.1, -.7, .7, 2.1):
                self.box(x, D / 2, H - .05, .03, D * .8, .03, BLACK, .5)
                for y in np.arange(.5, D - .2, .8): self.cyl(x, y, H - .17, .035, .12, BLACK, 8, .045); self.cyl(x, y, H - .175, .032, .006, C, 8, light=2.5); self.lamps.append((x, y, H - .2, .1, C, 9 * power))
        elif lamp == 'cove':
            [self.box(s * 2.35, D / 2, H - .2, .06, D * .9, .16, ceil, .8) for s in (-1, 1)]; [self.box(s * 2.45, D / 2, H - .1, .04, D * .88, .03, C, .5, 0, 1.4) for s in (-1, 1)]; self.lamps += [(s * 2.3, D / 2, H - .1, D * .6, C, 42 * power) for s in (-1, 1)]
            for x in (-1.2, 0, 1.2):
                for y in np.arange(.7, D - .3, 1.1): self.cyl(x, y, H - .03, .05, .012, C, 10, light=2.2); self.lamps.append((x, y, H - .06, .12, C, 11 * power))
        elif lamp == 'pendant':
            for x in (-1.7, 0, 1.7):
                for y in (1.3, 2.9): self.tube([(x, y, H), (x, y, 2.12)], .006, BLACK, 4); self.lathe(x, y, 1.9, [(.17, 0), (.13, .1), (.04, .2), (.02, .23)], 0x2a2a2c, 14, .4, .5); self.ball(x, y, 1.93, .06, C, 8, light=2.); self.lamps.append((x, y, 1.88, .2, C, 20 * power))
            self.lamps.append((0, D / 2, H - .1, 2.5, C, 22 * power))
        return self

    # ---- furniture
    def shelf(self, x, y, w, h, d, n, goods, side='back', col=WHITE, pal=MIX, back=None, base=.12, fill=.96, light=False, key=.38, frame=.02, **k):
        """Shelf unit against a wall. side: back, left, right or isle (goods on the front). goods is the name of a filler."""
        o, t = self.off.copy(), self.turn; self.at(o[0] + x, o[1] + y, o[2], {'back': 0, 'isle': 0, 'left': 90, 'right': -90}[side]); b = lin(col) if back is None else lin(back)
        self.box(0, d / 2 - .01, base, w, .02, h - base, b, .7); [self.box(s * w / 2, 0, 0, frame * 1.4, d, h, col, .5) for s in (-1, 1)]; self.box(0, 0, 0, w, d * .96, base, lin(col) * .7, .6)
        for i in range(n):
            z = base + (h - base) * i / n; g = (h - base) / n; self.box(0, 0, z, w, d, frame, col, .5); self.box(0, -d / 2 - .004, z - .015, w, .008, .038, 0xefe9d8 if i % 2 else 0xe9d94a, .5) if light is False and frame < .03 else None
            if light: self.box(0, -d / 2 + .03, z + g - .012, w * .96, .02, .008, (1, .92, .78), .5, 0, 1.4)
            getattr(self, 'g_' + goods)(w * fill, d, z + frame, g - frame - .03, pal, i, **k)
        self.box(0, 0, h, w, d, frame, col, .5); self.off, self.turn = o, t

    def counter(self, x, y, w, d=.6, h=.95, col=WOOD, top=0xd8d3c8, turn=0, panel=None, till=True):
        o, t = self.off.copy(), self.turn; self.at(o[0] + x, o[1] + y, o[2], turn); self.box(0, 0, .08, w, d, h - .08, col, .45); self.box(0, 0, 0, w - .1, d - .1, .08, BLACK); self.box(0, 0, h, w + .06, d + .06, .04, top, .2)
        if panel is not None: n = max(1, int(w / .5)); [self.box(-w / 2 + (i + .5) * w / n, -d / 2 - .006, .14, w / n - .05, .014, h - .22, panel, .5) for i in range(n)]
        if till: self.box(w * .28, .02, h + .04, .34, .30, .08, DARK, .4); self.box(w * .28, .08, h + .12, .30, .03, .24, BLACK, .3, tilt=-14); self.box(w * .28, .058, h + .15, .26, .01, .18, 0x7fb4d8, .3, 0, .22, tilt=-14); self.box(w * .05, -.05, h + .04, .10, .18, .05, 0x55585c, .4)
        self.off, self.turn = o, t

    def showcase(self, x, y, w, goods, pal=MIX, h=1.02, d=.55, turn=0, base=WHITE, trays=2, light=(1, .95, .85), glow=.9, **k):
        """Glass counter: lit trays inside a steel frame. The glass itself is left out, only its edges show."""
        o, t = self.off.copy(), self.turn; self.at(o[0] + x, o[1] + y, o[2], turn); b = h * .38; self.box(0, 0, 0, w, d, b, base, .4); self.box(0, d / 2 - .01, b, w, .02, h - b, lin(base) * .8, .4)
        for sx in (-1, 1): [self.box(sx * (w / 2 - .01), sy * (d / 2 - .01), b, .02, .02, h - b, STEEL, .25, .8) for sy in (-1, 1)]
        self.box(0, -d / 2 + .01, h, w, .02, .02, STEEL, .25, .8); self.box(0, d / 2 - .1, h, w, .2, .02, 0xcfd6d8, .1); self.box(0, -d / 2 + .04, h - .03, w * .97, .03, .014, light, .4, 0, glow * 2)
        for i in range(trays): z = b + .02 + (h - b) * i / trays; dd = d * (1 - .25 * i); yy = (d - dd) / 2; self.box(0, yy, z - .012, w * .98, dd * .96, .012, 0xe9ece9, .2); u = self.off.copy(); c, s = math.cos(self.turn), math.sin(self.turn); self.off = u + np.array([-s * yy, c * yy, 0], F); getattr(self, 'g_' + goods)(w * .94, dd * .9, z, (h - b) / trays - .05, pal, i, **k); self.off = u
        self.off, self.turn = o, t

    def table(self, x, y, w=.8, d=.8, h=.75, col=OAK, leg=DARK, chairs=4, seat=WOOD, round_=False, set_=True, sofa=False):
        self.cyl(x, y, h - .03, w / 2, .03, col, 20, rough=.35) if round_ else self.box(x, y, h - .035, w, d, .035, col, .35); self.cyl(x, y, .03, .035, h - .06, leg, 8, metal=.6, rough=.35); self.cyl(x, y, 0, .24, .03, leg, 14, metal=.6, rough=.35)
        P = [(-w / 2 - .22, 0, 90), (w / 2 + .22, 0, -90), (0, -d / 2 - .22, 180), (0, d / 2 + .22, 0)][:chairs]
        for a, b, q in P: self.chair(x + a, y + b, q + self.r.uniform(-14, 14), seat)
        if set_: self.box(x + .05, y + .04, h, .10, .06, .12, 0xe8e4da, .6); self.cyl(x - .06, y + .06, h, .028, .15, 0xb03022, 8, .02); self.cyl(x - .13, y + .04, h, .028, .13, 0xd8a92c, 8, .02); [self.cyl(x + a * w * .3, y + b * d * .27, h, .10, .012, 0xf2efe8, 14, .12, rough=.2) for a, b in ((-1, -1), (1, 1))]

    def chair(self, x, y, turn=0, col=WOOD, frame=None, h=.45):
        o, t = self.off.copy(), self.turn; c, s = math.cos(t), math.sin(t); self.off = o + np.array([x * c - y * s, x * s + y * c, 0], F); self.turn = t + math.radians(turn); f = DARK if frame is None else frame
        self.box(0, 0, h, .42, .42, .045, col, .5); self.box(0, .20, h + .20, .40, .03, .26, col, .5, tilt=-6); [self.box(a * .18, b * .18, 0, .025, .025, h if b < 0 else h + .42, f, .4, .5) for a in (-1, 1) for b in (-1, 1)]; self.off, self.turn = o, t

    def sofa(self, x, y, w=1.9, turn=0, col=0x6e6a62, cushion=0xc08a3a):
        o, t = self.off.copy(), self.turn; self.at(o[0] + x, o[1] + y, 0, turn); self.box(0, .01, .11, w - .03, .82, .27, col, .9); self.box(0, .33, .3, w - .03, .20, .50, col, .9)  # never in one plane with the arms: that comes out black
        [self.box(s * (w / 2 - .09), 0, .1, .18, .85, .5, col, .9) for s in (-1, 1)]; n = max(1, round((w - .36) / .7)); [self.box(-(w - .36) / 2 + (i + .5) * (w - .36) / n, -.06, .38, (w - .40) / n, .68, .13, lin(col) * 1.1, .9) for i in range(n)]; [self.box(s * (w / 2 - .36), .16, .50, .38, .12, .36, cushion, .9, tilt=-18, turn=s * 8) for s in (-1, 1)]; self.off, self.turn = o, t

    def bed(self, x, y, w=1.6, turn=0, col=0xe8e4dc, throw=0x3f5d73, head=0x5a4030):
        o, t = self.off.copy(), self.turn; self.at(o[0] + x, o[1] + y, 0, turn); self.box(0, 0, 0, w, 2., .28, head, .7); self.box(0, 0, .28, w, 1.98, .24, col, .9); self.box(0, -.55, .5, w + .03, .8, .04, throw, .9); self.box(0, 1.03, 0, w + .2, .08, 1.15, head, .7); [self.box(s * w * .25, .74, .52, w * .42, .4, .14, 0xf4f1ea, .9, tilt=16) for s in (-1, 1)]; self.off, self.turn = o, t

    def plant(self, x, y, h=1.2, pot=0xb9b2a4):
        r = self.r; self.lathe(x, y, 0, [(.13, 0), (.18, .3), (.16, .32)], pot, 14, .7)
        for i in range(26): a, l, u = r.uniform(0, 2 * pi), r.uniform(.4, 1) * h * .45, r.uniform(.3, 1); p = np.array([x, y, .3 + h * .5 * u * r.random()]); d = np.array([math.cos(a) * .7, math.sin(a) * .7, .9]); e = p + d * l; s = np.array([-math.sin(a), math.cos(a), 0]) * .045; mid = (p + e) / 2 + (0, 0, .05); self.add([p, mid - s, e, mid + s], [(0, 1, 2, 3)], lin([0x2f5b2a, 0x3f7434, 0x27502a][i % 3]), .5)

    def tv(self, x, y, z, w, pal=None, wall='back', glow=.55):
        """A screen with a soft picture."""
        h = w * .56; k = {'back': (0, -.03, 0), 'left': (.03, 0, 90), 'right': (-.03, 0, -90)}[wall]; o, t = self.off.copy(), self.turn; self.at(o[0] + x, o[1] + y, o[2] + z, k[2] if wall != 'back' else 0); self.box(0, 0, 0, w + .03, .04, h + .03, BLACK, .2); self.picture(0, -.023, .015, w, h, view(self.r, pal), glow, .2); self.off, self.turn = o, t

    def poster(self, x, y, z, w, h, wall='back', kind=None, glow=0., frame=0xd8d4ca):
        P = view(self.r, kind, 14, max(6, int(14 * w / h))); a = {'back': (w + .05, .02), 'left': (.02, w + .05), 'right': (.02, w + .05)}[wall]; k = {'back': (0, .015), 'left': (-.015, 0), 'right': (.015, 0)}[wall]; self.box(x + k[0], y + k[1], z - .025, *a, h + .05, frame, .5); self.picture(x, y - (.002 if wall == 'back' else 0), z, w, h, P, glow, .4, wall) if wall != 'right' else self.picture(x - .002, y, z, w, h, P, glow, .4, wall)

    def menu(self, x, y, z, w, h, n=3, base=0x2a1c14, wall='back', glow=.5, dish=EARTH):
        """Lit menu boards: a picture of a dish and lines that are too small to read."""
        r = self.r
        for i in range(n):
            q = np.tile(lin(base), (22, 16, 1)); ww = w / n; q[1:3, 2:12] = lin(0xe9c46a)
            for j in range(4, 20, 2): q[j, 1:int(r.integers(5, 9))] = lin(0xe8e2d4); q[j, 9:11] = lin(0xe9c46a)
            for a in range(4, 21):
                for b in range(16):
                    for cy in (8, 16):
                        if (a - cy) ** 2 + (b - 13) ** 2 < 8: q[a, b] = lin(dish[(a * 3 + b) % len(dish)]) * 1.4
            xx = x - w / 2 + (i + .5) * ww; self.box(xx, y + .02, z - .02, ww - .02, .03, h + .04, BLACK, .4); self.picture(xx, y, z, ww - .05, h, q, glow, .4)

    def ac(self, x, y, z=2.35): self.box(x, y - .11, z, .85, .22, .28, 0xf0efea, .4); self.box(x, y - .222, z + .03, .78, .01, .05, 0x55595c, .5); self.box(x + .34, y - .222, z + .20, .05, .01, .02, 0x7fd08a, .5, 0, .6)
    def clock(self, x, y, z): self.cyl(x, y, z, .15, .03, BLACK, 20, axis='y'); self.cyl(x, y - .012, z, .13, .03, 0xf4f2ea, 20, axis='y'); self.box(x, y - .02, z, .012, .01, .09, BLACK); self.box(x + .03, y - .02, z, .06, .01, .012, BLACK)

    def mannequin(self, x, y, col, z=0, h=1.7, long=False, scarf=None, turn=0):
        k = h / 1.7; s = 0xd9c7b0; self.cyl(x, y, z, .16, .02, STEEL, 14, metal=.8); self.cyl(x, y, z, .015, .9 * k, STEEL, 6, metal=.8)
        p = [(.30 if long else .22, .06 if long else .55), (.24 if long else .20, .5), (.17, .85), (.14, 1.02), (.18, 1.22), (.19, 1.36), (.10, 1.45), (.05, 1.47)]; self.lathe(x, y, z, [(a, b * k) for a, b in p], col, 14, .8); self.cyl(x, y, z + 1.45 * k, .045, .1, s, 8); self.ball(x, y, z + 1.62 * k, .095, s if scarf is None else scarf, 10, 1.2, rough=.5)
        for q in (-1, 1): self.tube([(x + q * .19, y, z + 1.37 * k), (x + q * .27, y - .02, z + 1.1 * k), (x + q * .25, y - .08, z + .84 * k)], .045, col, 7, rough=.8)
        if scarf is not None: self.lathe(x, y, z, [(.21, 1.18 * k), (.17, 1.4 * k), (.12, 1.52 * k), (.11, 1.7 * k)], scarf, 12, .85)

    def rail(self, x, y, w, col=SILK, h=1.55, drop=1.0, turn=0, n=None):
        """Clothes on hangers."""
        o, t = self.off.copy(), self.turn; self.at(o[0] + x, o[1] + y, o[2], turn); self.tube([(-w / 2, 0, h), (w / 2, 0, h)], .013, STEEL, 6, metal=.9, rough=.25); [self.box(s * w / 2, 0, 0, .025, .025, h, STEEL, .3, .8) for s in (-1, 1)]; [self.box(s * w / 2, 0, 0, .03, .45, .02, STEEL, .3, .8) for s in (-1, 1)]
        n = n or int(w / .055)
        for i in range(n):
            u = -w / 2 + .05 + (w - .1) * i / max(1, n - 1); c = lin(col[self.r.integers(len(col))]); d = drop * self.r.uniform(.8, 1); g = self.r.uniform(-8, 8); self.add([(u - .012, -.05, h - .06), (u + .012, -.05, h - .06), (u + .012, .05, h - .06), (u - .012, .05, h - .06), (u - .016, -.24, h - .16), (u + .016, -.24, h - .16), (u + .016, .24, h - .16), (u - .016, .24, h - .16), (u - .02, -.23, h - d), (u + .02, -.23, h - d), (u + .02, .23, h - d), (u - .02, .23, h - d)], [(0, 1, 5, 4), (4, 5, 9, 8), (1, 2, 6, 5), (5, 6, 10, 9), (3, 0, 4, 7), (7, 4, 8, 11), (2, 3, 7, 6), (6, 7, 11, 10)], c, .9)
        self.off, self.turn = o, t

    # ---- goods on shelves: width, depth, height of the shelf in local metres, front is -y
    def _row(self, w, a, b, gap=.004):
        u = -w / 2
        while True:
            q = self.r.uniform(a, b)
            if u + q > w / 2: return
            yield u + q / 2, q; u += q + gap

    def g_boxes(self, w, d, z, h, pal, i, a=.05, b=.16, k=1., brand=True):
        c = None; run = 0
        for x, q in self._row(w, a, b):
            if run <= 0: c = lin(pal[self.r.integers(len(pal))]); hh = h * self.r.uniform(.55, .97) * k; run = self.r.integers(1, 5); lab = lin(pal[self.r.integers(len(pal))])
            run -= 1; dd = d * .8; self.box(x, .02, z, q, dd, hh, c * self.r.uniform(.9, 1.05), .55)
            if brand and q > .03: self.box(x, .02 - dd / 2 - .002, z + hh * .45, q * .8, .004, hh * .32, lab, .5); self.box(x, .02 - dd / 2 - .003, z + hh * .16, q * .55, .004, hh * .07, 0xefece2, .5)

    def g_cans(self, w, d, z, h, pal, i, r=.036, tall=.11, stack=2, top=STEEL):
        n = int(w / (2.15 * r)); c = lin(pal[0]); lab = c; k = min(stack, max(1, int(h / tall)))
        for j in range(n):
            if j % self.r.integers(3, 7) == 0: c, lab = lin(pal[self.r.integers(len(pal))]), lin(pal[self.r.integers(len(pal))])
            for s in range(k): x = -w / 2 + (j + .5) * w / n; self.lathe(x, -d * .22, z + s * tall, [(r, 0), (r, tall * .3), (r, tall * .72), (r, tall * .97)], c, 9, .3, cols=[c, lab, c]); self.cyl(x, -d * .22, z + s * tall + tall * .955, r * .9, tall * .02, top, 9, metal=.8, rough=.3)
        self.box(0, d * .1, z, w, d * .3, min(h, k * tall) * .97, lin(pal[i % len(pal)]) * .4, .7)

    def g_bottles(self, w, d, z, h, pal, i, r=.034, tall=None, cap=None, glassy=.15, light=0.):
        tall = min(h * .95, tall or .27); n = int(w / (2.3 * r)); c = lin(pal[0]); lab = lin(WHITE)
        for j in range(n):
            if j % self.r.integers(3, 8) == 0: c, lab, kk = lin(pal[self.r.integers(len(pal))]), lin(MIX[self.r.integers(len(MIX))]), self.r.uniform(.78, 1)
            for row in (0, 1): x = -w / 2 + (j + .5) * w / n; t = tall * kk; y = -d * .28 + row * r * 2.4; self.lathe(x, y, z, [(r * .95, 0), (r, t * .06), (r, t * .22), (r, t * .5), (r, t * .62), (r * .38, t * .8), (r * .36, t * .9), (r * .42, t * .9), (r * .42, t)], c, 8, glassy, light=light, cols=[c, c, lab, c, c, c, lin(cap) if cap else lab, lin(cap) if cap else lab])

    def g_jars(self, w, d, z, h, pal, i, r=.07, tall=.2):
        n = int(w / (2.2 * r)); tall = min(tall, h * .9)
        for j in range(n): x = -w / 2 + (j + .5) * w / n; c = lin(pal[self.r.integers(len(pal))]); self.lathe(x, -d * .15, z, [(r * .9, 0), (r, .02), (r, tall * .75), (r * .8, tall * .84), (r * .8, tall * .85), (r * .85, tall)], c, 12, .15, cols=[c, c, c, c, lin(0xc9a14a)])

    def g_books(self, w, d, z, h, pal, i, a=.016, b=.05):
        tilt = 0
        for x, q in self._row(w, a, b, .001):
            if self.r.random() < .02: continue
            c = lin(pal[self.r.integers(len(pal))]) * self.r.uniform(.6, 1.1); hh = h * self.r.uniform(.66, .95); self.box(x, -.02, z, q, d * .7, hh, c, .6); q > .022 and self.box(x, -.02 - d * .35 - .001, z + hh * .55, q * .7, .003, hh * .25, 0xe8dfc4, .6)

    def g_folded(self, w, d, z, h, pal, i, cell=.30):
        n = max(1, int(w / cell))
        for j in range(n):
            x = -w / 2 + (j + .5) * w / n; m = max(2, int(h * self.r.uniform(.6, .95) / .035)); c = lin(pal[self.r.integers(len(pal))])
            for s in range(m): c = lin(pal[self.r.integers(len(pal))]) if self.r.random() < .45 else c; self.box(x + self.r.uniform(-.006, .006), -.02, z + s * .035, w / n * .86, d * .8, .032, c * self.r.uniform(.85, 1.05), .95)

    def g_rolls(self, w, d, z, h, pal, i, r=.055):
        """Rolls of cloth, ends to the front."""
        for lay in range(max(1, int(h / (r * 1.8)))):
            n = int(w / (2 * r)) - lay % 2
            for j in range(n):
                x = -w / 2 + (j + .5 + .5 * (lay % 2)) * 2 * r; c = lin(pal[self.r.integers(len(pal))]); q = r * self.r.uniform(.85, .98); self.cyl(x, -d / 2 - self.r.uniform(0, .05), z + r + lay * r * 1.75, q, d * .95, c, 12, axis='y', rough=.9); self.cyl(x, -d / 2 - .055, z + r + lay * r * 1.75, q * .3, .02, 0xb99c6c, 8, axis='y')

    def g_upright(self, w, d, z, h, pal, i, r=.05):
        """Bolts of cloth that stand side by side with a hanging end."""
        for x, q in self._row(w, .09, .14, .006): c = lin(pal[self.r.integers(len(pal))]); hh = h * self.r.uniform(.86, .98); self.box(x, 0, z, q, d * .6, hh, c, .85); self.r.random() < .5 and self.box(x, -d * .3 - .004, z + hh * .1, q * .3, .006, hh * .85, lin(0xd9b65a), .5)

    def g_shoes(self, w, d, z, h, pal, i, cell=.24):
        n = int(w / cell)
        for j in range(n):
            c = lin(pal[self.r.integers(len(pal))]); x0 = -w / 2 + (j + .5) * w / n; u = self.r.random()
            for s in (-.045, .045):
                x = x0 + s; self.box(x, -.02, z, .075, .26, .022, 0xe6e2da if u < .5 else BLACK, .7); self.add([(x - .035, -.15, z + .02), (x + .035, -.15, z + .02), (x + .036, .11, z + .02), (x - .036, .11, z + .02), (x - .028, -.12, z + .05), (x + .028, -.12, z + .05), (x + .03, -.02, z + .10), (x - .03, -.02, z + .10), (x + .032, .11, z + .125), (x - .032, .11, z + .125)], [(0, 1, 5, 4), (4, 5, 6, 7), (7, 6, 8, 9), (1, 2, 8, 6), (1, 6, 5), (0, 4, 7), (0, 7, 9, 3), (3, 9, 8, 2)], c, .5)

    def g_bags(self, w, d, z, h, pal, i, cell=.36):
        n = max(1, int(w / cell))
        for j in range(n): x = -w / 2 + (j + .5) * w / n; c = lin(pal[self.r.integers(len(pal))]); hh = min(h * .62, .30); ww = w / n * .72; self.add([(x - ww / 2, -.09, z), (x + ww / 2, -.09, z), (x + ww / 2, .09, z), (x - ww / 2, .09, z), (x - ww * .4, -.05, z + hh), (x + ww * .4, -.05, z + hh), (x + ww * .4, .05, z + hh), (x - ww * .4, .05, z + hh)], CUBE_F, c, .45); self.tube([(x - ww * .22, -.05, z + hh), (x - ww * .16, -.05, z + hh * 1.4), (x + ww * .16, -.05, z + hh * 1.4), (x + ww * .22, -.05, z + hh)], .009, c * .7, 5); self.box(x, -.085, z + hh * .55, .035, .02, .03, 0xc9a14a, .3, .8)

    def g_small(self, w, d, z, h, pal, i, cell=.10, ground=None):
        """Little things on a tray: rings, phones, frames, watches."""
        n, m = max(1, int(w / cell)), max(1, int(d / cell)); ground is not None and self.box(0, 0, z, w, d * .95, .012, ground, .9)
        for a in range(n):
            for b in range(m): x, y = -w / 2 + (a + .5) * w / n, -d / 2 + (b + .5) * d / m; c = lin(pal[self.r.integers(len(pal))]); self.box(x, y, z + .012, cell * .55, cell * .6, .02 + .02 * b, c, .25, .4, tilt=12)

    def g_gold(self, w, d, z, h, pal, i, ground=0x2a1a3a):
        """Necklaces on busts and bangles on rods."""
        n = max(1, int(w / .20)); self.box(0, .05, z, w, d * .8, .015, ground, .95)
        for j in range(n):
            x = -w / 2 + (j + .5) * w / n; g = (0.95, .58, .16)
            if (j + i) % 3: self.lathe(x, .02, z + .01, [(.05, 0), (.075, .08), (.045, min(h, .2) * .8), (.02, min(h, .2))], ground, 10, .95); [self.tube([(x + q * math.sin(t), .02 - q * math.cos(t) - .012, z + zz + .02 * math.cos(t) * -1) for t in np.linspace(-1.5, 1.5, 9)], .006, g, 5, metal=1., rough=.18) for q, zz in ((.07, .10), (.078, .075), (.06, .13))]
            else: self.cyl(x - .07, 0, z + .09, .012, .14, 0xe8e2d8, 8, axis='x'); [self.lathe(x - .055 + k * .018, 0, z + .09, [(.035, 0), (.038, .006), (.035, .012)], g, 12, .15, 1., axis='x') for k in range(7)]

    def g_bread(self, w, d, z, h, pal, i):
        k = i % 3; self.box(0, 0, z, w, d * .95, .02, 0x9b6b3c, .8); n = int(w / (.12 if k else .30))
        for a in range(n):
            for b in range(1 if k == 0 else 3):
                x = -w / 2 + (a + .5) * w / n + self.r.uniform(-.01, .01); y = -d * .3 + b * d * .28; c = lin(0xb06a25) * self.r.uniform(.75, 1.25)
                if k == 0: self.lathe(x - .13, 0, z + .07, [(.02, 0), (.055, .03), (.06, .13), (.055, .23), (.02, .26)], c, 9, .6, axis='x'); self.box(x, -.02, z + .115, .012, .07, .008, 0xe3b878, .7, turn=30)
                elif k == 1: self.ball(x, y, z + .05, .055, c, 9, .7, rough=.5)
                else: self.lathe(x, y, z + .02, [(.05, 0), (.05, .02), (.02, .03)], c, 10, .5); self.ball(x, y, z + .045, .012, 0x7a1f1f, 6)

    def g_cakes(self, w, d, z, h, pal, i):
        n = max(1, int(w / .30)); P = [0xf3e3d0, 0x4a2415, 0xf0b9c4, 0xd9e6b8, 0xf6efe4, 0xc96a2a]
        for a in range(n): x = -w / 2 + (a + .5) * w / n; c, e = lin(P[self.r.integers(6)]), lin(P[self.r.integers(6)]); self.cyl(x, 0, z, .125, .012, 0xd8c58a, 18, metal=.5); self.lathe(x, 0, z + .012, [(.105, 0), (.107, .035), (.107, .05), (.105, .09), (.09, .10)], c, 18, .5, cols=[c, e, c, c]); [self.ball(x + .08 * math.cos(t), .08 * math.sin(t), z + .115, .016, 0xb01c28 if a % 2 else e, 6) for t in np.arange(8) * pi / 4]

    def g_sweets(self, w, d, z, h, pal, i):
        n = max(1, int(w / .28)); P = [0xe0952a, 0xf2e4c4, 0x7a4a22, 0x9db553, 0xe6c04c, 0xc8541f]
        for a in range(n):
            x = -w / 2 + (a + .5) * w / n; c = lin(P[self.r.integers(6)]); self.box(x, 0, z, w / n * .94, d * .9, .015, STEEL, .3, .8)
            for p in range(5):
                for q in range(5):
                    for u in range(2 if self.r.random() < .7 else 3): X, Y, Z = x - .10 + p * .05, -d * .34 + q * d * .17, z + .02 + u * .034; self.ball(X, Y, Z + .018, .023, c, 7) if a % 2 else self.box(X, Y, Z, .042, .042, .03, c, .6)

    def g_heap(self, w, d, z, h, pal, i, cell=.40, r=.038, box=0x9b7a4c, sort=None):
        """Crates with heaps of round goods."""
        n = max(1, int(w / cell))
        for a in range(n):
            x = -w / 2 + (a + .5) * w / n; c = lin(pal[(a + i * 3) % len(pal)]); ww = w / n * .94; self.box(x, 0, z, ww, d * .92, .10, box, .8)
            for p in range(int(ww / r / 2)):
                for q in range(int(d * .9 / r / 2)): X, Y = x - ww / 2 + (p + .5) * r * 2, -d * .45 + (q + .5) * r * 2; k = 1 - (abs(X - x) / ww * 2) ** 2; self.ball(X + self.r.uniform(-.4, .4) * r, Y, z + .10 + .06 * k + self.r.uniform(0, .02), r * self.r.uniform(.85, 1.1), c * self.r.uniform(.8, 1.15), 7, rough=.4)

    def g_sacks(self, w, d, z, h, pal, i, r=.19):
        n = max(1, int(w / (2.15 * r)))
        for a in range(n): x = -w / 2 + (a + .5) * w / n; c = lin(pal[(a * 5 + i) % len(pal)]); self.lathe(x, 0, z, [(r * .85, 0), (r, .1), (r * .95, .34), (r * 1.03, .40), (r * .92, .40), (r * .6, .47), (.02, .52)], 0xb79b6b, 16, .95, cols=[lin(0xb79b6b)] * 4 + [c, c]); self.box(x, -r * .5, z + .47, .12, .004, .09, 0xf4f0e2, .6, tilt=-20)

    def g_fish(self, w, d, z, h, pal, i):
        self.box(0, 0, z, w, d, .05, 0xdfe9ee, .3)
        for a in range(int(w / .05)):
            for b in range(int(d / .05)): self.r.random() < .5 and self.ball(-w / 2 + a * .05, -d / 2 + b * .05, z + .05, .028, 0xe6eef2, 5, rough=.15)
        n = int(w / .11)
        for a in range(n):
            for b in (-1, 1): c = lin([0x9aa7ae, 0xc9786a, 0x7e8b94, 0xb8a98c][(a // 5 + i) % 4]) * self.r.uniform(.8, 1.1); self.lathe(-w / 2 + (a + .5) * w / n, b * d * .24 - .13, z + .09, [(.008, 0), (.032, .05), (.036, .12), (.02, .21), (.008, .24), (.04, .28)], c, 8, .22, .3, axis='y')

    def g_tools(self, w, d, z, h, pal, i):
        for x, q in self._row(w, .10, .26, .02):
            c = lin([0xd9a21c, 0xc4281f, 0x1f5f8f, 0x2d6b38, 0xe06a1a][self.r.integers(5)]); u = self.r.random()
            if u < .4: self.box(x, 0, z, q, d * .7, h * .6, c, .5); self.box(x, -d * .35 - .003, z + h * .2, q * .7, .005, h * .25, 0xf0ede0, .5)
            elif u < .7: self.cyl(x, -.05, z, min(q / 2, .08), h * .7, c, 12); self.cyl(x, -.05, z + h * .7, min(q / 2, .08) * .9, .02, STEEL, 12, metal=.8)
            else: self.box(x, -.03, z + .03, q * .5, .09, .09, c, .4); self.cyl(x, -.16, z + .07, .014, .1, STEEL, 8, axis='y', metal=.9); self.box(x, .03, z, .05, .06, h * .55, BLACK, .6)

    def g_paint(self, w, d, z, h, pal, i, r=.085):
        n = int(w / (2.2 * r)); m = max(1, int(h / .2))
        for a in range(n):
            for s in range(m): c = lin(pal[self.r.integers(len(pal))]); x = -w / 2 + (a + .5) * w / n; self.lathe(x, -.03, z + s * .195, [(r, 0), (r, .05), (r, .13), (r, .175), (r * 1.04, .176), (r * 1.04, .186)], c, 12, .35, cols=[lin(0xe9e7e0), c, lin(0xe9e7e0), lin(STEEL), lin(STEEL)])

    def g_pots(self, w, d, z, h, pal, i, r=.12):
        n = int(w / (2.3 * r))
        for a in range(n):
            x = -w / 2 + (a + .5) * w / n; q = r * self.r.uniform(.7, 1); hh = min(h * .8, q * 1.1); c = lin([STEEL, 0x33353a, 0xb0362a, 0xc9a06a][self.r.integers(4)]); self.lathe(x, 0, z, [(q * .92, 0), (q, .02), (q, hh), (q * 1.04, hh), (q * .9, hh + .02), (.02, hh + .05)], c, 16, .2, .7); self.ball(x, 0, z + hh + .06, .015, BLACK, 6); [self.box(x + s * q * 1.12, 0, z + hh * .7, .04, .06, .012, BLACK) for s in (-1, 1)]

    def g_toys(self, w, d, z, h, pal, i):
        for x, q in self._row(w, .14, .26, .015):
            c = lin(pal[self.r.integers(len(pal))]); u = self.r.random(); k = min(h * .9, .30)
            if u < .35: self.ball(x, 0, z + k * .28, k * .28, c, 10, 1.1, rough=.95); self.ball(x, -.02, z + k * .68, k * .22, c, 10, rough=.95); [self.ball(x + s * k * .17, 0, z + k * .86, k * .08, c, 7, rough=.95) for s in (-1, 1)]; [self.ball(x + s * k * .27, -.04, z + k * .30, k * .09, c, 7, rough=.95) for s in (-1, 1)]
            elif u < .7: self.box(x, 0, z, q, d * .7, k * .9, c, .4); self.box(x, -d * .35 - .004, z + k * .2, q * .75, .005, k * .5, pal[self.r.integers(len(pal))], .3)
            else: self.box(x, 0, z + .03, q * .9, .1, .05, c, .3); self.box(x, 0, z + .08, q * .5, .09, .04, 0xbfd8e4, .2); [self.cyl(x + s * q * .28, -.06, z + .03, .03, .02, BLACK, 10, axis='y') for s in (-1, 1)]


def view(r, kind=None, a=16, b=24):
    """An abstract picture: sea, dune, skyline, flower, plan. No photo and no place that you could name."""
    kind = kind or ['sea', 'dune', 'city', 'leaf', 'plan', 'face'][r.integers(6)]; Y, X = np.meshgrid(np.linspace(0, 1, a), np.linspace(0, 1, b), indexing='ij'); mix = lambda p, q, t: np.asarray(p, F) * (1 - t[..., None]) + np.asarray(q, F) * t[..., None]; s = mix(lin(0x3f86c8), lin(0xf2d7b0), Y ** 1.3)
    if kind == 'sea': s = np.where((Y > .5)[..., None], mix(lin(0x1d8fa8), lin(0x7fd0c8), (Y - .5) * 2), s); s = np.where((Y > .82 + .06 * np.sin(X * 6))[..., None], lin(0xecd7a8), s); s = np.where((((X - .7) * 1.5) ** 2 + (Y - .25) ** 2 < .012)[..., None], lin(0xfff2cc), s)
    elif kind == 'dune': s = np.where((Y > .45 + .16 * np.sin(X * 5 + r.random() * 6))[..., None], mix(lin(0xd9853a), lin(0x9b4a1c), Y), s); s = np.where((Y > .70 + .12 * np.sin(X * 7 + 1))[..., None], lin(0xe8a55a), s)
    elif kind == 'city': h = r.uniform(.25, .75, 9)[(X * 8.99).astype(int)]; s = np.where((Y > h)[..., None], mix(lin(0x2a4460), lin(0x6f8ba6), h), mix(lin(0xf0925a), lin(0x3a4f8a), 1 - Y)); s = np.where((Y > .9)[..., None], lin(0x1d2c3a), s)
    elif kind == 'leaf': t = np.sin(X * 9 + Y * 14) * np.cos(Y * 7 - X * 5); s = np.where((t > .2)[..., None], lin(0x2f7a45), np.where((t > -.2)[..., None], lin(0x9cc46a), lin(0xf4f0e0)))
    elif kind == 'plan': s = np.tile(lin(0xf2efe6), (a, b, 1)); s[2:4, 2:b // 2] = lin(0xb23a2a); [s.__setitem__((j, slice(2, int(r.integers(b // 2, b - 2)))), lin(0x6f7378)) for j in range(6, a - 1, 2)]
    else: s = mix(lin(0xe9c9b8), lin(0xc98f9a), Y); q = ((X - .5) * 1.5) ** 2 + (Y - .42) ** 2; s = np.where((q < .10)[..., None], lin(0x2a1a14), s); s = np.where((((X - .5) * 1.7) ** 2 + (Y - .46) ** 2 < .055)[..., None], lin(0xc98d68), s); s = np.where((Y > .8)[..., None], lin(0x8c1f3f), s)
    return s


# ---- the shops -------------------------------------------------------------------------------------------------------
def aisle(m, goods, y=2.0, xs=(-1.0, 1.0), w=1.5, h=1.5, **k): [m.shelf(x, y, w, h, .5, 4, goods, 'isle', **k) for x in xs]
def bakery(m):
    m.shell(0xe8d8bd, 0xb98d5c, D=4.2, tile=.45, warm=2, lamp='spot', back=0xc79a63); m.shelf(0, 4., 4.6, 2.2, .45, 5, 'bread', col=OAK, light=True); m.showcase(-.6, 2.2, 3.2, 'cakes', base=WOOD, trays=2); m.counter(1.9, 2.2, 1.2, col=WOOD); m.shelf(-2.65, 1.4, 1.6, 1.7, .4, 4, 'bread', 'left', col=OAK); m.table(1.9, .8, .6, .6, chairs=2, round_=True, set_=False); m.menu(1.6, 4.1, 2.25, 1.8, .5, 2)
def pharmacy(m):
    m.shell(0xf0f2ee, 0xdcdedb, D=4.2, back=0xe4eee8); [m.shelf(x, 3.95, 1.8, 2.3, .4, 7, 'boxes', pal=[0xf2f2ee, 0x3a9b6a, 0x3f7fc0, 0xe9e4d4, 0xd05a4a, 0xf4d35e, 0x7fc4c9], a=.05, b=.11, light=False) for x in (-1.9, 0, 1.9)]; m.counter(.2, 2.7, 3.4, col=0xf0f0ec, panel=0x2f9b62); [m.shelf(s * 2.66, 1.5, 2., 2., .38, 6, 'bottles', q, pal=[0xf4f4f0, 0xa8d5b8, 0xf0c9a0, 0x9fc4e0, 0xe8a8b8], r=.028, tall=.2) for s, q in ((-1, 'left'), (1, 'right'))]; m.box(0, 3.72, 2.45, .5, .04, .16, 0x30b060, light=.9); m.box(0, 3.72, 2.28, .16, .04, .5, 0x30b060, light=.9); m.shelf(-1.1, 1.0, .9, 1.2, .4, 4, 'boxes', 'isle', pal=PASTEL)
def laundry(m):
    m.shell(0xdce6ea, 0xcfd4d4, D=4., lamp='tube')
    for i in range(4):
        x = -2.3 + i * 1.02
        for z in (0, .92): m.box(x, 3.6, z, .92, .75, .9, 0xe6e8e8, .35); m.cyl(x, 3.22, z + .42, .30, .03, STEEL, 24, axis='y', metal=.8, rough=.2); m.cyl(x, 3.20, z + .42, .24, .03, 0x24303a, 24, axis='y', rough=.08); m.box(x, 3.215, z + .78, .8, .01, .08, 0x34495a, .3); m.cyl(x + .3, 3.19, z + .82, .03, .03, STEEL, 10, axis='y')
    m.rail(.2, 2.2, 3., [0xf4f3ee, 0xe9ebee, 0xc9d6e4, 0x2c3e5c, 0xf0ead8, 0x7a7c80], h=2.3, drop=1.25); m.counter(1.6, 1.3, 1.9, col=0x2f6f9b, panel=0xe8ecec); m.shelf(2.66, 2.8, 1.6, 2.1, .4, 5, 'folded', 'right', pal=[0xf4f3ee, 0xd8e3ec, 0xf0e8d4]); m.box(-2.2, 1.4, 0, .5, .5, .7, 0x4aa3c4, .7); m.box(-2.2, 1.4, .7, .46, .46, .12, 0xf2efe6, .95)
def cafeteria(m):
    m.shell(0xefe3c8, 0xc8b898, D=4.4, back=0xd9702a, floor2=0xb59e7a, lamp='tube', warm=1); m.counter(0, 3.6, 4.2, col=0xb8431f, panel=0xe9d8b8); m.menu(0, 4.33, 1.75, 4.4, .85, 4, 0x7a1f14); m.showcase(-1.5, 3.55, 1.2, 'sweets', h=1.35, base=0xc9c9c5); [m.table(x, y, .75, .75, col=0xe6dcc4, seat=0xc2421f) for x, y in ((-1.7, 1.2), (.1, 1.5), (1.9, 1.1))]; m.shelf(2.62, 3.1, 1., 2., .5, 5, 'bottles', 'right', pal=[0xd23a2a, 0xe88a1f, 0x2f8f4a, 0x2f2622], light=True)
def supermarket(m):
    m.shell(0xeef0ec, 0xd8d8d2, D=5., lamp='tube'); m.shelf(0, 4.7, 5.6, 2.1, .5, 5, 'boxes', a=.08, b=.2); [m.shelf(s * 2.62, 2.6, 3.8, 2., .45, 6, g, q) for s, q, g in ((-1, 'left', 'cans'), (1, 'right', 'bottles'))]; aisle(m, 'boxes', 2.9, (-1.15, 1.15), 1.6, 1.6); aisle(m, 'cans', 1.5, (-1.0,), 1.4, 1.3, stack=3); m.counter(1.5, 1.0, 1.7, col=0x2f7a48, panel=0xe8e8e0, till=True); m.box(-.9, 4.4, 2.3, 1.2, .03, .3, 0xd23a2a, light=.3); m.box(1., 4.4, 2.3, 1.2, .03, .3, 0x2f8f4a, light=.3)
def grocery(m):
    m.shell(0xe9e2cf, 0xbfb6a2, D=3.8, lamp='tube'); [m.shelf(x, 3.55, 1.85, 2.45, .45, 7, g, col=0xd8d4c8) for x, g in ((-1.9, 'boxes'), (0, 'cans'), (1.9, 'boxes'))]; [m.shelf(s * 2.64, 1.8, 2.6, 2.3, .4, 6, g, q) for s, q, g in ((-1, 'left', 'bottles'), (1, 'right', 'cans'))]; m.counter(1.0, 2.2, 1.9, col=0x8a5a33, panel=0xb98a55); m.shelf(-1.4, .9, 1.7, .55, .6, 1, 'heap', 'isle', col=PINE, pal=[0xd8742a, 0xc8b23a, 0x6d9b3a, 0xb8392a]); [m.box(.2 + i * .28, 1.9, 1.3 + (i % 2) * .3, .2, .03, .28, MIX[i], .4) for i in range(6)]
    [m.tube([(.2 + i * .28, 1.9, H), (.2 + i * .28, 1.9, 1.58 + (i % 2) * .3)], .003, DARK, 3) for i in range(6)]
def salon(m, wall, seat, lampc, warm):
    m.shell(wall, 0x4a4a4c if warm == 1 else 0xe6dcd6, D=4., warm=warm, lamp='spot', back=lampc)
    for i, x in enumerate((-1.9, 0, 1.9)):
        m.box(x, 3.93, .95, 1.1, .03, 1.35, 0x8c7a5a, .4); m.box(x, 3.905, 1.0, 1.0, .02, 1.25, 0x9fb2ba, .04, .9); m.box(x - .54, 3.88, 1.0, .03, .03, 1.25, (1, .9, .75), light=1.2); m.box(x + .54, 3.88, 1.0, .03, .03, 1.25, (1, .9, .75), light=1.2); m.box(x, 3.78, .82, 1.2, .35, .05, 0x2e2a28, .3); [m.cyl(x - .4 + k * .13, 3.75, .87, .028, .1 + .05 * (k % 3), MIX[(k * 5 + i) % 12], 8, .02) for k in range(6)]
        m.cyl(x, 2.75, 0, .28, .03, STEEL, 20, metal=.9, rough=.2); m.cyl(x, 2.75, 0, .05, .42, STEEL, 10, metal=.9, rough=.2); m.box(x, 2.75, .42, .56, .52, .13, seat, .35); m.box(x, 2.49, .5, .52, .12, .62, seat, .35, tilt=10); m.box(x, 2.44, 1.14, .28, .09, .16, seat, .35); [m.box(x + s * .31, 2.78, .62, .07, .4, .05, BLACK, .4) for s in (-1, 1)]; m.box(x, 3.15, .18, .4, .16, .03, STEEL, .3, .8)
    m.shelf(-2.68, 1.4, 1.5, 1.9, .3, 5, 'bottles', 'left', pal=[0x2b2b30, 0xe8e2d2, 0x9c4a6a, 0x3f7f8a], r=.03, tall=.2, light=True)
def barber(m): salon(m, 0xd9d4ca, 0x6b1f1c, 0x2f3b45, 1); m.sofa(2.3, 1.2, 1.4, -90, 0x2b2b2e, 0x8a2a20); m.box(2.78, 2.6, 1.3, .03, .5, .7, 0xe8e2d2); m.lathe(-2.5, .35, 1.2, [(.08, 0), (.09, .04), (.065, .05), (.065, .7), (.09, .71), (.08, .78)], 0xf0f0ec, 14, .2, cols=[lin(STEEL), lin(STEEL), lin(0xc4281f), lin(STEEL), lin(STEEL)], light=.2)
def ladies(m): salon(m, 0xf0d8d4, 0xd9a5a8, 0xc98f96, 2); m.sofa(2.3, 1.2, 1.4, -90, 0xe9d3cc, 0xb87f8a); m.plant(-1.6, .8, 1.3, 0xf0ece4); m.poster(2.86, 2.9, 1.1, .8, 1.1, 'right', 'face')
def tailor(m):
    m.shell(0xe4d6bb, 0x9a7b58, D=4., tile=.3, warm=1, lamp='tube'); [m.shelf(x, 3.75, 1.85, 2.4, .45, 5, 'upright', col=OAK, pal=[0x2c3550, 0x4a4a4e, 0x7a6a55, 0xd8d0c0, 0x5a2a2a, 0x36503f, 0x8d98a8, 0xb8a27c]) for x in (-1.9, 0)]; m.rail(1.9, 3.6, 1.7, [0xf2efe6, 0xe6ddc8, 0x3a4660, 0x6a6a6e, 0x2a2a2e], h=1.75, drop=1.2); m.counter(-.9, 2.3, 2.5, .9, .85, col=OAK, till=False)
    [m.box(-1.5 + i * .5, 2.3, .89 + i * .02, .55, .6, .04 + .02 * i, SILK[(i * 5) % 12], .95, turn=8 * i) for i in range(3)]; m.box(1.7, 1.9, .72, 1.1, .5, .04, PINE); [m.box(1.7 + s * .5, 1.9, 0, .05, .4, .72, DARK, .4, .5) for s in (-1, 1)]; m.box(1.62, 1.9, .76, .42, .16, .09, BLACK, .2); m.box(1.78, 1.9, .85, .09, .12, .2, BLACK, .2); m.box(1.60, 1.9, 1.0, .42, .12, .1, BLACK, .2); m.cyl(1.46, 1.9, .85, .02, .16, STEEL, 6, metal=.9); m.chair(1.7, 1.45, 180, 0x6a3a24); [m.mannequin(x, .8, c, h=1.72, long=l) for x, c, l in ((-2.2, 0x2c3550, 0), (-1.4, 0xf2efe6, 1), (2.3, 0x5a2a3a, 0))]
def textiles(m):
    m.shell(0xeee4d2, 0xc8b79c, D=4., warm=1, lamp='spot'); [m.shelf(x, 3.75, 1.85, 2.5, .5, 5, 'rolls', col=PINE, pal=SILK, r=.07) for x in (-1.9, 0, 1.9)]; [m.shelf(s * 2.64, 2.3, 2., 2.4, .4, 3, 'upright', q, col=PINE, pal=SILK) for s, q in ((-1, 'left'), (1, 'right'))]; m.counter(-.3, 2.3, 3.1, .9, .8, col=PINE, till=False); r = m.r
    for i in range(6): m.box(-1.5 + i * .5, 2.3, .84, .42, .7, .07 + .05 * (i % 3), SILK[(i * 7) % 12], .8)
    for i, x in enumerate((-2.2, -1.3, 1.3, 2.2)): P = [[(x + a * (.10 + .30 * t) + .02 * math.sin(a * 14), .7 + .05 * math.sin(a * 11 + t * 3), 2.35 - 2.2 * t) for a in np.linspace(-1, 1, 15)] for t in np.linspace(0, 1, 8)]; m.grid(P, SILK[(i * 5 + 1) % 12], rough=.55); m.box(x, .7, .16, .78, .06, .05, 0xd9b65a, .4, .5)
def phones(m):
    m.shell(0xf2f3f4, 0xcfd2d6, D=4., lamp='panel', back=0x2a3f8a); m.shelf(0, 3.8, 5.2, 2.3, .3, 6, 'boxes', col=WHITE, back=0xe6e8ec, pal=[0xf4f4f4, 0x1f2024, 0x2f6fc4, 0xc43a6a, 0x9aa0a8], a=.09, b=.14, light=True); m.showcase(-1.2, 2.5, 2.6, 'small', [0x1b1c20, 0x3a6fb0, 0xd8d8dc, 0xb88a92], cell=.13, ground=0xf0f0f0); m.showcase(1.6, 2.5, 2.2, 'small', [0x1b1c20, 0x8a8c92, 0xe0c9a0], cell=.12, ground=0xf0f0f0); [m.showcase(s * 2.45, 1.2, 1.7, 'small', [0x1b1c20, 0x2f8f8a], turn=-s * 90, cell=.13, ground=0xf0f0f0) for s in (-1, 1)]
    [m.poster(x, 3.60, 2.36, 1.5, .4, kind='city', glow=.5) for x in (-1.7, 0, 1.7)]
def electronics(m):
    m.shell(0x3a3e46, 0x8a8c90, D=4.2, lamp='spot', back=0x23262c, power=1.2); [m.tv(x, 4.18, z, w) for x, z, w in ((-1.9, 1.5, 1.6), (0, 1.45, 1.75), (1.95, 1.5, 1.6), (-1.6, .55, 1.2), (.0, .5, 1.3), (1.6, .55, 1.2))]; [m.shelf(s * 2.66, 2., 2.6, 1.9, .4, 4, 'boxes', q, col=DARK, pal=[0xe8e8e8, 0x1c1d20, 0x9aa0a8, 0xc4301f], a=.2, b=.42) for s, q in ((-1, 'left'), (1, 'right'))]
    for i, x in enumerate((-1.2, .2, 1.5)): m.box(x, 1.9, 0, 1., .5, .8, 0xe8e8e6, .4); m.tv(x, 1.85, .82, .62) if i % 2 else [m.box(x - .3 + k * .3, 1.85, .8, .2, .2, .3, [0x1b1c20, 0xd8d8d8, 0x8a1f1f][k], .3) for k in range(3)]; m.box(x, .7, 0, .6, .6, .0 + .55, DARK, .4) if i == 1 else None
def optics(m):
    m.shell(0xf4f3ef, 0xc9b79a, D=4., lamp='cove', warm=1)
    for sx, y, wall in ((-2.8, 2., 'left'), (2.8, 2., 'right')):
        for a in range(6):
            for b in range(8): z, yy = .75 + b * .19, y - 1.3 + a * .5; m.box(sx * .995, yy, z - .03, .05, .42, .008, (1, .95, .85), light=.7); [m.box(sx * .98 , yy + s * .055, z, .012, .075, .05, [0x1b1c20, 0x5a3420, 0x8a1f2a, 0xc9a14a][(a + b) % 4], .2) for s in (-1, 1)]
    for a in range(9):
        for b in range(8): x, z = -2.1 + a * .52, .75 + b * .19; m.box(x, 3.97, z - .03, .44, .05, .008, (1, .95, .85), light=.7); [m.box(x + s * .055, 3.93, z, .085, .012, .05, [0x1b1c20, 0x5a3420, 0x24405a, 0xc9a14a][(a * 3 + b) % 4], .2) for s in (-1, 1)]; m.box(x, 3.93, z + .025, .03, .01, .008, BLACK)
    m.showcase(0, 2.3, 2.4, 'small', [0x1b1c20, 0x5a3420, 0xc9a14a, 0x24405a], cell=.15, base=0xf0ede6, ground=0xe9e4da); m.chair(-.6, 1.6, 180, 0xe8e4da, STEEL); m.chair(.6, 1.6, 180, 0xe8e4da, STEEL); m.poster(-1.9, 3.94, 2.32, 1.2, .42, kind='face', glow=.3); m.poster(1.9, 3.94, 2.32, 1.2, .42, kind='sea', glow=.3)
def desk(m, x, y, turn=0, col=OAK, two=True, chair=0x24262a):
    o, t = m.off.copy(), m.turn; m.at(o[0] + x, o[1] + y, 0, turn); m.box(0, 0, .72, 1.45, .7, .035, col, .35); [m.box(s * .66, 0, 0, .05, .62, .72, lin(col) * .7, .5) for s in (-1, 1)]; m.box(0, .15, .1, 1.3, .02, .6, lin(col) * .8, .5); m.box(.25, .05, .755, .18, .14, .02, BLACK); m.box(.25, .08, .77, .03, .03, .15, BLACK); m.box(.25, .06, .87, .54, .03, .33, BLACK, .3); m.box(.25, .25, .755, .42, .14, .015, 0x2a2b2e, .5); m.box(-.4, -.05, .755, .22, .30, .06, 0xf2f0ea, .8, turn=8); m.cyl(-.15, -.2, .755, .035, .1, 0xc4541f, 10)
    m.box(0, .75, .42, .5, .48, .09, chair, .8); m.box(0, .97, .5, .48, .07, .62, chair, .8); m.cyl(0, .75, .05, .03, .4, STEEL, 8, metal=.8); [m.box(.14 * math.cos(a), .75 + .14 * math.sin(a), .03, .3, .05, .04, DARK, .4, turn=math.degrees(a)) for a in np.arange(5) * 1.2566]; two and [m.chair(s * .4, -.65, 180, chair, STEEL) for s in (-1, 1)]; m.off, m.turn = o, t
def travel(m):
    m.shell(0xeef2f4, 0xb8b0a2, D=4., back=0x1f6f9a, lamp='panel'); [m.poster(x, 3.97, 1.05, 1.0, 1.4, kind=k, glow=.25) for x, k in ((-2.2, 'sea'), (-1., 'dune'), (1., 'city'), (2.2, 'leaf'))]; m.clock(0, 3.97, 2.4); m.ball(0, 3.5, 1.15, .22, 0x2f7fb0, 16); m.cyl(0, 3.5, 0, .02, .95, 0x8a6a3a, 8); m.box(0, 3.5, .6, .5, .35, .3, OAK); [desk(m, x, 2.3, 180 if 0 else 0) for x in (-1.6, 1.5)]; m.poster(-2.86, 1.9, 1., 1.5, 1.1, 'left', 'sea'); m.poster(2.86, 1.9, 1., 1.5, 1.1, 'right', 'dune'); m.lathe(-.1, 1.5, .0, [(.3, 0), (.3, .02)], STEEL, 16); m.plant(2.5, .6, 1.4)
    for s, z in ((0, 2.35),): m.lathe(-.75, 1.9, z, [(.01, 0), (.06, .1), (.07, .3), (.07, 1.1), (.03, 1.4), (.01, 1.5)], 0xf4f4f4, 12, .3, axis='x'); m.box(.0, 1.9, z - .01, .28, 1.2, .02, 0xe8eaec, .3); m.box(.62, 1.9, z, .18, .02, .25, 0xd23a2a, .4); m.box(.6, 1.9, z + .02, .14, .45, .015, 0xe8eaec, .3)
def typing(m):
    m.shell(0xe9e9e4, 0xb0aca2, D=4.4, lamp='tube', back=0xc9d6dc); [desk(m, x, y, 0, 0xc9b590) for x, y in ((-1.7, 1.8), (.2, 1.8), (1.9, 3.1), (-1.7, 3.4))]; m.shelf(.4, 4.2, 1.8, 2., .35, 5, 'books', col=0xd8d4c8, pal=[0x2f5f9a, 0x2a2a2e, 0xb8392a, 0x3a7a4a, 0xe8e2d2]); m.box(2.35, 1.1, 0, .6, .6, 1.0, 0xd0d2d2, .4); m.box(2.35, 1.1, 1.0, .62, .62, .12, 0x3a3e44, .4); m.box(2.35, .82, .7, .5, .06, .05, 0xf2f2ee); m.clock(-1.6, 4.36, 2.2); m.poster(2.4, 4.37, 1.2, .8, 1., kind='plan'); m.menu(-1.7, 4.37, 1.2, 1.5, .8, 1, 0x2f5f9a, glow=.1); m.ac(0, 4.4)
def hardware(m):
    m.shell(0xd9d4c4, 0x9b968a, D=4., lamp='tube'); m.box(0, 3.9, .9, 5.5, .06, 1.5, 0xb98a55, .8); r = m.r
    for i in range(80):
        x, z = -2.6 + (i % 20) * .275, 1.0 + (i // 20) * .35; u = r.integers(4); c = [0xc4281f, 0xd9a21c, 0x1f5f8f, 0x2a2a2c][r.integers(4)]
        if u == 0: m.box(x, 3.83, z, .03, .03, .2, c, .5); m.box(x, 3.83, z + .2, .12, .04, .04, STEEL, .3, .9)
        elif u == 1: m.tube([(x - .03, 3.83, z), (x, 3.83, z + .14), (x + .03, 3.83, z)], .010, c, 5); m.tube([(x - .015, 3.83, z + .25), (x, 3.83, z + .14), (x + .02, 3.83, z + .25)], .009, STEEL, 5, metal=.9)
        elif u == 2: m.lathe(x, 3.84, z + .13, [(.06, 0), (.11, 0), (.11, .03), (.06, .03)], c, 14, .5, axis='y')
        else: m.box(x, 3.83, z, .02, .03, .27, STEEL, .3, .9); m.cyl(x, 3.83, z, .018, .1, c, 8)
    m.shelf(0, 3.7, 5.4, .85, .5, 2, 'tools', col=GREY); [m.shelf(s * 2.62, 2., 2.8, 2.3, .45, 6, 'tools', q, col=GREY) for s, q in ((-1, 'left'), (1, 'right'))]; m.counter(.6, 2.3, 2.4, col=0x6a6a66, panel=0x8a8a84); [m.cyl(-1.5 + .09 * i, 1.6, 0, .035, 1.9 - .1 * (i % 3), [0xe8e8e4, STEEL, 0xb8672a][i % 3], 8) for i in range(7)]; [m.lathe(-1.7 + i * .5, .7, 0, [(.13, 0), (.16, .30), (.165, .30), (.165, .32)], MIX[i + 1], 14, .5) for i in range(3)]; m.box(1.9, .7, 0, .5, .4, .12, 0xd9a21c); m.box(1.9, .7, .12, .3, .3, .5, 0xd9a21c, .4); m.cyl(1.75, .5, .15, .14, .08, BLACK, 14, axis='y')
def perfume(m):
    m.shell(0x3a2a20, 0x6a5238, D=3.8, lamp='cove', warm=2, back=0x2a1c14, ceil=0x8a7458); [m.shelf(x, 3.6, 1.7, 2.35, .3, 6, 'bottles', col=0x7a5a34, back=0xd9a860, pal=[0xe8b84a, 0xc9782a, 0x8a2a4a, 0xf0dcb0, 0x3f6f9a, 0x9a4ab0], r=.032, tall=.16, cap=0xd9b65a, light=True) for x in (-1.85, 0, 1.85)]; m.showcase(-1.1, 2.1, 2.2, 'bottles', [0xe8b84a, 0xc9782a, 0xf0dcb0], base=0x5a3a20, r=.028, tall=.14, cap=0xd9b65a); m.showcase(1.4, 2.1, 1.9, 'bottles', [0x8a2a4a, 0x3f6f9a, 0xe8b84a], base=0x5a3a20, r=.03, tall=.15, cap=0xd9b65a)
    m.lathe(0, .8, 0, [(.3, 0), (.3, .85), (.32, .85), (.32, .88)], 0x7a5a34, 20, .4); m.lathe(0, .8, .88, [(.10, 0), (.05, .06), (.05, .12), (.11, .2), (.12, .26)], 0xd9a14a, 14, .25, .9); [m.ball(-.02 + .03 * i, .8, 1.15, .03, 0x3a2418, 6) for i in range(-1, 2)]
def jewellery(m):
    m.shell(0x4a1f2a, 0xd8ccb8, D=3.8, lamp='cove', warm=2, back=0x35141d, power=1.3, ceil=0xe8dcc8); [m.shelf(x, 3.6, 1.7, 2.3, .35, 5, 'gold', col=0x8a6434, back=0x3a1420, light=True, ground=0x4a1626) for x in (-1.85, 0, 1.85)]; [m.showcase(x, 2.1, 1.75, 'gold', base=0x6a4424, ground=0xf0e8da, glow=1.4) for x in (-1.85, 0, 1.85)]; [m.showcase(x, .55, 2.3, 'gold', base=0x6a4424, ground=0x2a1420, glow=1.6, h=1.15) for x in (-1.6, 1.6)]; [m.chair(x, 1.5, 180, 0x8a2a3a, 0xc9a14a) for x in (-.5, .5)]
def flowers(m):
    m.shell(0xe4eadc, 0xa8a08e, D=3.8, warm=1, lamp='pendant', back=0x9db58f); r = m.r; C = [0xd8243f, 0xf2c0cf, 0xf6f1e4, 0xf0b32a, 0xa85ac0, 0xe8702a, 0xe04a86]
    def bunch(x, y, z, c, n=16, R=.15, h=.42):
        m.lathe(x, y, z, [(.09, 0), (.12, .26), (.125, .27)], [0x3a3f44, 0xb8b8b2, 0x8a5a33][int(r.integers(3))], 12, .4)
        for k in range(n): a, q = k * 2.4, R * math.sqrt((k + .5) / n); X, Y, Z = x + q * math.cos(a) * 1.2, y + q * math.sin(a) * 1.2, z + h - q * .5; m.tube([(x + q * .4 * math.cos(a), y + q * .4 * math.sin(a), z + .2), (X, Y, Z)], .005, 0x3f7434, 3); m.ball(X, Y, Z, .042, lin(c) * r.uniform(.8, 1.15), 7, .8, rough=.8); m.add([(X, Y, Z - .05), (X + .06, Y - .02, Z - .02), (X + .1, Y - .04, Z - .09), (X + .04, Y, Z - .08)], [(0, 1, 2, 3)], 0x3a6b30)
    for row, (y, z) in enumerate(((3.4, .95), (3., .5), (2.55, .08))):
        m.box(0, y, 0, 4.9, .42, z, PINE, .8)
        for i in range(12): bunch(-2.3 + i * .42, y, z, C[(i * 3 + row) % 7])
    m.counter(1.9, 1.5, 1.3, col=PINE, panel=0xd8c39a); [bunch(-2.2 + i * .52, .8, 0, C[(i * 2) % 7], 20, .19, .55) for i in range(5)]; m.plant(2.4, .6, 1.6); [m.plant(x, 3.6, .5) for x in (-2.6,)]; m.shelf(-2.7, 2., 1.2, 2., .3, 4, 'jars', 'left', col=PINE, pal=[0xe8e4da, 0x9fc4c0, 0xd9b09a])
def juice(m):
    m.shell(0xf4e9c8, 0xd8cdb0, D=3.8, warm=1, back=0x5a9b3a, lamp='pendant'); m.counter(0, 2.6, 4.6, .7, 1.05, col=0xe88a1f, panel=0xf6d23c); m.menu(0, 3.72, 1.8, 4.2, .85, 4, 0x2f6b2a, dish=[0xf0952a, 0xd8243f, 0xf6d23c, 0x8dc63f]); m.shelf(0, 3.55, 4.6, 1.6, .4, 2, 'heap', col=0xe8e4d4, pal=[0xf08a1f, 0xd8243f, 0x8dc63f, 0xf0c22a, 0xa8506a], base=.6)
    for i in range(4): m.lathe(-1.7 + i * .5, 2.5, 1.09, [(.08, 0), (.09, .12), (.055, .12), (.08, .32), (.06, .34)], 0xf0952a, 12, .2, cols=[lin(DARK), lin(DARK), lin([0xf0952a, 0xd8243f, 0x8dc63f, 0xf6d23c][i]), lin(DARK)])
    [m.cyl(.6 + i * .14, 2.4, 1.09, .04, .14, [0xf0952a, 0xd8243f, 0xf6d23c][i % 3], 10, .05, rough=.15) for i in range(8)]; [(m.cyl(x, 1.7, 0, .18, .02, STEEL, 14, metal=.9), m.cyl(x, 1.7, 0, .03, .72, STEEL, 8, metal=.9), m.cyl(x, 1.7, .72, .18, .06, 0xc4431f, 16)) for x in (-1.5, -.5, .5, 1.5)]; m.table(-1.9, .7, .6, .6, chairs=2, round_=True, col=0xf2efe4, seat=0x5a9b3a)
def grill(m):
    m.shell(0xe2cfae, 0x9a8a70, D=4., warm=2, back=0xa8431f, lamp='tube', floor2=0x7a6a54)
    for x in (-2., -1.1):
        m.box(x, 3.4, .85, .7, .6, .06, STEEL, .3, .9); m.lathe(x, 3.35, .95, [(.06, 0), (.14, .06), (.17, .2), (.21, .55), (.22, .78), (.1, .88)], 0x8a4a22, 16, .6, cols=[lin(0x6b3416), lin(0x9a5526), lin(0x7a3f1a), lin(0xa86530), lin(0x5b2c12)]); m.box(x, 3.68, .92, .5, .05, .95, (1., .28, .06), .5, 0, .9); m.tube([(x, 3.35, .9), (x, 3.35, 1.95)], .012, STEEL, 6, metal=.9)
    m.counter(-.2, 2.9, 4.9, .6, .9, col=0x7a2418, panel=0xd9a860); m.menu(1.1, 3.93, 1.75, 2.9, .85, 3, 0x2a1410); m.showcase(1.3, 2.85, 1.6, 'heap', [0xc8352b, 0x6d9b3a, 0xf0e0b0, 0xb8743a], h=1.35, base=0xb0b2b2, r=.03, cell=.26); [m.table(x, 1.1, .7, .7, col=0x8a5a33, seat=0x5a2a1a) for x in (-1.8, .1, 1.9)]; m.box(1.5, 3.5, 2.3, 2.6, .7, .3, STEEL, .3, .8)
def thali(m):
    m.shell(0xd9b98a, 0x7a5a40, D=4.6, warm=2, lamp='pendant', back=0x8a3a1f, tile=.4); [m.sofa(x, 4.0, 1.7, 0, 0x7a1f1a, 0xd9a14a) for x in (-1.8, 0.1, 2.)]; [m.table(x, 3.1, 1.0, .7, chairs=1 if 0 else 3, col=0x5a3a22, seat=0x7a1f1a) for x in (-1.8, .1, 2.)]; [m.table(x, 1.2, .8, .8, col=0x5a3a22, seat=0x7a1f1a) for x in (-1.6, 1.4)]; [m.poster(x, 4.57, 1.4, 1.1, .7, kind=k, frame=0xc9a14a) for x, k in ((-1.8, 'leaf'), (.1, 'dune'), (2., 'leaf'))]
    for x in np.linspace(-2.7, 2.7, 19): m.box(x, 4.52, 2.35, .06, .06, .3, 0xd9a14a, .5)
    m.shelf(-2.66, 2., 1.4, 1.2, .35, 3, 'pots', 'left', col=WOOD)
def clinic(m):
    m.shell(0xf0f3f2, 0xd4dad8, D=4.2, back=0x8fc4c0, lamp='panel'); m.counter(.6, 3.2, 2.8, .7, 1.1, col=0xf4f4f0, panel=0x4aa3a0); m.box(.6, 4.15, 1.6, 2.2, .04, .5, 0x2f7f80, light=.12); m.box(-.15, 4.12, 1.76, .3, .03, .08, WHITE, light=.7); m.box(-.15, 4.12, 1.65, .08, .03, .3, WHITE, light=.7); m.box(1., 4.12, 1.8, 1.0, .03, .05, WHITE, light=.7); m.box(.85, 4.12, 1.68, .7, .03, .04, WHITE, light=.5)
    for y in (1.0, 1.7, 2.4): [m.chair(s * 2.45, y, s * -90, 0x3f7f9a, STEEL) for s in (-1, 1)]
    [m.box(-2.2 + i * .56, 3.7, 0, .5, .5, .0 + .42, 0x3f7f9a) for i in range(2)]; m.poster(-2.86, 1.7, 1.2, 1.2, .8, 'left', 'leaf'); m.poster(2.86, 1.7, 1.2, 1.2, .8, 'right', 'plan'); m.plant(-2.4, 3.6, 1.5); m.box(-1.6, 4.17, 0, .95, .05, 2.1, 0xc9b590, .5); m.box(-1.25, 4.12, 1., .04, .05, .14, STEEL, .2, .9); m.table(0, 1.3, .9, .5, .4, col=WHITE, chairs=0, set_=False); m.box(0, 1.3, .4, .3, .22, .02, MIX[3])
def dental(m):
    m.shell(0xf2f4f4, 0xd0dadc, D=4., back=0xb8dce4, lamp='panel'); x, y = .3, 2.4; m.box(x, y, 0, .6, .7, .1, 0xe8eaea, .3); m.box(x, y, .1, .25, .4, .4, 0xe8eaea, .3); m.box(x - .1, y, .5, 1.0, .55, .12, 0x3aa0b0, .4); m.box(x + .62, y, .60, .75, .5, .11, 0x3aa0b0, .4, turn=0); m.box(x + 1.02, y, .72, .28, .28, .1, 0x3aa0b0, .4); m.box(x - .85, y, .36, .55, .42, .1, 0x3aa0b0, .4)
    m.tube([(x + .5, y + .6, 0), (x + .5, y + .6, 1.9), (x + .3, y + .2, 2.1), (x + .7, y, 1.75)], .03, 0xe4e6e6, 8); m.lathe(x + .7, y, 1.62, [(.16, 0), (.18, .06), (.05, .14)], 0xe8eaea, 16, .3); m.cyl(x + .7, y, 1.61, .12, .01, (1, .96, .88), 16, light=2.); m.box(x - .4, y + .55, .8, .5, .35, .05, 0xe8eaea, .3); [m.cyl(x - .58 + .09 * i, y + .5, .85, .012, .16, STEEL, 6, metal=.9) for i in range(5)]; m.box(x + .1, y + .7, 1.2, .5, .04, .32, BLACK); m.box(x + .1, y + .675, 1.22, .46, .01, .28, 0x9fd0e0, light=.4)
    m.shelf(0, 3.75, 5.2, .9, .45, 1, 'boxes', col=0xf4f4f2, pal=[0xf4f4f2], k=.98, a=.5, b=.6, brand=False); m.poster(-1.8, 3.97, 1.2, 1.2, .9, kind='face'); m.poster(1.8, 3.97, 1.2, 1.3, .9, kind='plan', glow=.4); m.cyl(-1.0, 2.0, .45, .18, .07, 0x3aa0b0, 16); m.cyl(-1.0, 2.0, 0, .03, .45, STEEL, 8, metal=.9); m.plant(-2.4, .9, 1.3); desk(m, -2., 2.9, 90, WHITE, False)
def books(m):
    m.shell(0xe6d8bc, 0x8a6a48, D=4.2, warm=1, lamp='pendant', tile=.2); [m.shelf(x, 4., 1.85, 2.45, .32, 7, 'books', col=WOOD, back=0x3a2616, frame=.032) for x in (-1.9, 0, 1.9)]; [m.shelf(s * 2.7, 2.2, 3.2, 2.45, .3, 7, 'books', q, col=WOOD, back=0x3a2616, frame=.032) for s, q in ((-1, 'left'), (1, 'right'))]; aisle(m, 'books', 2.3, (-.95, .95), 1.4, 1.2, col=WOOD, frame=.032)
    for i in range(14): m.box(-1.6 + (i % 7) * .5, .9 + .3 * (i // 7), .62, .18, .25, .03 + .03 * (i % 3), MIX[i % 12], .5, turn=6 * (i % 4))
    m.box(-.1, 1.05, .56, 3.5, .8, .05, OAK, .4); [m.box(s * 1.6 - .1, 1.05, 0, .08, .7, .56, WOOD) for s in (-1, 1)]
def toys(m):
    m.shell(0xf6e8b8, 0x9fd0d8, D=4., back=0xf2a0b0, floor2=0xf6d98a, tile=.5, lamp='panel', warm=1); [m.shelf(x, 3.75, 1.85, 2.3, .42, 5, 'toys', col=c) for x, c in ((-1.9, 0x3f9fd0), (0, 0xf0b52a), (1.9, 0xe0564a))]; [m.shelf(s * 2.64, 2., 2.6, 2.0, .4, 5, 'toys', q) for s, q in ((-1, 'left'), (1, 'right'))]; aisle(m, 'toys', 2., (-.9, .9), 1.3, 1.1); [m.ball(-2.2 + i * .42, .6, .2, .19, MIX[i], 14, rough=.3) for i in range(4)]; m.toys if 0 else None
    for i in range(9): x, z = 1.3 + (i % 3) * .28, 2.1 + (i // 3) * .22; m.ball(x + .1 * (i // 3 % 2), .8, z, .15, MIX[(i * 5) % 12], 12, 1.15, rough=.2); m.tube([(x, .8, z - .15), (1.6, .8, 1.0)], .003, WHITE, 3)
    m.box(1.6, .8, 0, .5, .4, .5, 0xe0564a); m.box(1.6, .8, .5, .4, .4, .4, 0x3f9fd0)
def shoes(m):
    m.shell(0xefe9df, 0xb89a74, D=4., warm=1, lamp='spot'); [m.shelf(x, 3.8, 1.85, 2.3, .3, 7, 'shoes', col=0xf4f1ea, pal=[0x1b1c20, 0x5a3420, 0xe8e6e0, 0x24405a, 0xa8302a, 0x9a7a54], light=True) for x in (-1.9, 0, 1.9)]; [m.shelf(s * 2.7, 2.1, 2.8, 2.1, .3, 6, 'shoes', q, col=0xf4f1ea, pal=[0x1b1c20, 0x5a3420, 0xe8e6e0, 0xc84a6a, 0xc9a14a], light=True) for s, q in ((-1, 'left'), (1, 'right'))]; m.box(0, 2.1, 0, 1.8, .55, .42, 0x4a3a30, .8); m.box(0, 2.1, .42, 1.8, .55, .08, 0x9a7a54, .7); m.shelf(-1.5, .8, 1.6, .7, .5, 2, 'shoes', 'isle', col=OAK); m.shelf(1.5, .8, 1.6, .7, .5, 2, 'shoes', 'isle', col=OAK, pal=[0xc84a6a, 0xe8e6e0, 0xc9a14a, 0x1b1c20])
def bags(m):
    m.shell(0xe8ddd0, 0x8f8274, D=4., warm=1, lamp='spot'); [m.shelf(x, 3.75, 1.85, 2.4, .38, 5, 'bags', col=OAK, pal=[0x7a3a20, 0x1b1c20, 0xb0262a, 0xd9b48a, 0x24405a, 0x5a2a4a, 0xe8e0d0], light=True) for x in (-1.9, 0, 1.9)]; [m.shelf(s * 2.66, 2.2, 2., 2.2, .36, 4, 'bags', q, col=OAK, pal=[0x1b1c20, 0xb0262a, 0xd9b48a, 0x3a6a5a]) for s, q in ((-1, 'left'), (1, 'right'))]
    for i in range(9): x, h, c = -2.2 + i * .54, [.75, .6, .5][i % 3], [0x24405a, 0xb0262a, 0x1b1c20, 0xc9a14a, 0x3a6a5a, 0x8a8c92][i % 6]; m.box(x, 1.0 + .5 * (i % 2), .05, .42, .26, h, c, .35); [m.box(x - .14 + k * .07, .87 + .5 * (i % 2) - .003, .1, .012, .01, h - .1, lin(c) * .6, .4) for k in range(5)]; m.tube([(x - .1, 1.05 + .5 * (i % 2), .05 + h), (x - .1, 1.05 + .5 * (i % 2), .3 + h), (x + .1, 1.05 + .5 * (i % 2), .3 + h), (x + .1, 1.05 + .5 * (i % 2), .05 + h)], .011, DARK, 5)
def sweets(m):
    m.shell(0xf4e2c0, 0xc8a878, D=3.8, warm=2, back=0xb8431f, lamp='panel'); [m.showcase(x, 2.2, 1.85, 'sweets', h=1.3, base=0x8a2a1a, trays=3, d=.65, glow=1.2) for x in (-1.9, 0, 1.9)]; m.shelf(0, 3.55, 5., 2.2, .4, 4, 'boxes', col=0xd9a14a, pal=[0xb0202a, 0xd9a14a, 0x7a1f4a, 0xf0dcb0], a=.18, b=.28, light=True); m.menu(1.7, 3.3, 2.3, 1.6, .45, 2, 0x7a1f14); [m.table(x, .85, .65, .65, chairs=2, round_=True, col=0xf0e8d8, seat=0xb8431f) for x in (-1.6, 1.6)]
def nuts(m):
    m.shell(0xe0c79a, 0x9a7a54, D=3.8, warm=2, lamp='pendant', back=0x6b4427); N = [0xb8743a, 0x8a5a2a, 0xd8b070, 0x5a3018, 0xc9542a, 0xd9a01f, 0x9b9a3a, 0x7a2e1a]; [m.shelf(x, 3.55, 1.85, 2.4, .4, 6, 'jars', col=WOOD, pal=N, light=True) for x in (-1.9, 0, 1.9)]; [m.shelf(0, y, 4.9 - k * .6, z, .5, 1, 'sacks', 'isle', col=OAK, pal=N, base=z - .02) for k, (y, z) in enumerate(((2.3, .55), (1.75, .28), (1.2, .06)))]; m.counter(2.2, 2.9, 1.1, col=WOOD, till=True); m.shelf(-2.66, 2., 2.4, 2.2, .35, 6, 'jars', 'left', col=WOOD, pal=N)
def fish(m):
    m.shell(0xe2ecee, 0xb8c4c8, D=3.8, back=0x3f86a0, lamp='tube', tile=.25)
    for y, z in ((3.0, .95), (2.3, .75), (1.6, .55)): m.box(0, y, 0, 5., .66, z, STEEL, .3, .7); m.at(0, y, 0); m.g_fish(4.9, .62, z, .3, MIX, int(y * 3)); m.at()
    m.box(0, 3.72, 1.4, 4.6, .04, .9, 0x1f5f7a); m.menu(0, 3.7, 1.45, 4.4, .8, 3, 0x1f4f6a, dish=[0x9aa7ae, 0xc9786a]); [m.box(x, 1.95, 1.35, .12, .01, .10, 0xf6f2e0) for x in np.linspace(-2, 2, 8)]; [(m.tube([(x, 2.6, H), (x, 2.6, 2.3)], .008, DARK, 4), m.lathe(x, 2.6, 2.12, [(.16, 0), (.05, .16), (.03, .2)], 0xc4431f, 14, .4), m.cyl(x, 2.6, 2.11, .1, .02, (1, .9, .7), 12, light=2.5)) for x in (-1.8, -.6, .6, 1.8)]; m.box(2.3, .8, 0, .6, .5, .5, 0x2f7f9a)
def butchery(m):
    m.shell(0xf0eeea, 0xc4bdb4, D=3.8, back=0xd8d6d0, lamp='tube', tile=.25); m.tube([(-2.5, 3.2, 2.35), (2.5, 3.2, 2.35)], .025, STEEL, 8, metal=.9)
    for i in range(9): x = -2.2 + i * .55; h = m.r.uniform(.9, 1.3); m.tube([(x, 3.2, 2.35), (x, 3.2, 2.25)], .01, STEEL, 5, metal=.9); m.lathe(x, 3.2, 2.25 - h, [(.05, 0), (.13, .12), (.17, h * .4), (.14, h * .7), (.06, h * .92), (.03, h)], 0xa83a30, 12, .45, cols=[lin(0xd8b09a), lin(0xa83a30), lin(0x8f2a24), lin(0xc9a08a), lin(0xd8c4b0)])
    [m.showcase(x, 2.1, 2.3, 'heap', [0xa8302a, 0xc85a4a, 0x8f2a24, 0xd88a7a], h=1.25, base=0xd8d8d4, trays=2, r=.05, cell=.3, box=STEEL, light=(1, .82, .8)) for x in (-1.3, 1.3)]; m.cyl(2.2, 1.0, 0, .3, .8, PINE, 20); m.box(2.2, 1., .8, .3, .1, .02, STEEL, .2, .9, turn=30)
def fruit(m):
    m.shell(0xe9e4cc, 0xa8a08e, D=3.8, warm=1, lamp='tube', back=0x3f7a3a); C = [0xe0701f, 0xc8242a, 0x6da83a, 0xf0c22a, 0x8a2a4a, 0xd8342a, 0x3f7a2a, 0xe8a23a, 0xb8c43a, 0x7a4a2a]
    for k, (y, z) in enumerate(((3.4, 1.15), (2.9, .85), (2.4, .55), (1.9, .28))): m.box(0, y, 0, 5.2, .5, z, 0x5a7a3a if k % 2 else PINE, .8); m.at(0, y, 0); m.g_heap(5.1, .5, z, .3, C, k, r=.042 if k % 2 else .035); m.at()
    [m.box(-2.4 + i * .53, 2.15, .75 + .3 * 0, .16, .008, .12, 0xf6f0d8) for i in range(10)]; m.shelf(0, 3.65, 5.2, 2.5, .2, 5, 'heap', col=PINE, pal=C, base=1.5, r=.03); m.counter(2., .9, 1.2, col=0x3f7a3a); [m.ball(-2.3 + i * .36, .8, .16, .16, 0x3f6f2a if i % 2 else 0x8aa84a, 12) for i in range(6)]; [m.lathe(-2.2 + i * .35, 3.1, 1.95, [(.01, 0), (.05, .1), (.03, .3), (.01, .34)], 0xe8c22a, 6) for i in range(5)]
def gym(m):
    m.shell(0x4a4e54, 0x2c2e30, D=5., back=0x2a2d32, lamp='tube', side=0x8a2a1f, ceil=0x3a3c40, power=1.5); m.box(0, 4.93, .4, 5., .03, 1.9, 0x9fb0b8, .04, .9); [m.box(-2.4 + i * .8, 4.9, .35, .012, .02, 2., DARK) for i in range(7)]
    for x in (-1.9, -.7): m.box(x, 1.7, .05, .72, 1.7, .14, 0x1c1d20, .4); m.box(x, 1.7, .19, .5, 1.5, .02, 0x3a3c40, .8); [m.box(x + s * .33, 2.4, .15, .05, .07, 1.15, STEEL, .3, .7) for s in (-1, 1)]; m.box(x, 2.45, 1.2, .7, .1, .32, 0x1c1d20, .3); m.box(x, 2.39, 1.27, .32, .01, .18, 0x4ac0e0, light=.6); [m.box(x + s * .33, 2.1, .95, .04, .6, .04, STEEL, .3, .7) for s in (-1, 1)]
    x = 1.4; m.box(x, 2., .40, .32, 1.2, .08, 0x1c1d20, .5); [m.box(x, 2. + s * .45, 0, .5, .06, .4, 0xc4301f, .4) for s in (-1, 1)]; [m.box(x + s * .55, 2.55, 0, .06, .06, 1.25, 0xc4301f, .4) for s in (-1, 1)]; m.cyl(x - 1.0, 2.5, 1.18, .014, 2., STEEL, 8, axis='x', metal=1., rough=.2); [m.cyl(x + s * q - .02, 2.5, 1.18, r, .045, BLACK, 20, axis='x') for s in (-1, 1) for q, r in ((.78, .22), (.84, .22), (.90, .16))]
    m.box(1.2, 4.3, 0, 2.6, .5, .3, DARK); m.box(1.2, 4.45, .3, 2.6, .4, .35, DARK); [(m.cyl(.1 + i * .3, 4.1 + .2 * k, .36 + .35 * k, .05, .04, BLACK, 10, axis='y'), m.cyl(.1 + i * .3, 4.3 + .2 * k, .36 + .35 * k, .05, .04, BLACK, 10, axis='y'), m.cyl(.1 + i * .3, 4.1 + .2 * k, .36 + .35 * k, .015, .2, STEEL, 6, axis='y', metal=1.)) for i in range(8) for k in (0, 1)]; [m.ball(-2.3 + i * .7, 4.3, .3, .3, [0x3a6fb0, 0xc4301f, 0x8a8c92][i], 16, rough=.4) for i in range(3)]
def pets(m):
    m.shell(0xdfe6dc, 0xa8a496, D=4., back=0x3f6f7a, lamp='tube', power=.8)
    for a in range(4):
        for b in range(3):
            x, z = -2.1 + a * 1.4, .55 + b * .72; m.box(x, 3.75, z - .06, 1.34, .5, .05, BLACK, .4); m.box(x, 3.93, z, 1.28, .02, .52, (.03, .28, .42), .3, 0, .55); m.box(x, 3.7, z, 1.28, .4, .05, 0xc9b58a, .8); m.box(x, 3.7, z + .54, 1.34, .5, .05, BLACK, .4); m.box(x, 3.6, z + .53, 1.2, .1, .01, (.6, .85, 1), light=1.2); [m.box(x + s * .655, 3.7, z, .02, .46, .54, BLACK) for s in (-1, 1)]
            for k in range(9): fx, fz = x + m.r.uniform(-.5, .5), z + m.r.uniform(.12, .46); c = [0xf08a1f, 0xf4f0e0, 0xe0342a, 0xf0d23c, 0x3fa0e0][m.r.integers(5)]; fy = m.r.uniform(3.55, 3.85); m.lathe(fx, fy, fz, [(.004, 0), (.022, .02), (.020, .05), (.005, .075), (.022, .10)], c, 6, .3, light=.12, axis='x')
            for k in range(5): px = x + m.r.uniform(-.55, .55); m.tube([(px, 3.8, z + .04), (px + .02, 3.8, z + .2), (px - .02, 3.8, z + m.r.uniform(.25, .42))], .012, 0x2f8a3a, 4, light=.05)
    [m.shelf(s * 2.66, 1.9, 2.2, 1.9, .38, 5, 'boxes', q, pal=[0xe0a021, 0x2f7d3c, 0xc8352b, 0x46a3b0], a=.12, b=.24) for s, q in ((-1, 'left'), (1, 'right'))]
    for x in (-1.3, .2): m.lathe(x, 1.2, .8, [(.22, 0), (.22, .02)], 0xc9a14a, 16); [m.tube([(x + .22 * math.cos(a), 1.2 + .22 * math.sin(a), .8), (x + .22 * math.cos(a), 1.2 + .22 * math.sin(a), 1.2), (x + .1 * math.cos(a), 1.2 + .1 * math.sin(a), 1.36), (x, 1.2, 1.4)], .005, 0xd9b65a, 3, metal=.8) for a in np.arange(14) * pi / 7]; m.ball(x + .05, 1.2, 1.0, .05, 0xf0d23c, 8, 1.3); m.box(x, 1.2, 0, .5, .5, .8, PINE)
    m.counter(1.6, 1.4, 1.3, col=0x3f6f7a)
def agency(m):
    m.shell(0xf0ede6, 0xa89a86, D=4.2, back=0x24405a, lamp='cove', warm=1); [m.poster(x, 4.17, .95 + .75 * k, .85, .6, kind=t, glow=.35) for k in (0, 1) for x, t in zip((-2.2, -1.2, 1.2, 2.2), ('city', 'sea', 'plan', 'city') if k else ('plan', 'city', 'dune', 'plan'))]; m.box(0, 4.15, 1.2, 1., .04, .8, 0xc9a14a, .3, .6); m.box(0, 4.12, 1.55, .6, .03, .1, WHITE, light=.7); [desk(m, x, 2.6, 0, 0xe8e4da) for x in (-1.7, 1.7)]; m.box(0, 1.2, 0, 1.4, .9, .75, 0xe4e0d6)
    for i in range(14): a, b = -.5 + (i % 5) * .25, 1. + (i // 5) * .2; m.box(a, b, .77, .12, .12, m.r.uniform(.08, .42), [0xf4f2ea, 0xb8d0dc, 0xd9cdb8][i % 3], .4)
    m.plant(-2.5, .7, 1.6); m.plant(2.5, .7, 1.6)
def furniture(m):
    m.shell(0xe6ded0, 0x9a7a58, D=5., tile=.2, warm=2, lamp='spot'); m.sofa(-1.4, 2.6, 2.1, 0, 0x5a6a62, 0xd9a14a); m.sofa(1.6, 3.6, 1.8, -25, 0xb8a88f, 0x7a2f24); m.box(-1.4, 1.5, .36, 1.1, .6, .04, WOOD, .3); [m.box(-1.4 + a * .5, 1.5 + b * .25, 0, .05, .05, .36, WOOD) for a in (-1, 1) for b in (-1, 1)]; m.box(-1.4, 1.7, .005, 2.4, 1.9, .012, 0x8a3a2f, .98); m.table(1.7, 1.5, 1.3, .8, col=OAK, seat=0xd8c8a8, chairs=4); m.shelf(-2.4, 4.75, .9, 2., .4, 5, 'books', col=WOOD); m.box(.2, 4.75, .1, 1.7, .45, .75, WOOD, .35); m.poster(.2, 4.97, 1.2, 1.4, .9, kind='dune', frame=0xc9a14a)
    for x, y in ((-2.5, 3.), (2.5, 2.7)): m.cyl(x, y, 0, .14, .03, BLACK, 14); m.cyl(x, y, 0, .012, 1.45, BLACK, 6); m.lathe(x, y, 1.42, [(.2, 0), (.13, .26)], (1, .82, .58), 16, light=.8)
def carpets(m):
    m.shell(0xe0cfae, 0x8a6a48, D=4.4, warm=2, lamp='spot'); R = [0x8a1f1f, 0x1f2f5a, 0x7a4a22, 0x2f5a3a, 0xc9a05a, 0x5a1f3a]
    def rug(a, b, c):
        Y, X = np.meshgrid(np.linspace(-1, 1, 26), np.linspace(-1, 1, 18), indexing='ij'); q = np.maximum(abs(X), abs(Y)); c0, c1, c2 = lin(R[a]), lin(R[b]), lin(0xe6d2a4); p = np.where((np.sin(X * 14) * np.sin(Y * 16) > .3)[..., None], c2, c0); p = np.where((q > .72)[..., None], np.where((np.sin((X + Y) * 20) > 0)[..., None], c1, c2), p); p = np.where((q > .92)[..., None], c0 * .6, p); return np.where((abs(X) * 1.3 + abs(Y) < .34)[..., None], c1, p)
    [m.picture(x, 4.36, .35, 1.6, 2.3, rug(a, b, 0), 0, .98) for x, a, b in ((-1.9, 0, 1), (0, 1, 4), (1.9, 3, 0))]; [m.picture(s * 2.84, y, .5, 1.5, 2.1, rug(a, b, 0), 0, .98, q) for s, q, y, a, b in ((-1, 'left', 2.6, 5, 2), (1, 'right', 2.6, 2, 1))]
    for x, y, n in ((-1.5, 2.4, 22), (.9, 2.7, 16), (2., 1.4, 9)): [m.box(x + m.r.uniform(-.03, .03), y, i * .022, 1.5, 1.0, .02, lin(R[m.r.integers(6)]) * m.r.uniform(.7, 1.2), .98) for i in range(n)]
    for i in range(12): x = -2.5 + .2 * (i % 6); m.cyl(x, .7 + .2 * (i // 6), .0, .09, 1.5 - .1 * (i % 3), R[i % 6], 14, rough=.98); m.cyl(x, .7 + .2 * (i // 6), 1.5 - .1 * (i % 3), .03, .01, 0xd8c49a, 8)
def kitchen(m):
    m.shell(0xefebe2, 0xc9bfae, D=4., lamp='panel', warm=1); [m.shelf(x, 3.75, 1.85, 2.4, .42, 5, 'pots', col=WHITE) for x in (-1.9, 1.9)]; m.shelf(0, 3.75, 1.85, 2.4, .42, 7, 'jars', pal=[0xf4f4f0, 0x3f7fa0, 0xc8553a, 0xe8d9a8], r=.05, tall=.1); [m.shelf(s * 2.64, 2.1, 2.6, 2.1, .4, 5, g, q) for s, q, g in ((-1, 'left', 'jars'), (1, 'right', 'pots'))]; aisle(m, 'pots', 2., (-.95, .95), 1.4, 1.1, r=.10); m.shelf(-1.6, .8, 1.5, .6, .5, 1, 'pots', 'isle', col=OAK, r=.16); [m.lathe(.9 + i * .32, .8, .5, [(.06, 0), (.10, .12), (.11, .2), (.10, .21)], [0xf4f4f0, 0x3f7fa0, 0xc8553a, 0xd9a14a][i], 14, .2) for i in range(4)]; m.box(1.4, .8, 0, 1.5, .5, .5, OAK)
def cargo(m):
    m.shell(0xd8d4c8, 0x8f8b82, D=4.6, lamp='tube', back=0x2f4f6a); r = m.r; B = [0xb98a55, 0xa87a48, 0xc49a66]
    for x in np.arange(-2.55, 2.6, .52):
        z = 0
        while z < 2.0: h = r.uniform(.25, .5); w = r.uniform(.4, .5); m.box(x, 4.1 + r.uniform(-.08, .08), z, w, .55, h, B[r.integers(3)], .85); m.box(x, 3.82, z, .05, .012, h, 0xd9c48a, .4); r.random() < .6 and m.box(x + .08, 3.815, z + h * .4, .14, .01, .1, 0xf4f2ea, .5); z += h + .005
    for x, y, n in ((-1.9, 2.6, 4), (-1.2, 2.3, 2), (.1, 2.7, 3)): [m.box(x + r.uniform(-.04, .04), y, i * .36, .56, .5, .35, B[i % 3], .85, turn=r.uniform(-6, 6)) for i in range(n)]
    m.counter(1.6, 2.4, 1.9, col=0x2f4f6a, panel=0xd9a21c); m.box(-.6, 1.1, .02, .9, .7, .06, STEEL, .3, .8); m.box(-.6, 1.5, .08, .06, .06, .9, STEEL, .3, .8); m.box(-.6, 1.46, .95, .3, .05, .18, BLACK); m.box(-.6, 1.43, .99, .2, .01, .08, 0xe0402a, light=.6); m.ball(2.3, .9, .35, .3, 0x2f7fb0, 16); m.poster(1.7, 4.0, 1.9, 1.6, .7, kind='sea', glow=.3); m.box(.9, .8, 0, .6, .45, .45, B[0], .85)
def clothes(m):
    m.shell(0xe9e1d6, 0xa38c74, D=4.2, warm=2, lamp='spot', back=0xd4c2ad); A = [0x141416, 0x1c1a20, 0x2a2024, 0x101418, 0x33262c]; m.rail(-1.6, 3.8, 2.2, A, h=1.8, drop=1.45); m.rail(1.4, 3.8, 2.4, A + [0x4a3a44, 0x6a5a50, 0x8a7a70], h=1.8, drop=1.45); [m.rail(s * 2.5, 2.2, 2., A + SILK[:3], h=1.6, drop=1.2, turn=90) for s in (-1, 1)]
    for i, (x, y) in enumerate(((-2.0, .75), (-1.1, .9), (1.1, .9), (2., .75))): m.box(x, y, 0, .6, .6, .12, 0xf0e9dd, .4); m.mannequin(x, y, [0x141416, 0x24384a, 0x141416, 0x5a2434][i], .12, 1.72, True, [0x141416, 0x24384a, 0x8a6a4a, 0x5a2434][i]); m.box(x, y - .17, .5, .03, .02, .8, 0xc9a14a, .3, .6)
    m.counter(0, 2.6, 1.5, col=0xe8e0d2, panel=0xd4c2ad)
def linen(m):
    m.shell(0xf2eee6, 0xc8b69c, D=4.2, warm=1, lamp='panel'); P = [0xf4f1ea, 0xbcd0dc, 0xe8c9b8, 0x8aa8a0, 0xd9cdb0, 0x5a7088, 0xc98f8a]; [m.shelf(x, 3.95, 1.85, 2.4, .42, 6, 'folded', col=PINE, pal=P) for x in (-1.9, 1.9)]; m.bed(0, 3., 1.5, 0, 0xf4f1ea, 0x8aa8a0, 0xb8a27c); m.shelf(2.64, 2., 2., 2., .4, 5, 'folded', 'right', col=PINE, pal=P)
    for i, x in enumerate((-2.4, -1.9, -1.4)): P2 = [[(x + a * .24, .8 + .06 * math.sin(a * 13), 2.6 - 2.5 * t) for a in np.linspace(-1, 1, 25)] for t in (0, .5, 1)]; m.grid(P2, [0xc9b38a, 0x7a96a0, 0xd8a08a][i], rough=.9)
    m.tube([(-2.7, .8, 2.62), (-1.1, .8, 2.62)], .018, 0x8a6a3a, 8, metal=.7); m.shelf(1.5, 1., 1.5, .8, .5, 2, 'folded', 'isle', col=PINE, pal=P); [m.box(1.2 + i * .35, 1., .84, .3, .3, .16, P[(i * 3 + 1) % 7], .95) for i in range(3)]
def lighting(m):
    m.shell(0x4a443c, 0x5a4a3c, D=4., lamp='none', warm=2, back=0x3a342e, ceil=0x5a544c); r = m.r; WARM = (1, .74, .42)
    for i in range(22):
        x, y, z = -2.5 + (i % 11) * .5, 1. + (i // 11) * 1.4 + .3 * (i % 3), r.uniform(1.55, 2.4); m.tube([(x, y, H), (x, y, z)], .005, BLACK, 4); u = i % 4; m.lamps.append((x, y, z - .1, .15, WARM, 8))
        if u == 0: m.ball(x, y, z - .12, .12, WARM, 12, light=.7)
        elif u == 1: m.lathe(x, y, z - .22, [(.16, 0), (.10, .18), (.02, .22)], 0xc9a14a, 14, .25, .8); m.ball(x, y, z - .2, .06, WARM, 8, light=2.)
        elif u == 2: [m.ball(x + .16 * math.cos(a), y + .16 * math.sin(a), z - .1, .035, WARM, 7, light=2.) for a in np.arange(8) * pi / 4]; m.lathe(x, y, z - .16, [(.15, 0), (.17, .02), (.02, .16)], 0xd9b65a, 16, .2, .9)
        else: m.lathe(x, y, z - .26, [(.09, 0), (.12, .04), (.12, .24), (.03, .26)], (1, .82, .6), 14, light=.55)
    for a in range(6):
        for b in range(3): x, z = -2.3 + a * .92, .6 + b * .7; m.box(x, 3.95, z, .10, .05, .10, 0xc9a14a, .3, .8); m.lathe(x, 3.82, z + .08, [(.09, 0), (.06, .14)], WARM, 12, light=.9); m.lamps.append((x, 3.75, z + .15, .1, WARM, 3))
    for x in (-2.3, -1.2, 1.2, 2.3): m.box(x, 2.6, 0, .5, .5, .5, WOOD); m.lathe(x, 2.6, .5, [(.09, 0), (.03, .05), (.05, .2), (.02, .3)], 0x3f7fa0, 12, .2); m.lathe(x, 2.6, .8, [(.17, 0), (.11, .22)], (1, .80, .55), 14, light=.8)
    m.counter(0, 2.9, 1.5, col=WOOD)
def paints(m):
    m.shell(0xeeece4, 0xb4afa4, D=4., lamp='tube'); C = [0xc8352b, 0xe0a021, 0x2f7d3c, 0x2a5da8, 0x7d3a86, 0xd9682a, 0x46a3b0, 0xf0d23c, 0xe9e5d8]; [m.shelf(x, 3.75, 1.85, 2.3, .42, 5, 'paint', col=GREY, pal=C) for x in (-1.9, 1.9)]; Y, X = np.meshgrid(np.linspace(1, .25, 14), np.linspace(0, 1, 16), indexing='ij'); import colorsys; P = np.array([[colorsys.hsv_to_rgb(b, .25 + .75 * (1 - a) if a < 1 else 0, .35 + .6 * a) for b in np.linspace(0, .95, 16)] for a in np.linspace(.2, 1, 14)]); m.picture(0, 3.95, .9, 1.7, 1.5, P, .05); m.shelf(0, 3.75, 1.75, .85, .42, 2, 'paint', col=GREY, pal=C)
    m.counter(.4, 2.5, 2.4, col=0x2a5da8, panel=0xe9e5d8); [m.cyl(-2.1 + (i % 4) * .36, 1.4 + .36 * (i // 4), 0, .16, .38, C[(i * 5) % 9], 18, .17, rough=.35) for i in range(8)]; [m.cyl(-1.9 + (i % 3) * .36, 1.5, .4, .16, .38, 0xe9e7e0, 18, .17, rough=.35) for i in range(3)]; [m.shelf(s * 2.64, 2.1, 2.2, 2., .4, 4, 'paint', q, col=GREY, pal=C) for s, q in ((-1, 'left'), (1, 'right'))]; [m.box(1.6 + .28 * i, .8, .4, .22, .03, .05, C[i]) for i in range(3)]
def sanitary(m):
    m.shell(0xe8ecec, 0xc0c4c2, D=4.2, back=0x9fb4b8, lamp='panel', tile=.3); w = 0xf6f6f2
    for x in (-2.1, -.9): m.lathe(x, 3.3, 0, [(.12, 0), (.10, .2), (.19, .36), (.22, .42), (.17, .42), (.10, .3)], w, 18, .1); m.box(x, 3.62, .4, .38, .18, .36, w, .1); m.lathe(x, 3.3, .42, [(.22, 0), (.22, .03), (.02, .035)], w, 18, .15)
    for x in (.5, 1.6): m.box(x, 3.85, .55, .9, .5, .3, OAK, .4); m.lathe(x, 3.8, .85, [(.12, 0), (.22, .1), (.23, .13), (.19, .13), (.08, .03)], w, 20, .08); m.tube([(x, 4., .85), (x, 4., 1.15), (x, 3.85, 1.18), (x, 3.84, 1.1)], .015, STEEL, 8, metal=1., rough=.1); m.cyl(x, 4.17, 1.65, .3, .02, 0xb0c0c4, 24, axis='y', rough=.04, metal=.9)
    P = [(-.42, -.8), (.42, -.8), (.42, .8), (-.42, .8)]; m.box(-1.6, 1.7, .08, 1.7, .78, .5, w, .1); m.box(-1.6, 1.7, .5, 1.5, .6, .085, 0xcfd6d6, .1); m.tube([(-2.35, 1.7, .55), (-2.35, 1.7, .85), (-2.2, 1.7, .85)], .02, STEEL, 8, metal=1., rough=.1)
    for i in range(20): m.box(1. + (i % 5) * .32, .9 + .004 * i, .12 + (i // 5) * .33, .3, .02, .3, [0xd8d0c0, 0x8fb0b4, 0xb87a5a, 0x5a6a70, 0xe6e2d6][(i * 3 + i // 5) % 5], .15)
    m.shelf(-2.7, 3., 1.2, 2.2, .25, 5, 'small', 'left', pal=[STEEL, 0xd8dadc, 0xc9a14a], cell=.16)
def tyres(m):
    m.shell(0xc9c5ba, 0x7f7c74, D=4.4, lamp='tube', back=0x8a8a84); r = m.r
    def tyre(x, y, z, ax, q=.31): m.lathe(x, y, z, [(q * .62, 0), (q * .86, 0), (q, .04), (q, .17), (q * .86, .21), (q * .62, .21), (q * .62, 0)], 0x17181a, 20, .85, axis=ax)
    for k in range(3):
        m.box(0, 4.0, .15 + k * .78, 5.4, .06, .05, 0xc4541f, .4); m.box(0, 4.3, .15 + k * .78, 5.4, .06, .05, 0xc4541f, .4)
        for i in range(22): tyre(-2.55 + i * .235, 4.1, .5 + k * .78, 'x')
    for x, y, n in ((-2.2, 2.5, 6), (-1.4, 2.6, 4), (2.2, 2.6, 7)): [tyre(x, y, i * .215, 'z') for i in range(n)]
    for i in range(4): x = -.3 + i * .55; tyre(x, 3.3, .32, 'y'); m.lathe(x, 3.28, .32, [(.04, 0), (.06, .02), (.19, .05), (.19, .08)], STEEL, 10, .2, .9, axis='y')
    m.box(.5, 1.7, 0, .5, .8, .95, 0xc4301f, .4); m.cyl(.5, 1.5, 1.05, .16, .05, STEEL, 16, metal=.8); m.tube([(.72, 1.9, .9), (.72, 1.9, 1.5), (.5, 1.6, 1.5), (.5, 1.6, 1.15)], .035, 0xc4301f, 8); m.shelf(2.62, 1.3, 1.4, 1.2, .4, 3, 'boxes', 'right', col=GREY, pal=[0x1b1c20, 0xc4301f, 0x2a5da8], a=.18, b=.24); m.box(-.9, 1., 0, .7, .45, .8, 0xc4301f, .4); [m.box(-.9, .77, .1 + i * .17, .62, .01, .14, 0xd8483a, .3) for i in range(4)]
def exchange(m):
    m.shell(0xe6e2d6, 0xb0a48e, D=3.8, lamp='panel', back=0xd4c9a8); m.box(0, 2.6, 0, 5.7, .5, 1.05, 0x2f5a3a, .4); m.box(0, 2.6, 1.05, 5.7, .6, .04, 0xe0dccf, .2); [m.box(x, 2.55, 1.09, .06, .06, 1.35, STEEL, .25, .8) for x in (-2.8, -.95, .95, 2.8)]; m.box(0, 2.55, 2.42, 5.7, .3, .46, 0x2f5a3a, .4)
    for x in (-1.9, 0, 1.9): m.box(x, 2.8, 1.09, .5, .05, .34, BLACK); m.box(x - .5, 2.7, 1.09, .22, .22, .12, 0x9aa0a4); m.box(x, 2.4, 1.092, .4, .16, .015, STEEL, .2, .9); m.box(x, 3.4, .45, .5, .1, .9, 0x24262a)
    q = np.tile(np.array([.004, .004, .004], F), (22, 40, 1)); r = m.r
    for a in range(1, 21, 2):
        q[a, 1:4] = lin([0xc8352b, 0x2a5da8, 0x2f7d3c, 0xe8e2d2][a % 4]); q[a, 6:int(r.integers(10, 15))] = (.8, .8, .75)
        for b in (20, 28, 34): q[a, b:b + 4] = (1., .12, .03); q[a, b + int(r.integers(1, 3))] = (.004, .004, .004)
    m.box(0, 3.72, 1.25, 3.2, .04, 1.1, BLACK); m.picture(0, 3.69, 1.28, 3.1, 1.04, q, .9); [m.box(x, .9, 0, .05, .05, .9, STEEL, .2, .9) for x in (-1., 0, 1.)]; [m.box(x, .9, .84, .96, .02, .04, 0x8a1f1f) for x in (-.5, .5)]; m.poster(-2.86, 1.4, 1., 1.2, 1., 'left', 'city'); m.poster(2.86, 1.4, 1., 1.2, 1., 'right', 'sea')
def coffee(m):
    m.shell(0xd8c4a4, 0x7a5a3e, D=4.6, warm=2, lamp='pendant', tile=.2, back=0x4a3222); m.counter(.8, 3.7, 3.4, .7, 1.05, col=0x3a2a1e, panel=0x6b4a2c); m.box(.2, 3.75, 1.09, .8, .45, .42, STEEL, .2, .9); m.box(.2, 3.5, 1.15, .6, .02, .12, BLACK); [m.cyl(1. + i * .22, 3.8, 1.09, .07, .3, 0x2a2a2c, 12, .09) for i in range(2)]; m.menu(.8, 4.57, 1.8, 3.2, .8, 3, 0x1c1410); m.showcase(2.1, 3.6, 1., 'cakes', h=1.35, base=0x3a2a1e); m.shelf(-2.0, 4.4, 1.3, 2.2, .3, 5, 'jars', col=WOOD, pal=[0x3a2012, 0x5a3018, 0x7a4a24, 0xe8e0d0], light=True)
    [m.table(x, y, .62, .62, chairs=2, round_=True, col=0x8a5a33, seat=0x3a2a1e) for x, y in ((-1.7, 1.), (-.2, 1.7), (1.4, .9))]; m.sofa(-2.3, 2.6, 1.6, 90, 0x7a4a2a, 0xd8c4a4); m.plant(2.5, 1.9, 1.6)
def music(m):
    m.shell(0xe8dcc8, 0x8a6240, D=4.2, tile=.2, warm=1, lamp='spot', back=0x9a3f2a)
    def guitar(x, y, z, c): m.lathe(x, y, z + .17, [(.17, 0), (.17, .08)], c, 20, .2, axis='y'); m.lathe(x, y, z + .40, [(.125, 0), (.125, .08)], c, 18, .2, axis='y'); m.cyl(x, y - .006, z + .33, .045, .03, BLACK, 14, axis='y'); m.box(x, y - .01, z + .42, .05, .03, .55, 0x2a1810, .4); m.box(x, y - .01, z + .96, .08, .03, .14, 0x2a1810, .4)
    [guitar(-2.2 + i * .52, 4.05, 1.3, [0xc9782a, 0x7a1f1a, 0x1b1c20, 0xd9a860, 0x24405a][i % 5]) for i in range(9)]; m.box(-1.5, 3.2, .6, 1.5, .6, .35, BLACK, .08); m.box(-1.5, 3.42, .95, 1.5, .18, .3, BLACK, .08); m.box(-1.5, 2.86, .62, 1.4, .18, .05, 0xf4f2ea, .2); [m.box(-2.15 + i * .1, 2.92, .665, .04, .1, .02, BLACK) for i in range(14) if i % 7 not in (2, 6)]; [m.box(-1.5 + s * .68, 3.1, 0, .1, .4, .6, BLACK, .1) for s in (-1, 1)]; m.box(-1.5, 2.3, .45, .7, .32, .08, 0x5a1f1a)
    x, y = 1.4, 2.4; m.cyl(x, y - .1, .3, .28, .35, 0xb0202a, 22, axis='y', rough=.2); [m.lathe(x + a, y + b, z, [(q, 0), (q, h)], 0xb0202a, 16, .2) for a, b, z, q, h in ((-.22, .1, .68, .14, .18), (.22, .1, .68, .14, .18), (.52, .2, .35, .2, .35), (-.5, .15, .55, .17, .14))]; [(m.cyl(x + a, y + .3, 0, .012, z, STEEL, 6, metal=.9), m.cyl(x + a, y + .25, z, .2, .01, 0xd9b04a, 18, .02, metal=.9, rough=.25)) for a, z in ((-.65, 1.1), (.65, 1.15), (.2, 1.3))]; [m.chair(-.3 + i * .7, 1.1, 0, 0x2a2a2e, STEEL) for i in range(3)]; [(m.box(-.3 + i * .7, .6, 1.0, .4, .02, .28, BLACK, tilt=-20), m.cyl(-.3 + i * .7, .62, 0, .012, 1.0, BLACK, 6)) for i in range(3)]; m.poster(2.86, 2.4, 1.2, 1.1, .9, 'right', 'leaf')
def bikes(m):
    m.shell(0xe6e6e0, 0x9a9890, D=4.4, lamp='panel', back=0x2f7a5a)
    def bike(x, y, z, c, k=1.):
        w = [(x - .5 * k, z + .33 * k), (x + .52 * k, z + .33 * k)]
        for a, b in w: m.tube([(a + .32 * k * math.cos(t), y, b + .32 * k * math.sin(t)) for t in np.linspace(0, 2 * pi, 25)], .02, BLACK, 5); [m.tube([(a, y, b), (a + .3 * k * math.cos(t), y, b + .3 * k * math.sin(t))], .003, STEEL, 3, metal=.9) for t in np.arange(12) * pi / 6]
        P = dict(r=w[0], f=w[1], c=(x - .05 * k, z + .30 * k), s=(x - .18 * k, z + .80 * k), h=(x + .38 * k, z + .82 * k)); L = lambda a, b, r=.017: m.tube([(P[a][0], y, P[a][1]), (P[b][0], y, P[b][1])], r, c, 6, rough=.3); [L(*q) for q in (('r', 'c'), ('r', 's'), ('c', 's'), ('c', 'h'), ('s', 'h'), ('h', 'f'))]; m.box(P['s'][0] - .02, y, P['s'][1] + .06, .24, .12, .05, BLACK); m.tube([(P['h'][0], y - .25, P['h'][1] + .16), (P['h'][0] + .03, y, P['h'][1] + .14), (P['h'][0], y + .25, P['h'][1] + .16)], .012, BLACK, 5); m.cyl(P['c'][0], y - .04, P['c'][1], .09 * k, .015, DARK, 14, axis='y')
    [bike(x, 4.2, z, c, .95) for x, z, c in ((-1.7, 1.5, 0xc4301f), (.2, 1.6, 0x2a5da8), (2., 1.5, 0xf0d23c))]; [bike(-1.9 + i * .1, 3.4 - i * .5, 0, [0x1b1c20, 0x2f7d3c, 0xd9682a, 0x8a8c92][i], 1.) for i in range(4)]; [bike(1.6 + i * .05, 3.2 - i * .55, 0, [0xc84a8a, 0x46a3b0, 0xc4301f][i], .8) for i in range(3)]; m.shelf(2.66, 3.4, 1.2, 1.9, .35, 5, 'boxes', 'right', a=.1, b=.2); [m.ball(-2.4 + i * .3, .6, .13, .12, [0xe06a1a, 0xf4f2ea, 0xd23a2a, 0x2a5da8][i], 14, rough=.5) for i in range(4)]
    for i in range(5): m.lathe(.3 + i * .32, 1.0, 1.0, [(.13, 0), (.14, .06), (.10, .14), (.03, .17)], MIX[i], 14, .25)
    m.box(.94, 1.0, 0, 1.8, .4, 1.0, 0xd8d4c8, .5)
def water(m):
    m.shell(0xdfeaf0, 0xb8c0c4, D=3.8, lamp='tube', back=0x3f8fc0)
    for k in range(4):
        m.box(0, 3.3, .08 + k * .56, 4.4, .06, .03, STEEL, .3, .8)
        for i in range(14): x = -2.1 + i * .322; m.lathe(x, 3.35, .11 + k * .56, [(.13, 0), (.137, .03), (.13, .10), (.137, .13), (.13, .2), (.137, .25), (.12, .33), (.03, .40), (.03, .45)], (.10, .38, .62), 14, .1, cols=[lin(0x5fb0dc)] * 7 + [lin(0x1f5fa8)])
    [m.box(s * 2.25, 3.3, 0, .05, .4, 2.35, STEEL, .3, .8) for s in (-1, 1)]; m.counter(1.4, 2.2, 1.7, col=0x2f7fb8, panel=0xe8f0f4)
    for i in range(5):
        for z in range(3): m.box(-2.2 + i * .42, 1.6, z * .24, .38, .28, .23, 0x9fd0ea, .15); [m.cyl(-2.33 + i * .42 + j * .085, 1.47, z * .24, .036, .22, 0xc4e4f4, 8, .02, rough=.1) for j in range(4)]
    for i in range(3): m.box(-.1 + 0 * i, .8, 0, .0 + .32, .32, 1., 0xf0f2f4, .3); m.box(2.4 - i * .5, .8, 0, .34, .34, .95, 0xf0f2f4, .3); m.lathe(2.4 - i * .5, .8, .95, [(.05, 0), (.13, .08), (.135, .36)], 0x5fb0dc, 14, .1)
def dining(m):
    m.shell(0xe2d4bc, 0x6a4c36, D=5., warm=2, lamp='pendant', tile=.2, back=0x7a5a3e); r = m.r
    for x, y in ((-1.8, 1.3), (.1, 1.5), (2., 1.2), (-1., 3.2), (1.2, 3.3)): m.table(x, y, .9, .9, chairs=4, col=0xf2ede2, seat=0x4a3a30, set_=False); [m.cyl(x + a * .28, y + b * .28, .75, .12, .012, 0xf6f4ee, 16, .14, rough=.15) for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1))]; [m.lathe(x + a * .2, y + a * .18, .75, [(.03, 0), (.006, .01), (.006, .08), (.035, .11), (.03, .19)], 0xc8d4d8, 10, .05) for a in (-1, 1)]; m.cyl(x, y, .75, .03, .1, 0x8a2a1f, 8); m.ball(x, y, .9, .05, 0xd8243f, 7)
    [m.box(-2.6 + i * .3, 4.95, .0, .08, .05, H, 0x5a3e28, .5) for i in range(18)]; m.poster(-1.6, 4.9, 1.2, 1.2, .8, kind='city', frame=0xc9a14a); m.poster(1.6, 4.9, 1.2, 1.2, .8, kind='sea', frame=0xc9a14a); m.plant(-2.5, 2.4, 1.7); m.plant(2.5, 2.4, 1.7); m.counter(0, 4.5, 1.8, col=0x4a3222)


# ---- rooms behind the windows of flats and offices ----------------------------------------------------------------------
def drapes(m, c, a=(-2.9, -1.9), b=(1.9, 2.9), y=.12, sheer=None):
    """Curtains to both sides of the window. They keep the wall behind them out of sight."""
    for x0, x1 in (a, b): m.grid([[(x, y + .035 * math.sin(x * 46), z) for x in np.linspace(x0, x1, int(abs(x1 - x0) * 40))] for z in (H, H * .5, 0)], c, rough=.95)
def flat1(m): m.shell(0xe6dcc8, 0xb89a74, D=4.2, warm=2, lamp='pendant'); m.sofa(-.6, 3.2, 2.1, 0, 0x7a6a58, 0xc8553a); m.table(-.6, 2., 1., .5, .4, chairs=0, set_=False); m.poster(-.6, 4.17, 1.4, 1.3, .8, kind='sea'); m.plant(1.7, 3.6, 1.6); m.shelf(2.7, 2.6, 1.2, 1.9, .3, 5, 'books', 'right', col=WOOD); drapes(m, 0xd8c4a0)
def flat2(m): m.shell(0xdfe4e2, 0xc8c2b6, D=3.8, warm=1); m.bed(0, 2.6, 1.7, 0, 0xf0ece2, 0x7a3a4a, 0x8a6a4a); [m.box(s * 1.3, 3.5, 0, .45, .4, .5, WOOD) for s in (-1, 1)]; [m.lathe(s * 1.3, 3.5, .62, [(.14, 0), (.09, .2)], (1, .8, .55), 12, light=.8) for s in (-1, 1)]; m.box(-2.5, 2.8, 0, .6, 1.6, 2.3, 0xc9b08a, .5); m.poster(0, 3.77, 1.5, 1.2, .7, kind='leaf'); drapes(m, 0x8a9aa0, (-2.9, -1.4), (1.7, 2.9))
def flat3(m): m.shell(0xe9e2d0, 0xd2cab8, D=3.6, lamp='tube', back=0xd8e0da); m.box(0, 3.3, 0, 5., .6, .85, 0xb98a55, .5); m.box(0, 3.3, .85, 5.1, .64, .04, 0x4a4a4c, .2); m.box(-.5, 3.4, 1.55, 3.6, .36, .75, 0xb98a55, .5); [m.box(-2. + i * .72, 3.215, 1.58, .68, .01, .69, 0xc89a64, .4) for i in range(5)]; m.box(2.2, 3.25, 0, .75, .7, 1.8, 0xd8dadb, .3, .4); m.box(1.2, 3.2, .89, .55, .4, .03, BLACK); m.lathe(1.2, 3.2, .92, [(.12, 0), (.13, .14), (.02, .16)], STEEL, 14, .2, .9); m.table(-.5, 1.7, 1.1, .7, chairs=4, seat=0xb8431f); drapes(m, 0xf0e8d8, (-2.9, -2.1), (2.1, 2.9))
def flat4(m): m.shell(0xd9cbb0, 0xa88a68, D=4., warm=2, lamp='panel', power=.6); m.sofa(1.8, 2.4, 1.7, -90, 0x8a3a2f, 0xd9a14a); m.tv(-1., 3.97, 1., 1.5); m.box(-1., 3.75, .1, 2., .4, .45, WOOD); m.box(.2, 2.3, .005, 2.4, 1.7, .012, 0x7a2424, .98); m.table(0, 2.3, .9, .5, .4, chairs=0, set_=False); m.shelf(-2.6, 2.6, 1.4, 1.8, .3, 4, 'jars', 'left', col=WOOD, pal=[0xe8e0d0, 0x3f7fa0, 0xc9a14a]); drapes(m, 0x7a3a2a, (-2.9, -1.7), (1.5, 2.9))
def flat5(m): m.shell(0xcfd9e0, 0xb8a890, D=3.6, warm=1); m.bed(-1.3, 2.3, 1., 0, 0xf4e8d0, 0x3f86c0, 0xe8e4da); desk(m, 1.2, 2.9, 180, PINE, False); m.shelf(2.2, 3.45, .9, 1.9, .3, 5, 'toys', col=WHITE); m.poster(-.1, 3.57, 1.3, .9, .9, kind='sea'); drapes(m, 0xf0d23c, (-2.9, -2.), (1.9, 2.9))
def flat6(m): m.shell(0xeae4d8, 0xc0b49e, D=4.6, warm=2, lamp='cove'); m.table(0, 2.8, 1.8, .9, col=0x5a3a22, seat=0xd8c8a8, chairs=4); m.box(0, 4.4, 0, 2., .4, .85, WOOD); m.poster(0, 4.57, 1.2, 1.6, 1., kind='dune', frame=0xc9a14a); m.plant(-2.3, 3.9, 1.7); m.lathe(0, 2.8, 1.75, [(.3, 0), (.28, .22)], (1, .82, .6), 20, light=.8); m.tube([(0, 2.8, 1.95), (0, 2.8, H)], .006, BLACK, 4); drapes(m, 0xe4dccb, (-2.9, -1.6), (1.6, 2.9))
def office1(m): m.shell(0xe6e8e8, 0x6a7078, D=5., lamp='panel', tile=.5, ceil=0xf2f2f0); [desk(m, x, y, t, 0xe4ded0, False) for x, y, t in ((-1.8, 1.3, 0), (.1, 1.3, 0), (1.9, 1.3, 0), (-1.8, 3.2, 0), (.1, 3.2, 0), (1.9, 3.2, 0))]; [m.box(0, y, .7, 5.4, .04, .5, 0x8a9aa8, .9) for y in (2.4, 4.3)]
def office2(m): m.shell(0xe8e4dc, 0x8a8278, D=4.6, lamp='panel', warm=1, back=0x5a6a72); m.box(0, 2.7, .7, 3.2, 1.2, .05, 0x5a3a22, .25); [m.box(s, 2.7, 0, .1, .8, .7, DARK) for s in (-1, 1)]; [m.chair(-1.2 + i * .8, y, t, 0x24262a, STEEL) for i in range(4) for y, t in ((1.85, 180), (3.55, 0))]; m.tv(0, 4.57, 1.1, 1.8, 'plan'); m.plant(-2.4, 4., 1.6)
def office3(m): m.shell(0xdcdfe0, 0x9a948a, D=4.4, lamp='tube'); [desk(m, x, 2.6, 0, OAK) for x in (-1.5, 1.5)]; m.shelf(0, 4.2, 5., 2., .35, 5, 'books', col=0xd0ccc0, pal=[0x2a3f6a, 0x1b1c20, 0x8a8c92, 0x7a2a24, 0xe8e2d2], a=.05, b=.08); [m.box(x, .15, H - .9, 1.7, .02, .9, 0xe6e2d6, .8) for x in (-1.9, 1.9)]
def office4(m):
    m.shell(0xd8dcde, 0x5a6068, D=5., lamp='panel', tile=.5); [desk(m, x, y, 180, WHITE, False) for x, y in ((-1.7, 2.), (.2, 2.), (2., 2.), (-1.7, 4.), (.2, 4.))]; m.box(2.2, 4.5, 0, .6, .6, 1.9, 0xb0b4b6, .4)
    for k in range(9): m.box(0, .10, H - .06 - k * .1, 5.7, .06, .008, 0xe8e6de, .5, tilt=25)
def hotel(m): m.shell(0xd8cab2, 0x7a6450, D=4.4, warm=2, lamp='cove', back=0x8a6a4c); m.bed(-.6, 2.9, 1.8, 0, 0xf6f3ec, 0x24405a, 0x5a3e28); [m.lathe(-.6 + s * 1.3, 3.8, .75, [(.13, 0), (.09, .2)], (1, .8, .55), 12, light=.9) for s in (-1, 1)]; m.sofa(2.1, 2.2, .9, -90, 0x5a6a62, 0xd9a14a); m.poster(-.6, 4.37, 1.5, 1.6, .7, kind='dune', frame=0xc9a14a); drapes(m, 0xc8b490, (-2.9, -1.9), (1.8, 2.9))
def lobby(m):
    m.shell(0xe6dccb, 0xd9cfbe, D=5., warm=2, lamp='cove', back=0x8a6a48, tile=.9); m.counter(0, 4., 2.6, .7, 1.1, col=0x5a3e28, panel=0x8a6a48); [m.box(-2.6 + i * .52, 4.95, 0, .3, .06, H, 0xa8835a, .4) for i in range(11)]; m.sofa(-1.9, 2., 1.7, 90, 0x8a7a68, 0xc8553a); m.sofa(1.9, 2., 1.7, -90, 0x8a7a68, 0xc8553a); m.table(0, 2., 1., 1., .4, round_=True, chairs=0, set_=False); m.plant(-2.4, 3.8, 1.9); m.plant(2.4, 3.8, 1.9)
    for i in range(16): a = i * pi / 8; m.lathe(.45 * math.cos(a), 2.2 + .45 * math.sin(a), 2.1 + .1 * (i % 3), [(.03, 0), (.04, .1), (.02, .3)], (1, .85, .62), 8, light=1.2)


def cell(i):
    """Layer, column and row of a room: 4 columns and 8 rows per layer, 1024 by 512 pixels each."""
    return i // 32, i % 4, i % 32 // 4


def main():
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); names = sys.argv[2:] or ROOMS; q = float(os.environ.get('SCALE', '1')); n = int(os.environ.get('SAMPLES', '48')); w, h = int(1024 * q), int(512 * q)
    for name in names:
        if os.path.exists(os.path.join(out, name + '.npy')) and not sys.argv[2:]: continue
        bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; m = Room(ROOMS.index(name) + 11); globals()[name](m); m.done(name, surface()); cam = bpy.data.cameras.new('eye'); c = bpy.data.objects.new('eye', cam); s.collection.objects.link(c); s.camera = c; c.location = (0, -EYE, H / 2); c.rotation_euler = (pi / 2, 0, 0); cam.sensor_width = 36; cam.lens = 36 * EYE / W; cam.clip_start = EYE - .02; cam.clip_end = 40
        wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.7, .85, 1, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .35
        for x, y, z, r, col, p in m.lamps: l = bpy.data.lights.new('l', 'AREA'); l.shape = 'DISK'; l.size = r; l.energy = p; l.color = col; o = bpy.data.objects.new('l', l); o.location = (x, y, z); o.visible_camera = False; s.collection.objects.link(o)
        p = os.path.join(out, name + '.exr'); a = render(w, h, n, p); d = render(w, h, 1, p, emit(depth_of))[..., 0] * 64 - EYE; a[..., 3] = np.clip(d / DEEP, 0, 1); np.save(os.path.join(out, name + '.npy'), a.astype(np.float16)); print(f'[rooms] {name}: {len(m.f)} faces, mean {a[..., :3].mean():.3f}, depth {d.min():.2f} to {d.max():.2f} m', flush=True)


if __name__ == '__main__': main()
