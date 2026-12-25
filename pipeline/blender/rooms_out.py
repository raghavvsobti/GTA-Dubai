"""Decks of the evenings out that stand in front of the living city: dhow, skydeck, beachclub. Rules: docs/ROOMS.md.
   ROOMS_Q=draft python pipeline/blender/rooms_out.py dhow
The game draws the real city first and this model over it, src/render/outings/terrace.ts. Boat, deck and beach are invented."""
import random, sys
from rooms_kit import *
import rooms_kit as KIT
from rooms_kit import _add, _M
from outings_guests import guest
def mat(*a, **k): return KIT.mat(*a, **{**({'max': 2048} if k.get('set') not in (None, 'oak', 'vinyl', 'tile_floor') else {}), **k})  # these sets end at 2048
WHAT = sys.argv[1]; R = random.Random(11); WARM = lin(0xffa860); RAD = math.radians
U = lambda a, r=1.: (r * math.cos(a), r * math.sin(a))  # angle in radians
D = lambda a, r=1.: U(RAD(a), r)  # angle in degrees


def glow(p, watt, col=WARM, soft=.04):
    d = bpy.data.lights.new('p', 'POINT'); d.energy = watt; d.color = col[:3]; d.shadow_soft_size = soft; o = bpy.data.objects.new('p', d); o.matrix_world = _M[-1] @ Matrix.Translation(p); SC.collection.objects.link(o); o['only'] = ''; LIGHTS.append(o)
COUNT = [0]
def who(x, y, turn, pose, seed, z=0): person(COUNT[0], x, y, z, turn, pose, guest(seed)); COUNT[0] += 1
def mesh(m, V, Fc, uv=None, light=1.):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in V], [], Fc); me.update(); return _add(me, m, uv=uv or [(V[q][0], V[q][1]) for f in Fc for q in f], light=light)
def cloth_round(m, x, y, z, r, drop, seg=72, n=5):
    """Round table cloth with soft folds."""
    rad = lambda j, t: r if j == 0 else r + .012 + (.030 * math.sin(t * 9 + j * .1) + .02) * j / n
    rings(m, [[(x + rad(j, t) * math.cos(t), y + rad(j, t) * math.sin(t), z - drop * j / n) for t in np.arange(seg) / seg * 2 * pi] for j in range(n, -1, -1)], caps=(False, True))
def plate(x, y, z, r=.13): lathe('china', x, y, [(r * .55, 0), (r * .6, .004), (r * .95, .016), (r, .018), (r * .94, .019), (r * .6, .008), (0, .007)], 36, z)
def glass(x, y, z, h=.12, r=.032, juice='juice'): lathe('glass_ware', x, y, [(r * .8, 0), (r * .84, .004), (r, h), (r * .95, h), (r * .8, .010), (0, .009)], 20, z); lathe(juice, x, y, [(r * .74, .011), (r * .9, h * .72), (0, h * .72)], 18, z)
def candle(x, y, z, w=6): lathe('glass_ware', x, y, [(.034, 0), (.040, .004), (.042, .075), (.039, .075), (.036, .008), (0, .007)], 22, z); cyl('wax', x, y, z + .008, .030, .035, 18); lathe('emit_flame', x, y, [(.001, 0), (.006, .008), (.005, .018), (.001, .032)], 10, z + .045); glow((x, y, z + .12), w, WARM, .02)
def chair(m, x, y, turn, seat='cushion'):
    """Light wooden chair with a cushion. It looks to +x."""
    with at(x, y, 0, turn):
        for sy in (.2, -.2): tube(m, [(.2, sy, 0), (.188, sy * .96, .43)], [.013, .017], 10, light=.5); tube(m, path([(-.24, sy, 0), (-.20, sy, .44), (-.29, sy * .96, .90)], .12), .016, 10, light=.6)
        slab(m, round_rect(0, 0, .46, .46, .05), .415, .028, r=.010, light=.6); cushion(seat, .01, 0, .44, .42, .42, .055, .024, .010, 7)
        for z in (.60, .70, .80): b = -.222 - (z - .44) * .2; tube(m, [(b, -.19, z), (b - .013, 0, z + .008), (b, .19, z)], .012, 8, flat=1.8, light=.6)
