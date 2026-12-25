"""Camp in the dunes at night: fire, carpets, lanterns, a tent, camels, a falcon, a grill. Rules: docs/ROOMS.md.
   ROOMS_Q=draft python pipeline/blender/rooms_camp.py
Flames, sparks and the flicker of the light come from src/render/roomActs.ts."""
import random
from rooms_kit import *
import rooms_kit as KIT
from rooms_kit import _add
import outings_animals as A
from outings_guests import guest
def mat(*a, **k): return KIT.mat(*a, **{**({'max': 2048} if k.get('set') not in (None, 'oak', 'vinyl', 'tile_floor') else {}), **k})  # these sets end at 2048
R = random.Random(4); N = np.random.default_rng(4)
mat('sand', 0xb98a5c, .95, set='sand', macro=.3, bump=1.3); mat('hair', 0x211a18, .95, set='fabric', size=.9); mat('band', 0xcbbd9c, .95, set='fabric', size=.9); mat('red', 0x6e1a1c, .92, set='fabric'); mat('blue', 0x22344e, .92, set='fabric'); mat('ochre', 0x9a5f2a, .92, set='fabric'); mat('cream', 0xc9b894, .92, set='fabric')
mat('rug_sadu', 0xffffff, .96, pic='sadu', max=4096); mat('rug_star', 0xffffff, .96, pic='carpet', max=4096); mat('wood', 0x5e3d24, .55, set='oak', max=2048); mat('pole', 0x6b4c31, .7, set='oak', max=2048); mat('brass', 0xb98f46, .25, 1.); mat('iron', 0x1b1b1d, .55, .7); mat('rope', 0x9c8560, .95); mat('stone', 0x6d6257, .92, set='sand', size=.9, bump=1.6); mat('char', 0x15110f, .95); mat('china', 0xeae4d6, .25); mat('date', 0x3a1a0e, .35); mat('meat', 0x7a3a1c, .5); mat('green', 0x4a6a24, .6)
mat('fur', 0xa9804f, .92, set='fabric', size=.35, bump=.8); mat('fur_white', 0xc7ae88, .92, set='fabric', size=.35, bump=.8); mat('eye', 0x0b0705, .08); mat('feather', 0x8d7760, .7, set='fabric', size=.12, bump=.5); mat('hood', 0x6a2414, .4)
mat('emit_flame', 0xffb060, power=7); mat('emit_bulb', 0xffc98a, power=9); mat('emit_ember', 0xff5a1c, power=3); mat('glass_pane', 0xffe9c8, .05, alpha=.10); mat('view_night', 0xffffff, power=1., pic='camp_view', max=4096)
WARM = lin(0xffa050)

def ground(x, y):
    """Flat in the camp, dunes around it."""
    r = math.hypot(x, y); k = min(1, max(0, (r - 13) / 26)); k = k * k * (3 - 2 * k); a = math.atan2(y, x); d = 1.6 + 1.9 * abs(math.sin(a * 2.5 + .7 + r * .035)) + .8 * math.sin(a * 5 + r * .11); lump = .035 * math.sin(x * 1.7 + math.sin(y * 1.3)) * math.sin(y * 1.9 + x * .4) + .02 * math.sin(x * 4.1 + y * 3.3)
    return k * d + lump * min(1, max(0, (r - 1.4) / 2)) * (.35 if r < 8 else 1)
def points(name, V, T, m, light=1., scale=1.):
    """Triangles from outside. uv = box projection in metres."""
    from rooms_kit import _box_uv
    me = bpy.data.meshes.new(name); me.from_pydata((np.asarray(V) * scale).tolist(), [], np.asarray(T).tolist()); me.update(); return _add(me, m, light=light, uv=_box_uv(me))
