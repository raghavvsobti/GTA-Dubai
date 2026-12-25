"""Roof club above Business Bay: an invented house, no brand on any bottle. Rules: docs/ROOMS.md.
   ROOMS_Q=draft python pipeline/blender/rooms_club.py
The dance floor (screen_floor), the rings, the heads of the lamps and the beams move in src/render/roomActs.ts."""
import random
from rooms_kit import *
import rooms_kit as KIT
from outings_guests import guest
R = random.Random(7)
mat('floor', 0x17161b, .20, set='quartz', macro=.3, mirror=1); mat('dark', 0x131317, .62, set='paint', macro=.3); mat('ceil', 0x0d0d11, .8, set='paint'); mat('wood', 0x4a2f20, .42, set='oak'); mat('brass', 0xb08a4a, .28, 1.); mat('steel', 0x2c2e34, .38, .9); mat('black', 0x0d0e11, .45); mat('rubber', 0x101114, .85)
mat('leather', 0x3a1420, .42, set='leather'); mat('velvet', 0x1c2b3f, .85, set='fabric'); mat('top', 0x26262c, .16, set='quartz'); mat('carpet', 0x1a171d, .95, set='fabric', size=1.2); mat('glass_wall', 0x9fb4c4, .03, alpha=.05); mat('glass_ware', 0xdfeaf0, .04, alpha=.22)
for n, c in dict(amber=0x8a4a12, green=0x1d4a30, clear=0x7b95a0, blue=0x1c3a72, red=0x6b1420).items(): mat('btl_' + n, c, .08)
mat('emit_shelf', 0xffa04a, power=1.25); mat('emit_bar', 0xff9a48, power=6); mat('emit_lamp', 0xffb566, power=2.6); mat('emit_line', 0x7c5cff, power=5); mat('emit_ring', 0xffffff, power=4); mat('emit_dj', 0x46d5ff, power=5); mat('emit_dot', 0xffd9a8, power=9); mat('screen_floor', 0xffffff, power=1); mat('screen_deck', 0xffffff, power=1); mat('view_night', 0xffffff, power=1., pic='club_view', max=4096)
X, Y, H = 8., 6., 4.4; FX, FY0, FY1 = 3.2, -1.4, 3.4  # dance floor

# ---- shell
for q in ([(-X, -Y), (X, -Y), (X, FY0), (-X, FY0)], [(-X, FY1), (X, FY1), (X, Y), (-X, Y)], [(-X, FY0), (-FX, FY0), (-FX, FY1), (-X, FY1)], [(FX, FY0), (X, FY0), (X, FY1), (FX, FY1)]): slab('floor', q, -.1, .1, r=0, uv='world')
slab('ceil', [(-X, -Y), (X, -Y), (X, Y), (-X, Y)], H, .1, r=0, uv='world', light=.5)
wall('dark', (-X, Y), (-X, -Y), H, light=.7); wall('dark', (-X, -Y), (X, -Y), H, holes=[(12.6, 14.2, 0, 2.3)], light=.7); wall('dark', (X, -Y), (X, Y), H, light=.7); wall('dark', (4.3, -7.6), (6.5, -7.6), 2.4, light=.3)
for x in (4.35, 6.45): box('dark', x, -6.8, 0, .1, 1.6, 2.4, r=0, light=.3)
box('dark', 5.4, -6.8, 2.3, 2.2, 1.6, .06, r=0, light=.3); slab('floor', [(4.4, -7.6), (6.4, -7.6), (6.4, -6), (4.4, -6)], -.1, .1, r=0, uv='world')
# slats of walnut with a line of light behind them
def slats(a, b, z0, z1, gap=.115, out=(0, 0)):
    n = int(math.dist(a, b) / gap)
    for i in range(n + 1): t = i / n; x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; w, d = (.05, .045) if abs(b[0] - a[0]) > .1 else (.045, .05); box('wood', x + out[0], y + out[1], z0, w, d, z1 - z0, r=.006, seg=1, light=.45)
