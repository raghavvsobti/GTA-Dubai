"""Cabin for the cars of cars_kit.py: dashboard with vents and two screens, console, seats with bolsters, door cards, liner and belts. All sizes in metres, driver on the left (-z)."""
from cars_kit import *

BLACK = st(0x141416, .62); SOFT = st(0x1b1b1d, .7); PIANO = st(0x070708, .1); MET = st(0xb4b7ba, .28, 1.); CARPET = st(0x101011, 1.); GREY = st(0x8d8a84, .9); BELT = st(0x18181a, .85); LEDW = st(0xe8ecf0, .3)


def pad(L, W, T, bolster=.04, flutes=0, taper=0., wings=.55, n=(12, 17), lift=lambda t: 0.):
    """Upholstered cushion: L along x, W along z, top looks up. The sides rise as bolsters, the middle may have flutes."""
    a, b = n; P, F = [], []
    for i in range(a + 1):
        t = i / a; w = W * (1 - taper * t * t) / 2; et = max(0., 1 - abs(2 * t - 1) ** 9) ** .4
        for j in range(b + 1):
            c = -1 + 2 * j / b; c = math.copysign(abs(c) ** .85, c); ec = max(0., 1 - abs(c) ** 7) ** .42; k = max(0., (abs(c) - wings) / (1 - wings)); h = T * (.45 + .55 * et * ec) + bolster * math.sin(min(1., k * 1.25) * math.pi / 2) ** 1.5 * et * (.35 + .65 * ec) + lift(t)
            if flutes and abs(c) < wings and .08 < t < .94: h -= .007 * abs(math.cos(math.pi * flutes * t)) ** 14
            P.append((t * L, h, c * w))
    r = b + 1; F = [(i * r + j, i * r + j + 1, (i + 1) * r + j + 1, (i + 1) * r + j) for i in range(a) for j in range(b)]; edge = [j for j in range(b)] + [i * r + b for i in range(a)] + [a * r + j for j in range(b, 0, -1)] + [i * r for i in range(a, 0, -1)]; o = len(P); m = len(edge)
    P += [(P[e][0] * .98 + L * .01, P[e][1] - T * .45 - lift(P[e][0] / L), P[e][2] * .97) for e in edge]; F += [(edge[j], edge[(j + 1) % m], o + (j + 1) % m, o + j) for j in range(m)]; f = facet(P, F, 62); return f if f.N[:, 1].sum() > 0 else f.flip()


def form(o, d, f, L, W, wid, front, rear, bol, flutes=(0, 0, 0), n=(15, 18, 8), sag=lambda t: 0., bc=.80, end=8):
    """One upholstered body: `o` foot, `d` along, `f` the side one sits on. Widths and depths are curves over 0..1. Gives the seat side and the shell behind it."""
    o, d, f = A(o, float), unit(A(d, float)), unit(A(f, float)); A_, B_ = [], []; a, m, r = n; k, t0, t1 = flutes
    for i in range(a + 1):
        t = .5 - .5 * math.cos(math.pi * i / a) * .35 + (i / a - .5) * .65; t = min(1., max(0., t)); e = max(0., 1 - abs(2 * t - 1) ** end) ** .5; w = W / 2 * wid(t) * (.90 + .10 * e); q = o + d * (L * t) + f * sag(t); sec = lambda c: max(0., 1 - abs(c) ** 5) ** .5; F, R = [], []
        for j in range(m + 1):
            c = math.sin(math.pi / 2 * (-1 + 2 * j / m)) * .5 + (-1 + 2 * j / m) * .5; h = front(t) * e * sec(c) + bol(t) * e * math.exp(-((abs(c) - bc) / .15) ** 2) * sec(c) ** .5
            if k and abs(c) < .56 and t0 < t < t1: h -= .006 * abs(math.cos(math.pi * k * (t - t0) / (t1 - t0))) ** 10
            F.append(q + f * h + A([0, 0, c * w]))
        for j in range(r + 1): c = -math.cos(math.pi * j / r); R.append(q - f * rear(t) * e * sec(c) + A([0, 0, c * w]))
        A_.append(F); B_.append(R)
    mid = lambda M: M if (M.N @ f).sum() > 0 else M.flip(); x, y = loft(A_, closed=False, caps=(False, False), deg=70), loft(B_, closed=False, caps=(False, False), deg=70); y = y if (y.N @ f).sum() < 0 else y.flip(); return mid(x), y


