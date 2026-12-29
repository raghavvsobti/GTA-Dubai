"""Pressed shapes and fittings that all bodies of cars_suv.py share: creases and pockets in a sheet, inlays with an edge of their own, the niche of the number plate, lamp interiors, exhaust tips, sensors.

A relief is a function (x, y, z) -> metres outward. It bends the sheet itself, so the normals and every panel, lamp and strip cut from it follow.
"""
from cars_kit import *

soft_ = lambda t: (lambda t: t * t * (3 - 2 * t))(min(1., max(0., t)))


def outdir(x, z, plan, width):
    """Outward direction in the plan view of a rounded box: round at the four corners, straight between them."""
    f, r = plan['front'], plan['rear']; z = abs(z)
    for (cx, cr), s in ((f, 1), (r, -1)):
        xc, zc = cx - s * cr, width - cr
        if s * (x - xc) > 0:
            if z > zc: a, b = x - xc, z - zc; l = math.hypot(a, b) or 1; return a / l, b / l
            return float(s), 0.
    return 0., 1.


def crease(line, h, up, down, axis=0, lo=-9., hi=9., run=.35, when=None):
    """Pressed line: line = [(x or z, y)...], h metres high, it falls back over `up` metres above and `down` metres below. It runs out softly over `run` metres at both ends (lo, hi)."""
    q = sorted(line); X, Y = A([p[0] for p in q], float), A([p[1] for p in q], float); a = max(lo, X[0]); b = min(hi, X[-1])
    def f(x, y, z):
        if when and not when(x, y, z): return 0.
        s = abs(z) if axis == 2 else x
        if s < a or s > b: return 0.
        e = min(1., (s - a) / run if a > -8 else 1., (b - s) / run if b < 8 else 1.); d = y - float(np.interp(s, X, Y)); t = d / up if d > 0 else -d / down
        return h * soft_(e) * (1 - soft_(t)) if t < 1 else 0.
    return f


def pocket(z0, z1, y0, y1, d, r=.03, when=lambda x, y, z: True, lean=0.):
    """Pressed field between |z| = z0..z1 and y0..y1, d metres deep (negative: raised), with walls r metres wide."""
    def f(x, y, z):
        if not when(x, y, z): return 0.
        z = abs(z) - lean * (y - y0); a = min((z - z0) if z0 > 0 else 9., z1 - z, y - y0, y1 - y); return -d * soft_(a / r + .5) if a > -r else 0.
    return f


def plain(side):
    """Profile of a bumper without the ledge at its top: it stays full up to the seam, `flow` leads it into the body."""
    m = min(range(len(side)), key=lambda i: side[i][0]); return [*side[:m + 1], (side[m][0] + .001, side[-1][1])]


def level_(B, y):
    """Outline of the body at one height, seen from above. A row of the sheet will not do: it drops towards the lamps of a low nose."""
    if B.__dict__.setdefault('lv', {}).get(y) is None: P = B.P; B.lv[y] = A([[np.interp(y, np.maximum.accumulate(P[:, j, 1]) + np.arange(len(P)) * 1e-7, P[:, j, k]) for k in range(3)] for j in range(P.shape[1])])
    return B.lv[y]


def flow(S, B, sg, x0, run):
    """How far a bumper has to come in below its upper edge so that it grows out of the body instead of standing on it like a shelf. S: the bumper as drawn, B: the body, sg: 1 front, -1 rear, x0: |x| where the bumper ends at the wheel.
    Returns (x, y, z) -> metres inward, or None when the two already meet."""
    E = S.P[-1] if S.P[-1][:, 1].mean() > S.P[0][:, 1].mean() else S.P[0]; yt = float(E[:, 1].mean()); ang = lambda x, z: math.atan2(abs(z), max(1e-6, sg * x - x0)); K, G = [], []
    for x, y, z in E:
        if sg * x < x0 + .02: continue
        row = level_(B, round(float(y), 4) + .012); row = row[sg * row[:, 0] > x0 - .3]; l = LineString([(sg * a, c) for a, _, c in row]); p = Point(sg * x, abs(z)); d = l.distance(p); q = l.interpolate(l.project(p)); out = sg * x + abs(z) > q.x + q.y
        K.append(ang(x, z)); G.append(d - .0015 if out else -d - .0015)
    if not K or max(map(abs, G)) < .003: return None
    o = np.argsort(K); K, G = A(K)[o], np.clip(A(G)[o], -.07, .09); w = np.hanning(9)[1:-1]; w /= w.sum(); G = np.convolve(np.pad(G, 3, mode='edge'), w, 'valid')
    return lambda x, y, z: float(np.interp(ang(x, z), K, G)) * min(1., max(0., (y - yt + run) / run)) ** 1.7 if y > yt - run and sg * x > x0 else 0.