def sand():
    rr = [0, .6, 1.2, 1.9, 2.6] + [3.4 + i * .8 for i in range(14)] + [14.5 * 1.115 ** i for i in range(1, 13)]; n = 120; V = [(0, 0, ground(0, 0))]; T = []; uv = []
    for r in rr[1:]:
        for j in range(n): a = j / n * 2 * pi; x, y = r * math.cos(a), r * math.sin(a); V.append((x, y, ground(x, y)))
    for j in range(n): T.append((0, 1 + j, 1 + (j + 1) % n))
    for i in range(len(rr) - 2):
        for j in range(n): a, b = 1 + i * n + j, 1 + i * n + (j + 1) % n; T += [(a, a + n, b + n), (a, b + n, b)]
    me = bpy.data.meshes.new('sand'); me.from_pydata(V, [], T); me.update(); _add(me, 'sand', uv=[(V[k][0], V[k][1]) for t in T for k in t], light=.35)
sand()
def sky():
    n, r = 96, 52; E = [math.radians(v) for v in (-6, 0, 6, 14, 24, 36, 48, 60)]; V = [(r * math.cos(e) * math.cos(i / n * 2 * pi), r * math.cos(e) * math.sin(i / n * 2 * pi), 1.6 + r * math.sin(e)) for e in E for i in range(n + 1)]; Fc, uv = [], []; v = lambda e: (e + math.radians(6)) / math.radians(66)
    for k in range(len(E) - 1):
        for i in range(n): q = [(k, i + 1), (k, i), (k + 1, i), (k + 1, i + 1)]; Fc.append([a * (n + 1) + b for a, b in q]); uv += [(b / n, v(E[a])) for a, b in q]
    me = bpy.data.meshes.new('sky'); me.from_pydata(V, [], Fc); me.update(); _add(me, 'view_night', uv=uv)
    V = V[-(n + 1):-1] + [(0, 0, 52)]; me = bpy.data.meshes.new('cap'); me.from_pydata(V, [], [(i, n, (i + 1) % n) for i in range(n)][::1]); me.update(); _add(me, 'view_night', uv=[(.3 + .001 * (k % 3), .97) for k in range(3 * n)])
sky()

# ---- fire
for i in range(17):
    a = i / 17 * 2 * pi; r = .62 + R.uniform(-.03, .03); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1); s = (R.uniform(.10, .14), R.uniform(.09, .12), R.uniform(.08, .115)); o = R.uniform(0, 50)
    for v in bm.verts: d = 1 + .14 * math.sin(v.co.x * 3 + o) * math.sin(v.co.y * 3.7 + o * 2) + .10 * math.sin(v.co.z * 5 + v.co.x * 4 + o * 3); v.co = Vector((v.co.x * s[0] * d, v.co.y * s[1] * d, v.co.z * s[2] * d))
    from rooms_kit import _from_bm
    with at(r * math.cos(a), r * math.sin(a), .055, math.degrees(a)): _from_bm(bm, 'stone')
lathe('char', 0, 0, [(.52, .0), (.40, .035), (.15, .05), (0, .055)], 30, .0)
for i in range(7): a = i / 7 * 2 * pi + .2; h = R.uniform(.34, .46); tube('char', [(.36 * math.cos(a), .36 * math.sin(a), .05), (.17 * math.cos(a + .1), .17 * math.sin(a + .1), .05 + h * .55), (.03 * math.cos(a), .03 * math.sin(a), .05 + h)], [.045, .042, .03], 10)
for i in range(26): a, r = R.uniform(0, 6.28), R.uniform(0, .30); cushion('emit_ember', r * math.cos(a), r * math.sin(a), .045, .06, .045, .035, .015, .004, 2)
def glow(p, watt, col, soft=.05):
    d = bpy.data.lights.new('p', 'POINT'); d.energy = watt; d.color = col; d.shadow_soft_size = soft; o = bpy.data.objects.new('p', d); from rooms_kit import _M; o.matrix_world = _M[-1] @ Matrix.Translation(p); SC.collection.objects.link(o); o['only'] = ''; LIGHTS.append(o)
for z, w in ((.45, 420), (.85, 260)): glow((0, 0, z), w, (1., .40, .11), .16)
sun((.45, -.55, -.62), .085, (.55, .68, 1.), 1.5, only=None)

