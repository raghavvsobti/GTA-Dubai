"""Things that stand in many rooms, built with rooms_kit.py. Each function places its thing around (0, 0, 0) of the current at()."""
from rooms_kit import *

R0 = np.random.default_rng(5)


def basics():
    """Materials that nearly every room needs."""
    mat('steel', 0xd2d3d2, .27, 1.); mat('chrome', 0xe4e6e8, .10, 1.); mat('dark', 0x1b1d20, .42, set='plastic', bump=.8); mat('white_plastic', 0xe9e9e6, .42, set='plastic', bump=.7); mat('grey_plastic', 0x8f9496, .46, set='plastic', bump=.8); mat('rubber', 0x232425, .82); mat('glass_dark', 0x050709, .05, alpha=.96); mat('emit_led', 0x47e08a, power=1.6); mat('paper', 0xf4f2ec, .85); mat('black_metal', 0x202326, .38, .6)


def monitor(screen, w=.53, h=.31, tilt=0, stand=True, frame='dark', back='dark'):
    """Desk monitor, picture towards -y. Its foot stands at z = 0."""
    z = .13 if stand else 0
    if stand: slab(frame, round_rect(0, .06, .22, .17, .03), 0, .008, .003); box(frame, 0, .10, .006, .045, .016, z + h * .6, .006)
    with at(0, 0, z, tilt=(tilt, 'X')):
        slab_v(frame, w, h, .018, .006); box(back, 0, .032, h * .22, w * .55, .03, h * .56, .012); card(screen, [(-w / 2 + .006, -.0098, .012), (w / 2 - .006, -.0098, .012), (w / 2 - .006, -.0098, h - .006), (-w / 2 + .006, -.0098, h - .006)])


def slab_v(m, w, h, t, r=.006, corner=.008, z=0, **k):
    """Upright plate with round corners, thin along y, standing on z."""
    with at(0, t / 2, z, tilt=(90, 'X')): return slab(m, round_rect(0, h / 2, w, h, corner), 0, t, min(r, t * .45), **k)


def keyboard(w=.40, d=.125, m='dark', key='dark'):
    slab(m, round_rect(0, 0, w, d, .012), 0, .012, .004)
    with gang():
      for r in range(5):
        for i in range(14):
            if r == 0 and 3 < i < 10: continue
            cell(); box(key, -w / 2 + .021 + i * (w - .04) / 13.2, -d / 2 + .02 + r * .0215, .011, .0165, .0170, .0055, .0022, 1)
    box(key, -w * .02, -d / 2 + .02, .011, .155, .0165, .0055, .0022, 1)


def mouse(m='dark'): cushion(m, 0, 0, 0, .058, .10, .032, .016, .004, 5)