def total(l): return (lambda x, y, z: sum(f(x, y, z) for f in l)) if l else None


def inlay(c, sh, g, off, edge, sty, node='trim', both=True):
    """Part that lies on the skin with a thickness and a round edge of its own."""
    e = min(edge, off + .001) if c.q < 2 else 0.; h = g
    if e: # the half that ends in the middle of the car keeps that end, else a line of the panel behind it shows
        h = shapely.union_all([g, shapely.transform(g, lambda p: p * [1, -1])]).buffer(-e) if g.bounds[1] < .004 else g.buffer(-e); h = h.intersection(Polygon([(-9, max(-.001, g.bounds[1])), (9, max(-.001, g.bounds[1])), (9, 9), (-9, 9)])) if g.bounds[1] < .004 else h
    q = Cut(sh, h, off); m = q.mesh + (q.rim(e, off + .002, 2 if c.q == 0 else 1, lambda u, v: v > .004) if c.q < 2 else Mesh()); (c.sy if both else c.ad)(node, m, sty)


def sink(c, sh, hole, depth, sty, edge=.007, mid=None):
    """Pressed niche: round edge, wall, floor in the colour of the panel. The panel round it has to leave out hole.buffer(edge + .001). mid(u, v) is False on a border that lies in the middle of the car."""
    keep = mid or (lambda u, v: True); node = 'paint' if sty[:3] == (1., 1., 1.) else 'trim'
    if c.q > 2: return c.sy(node, Cut(sh, hole.buffer(edge + .001)).mesh, sty)
    ring = Cut(sh, hole.buffer(edge + .001).difference(hole.buffer(edge))); inner = hole.buffer(edge * .7); m = ring.rim(edge, depth, 3 if c.q == 0 else 1, lambda u, v: keep(u, v) and inner.contains(Point(u, v)) or (keep(u, v) and hole.buffer(edge + .0004).contains(Point(u, v)))); c.sy(node, ring.mesh + m, sty)
    c.sy(node, Cut(sh, hole.buffer(.0005), -depth + .001).mesh, sty)


def tip(c, x, y, z, w, h, r=None, deep=.10, sty=None, lean=0., both=True):
    """Exhaust tip: rolled lip, bright skin, sooty inside. w x h outside, r = radius of its corners."""
    from cars_gclass import CHROME, DARK
    if c.q > 2: return
    sy = c.sy if both else c.ad; n = 7 if c.fine else 3; r = r if r is not None else min(w, h) / 2 - .0005; R = lambda k: [(a, b) for a, b in rrect(w - 2 * k, h - 2 * k, max(.002, r - k), n)]; rows = [[(x + dx + lean * b, y + b, z + a) for a, b in R(k)] for dx, k in ((.16, .003), (.012, 0), (.003, .0008), (0, .003), (.002, .0052), (.010, .0062))]
    m = loft(rows, closed=True, caps=(False, False), deg=50); sy('trim', outward_x(m, x), sty or CHROME); q = [[(x + dx, y + b, z + a) for a, b in R(k)] for dx, k in ((.010, .0062), (deep, .007))]; i = loft(q, closed=True, caps=(False, True), deg=50); a_ = A([p.mean(axis=0) for p in (i.P,)])[0]; f = i.P[i.F]; nn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); inw = ((a_ - f.mean(1)) * nn).sum(); sy('trim', i if inw > 0 else i.flip(), st(0x070707, .9))