# ---- carpets, cushions, tables
def rug(m, x, y, w, d, turn, z=.012):
    n = 14; V, T, uv = [], [], []
    with at(x, y, 0, turn):
        for j in range(n + 1):
            for i in range(n + 1): u, v = i / n, j / n; V.append(((u - .5) * w, (v - .5) * d, z + .006 * math.sin(u * 9 + x) * math.sin(v * 7 + y) + .006))
        for j in range(n):
            for i in range(n): a = j * (n + 1) + i; T.append((a, a + 1, a + n + 2, a + n + 1)); uv += [(i / n, j / n), ((i + 1) / n, j / n), ((i + 1) / n, (j + 1) / n), (i / n, (j + 1) / n)]
        me = bpy.data.meshes.new('rug'); me.from_pydata(V, [], T); me.update(); _add(me, m, uv=uv, light=1.3); box('cream', 0, 0, .001, w - .02, d - .02, z, r=.003, seg=1, light=.2)
        for s in (-1, 1):
            for i in range(int(w / .035)): px = -w / 2 + .02 + i * .035; tube('cream', [(px, s * d / 2, z + .004), (px + R.uniform(-.01, .01), s * (d / 2 + .05), .008), (px + R.uniform(-.015, .015), s * (d / 2 + .09), .006)], [.005, .004, .006], 4, light=.3)
def seat(x, y, turn, w=1.5, c=('red', 'blue')):
    """A low mat with bolsters behind it. Its open side is +y."""
    with at(x, y, 0, turn):
        cushion(c[0], 0, 0, .012, w, .72, .13, .045, .015, 9)
        for i in range(max(1, round(w / .72))): k = max(1, round(w / .72)); cushion(c[1], -w / 2 + (i + .5) * w / k, -.36, .10, w / k - .03, .20, .36, .09, .025, 9)
def lantern(x, y, z=0, s=1., hang=0, light=30):
    with at(x, y, z, R.uniform(0, 60)):
        w = .085 * s; h = .24 * s; box('brass', 0, 0, 0, 2.3 * w, 2.3 * w, .018, r=.004, light=.5); box('brass', 0, 0, h, 2.3 * w, 2.3 * w, .014, r=.004, light=.5); lathe('brass', 0, 0, [(w * 1.05, 0), (w * .8, .03 * s), (w * .3, .085 * s), (w * .12, .10 * s)], 20, h + .014, light=.5)
        for a in (-1, 1):
            for b in (-1, 1): box('brass', a * w, b * w, .018, .009, .009, h - .018, r=.002, seg=1, light=.4)
        for k in range(4):
            with at(0, 0, 0, k * 90):
                card('glass_pane', [(-w, -w, .02), (w, -w, .02), (w, -w, h), (-w, -w, h)])
                for q in (-.33, .33): tube('brass', [(q * 2 * w * .75, -w, .02), (q * 2 * w * .75, -w, h)], .0025, 5, light=.3)
        tube('brass', [(.045 * s * math.cos(t), 0, h + .11 * s + .045 * s * math.sin(t) + .03 * s) for t in [i / 16 * 2 * pi for i in range(16)]], .0035, 6, closed=True, light=.3); cyl('china', 0, 0, .018, .03 * s, .07 * s, 16); lathe('emit_flame', 0, 0, [(.002, 0), (.011 * s, .012 * s), (.008 * s, .03 * s), (.001, .055 * s)], 10, .092 * s)
        glow((0, 0, .15 * s), light, WARM, .02)