def palm(x, y, z, h=3.2, seed=1, lean=.25, n=17, L=1.9):
    r = random.Random(seed); a = r.uniform(0, 6.28); P = [(x + lean * math.cos(a) * t ** 1.8, y + lean * math.sin(a) * t ** 1.8, z + h * t) for t in [i / 22 for i in range(23)]]; s_ = min(1, h / 2.4); tube('bark', P, [s_ * (.15 - .05 * i / 22 + (.014 if i % 2 else 0) + .05 * max(0, 1 - i / 3)) for i in range(23)], 14); T = np.array(P[-1])
    for i in range(n):
        g = i * 2.399 + r.uniform(-.2, .2); e = 1.15 - 1.45 * i / n + r.uniform(-.1, .1); K = 15; d = np.array([math.cos(g), math.sin(g), 0]); p = T.copy(); pts = [p.copy()]
        for k in range(K): e -= .115 + .05 * k / K; p = p + (d * math.cos(e) + np.array([0, 0, math.sin(e)])) * L / K; pts.append(p.copy())
        tube('stem', pts, [.018 - .014 * k / K for k in range(K + 1)], 6, light=.35); V, Fc = [], []; s = np.array([-d[1], d[0], 0])
        for k in range(1, K + 1):
            for q in (0, .5):
                if k == K and q: continue
                b = pts[k] * (1 - q) + pts[min(K, k + 1)] * q; f = (k + q) / K; t = pts[k] - pts[k - 1]; t /= np.linalg.norm(t); up = np.cross(s, t); l = L * .30 * math.sin(pi * min(1, .16 + f * .84)) ** .7 + .04 if f < 1 else .06
                for side in (-1, 1): o = s * side * .80 + t * .62 + up * (-.10 - .28 * r.random()); o /= np.linalg.norm(o); w = t * .017; j = len(V); m1 = b + o * l * .55 - np.array([0, 0, .015]); tip = b + o * l - np.array([0, 0, l * .22]); V += [b - w, b + w, m1 + w * .9, m1 - w * .9, tip]; Fc += [(j, j + 1, j + 2, j + 3), (j + 3, j + 2, j + 4)]
        mesh('leaf', V, Fc, light=.12)
def rail(m, P, h=1.0, gap=1.4, wires=3, post=.02, top=.03, cable='steel'):
    """Handrail along points (x, y, z) with posts and thin lines."""
    tube(m, [(x, y, z + h) for x, y, z in P], top, 12); L = [0]; [L.append(L[-1] + math.dist(a, b)) for a, b in zip(P, P[1:])]; on = lambda s: tuple(float(np.interp(s, L, [p[k] for p in P])) for k in range(3)); n = max(1, round(L[-1] / gap))
    for i in range(n + 1): p = on(L[-1] * i / n); tube(m, [p, (p[0], p[1], p[2] + h)], post, 10, light=.6)
    for j in range(wires): tube(cable, [(x, y, z + h * (j + 1) / (wires + 1)) for x, y, z in P], .006, 6, light=.3)


mat('teak', 0x7a4f2f, .38, set='oak', macro=.4); mat('teak_dark', 0x4a2d1b, .42, set='oak', macro=.4); mat('china', 0xf1ede4, .16); mat('glass_ware', 0xdfeaf0, .04, alpha=.18); mat('juice', 0xc9641a, .15); mat('juice_red', 0x8c1c22, .15); mat('mint', 0x4d7a2e, .5); mat('wax', 0xefe3cc, .5); mat('steel', 0x9a9ea3, .24, 1.); mat('brass', 0xb08a4a, .26, 1.); mat('rope', 0x9c8560, .95); mat('dark', 0x17181b, .5)
mat('emit_flame', 0xffb060, power=9); mat('emit_bulb', 0xffc98a, power=9); mat('emit_line', 0xffb56a, power=3.2); mat('linen', 0xe6dfd0, .9, set='fabric', size=.8, two=True); mat('leaf', 0x3f5a26, .55, two=True); mat('bark', 0x5c4734, .95, set='fabric', size=.5, bump=1.6); mat('stem', 0x6b7a3a, .6)