slats((-X + .06, -5.9), (-X + .06, 5.9), 1.15, 3.7); slats((-7.9, -Y + .06), (4.2, -Y + .06), 1.15, 3.7); slats((6.7, -Y + .06), (7.9, -Y + .06), .02, 3.7)
for a, b in (((-X + .03, 0), (.02, 11.8)), ): box('brass', a[0], a[1], 3.72, .05, 11.9, .03, r=.004); box('emit_line', a[0] + .015, a[1], 3.775, .02, 11.8, .018, r=0)
box('brass', -1.9, -Y + .03, 3.72, 12.2, .05, .03, r=.004); box('emit_line', -1.9, -Y + .045, 3.775, 12.1, .02, .018, r=0)
for x0, d in ((-X + .10, 'y'), ): area((x0, 0, 3.84), (.08, 11.6), 22, lin(0x7c5cff), only=None, turn=(0, pi, 0))
area((-1.9, -Y + .10, 3.84), (12, .08), 22, lin(0x7c5cff), turn=(0, pi, 0))
# small lamps at the foot of the slats throw warm light up the wall
for k in range(6): y = -5 + k * 2; box('brass', -X + .30, y, .0, .10, .22, .05, r=.006); area((-X + .26, y, .07), (.06, .18), 26, lin(0xff8a4a), turn=(math.radians(180), math.radians(-14), 0))
for k in range(5): x = -6.4 + k * 2.4; box('brass', x, -Y + .30, .0, .22, .10, .05, r=.006); area((x, -Y + .26, .07), (.18, .06), 26, lin(0xff8a4a), turn=(math.radians(194), 0, 0))
# glass front to the city
for i in range(9): x = -X + i * 2; box('steel', min(max(x, -X + .05), X - .05), Y - .06, 0, .07, .14, H, r=.008)
for z, h in ((0, .08), (1.05, .05), (3.55, .06), (H - .12, .12)): box('steel', 0, Y - .06, z, 2 * X, .10, h, r=.006)
card('glass_wall', [(X, Y - .06, 0), (-X, Y - .06, 0), (-X, Y - .06, H), (X, Y - .06, H)]); box('emit_line', 0, Y - .16, .085, 2 * X - .4, .02, .015, r=0); area((0, Y - .22, .11), (2 * X - .5, .05), 6, lin(0x5a78ff), turn=(math.radians(150), 0, 0))
# the city: a cylinder far behind the glass, 135 degrees wide
def view():
    a = [math.radians(22.5 + 135 * i / 48) for i in range(49)]; r = 46; me = bpy.data.meshes.new('v'); V = [(-math.cos(t) * r, math.sin(t) * r - 6, z) for z in (1.5 - r * math.tan(math.radians(24)), 1.5 + r * math.tan(math.radians(16))) for t in a]; F_ = [(i, i + 1, i + 50, i + 49) for i in range(48)]; me.from_pydata(V, [], F_); me.update(); _add(me, 'view_night', uv=[c for i in range(48) for c in ((i / 48, 0), ((i + 1) / 48, 0), ((i + 1) / 48, 1), (i / 48, 1))])
from rooms_kit import _add
def mat(*a, **k): return KIT.mat(*a, **{**({'max': 2048} if k.get('set') not in (None, 'oak', 'vinyl', 'tile_floor') else {}), **k})  # these sets end at 2048
view(); area((0, Y - .3, 2.4), (15, 3.4), .16, (.55, .65, 1.), turn=(math.radians(-90), 0, 0))

# ---- dance floor: 12 x 9 panels with thin steel between them
card('screen_floor', [(-FX, FY0, -.012), (FX, FY0, -.012), (FX, FY1, -.012), (-FX, FY1, -.012)], light=.1)
for i in range(13): box('steel', -FX + i * 2 * FX / 12, (FY0 + FY1) / 2, -.03, .014, FY1 - FY0, .032, r=.002, seg=1, light=.3)
for i in range(10): box('steel', 0, FY0 + i * (FY1 - FY0) / 9, -.03, 2 * FX, .014, .032, r=.002, seg=1, light=.3)
card('glass_wall', [(-FX, FY0, .003), (FX, FY0, .003), (FX, FY1, .003), (-FX, FY1, .003)])
for x in (-FX - .03, FX + .03): box('brass', x, (FY0 + FY1) / 2, -.02, .06, FY1 - FY0 + .12, .024, r=.003)
for y in (FY0 - .03, FY1 + .03): box('brass', 0, y, -.02, 2 * FX, .06, .024, r=.003)
area((0, 1, .02), (2 * FX, FY1 - FY0), .42, (.75, .28, 1.), turn=(pi, 0, 0))