def dallah(x, y, z, s=1., turn=0):
    """Coffee pot of the Gulf with its long beak."""
    with at(x, y, z, turn): lathe('brass', 0, 0, [(.062 * s, 0), (.075 * s, .01 * s), (.078 * s, .05 * s), (.050 * s, .105 * s), (.034 * s, .135 * s), (.052 * s, .175 * s), (.056 * s, .182 * s), (.040 * s, .195 * s), (.016 * s, .225 * s), (.008 * s, .245 * s), (.012 * s, .26 * s), (.001, .27 * s)], 32); tube('brass', [(.045 * s, 0, .14 * s), (.09 * s, 0, .165 * s), (.135 * s, 0, .17 * s), (.165 * s, 0, .150 * s)], [.022 * s, .016 * s, .010 * s, .004 * s], 12, flat=.6); tube('brass', path([(-.040 * s, 0, .178 * s), (-.105 * s, 0, .175 * s), (-.095 * s, 0, .04 * s), (-.072 * s, 0, .03 * s)], .04 * s), .007 * s, 10)
def table(x, y, turn=0, r=.42, coffee=True):
    with at(x, y, 0, turn):
        cyl('wood', 0, 0, .255, r, .035, 48, b=.01); [tube('wood', [(r * .72 * math.cos(a), r * .72 * math.sin(a), .26), (r * .80 * math.cos(a), r * .80 * math.sin(a), .0)], [.026, .018], 12) for a in (.8, 2.37, 3.94, 5.5)]; lathe('brass', 0, 0, [(.29, 0), (.30, .004), (.31, .016), (.302, .017), (.285, .006), (0, .006)], 48, .292)
        coffee and dallah(-.06, .10, .30, 1., 200)
        for i in range(5): a = 2.6 + i * .52; lathe('china', .19 * math.cos(a), .19 * math.sin(a), [(.014, 0), (.018, .002), (.031, .045), (.029, .045), (.016, .006), (0, .006)], 18, .30)
        lathe('brass', .13, -.02, [(.03, 0), (.05, .006), (.095, .05), (.090, .05), (.045, .012), (0, .012)], 32, .30)
        for i in range(24): a, q = R.uniform(0, 6.28), R.uniform(0, .065); cushion('date', .13 + q * math.cos(a), -.02 + q * math.sin(a), .325 + (.065 - q) * .5 + R.uniform(0, .008), .036, .019, .017, .008, .002, 2, light=.5)
        lantern(.05, -.25 + .02, .292, .62, light=14) if coffee else None
# the place of the cast: a carpet south of the fire
rug('rug_star', 0, -3.75, 3.6, 2.5, 90); rug('rug_sadu', -3.9, -1.2, 2.5, 1.4, 68); rug('rug_sadu', 3.95, -1.3, 2.5, 1.4, 112); rug('rug_star', -2.7, 3.0, 3.0, 2.0, 132); rug('rug_star', 2.8, 3.0, 3.0, 2.0, 48)
table(0, -3.35, 10); seat(0, -4.75, 0, 2.3); seat(-1.62, -3.75, -90, 1.6, ('blue', 'ochre')); seat(1.62, -3.75, 90, 1.6, ('blue', 'ochre'))
for s in (-1, 1): seat(s * 4.55, -1.45, -s * 68, 2.2, ('red', 'cream')); table(s * 3.72, -1.08, s * 20, .36); seat(s * 3.35, 3.75, 180 + s * 42 * -1 + (0 if s < 0 else 0), 2.6, ('ochre', 'red')); table(s * 2.45, 2.72, 0, .36)
for a in range(0, 360, 45): r = 6.9; lantern(r * math.cos(math.radians(a + 20)), r * math.sin(math.radians(a + 20)), .0, 1.25, light=22)
for x, y in ((-1.1, -2.55), (1.15, -2.6), (-2.25, -5.0), (2.3, -4.95)): lantern(x, y, .0, 1., light=22)

