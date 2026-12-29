"""Builder for wagons, crossovers, hatchbacks and, with `boot`, for sedans and coupes. A car gives its own profiles, lines, lamps and face, the builder cuts the panels, fits glass, seals, lamps and cabin. Metres, x forward, y up."""
from types import SimpleNamespace as NS
from cars_kit import *
from cars_form import *
from cars_gclass import PAINT, BLK, GLOSS, RUB, PLAS, DARK, CHROME, SATIN, TINT, DARKT, REART, SCREEN, COVER, REDC, LED, REDL, AMB, CLR, BOWL
import cars_cabin as cc
LINER = st(0x34373a, .92) # felt in the wheel arches: grey, so that the opening is a room and not a hole

ease = lambda t: (lambda t: t * t * (3 - 2 * t))(min(1., max(0., t)))
half = lambda g: g.intersection(rect(0, 0, 3, 3))
bump = lambda d, w: max(0., 1 - (d / w) ** 2) ** 2


def wide(sh, f, cx, cy, r, p, a0, a1, z0, w, fall, n, inner=.80, over=None):
    """Arch lip that grows out of the wing. It stands proud of the wing everywhere, also where the wing swells past z0, and ends in a fine step."""
    rows = []; P_ = []; O = [a0 + (a1 - a0) * i / n for i in range(n + 1)]; step = .0022
    def rad(a): c, q = math.cos(a), math.sin(a); return c, q, (abs(c) ** p + abs(q) ** p) ** (-1 / p)
    def skin(a, g): c, q, k = rad(a); x, y = cx + c * (r * k + g), cy + q * (r * k + g); z = sh.at(*f(x, y))[0][2]; return max(z, over(x, y)) if over else z
    F = np.linspace(a0, a1, 89); base = A([max(skin(a, g) for g in (.006, w * .5, w)) for a in F]); top = np.maximum(z0, base + .0035); near = A([1 - ease(min(1., max(0., z - b_ - .012) / .014)) for z, b_ in zip(top, base)])
    top = top - (top - base - .0035) * near * A([1 - ease(min(1., min(a - a0, a1 - a) / .45)) for a in F]) # a low lip runs out flush at its ends
    pad = np.pad(top, 6, mode='edge'); top = np.maximum(np.convolve(pad, np.hanning(15)[1:-1] / np.hanning(15).sum(), 'valid'), base + .0025)
    for a in O:
        c, q, k = rad(a); pt = lambda g, z: (cx + c * (r * k + g), cy + q * (r * k + g), z); zb = lambda g: skin(a, g); z1 = float(np.interp(a, F, top)); row = [pt(0, inner), pt(0, z1 - .007), pt(.0015, z1 - .002), pt(.006, z1), pt(w, z1 - .001)]
        for t in (.12, .30, .52, .76, 1.): g = w + fall * t; row.append(pt(g, max(zb(g) + step, zb(g) + (z1 - .001 - zb(g)) * (1 - ease(t)))))
        g = w + fall + .0015; row.append(pt(g, zb(g) - .004))
        rows.append(row if LEVEL[0] < 2 else [row[j] for j in ((0, 3, 4, 6, 8, 10), (0, 3, 6, 10), (0, 3, 10))[LEVEL[0] - 2]])
    m = loft(rows, closed=False, deg=40 if LEVEL[0] < 2 else 60); return m if m.N[:, 2].sum() > 0 else m.flip()


def half_(sh):
    """The same sheet with every second station, for walls that are only seen through gaps."""
    if sh.q: return sh
    i, j = (sorted({*range(0, n, 2), n - 1}) for n in sh.P.shape[:2]); return NS(us=sh.us[i], v=sh.v[j], P=sh.P[np.ix_(i, j)], N=sh.N[np.ix_(i, j)], q=0)


def side_at(sh, uv): return sh.at(*uv)[0]