def leaf(m, p, yaw, pitch, L, W, droop=.6, fold=.18, n=7, tip=1.6):
    """One blade: rises with pitch (degrees), bends down by droop."""
    a, t = math.radians(yaw), math.radians(pitch); q = np.array([0., 0., 0.]); out = []; pts = [(q.copy(), t)]
    for i in range(n): t -= droop / n * (1 + i / n); q = q + np.array([math.cos(t), 0, math.sin(t)]) * L / n; pts.append((q.copy(), t))
    for i, (q, t) in enumerate(pts):
        u = i / n; w = W / 2 * max(.03, math.sin(pi * min(1, u ** .75 * .97 + .02)) ** (1 / tip) if u < 1 else .02); up = np.array([-math.sin(t), 0, math.cos(t)]); row = []
        for s in (-1, -.5, 0, .5, 1): c = q + up * (abs(s) * fold * w + .004 * math.sin(u * 21 + s * 3) * abs(s)) + np.array([0, s * w, 0]); row.append((p[0] + c[0] * math.cos(a) - c[1] * math.sin(a), p[1] + c[0] * math.sin(a) + c[1] * math.cos(a), p[2] + c[2]))
        out.append(row)
    R = np.array(out, F); b = 5; fs = [(i * b + j, (i + 1) * b + j, (i + 1) * b + j + 1, i * b + j + 1) for i in range(n) for j in range(b - 1)]; me = bpy.data.meshes.new('leaf'); me.from_pydata(R.reshape(-1, 3).tolist(), [], fs); me.update(); uv = []
    for f in fs:
        for v in f: uv.append(((v % b) / (b - 1) * W, (v // b) / n * L))
    return _leaf_add(me, m, uv)


def _leaf_add(me, m, uv):
    import rooms_kit as K
    return K._add(me, m, light=.5, uv=uv)


def pot(m, r=.2, h=.42, soil='soil', style='cone'):
    lathe(m, 0, 0, [(r * .66, 0), (r * .70, .004), (r * .98, h - .02), (r, h - .006), (r - .004, h), (r - .018, h), (r - .024, h - .008), (r - .028, h - .05)] if style == 'cone' else [(r - .01, 0), (r, .01), (r, h - .008), (r - .006, h), (r - .02, h), (r - .026, h - .01), (r - .028, h - .05)], 48); lathe(soil, 0, 0, [(r - .03, h - .06), (r * .5, h - .045), (0, h - .04)], 24)


def plant(kind='fig', h=1.7, potm='pot', seed=1, r=.2):
    """fig = rubber plant on stems, palm = long arching leaves, snake = upright blades."""
    g = np.random.default_rng(seed); ph = .42 * r / .2; pot(potm, r, ph)
    if kind == 'fig':
        for s in range(3):
            a = s * 2.1 + g.random(); top = h * (1 - .16 * s) - ph; bend = .10 + .06 * s; P = [(math.cos(a) * (.03 + bend * (i / 9) ** 1.6), math.sin(a) * (.03 + bend * (i / 9) ** 1.6), ph - .05 + (top + .05) * i / 9) for i in range(10)]; tube('stem', P, [.012 - .0007 * i for i in range(10)], 8); n = int(15 * top / 1.2)
            for i in range(n):
                u = .30 + .70 * i / (n - 1); k = u * 9; j = min(8, int(k)); q = np.array(P[j]) * (1 - k + j) + np.array(P[j + 1]) * (k - j); L = .25 * (1.05 - .45 * u) * (.85 + .3 * g.random()); yaw = i * 137.5 + g.random() * 25; leaf('leaf', q, yaw, 12 + 50 * u ** 2 + g.random() * 14, L * 1.15, L * .52, .5 + .5 * g.random(), .12)
    elif kind == 'palm':
        for i in range(17):
            u = i / 16; yaw = i * 137.5 + g.random() * 20; e = 84 - 40 * u + g.random() * 8; L = (h - ph) * (1.12 - .25 * u) * (.9 + .2 * g.random()); a, t = math.radians(yaw), math.radians(e); stem = L * .42; q = [(math.cos(a) * math.cos(t) * stem * k / 5, math.sin(a) * math.cos(t) * stem * k / 5, ph - .05 + math.sin(t) * stem * k / 5) for k in range(6)]; tube('stem', q, [.009, .008, .007, .006, .0055, .005], 6); leaf('leaf', q[-1], yaw, e - 6, L * .62, .15 + .05 * g.random(), .9 + .5 * g.random(), .22, 9)
    else:
        for i in range(16): yaw = i * 137.5; a = math.radians(yaw); d = .03 + r * .5 * (i / 16); leaf('leaf', (math.cos(a) * d, math.sin(a) * d, ph - .06), yaw, 86 - 10 * i / 16, (h - ph) * (.6 + .4 * g.random()), .06, .15, .35, 8, 2.6)


def green():
    mat('leaf', 0x2f5a30, .36, two=True); mat('stem', 0x5b4a33, .8); mat('soil', 0x33271d, .95)


def downlight(m, x, y, z, L=14, r=.045, ring='white_plastic'):
    """Small round lamp in the ceiling, with a real spot below it."""
    lathe(ring, x, y, [(r, -.002), (r + .008, -.006), (r + .016, -.005), (r + .018, 0)], 28, z); a = np.arange(20) / 20 * 2 * pi; me = bpy.data.meshes.new('d'); me.from_pydata([(x + r * math.cos(t), y - r * math.sin(t), z - .0015) for t in a], [], [tuple(range(20))]); me.update(); import rooms_kit as K; K._add(me, m, uv=[(0, 0)] * 20); area((x, y, z - .01), (r * 1.7, r * 1.7), L * 2.2, lin_of(m))


def door(w=.95, h=2.15, leafm='oak', frame='steel', window=False, handle='chrome', t=.05):
    """Closed door in a frame, seen from -y. The wall is at y = 0."""
    f = .05
    for x in (-w / 2 - f / 2, w / 2 + f / 2): box(frame, x, .01, 0, f, .11, h + f, .004)
    box(frame, 0, .01, h, w + 2 * f, .11, f, .004); box('dark', 0, .03, .0, w, .02, .008, .001)
    box(leafm, 0, .035, .008, w - .006, t, h - .012, .003, grain='z')
    if window: box('black_metal', w / 2 - .19, .0085, 1.0, .16, .006, .86, .002); box('glass_dark', w / 2 - .19, .0045, 1.012, .136, .004, .836, .001, 1)
    box(handle, w / 2 - .075, .008, .96, .035, .006, .18, .003); tube(handle, path([(w / 2 - .075, .008, 1.06), (w / 2 - .075, -.045, 1.06), (w / 2 - .20, -.045, 1.06)], .018), .009, 12)
    for z in (.25, 1.05, 1.9): cyl(handle, -w / 2 - .002, .004, z, .008, .10, 12)


def bin_(m='steel', r=.13, h=.42):
    lathe(m, 0, 0, [(r - .01, 0), (r, .012), (r, h - .06), (r + .003, h - .056), (r + .003, h - .05), (r, h - .046), (r, h - .03), (r - .03, h - .006), (r * .5, h), (0, h + .001)], 40); lathe('rubber', 0, 0, [(r + .004, 0), (r + .005, .02), (r, .022)], 40); box('dark', 0, -r - .02, .012, .05, .06, .012, .004)


def clock(r=.15):
    """Wall clock facing -y."""
    cyl('black_metal', 0, -.035, 0, r, .035, 48, .005, 'y'); cyl('paper', 0, -.036, 0, r - .012, .002, 48, .0005, 'y')
    for i in range(12):
        a = i * pi / 6
        with at(math.sin(a) * r * .80, -.0375, math.cos(a) * r * .80, tilt=(math.degrees(a), 'Y')): box('dark', 0, 0, -.011, .005 if i % 3 else .008, .002, .022, .0005, 1)
    for a, L, w in ((math.radians(305), r * .50, .009), (math.radians(60), r * .72, .006)):
        with at(0, -.040, 0, tilt=(math.degrees(a), 'Y')): box('dark', 0, 0, -.02, w, .002, L, .001, 1)
    cyl('dark', 0, -.043, 0, .008, .006, 16, .001, 'y')


def socket(n=1, m='white_plastic'):
    for i in range(n):
        x = (i - (n - 1) / 2) * .09; box(m, x, -.004, 0, .086, .008, .086, .003); box('grey_plastic', x, -.0085, .034, .010, .002, .004, .0005, 1); box('grey_plastic', x - .011, -.0085, .018, .009, .002, .004, .0005, 1); box('grey_plastic', x + .011, -.0085, .018, .009, .002, .004, .0005, 1); box(m, x - .02, -.009, .06, .014, .004, .016, .001, 1)


def frame(pic, w, h, m='black_metal', d=.022, border=.0, glass=True):
    """Picture on a wall, facing -y, its middle at 0."""
    f = .014
    for x in (-w / 2 - f / 2, w / 2 + f / 2): box(m, x, -d / 2, -h / 2 - f, f, d, h + 2 * f, .002)
    for z in (-h / 2 - f, h / 2): box(m, 0, -d / 2, z, w, d, f, .002)
    card(pic, [(-w / 2, -.008, -h / 2), (w / 2, -.008, -h / 2), (w / 2, -.008, h / 2), (-w / 2, -.008, h / 2)])


def panel_pic(pic, w, h, t=.006, back='white_plastic', y=0, z=0):
    """Printed board on a wall, facing -y, lower edge at z."""
    q = -t / 2 - .0006
    with at(0, y - t / 2, z): slab_v(back, w, h, t, .002, .004); card(pic, [(-w / 2 + .003, q, .003), (w / 2 - .003, q, .003), (w / 2 - .003, q, h - .003), (-w / 2 + .003, q, h - .003)])


def post(rope=None, h=.96, m='steel'):
    """Queue post. rope = (dx, dy) to the next one: a belt between both."""
    lathe(m, 0, 0, [(.165, 0), (.17, .006), (.165, .014), (.05, .024), (.032, .03), (.0315, h - .10), (.036, h - .098), (.036, h - .012), (.030, h - .002), (0, h)], 40)
    if rope:
        L = math.hypot(*rope); a = math.degrees(math.atan2(rope[1], rope[0]))
        with at(0, 0, 0, a): box('belt', L / 2, 0, h - .082, L - .066, .0025, .048, .0008, 1)


def wood_slats(m, w, h, step=.045, face=.026, depth=.022, back='slat_back', z=0):
    """Upright slats on a dark felt, facing -y, starting at x = 0."""
    box(back, w / 2, .006, z, w, .012, h, .001, 1); n = int(w / step)
    with gang():
        for i in range(n): cell(); box(m, (i + .5) * w / n, -depth / 2, z, face, depth, h, .0025, 1, grain='z')


def desk_things(seed=1):
    """Pen cup, stapler, note pad."""
    lathe('dark', 0, 0, [(.034, 0), (.036, .003), (.036, .098), (.034, .10), (.031, .098), (.030, .01), (0, .008)], 28); g = np.random.default_rng(seed)
    for i in range(5): a = i * 1.3; tube(['ink_blue', 'dark', 'ink_red'][i % 3], [(math.cos(a) * .008, math.sin(a) * .008, .012), (math.cos(a) * .026, math.sin(a) * .026, .125 + .02 * g.random())], .0042, 8)
    slab('paper', round_rect(.12, .0, .10, .14, .004), 0, .012, .001)