# ---- ceiling: truss, heads, rings, small dots
def truss(a, b, z, s=.24):
    A, B = np.array([*a, z]), np.array([*b, z]); L = np.linalg.norm(B - A); d = (B - A) / L; n = np.array([-d[1], d[0], 0]); u = np.array([0, 0, 1.])
    c = [A + n * i * s / 2 + u * j * s / 2 for i in (-1, 1) for j in (-1, 1)]
    for p in c: tube('steel', [p, p + d * L], .018, 8, light=.4)
    m = int(L / .3)
    for i in range(m):
        for p, q in ((0, 1), (2, 3), (0, 2), (1, 3)): f = i % 2; tube('steel', [c[p if f else q] + d * L * i / m, c[q if f else p] + d * L * (i + 1) / m], .009, 6, light=.3)
truss((-4.2, -1.3), (4.2, -1.3), 4.0); truss((-4.2, 3.6), (4.2, 3.6), 4.0); truss((-4.2, -1.3), (-4.2, 3.6), 4.0); truss((4.2, -1.3), (4.2, 3.6), 4.0)
HEADS = [(-3.6, -1.3), (-1.2, -1.3), (1.2, -1.3), (3.6, -1.3), (-3.6, 3.6), (-1.2, 3.6), (1.2, 3.6), (3.6, 3.6), (-4.2, 1.15), (4.2, 1.15)]
for i, (x, y) in enumerate(HEADS):
    box('black', x, y, 3.74, .22, .22, .10, r=.02)
    for s in (-1, 1): box('black', x + s * .12, y, 3.42, .03, .10, .34, r=.01)
    with at(x, y, 3.50): lathe('black', 0, 0, [(.0, .13), (.07, .12), (.095, .05), (.10, -.06), (.105, -.14), (.088, -.15), (.085, -.13), (0, -.125)], 24, keep=f'head_{i}', light=.3)
for k, (r, z) in enumerate(((2.35, 3.30), (1.65, 3.55), (.95, 3.80))):
    a = [i / 72 * 2 * pi for i in range(72)]; tube('black', [(r * math.cos(t), 1 + r * math.sin(t), z) for t in a], .035, 8, closed=True, light=.3); mat(f'emit_ring{k}', 0xffffff, power=4); tube(f'emit_ring{k}', [((r - .012) * math.cos(t), 1 + (r - .012) * math.sin(t), z - .026) for t in a], .018, 6, closed=True)
    for q in range(3): t = q * 2 * pi / 3 + k; tube('steel', [(r * math.cos(t), 1 + r * math.sin(t), z), (r * math.cos(t), 1 + r * math.sin(t), H)], .004, 6, light=.2)
for x, y, c in ((-1.6, -.2, (1, .22, .62)), (1.6, .3, (.35, .3, 1.)), (0, 2.4, (.15, .7, 1.))): area((x, y, 3.28), (1.6, 1.6), 1.15, c)
for x in np.arange(-7, 7.1, 1.4):
    for y in (-5, -3.4): cyl('brass', x, y, H - .03, .05, .03, 16, light=.3); card('emit_dot', [(x - .025, y + .025, H - .032), (x + .025, y + .025, H - .032), (x + .025, y - .025, H - .032), (x - .025, y - .025, H - .032)]); spot((x, y, H - .05), (x, y, 0), 26, 46, lin(0xffc28a), .05)