def rear_kit(c, high, nic, bw, rz, gm):
    """What every car has at its back, sized from its own bumper and plate. s.rearkit: apron = (height in the middle, height at the corners, half width) of the black lower part,
    tips = exhausts as (z, w, h, corner radius, both sides), badge = height of the plain round disc, None for no part. high: the plate sits in the tailgate."""
    from cars_gclass import BLK, CHROME, DARK, GLOSS, SATIN
    from cars_suv import diffuser, half, mapped
    s, q = c.s, c.q; k = dict(apron=None, tips=[], badge=0, tow=True, camera=True, lines=11); k.update(s.rearkit); b = s.bumperR; yq = s.plates[1][1]
    if q > 2 or not b: return
    yl, yh = b['side'][0][1], b['side'][-1][1]
    if k['apron']: ym, yc, w = k['apron']; diffuser(c, [(-w, yl + .012), (w, yl + .012), (w + .015, yc), (w - .20, yc), (w - .27, ym), (.27 - w, ym), (.20 - w, yc), (-w - .015, yc)], tone=st(0x26282b, .58))
    for z, w, h, r, both in k['tips']:
        w, h, r = w * 1.2, h * 1.2, r * 1.2
        y = yl + .030 + h / 2; x = min(c.Rb(z, y_)[0] for y_ in (y - h * .3, y, y + h * .3)) - .010
        if q < 2: g = mapped(rect_(z - w / 2 - .012, y - h / 2 - .012, z + w / 2 + .012, y + h / 2 + .012, r + .010), c.rf); (c.sy if both else c.ad)('trim', Cut(c.RS, g, .0085).mesh, DARK)
        tip(c, x, y, z, w, h, r, both=both)
    if q > 1: return
    at = c.Rr if high else c.Rb
    if k['camera'] and nic: y = yq + nic[1] + .034; x = at(.001, y)[0]; c.ad('trim', rbox(.034, .026, .062, .008, (x - .004, y, 0)), BLK); c.ad('trim', lathe([(0, -.0225), (.0065, -.0222), (.0085, -.020), (.0085, -.008)], 14, axis=0, at=(x, y - .002, 0), see=(-9, y, 0)), st(0x10151c, .05))
    if k['badge']:
        y = k['badge']; x, n = c.B.at(*c.rear(.001, y)); m = lambda P: P.rot(2, -math.degrees(math.atan2(n[1], -n[0])), x)
        c.ad('trim', m(lathe([(.0385, .004), (.0385, -.004), (.036, -.0075), (.0325, -.0075), (.0315, -.0045)], 30 if q == 0 else 14, axis=0, at=x, see=(-9, y, 0))), CHROME); c.ad('trim', m(lathe([(.0315, -.0045), (.020, -.0058), (0, -.0062)], 30 if q == 0 else 14, axis=0, at=x, see=(-9, y, 0))), st(0x8d9296, .30, .9))
    if q: return
    if k['tow'] and not s.bed: # cover of the towing eye, on the right
        y = yl + .62 * (yh - yl) if not k['apron'] else (k['apron'][0] + yh) / 2 + .01; g = rect_(.37, y - .030, .43, y + .030, .010); c.ad('trim', Cut(c.RS, mapped(g.difference(g.buffer(-.0028)), c.rf, .03), .0004).mesh, DARK)
    if not s.bed: # heating wires of the rear window
        t0, t1 = bw[0] + .10, bw[1] - .13
        for t in np.linspace(t0, t1, k['lines']): c.sy('trim', Cut(c.G, Polygon([(t - .0016, rz(bw[2] - .07)(t)), (t + .0016, rz(bw[2] - .07)(t)), (t + .0016, gm), (t - .0016, gm)]), -.0095).mesh, st(0x6d4a36, .55))


def rect_(a, b, c_, d, r): return Polygon([(a + r, b + r), (c_ - r, b + r), (c_ - r, d - r), (a + r, d - r)]).buffer(r, 3)


def outward_x(m, x):
    """Turns a tube with a rolled lip so that its skin looks out and its lip backward."""
    f = m.P[m.F]; n = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); ce = m.P.mean(axis=0); far = np.abs(f.mean(1)[:, 0] - x) > .05; s = ((f.mean(1) - ce) * A([0, 1, 1]) * n)[far if far.any() else slice(None)].sum(); return m if s > 0 else m.flip()


def dots(c, sh, at, pts, r=.009, sty=None):
    """Parking sensors: a fine ring and a flat round face."""
    from cars_gclass import PAINT
    if c.q > 0: return
    for z, y in pts: g = Polygon([at(z + r * math.cos(t), y + r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14, endpoint=False)]); c.sy('trim', Cut(sh, g.buffer(.0016), .0004).mesh, st(0x050506, .9)); c.sy('paint', Cut(sh, g, .0012).mesh, PAINT)