def build(s, q=0):
    """s: the car. Names: see DEFAULT below."""
    s = NS(**{**DEFAULT, **s}); auto_form(s); C = Car(s.id, q); C.gap = s.__dict__.get('gap', C.gap); sy, ad = C.sym, C.add; fine = q == 0; N = lambda a, b: a if fine else b; XF, XR, WR, R, AP = s.xf, s.xr, s.wr, s.arch, s.ap; dA, dB, dC = s.doors; W = s.width; sill = s.sill
    # lower body: nose, side and tail in one sheet, each with its own upright profile
    bp = Prof(*s.side); y0 = lambda u: bp(u)[1]; eS = lambda u: bp(u)[0]; nN, nT = cur(*s.nose), cur(*s.tail); eN = lambda u: nN(y0(u)); eT = lambda u: nT(y0(u)); top = s.side[-1][1]
    ff = lambda y: ease((y - top + .49) / .42); rise = s.rise; swell = lambda x, y: s.swell * max(bump(x - XF, .72), bump(x - XR, .72)) * bump(y - top + .23, .25)
    L = s.plan; rl = total(s.relief)
    def lay_b(u, z, x):
        y = y0(u) + rise(x) * ff(y0(u)); z = z * (1 + swell(x, y0(u)) / W)
        if s.valley: y += s.valley(x, y0(u), abs(z))
        if rl is None or q > 2: return (x, y, z)
        d = rl(x, y, z); a, b = outdir(x, z, L, W) if d else (0, 0); return (x + a * d, y, z + b * d * (1 if z >= 0 else -1))
    fine_u = [bp.at(1, y) for y in s.rows] if fine and rl else []
    B = Sheet(sorted({round(float(v), 6) for v in (*bp.us(.10, N(5, 2)), *fine_u)}), [Line(0, lambda u: L['nose'][0] - eN(u), 0, 0, 5), Line(L['nose'][1], lambda u: L['nose'][2] - eN(u), .9, 0, 2, 4), Line(lambda u: W - eS(u), lambda u: L['front'][0] - eN(u), lambda u: max(.03, L['front'][1] - eS(u)), L['crown'], 26, 9), Line(lambda u: W - L.get('taper', .005) - eS(u), lambda u: L['rear'][0] + eT(u), lambda u: max(.03, L['rear'][1] - eS(u) * .5), 0, s.tailsegs[0], 7)] + ([Line(.38, lambda u: L['tail'] + L['bow'] + eT(u), .7, 0, s.tailsegs[1], 6)] if 'bow' in L else []) + [Line(0, lambda u: L['tail'] + eT(u))], lay_b, q).out((0, 0, 1))
    memo = {}
    def yu(x, y):
        k = (round(x, 2), round(y, 5))
        if k not in memo:
            v = y
            for _ in range(5): v = y - rise(x) * ff(v)
            memo[k] = bp.at(1, v, bp.key[2] if v > .47 else 0)
        return memo[k]
    xn, xt = L['front'][0], L['rear'][0]; vF, vR, UT, mid = B.row(2, .5), B.row(3, .5), bp.len, B.v[-1]; side = lambda x, y: (yu(x, y), B.find(yu(x, y), 0, x, vF, vR)); front = lambda z, y: (yu(xn + .07, y), B.find(yu(xn + .07, y), 2, z, 0, vF)); rear = lambda z, y: (yu(xt, y), B.find(yu(xt, y), 2, z, vR)); V = lambda x: side(x, .9)[1]
    aF, aR = (mapped(arch(cx, WR, R + .004, AP, foot=s.foot), lambda x, y: side(x, max(s.foot, y)), .04) for cx in (XF, XR)); aF, aR = (g.union(rect(-.1, g.bounds[1], .05, g.bounds[3])) for g in (aF, aR)); ub = bp.len - .012; keep = lambda u, v: u < ub - .006
    c = NS(C=C, B=B, q=q, fine=fine, side=side, front=front, rear=rear, yu=yu, V=V, s=s, sy=sy, ad=ad, mid=mid, N=N)
    C.c = c; C.saloon = True; one = s.boot or s.bed; C.skins = [] # panels of the lower body for the liveries
    F = c.F = lambda z, y, o=0.: (lambda p: p[0] + p[1] * o)(B.at(*front(abs(z), y))) * A([1, 1, 1 if z >= 0 else -1]); c.Rr = lambda z, y, o=0.: (lambda p: p[0] + p[1] * o)(B.at(*rear(abs(z), y))) * A([1, 1, 1 if z >= 0 else -1])
    op = mapped(half(s.grille), front) if s.grille else None; opw = op.union(rect(op.bounds[0], -1, op.bounds[2], .01)) if op and op.bounds[1] < .012 else op or Polygon(); lamp = c.lamp = mapped(s.lamp, front, .02); holes = [aF.buffer(.012), aR.buffer(.012), lamp.buffer(.004)] + ([op.buffer(.01)] if op else [])
    ylow = yu(xn, s.apron); wing = Polygon([(yu(1, sill), V(dA)), (yu(1, sill), V(XF)), (ylow, V(xn - .28)), (ylow, -1), (UT, -1), (UT, V(dA))])
    if q < 3: C.panel(B, wing.difference(aF).difference(lamp).difference(opw), PAINT, only=lambda u, v: v > .01)
    door = lambda a, b: soft([(yu(0, sill), V(b)), (yu(0, sill), V(a)), (ub + .002, V(a), 0), (ub + .002, V(b), 0)], .045)
    if q < 3: C.panel(B, door(dB, dA).difference(aF.buffer(.012)), PAINT, only=keep); s.coupe or C.panel(B, door(dC, dB).difference(aR.buffer(.012)), PAINT, only=keep)
    vt = rear(s.gate, 1.)[1]; tl = c.tl = s.taillamp(c); holes.append(tl.buffer(.004)); yr = s.apronR; q4 = Polygon([(yu(xt, yr - .02), V(dC)), (yu(xt, yr - .02), vt), (ub + .002, vt), (ub + .002, V(dC))])
    if s.coupe or s.bed: q4 = q4.union(Polygon([(yu(1, sill), V(dC)), (yu(1, sill), V(XR)), (yu(xt, yr) + .02, V(XR)), (yu(xt, yr) + .02, V(dC))])) # the wing reaches down to the sill
    ny = s.plates[1][1]; nic = s.niche if s.niche is not None else (.335, .090, .034) # half width, half height, depth of the niche round the rear plate
    nh = lambda f, k=0.: mapped(half(soft([(-nic[0], ny - nic[1] + .010), (nic[0], ny - nic[1] + .010), (nic[0] - .012, ny + nic[1] + .016), (-nic[0] + .012, ny + nic[1] + .016)], .022)), f, .06)
    n_b = nh(rear) if nic and ny > yr + .03 and not s.bed else None; lid = lambda g: g.difference(n_b.buffer(.008)) if n_b is not None else g
    if n_b is not None: n_b = n_b.union(rect(n_b.bounds[0], mid - .002, n_b.bounds[2], mid + .001))
    if q > 2: C.panel(B, rect(yu(0, sill), -1, ub + .002, mid + 1).difference(shapely.union_all([aF, aR, lamp, tl, opw])), PAINT)
    else: (C.panel(B, q4.difference(aR).difference(tl).intersection(rect(0, -9, 9, V(s.bed['x0']))), PAINT, only=keep), C.panel(B, q4.difference(aR).difference(tl).difference(rect(0, -9, 9, V(s.bed['x0']))), PAINT, only=keep)) if s.bed else C.panel(B, q4.difference(aR).difference(tl), PAINT, only=keep); C.panel(B, lid(Polygon([(yu(xt, yr), vt), (yu(xt, yr), mid + 1), (ub + .002, mid + 1), (ub + .002, vt)]).difference(tl)), PAINT, only=lambda u, v: keep(u, v) and v < mid - .005 and not (n_b is not None and n_b.buffer(.02).contains(Point(u, v))))
    if n_b is not None and q < 3: sink(c, B, n_b, nic[2], PAINT, mid=lambda u, v: v < mid - .004); holes.append(n_b.buffer(.01))
    C.panel(B, Polygon([(0, V(XF - .243)), (0, V(XR + .327)), (yu(0, sill - .004), V(XR + .327)), (yu(0, sill - .004), V(XF - .243))]).difference(aF).difference(aR), s.sillsty, 'paint' if s.sillsty is PAINT else 'trim')
    if q < 3: sy('trim', Cut(half_(B), rect(yu(0, sill + .06), 0, ub + .005, mid).difference(shapely.union_all(holes)), -.0185 if q < 2 else -.034).mesh, DARK)

    # upper body
    g = s.house; yb = lambda x: top - .002 + rise(x); yt = g['top']; sx, sz, rx = g['screen'], g['side'], g["rear"]; n = N(7, 3); dm, dw = g.get('dome', (0., 1.)); dome = lambda z: dm * (z / dw) ** 2 # how far the roof falls from its middle to its edge
    G = Sheet([i / n for i in range(n + 1)], [Line(0, lambda t: sx(t) + .045, 0, .020, 5), Line(lambda t: sz(t) - .015, lambda t: sx(t) - g.get('wrap', .085), g.get('edge', .085), g.get('belly', .004), 18, 8), Line(lambda t: sz(t) - g.get('taper', .012), rx, g.get('corner', .14), .006, N(6, 3) if dm else 4, N(12, 8) if dm else 8), Line(0, lambda t: rx(t) - .045)], lambda t, z, x: (x, yb(x) + (yt(x) - yb(x)) * t - dome(z) * t, z), q).out((0, 0, 1))
    Ts = lambda a, b: [a] + sorted([i / n for i in range(n + 1) if min(a, b) + .012 < i / n < max(a, b) - .012], reverse=a > b) + [b] # edges bend only where the sheet bends, or they would wave
    gR, gm = G.row(2, .5), G.v[-1]; al = lambda t: G.row(1, 1.) + .012; X = lambda x: (lambda t: G.find(t, 0, x, G.row(1, 0), gR)); w0, w1 = g.get('panes', (.072, .905)); lean = g['quarter']; e_ = float(G.at(w1, gR)[0][0]) + .014 # back edge of the last side pane: a straight line that stays on the side of the car
    if lean[0] + lean[1] * w1 < e_: x0_ = lean[0] + lean[1] * w0; k_ = (e_ - x0_) / (w1 - w0); lean = (x0_ - k_ * w0, k_)
    lx = lambda t: lean[0] + lean[1] * t; hq = min(w1, (dC - .080 - lean[0]) / lean[1]) if lean[1] > 1e-6 else w1
    if 'bow' in g: # the line over the panes comes down to the waist in one bow: x at the waist, x at the upper edge, power
        q0, q1, qp = g['bow']; ka, kb, kt_ = g.get('kick', (-9., -9., 1.)); lx = lambda t: max(ka + (kb - ka) * (t - w0) / (kt_ - w0) if t < kt_ else -9., q0 + (q1 - q0) * min(1., max(0., (t - w0) / (w1 - w0))) ** qp, float(G.at(t, gR)[0][0]) + .012); hq = next((t for t in np.linspace(w0, w1, 60) if lx(t) > dC - .080), w1)
    ahead = Polygon([(t, G.find(t, 0, lx(t) + .030, 0, gR)) for t in Ts(0., 1.)] + [(1., -1), (0., -1)])
    W4 = lambda a, b, r, h1=None: (lambda h: Polygon([(t, a(t)) for t in Ts(h, w0)] + [(t, b(t)) for t in Ts(w0, h)]).buffer(-r).buffer(r))(h1 or w1); wF = W4(lambda t: al(t) + g.get('apillar', .050), X(dB + .035), .016); wR = W4(X(dB - .035), X(dC + .035), .016); wR = wR if hq == w1 or s.coupe else wR.intersection(ahead).buffer(-.02).buffer(.02); wQ = W4(X(dC - .035), lambda t: G.find(t, 0, lx(t), 0, gR), g.get('round', .03) if hq == w1 or s.coupe else .014, None if s.coupe else hq)
    wW = Polygon([(.045, 0), (.045, G.row(1, 0) - .012), (.950, G.row(1, 0) - .012), (.950, 0)]).union(Polygon([(.045, -.3), (.045, .3), (.950, .3), (.950, -.3)])).buffer(-.03).buffer(.03).intersection(rect(0, 0, 1, 9)); rz = lambda z: (lambda t: G.find(t, 2, z, gR)); bw_ = g.get('back', (.20, .90, .66, .60)); wB = Polygon([(bw_[0], rz(bw_[2])(bw_[0])), (bw_[0], gm + .3), (bw_[1], gm + .3), (bw_[1], rz(bw_[3])(bw_[1]))]).buffer(-.04).buffer(.04).intersection(rect(0, 0, 1, gm)); wins = (wF, wR, wW, wB) if s.bed else (wF, wQ, wW, wB) if s.coupe else (wF, wR, wQ, wW, wB)
    wg = lambda w: w.union(rect(w.bounds[0], -1, w.bounds[2], .01)) if w is wW else w.union(rect(w.bounds[0], gm - .01, w.bounds[2], gm + 1)) if w is wB else w
    t1 = .965; P4 = lambda a, b: Polygon([(t, a(t)) for t in Ts(t1, 0)] + [(t, b(t)) for t in Ts(0, t1)]); k2 = lambda t, v: t > .008; tz = (lambda t: gm + 1) if one else rz(s.gate); pil = (GLOSS, 'trim') if s.blackpillars else (PAINT, 'paint')
    C.panel(G, P4(al, X(dB)).difference(wF), *pil, only=k2); s.coupe or C.panel(G, P4(X(dB), X(dC)).difference(wR), *pil, only=k2); s.boot and C.panel(G, P4(X(dC), X(dC - .055)).difference(wQ), GLOSS, 'trim', gap=0, only=k2); C.panel(G, P4(X(dC - .055) if s.boot else X(dC), tz).difference(Polygon() if s.bed else wQ).difference(wg(wB) if one else Polygon()), PAINT, only=(lambda t, v: k2(t, v) and v < gm - .005) if one else k2)
    if fine: C.front_door = dict(B=B, G=G, low=door(dB, dA).difference(aF.buffer(.012)), high=wF.buffer(.035).intersection(P4(lambda t: al(t) + .012, X(dB))).union(P4(lambda t: al(t) + .012, X(dB)).intersection(rect(0, -9, w0 + .05, 9))), belt=float(G.at(.004, X(dB)(.004))[0][1]), handle=side_at(B, side(dB + .14, s.handle + rise(dB + .14) * .8)), seat=(s.cabin['seats'][0], s.cabin['hip'], s.cabin.get('zs', .40)))
    if not one: C.panel(G, P4(tz, lambda t: gm + 1).difference(wg(wB)), PAINT, only=lambda t, v: k2(t, v) and v < gm - .005)
    C.panel(G, Polygon([(.012, -1), (.012, al(0)), (t1, al(1)), (t1, gm + 1), (1, gm + 1), (1, -1)]).difference(wg(wW)), PAINT, only=lambda t, v: k2(t, v) and .005 < v < gm - .005 and t < .99)
    if q < 2: sy('trim', Cut(half_(G), rect(0, 0, 1, gm).difference(shapely.union_all([w.buffer(.012) for w in wins])), -.0175).mesh, DARK)
    for w, tint, bw in ((wF, TINT, .010), *(() if s.coupe else ((wR, DARKT, .010),)), *(() if s.bed else ((wQ, DARKT, .02),)), (wW, SCREEN, .026), (wB, REART, .03)):
        sy('glass', Cut(G, w.buffer(.004), -.006 if w in (wW, wB) else -.0085).mesh, tint)
        if q < 2: sy('trim', Cut(G, w.buffer(.004).difference(wg(w).buffer(-bw)), -.005 if w in (wW, wB) else -.0075).mesh, GLOSS)
        if fine: sy('trim', seal(G, w, .0045, -.0045, k=5, half=w in (wW, wB)), RUB)
    if q < 4: # rubber between the panes and the doors
        rows = []
        for x in np.linspace(dA + .06, s.beltend, (15, 9, 5, 3)[q]): a = G.at(.022, X(x)(.022))[0]; b = B.at(*(lambda u: (u, B.find(u, 0, x, vF, vR)))(ub - .004))[0]; rows.append([a + A([0, .004, -.003]), a * .45 + b * .55 + A([0, .003, 0]), b + A([0, -.012, -.004])])
        m = loft(rows, closed=False, deg=60); sy('trim', m if m.N[:, 1].sum() > 0 else m.flip(), RUB)
    if not one and q < 4: waist(c, G, B, ub, gm, G.find(.02, 0, max(s.beltend, dC - .06), 0, gR), rz(s.gate)(.02))
    if s.belt: sy('trim', strip(G, [(.030, v) for v in np.linspace(al(0) + .01, G.find(.03, 0, s.beltend, 0, gR), 14)], .003, rbar(.020, .010, .003)), s.belt)
    if s.frame: # bright line over the panes and down behind the last one
        vq = lambda t: G.find(t, 0, lx(t) - .014, 0, gR); a = [(w1 + .018, v) for v in np.linspace(al(w1) + .045, vq(w1), 16)] + [(t, vq(t)) for t in Ts(w1 - .05, .034 if 'bow' in g else .05)]; sy('trim', strip(G, a, .002, rbar(.014, .007, .002)), s.frame)

    if g.get('fin') and q < 4: # black field between the last pane and the rear window, the roof seems to float
        h_ = g['fin']; rw = rz(bw_[2]); zf = [.05, .05 + (h_ - .05) * .35, .05 + (h_ - .05) * .7, h_]; sy('trim', Cut(G, Polygon([(t, G.find(t, 0, lx(t) - .010, 0, gR)) for t in zf] + [(t, G.find(t, 0, lx(t) - .010, 0, gR) * (1 - w) + (rw(t) - .02) * w) for t, w in ((h_ * .9, .30), (h_ * .62, .72), (h_ * .45, 1.), (.05, 1.))]).buffer(0).union(Polygon([(t, G.find(t, 0, lx(t) + .05, 0, gR)) for t in zf] + [(t, G.find(t, 0, lx(t) - .02, 0, gR)) for t in zf[::-1]]).buffer(0)).difference(wQ).difference(wR).buffer(-.003).buffer(.003), .0014).mesh, GLOSS)

    # roof
    # its edge follows the upper edge of the body all round, so nothing stands out
    rp = Prof(*s.roof); base, r0, r1 = s.roof[0][1], s.roof[0][0], s.roof[-1][0]; H = lambda u: max(.001, rp(u)[1] - base); E = A([G.at(.984, v)[0] for v in np.linspace(0, gm, 240)]); i0 = int(np.argmax(E[:120, 0] + E[:120, 2])); i1 = 120 + int(np.argmax(E[120:, 2] - E[120:, 0])); fr_, sd, bk = E[:i0 + 1], E[i0:i1 + 1][::-1], E[i1:][::-1]
    gx0 = lambda z: float(np.interp(z, fr_[:, 2], fr_[:, 0])); gx1 = lambda z: float(np.interp(z, bk[:, 2], bk[:, 0])); at = lambda u: (rp(u)[0] - r1) / (r0 - r1); xe0, xe1 = sd[-1, 0], sd[0, 0]; ze = lambda u: float(np.interp(xe1 + (xe0 - xe1) * at(u), sd[:, 0], sd[:, 2])) + .0008; ye = lambda x: float(np.interp(x, sd[:, 0], sd[:, 1])) - .004
    def lay(u, z, h): t = at(u); f = min(1., z / ze(u)); z_ = z; a, b = gx0(z_) + .001, gx1(z_) - .001; x = b + (a - b) * t; return (x, yt(x) - dome(z) + .0004, z) if dm else (x, ye(x) + h, z)
    T = Sheet(rp.us(.34, N(6, 2)), [Line(0, H, 0, .004, 5), Line(lambda u: ze(u) - .150, lambda u: H(u) * .92, lambda u: .18, 0, 2, 6), Line(lambda u: ze(u) - .026, lambda u: H(u) * .56, lambda u: .05, 0, 1, 6), Line(ze, 0)], lay, q).out((0, 1, 0)); C.panel(T, rect(0, 0, rp.len, T.v[-1]), s.rooftint or PAINT, 'trim' if s.rooftint else 'paint', gap=0, edge=0, only=lambda u, v: v > .01); c.T, c.rp, c.G, c.gR = T, rp, G, gR
    if s.rails and q < 4:
        a, b = s.rails; rv = T.row(1, .45); rail = [T.at(rp.at(0, x), rv)[0] for x in np.linspace(a, b, 12)]; sy('trim', sweep([p + A([0, .038 * min(1, 5.5 * min(i, 11 - i) / 11) - .004, 0]) for i, p in enumerate(rail)], rbar(.026, .018, .007, 3), (0, 1, 0), deg=60), s.railsty); [sy('trim', rbox(.10, .036, .022, .008, tuple(rail[i] + A([0, .012, 0]))), BLK) for i in (2, 5, 9)]
    if s.spoiler and q < 4:
        x, y, w = s.spoiler; sp = [[(x + dx + (.10 * k if dx < -.10 else 0), y + dy - .030 * k - .012 * (z / .6) ** 2, z * w / .63) for dx, dy in ((0, .003), (-.10, -.005), (-.200, -.025), (-.209, -.033), (-.202, -.042), (-.12, -.051), (-.02, -.039))] for z, k in ((0, 0), (.25, 0), (.45, .02), (.56, .14), (.605, .38), (.630, .75))]; sy('paint', loft(sp, caps=(False, True), deg=35), PAINT); ad('brake', rbox(.012, .012, .34, .003, (x - .206, y - .035, 0)), REDL)

    # bonnet and cowl
    b = s.bonnet; hp = Prof(*b['mid']); lo, hi = b['mid'][0][1], b['mid'][1][1]; X0 = lambda u: hp(u)[0]; h = lambda u: hp(u)[1]; xe = b['mid'][-1][0]; k = lambda u: ease((b['mid'][0][0] - X0(u)) / .16); hw = b['half']; by = lambda x: top - .0005 + rise(x); back = lambda z, u: (.020 * (z / .8) ** 2 + b['sweep'] * max(0, z - .50) ** 2) * min(1, max(0, (X0(u) - xe) / 1.2))
    if s.boot or s.follow: # the edge of the bonnet follows the wings and the nose
        xa_ = b['mid'][0][0]; F_ = A([B.at(ub - .002, v)[0] for v in np.linspace(0, V(xe - .05), 160)]); zq = np.maximum.accumulate(F_[:, 2] + np.arange(160) * 1e-6); order = np.argsort(F_[:, 0]); xq = lambda z: float(np.interp(min(z, .985 * zq[-1]), zq, F_[:, 0])); tf = lambda u: (X0(u) - xe) / (xa_ - xe)
        def gx(z, u): a = xq(z) + min(0., xa_ - xq(0)); return xe + (a + b.get('nose', 0) - xe) * tf(u) - .020 * (z / .8) ** 2 * (1 - tf(u))
        zt = lambda x: float(np.interp(x, F_[order, 0], zq[order])); ht = lambda x: float(np.interp(x, F_[order, 0], F_[order, 1])); ey = lambda z: float(np.interp(min(z, .985 * zq[-1]), zq, F_[:, 1])); lay_ = lambda u, z, y: (lambda x: (x, y + ((ey(z) - h(0) - crest(z, 0)) * (1 - ease((b['mid'][0][0] - X0(u)) / .45)) if s.valley else 0), min(z, zt(x) + .002)))(gx(z, u))
        cz, cf = zip(*b.get('crest', ((0, 0), (1, 0)))); crest = lambda z, u: float(np.interp(z, cz, cf)) * (ht(gx(hw, u)) - h(u)) # share of the way up to the top of the wing
        O = Sheet(hp.us(.14, N(7, 2)), [Line(0, lambda u: h(u) + b['lines'][0][1] * k(u), 0, .0015 if s.boot else 0, 3)] + [Line(z, lambda u, z=z, d=d: h(u) + d * k(u) + crest(z, u), *((r * 1.8, .0035, N(4, sg), 7) if s.boot else (r, 0, sg, 6))) for z, d, r, sg in b['lines'][1:]] + [Line(hw, lambda u: ht(gx(hw, u)) + .002)], lay_, q).out((0, 1, 0)); c.O = O; c.s_hood = lambda x: hp.at(0, x); u1 = hp.at(0, xe + .005)
        if b.get('seam') and q < 3: # wings that rise beside the bonnet: the joint runs inside them
            za, zb = b['seam']; J = [(u, O.find(u, 2, min(za + (zb - za) * (1 - tf(u)) , .96 * zt(gx(za, u))))) for u in np.linspace(.004, u1, N(14, 6))]; C.panel(O, Polygon([(.004, -1)] + J + [(u1, -1)]), PAINT, gap=.002, only=lambda u, v: v > .01); C.panel(O, Polygon([(.004, O.v[-1] - .001)] + J + [(u1, O.v[-1] - .001)]), PAINT, gap=.002, only=lambda u, v: v < O.v[-1] - .01 and u > .02)
        else: C.panel(O, rect(.004, -1, u1, O.v[-1] - .001), PAINT, gap=0, only=lambda u, v: v > .01)
    else:
        O = Sheet(hp.us(.14, N(7, 2)), [Line(0, lambda u: h(u) + b['lines'][0][1] * k(u), 0, 0, 3)] + [Line(z, lambda u, d=d: h(u) + d * k(u), r, 0, sg, 6) for z, d, r, sg in b['lines'][1:]] + [Line(hw, (lambda u: by(X0(u) - back(hw, u)) + .002) if b.get('lift') else (lambda u: min(h(u) - .022, by(X0(u)) + .006)))], lambda u, z, y: (X0(u) - back(z, u), y + (0 if z > hw - .001 else b.get('lift', 0) * max(0, z - .35) ** 2 * (1 - ease((b['mid'][0][0] - X0(u)) / .5))), z), q).out((0, 1, 0)); c.O = O; c.s_hood = lambda x: hp.at(0, x); C.panel(O, rect(.004, -1, hp.at(0, xe + .005), O.v[-1] - .001), PAINT, gap=0, only=lambda u, v: v > .01)
    if s.boot: # lid with its lip, and the strips beside it that belong to the wings
        b = dict(s.boot)
        if 'bow' in g: # the lid ends where it meets the rear window
            yl = b['mid'][-1][1]; xl = next((float(rx(t)) for t in np.linspace(0, .8, 161) if yb(rx(t)) + (yt(rx(t)) - yb(rx(t))) * t >= yl), b['mid'][-1][0]); b['mid'] = [*b['mid'][:-1], (xl + .012, yl)]
        tp = Prof(*b['mid']); tX = lambda u: tp(u)[0]; tY = lambda u: tp(u)[1]; xa, xf_ = b['mid'][0][0], b['mid'][-1][0]; kt = lambda u: ease((tX(u) - xa) / .14); E_ = A([B.at(ub - .002, v)[0] for v in np.linspace(V(xf_ + .05), mid, 120)])[::-1]; zm = np.maximum.accumulate(E_[:, 2]); xr = lambda z: float(np.interp(min(z, .982 * zm[-1]), zm, E_[:, 0])); zs = lambda x: float(np.interp(x, E_[:, 0], zm)) + .003; go = lambda z, u: (lambda a: a + (xf_ - a) * (tX(u) - xa) / (xf_ - xa))(xr(z) + xa - xr(0)) # the edge follows the wings
        ye = lambda z: float(np.interp(min(z, .982 * zm[-1]), zm, E_[:, 1])) + .002; low = lambda z, u: (min(0., ye(z) - b['mid'][0][1]) - .008) * (1 - min(1., u / tp.key[1])) # the lower edge of the lip reaches down to the edge of the tail
        xc_ = xr(.9 * zm[-1]) # behind this line the lip stands free over the tail
        D = Sheet(tp.us(.10, N(6, 2)), [Line(0, lambda u: tY(u) + low(0, u), 0, 0, N(8, 3))] + [Line(z, lambda u, z=z, d=d: tY(u) + d * kt(u) + low(z, u), r, 0, N(max(sg, 6), sg), 6) for z, d, r, sg in b['lines']] + [Line(b['half'], lambda u: float(np.interp(go(b['half'], u), E_[:, 0], E_[:, 1])) + .002)], lambda u, z, y: (lambda x: (x, y, min(z, zs(x + max(0., xr(0) - xa) * (xf_ - tX(u)) / (xf_ - xa))) if x > xc_ else z))(go(z, u)), q).out((0, 1, 0)); vg = D.find(.03, 2, float(B.at(ub - .01, vt)[0][2]))
        if q < 3: C.panel(D, rect(.004, -1, tp.len, vg), PAINT, only=lambda u, v: v > .01); C.panel(D, rect(.004, vg, tp.len, D.v[-1] - .001), PAINT, only=lambda u, v: v < D.v[-1] - .01 and u > .02)
        else: C.panel(D, rect(.004, -1, tp.len, D.v[-1] - .001), PAINT, gap=0, only=lambda u, v: v > .01)
        c.D, c.tp = D, tp
        if q < 3: K_ = s.cabin; xs, xe_ = K_['seats'][1] - .17, xf_ - .03; ws_ = min(K_['w'] + .05, bw_[2] + .02); ad('cabin', rbox(xs - xe_, .02, 2 * ws_, .008, ((xs + xe_) / 2, tp(tp.len)[1] - .095, 0)), st(0x1c1c1e, .9)); ad('cabin', rbox(.02, .50, 2 * ws_, .008, (xe_, tp(tp.len)[1] - .34, 0)), st(0x1c1c1e, .9)) # shelf behind the seats and the wall to the boot
    if s.bed: # open load bed: rail along the walls, liner, floor and the wall behind the cab
        b = s.bed; xa, xb, wi, fl = b['x0'], b['x1'], b['w'], b['floor']; O_ = A([B.at(ub - .002, v)[0] for v in np.linspace(V(xa - .004), mid, N(70, 24) if q < 3 else 12)]); I_ = [(max(p[0], xb), min(p[2], wi)) for p in O_]
        m = loft([[(p[0], p[1] - .004, p[2]), (p[0], p[1] + .010, p[2] - .004), (x + (p[0] - x) * .12, p[1] + .012, z + (p[2] - z) * .12), (x, p[1] + .006, z), (x, fl, z)] for p, (x, z) in zip(O_, I_)], closed=False, deg=50); m = m if m.N[:, 1].sum() > 0 else m.flip(); sy('trim', m, PLAS)
        ad('trim', rbox(xa - xb + .04, .03, 2 * wi + .02, .004, ((xa + xb) / 2, fl - .015, 0), n=1), PLAS); ad('trim', rbox(.03, yb(xa) + .03 - fl, 2 * wi + .06, .006, (xa - .005, (yb(xa) + .03 + fl) / 2, 0), n=1), PLAS)
        if q < 2: [ad('trim', rbox(xa - xb - .10, .010, .035, .003, ((xa + xb) / 2, fl + .004, z), n=1), PLAS) for z in np.linspace(-wi + .12, wi - .12, 9)]
        y_ = float(np.interp((xa + xb) / 2, O_[::-1, 0], O_[::-1, 1])) + .016; C.far.append(('trim', facet([(xa, y_, -wi), (xb, y_, -wi), (xb, y_, wi), (xa, y_, wi)], [(3, 2, 1, 0)]), st(0x0b0c0d, .9)))
    cx_, cy_ = sx(0) + .045, yb(sx(0)) + .035
    if q < 4: sy('trim', loft([[(x + .010 - .10 * (z / .78) ** 2, y - .006 - .050 * (z / .78) ** 4, z) for z in np.linspace(0, .805, 12)] for x, y in ((cx_ + .115, cy_ + .020), (cx_ + .095, cy_ + .044), (cx_ - .01, cy_ + .030))], closed=False, deg=50).fix(), PLAS); sy('trim', rbox(.12, .04, .12, .012, (cx_ - .090, cy_ - .072, .715)) if s.boot else rbox(.17, .05, .16, .014, (cx_ - .080, cy_ - .046, .748)), PLAS)

    # head lamps; from the near level on a dark face with the light on it
    lite = q > 1
    if lite: sy('trim', Cut(B, lamp.buffer(.004), -.003).mesh, GLOSS)
    else: sy('trim', well(B, lamp, .05), GLOSS); sy('trim', Cut(B, lamp.buffer(.003), -.048).mesh, BOWL); sy('glass', Cut(B, lamp.buffer(-.0005), -.001).mesh, COVER)
    for path, w, bright in s.drl: dl = [front(z, y) for z, y in path]; sy('head', strip(B, dl, -.006 if lite else -.014, rbar(w, .016, .004), deg=60), LED); sy('trim', strip(B, dl, -.024, rbar(w + .009, .012, .003), deg=60), CHROME if bright else GLOSS)
    for z, y, r in s.eyes:
        if lite: sy('head', Cut(B, mapped(rect(z - r * .8, y - r * .7, z + r * .8, y + r * .7), front), .001).mesh, LED); continue
        p, n = B.at(*front(z, y)); a = -math.degrees(math.atan2(n[2], n[0])) * .5; m = lambda P: P.rot(1, a).move(p - n * .032); sy('trim', m(outward(lathe([(r + .006, -.02), (r + .007, .010), (r + .004, .013), (r, .006), (r - .001, -.02)], N(24, 10)), (-.2, 0, 0))), CHROME); sy('head', m(lathe([(r - .0005, -.002), (r - .004, .009), (r * .5, .016), (0, .018)], N(20, 10), see=(9, 0, 0))), LED)
    for path, w in s.blink: sy('right', strip(B, [front(z, y) for z, y in path], -.004 if lite else -.014, rbar(w, .010, .003)), AMB)
    # tail lamps
    if lite:
        a, b_, c_, d = tl.bounds; m = (a + c_) / 2; sy('tail', Cut(B, tl.intersection(rect(m, b_, c_, d)), -.001).mesh, REDL); lo = tl.intersection(rect(a, b_, m, d)); sy('brake', Cut(B, lo.intersection(rect(a, b_, m, b_ + (d - b_) * .55)), -.001).mesh, REDL); sy('right', Cut(B, lo.intersection(rect(a, b_ + (d - b_) * .55, m, d)), -.001).mesh, AMB)
    else: lamp_body(c, B, tl, s.tailglass or REDC); s.taillight(c)

    # bumpers
    def bumper(p, sg, cx, cuts):
        if p.get('meet', True) and not s.bed: p = dict(p, side=plain(p['side']))
        ps = Prof(*p['side']); e = lambda u: ps(u)[0]; x0, zc, xc, rc, xe_ = p['plan']; we = p.get('width', .9835); r2 = total(p.get('relief')); g_ = p.get('segs', (5, 2, 4)); pl_ = dict(front=(xc, rc), rear=(-xc, rc)); meet = None; wr_ = we - p.get('taper', .0155)
        def lay_c(u, z, x):
            y = ps(u)[1] + (ease((ps(u)[1] - .30) / .30) * (rise(x) - rise(sg * p['flush'])) * ff(ps.seg and ps(ps.len)[1]) if 'flush' in p else 0)
            d = r2(x, y, z) if r2 is not None and q < 3 else 0.; d -= meet(x, y, z) if meet else 0.
            if not d: return (x, y, z)
            a, b = outdir(x, z, pl_, we); return (x + a * d, y, z + b * d * (1 if z >= 0 else -1))
        fu = [ps.at(1, y) for y in p.get('rows', ())] if fine else []; skin_ = lambda: Sheet(sorted({round(float(v), 6) for v in (*ps.us(.10, N(4, 2)), *fu)}), [Line(0, lambda u: sg * (x0 - e(u)), 0, 0, g_[0]), Line(zc, lambda u: sg * (x0 - p.get('bow', .02) - e(u)), 1.0, 0, g_[1], 5), Line(lambda u: wr_ - e(u), lambda u: sg * (xc - e(u) * .8), rc, 0, g_[2], 9), Line(lambda u: we - e(u) * .6, sg * xe_)], lay_c, q).out((sg, 0, 0)); S = skin_()
        if p.get('meet', True) and not s.bed: meet = flow(S, B, sg, abs(xe_), p.get('run', .30 if sg < 0 else .16)); S = skin_() if meet else S
        u = lambda y: ps.at(1, y, ps.key[1]); fr = lambda z, y: (u(y), S.find(u(y), 2, z)); r = R + .014; edge = []
        for i in range(ne := (25, 17, 9, 6, 4)[q]): w = ps.len * i / (ne - 1); y = ps(w)[1]; edge.append((w, S.find(w, 0, cx + sg * r * max(0, 1 - max(0, (y - WR) / r) ** AP) ** (1 / AP))))
        g = Polygon(edge + [(ps.len, -1), (0, -1)]); clear = g.buffer(-.055); hole = nh(fr) if sg < 0 and nic and n_b is None and not s.bed else None; hole = hole and hole.union(rect(hole.bounds[0], -.001, hole.bounds[2], .002)); c.n_r = hole
        if hole is not None and q < 3: sink(c, S, hole, nic[2], PAINT, mid=lambda u_, v: v > .004)
        C.panel(S, (g.difference(shapely.union_all([mapped(o, fr).intersection(clear) for o in cuts])) if cuts else g).difference(hole.buffer(.008) if hole is not None else Polygon()), p.get('sty', PAINT), 'trim' if 'sty' in p else 'paint', gap=0, only=lambda u_, v: v > .01 and not (hole is not None and hole.buffer(.02).contains(Point(u_, v))))
        for o in cuts: m = mapped(o, fr).intersection(clear); (sy('trim', well(S, m, .045), GLOSS) if q < 2 else 0); sy('trim', Cut(S, m.buffer(.006), -.043 if q < 2 else -.012).mesh, DARK)
        return S, fr
    c.BS, c.fr = bumper(s.bumper, 1, XF, [half(o) if o.bounds[0] < 0 else o for o in s.openings]); c.RS, c.rf = bumper(s.bumperR, -1, XR, [half(o) if o.bounds[0] < 0 else o for o in s.openingsR])
    c.Fb = lambda z, y, o=0.: (lambda p: p[0] + p[1] * o)(c.BS.at(*c.fr(abs(z), y))) * A([1, 1, 1 if z >= 0 else -1]); c.Rb = lambda z, y, o=0.: (lambda p: p[0] + p[1] * o)(c.RS.at(*c.rf(abs(z), y))) * A([1, 1, 1 if z >= 0 else -1])
    (xp, yp), (xq, yq) = s.plates; ad('trim', rbox(.03, .128, .54, .006, (xp - .0165, yp, 0)), BLK); in_ = n_b is not None or c.n_r is not None
    if in_ and q < 3: # the plate stands inside its niche, on a thin holder, under two small lamps
        f_ = c.Rr if n_b is not None else c.Rb; xq = min(f_(z_, yq + y_)[0] for z_ in (.02, .27) for y_ in (-.055, 0, .055)) + nic[2] - .014; ad('trim', rbox(.030, .122, .536, .004, (xq + .0195, yq, 0)), BLK)
        ad('trim', rbox(.030, .014, .30, .005, (xq + .004, yq + nic[1] + .004, 0)), BLK); [ad('trim', rbox(.018, .006, .05, .002, (xq + .001, yq + nic[1] - .005, z_)), CLR) for z_ in (-.09, .09)]
    else: ad('trim', rbox(.03, .135, .56, .006, (xq + .0175, yq, 0)), BLK)
    C.plates((xp, yp, 1), (xq, yq, -1)); s.face(c); s.back(c); from cars_form import rear_kit; rear_kit(c, n_b is not None, nic, bw_, rz, gm)

    # arches, liners, step
    def over(p, S, sg): # side of a bumper that lies flush with the body: the lip runs over it too
        if 'flush' not in p: return None
        ps = Prof(*(plain(p['side']) if p.get('meet', True) and not s.bed else p['side'])); y1 = ps(ps.len)[1]; y0_ = ps(ps.key[1])[1]
        def z(x, y):
            d = (rise(x) - rise(sg * p['flush'])) * ff(y1) * ease((y - .30) / .30)
            if y - d > y1 - .004 or sg * (x - p['plan'][4]) < 0: return -9.
            u = ps.at(1, max(y - d, y0_), ps.key[1]); return S.at(u, S.find(u, 0, x, S.row(2, .5)))[0][2]
        return z
    for cx in (XF, XR):
        a0, a1 = (.10, math.pi + .20) if cx == XF else (-.20, math.pi - .10); m = wide(B, (lambda x, y: (yu(x, y), B.find(yu(x, y), 0, x, 0, vR))) if cx == XF else (lambda x, y: (yu(x, y), B.find(yu(x, y), 0, x, vF, mid))), cx, WR, R, AP, a0, a1, s.lip, s.lipw, s.fall, (22, 18, 12, 8, 5)[q], over=over(s.bumper if cx == XF else s.bumperR, c.BS if cx == XF else c.RS, 1 if cx == XF else -1)); sy('trim' if s.cladding else 'paint', m, s.cladding or PAINT); hs_ = lathe([(.05, .50)] + [(R + .010, z) for z in ((.50, .70, s.housing) if q < 3 else (.50, s.housing))] + ([(R + .075, s.housing + .001)] if q < 3 else []), N(24, 10), axis=2, at=(cx, WR, 0), a0=-12, a1=192, see=(cx, WR, .7)); hp_ = (c.BS if cx == XF else c.RS).P; hp_ = hp_[len(hp_) // 2][::-1]; o_ = 1 if cx == XF else -1; hs_.P[:, 2] = np.minimum(hs_.P[:, 2], np.interp(o_ * hs_.P[:, 0], np.maximum.accumulate(o_ * hp_[:, 0]), hp_[:, 2]) - .03); hs_.P[:, 1] = np.minimum(hs_.P[:, 1], [top + rise(x_) - .05 for x_ in hs_.P[:, 0]]); sy('trim', hs_, LINER) # stays behind the skin of a bumper that turns in early
    for cx, S, sg in ((XF, c.BS, 1), (XR, c.RS, -1)) if q < 3 else (): # splash wall with the outline of the bumper, and a tray, so that nobody looks through the wheel opening into the hollow bumper
        xw = cx + sg * (R + .058); xi = cx + sg * (R + .004); pick = lambda n, k: np.unique(np.linspace(0, n - 1, min(n, k)).astype(int)); E = []
        for i in pick(S.P.shape[0], (12, 8, 5)[q]): p = S.P[i][::-1]; E.append((float(np.interp(sg * xw, np.maximum.accumulate(sg * p[:, 0]), p[:, 1])), max(0., float(np.interp(sg * xw, np.maximum.accumulate(sg * p[:, 0]), p[:, 2])) - .006)))
        E.append((max(WR + .02, E[-1][0]), min(E[-1][1], s.housing))); n_ = len(E); sy('trim', facet([(xw, y, 0) for y, z in E] + [(xw, y, z) for y, z in E], [(i, i + 1, n_ + i + 1, n_ + i) for i in range(n_ - 1)], out=(xw + sg * .2, .3, .4)), LINER)
        p = S.P[0]; p = p[sg * p[:, 0] > sg * xw + .004]; p = p[pick(len(p), (12, 8, 5)[q])]; n_ = len(p); yt_ = E[0][0] + .004
        sy('trim', facet([(x - sg * .008, yt_, max(0., z - .008)) for x, _, z in p] + [(xi, yt_, max(0., z - .008)) for x, _, z in p] + [(xi, yt_, E[0][1])], [(i, i + 1, n_ + i + 1, n_ + i) for i in range(n_ - 1)] + [(n_ - 1, 2 * n_, 2 * n_ - 1)], out=(xw + sg * .1, 9, .4)), DARK)
    if q < 4: ya_ = sill + .012; xa_, xb_ = XF - R - .02, XR + R + .02; sy('trim', facet([(xa_, ya_, 0), (xb_, ya_, 0), (xb_, ya_, W - .05), (xa_, ya_, W - .05)], [(0, 1, 2, 3)], out=(0, 9, .4)), DARK) # closed floor from sill to sill, no sun falls through
    if s.step and q < 4: l = XF - XR - 2 * R - .20; m = (XF + XR) / 2; sy('trim', rbox(l, .045, .15, .016, (m, s.step, W - .05)), BLK); sy('trim', rbox(l - .04, .006, .10, .002, (m, s.step + .024, W - .04), n=1), SATIN)
    if s.mould and q < 3: y, sty = s.mould; [(sy('trim', strip(B, [side(x, y - .013) for x in np.linspace(a, b, 6)], .004, rbar(.040, .016, .006, 3), deg=60), PLAS), sy('trim', strip(B, [side(x, y) for x in np.linspace(a - .004, b + .004, 6)], .011, rbar(.010, .006, .002)), sty)) for a, b in ((dA - .006, dB + .006), (dB - .006, XR + R + .055))]
    lu_ = (XF - XR + (s.under[2] if len(s.under) > 2 else 1.45)) / 2; mu_ = (XF + XR) / 2 - .1; ub0, ub1 = max(mu_ - lu_, XR - R - .05), min(mu_ + lu_, XF + R + .05); ad('trim', rbox(ub1 - ub0, .06, s.under[1], .02, ((ub0 + ub1) / 2, s.under[0], 0), n=1), DARK) # ends behind the bumpers, its corners must not come through them

    if s.flap is not False and q < 3 and not s.bed: # fuel flap: a groove with round corners on one side of the car, 1 = on the right
        fx, fy, fs = s.flap or (XR - R * .62, s.handle + rise(XR - R * .62) * .8 - .02, -1); fs = s.flapside or fs; ho = lambda x_: [side(x_ + a_, fy + b_) for a_, b_ in soft([(-.092, -.086), (.080, -.086), (.092, .086), (-.080, .086)], .03).segmentize(.04).exterior.coords[:-1]]
        while Polygon(ho(fx)).distance(tl) < .025 and fx < XR + .1: fx += .03
        if Polygon(ho(fx)).distance(aR) > .012: m = strip(B, ho(fx), .0004, rbar(.0070, .0010, .0004, 1), closed=True, deg=60); ad('trim', m if fs > 0 else m.flipz(), DARK)
    # handles, mirrors, fin, rear wiper
    for x in ((dB + .14,) if s.coupe else (dB + .14, dC + .15)) if q < 3 else ():
        y = s.handle + rise(x) * .8; s.wells and sy('trim', Cut(B, mapped(ring(x, y - .004, .045, 20).intersection(rect(x - 1, y - .037, x + 1, y + .033)), side), .0006).mesh, DARK); hs = (CHROME, 'trim') if s.brighthandles else (PAINT, 'paint'); sy(hs[1], strip(B, [side(x + d, y) for d in np.linspace(-.105, .105, 7)], .026, rbar(.028, .015, .006, 3), deg=60), hs[0]); [sy('paint', strip(B, [side(x + d - .012, y), side(x + d + .012, y)], .010, rbar(.026, .034, .006, 3), deg=60), PAINT) for d in (-.095, .095)]
    mx, my, mz = s.mirror; C.moves = {'mirrorLeft': (mx - .0545, my, -mz), 'mirrorRight': (mx - .0545, my, mz)}
    if q > 2: sy('paint', rbox(.12, .15, .23, .02, (mx, my, mz)), PAINT)
    else:
        sy('paint', loft([[(mx + dx, my + dy + y_ * k_ + (.018 * (z_ / .11) if y_ < 0 else 0), mz + z_ * k_) for z_, y_ in rrect(.235, .160, .060, 5)] for dx, k_, dy in ((-.058, .97, 0), (-.052, 1.0, 0), (0, 1.0, 0), (.040, .94, .002), (.072, .81, .004), (.096, .58, .006), (.106, .2, .008))], caps=(False, True), deg=50), PAINT)
        sy('trim', slab(Polygon([(z, y + (.018 * (z / .11) if y < 0 else 0)) for z, y in rrect(.222, .147, .054, 5)]), lambda z, y, d: (mx - .050 - d, my + y, mz + z), .003, .002), BLK); foot = s.mirrorfoot; sy('trim', sweep([(mx + .012, my - .070, mz + .01), (mx + .022, my - .088, mz - .07), foot], [(-.036, -.014), (.036, -.014), (.038, 0), (.030, .015), (-.030, .015), (-.038, 0)], (0, 1, 0)), BLK); sy('right', sweep([(mx + float(np.interp(abs(z) / .1175, (0, .2, .58, .81, .94, 1.), (.107, .106, .096, .072, .040, 0.))) + .0005, my - .012, mz + z) for z in np.linspace(-.02, .112, 9)], rbar(.007, .009, .003, 2), (0, 1, 0), deg=60), AMB)
    if not s.spoiler and q < 3 and 'back' in g and s.high: # third brake lamp behind the upper edge of the rear window
        t_ = bw_[1] - .055; P_ = [G.at(t_, G.find(t_, 2, z_, gR)) for z_ in np.linspace(.001, s.high, 5)]; sy('trim', sweep([p - n * .030 for p, n in P_], rbar(.030, .020, .004, 2), [n for p, n in P_]), BLK); sy('brake', sweep([p - n * .019 for p, n in P_], rbar(.014, .006, .002, 2), [n for p, n in P_]), REDL)
    if s.sensors: y_, l_ = s.sensors; dots(c, c.RS, c.rf, [(z_, y_) for z_ in l_])
    if s.fin and q < 3: x, y = s.fin; ad('paint', loft([[(x + a, y + y_, w_ * z_) for z_, y_ in ((-1, 0), (-.7, h_), (0, h_ * 1.5 + .004), (.7, h_), (1, 0))] for a, h_, w_ in ((.09, .001, .02), (.04, .012, .032), (-.03, .034, .024), (-.075, .030, .008))], deg=60), PAINT)
    if q < 3 and not one: t0 = bw_[0] + .04; p = lambda z, t, o=.012: (lambda e: tuple((e[0] + e[1] * o) * A([1, 1, 1 if z >= 0 else -1])))(G.at(t, G.find(t, 2, max(.001, abs(z)), gR))); ad('trim', tube([p(0, t0), p(-.2, t0 + .03), p(-.42, t0 + .05)], .006, 6), BLK); e = p(0, t0 - .03, 0); ad('trim', lathe([(0, -.03), (.022, -.028), (.026, 0)], 16, at=e, see=(-9, e[1], 0)), BLK)

    # cabin
    K = dict(vents='flat', eye=s.eye, w=.775, zs=.42, second=st(0x1a1a1c, .6), liner=st(0xa8a29a, .9), visor=(0, 0, 0)); K.update(s.cabin); xh = sx(.93) - .02; yh = yt(xh); K['visor'] = (xh - .10, yh - .045 - dm * 1.15, -8); K['mirror'] = (xh - .02, yh - .175); K['screen'] = min(K['screen'], sx(0) - .02); cc.cabin(C, K, q)
    cc.lining(C, G, (.03, .93), .945, lambda t: al(t) - .008, lambda x: (yt(x) - .035 - dm * .95, sz(.95) - .045), (sx(.94) + .010, rx(.95) + .02), K['liner'], q)
    lo_, hi_ = dB + .04, dA - .07; ct = top + .012; cc.card(C, B, side, lo_, hi_, s.cards, ct, .085, K); s.coupe or cc.card(C, B, side, dC + .16, dB - .05, s.cards, ct + .005, .085, K); s.bed or C.sym('cabin', Cut(B, mapped(rect(max(-2.1, xt + .35), ct - .212, dC, ct + .01), side), -.06).mesh.flip(), BLK)
    ex, ey, ez = s.eye; C.wheels = [(XF, WR, WR), (XR, WR, WR)]; C.extras = {'eye': [ex, ey, ez], 'bonnetCam': [1.35, hi + .39, 0], 'bumperCam': [L['nose'][0] + .1, .62, 0]}; return C


def ladder(c, path, bars, col=SATIN, h=.024, deep=.036, frame=CHROME, fw=1., mesh=True, up=()):
    """Grille: bright frame, black net and cross bars given by their heights."""
    ad, F, fine = c.ad, c.F, c.fine; gc = dense(path, .10).exterior.coords[:-1]
    if frame and c.q < 4: ad('trim', sweep([F(z, y, .002) for z, y in gc], [(-.020 * fw, -.012), (-.020 * fw, .008), (-.014 * fw, .017), (-.002, .020), (.010 * fw, .016), (.016 * fw, .006), (.018 * fw, -.035)], (1, 0, 0), closed=True, deg=40), frame)
    c.sy('trim', Cut(c.B, mapped(half(path), c.front).buffer(.012), -.055).mesh, DARK)
    if c.q < 2: ad('trim', sweep([F(z, y, 0) for z, y in gc], [(.001, -.002), (.001, -.085), (-.001, -.085), (-.001, -.002)], (1, 0, 0), closed=True, deg=30), DARK) # dark walls behind the frame
    y0, y1 = path.bounds[1], path.bounds[3]; w = h / 2
    for y in bars if c.q < 3 else ([(y0 + y1) / 2] if c.q == 3 else ()): a = LineString([(-2, y), (2, y)]).intersection(path).bounds[2] + .004; ad('trim', sweep([F(z, y, -.010) for z in np.linspace(-a, a, 13)], [(-w, -.03), (-w, -.004), (-w * .6, .003), (w * .6, .003), (w, -.004), (w, -.03)], (1, 0, 0), deg=40), col)
    for z in up if c.q < 3 else (): a = LineString([(z, 0), (z, 2)]).intersection(path).bounds; [ad('trim', sweep([F(e, a[1], -.010), F(e, a[3], -.010)], [(-w, -.03), (-w, -.004), (-w * .6, .003), (w * .6, .003), (w, -.004), (w, -.03)], (1, 0, 0), deg=40), col) for e in ((z, -z) if z else (z,))]
    if fine and mesh:
        zm = path.bounds[2]
        for i in range(int(zm / .034) + 1):
            z = i * .034; a = LineString([(z, 0), (z, 2)]).intersection(path).bounds
            if a and a[3] - a[1] > .03: (c.sy if i else ad)('trim', sweep([F(z, a[1], -deep), F(z, a[3], -deep)], [(-.003, -.01), (-.003, .006), (.003, .006), (.003, -.01)], (1, 0, 0)), BLK)
        for i in range(int((y1 - y0) / .0275)):
            y = y0 + .015 + i * .0275; a = LineString([(-2, y), (2, y)]).intersection(path).bounds
            if a: ad('trim', sweep([F(z, y, -deep - .002) for z in np.linspace(-a[2], a[2], 7)], [(-.0025, -.01), (-.0025, .006), (.0025, .006), (.0025, -.01)], (1, 0, 0)), BLK)


def reflector(c, y, z0, z1, w):
    """Red reflector in the rear bumper: gloss black frame, prism with its own thickness."""
    g = lambda k: mapped(soft([(z0 - k, y - w / 2 - k), (z1 + k, y - w / 2 - k), (z1 + k, y + w / 2 + k), (z0 - k, y + w / 2 + k)], .008), c.rf, .02)
    if c.q < 2: inlay(c, c.RS, g(.007), .0022, .002, GLOSS)
    inlay(c, c.RS, g(0), .005 if c.q < 2 else .002, .002, st(0xa50d10, .10))


def slats(c, g, n, sty=BLK, rear=False):
    """Thin bars in an opening of the bumper."""
    b = g.bounds; at = c.Rb if rear else c.Fb
    for i in range(n): y = b[1] + (b[3] - b[1]) * (i + .5) / n; a = LineString([(-2, y), (2, y)]).intersection(g).bounds; both = b[0] < 0; P = [at(z, y, -.018) for z in np.linspace(-a[2] if both else a[0], a[2], 11 if both else 5)]; (c.ad if both else c.sy)('trim', sweep(P, [(-.004, -.02), (-.004, .006), (.004, .006), (.004, -.02)], (-1 if rear else 1, 0, 0)), sty)


def lip(c, y, w, sty=BLK):
    """Thin lip under the front bumper, it follows the outline."""
    c.sy('trim', strip(c.BS, [c.fr(z, y) for z in np.linspace(0, w, 40 if c.fine else 12)], .002, rbar(.034, .018, .005, 3), deg=60), sty)


def diffuser(c, pts, sty=GLOSS, fins=0, tone=st(0x303235, .55)):
    """Dark lower part of the rear bumper, with upright fins. It lies in the shade of the car: plain black would melt into the road."""
    sty = tone
    g = mapped(half(soft(pts, .02)), c.rf); inlay(c, c.RS, g, .006, .004, sty); b = pts and (min(p[1] for p in pts), max(p[1] for p in pts))
    for i in range(fins if c.q < 2 else 0): z = .09 + i * .16; c.sy('trim', strip(c.RS, [c.rf(z, y) for y in np.linspace(b[0] + .012, b[1] - .03, 4)], .008, rbar(.012, .026, .003, 2), deg=50), st(0x45484c, .5))


def blade(c, y, w, h=.075, sty=SATIN, rear=False):
    """Satin plate under the bumper, it follows the skin. At the back it stands on the black apron with an edge of its own."""
    f, S = (c.rf, c.RS) if rear else (c.fr, c.BS); g = mapped(half(soft([(-w, y - h / 2), (w, y - h / 2), (w * .90, y + h / 2), (-w * .90, y + h / 2)], .012)), f)
    if rear: inlay(c, S, g, .012, .004, sty)
    else: c.sy('trim', Cut(S, g, .004).mesh, sty)


def skid(c, rows, sty=SATIN): c.ad('trim', loft([[(x, y, z) for z in np.linspace(-w, w, 9)] for x, y, w in rows], closed=False, deg=30).fix(), sty)


def lamp_box(z0, y0, y1, x0, lean=0.):
    """Tail lamp from z0 on the tail around the corner to x0 on the side."""
    def f(c): xt = c.s.plan['rear'][0]; a, b = c.yu(xt, y0), c.yu(xt, y1); return Polygon([(a, c.rear(z0, y0)[1]), (a, c.side(x0, y0 + .01)[1]), (b, c.side(x0 - lean, y0 + .01)[1]), (b, c.rear(z0, y0)[1])]).buffer(-.012).buffer(.012)
    return f


def lamp_body(c, B, tl, glass, floor=st(0x2a0406, .22, .55)):
    """Tail lamp behind its lens: black edge, deep housing, a red reflector with fine steps, all under one outer glass."""
    from cars_form import soft_
    sy = c.sy; sy('trim', well(B, tl, .046), GLOSS); sy('trim', Cut(B, tl.buffer(.003), -.044).mesh, BOWL); sy('glass', Cut(B, tl.buffer(-.0005), -.0005).mesh, glass)
    if c.q: return
    sy('trim', Cut(B, tl.difference(tl.buffer(-.0065)), .0002).mesh, GLOSS); inner = tl.buffer(-.016)
    if inner.is_empty: return
    sy('trim', Cut(B, inner, -.034).mesh, floor); a, b, c_, d = inner.bounds; k = max(3, int((c_ - a) / .0135))
    for i in range(k): # steps of the reflector
        u = a + (c_ - a) * (i + .5) / k; l = LineString([(u, b - 1), (u, d + 1)]).intersection(inner)
        for e in getattr(l, 'geoms', [l]):
            if e.length > .02: v0, v1 = e.bounds[1], e.bounds[3]; m = max(2, int((v1 - v0) / .07) + 1); sy('trim', strip(B, [(u, v) for v in np.linspace(v0, v1, m)], -.034, [(-.0055, 0), (0, .007), (.0055, 0)], deg=20), st(0x6e0a0c, .16, .75))


def light_bars(c):
    a, b, c_, d = c.tl.bounds; vs = lambda m0, m1, k=7: np.linspace(b + (d - b) * m0, b + (d - b) * m1, k); lu = lambda f_: a + (c_ - a) * f_; S = lambda n, P, w, sty, **k: c.sy(n, strip(c.B, P, -.013, rbar(w, .010, .003), **k), sty)
    S('tail', [(lu(.86), v) for v in vs(.05, .95)] + [(lu(.14), v) for v in vs(.95, .05)], .010, REDL, closed=True, deg=50); S('brake', [(lu(.66), v) for v in vs(.12, .88)], .018, REDL); S('right', [(lu(.47), v) for v in vs(.12, .88)], .012, AMB); S('reverse', [(lu(.32), v) for v in vs(.5, .88)], .012, CLR)


DEFAULT = dict(rearkit={}, flap=None, flapside=None, valley=None, lean=False, high=.13, sensors=None, relief=[], rows=[], tailsegs=(5, 3), niche=None, rooftint=None, boot=None, bed=None, follow=False, coupe=False, tailglass=None, wells=False, housing=.84, under=(.37, 1.5), cards=.55, ap=2.3, foot=.41, sill=.492, swell=.0, sillsty=BLK, gate=.70, apron=.735, apronR=.80, blackpillars=True, belt=CHROME, beltend=-2.06, frame=None, rails=None, railsty=SATIN, spoiler=None, drl=[], eyes=[], blink=[], openings=[], openingsR=[], lip=.9845, lipw=.030, fall=.13, cladding=None, step=.408, mould=None, handle=1.047, brighthandles=False, fin=None, taillight=light_bars, face=lambda c: None, back=lambda c: None)