# ---- bar on the right
BX = 6.15; box('wood', BX, -1., .10, .56, 6.4, .94, r=.01, light=.8); box('black', BX + .02, -1., 0, .44, 6.3, .10, r=.004); box('top', BX - .03, -1., 1.04, .74, 6.6, .045, r=.012, light=1.4); box('emit_bar', BX - .33, -1., 1.012, .018, 6.4, .012, r=0); area((BX - .37, -1., 1.0), (.06, 6.3), 7, lin(0xff9a48), turn=(0, math.radians(20), 0)); box('emit_bar', BX - .27, -1., .085, .015, 6.2, .012, r=0); area((BX - .33, -1, .09), (.05, 6.2), 5, lin(0xff9a48), turn=(0, math.radians(60), 0))
for i in range(int(6.4 / .08)): cyl('wood', BX - .285, -1 - 3.2 + .04 + i * .08, .11, .034, .88, 10, b=.004, light=.7)
tube('brass', path([(BX - .5, -4.15, .2), (BX - .5, 2.15, .2)]), .02, 12)
for y in np.arange(-4, 2.2, 1.5): tube('brass', [(BX - .28, y, .2), (BX - .5, y, .2)], .012, 8)
box('wood', 7.78, -1., 0, .40, 6.6, .92, r=.008); box('top', 7.76, -1., .92, .46, 6.7, .04, r=.01)
box('emit_shelf', 7.97, -1., 1.18, .02, 6.3, 2.0, r=0); area((7.93, -1, 2.18), (2.0, 6.3), 1.5, lin(0xffb56a), turn=(0, pi / 2, 0))
for z in (1.16, 1.68, 2.20, 2.72, 3.22): box('top', 7.83, -1., z, .27, 6.44, .028, r=.004, light=.8)
for y in np.arange(-4.2, 2.21, 1.28): box('brass', 7.83, y, 1.0, .27, .022, 2.26, r=.003, light=.6)
def bottle(m, x, y, z, h, r, kind):
    p = [[(r * .9, 0), (r, .008), (r, h * .60), (r * .86, h * .68), (r * .36, h * .78), (r * .33, h * .95), (r * .42, h * .955), (r * .42, h)], [(r * .8, 0), (r * 1.05, .01), (r * 1.12, h * .35), (r * .5, h * .62), (r * .30, h * .70), (r * .30, h * .97), (r * .36, h)], [(r * 1.1, 0), (r * 1.15, .01), (r * 1.15, h * .45), (r * .95, h * .55), (r * .34, h * .6), (r * .34, h * .86), (r * .5, h * .87), (r * .5, h)]][kind]; lathe(m, x, y, p, 14, z, light=.6)
for z in (1.19, 1.71, 2.23, 2.75):
    y = -4.08
    while y < 2.1:
        m = 'btl_' + R.choice(['amber', 'amber', 'green', 'clear', 'clear', 'blue', 'red']); kind = R.randrange(3); n = R.choice([2, 3, 3, 4]); h = R.uniform(.27, .36); r = R.uniform(.032, .042)
        for i in range(n):
            if y < 2.1 and all(abs(y - q) > .06 for q in np.arange(-4.2, 2.21, 1.28)): bottle(m, 7.80 + R.uniform(-.015, .015), y, z, h, r, kind)
            y += r * 2 + .022
        y += R.uniform(.02, .10)
def tumbler(x, y, z=1.085, h=.10, r=.036, juice=None):
    lathe('glass_ware', x, y, [(r * .8, 0), (r * .86, .004), (r, h), (r * .94, h), (r * .8, .012), (0, .012)], 18, z)
    if juice: lathe(juice, x, y, [(r * .74, .013), (r * .86, h * .72), (0, h * .725)], 16, z, light=.8)
mat('juice_o', 0xe07a1c, .1); mat('juice_r', 0xb01a3a, .1); mat('juice_g', 0x6f9a2c, .1)
for i, y in enumerate((-3.6, -2.9, -2.1, -1.2, -.2, .6, 1.5)): tumbler(BX - .2 + R.uniform(-.05, .05), y, juice=('juice_o', 'juice_r', 'juice_g')[i % 3]); i % 2 and tumbler(BX - .1, y + .16, h=.14, r=.03, juice='juice_g')
for y in (-3.9, 1.9): lathe('emit_lamp', BX + .12, y, [(.05, 0), (.065, .05), (.05, .13), (0, .14)], 18, 1.20); cyl('brass', BX + .12, y, 1.085, .05, .115, 20); spot((BX + .12, y, 1.4), (BX - .3, y, 1.0), 14, 120, lin(0xffb870), .06)
with at(BX + .1, 1.05, 1.085): box('steel', 0, 0, 0, .28, .36, .03, r=.006); [cyl('glass_ware', -.08 + .08 * i, -.1 + .1 * j, .03, .026, .12, 12) for i in range(3) for j in range(3)]
def stool(x, y):
    with at(x, y): lathe('brass', 0, 0, [(.20, 0), (.205, .008), (.19, .016), (.03, .03), (.024, .05), (.024, .68), (.05, .70)], 28); cushion('leather', 0, 0, .70, .38, .38, .09, .042, .01, 6); tube('brass', [(.155 * math.cos(t), .155 * math.sin(t), .30) for t in [i / 24 * 2 * pi for i in range(24)]], .009, 8, closed=True); [tube('brass', [(0, 0, .30), (.155 * math.cos(t), .155 * math.sin(t), .30)], .007, 6) for t in (0, pi / 2, pi, 3 * pi / 2)]
for y in (-3.45, -2.55, -.35, .5, 1.4): stool(5.42, y)