# ---- tent of goat hair behind the fire
TX, TY, TW, TD = 0, 9.2, 11., 4.6
def tent():
    n, k = 66, 28; poles = [(-TW / 2 + i * TW / 4, y) for i in range(5) for y in (-TD / 2, TD / 2)]; mid = [(-TW / 2 + i * TW / 4, 0) for i in range(5)]
    def h(u, v): t = abs(v * 2 - 1); z = 2.95 - 1.05 * t ** 1.25; s = abs(math.sin(u * 4 * pi)); return z - .20 * s * (1 - .3 * t) - (.10 * math.sin(min(1, t) * pi))
    for name, u0, u1 in (('hair', 0, 1),):
        V = [((i / n - .5) * TW, (j / k - .5) * TD, h(i / n, j / k)) for j in range(k + 1) for i in range(n + 1)]; Fc = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(k) for i in range(n)]
        for m, rows in (('band', [j for j in range(k) if j in (4, 5, 22, 23)]), ('hair', [j for j in range(k) if j not in (4, 5, 22, 23)])):
            for flip, dz in ((0, .012), (1, 0)): f = [q if not flip else q[::-1] for jj in rows for q in Fc[jj * n:(jj + 1) * n]]; me = bpy.data.meshes.new('t'); me.from_pydata([(a, b, c + dz) for a, b, c in V], [], f); me.update(); _add(me, m, uv=[(V[q][0], V[q][1]) for t in f for q in t], light=.4)
    # back and side walls
    def cloth(P, m, hz, dens=.12):
        L = math.dist(P[0], P[1]); c = int(L / dens); ux, uy = (P[1][0] - P[0][0]) / L, (P[1][1] - P[0][1]) / L; V, Fc, uv = [], [], []
        for j in range(9):
            for i in range(c + 1): t = i / c; f = .035 * math.sin(i * 1.15) * (1 - j / 9); V.append((P[0][0] + ux * L * t - uy * f, P[0][1] + uy * L * t + ux * f, hz(t) * j / 8))
        for j in range(8):
            for i in range(c): a = j * (c + 1) + i; Fc.append((a, a + 1, a + c + 2, a + c + 1)); uv += [(i * dens, j * .2), ((i + 1) * dens, j * .2), ((i + 1) * dens, (j + 1) * .2), (i * dens, (j + 1) * .2)]
        for s in (1, -1): me = bpy.data.meshes.new('w'); me.from_pydata([(a + uy * .004 * s, b - ux * .004 * s, z) for a, b, z in V], [], [q[::s] for q in Fc]); me.update(); _add(me, m, uv=uv if s > 0 else [uv[4 * i + q] for i in range(len(Fc)) for q in (3, 2, 1, 0)], light=.5)
    hh = lambda u: h(u, 1.) - .01; cloth(((TW / 2, TD / 2 - .02), (-TW / 2, TD / 2 - .02)), 'red', lambda t: hh(1 - t)); cloth(((-TW / 2 + .02, TD / 2), (-TW / 2 + .02, -TD / 2)), 'hair', lambda t: h(0, 1 - t)); cloth(((TW / 2 - .02, -TD / 2), (TW / 2 - .02, TD / 2)), 'hair', lambda t: h(1, t))
    for x, y in mid: tube('pole', [(x, y, 0), (x, y, 2.92)], .04, 12)
    for x, y in poles: tube('pole', [(x, y, 0), (x, y, 1.90)], .032, 12); s = 1 if y > 0 else -1; tube('rope', [(x, y, 1.88), (x, y + s * 1.7, .05)], .009, 6, light=.3); tube('wood', [(x, y + s * 1.62, .22), (x, y + s * 1.76, -.05)], .02, 8, light=.3)
with at(TX, TY):
    tent(); rug('rug_star', -2.6, .2, 2.9, 1.95, 90); rug('rug_star', 2.6, .2, 2.9, 1.95, 90); seat(-2.7, 1.7, 180, 4.2, ('red', 'blue')); seat(2.7, 1.7, 180, 4.2, ('red', 'blue')); table(-2.6, .35, 0, .4); table(2.6, .35, 40, .4)
    for x in (-4.1, -1.37, 1.37, 4.1): lantern(x, -.2, 2.28, 1.1, light=34); tube('rope', [(x, -.2, 2.70), (x, -.2, 2.95)], .004, 5, light=.2)