if WHAT == 'dhow':
    mat('hull', 0x80624a, .40, set='oak', size=1.6, macro=.5); mat('white', 0xd9d2c2, .5, set='paint'); mat('blue', 0x1e4a63, .5, set='paint'); mat('cushion', 0x7a1f1c, .9, set='fabric'); mat('sadu', 0xffffff, .95, pic='sadu', max=2048); mat('food1', 0xb5752e, .6); mat('food2', 0x6d8c33, .6); mat('food3', 0xc9b487, .8); mat('emit_window', 0xffb872, power=1.6); mat('floor2', 0x92765a, .34, set='oak', macro=.45)
    BEAM, WL = 2.9, -3.35  # x forward, the upper deck at 0
    half = lambda x: BEAM * (max(0., 1 - ((x - 1) / 10.8) ** 2.4) ** .5 if x > 1 else 1 - .20 * max(0, (-x - 6) / 5) ** 2)
    Z = lambda x: -.70 + 1.5 * max(0, (x - 2) / 10) ** 2 + .75 * max(0, (-x - 5) / 6) ** 1.6  # top edge of the hull
    rake = lambda x, f: x + (.9 * f * ((x - 7) / 4.7) ** 1.5 if x > 7 else 0)
    XS = np.concatenate([np.linspace(-10.4, 8, 34), np.linspace(8.4, 11.7, 12)])
    def skin(m, z0, z1, off, n=7, light=.6):
        for s in (-1, 1):
            V, Fc, uv = [], [], []
            for x in XS:
                for j in range(n + 1): z = z0(x) + (z1(x) - z0(x)) * j / n; f = max(0, (z - WL) / (Z(x) - WL)); V.append((rake(x, f), s * (half(x) * (.70 + .30 * f ** .6) + off), z))
            for i in range(len(XS) - 1):
                for j in range(n): a = i * (n + 1) + j; q = (a, a + n + 1, a + n + 2, a + 1); Fc.append(q if s < 0 else q[::-1]); uv += [(V[k][2], V[k][0]) for k in Fc[-1]]
            mesh(m, V, Fc, uv, light)
    skin('hull', lambda x: WL - .25, lambda x: Z(x) - .34, 0); skin('white', lambda x: Z(x) - .34, lambda x: Z(x) - .16, .015, 2); skin('blue', lambda x: Z(x) - .16, Z, .03, 2)
    for s in (-1, 1): tube('teak', [(rake(x, 1), s * (half(x) + .01), Z(x) + .02) for x in XS], .055, 12)
    tube('hull', [(11.0, 0, WL - .2), (12.0, 0, -1.9), (12.65, 0, .05), (13.3, 0, 1.15)], [.16, .15, .12, .08], 14); lathe('brass', 13.3, 0, [(.08, 0), (.10, .03), (.04, .10), (.07, .16), (0, .22)], 20, 1.12)
    box('hull', -10.45, 0, WL - .2, .14, 5.0, Z(-10.4) - WL + .2, r=.03)
    for k in range(7): y = -1.9 + k * .63; tube('white', path([(-10.53, y, -2.3), (-10.55, y + .2, -1.9), (-10.53, y + .4, -2.3)], .15), .03, 8, light=.4)
    # lower saloon with warm windows
    for s in (-1, 1):
        box('teak', -1.6, s * 2.42, -.95, 13.6, .10, .80, r=.01)
        for x in np.arange(-7.6, 5, 1.25):
            box('emit_window', x, s * 2.475, -.64, .86, .012, .42, r=0); glow((x, s * 3.0, -.45), 3.5, WARM, .2)
            for d in (-.45, 0, .45): box('teak_dark', x + d, s * 2.49, -.68, .05, .03, .50, r=.006, seg=1, light=.5)
    lo = [(x, -half(x) + .1) for x in np.linspace(-9.9, 10.4, 30)]; slab('teak_dark', lo + [(x, -y) for x, y in lo[::-1]], -.98, .06, r=0, uv='world', light=.4)
    # upper deck with its rail
    dk = [(x, -min(2.62, half(x) - .06)) for x in np.linspace(-8.8, 7.6, 24)]; dk += [(x, -y) for x, y in dk[::-1]]; slab('floor2', dk, -.10, .10, r=.01, uv='world', light=1.4); slab('teak', [(x * 1.004, y * 1.02) for x, y in dk], -.16, .08, r=.02)
    P1 = [(x, y * .975, 0) for x, y in dk]; k = len(P1) // 2
    for q in (P1[:k], P1[k:], [P1[k - 1], P1[k]], [P1[-1], P1[0]]): rail('teak', q, .98, 1.35, 3, .024, .036, 'rope')
    # masts and strings of lamps
    for x, h in ((5.2, 6.4), (-6.6, 5.2)): tube('teak', [(x, 0, -.9), (x, 0, h)], [.10, .055], 18); lathe('brass', x, 0, [(.06, 0), (.09, .05), (0, .13)], 16, h)
    tube('teak', [(5.2, 0, 5.9), (0, 0, 6.6), (-3.6, 0, 7.0)], [.05, .06, .03], 12, light=.4)
    def bulbs(a, b, sag, step=.42):
        L = math.dist(a, b); f = lambda t: tuple(a[k] + (b[k] - a[k]) * t - (sag * 4 * t * (1 - t) if k == 2 else 0) for k in range(3)); tube('dark', [f(i / 20) for i in range(21)], .005, 5, light=.15); n = int(L / step)
        for i in range(1, n): x, y, z = f(i / n); cyl('dark', x, y, z - .035, .010, .035, 8, b=.002, light=.15); lathe('emit_bulb', x, y, [(.006, 0), (.020, .016), (.023, .032), (.012, .052), (.008, .058)], 10, z - .09); i % 2 and glow((x, y, z - .12), 17, WARM, .03)
    posts = [(7.0, 1.95), (3.6, 2.5), (0, 2.5), (-3.6, 2.5), (-7.6, 2.35)]
    for s in (-1, 1):
        for x, y in posts: tube('teak', [(x, s * y, 0), (x, s * y, 2.55)], .035, 12, light=.6)
        for a, b in zip(posts, posts[1:]): bulbs((a[0], s * a[1], 2.5), (b[0], s * b[1], 2.5), .28)
    for x, y in posts: bulbs((x, -y, 2.5), (x, y, 2.5), .22)
    bulbs((13.1, 0, 1.6), (5.2, 0, 6.3), .5, .6); bulbs((5.2, 0, 6.2), (-6.6, 0, 5.1), .8, .6); bulbs((-6.6, 0, 5.1), (-10, 0, .9), .4, .6)
    # tables along both sides, the middle stays free
    seed = 400
    for s in (-1, 1):
        for j, x in enumerate((-6.1, -3.9, -1.7, .5, 2.7)):
            y = s * 1.72
            with at(x, y):
                cyl('teak_dark', 0, 0, 0, .22, .03, 32, b=.01, light=.4); cyl('teak_dark', 0, 0, .03, .035, .69, 16, light=.4); cloth_round('linen', 0, 0, .758, .42, .20); candle(0, 0, .76, 7)
                for d in (-1, 1):
                    plate(d * .24, 0, .76, .12); glass(d * .22, -s * .18, .76, .13, .031, 'juice' if (j + d) % 2 else 'juice_red'); cushion('linen', d * .26, s * .17, .762, .13, .08, .014, .006, .002, 3, light=.6); chair('teak_dark', d * .72, 0, 0 if d < 0 else 180)
                    for q in range(5): cushion('food1' if q % 2 else 'food2', d * .24 + R.uniform(-.05, .05), R.uniform(-.05, .05), .775, .05, .035, .028, .012, .004, 3, light=.8)
                    for q in (-.14, .14): tube('steel', [(d * .24 + q, .16, .765), (d * .24 + q, 0, .766)], .003, 5, light=.3)
                lathe('brass', 0, s * .22, [(.05, 0), (.06, .006), (.10, .04), (.096, .04), (.055, .010), (0, .010)], 28, .76)
                for _ in range(6): cushion('food3', R.uniform(-.05, .05), s * .22 + R.uniform(-.05, .05), .785 + R.uniform(0, .02), .055, .05, .02, .009, .004, 3, light=.6)
            if (s, j) not in ((1, 2), (-1, 4)):
                for d in (-1, 1): seed += 7; who(x + d * .70, y, 0 if d < 0 else 180, 'sit', seed)
    who(-7.9, -.5, 10, 'listen', 911); who(6.2, .9, 60, 'photo', 933); who(6.6, -.75, -50, 'listen', 951)
    box('teak', -8.1, .9, 0, .7, 1.7, .86, r=.012); box('sadu', -8.1, .9, .862, .5, 1.72, .006, r=0)
    for q in range(3): lathe('brass', -8.1, .35 + q * .55, [(.14, 0), (.16, .01), (.19, .11), (.195, .115), (.11, .17), (.02, .21), (.03, .235), (0, .245)], 36, .87)
    for x, y in ((7.35, 0), (-8.5, -1.8)): lathe('brass', x, y, [(.10, 0), (.11, .02), (.02, .05), (.02, .9), (.09, .93), (.10, .95)], 24); lathe('glass_ware', x, y, [(.09, 0), (.11, .10), (.07, .24)], 24, .95); lathe('emit_flame', x, y, [(.002, 0), (.016, .03), (.012, .07), (.001, .13)], 14, .98); glow((x, y, 1.3), 26)
    cam('a', (-4.75, -.55, 1.62), (2.2, 1.0, 1.15), 50); cam('d', (3.7, .35, 1.75), (-4.2, .4, 1.0), 52); cam('e', (9.5, 14.5, .9), (.3, 0, .3), 40); cam('b', (-1.28, .72, 1.28), (-2.28, 1.72, 1.12), 34); cam('c', (-2.10, .72, 1.28), (-1.12, 1.72, 1.12), 34)
    finish('dhow', box=(-60, -60, -3.3, 60, 60, 60), mark=(-1.7, 1.72, 0, 0), range=3., exposure=1.08, bloom=.7, env=1.3, key=dict(dir=[.12, -.75, .58], color=[1., .74, .50], power=2.6), light=('night',), probe=(-1.7, 0, 1.5), world=(.007, .010, .020))

