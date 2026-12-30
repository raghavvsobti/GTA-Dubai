"""Mercedes-Benz G 63, W463 of 2018: a box with flat glass, outside hinges and wide arches. Sizes: 4873 x 1984 x 1966 mm, wheelbase 2890 mm (docs/VEHICLES.md)."""
from cars_kit import *
import cars_cabin as cc

PAINT = st(0xffffff, .3); BLK = st(0x0c0d0e, .32); GLOSS = st(0x08090a, .12); RUB = st(0x131415, .8); PLAS = st(0x1a1b1d, .62); DARK = st(0x050506, .95); CHROME = st(0xd4d7da, .12, 1.); SATIN = st(0xa4a8ab, .34, .9)
SCREEN = st(0x1c2523, .04, 0, .20); TINT = st(0x12181a, .04, 0, .46); DARKT = st(0x07090a, .04, 0, .86); REART = st(0x0a0d0e, .04, 0, .66); COVER = st(0xeef3f5, .03, 0, .045); REDC = st(0xb01218, .04, 0, .34); LED = st(0xf4f7fa, .2); REDL = st(0xc01014, .2); AMB = st(0xe08a28, .25); CLR = st(0xe9ecee, .2); BOWL = st(0x202326, .28, .7)
XF, XR, WR, R = 1.702, -1.188, .402, .468
dA, dB, dC = .93, -.02, -1.10 # door cuts: front edge, middle pillar, rear edge
Y0, Y1 = 1.236, 1.828 # waist and gutter
half = lambda g: g.intersection(rect(0, 0, 3, 3))