# strings of bulbs on poles
P = [(-7.4, -4.6), (-7.9, 2.2), (-5.6, 6.7), (5.6, 6.7), (7.9, 2.2), (7.4, -4.6)]
for x, y in (P[0], P[1], P[4], P[5]): tube('pole', [(x, y, 0), (x, y, 3.35)], .045, 12); cushion('stone', x, y, -.03, .34, .34, .16, .07, .01, 4)
for a, b in zip(P, P[1:]):
    za, zb = (3.3 if a in (P[0], P[1], P[4], P[5]) else 1.98), (3.3 if b in (P[0], P[1], P[4], P[5]) else 1.98); L = math.dist(a, b)
    if a == P[2]: continue
    f = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, za + (zb - za) * t - .42 * 4 * t * (1 - t)); tube('iron', [f(i / 24) for i in range(25)], .005, 5, light=.2); n = int(L / .62)
    for i in range(1, n): x, y, z = f(i / n); cyl('iron', x, y, z - .035, .010, .035, 8, b=.002, light=.2); lathe('emit_bulb', x, y, [(.006, 0), (.021, .018), (.024, .034), (.012, .056), (.008, .060)][::1], 10, z - .095); i % 2 and glow((x, y, z - .12), 5, WARM, .03)

# ---- grill and table with food
with at(-6.6, -.6, 0, 74):
    a = [pi + i / 14 * pi for i in range(15)]; [tube('iron', [(sx * .62, sy * .28, 0), (sx * .52, sy * .18, .72)], .016, 8) for sx in (-1, 1) for sy in (-1, 1)]
    rings('iron', [[(x, .27 * math.cos(t) * (1 if i else 1), .92 + .27 * math.sin(t)) for i, t in enumerate(a)] + [(x, .255 * math.cos(t), .92 + .255 * math.sin(t)) for t in a[::-1]] for x in np.linspace(-.7, .7, 5)])
    for i in range(70): cushion('emit_ember' if R.random() < .6 else 'char', R.uniform(-.64, .64), R.uniform(-.19, .19), .77 + R.uniform(0, .03), .06, .05, .04, .015, .004, 2, light=.3)
    for i in range(22): tube('iron', [(-.66 + i * .063, -.27, .925), (-.66 + i * .063, .27, .925)], .004, 6, light=.4)
    for i in range(8):
        x = -.55 + i * .16; tube('iron', [(x, -.42, .955), (x, .24, .945)], .0035, 6, light=.4)
        for j in range(6): cushion('meat' if j % 3 else 'green', x, -.16 + j * .066, .93, .04, .045, .034, .014, .003, 3, light=.7)
    glow((0, 0, 1.0), 40, (1., .30, .08), .2)
with at(-7.6, 1.4, 0, 80):
    box('wood', 0, 0, .72, 2.2, .75, .04, r=.008); box('red', 0, 0, .765, .8, .78, .006, r=.002); [box('wood', sx * 1.0, sy * .3, 0, .06, .06, .72, r=.006) for sx in (-1, 1) for sy in (-1, 1)]
    for i, x in enumerate((-.8, -.4, 0, .42, .82)): lathe('brass', x, 0, [(.12, 0), (.14, .01), (.165, .10), (.17, .105), (.10, .15), (.02, .19), (.02, .21), (.028, .225), (0, .235)], 36, .77); lathe('china', x, -.26, [(.04, 0), (.085, .02), (.10, .05), (.095, .05), (.05, .015), (0, .015)], 28, .77)
    lantern(-1.0, .2, .765, .9, light=20); lantern(1.0, .2, .765, .9, light=20)