elif WHAT == 'skydeck':
    mat('floor', 0x4b4742, .14, set='quartz', macro=.3, mirror=1); mat('core', 0x8b857a, .55, set='paint'); mat('stone', 0x6d655c, .4, set='quartz'); mat('glass_front', 0xa9bcc6, .02, alpha=.06); mat('cushion', 0x5b5147, .9, set='fabric'); mat('white', 0xd8d6cf, .35); mat('steel_dark', 0x33363a, .34, 1.)
    RR, H, A0, A1 = 8.2, 4.6, -24, 204; arc = lambda r, a0=A0, a1=A1, n=64: [D(a0 + (a1 - a0) * i / n, r) for i in range(n + 1)]; YB = RR * math.sin(RAD(A0)); E = arc(RR + .25); x0, x1 = E[-1][0], E[0][0]
    slab('floor', E, -.10, .10, r=0, uv='world', light=1.2); slab('white', arc(RR + .5), -.42, .32, r=.05); slab('core', E, H, .14, r=0, uv='world', light=.6); slab('white', arc(RR + .55), H + .14, .3, r=.06, light=.3); wall('core', (x0, YB), (x1, YB), H, holes=[(x1 - x0 - 5.0, x1 - x0 - 3.0, 0, 2.5)], light=.8)
    for k in range(int((x1 - x0) / .16)):
        x = x0 + .08 + k * .16
        if x < x1 - 5.1 or x > x1 - 2.9: box('teak_dark', x, YB + .035, .12, .06, .05, 3.0, r=.01, seg=1, light=.4)
    box('emit_line', (x0 + x1) / 2, YB + .06, 3.18, x1 - x0 - .3, .03, .03, r=0); area(((x0 + x1) / 2, YB + .16, 3.24), (x1 - x0 - .4, .10), 34, WARM, turn=(RAD(200), 0, 0)); box('dark', x1 - 4.0, YB - 1.0, 0, 2.2, .05, 2.6, r=0); box('emit_line', x1 - 4.0, YB - .6, 2.44, 1.8, .06, .03, r=0); area((x1 - 4., YB - .5, 2.4), (1.8, .8), 1.6, WARM)
    n = 17; ang = [A0 + (A1 - A0) * i / n for i in range(n + 1)]
    for i, a in enumerate(ang):
        with at(0, 0, 0, a): box('steel_dark', RR, 0, 0, .12, .045, H, r=.008)
        if i < n: p, q = D(a, RR), D(ang[i + 1], RR); card('glass_front', [(*q, 0), (*p, 0), (*p, H), (*q, H)])
        x, y = D(a, RR - .28); tube('steel', [(x, y, 1.05), (x * 1.034, y * 1.034, 1.0)], .010, 8, light=.4)
    tube('steel', [(*p, 1.06) for p in arc(RR - .28)], .024, 14); tube('emit_line', [(*p, .03) for p in arc(RR - .16)], .010, 6)
    for a in range(A0 + 6, A1, 12): area((*D(a, RR - .2), .10), (.05, 1.6), 12, WARM, turn=(pi, 0, RAD(a)))
    slab('core', arc(RR - 1.3, A0 + 14, A1 - 14), H - .32, .32, r=.02, uv='world'); tube('emit_line', [(*p, H - .30) for p in arc(RR - 1.27, A0 + 14, A1 - 14)], .013, 6)
    for a in range(A0 + 18, A1 - 14, 12): area((*D(a, RR - .9), H - .20), (.06, 1.5), 22, WARM, turn=(pi, 0, RAD(a)))
    for a in range(0, 181, 30): x, y = D(a, 4.4); y = y * .9 + .3; cyl('dark', x, y, H - .37, .055, .05, 20); lathe('emit_bulb', x, y, [(0, 0), (.040, .001), (.040, .004)], 20, H - .375); spot((x, y, H - .39), (x, y, 0), 260, 72, WARM, .03)
    def telescope(a, r=RR - .85, tilt=-14):
        with at(*D(a, r), 0, a):
            lathe('steel_dark', 0, 0, [(.20, 0), (.205, .02), (.07, .06), (.055, .12), (.050, 1.12), (.075, 1.16), (.075, 1.22), (.05, 1.24)], 32); box('steel_dark', 0, 0, 1.24, .07, .16, .22, r=.02); c, s = math.cos(RAD(tilt)), math.sin(RAD(tilt)); T = lambda p: (c * p, 0, 1.42 + s * p)
            tube('white', [T(-.20), T(-.18), T(.18), T(.20)], [.085, .098, .098, .090], 28); tube('steel', [T(.20), T(.42), T(.44)], [.080, .088, .092], 28); tube('glass_ware', [T(.445), T(.446)], .080, 24); tube('dark', [T(-.20), T(-.30)], [.05, .042], 22); tube('dark', [T(-.30), T(-.335)], [.055, .055], 22); tube('brass', [T(.10), T(.125)], .101, 28)
            for q in (-1, 1): tube('steel', path([(0, q * .10, 1.40), (0, q * .19, 1.40), (-.22, q * .19, 1.32)], .05), .012, 10)
    for a in (62, 118, 22, 158): telescope(a)
    slab('stone', round_rect(0, .9, 2.4, .62, .31), 0, .40, r=.03); cushion('cushion', 0, .9, .39, 2.24, .52, .07, .03, .008, 10)
    # a table that shows where things are
    lathe('stone', -3.6, 2.3, [(.30, 0), (.32, .02), (.16, .30), (.16, .72), (.52, .86), (.56, .90), (.55, .93), (0, .93)], 48); cyl('brass', -3.6, 2.3, .925, .47, .012, 60)
    for q in range(26): box('white', -3.6 + .30 * math.cos(q * 1.1) * R.uniform(.3, 1.2), 2.3 + .28 * math.sin(q * 1.7) * R.uniform(.3, 1.2), .936, .025, .025, R.uniform(.02, .12) if q else .26, r=.002, seg=1)
    for x, y in ((6.4, -1.9), (-6.4, -1.9)): lathe('stone', x, y, [(.26, 0), (.34, .45), (.36, .62), (.33, .62), (.31, .55), (0, .55)], 36); palm(x, y, .5, 1.3, int(x * 7) + 60, .10, 13, 1.05)
    for a, r, p, s in ((44, 6.7, 'photo', 511), (80, 7.0, 'stand', 523), (86, 6.95, 'listen', 547), (134, 6.9, 'photo', 561), (142, 6.6, 'stand', 571), (8, 6.8, 'stand', 583), (171, 6.7, 'text', 597), (-6, 6.4, 'photo', 611)): who(*D(a, r), a + (60 if p == 'listen' else 12), p, s)
    who(-.55, .72, 90, 'sit', 633); who(.35, .72, 95, 'sit', 647); who(4.1, -2.4, 140, 'talk', 655); who(3.4, -1.7, -40, 'listen', 667); mx, my = D(105, 6.35)
    cam('a', (2.7, -1.75, 1.70), (-1.9, 6.4, 1.20), 56); cam('d', (-5.6, 1.4, 1.62), (1.9, 7.8, 1.25), 54); cam('e', (.2, 5.4, 1.75), (-.8, 9.4, .55), 62); cam('b', (mx + .95, my - 1.35, 1.62), (mx + .1, my + .05, 1.50), 36); cam('c', (mx - 1.10, my - 1.25, 1.62), (mx - .1, my + .05, 1.50), 36)
    finish('skydeck', box=(-8, -3.3, 0, 8, 8.2, H), mark=(mx, my, 0, 105), range=2.6, exposure=.96, bloom=.45, env=1.0, key=dict(dir=[-.25, -.45, .80], color=[1., .84, .68], power=2.4), light=('night',), probe=(0, 1.5, 1.7), world=(.055, .085, .17))