# ---- booths: left side and back
def booth(x, y, turn, w=2.3, d=1.75):
    with at(x, y, 0, turn):
        for q in ((0, d / 2 - .36, w, .72), (-w / 2 + .36, -.36, .72, d - .72), (w / 2 - .36, -.36, .72, d - .72)): box('black', q[0], q[1], .0, q[2] - .06, q[3] - .02 if q[3] > .8 else q[3] - .06, .10, r=.01); box('leather', q[0], q[1], .10, q[2], q[3], .19, r=.02)
        for i in range(3): cushion('leather', -w / 2 + .72 + (i + .5) * (w - 1.44) / 3, d / 2 - .44, .285, (w - 1.44) / 3 - .008, .60, .17, .05, .02, 8)
        for s in (-1, 1): cushion('leather', s * (w / 2 - .43), -.0, .285, .60, d - .06, .17, .05, .02, 8)
        for i in range(5): cushion('leather', -w / 2 + (i + .5) * w / 5, d / 2 - .09, .30, w / 5 - .006, .17, .72, .06, .025, 8)
        for s in (-1, 1):
            for i in range(3): cushion('leather', s * (w / 2 - .09), d / 2 - .20 - (i + .5) * (d - .22) / 3, .30, .17, (d - .22) / 3 - .006, .72, .06, .025, 8)
        for sx, a in ((-.52, 14), (.58, -10)):
            with at(sx, d / 2 - .30, .46, a, (-16, 'X')): cushion('velvet', 0, 0, 0, .42, .12, .40, .055, .03, 8)
        lathe('brass', 0, -.30, [(.20, 0), (.205, .008), (.18, .016), (.03, .04), (.025, .40), (.06, .43)], 28); cyl('top', 0, -.30, .43, .36, .03, 48, b=.008); lathe('emit_lamp', 0, -.22, [(.045, 0), (.06, .05), (.045, .13), (0, .14)], 18, .56); cyl('brass', 0, -.22, .46, .05, .10, 20); spot((0, -.22, .95), (0, -.22, 0), 20, 150, lin(0xffb870), .07)
        tumbler(.16, -.42, .46, juice='juice_o'); tumbler(-.18, -.36, .46, h=.13, juice='juice_r'); tumbler(.05, -.52, .46, juice='juice_g')
booth(-6.95, 2.3, 90); booth(-6.95, -.6, 90); booth(-6.95, -3.5, 90); booth(-3.7, -5.0, 180); booth(-.9, -5.0, 180)
slab('carpet', [(-7.95, -5.95), (-5.6, -5.95), (-5.6, 4), (-7.95, 4)], .0, .008, r=0, uv='world')

# ---- DJ in front of the city
with at(0, 4.85):
    box('black', 0, 0, .0, 3.4, 1.7, .20, r=.02); box('emit_dj', 0, -.855, .17, 3.3, .012, .014, r=0); area((0, -.88, .16), (3.2, .04), 5, lin(0x46d5ff), turn=(math.radians(-60), 0, 0))
with at(0, 4.55, .20):
    box('black', 0, 0, 0, 2.0, .66, .92, r=.02); box('top', 0, 0, .92, 2.1, .74, .035, r=.01)
    for i in range(9): box('brass', -.88 + i * .22, -.337, .06, .012, .012, .80, r=.003)
    for i in range(8): box('emit_dj', -.77 + i * .22, -.334, .08 + .04 * (i % 2), .03, .008, .70 - .08 * (i % 2), r=0)
    area((0, -.40, .45), (1.8, .7), 1.6, lin(0x46d5ff), turn=(math.radians(-90), 0, 0))
    for s in (-1, 1):
        box('black', s * .55, 0, .955, .40, .42, .075, r=.012); cyl('steel', s * .55, -.03, 1.03, .135, .022, 48, b=.006); cyl('black', s * .55, -.03, 1.052, .10, .004, 40); card('screen_deck', [(s * .55 + .12, .13, 1.034), (s * .55 - .12, .13, 1.034), (s * .55 - .12, .195, 1.050), (s * .55 + .12, .195, 1.050)])
        for i in range(4): cyl('emit_dot', s * .55 + s * .165, -.15 + i * .05, 1.03, .011, .006, 12)
    box('black', 0, 0, .955, .36, .42, .085, r=.01)
    for i in range(4):
        for j in range(5): cyl('steel', -.12 + i * .08, .14 - j * .045, 1.04, .011, .02, 12)
        box('steel', -.12 + i * .08, -.13, 1.04, .010, .09, .004, r=.001); box('brass', -.12 + i * .08, -.15 + .02 * i, 1.044, .022, .012, .014, r=.003)
    with at(-.98, .10, .955, 20): box('steel', 0, 0, 0, .33, .23, .016, r=.005); card('screen_deck', [(.155, .125, .03), (-.155, .125, .03), (-.155, .19, .23), (.155, .19, .23)])