def seat(C, x, y, z, leather, second, w=.53, back=.64, lean=20, q=0, node='cabin'):
    """Front seat with its hip point at x, y, z."""
    n = (17, 18, 8) if q == 0 else (6, 8, 4); H = A([x, y, z]); ad = lambda ms, *s: [C.add(node, m, c) for m, c in zip(ms, s)]; a = math.radians(90 + lean); d = A([math.cos(a), math.sin(a), 0]); f = A([math.sin(a), -math.cos(a), 0]); b = math.radians(8); g = A([math.cos(b), math.sin(b), 0]); u = A([-math.sin(b), math.cos(b), 0])
    ad(form(H + A([-.09, -.115, 0]), g, u, .53, w, cur((0, .90), (.3, 1.0), (.8, .98), (1, .90)), cur((0, .045), (.5, .040), (.85, .045), (1, .030)), cur((0, .07), (1, .06)), cur((0, .02), (.3, .050), (.75, .045), (1, .012)), (4, .15, .86), n), leather, second)
    ad(form(H + A([-.055, -.075, 0]) - f * .0, d, f, back, w, cur((0, .84), (.18, .97), (.45, 1.0), (.68, .94), (.86, .76), (1, .60)), cur((0, .040), (.25, .055), (.6, .040), (1, .035)), cur((0, .05), (.5, .058), (1, .035)), cur((0, .015), (.2, .060), (.5, .066), (.72, .030), (.9, .004), (1, 0)), (5, .14, .78), n), leather, second)
    h = H + A([-.055, -.075, 0]) + d * (back + .015); ad(form(h, A([math.cos(a - .12), math.sin(a - .12), 0]), f, .185, .275, cur((0, .80), (.4, 1.0), (.8, .96), (1, .82)), cur((0, .040), (.5, .052), (1, .035)), cur((0, .035), (1, .032)), lambda t: 0., n=(9, 12, 6) if q == 0 else (4, 6, 3), end=5), leather, second)
    for s in (-.055, .055): C.add(node, tube([h - d * .06 + A([0, 0, s]), h + d * .03 + A([0, 0, s])], .006, 6), MET)
    C.add(node, rbox(.44, .10, w * .86, .02, (x + .16, y - .20, z)), BLACK)
    for s in (-1, 1): C.add(node, rbox(.40, .070, .026, .012, (x + .13, y - .150, z + s * w * .475)), BLACK); C.add(node, rbox(.50, .03, .04, .006, (x + .14, y - .265, z + s * .18), n=1), BLACK)


def bench(C, x, y, w, leather, second, back=.60, lean=22, q=0, node='cabin', parts=3, heads=True):
    """Rear bench: two shaped places, a narrow one between them, head restraints."""
    H = A([x, y, 0]); a = math.radians(90 + lean); d = A([math.cos(a), math.sin(a), 0]); f = A([math.sin(a), -math.cos(a), 0]); b = math.radians(8); g = A([math.cos(b), math.sin(b), 0]); u = A([-math.sin(b), math.cos(b), 0]); ad = lambda ms, *s: [C.add(node, m, c) for m, c in zip(ms, s)]; n = (12, 12, 3) if q == 0 else (5, 6, 2); ws = w * .40; one = lambda t: 1.
    for z, k in ((-w * .30, ws), (0, w * .20), (w * .30, ws)):
        B = (lambda t: .018) if z else (lambda t: 0.); Z = A([0, 0, z]); ad(form(H + Z + A([-.09, -.115, 0]), g, u, .52, k, one, lambda t: .050, lambda t: .07, B, (4, .15, .86) if z else (0, 0, 0), n, end=12), leather, second); ad(form(H + Z + A([-.055, -.075, 0]), d, f, back, k, one, lambda t: .045, lambda t: .05, B, (5, .14, .86) if z else (0, 0, 0), n, end=14), leather, second)
        if heads and (z or parts == 3): h = H + Z + A([-.055, -.075, 0]) + d * (back + .012); s = 1. if z else .8; ad(form(h, d, f, .15 * s, .25 * s, cur((0, .82), (.4, 1.0), (1, .85)), lambda t: .042, lambda t: .032, lambda t: 0., n=(6, 10, 4) if q == 0 else (3, 5, 2), end=5), leather, second)
    C.add(node, rbox(.50, .26, w, .02, (x + .14, y - .24, 0)), BLACK)