def ribbon(c, pts, prof, sty, seam, lift=.004, n=40, k=5, node='trim', both=True, deg=40):
    """One bright strip that runs from the body down over the bumper without a joint. pts: (z, y) in the front view, seam: heights over it lie on the body. The places and the outward directions are evened out along the way."""
    if c.q > 3: return
    L = LineString(pts); m = n if c.fine else max(8, n // (2 * c.q + 1)); Q = [L.interpolate(t, normalized=True).coords[0] for t in np.linspace(0, 1, m)]; P, N = [], []
    for z, y in Q: s = c.B if y > seam else c.BS; f = c.front if y > seam else c.fr; p, q = s.at(*f(z, y)); P.append(p); N.append(q)
    P, N = A(P), A(N); w = np.hanning(2 * k + 3)[1:-1]; w /= w.sum()
    def even(V): V = np.vstack([2 * V[0] - V[k:0:-1], V, 2 * V[-1] - V[-2:-k - 2:-1]]); return A([np.convolve(V[:, i], w, 'valid') for i in range(3)]).T
    if m > 2 * k + 2:
        E = even(P); N = unit(even(N)); d = ((P - E) * N).sum(1); P = E + N * float(max(0., d.max())) # nowhere under the skin
    (c.sy if both else c.ad)(node, sweep(P + N * lift, prof, N, deg=deg), sty)


def waist(c, G, B, ub, end, v0, split):
    """Closes the slot between body and glasshouse behind the doors and round the tail with a soft shoulder in paint, so that the cabin grows out of the body. v0: path length on the glasshouse where it starts, split: where the tail gate begins."""
    from cars_gclass import PAINT
    i = int(np.argmin(np.abs(B.us - (ub - .008)))); L = LineString(B.P[i][:, [0, 2]]); T = lambda x, z: B.at(ub - .008, float(np.interp(L.project(Point(x, z)), np.r_[0, np.cumsum(np.linalg.norm(np.diff(B.P[i][:, [0, 2]], axis=0), axis=1))], B.v)))
    for a, b in ((v0, split - .004), (split + .004, end - 1e-4)):
        rows = []
        for v in np.linspace(a, b, max(3, (16, 9, 6, 4)[c.q])):
            p, n = G.at(.020, v); r, m = T(p[0], p[2]); d = np.linalg.norm(r - p); t0, t1 = A([n[0] * .35, -1., n[2] * .35]), A([m[0] * .5, -1., m[2] * .5]); rows.append([p + n * .0025 + A([0, .006, 0]), *[(p + n * .002) * (1 - 3 * w * w + 2 * w ** 3) + (r + m * .0015) * (3 * w * w - 2 * w ** 3) + t0 * d * .7 * w * (1 - w) ** 2 - t1 * d * .7 * w * w * (1 - w) for w in (.0, .25, .5, .75, 1.)]])
        k = loft(rows, closed=False, deg=70); c.sy('paint', k if (k.N @ A([0, 1, 0])).sum() > 0 else k.flip(), PAINT)


def auto_form(s):
    """Pressed lines for every car that names none of its own: a shoulder line, a lower door line, a field round the plate and one in the rear bumper. lean = fewer rows, for a car whose livery takes triangles too."""
    h, sill = s.handle, s.sill; ny = s.plates[1][1]; yr = s.bumperR['side'][-1][1] if s.bumperR else 0; lid = ny > yr + .03 and not s.bed; xt = s.plan['tail']
    if not s.relief:
        low = sill + (h - sill) * .30; s.relief = [crease([(-9, h + .115), (s.xr, h + .060), (s.xf, h - .012)], .009, .035, .13, lo=xt + .12, hi=s.xf - .10, run=.45), crease([(s.xr, low + .045), (s.xf, low - .010)], .010, .12, .045, lo=s.xr + s.arch + .02, hi=s.xf - s.arch - .02, run=.30)]
        s.rows = sorted({*s.rows, *[h + d for d in (-.10, -.07, -.045, -.025, -.01, 0, .01, .02, .03, .045, .06, .075, .09)], *[low + d for d in (-.04, -.02, 0, .015, .03, .05, .08, .11)]})
    if s.lean: s.rows = s.rows[::2]
    if 'bow' in s.plan: s.tailsegs = tuple(max(a, b) for a, b in zip(s.tailsegs, (5, 4) if s.lean else (8, 6)))
    b = s.bumperR
    if b and 'relief' not in b and not s.bed:
        yl = b['side'][0][1]; H = yr - yl; b = s.bumperR = dict(b); b['segs'] = (5, 3, 5) if s.lean else (8, 4, 6); b['bow'] = max(b.get('bow', .02), .028); b['rows'] = [yl + H * f for f in (.34, .38, .42, .46, .74, .78, .82, .86, .90, .94)]
    if s.sensors is None and b and not s.bed and s.id not in ('mustang',): yl = b['side'][0][1]; z1 = b['plan'][1]; s.sensors = (yl + .30 * (yr - yl), (.22, z1 + .10))