for s in (-1, 1):
    with at(s * 3.55, 4.9, 0, -s * 12):
        box('black', 0, 0, 0, .85, .75, .95, r=.02); box('black', 0, 0, .96, .72, .62, 1.05, r=.02)
        for z, r in ((.48, .33), (1.32, .26), (1.78, .11)): lathe('rubber', 0, 0, [(r, 0), (r * .99, .02), (r * .88, .018), (r * .80, -.02), (r * .3, -.07), (r * .28, -.04), (0, -.03)], 36) if False else rings('rubber', [[(rr * math.cos(t), -(.378 if z < .9 else .315) - h, z + rr * math.sin(t)) for t in [i / 36 * 2 * pi for i in range(36)]] for rr, h in ((r, 0), (r * .98, .018), (r * .90, .016), (r * .80, -.0), (r * .32, -.0), (r * .28, .03), (.001, .04))], caps=(False, False))
# high tables between the floor and the booths
for x, y in ((-4.25, -2.4), (2.3, -3.2)):
    lathe('brass', x, y, [(.24, 0), (.245, .008), (.22, .016), (.03, .035), (.025, 1.02), (.07, 1.06)], 28); cyl('top', x, y, 1.06, .33, .03, 48, b=.008); lathe('emit_lamp', x, y + .12, [(.045, 0), (.06, .05), (.045, .13), (0, .14)], 18, 1.17); cyl('brass', x, y + .12, 1.09, .05, .08, 20); spot((x, y + .12, 1.5), (x, y, 0), 16, 150, lin(0xffb870), .07); tumbler(x + .12, y - .10, 1.09, juice='juice_o'); tumbler(x - .15, y - .06, 1.09, h=.13, juice='juice_r')

# ---- people of the house
i = 0
def who(x, y, turn, pose, seed):
    global i; person(i, x, y, 0, turn, pose, guest(seed)); i += 1
who(0, 5.12, -90, 'dj', 305); EMPTIES[-1].location.z = .20
who(6.95, -1.3, 180, 'bar', 212)
G = [(x, y) for y in (-.75, .15, 1.05, 1.95, 2.8) for x in (-2.6, -1.55, -.5, .55, 1.6, 2.65)]; R.shuffle(G)
for k, (x, y) in enumerate(G[:25]): x += R.uniform(-.17, .17); y += R.uniform(-.15, .15); a = math.degrees(math.atan2(4.6 - y, -x)) + R.uniform(-60, 60) if k % 3 else R.uniform(0, 360); who(x, y, a, ('dance1', 'dance2', 'dance3', 'dance4')[k % 4], 101 + k * 7)
for y, t, s in ((-3.0, 10, 11), (.05, -15, 24), (.98, 20, 37)): who(5.42, y, t, 'bar', s)
for x, y, t, s in ((-7.35, 2.55, 0, 52), (-7.32, 1.9, 10, 63), (-7.35, -.5, 0, 74), (-6.85, -1.25, 70, 81), (-3.6, -5.35, 90, 92), (-4.4, -5.0, 30, 98), (-.7, -5.35, 95, 113)): who(x, y, t, 'sit', s)
who(-4.62, -2.1, -45, 'listen', 121); who(-3.95, -1.95, -120, 'talk', 133)

# the talk stands south of the dance floor: every face has the floor or the city behind it
cam('a', (4.75, -5.35, 1.78), (-.55, 3.2, 1.35), 50); cam('b', (.78, -3.68, 1.60), (1.97, -2.36, 1.52), 33); cam('c', (1.92, -3.68, 1.60), (.73, -2.36, 1.52), 33); cam('third', (1.48, -3.86, 1.62), (1.36, -1.42, 1.46), 30)
finish('club', box=(-X, -Y, 0, X, Y, H), mark=(1.35, -2.35, 0, 90), range=3., exposure=1.05, bloom=.85, env=1.15, key=dict(dir=[-.25, .7, .75], color=[1., .72, .86], power=1.9), light=('night',), probe=(0, -.6, 1.7), world=(.004, .005, .010))