else:
    mat('deck', 0x97806a, .62, set='oak', size=1.6, macro=.6); mat('cushion', 0xe9e2d2, .9, set='fabric'); mat('stripe', 0x2f6f86, .9, set='fabric'); mat('towel', 0xd9845a, .95, set='fabric'); mat('pool', 0x2e8f9e, .03, mirror=1); mat('white', 0xe9e6de, .5, set='paint'); mat('pot', 0xc9bfae, .7, set='paint'); mat('canvas', 0xf0eadc, .9, set='fabric', size=1.2, two=True); mat('bar_top', 0xdad5ca, .25, set='quartz')
    # +y looks to the sea and the Burj Al Arab, the sun of 16:12 stands to the right of it
    h = RAD(129.7); S = (-.8456, -.227, .483); sx, sy = S[0] * math.cos(h) + S[1] * math.sin(h), -S[0] * math.sin(h) + S[1] * math.cos(h); sun((-sx, -sy, -S[2]), 4.6, (1., .80, .58), .6)
    X, Y0, Y1 = 10.5, -6.5, 6.2; px0, px1, py0, py1 = -2.6, 6.6, 1.5, 5.2
    def boards(x0, x1, y0, y1):
        y = y0
        while y < y1 - .01: w = min(.145, y1 - y); box('deck', (x0 + x1) / 2, y + w / 2 - .003, -.04, x1 - x0, w - .007, .04, r=.004, seg=1, light=.9); y += .145
    boards(-X, X, Y0, py0 - .22); boards(-X, px0 - .22, py0 - .22, Y1); boards(px1 + .22, X, py0 - .22, Y1); boards(px0 - .22, px1 + .22, py1 + .22, Y1)
    box('deck', 0, Y1 + .02, -1.6, 2 * X, .04, 1.6, r=.004); box('deck', -X - .02, (Y0 + Y1) / 2, -1.6, .04, Y1 - Y0, 1.6, r=.004); box('deck', X + .02, (Y0 + Y1) / 2, -1.6, .04, Y1 - Y0, 1.6, r=.004)
    cx, cy, pw, pd = (px0 + px1) / 2, (py0 + py1) / 2, px1 - px0, py1 - py0
    for q in ((px0 - .11, cy, .22, pd + .44), (px1 + .11, cy, .22, pd + .44), (cx, py0 - .11, pw, .22), (cx, py1 + .11, pw, .22)): box('bar_top', q[0], q[1], -.05, q[2], q[3], .065, r=.015, seg=3)
    nx, ny = 70, 28; V = [(px0 + pw * i / nx, py0 + pd * j / ny, -.07 + .006 * math.sin(i * .67 + math.sin(j * .4)) + .005 * math.sin(j * .83 + i * .28)) for j in range(ny + 1) for i in range(nx + 1)]; mesh('pool', V, [(a, a + 1, a + nx + 2, a + nx + 1) for j in range(ny) for i in range(nx) for a in [j * (nx + 1) + i]], light=.5)
    def bed(x, y, turn, towel):
        """Sunbed. The person looks to +x."""
        with at(x, y, 0, turn):
            for s in (-1, 1):
                box('teak', .1, s * .30, .22, 1.9, .05, .07, r=.012); tube('teak', [(.02, s * .29, .30), (-.56, s * .29, .76)], .020, 10, light=.5); tube('teak', [(-.40, s * .29, .62), (-.46, s * .29, .02)], .014, 8, light=.4)
                for d in (-.75, .95): box('teak', d, s * .30, 0, .06, .05, .24, r=.01)
            for k in range(10): box('teak', -.2 + k * .125, 0, .28, .09, .60, .018, r=.005, seg=1, light=.5)
            cushion('cushion', .38, 0, .295, 1.28, .62, .09, .035, .012, 10); c, s = math.cos(RAD(39)), math.sin(RAD(39)); prof = [(-.25 - c * .74 * t + s * .09 * o, .33 + s * .74 * t + c * .09 * o) for t, o in [(v / 9, 0) for v in range(10)] + [(1.02, .5)] + [(v / 9, 1) for v in range(9, -1, -1)]]
            rings('cushion', [[(p[0], yy, p[1]) for p in prof] for yy in np.linspace(-.31, .31, 9)])
            if towel: cushion('towel', .92, 0, .385, .30, .46, .05, .02, .006, 6)
    def shade(x, y, r=1.45, h=2.35):
        cyl('white', x, y, 0, .28, .07, 36, b=.02); tube('teak', [(x, y, .05), (x, y, h + .22)], .026, 14); k = 8; V, Fc = [(x, y, h + .16)], []; m = 6; N = k * 6; rib = lambda i: 1 - abs(((i / 6) % 1) - .5) * 2
        for j in range(1, m + 1):
            for i in range(N): a = i / N * 2 * pi; q = r * j / m * (1 - .035 * rib(i) * j / m); V.append((x + q * math.cos(a), y + q * math.sin(a), h + .16 - .50 * (j / m) ** 1.35 - .035 * rib(i) * (j / m)))
        for i in range(N): b = V[1 + (m - 1) * N + i]; V.append((b[0], b[1], b[2] - .13 - .015 * math.sin(i * 2.1)))
        for i in range(N): e = (i + 1) % N; Fc.append((0, 1 + i, 1 + e)); Fc += [(1 + j * N + i, 1 + (j + 1) * N + i, 1 + (j + 1) * N + e, 1 + j * N + e) for j in range(m)]
        mesh('canvas', V, Fc, light=.7)
        for i in range(k): a = i / k * 2 * pi; tube('teak', [(x + .04 * math.cos(a), y + .04 * math.sin(a), h + .12), (x + r * .97 * math.cos(a), y + r * .97 * math.sin(a), h - .36)], .009, 6, light=.3)
    beds = [(-7.9, 2.9), (-6.3, 2.9), (-4.7, 2.9), (8.0, 2.6), (9.4, 2.6)]
    for j, (x, y) in enumerate(beds): bed(x, y, 90, j % 2 == 0)
    for x, y in ((-7.1, 1.9), (-4.0, 1.6), (8.7, 1.5)): shade(x, y); cyl('teak', x, y + .55, .30, .22, .03, 30, b=.008); tube('teak', [(x, y + .55, 0), (x, y + .55, .30)], .02, 10); glass(x + .06, y + .60, .33, .14, .033); glass(x - .08, y + .52, .33, .14, .033, 'juice_red')
    # place of the cast: a low sofa corner, a juice bar behind it
    def sofa(x, y, turn, w):
        with at(x, y, 0, turn):
            box('teak', 0, 0, .06, w, .86, .10, r=.02); k = round(w / .8)
            for a in (-1, 1): cushion('stripe' if a < 0 else 'towel', a * (w / 2 - .28), -.20, .42, .42, .14, .40, .07, .04, 8); [box('teak', a * (w / 2 - .1), b * .34, 0, .07, .07, .1, r=.01) for b in (-1, 1)]
            for i in range(k): cushion('cushion', -w / 2 + (i + .5) * w / k, .03, .15, w / k - .015, .74, .19, .06, .012, 10); cushion('cushion', -w / 2 + (i + .5) * w / k, -.36, .36, w / k - .03, .18, .42, .08, .03, 9)
    sofa(-3.2, -3.9, 0, 2.4); sofa(-5.3, -2.3, -90, 1.6)
    with at(-3.5, -2.45):
        cyl('teak', 0, 0, .28, .48, .04, 48, b=.012); lathe('pot', 0, 0, [(.05, 0), (.11, .02), (.16, .07), (.15, .07), (.09, .025), (0, .022)], 36, .32)
        for a in (.5, 2.6, 4.7): tube('teak', [(*U(a, .30), .28), (*U(a, .36), 0)], .02, 10)
        for a, j in ((0, 'juice'), (1.4, 'juice_red'), (2.9, 'juice')): glass(*U(a, .24), .32, .14, .033, j)
        for k in range(12): cushion(('juice', 'juice_red', 'mint')[k % 3], R.uniform(-.08, .08), R.uniform(-.08, .08), .36 + R.uniform(0, .03), .05, .045, .04, .019, .003, 3)
    with at(6.2, -4.7):
        box('white', 0, 0, 0, 4.4, .62, 1.04, r=.03); box('bar_top', 0, 0, 1.04, 4.6, .78, .05, r=.012); box('white', 0, -1.72, 0, 4.7, .08, 2.7, r=.01)
        for k in range(41): box('teak', -2.16 + k * .108, .33, .05, .07, .04, .95, r=.01, seg=1, light=.5)
        for a in (-2.4, 2.4): [tube('teak', [(a, b, 0), (a, b, 2.75)], .055, 14) for b in (-1.7, .55)]
        for b in (-1.7, .55): box('teak', 0, b, 2.70, 5.5, .10, .10, r=.01)
        for k in range(34): box('teak', -2.75 + k * .166, -.58, 2.80, .10, 2.7, .05, r=.008, seg=1, light=.4)
        for k in range(9): glass(-1.7 + k * .42, .05 + .12 * (k % 2), 1.09, .14, .034, ('juice', 'juice_red')[k % 2])
        for k in range(16): cushion(('juice', 'mint', 'juice_red')[k % 3], 1.7 + R.uniform(-.2, .2), -.1 + R.uniform(-.14, .14), 1.10 + R.uniform(0, .07), .085, .085, .08, .038, .002, 4)
        for z in (1.3, 1.75, 2.2): box('teak', 0, -1.55, z, 4.0, .26, .035, r=.006)
        for k in range(13): lathe(('pot', 'white', 'stripe')[k % 3], -1.8 + k * .3, -1.55, [(.05, 0), (.075, .03), (.07, .12), (.035, .18), (.04, .22), (0, .22)], 22, 1.335 + .45 * (k % 2))
        for a in (-1.5, -.5, .5, 1.5): cyl('teak', a, .95, .70, .17, .035, 28, b=.01); [tube('steel', [(a + .12 * math.cos(q), .95 + .12 * math.sin(q), .70), (a + .20 * math.cos(q), .95 + .20 * math.sin(q), 0)], .011, 8, light=.4) for q in (.8, 2.4, 3.9, 5.5)]
    for k, (x, y, hh) in enumerate(((-6.6, -4.2, 4.3), (-1.0, -5.4, 5.2), (2.6, -5.6, 3.9), (9.7, -1.0, 4.8), (-9.8, .2, 5.0), (-9.6, 5.4, 3.7), (7.6, 5.5, 4.4), (9.9, -5.8, 4.4))): lathe('pot', x, y, [(.34, 0), (.38, .04), (.46, .50), (.48, .54), (.43, .54), (.41, .46), (0, .46)], 40); palm(x, y, .42, hh, 70 + k, .55, 19, 2.1)
    # low green in a long trough closes the deck to the road
    for x, w in ((-6.2, 7.0), (2.0, 5.4)): box('white', x, -6.22, 0, w, .46, .44, r=.03); box('pot', x, -6.22, .40, w - .1, .36, .045, r=.01)
    for k in range(17): x = -9.4 + k * .84; (x < -2.6 or x > -.6) and x < 4.5 and palm(x + R.uniform(-.1, .1), -6.22, .44, R.uniform(.10, .22), 300 + k, .4, 9, R.uniform(.75, 1.05))
    # rope rail to the beach
    for a, b in (((-X + .1, Y1 - .12), (px0 - 1, Y1 - .12)), ((px1 + .8, Y1 - .12), (X - .1, Y1 - .12)), ((-X + .1, Y0), (-X + .1, Y1 - .12)), ((X - .1, Y0), (X - .1, Y1 - .12))):
        n = max(1, round(math.dist(a, b) / 1.6)); q = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        for i in range(n + 1): lathe('teak', *q(i / n), [(.05, 0), (.05, .70), (.055, .74), (.03, .80), (0, .81)], 16)
        for i in range(n):
            for z in (.62, .34): tube('rope', [(*q((i + t) / n), z - .4 * t * (1 - t)) for t in [k / 8 for k in range(9)]], .014, 7, light=.4)
    s = 700
    for x, y in (beds[0], beds[2], beds[3]): s += 13; who(x, y + .10, 90, 'lounge', s, .02)
    for x, y, t, p in ((4.7, -3.45, -92, 'bar'), (5.7, -3.3, 200, 'bar'), (6.8, -5.45, 90, 'stand'), (-5.0, -2.1, 0, 'sit'), (2.3, .75, 92, 'photo'), (3.1, .8, 100, 'stand'), (7.5, -.6, 150, 'talk'), (6.7, -.2, -30, 'listen'), (-8.9, -3.4, 60, 'text')): s += 11; who(x, y, t, p, s)
    cam('a', (-2.35, -5.75, 1.84), (-1.85, 3.5, .92), 54); cam('d', (-8.6, -1.6, 1.62), (1.6, 6.4, 1.35), 52); cam('e', (4.2, .75, 1.35), (.9, 9.5, 1.25), 50); cam('b', (-2.95, -1.75, 1.30), (-3.75, -3.72, 1.02), 38); cam('c', (-3.7, -1.55, 1.30), (-2.72, -3.72, 1.02), 38)
    finish('beachclub', box=(-60, -60, 0, 60, 60, 60), mark=(-3.2, -3.80, 0, 90), range=5., exposure=.76, bloom=.05, env=1.0, key=dict(dir=[sx, sy, .483], color=[1., .80, .58], power=4.2), light=('day',), probe=(0, 0, 1.6), world=(.42, .52, .70))