# ---- animals
def beast(kind, x, y, turn, m='fur', cloth=True, scale=1.):
    b = A.camel(kind, 1.5 if not DRAFT else 2.2); S = lambda V: np.column_stack([V[:, 2], V[:, 0], V[:, 1]]) * .01 * scale
    with at(x, y, ground(x, y) - .01, turn):
        for k, q in dict(body=m, eyes='eye', rug='red', pad='ochre', halter='hair').items():
            if k in ('rug', 'pad') and not cloth: continue
            o = points(k, S(b[k][0]), b[k][1], q, light=.9 if k == 'body' else .7)
            if len(b[k][1]) > 9000: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = 9000 / len(b[k][1]) * (1.7 if k == 'body' else .4); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        if cloth:
            top = (2.04 if kind is A.STAND else 1.10) * scale
            for s in (-1, 1): tube('wood', path([(-.02 + s * .23, -.17, top - .20), (-.02 + s * .19, 0, top + .06), (-.02 + s * .23, .17, top - .20)], .06), .018, 10)
            tube('wood', [(-.21, 0, top + .05), (.17, 0, top + .05)], .014, 10)
            for s in (-1, 1):
                for i in range(12): px = -.42 + i * .068; zz = (1.22 if kind is A.STAND else .29) * scale; tube(('ochre', 'red', 'cream')[i % 3], [(px, s * .315, zz), (px, s * .325, zz - .10)], [.010, .014], 6, light=.3)
beast(A.KNEEL, 7.6, -.4, 158); beast(A.KNEEL, 8.3, 3.1, 196, 'fur_white', True, 1.03); beast(A.STAND, 10.6, .8, 215, 'fur', False, 1.04)
with at(-4.7, -4.9, 0, 60):
    lathe('wood', 0, 0, [(.17, 0), (.175, .015), (.05, .05), (.022, .09), (.020, .95), (.035, 1.0), (.09, 1.04), (.10, 1.08)], 28); lathe('green', 0, 0, [(.102, 0), (.108, .02), (.10, .05), (0, .052)], 32, 1.07); f = A.falcon(.35 if not DRAFT else .6)
    for k, m in dict(body='feather', hood='hood', plume='cream').items(): v, t = f[k]; points(k, np.column_stack([v[:, 2], v[:, 0], v[:, 1]]) * .0115 + [0, 0, 1.118], t, m, light=1.6)
    tube('hood', [(.02, .03, 1.13), (.10, .05, 1.0), (.06, .0, .72), (.0, .03, .9)], .003, 6)

# ---- people of the camp
i = 0
def who(x, y, turn, pose, seed):
    global i; person(i, x, y, 0, turn, pose, guest(seed)); i += 1
for s in (-1, 1):
    for k, (dx, p) in enumerate(((-.62, 'floor'), (.1, 'floortalk'), (.72, 'floor'))): t = math.radians(68 * -s + 90); who(s * 4.5 + dx * math.cos(math.radians(-s * 68)), -1.42 + dx * math.sin(math.radians(-s * 68)), math.degrees(t), p, 201 + k * 9 + s * 31)
    t = 180 - s * 42; e = math.radians(t)
    for k, (dx, p) in enumerate(((-.7, 'cup' if s < 0 else 'floor'), (.35, 'floortalk'))): who(s * 3.32 + dx * math.cos(e), 3.70 + dx * math.sin(e), t + 90, p, 251 + k * 13 + s * 17)
who(-1.02, -2.62, -62, 'pour', 312); who(-7.25, -.45, -16, 'listen', 331); who(-5.15, -5.35, 40, 'stand', 9 + 340); who(6.35, .55, -20, 'stand', 352); who(-2.3, 10.75, -90, 'floor', 361); who(-3.3, 10.75, -80, 'floortalk', 372); who(2.9, 10.75, -95, 'floor', 383)
cam('a', (2.6, -7.6, 1.75), (-.35, -1.2, .95), 46); cam('b', (.35, -2.35, 1.0), (-.55, -4.3, .82), 34); cam('c', (-.75, -5.05, 1.05), (.75, -3.6, .78), 36)
finish('camp', box=(-30, -30, 0, 30, 30, 26), mark=(0, -4.62, .13, 90), range=2.4, exposure=1.15, bloom=.75, env=1.0, key=dict(dir=[0, .8, .42], color=[1., .50, .20], power=2.2), light=('night',), probe=(0, -1.6, 1.4), world=(.0045, .0066, .0145))