def build(q=0):
    C = Car('gclass', q); sy, ad = C.sym, C.add; fine = q == 0
    # lower body: one sheet around the car, from the middle of the nose to the middle of the tail
    bp = Prof((.05, .465), (.006, .50, .012), (0, 1.226, .02), (.17, 1.238)); e = lambda u: bp(u)[0]
    B = Sheet(bp.us(.12, 5 if fine else 2), [Line(0, lambda u: 2.268 - e(u), 0, 0, 4), Line(lambda u: .885 - e(u), lambda u: 2.258 - e(u), lambda u: max(.012, .05 - e(u)), 0, 22, 6), Line(lambda u: .885 - e(u), lambda u: -2.07 + e(u), lambda u: max(.012, .06 - e(u)), 0, 5, 6), Line(0, lambda u: -2.08 + e(u))], lambda u, z, x: (x, bp(u)[1], z), q).out((0, 0, 1))
    memo = {}
    def yf(y):
        k = round(y, 5)
        if k not in memo: memo[k] = bp.at(1, y, bp.key[2] if y > .52 else 0, bp.key[3])
        return memo[k]
    vF, vR, UT = B.row(1, .5), B.row(2, .5), bp.len; side = lambda x, y: (yf(y), B.find(yf(y), 0, x, vF, vR)); front = lambda z, y: (yf(y), B.find(yf(y), 2, z, 0, vF)); rear = lambda z, y: (yf(y), B.find(yf(y), 2, z, vR))
    aF, aR = (mapped(arch(cx, WR, R + .004, 2.5, foot=.47), lambda x, y: side(x, max(.47, y)), .04) for cx in (XF, XR)); aF, aR = (g.union(rect(-.1, g.bounds[1], .05, g.bounds[3])) for g in (aF, aR))
    ub = bp.at(0, .043, bp.key[4]); V = lambda x: side(x, 1.)[1]; keep = lambda u, v: u < ub - .006
    # wings with the face around the head lamps
    lamp = mapped(ring(.725, 1.012, .118, 40 if fine else 16), front, 1); zg = front(.505, 1.)[1]
    C.panel(B, Polygon([(yf(.60), V(dA)), (yf(.60), zg), (UT, zg), (UT, V(dA))]).difference(aF).difference(lamp), PAINT)
    door = lambda a, b: soft([(yf(.575), V(b)), (yf(.575), V(a)), (ub + .002, V(a), 0), (ub + .002, V(b), 0)], .03)
    C.panel(B, door(dB, dA), PAINT, only=keep); C.panel(B, door(dC, dB).difference(aR.buffer(.022)), PAINT, only=keep)
    vt, mid = rear(.645, 1.)[1], B.v[-1]; tl = mapped(soft([(.675, .80), (.835, .80), (.835, .935), (.675, .935)], .012), rear, .05); R4 = lambda a, b, y=.60: Polygon([(yf(y), a), (yf(y), b), (ub + .002, b), (ub + .002, a)])
    C.panel(B, R4(V(dC), vt).difference(aR).difference(tl), PAINT, only=keep); C.panel(B, R4(vt, mid + 1), PAINT, only=lambda u, v: keep(u, v) and v < mid - .005)
    # sill, and the dark shell that closes every gap
    C.panel(B, Polygon([(0, V(1.4)), (0, V(-.9)), (yf(.572), V(-.9)), (yf(.572), V(1.4))]).difference(aF).difference(aR), BLK, 'trim')
    gz, g0, g1 = .455, .835, 1.168; path = soft([(-gz + .03, g0), (gz - .03, g0), (gz, g1 - .05), (gz - .035, g1), (-gz + .035, g1), (-gz, g1 - .05)], .035); op = mapped(half(path), front)
    if q < 3: sy('trim', Cut(B, rect(yf(.58), 0, ub + .01, mid).difference(shapely.union_all([aF.buffer(.012), aR.buffer(.012), lamp.buffer(.004), tl.buffer(.004), op.buffer(.01)])), -.0185 if q < 2 else -.012).mesh, DARK)

    # upper body: screen, pillars, side frames and tail in one sheet
    t = lambda y: (y - Y0) / (Y1 - Y0); sx = lambda y: .985 - .40 * t(y); sz = lambda y: .843 - .066 * t(y) + .024 * t(y) * (1 - t(y)); n = 6 if fine else 3
    G = Sheet([Y0 + (Y1 - Y0) * i / n for i in range(n + 1)], [Line(0, lambda y: sx(y) + .035, 0, .012, 6), Line(lambda y: sz(y) - .012, lambda y: sx(y) - .012, .032, 0, 18, 6), Line(lambda y: sz(y) - .006, lambda y: -2.052 + .03 * t(y), .075, 0, 5, 7), Line(0, lambda y: -2.06 + .03 * t(y))], lambda y, z, x: (x, y, z), q).out((0, 0, 1))
    gF, gR, gm = G.row(1, .5), G.row(2, .5), G.v[-1]; gs = lambda x, y: (y, G.find(y, 0, x, gF, gR)); gf = lambda z, y: (y, G.find(y, 2, z, 0, gF)); gr = lambda z, y: (y, G.find(y, 2, z, gR)); al = lambda y, d=0.: sx(y) - .05 + d # line of the front door along the pillar
    wF = mapped(soft([(al(1.285, -.075), 1.285), (dB + .058, 1.285), (dB + .058, 1.772), (al(1.772, -.075), 1.772)], .022), gs); wR = mapped(soft([(dB - .068, 1.285), (dC + .055, 1.285), (dC + .055, 1.772), (dB - .068, 1.772)], .022), gs); wQ = mapped(soft([(dC - .075, 1.285), (-1.925, 1.285), (-1.925, 1.772), (dC - .075, 1.772)], .035), gs)
    wW = mapped(half(soft([(-.755, 1.292), (.755, 1.292), (.690, 1.795), (-.690, 1.795)], .02)), gf); wB = mapped(half(soft([(-.60, 1.31), (.60, 1.31), (.585, 1.765), (-.585, 1.765)], .05)), gr); wins = (wF, wR, wQ, wW, wB); wg = lambda w: w.union(rect(w.bounds[0], -1, w.bounds[2], .01)) if w is wW else w.union(rect(w.bounds[0], gm - .01, w.bounds[2], gm + 1)) if w is wB else w
    y1 = Y1 - .02; P4 = lambda a, b, top=y1: Polygon([(Y0, a(Y0)), (Y0, b(Y0)), (top, b(top)), (top, a(top))]); s_ = lambda x: (lambda y: gs(x, y)[1]); ap = lambda y: gs(al(y), y)[1]; tz = lambda y: gr(.645, y)[1]; k2 = lambda y, v: y > Y0 + .006
    C.panel(G, P4(ap, s_(dB)).difference(wF), PAINT, only=k2); C.panel(G, P4(s_(dB), s_(dC)).difference(wR), PAINT, only=k2); C.panel(G, P4(s_(dC), tz).difference(wQ), PAINT, only=k2); C.panel(G, P4(tz, lambda y: gm + 1).difference(wg(wB)), PAINT, only=lambda y, v: k2(y, v) and v < gm - .005)
    C.panel(G, Polygon([(1.27, -1), (1.27, 0), (Y0, .3), (Y0, ap(Y0)), (y1, ap(y1)), (y1, tz(y1)), (y1, gm + 1), (Y1, gm + 1), (Y1, -1)]).difference(wg(wW)), PAINT, only=lambda y, v: k2(y, v) and .005 < v < gm - .005 and y < Y1 - .006)
    if fine: C.front_door = dict(B=B, G=G, low=door(dB, dA), high=P4(lambda y: gs(al(y, -.018), y)[1], s_(dB)).intersection(rect(Y0, -9, 1.800, 99)), belt=Y0 + .004, handle=(dB + .11, 1.095, .921), seat=(.10, .93, .40))
    if q < 2: sy('trim', Cut(G, rect(Y0, 0, Y1, gm).difference(shapely.union_all([w.buffer(.012) for w in wins])), -.0175).mesh, DARK)
    if q < 4: # rubber between the doors and the frames of the windows
        rows = [[p + A([0, -.075, 0]) - n * .010, p + A([0, -.006, 0]) + n * .003, p + A([0, .008, 0]) - n * .007] for p, n in (G.at(Y0 + .001, v) for v in np.linspace(gs(.93, Y0)[1], gm, (40, 24, 12, 6)[q]))]; f = loft(rows, closed=False, deg=30); sy('trim', f if f.N[:, 2].sum() > 0 else f.flip(), RUB)
    # panes with a black border, held by rubber
    for w, tint, bw in ((wF, TINT, .012), (wR, DARKT, .012), (wQ, DARKT, .02), (wW, SCREEN, .026), (wB, DARKT, .03)):
        sy('glass', Cut(G, w.buffer(.004), -.0085).mesh, tint)
        if q < 2: sy('trim', Cut(G, w.buffer(.004).difference(wg(w).buffer(-bw)), -.0075).mesh, GLOSS)
        if fine: sy('trim', seal(G, w, .0045, -.0055, half=w in (wW, wB)), RUB)

    # roof with a gutter on both sides and pressed ribs
    rp = Prof((.612, 1.830), (.562, 1.900, .09), (.34, 1.938, .5), (-.7, 1.957, 3.), (-1.95, 1.938, .07), (-2.03, 1.832)); H = lambda u: max(.001, rp(u)[1] - 1.829); ce = lambda u, r=.09: r * (1 - math.sqrt(max(0, 1 - (max(0, r - min(.612 - rp(u)[0], rp(u)[0] + 2.03)) / r) ** 2))) # corners seen from above
    T = Sheet(rp.us(.22, 7 if fine else 2), [Line(0, H, 0, 0, 4), Line(lambda u: .668 - ce(u), lambda u: H(u) * .92, lambda u: .085, 0, 1, 7), Line(lambda u: .752 - ce(u), 0)], lambda u, z, h: (rp(u)[0], 1.829 + h, z), q).out((0, 1, 0)); C.panel(T, rect(0, 0, rp.len, T.v[-1]), PAINT, gap=0, edge=0, only=lambda u, v: v > .01)
    if fine:
        for z in (0, .18, .36):
            P = [T.at(rp.at(0, x), z)[0] for x in np.linspace(-.35, -1.82, 9)]; m = sweep(P, [(-.02, -.004), (-.013, .0035), (0, .0045), (.013, .0035), (.02, -.004)], (0, 1, 0), deg=50, scale=lambda w: min(1, .25 + 6 * min(w, 1 - w))); (sy if z else ad)('paint', m, PAINT)
    gut = [G.at(Y1 - .001, gs(x, Y1 - .001)[1])[0] for x in np.linspace(.53, -1.97, 9)]
    sy('paint', sweep(gut, [(-.004, -.014), (.022, -.014), (.026, -.01), (.026, .012), (.022, .014), (.020, .012), (.019, -.004), (-.004, -.004)], (0, 1, 0), deg=30), PAINT); sy('trim', sweep([p + A([0, -.002, .009]) for p in gut], [(-.010, 0), (.010, 0), (.010, .002), (-.010, .002)], (0, 1, 0)), RUB)

    # bonnet with its raised field, cowl
    hp = Prof((2.262, 1.185), (2.258, 1.274, .032), (1.55, 1.300, 3.), (.975, 1.306)); h = lambda u: hp(u)[1]; k = lambda u: min(1., max(0., (h(u) - 1.185) / .09)); hw = lambda u: .728 + .012 * (2.26 - hp(u)[0]) / 1.3
    O = Sheet(hp.us(.16, 6 if fine else 2), [Line(0, h, 0, .001, 3), Line(.375, h, .10, 0, 1, 5), Line(.43, lambda u: h(u) - .017 * k(u), .10, 0, 2, 5), Line(hw, lambda u: h(u) - .021 * k(u), .026, 0, 1, 6), Line(lambda u: hw(u) + .008, lambda u: min(h(u) - .004, 1.2275))], lambda u, z, y: (hp(u)[0], y, z), q).out((0, 1, 0))
    C.panel(O, rect(.012, -1, hp.at(0, 1.02), O.v[-1]), PAINT, gap=0, only=lambda u, v: v > .01); sy('trim', rbox(.10, .03, .80, .01, (.995, 1.268, .40)), PLAS)
    if fine:
        for i in range(7): sy('trim', rbox(.006, .012, .60, .002, (.965 + i * .011, 1.283, .38), n=1), BLK)

    # face with the grille between the lamps
    C.panel(B, Polygon([(yf(.62), -1), (yf(.62), zg), (yf(1.215), zg), (yf(1.215), -1)]).difference(op.union(rect(op.bounds[0], -1, op.bounds[2], .01))), PAINT, only=lambda u, v: v > .01)
    ad('trim', sweep([(2.268, y, z) for z, y in dense(path, .12).exterior.coords[:-1]], [(-.016, -.004), (-.016, .010), (-.012, .017), (-.004, .021), (.006, .019), (.013, .012), (.014, -.03)], (1, 0, 0), closed=True, deg=40), CHROME); ad('trim', slab(path.buffer(.01).simplify((0, .002, .01, .03, .05)[q]), lambda z, y, d: (2.185 + d, y, z), .004, 0), DARK)
    for i in range(15) if q < 3 else ():
        z = -.413 + i * .059; a = LineString([(z, 0), (z, 2)]).intersection(path).bounds; ad('trim', sweep([(2.262 + .012 * math.sin(math.pi * j / 6), a[1] + (a[3] - a[1]) * j / 6, z) for j in range(7)], [(-.0065, -.03), (-.0075, -.004), (-.004, .004), (.004, .004), (.0075, -.004), (.0065, -.03)], (1, 0, 0), deg=40), CHROME)
    ad('trim', lathe([(0, .022), (.036, .022), (.040, .018), (.040, -.03)], 32, at=(2.262, 1.0, 0), see=(9, 1, 0)), SATIN)

    # head lamps: bezel, bowl, three square lenses, ring of light, clear dome
    if q > 1: sy('trim', Cut(B, lamp.buffer(.004), -.003).mesh, GLOSS); sy('head', Cut(B, mapped(ring(.725, 1.012, .098, 12).difference(ring(.725, 1.012, .082, 12)) if q < 3 else ring(.725, 1.012, .090, 6), front, 1), .001).mesh, LED); [sy('head', Cut(B, mapped(rect(.725 + dz - .022, 1.012 + dy - .017, .725 + dz + .022, 1.012 + dy + .017), front, 1), .001).mesh, LED) for dz, dy in ((-.031, .014), (.031, .014), (0, -.036))] if q < 3 else 0
    cz, cy, x0 = .725, 1.012, 2.262; eye = (9., cy, cz); L = lambda p, k=40, **w: lathe(p, k if fine else 14, at=(x0, cy, cz), see=eye, **w)
    if q < 2:
        sy('trim', L([(.119, -.012), (.121, .008), (.117, .015), (.111, .013), (.107, .004), (.106, -.02)]), GLOSS); sy('trim', L([(.107, -.012), (.100, -.05), (.04, -.075), (0, -.078)], 32), BOWL); sy('trim', L([(.1075, -.006), (.105, -.001), (.1025, -.006)]), CHROME); sy('head', L([(.101, -.016), (.0985, -.006), (.093, -.004), (.088, -.007), (.086, -.018)]), LED)
        for dz, dy, w, hh in ((-.031, .014, .054, .044), (.031, .014, .054, .044), (0, -.036, .085, .030)): sy('trim', rbox(.05, hh + .012, w + .010, .006, (x0 - .045, cy + dy, cz + dz)), GLOSS); sy('head', rbox(.018, hh - .006, w - .008, .007, (x0 - .018, cy + dy, cz + dz)), LED); sy('trim', rbox(.012, hh + .004, w + .003, .005, (x0 - .025, cy + dy, cz + dz)), CHROME)
        sy('right', L([(.0835, -.020), (.080, -.012), (.076, -.020)], 20, a0=200, a1=340), AMB); sy('glass', L([(.106, .003), (.098, .016), (.075, .026), (.04, .032), (0, .034)], 28), COVER)
    # tail lamps
    zt, yt, xt = .755, .8675, -2.078; q < 4 and sy('trim', rbox(.05, .148, .172, .012, (xt + .022, yt, zt)), GLOSS); sy('tail', rbox(.012, .042, .148, .004, (xt - .004, yt + .043, zt)), REDL); sy('brake', rbox(.012, .026, .148, .004, (xt - .004, yt + .005, zt)), REDL); sy('right', rbox(.012, .02, .148, .004, (xt - .004, yt - .022, zt)), AMB); q < 4 and sy('reverse', rbox(.012, .02, .148, .004, (xt - .004, yt - .046, zt)), CLR); (sy('glass', rbox(.016, .136, .160, .008, (xt - .008, yt, zt)), REDC) if q < 2 else 0)
    ad('brake', rbox(.012, .014, .30, .004, (-2.045, 1.80, 0)), REDL); ad('trim', rbox(.02, .024, .33, .006, (-2.037, 1.80, 0)), GLOSS)

    # bumpers
    def bumper(ps, lines, sg, cx, cuts=()):
        S = Sheet(ps.us(.07, 4 if fine else 2), lines(lambda u: ps(u)[0]), lambda u, z, x: (x, ps(u)[1], z), q).out((sg, 0, 0)); u = lambda y: ps.at(1, y, ps.key[2], ps.key[-3]); fr = lambda z, y: (u(y), S.find(u(y), 2, z)); r = R + .002; edge = []
        for i in range(ne := (33, 17, 9, 6, 4)[q]): w = ps.len * i / (ne - 1); y = ps(w)[1]; edge.append((w, S.find(w, 0, cx + sg * r * max(0, 1 - max(0, (y - WR) / r) ** 2.5) ** .4)))
        g = Polygon(edge + [(ps.len, -1), (0, -1)]); C.panel(S, g.difference(shapely.union_all([mapped(c, fr) for c in cuts])) if cuts else g, PAINT, gap=0, only=lambda u_, v: v > .01); return S, fr
    fb = Prof((.10, .425), (.012, .45, .02), (0, .60, .4), (.004, .772, .022), (.12, .790)); si = soft([(.55, .505), (.88, .505), (.90, .70), (.60, .70)], .02); ci = half(soft([(-.42, .485), (.42, .485), (.45, .585), (-.45, .585)], .02))
    BS, fr = bumper(fb, lambda e: [Line(0, lambda u: 2.4365 - e(u), 0, 0, 6), Line(lambda u: .66 - e(u) * .4, lambda u: 2.428 - e(u), .22, 0, 3, 7), Line(lambda u: .972 - e(u), lambda u: 2.31 - e(u) * .5, .11, 0, 4, 7), Line(lambda u: .986 - e(u), 1.95)], 1, XF, (si, ci))
    for g, m in ((si, 3), (ci, 2)): # openings with depth and bars
        sy('trim', Cut(BS, mapped(g, fr).buffer(.012), -.055).mesh, DARK); b = g.bounds
        for i in range(m if q < 4 else 0): y = b[1] + (b[3] - b[1]) * (i + .5) / m; a = LineString([(-1, y), (2, y)]).intersection(g.buffer(.006)).bounds; P = [BS.at(*fr(z, y)) for z in np.linspace(max(0, a[0]), a[2], 8)]; sy('trim', sweep([p - n * .022 for p, n in P], [(-.006, -.03), (-.007, 0), (-.003, .008), (.003, .008), (.007, 0), (.006, -.03)], [n for p, n in P], deg=40), SATIN if g is si else BLK)
    sy('trim', sweep([BS.at(fb.key[1] + .01, v)[0] + A([0, -.012, 0]) for v in np.linspace(0, BS.find(fb.key[1], 0, 2.18), 16)], [(-.012, -.010), (.02, -.010), (.02, .006), (-.012, .006)], (0, 1, 0), deg=30), SATIN); ad('trim', rbox(.03, .128, .54, .006, (2.428, .672, 0)), BLK)
    bumper(Prof((.10, .475), (.01, .50, .018), (0, .735, .022), (.12, .752)), lambda e: [Line(0, lambda u: -2.182 + e(u), 0, 0, 5), Line(lambda u: .955 - e(u), lambda u: -2.165 + e(u), .075, 0, 5, 7), Line(lambda u: .986 - e(u), -1.45)], -1, XR)
    ad('trim', rbox(.02, .128, .54, .006, (-2.178, .552, -.52)), BLK); sy('trim', rbox(.012, .040, .11, .004, (-2.178, .60, .80)), st(0x7a0709, .15)); C.plates((2.4445, .672, 1), (-2.1895, .552, -1, -.52)) # beside the wheel cover, on the left

    # arch covers, liners, sills with running board, side pipes
    for cx in (XF, XR):
        rows = []; a0, a1 = (-.06, math.pi + .30) if cx == XF else (-.30, math.pi + .02); m = (34, 20, 12, 8, 5)[q]
        for i in range(m + 1):
            a = a0 + (a1 - a0) * i / m; c, s = math.cos(a), math.sin(a); k_ = (abs(c) ** 2.5 + abs(s) ** 2.5) ** -.4; pt = lambda g, z: (cx + c * (R * k_ + g), WR + s * (R * k_ + g), z); rows.append([pt(0, .80), pt(0, .980), pt(.0015, .9855), pt(.006, .988), pt(.046, .986), pt(.056, .982), pt(.062, .973), pt(.083, .888), pt(.084, .872)])
            if q > 1: rows[-1] = [rows[-1][j] for j in ((0, 3, 4, 6, 7), (0, 3, 5, 7), (0, 3, 7))[q - 2]]
        f = loft(rows, closed=False, deg=26 if q < 2 else 45); sy('paint', f if f.N[:, 2].sum() > 0 else f.flip(), PAINT); sy('trim', lathe([(.05, .50)] + [(R + .012, z) for z in (.50, .70, .86)], 24 if fine else 10, axis=2, at=(cx, WR, 0), a0=-12, a1=192, see=(cx, WR, .7)), DARK)
    sy('trim', rbox(1.86, .05, .15, .014, (.255, .425, .895)), BLK); sy('trim', rbox(1.80, .008, .125, .003, (.255, .4535, .897), n=1), SATIN)
    if fine:
        for i in range(5): sy('trim', rbox(1.74, .006, .010, .002, (.255, .459, .847 + i * .025), n=1), RUB)
    for dx in (0, .088) if q < 4 else (): sy('trim', outward(lathe([(.031, .80), (.0315, .965), (.034, .968), (.036, .962), (.036, .80)], 20 if fine else 10, axis=2, at=(-.565 - dx, .432, 0)), (-.565 - dx, .432, .5)), CHROME); sy('trim', lathe([(.031, .93), (0, .93)], 14, axis=2, at=(-.565 - dx, .432, 0), see=(0, .4, 9)), DARK)
    ad('trim', rbox(4.2, .06, 1.5, .02, (.02, .40, 0), n=1), DARK)

    # protective strip, cut at the doors
    for a, b in ((2.14, dA + .004), (dA - .004, dB + .004), (dB - .004, dC + .004), (dC - .004, -2.0)): sy('trim', rbox(a - b, .058, .022, .007, ((a + b) / 2, 1.0, .892)), BLK); q < 4 and sy('trim', rbox(a - b - .012, .016, .006, .0025, ((a + b) / 2, 1.0, .9035), n=1), SATIN)
    # handles with push button, hinges, indicator pods
    for x in (dB + .11, dC + .11) if q < 3 else ():
        for d in (.075, -.075): sy('trim', rbox(.032, .036, .03, .010, (x + d, 1.095, .899)), BLK)
        sy('paint', rbox(.185, .030, .018, .008, (x, 1.095, .921), n=3), PAINT); sy('trim', lathe([(0, .914), (.0125, .914), (.0145, .911), (.0145, .884)], 18, axis=2, at=(x - .108 + .24, 1.095, 0), see=(x, 1.1, 9)), CHROME)
    for x in (dA, dB) if q < 3 else ():
        for y in (.72, 1.135): sy('paint', rbox(.064, .062, .012, .005, (x - .034, y, .889)), PAINT); sy('paint', outward(lathe([(0, -.036), (.0095, -.036), (.0105, -.033), (.0105, .033), (.0095, .036), (0, .036)], 12, axis=1, at=(x, y, .8965)), (x, y, .8965)), PAINT)
    sy('trim', rbox(.118, .010, .062, .005, (1.985, 1.240, .800)), BLK); sy('right', loft([[(1.985 + l * .78, max(1.244, 1.250 + y_ * .76), .800 + z_ * .78) for z_, y_ in rrect(w_, h_, min(w_, h_) * .42, 4)] for l, w_, h_ in (((-.065, .046, .040), (.063, .046, .036)) if q == 4 else ((-.067, .020, .012), (-.065, .046, .034), (-.055, .062, .056), (.030, .064, .062), (.057, .058, .050), (.066, .044, .030), (.068, .018, .010)))], deg=60), AMB)

    # mirrors
    mz, my, mx = 1.030, 1.325, .735; sy('paint', loft([[(mx + dx, my + y_ * s, mz + z_ * s) for z_, y_ in rrect(.215, .165, .045, 5)] for dx, s in ((-.055, .97), (-.050, 1.0), (0, 1.0), (.035, .93), (.058, .80), (.074, .56), (.080, .2))], caps=(False, True), deg=50), PAINT); sy('trim', slab(Polygon(rrect(.205, .155, .042, 5)), lambda z, y, d: (mx - .048 - d, my + y, mz + z), .003, .002), BLK)
    sy('trim', sweep([(mx + .012, my - .083, mz + .02), (mx + .022, my - .095, mz - .08), (mx + .018, 1.246, .86)], [(-.028, -.012), (.028, -.012), (.03, 0), (.024, .012), (-.024, .012), (-.03, 0)], (0, 1, 0)), BLK); sy('right', sweep([(mx + float(np.interp(abs(z) / .1075, (0, .80, .93, 1.), (.079, .071, .052, .020))) + .0015, my - .014, mz + z) for z in np.linspace(-.02, .100, 3 if q > 1 else 9)], rbar(.007, .009, .003, 2), (0, 1, 0), deg=60), AMB); C.moves = {'mirrorLeft': (mx - .0525, my, -mz), 'mirrorRight': (mx - .0525, my, mz)}

    # spare wheel cover on the rear door, its hinges, rear wiper, aerial
    sc = (-2.17, 1.055, -.02); k = 56 if fine else 20; ad('trim', outward(lathe([(.345, .085), (.372, .075), (.378, .06), (.378, -.215), (.372, -.232), (.355, -.242)], k, at=sc), sc), CHROME); ad('paint', lathe([(.356, -.240), (.350, -.2465), (.335, -.250), (.20, -.262), (0, -.2665)], k, at=sc, see=(-9, 1, 0)), PAINT); ad('trim', rbox(.12, .30, .30, .03, (-2.11, 1.06, -.02)), BLK)
    C.end = -2.20; C.far = [('trim', outward(lathe([(.372, .06), (.378, -.225)], 8, at=sc), sc), CHROME), ('paint', lathe([(.378, -.225), (0, -.262)], 8, at=sc, see=(-9, 1, 0)), PAINT)]
    for y in (1.14, .98) if q < 3 else (): ad('paint', rbox(.012, .06, .10, .005, (-2.084, y, .60)), PAINT); ad('paint', outward(lathe([(0, -.04), (.011, -.04), (.011, .04), (0, .04)], 12, axis=1, at=(-2.09, y, .652)), (-2.09, y, .652)), PAINT)
    ad('trim', rbox(.03, .034, .17, .012, (-2.098, 1.20, -.50)), BLK); ad('trim', tube([(-2.062, 1.32, .10), (-2.066, 1.335, -.18), (-2.062, 1.345, -.36)], .006, 6), BLK); ad('trim', lathe([(0, -.03), (.022, -.028), (.026, 0)], 16, at=(-2.06, 1.318, .10), see=(-9, 1.3, .1)), BLK)
    ad('paint', loft([[(-1.70 + a, 1.945 + y_, w_ * z_) for z_, y_ in ((-1, 0), (-.7, h_), (0, h_ * 1.6 + .004), (.7, h_), (1, 0))] for a, h_, w_ in ((.09, .001, .02), (.04, .008, .032), (-.03, .014, .026), (-.075, .006, .010))], deg=60), PAINT)

    # cabin
    LE = st(0x6e2620, .55); K = dict(dash=.70, top=1.225, screen=.965, w=.775, floor=.60, floor_x=(.98, -2.0), eye=(.16, 1.55, -.4), seats=(.10, -.70), hip=.93, leather=LE, second=st(0x1a1a1c, .6), mirror=(.50, 1.70), visor=(.47, 1.80, -10), liner=st(0x8b8781, .9)); cc.cabin(C, K, q)
    C.sym('cabin', Cut(G, rect(Y0, 0, Y1, gm).difference(shapely.union_all([wg(w).buffer(-.004) for w in wins])), -.040).mesh.flip(), st(0x2a2a2c, .8)); cc.lining(C, G, (Y0 + .02, 1.795), 1.803, lambda y: gs(sx(y) - .035, y)[1], lambda x: (1.797, .725), (.53, -1.97), K['liner'], q)
    cc.card(C, B, side, dB + .04, dA - .07, .62, 1.222, .075, K); cc.card(C, B, side, dC + .14, dB - .05, .62, 1.222, .075, K); C.sym('cabin', Cut(B, mapped(rect(-1.98, .95, dC, 1.222), side), -.06).mesh.flip(), BLK)
    C.wheels = [(XF, WR, WR), (XR, WR, WR)]; C.extras = {'eye': [.16, 1.55, -.4], 'bonnetCam': [1.33, 1.58, 0], 'bumperCam': [2.4865, .62, 0]}; return C


if __name__ == '__main__':
    import sys
    a = sys.argv[1:]; C = build(); print(C.tris(), sum(C.tris().values())); C.write(a[0] + '/gclass', a[1] + '/gclass')