def stitch(C, path, up, col=st(0xb9a98c, .7), node='cabin', step=.0085, l=.0055):
    """Row of thread along a line."""
    P = A(path, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; at = lambda t: A([np.interp(t, L, P[:, i]) for i in range(3)]); up = unit(A(up, float)); Q, N, F = [], [], []
    for t in np.arange(0, L[-1] - l, step):
        a, b = at(t), at(t + l); s = np.cross(unit(b - a), up) * .0008; o = len(Q); Q += [a - s + up * .0006, b - s + up * .0006, b + s + up * .0006, a + s + up * .0006]; N += [up] * 4; F += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    C.add(node, Mesh(Q, N, F).fix(), col)


def vent(C, x, y, z, r, tilt=0, node='cabin'):
    """Round vent: a turned ring, five slats with a lever before a dark disc that lies just in front of the panel behind it."""
    m = [(lathe([(r + .012, .012), (r + .011, -.004), (r + .004, -.008), (r, -.002), (r - .002, .006)], 28, see=(-9, 0, 0)), MET), (lathe([(r, .001), (0, .001)], 20, see=(-9, 0, 0)), CARPET), (lathe([(.007, -.004), (.006, -.009), (0, -.010)], 10, see=(-9, 0, 0)), MET)] # looks along -x
    m += [(rbox(.006, .0045, 2 * math.sqrt(max(1e-6, r * r - h * h)) * .97, .001, (-.002, h, 0), n=1), PIANO) for h in (i * r * .36 for i in (-2, -1, 0, 1, 2))]
    for g, s in m: C.add(node, g.rot(2, tilt).move((x, y, z)), s)


def cabin(C, k, q=0):
    """k: dash (x of the edge that faces the driver), top (height of the dash), screen (foot of the windscreen), w (half width inside at the waist), floor, eye, seats (x of the front and rear hips), hip, leather, second, z of the seats."""
    if q > 1: return lite(C, k, q)
    ad = lambda m, s: C.add('cabin', m, s); dx, dt, w, fl, zs = k['dash'], k['top'], k['w'], k['floor'], k.get('zs', .40); L1, L2 = k['leather'], k['second']; W = k['screen']
    # dashboard: one section swept over the width, slightly bowed
    bow = lambda z: -.05 * (z / w) ** 2 * 1.; prof = [(W, dt - .03), (W - .05, dt - .002), (dx + .09, dt + .006), (dx + .03, dt + .004), (dx + .008, dt - .004), (dx, dt - .018), (dx + .006, dt - .036), (dx + .03, dt - .05)]; low = [(dx + .03, dt - .05), (dx + .028, dt - .055), (dx + .034, dt - .135), (dx + .03, dt - .14)]; knee = [(dx + .03, dt - .14), (dx + .012, dt - .15), (dx + .008, dt - .17), (dx + .05, dt - .30), (dx + .10, dt - .42), (dx + .20, dt - .46)]
    zz = np.linspace(-w, w, 25 if q == 0 else 9)
    for p, s in ((prof, L2), (low, k.get('band', k.get('trim', PIANO))), (knee, BLACK)): m = loft([[(x + (bow(z) if x < W - .02 else 0), y - .012 * (z / w) ** 4, z) for x, y in p] for z in zz], closed=False, deg=50); m = m if (m.N[:, 0].sum() < 0) else m.flip(); ad(m, s)
    if q == 0:
        for o in (.014, .020): stitch(C, [(dx + o + bow(z), dt + .0025 - .012 * (z / w) ** 4 - (.004 if o < .016 else .0015), z) for z in zz], (-.3, .95, 0))
        ad(sweep([(dx + .024 + bow(z), dt - .052, z) for z in zz], [(-.002, -.003), (.002, -.003), (.002, .003), (-.002, .003)], (0, 1, 0)), MET); ad(sweep([(dx + .029 + bow(z), dt - .138, z) for z in zz], [(-.002, -.003), (.002, -.003), (.002, .003), (-.002, .003)], (0, 1, 0)), MET)
        # slot for the air on the windscreen, small speakers in the corners, glove box
        ad(rbox(.034, .005, 1.5 * w, .002, (W - .085, dt + .001, 0), n=1), BLACK); [ad(rbox(.0035, .0035, 1.46 * w, .001, (W - .085 + i * .009, dt + .0045, 0), n=1), PIANO) for i in (-1, 0, 1)]
        for z in (-w + .13, w - .13): ad(lathe([(.040, -.010), (.040, .002), (.037, .0032), (.035, .001), (0, .0015)], 28, axis=1, at=(W - .17, dt - .003, z), see=(W - .17, 9, z)), PIANO)
        ad(rbox(.014, .125, w - .27, .010, (dx + .024, dt - .235, (w + .17) / 2 + .01), n=2).rot(2, 18, (dx + .024, dt - .235, 0)), SOFT); ad(rbox(.010, .012, .09, .004, (dx + .008, dt - .195, (w + .17) / 2 + .01), n=1), MET)
    # vents
    for z in (-w + .10, w - .10): vent(C, dx + .022 + bow(z), dt - .095, z, .034)
    if k.get('vents', 'round') == 'round':
        for z in (-.055, .055): vent(C, dx + .026, dt - .095, z, .030)
    else: ad(rbox(.02, .05, .30, .006, (dx + .026, dt - .095, 0)), PIANO); [ad(rbox(.012, .004, .27, .001, (dx + .014, dt - .095 + i * .012, 0), n=1), MET if i == 0 else BLACK) for i in (-1, 0, 1)]
    # one glass panel with both screens, a brow behind it
    ey = k.get('eye'); low = bool(ey) and (ey[1] - dt - .140) / (dx + .064 - ey[0]) < .115; b_, c0, c1, h, sy = (.125, -.130, .120, .095, dt + .045) if low else (.150, -.150, .165, .118, dt + .070); s0, s1 = -zs - b_, c1 + .005; sx = dx + .055; # low cars get flat screens, else they hide the road
    tl = 9; T = lambda m: m.rot(2, -tl, (sx, sy, 0)); ad(T(rbox(.022, h + .022, s1 - s0 + .03, .008, (sx + .013, sy, (s0 + s1) / 2))), PIANO); P, U = [], []; I = []
    for i, (a, b, u0) in enumerate(((s0, -zs + b_, 0.), (c0, c1, .5))):
        g = T(Mesh([(sx, sy - h / 2, a), (sx, sy - h / 2, b), (sx, sy + h / 2, b), (sx, sy + h / 2, a)], [(-1, 0, 0)] * 4, [(0, 1, 2), (0, 2, 3)]).fix()); P += list(g.P); U += [(u0 + .002, 0), (u0 + .498, 0), (u0 + .498, 1), (u0 + .002, 1)]; I += [tuple(v + i * 4 for v in f) for f in g.F]; n_ = g.N[0]
    C.quads['screens'] = (P, [n_] * len(P), U, I)
    # console with lever pad, cups and arm rest
    ad(loft([[(x, fl + (y - fl) * f, z * wd) for z, f in ((-1, 0), (-1, .86), (-.9, .97), (-.7, 1), (.7, 1), (.9, .97), (1, .86), (1, 0))] for x, y, wd in ((dx + .06, dt - .20, .125), (dx - .02, dt - .235, .125), (dx - .16, dt - .33, .120), (dx - .34, dt - .37, .115), (dx - .60, dt - .37, .115))], closed=False, deg=40).fix(), BLACK)
    ad(rbox(.44, .008, .19, .003, (dx - .31, dt - .362, 0), n=1).rot(2, -3, (dx - .31, dt - .36, 0)), k.get('trim', PIANO)); [ad(lathe([(.036, .004), (.033, .006), (.031, 0), (.031, -.04), (0, -.04)], 20, axis=1, at=(dx - .43, dt - .362, z), see=(dx - .43, 9, z)), MET if i == 0 else BLACK) for i, z in enumerate((-.042, .042))]; ad(rbox(.075, .020, .05, .008, (dx - .24, dt - .352, 0)), MET); ad(rbox(.30, .07, .20, .025, (dx - .70, dt - .335, 0), n=3), L1)
    for i in range(6): ad(rbox(.012, .010, .034, .003, (dx + .004, dt - .165, -.11 + i * .044), n=1), MET)
    # seats and belts
    for z in (-zs, zs): seat(C, k['seats'][0], k['hip'], z, L1, L2, q=q)
    bench(C, k['seats'][1], k.get('rearhip', k['hip'] + .02), 2 * w - .10, L1, L2, q=q, back=k.get('rearback', .60), heads='rearback' not in k)
    for s in (-1, 1): # belt from the pillar over the backrest to the buckle
        x = k['seats'][0]; ad(sweep([(x - .30, k['hip'] + .72, s * (w - .035)), (x - .27, k['hip'] + .45, s * (w - .045)), (x - .24, k['hip'] + .02, s * (w - .05))], [(-.024, 0), (.024, 0), (.024, .0015), (-.024, .0015)], (0, 0, -s)), BELT); ad(rbox(.03, .10, .02, .006, (x - .12, k['hip'] - .06, s * (zs - .30))), BLACK)
    # floor, foot well, pedals
    ad(rbox(k['floor_x'][0] - k['floor_x'][1], .04, 2 * w + .10, .01, ((k['floor_x'][0] + k['floor_x'][1]) / 2, fl - .02, 0), n=1), CARPET); ad(rbox(.03, dt - fl + .05, 2 * w + .06, .01, (k['floor_x'][0], (dt + fl) / 2 - .03, 0), n=1), CARPET)
    for z, h_ in ((-zs + .13, .10), (-zs + .02, .055)): ad(rbox(.012, h_, .05 if h_ > .06 else .09, .004, (dx + .20, fl + .16, z)).rot(2, 25, (dx + .2, fl + .16, z)), MET)
    # mirror housing, visors
    mx, my = k['mirror']; ad(rbox(.030, .070, .235, .014, (mx + .017, my, 0), n=3), PIANO); ad(tube([(mx + .03, my + .01, 0), (mx + .07, my + .055, 0)], .011, 8), BLACK); C.moves['mirrorCentre'] = (mx, my, 0)
    for z in (-zs, zs): ad(rbox(.15, .016, .36, .007, k['visor'][:2] + (z,), n=2).rot(2, k['visor'][2], k['visor'][:2] + (z,)), k['liner'])
    ad(rbox(.10, .03, .16, .012, (mx - .05, k['visor'][1] + .012, 0)), k['liner'])


q_of = lambda C: C.q


def card(C, sh, f, x0, x1, y0, y1, off, k, both=True):
    """Door card on the inside of a side sheet: f(x, y) gives the domain, arm rest, pull, pocket and speaker go on top."""
    if q_of(C) > 2: return
    g = mapped(soft([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], .03), f); m = Cut(sh, g, -off).mesh.flip(); C.sym('cabin', m, BLACK); ins = lambda x, y, d=0.: (lambda p: p[0] - p[1] * (off + d))(sh.at(*f(x, y)))
    if q_of(C) > 1: return
    xm = (x0 + x1) / 2; l = abs(x1 - x0)
    C.sym('cabin', sweep([ins(x, y1 - .012, .004) for x in np.linspace(x0 + .02, x1 - .02, 7)], rrect(.05, .03, .013, 3), (0, 1, 0), deg=60), k['second']); up = mapped(soft([(x0 + .06, y1 - .20), (x1 - .06, y1 - .20), (x1 - .06, y1 - .06), (x0 + .06, y1 - .06)], .03), f); C.sym('cabin', Cut(sh, up, -off - .006).mesh.flip(), k['leather'])
    z = ins(xm, y1 - .25)[2]; C.sym('cabin', rbox(l * .62, .055, .085, .022, (xm + .02, y1 - .245, z - .035), n=3), k['leather']); C.sym('cabin', rbox(l * .60, .012, .012, .004, (xm + .02, y1 - .21, z - .060)), MET); C.sym('cabin', rbox(.09, .022, .014, .006, (x0 + l * .72, y1 - .10, z - .008)), MET); C.sym('cabin', rbox(l * .56, .11, .045, .016, (xm, y0 + .10, z - .015)), k['second'])
    C.sym('cabin', lathe([(.075, 0), (.072, -.004), (0, -.004)], 24, axis=2, at=(x0 + l * .80, y0 + .13, z - .002), see=(0, 0, -9)), k.get('spk', MET))


def lite(C, k, q):
    """Cabin of traffic: dashboard, wheel, seats and bench, floor. Nothing at all from the middle level on, the panes are dark there."""
    if q > 2: return
    ad = lambda m, s: C.add('cabin', m, s); dx, dt, w, fl, zs, h = k['dash'], k['top'], k['w'], k['floor'], k.get('zs', .40), k['hip']; bl = lambda l, hh, ww, at, a=0.: rbox(l, hh, ww, .02, at).rot(2, a, at)
    ad(bl(k['screen'] - dx, .30, 2 * w, ((k['screen'] + dx) / 2, dt - .15, 0)), k['second']); ad(bl(.02, .13, .75, (dx + .06, dt + .06, -.16)), PIANO); ad(bl(k['floor_x'][0] - k['floor_x'][1], .04, 2 * w, (sum(k['floor_x']) / 2, fl, 0)), CARPET); ad(bl(.75, .28, .22, (dx - .30, dt - .50, 0)), BLACK)
    n = (4, 6, 2); L = k['leather']
    for x, z, ww in ((k['seats'][0], -zs, .53), (k['seats'][0], zs, .53), (k['seats'][1], 0, 2 * w - .12)):
        a = math.radians(111); d = A([math.cos(a), math.sin(a), 0]); f = A([math.sin(a), -math.cos(a), 0]); H = A([x, h, z]); one = lambda t: 1.; b = lambda t: .04 if ww < 1 else 0.
        for m, s in zip(form(H + A([-.055, -.075, 0]), d, f, .63, ww, cur((0, .9), (.4, 1.), (.8, .84), (1, .62)) if ww < 1 else one, lambda t: .045, lambda t: .05, b, n=n), (L, k['second'])): ad(m, s)
        ad(form(H + A([-.09, -.115, 0]), (1, .14, 0), (-.14, 1, 0), .53, ww, one, lambda t: .05, lambda t: .06, b, n=n)[0], L)
        for zz in ((0,) if ww < 1 else (-ww * .3, ww * .3)): ad(bl(.09, .17, .26, tuple(H + A([-.055, -.075, zz]) + d * .74), 18), L)
    ad(lathe([(.17, -.012), (.195, 0), (.17, .012)], 26, at=(0, 0, 0)).rot(2, 24).move((dx - .20, dt - .09, -zs)), BLACK)


def lining(C, G, us, header, ap, roof, xs, liner, q=0):
    """Lining above the waist. us: domain values up the pillar, header: value of the edge above the panes, ap(u): place of the front pillar in the domain, roof(x): height and half width of the headliner, xs: its front and rear."""
    if q > 1: return
    n = 14 if q == 0 else 5; end = G.v[-1]; bar = lambda w, h: rrect(w, h, min(w, h) * .42, 3); add = lambda m: C.sym('cabin', m, liner)
    add(strip(G, [(header, v) for v in np.linspace(0, ap(header), n)], -.040, bar(.085, .040), deg=60)); add(strip(G, [(header, v) for v in np.linspace(ap(header), end, n * 3 // 2)], -.044, bar(.080, .040), deg=60))
    g = [G.at(u, ap(u) - .022) for u in np.linspace(us[0], us[1], 7)]; line = [p_ - n_ * .036 for p_, n_ in g]; line = [line[0] + unit(line[0] - line[1]) * .085] + line; add(sweep(line, bar(.096, .036), [g[0][1]] + [n_ for _, n_ in g], deg=60)) # reaches the black edge of the windscreen, its foot stands in the dashboard
    R = A([G.at(us[1], v)[0] for v in np.linspace(0, end, 160)]); h = len(R) // 2; f = lambda z, L, g: float(np.interp(abs(z), L[:, 2], L[:, 0])) + g; first = R[:int(np.argmax(R[:h, 0] + R[:h, 2])) + 1]; last = R[h + int(np.argmax(R[h:, 2] - R[h:, 0])):][::-1] # front and rear edge of the opening, seen from above
    def spot(k, t):
        x = xs[0] + (xs[1] - xs[0]) * k; y, w = roof(x); z = t * w; a, b = min(xs[0], f(z, first, -.030)), max(xs[1], f(z, last, .030)); return (a + (b - a) * k, y + .022 * (1 - abs(t) ** 4), z)
    rows = [[spot(k, t) for t in np.linspace(-1, 1, 13 if q == 0 else 5)] for k in np.linspace(0, 1, 9 if q == 0 else 4)]; m = loft(rows, closed=False, deg=70); C.add('cabin', m if m.N[:, 1].sum() < 0 else m.flip(), liner)
