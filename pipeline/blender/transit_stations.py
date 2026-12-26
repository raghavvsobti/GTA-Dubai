"""Stations of the metro, the tram and the Palm Monorail, one shared model per type.

  python pipeline/blender/transit_stations.py <outDir> [ids...]     writes <outDir>/landmarks_<id>.glb with nodes near, mid, far

x runs along the track, z 0 is the `base` in data/sights/metro.json: the rail top lies 10.6 m above it in the metro hall, 8.5 m in the monorail station, 0 at a tram stop.
Published for the metro hall (IStructE 2010): a shell roof 108 m long on steel arches 6 m apart. Everything else is estimated from photos.
Facade kinds of src/render/models/sights/metro.ts: 110 gold shell with glass bands, 111 lit lining, 112 platform doors, 113 floor tiles, 114 glass with a lit hall behind it.
"""
from transit_kit import *

GOLD, LINE, DOOR, TILE, HALLG = st(0xb98f4a, .34, .72, 110), st(0xe9e6dd, .55, 0, 111), st(0xc9d2d4, .3, .3, 112), st(0xc6c1b6, .5, 0, 113), st(0x8e9a9c, .4, .4, 114)
BELLY = st(0x9da3a8, .85, 0, 12)
RIM, CONCR, STEELW, DARKS, LIGHT, BLUE, LETTER = st(0x74777a, .55, .1), st(0xcfc9bc, .85, 0, 12), st(0xe4e5e2, .4, .3), st(0x2c3033, .5, .3), st(0xfff0d2, .3, 0, 11), st(0x1c4f9c, .4, .1), st(0xf4f6f6, .4, 0, 11)
class Hall(Model):
    def add(s, vf, style, *a, uv=None, **k):
        """Glass walls get metres along the wall by themselves."""
        if style[5] == 114 and uv is None:
            V, F = vf; uv = []
            for f in F: p, q, r = (Vector(V[f[i]]) for i in (0, 1, 2)); n = (q - p).cross(r - p); i = 1 if abs(n.x) > abs(n.y) else 0; uv.append([(V[j][i], 0) for j in f])
        return super().add(vf, style, *a, uv=uv, **k)
sg_ = lambda v: -1 if v < 0 else 1


# ---------------------------------------------------------------- metro hall, 112 x 30 x 20.5 m
R = 10.6
def shape(s, inset=0.0):
    w, zc, zt, zb = 15 * (1 - .30 * s * s) - inset, 11.6, 20.5 - 3.4 * s * s - inset, 5.6 + 1.3 * s * s + inset
    def at(a):
        c, q = cos(a), sin(a); y = w * sg_(c) * abs(c) ** .84; z = zc + (zt - zc if q > 0 else zc - zb) * sg_(q) * abs(q) ** (.92 if q > 0 else .8); return (s * (42 + 14 * max(0, (z - 5.6) / 14.9) ** .8), y, z)
    return at


def metro_shell(m, L):
    n, k = ((72, 32), (36, 12), (16, 6))[L]; S = [math.sin(pi / 2 * (2 * i / k - 1) * .92) / math.sin(pi / 2 * .92) for i in range(k + 1)]; A = [2 * pi * j / n for j in range(n)]
    ring = lambda s, i=0.0: [shape(s, i)(a) for a in A]
    mid = np.array(ring(0) + ring(0)[:1]); arc = np.r_[0, np.cumsum(np.hypot(*np.diff(mid[:, 1:], axis=0).T))]; top = arc[n // 4]
    skin(m, [ring(s) for s in S], GOLD, u=list(arc - top), v=[s * 52 for s in S], angle=60)
    if L == 2: # the far model closes its ends with dark glass
        for s in (-1, 1): r = ring(s * .985); m.add((r, [tuple(range(n)) if s > 0 else tuple(range(n))[::-1]]), st(0x2a3034, .3), solid=False)
        return
    skin(m, [ring(s, .7)[::-1] for s in S], LINE, u=list(top - arc[::-1]), v=[s * 52 for s in S], angle=60)
    for e in (-1, 1): # the rim is a bright frame, thicker than the skin
        a, b, c, d = ring(e * .985, -.12), ring(e * 1.012, -.12), ring(e * 1.012, .85), ring(e * .985, .85); q = [a, b, c, d]; m.add(loft(q if e > 0 else [r[::-1] for r in q], False, False), RIM, angle=35, solid=False)
    # hall under the tracks: closed by glass, with an opening for the viaduct
    for e in (-1, 1):
        s = e * .80; f = shape(s, .72); P = sg.Polygon([f(a)[1:] for a in A]); cut = P.intersection(sg.box(-20, 0, 20, R + 1.1)).difference(sg.box(-4.98, R - 2.35, 4.98, 30)); X = lambda z: s * (42 + 14 * max(0, (z - 5.6) / 14.9) ** .8) * 1.0
        x0 = X(8); m.add(flat(cut, front(x0, 0) if e > 0 else (lambda u, v: (x0, -u, v))), HALLG, solid=False)
        if L == 0:
            for y in (-8.4, -5.1, 5.1, 8.4): z0 = P.intersection(sg.LineString([(y, 0), (y, 11.6)])).bounds[1] + .15; m.add(box((x0 + e * .1, y, (z0 + 11.6) / 2), (.2, .18, 11.6 - z0)), DARKS) # from the belly up
            m.add(box((x0 + e * .12, 0, 7.6), (.2, 17, .22)), DARKS)
    wide = lambda x: shape(max(-1, min(1, x / 50)), .85)(0)[1]; X = np.linspace(-46, 46, (24, 8)[L])
    for e in (-1, 1):
        P = [(x, e * 3.97) for x in (-46, 46)]; Q = [(float(x), e * wide(float(x))) for x in X[::-1]]; O = P + Q if e > 0 else (P + Q)[::-1]; z = R + 1.1
        m.add(([(x, y, z) for x, y in O], [tuple(range(len(O)))]), TILE, solid=False, uv=[[(y, x) for x, y in O]]); m.add(([(46, e * 3.97, z), (-46, e * 3.97, z), (-46, e * 3.97, z - .55), (46, e * 3.97, z - .55)], [(0, 1, 2, 3) if e < 0 else (3, 2, 1, 0)]), CONCR, solid=False)
        # doors between the platform and the trains: glass, a lit band above
        for y, d in ((3.97, -1), (4.07, 1)):
            V = [(-44, e * y, z), (44, e * y, z), (44, e * y, z + 2.7), (-44, e * y, z + 2.7)]; f = (0, 1, 2, 3) if d * e < 0 else (3, 2, 1, 0); U = [(-44, 0), (44, 0), (44, 2.7), (-44, 2.7)]; m.add((V, [f]), DOOR, solid=False, uv=[[U[i] for i in f]])
        m.add(box((0, e * 4.02, z + 2.78), (88, .34, .2)), STEELW); m.add(box((0, e * 4.26, z + 2.66), (88, .08, .1)), LIGHT) if L == 0 else None
        for x in (-46, 46): m.add(box((x - sg_(x) * .05, e * 6.9, z + .55), (.08, 5.6, 1.1)), HALLG) # end rail
        if L == 0:
            for x in (-30, -10, 10, 30): # escalator pit and bench
                m.add(box((x, e * 8.1, z + .5), (7.0, .12, 1.0)), HALLG); m.add(box((x, e * 6.3, z + .5), (7.0, .12, 1.0)), HALLG); m.add(box((x + 9, e * 9.3, z + .42), (2.2, .5, .08)), STEELW, bevel=.02)
                b = [(x - 1.1, e * 5.2, z + 2.95), (x + 1.1, e * 5.2, z + 2.95)]; m.add(box((x, e * 5.2, z + 2.95), (2.6, .12, .5)), BLUE)
                for q in (1, -1): text(m, 'Metro  مترو', .22, side(e * 5.2 + q * .07, z + 2.87, x), LETTER) if q else None
    # steel arches inside, 6 m apart as published
    if L == 0:
        for i in range(-7, 8):
            s = i * 6 / 52; f, g = shape(s, .68), shape(s, 1.15); B = [pi * j / 18 for j in range(-1, 20)]; V = []; F = []
            for a in B: (p, q) = (f(a), g(a)); V += [(p[0] - .16, *p[1:]), (q[0] - .16, *q[1:]), (q[0] + .16, *q[1:]), (p[0] + .16, *p[1:])]
            for j in range(len(B) - 1): o = 4 * j; F += [(o + a, o + a + 4, o + b + 4, o + b) for a, b in ((0, 1), (1, 2), (2, 3))]
            m.add((V, F), STEELW, angle=40)
        skin(m, [[(x, y, 19.55 - 3.2 * (x / 52) ** 2) for y in (-.35, .35)][::-1] for x in np.linspace(-44, 44, 13)], LIGHT, closed=False)
    # a concrete tray carries the belly
    m.add(loft([[(x, y, z) for y, z in ((-5.2, 6.6), (-4.2, 5.62), (4.2, 5.62), (5.2, 6.6))] for x in (-41, 41)]), BELLY, angle=20)
    if L == 0: # beside the middle: the name on the bright band
        for e in (1, -1): text(m, 'METRO', 1.15, side(e * 15.08, 12.0), LETTER); text(m, 'مترو', 1.15, side(e * 15.08, 9.9), LETTER)


# ---------------------------------------------------------------- entrance of an underground station, 22 x 9 x 6.4 m
def metro_entrance(m, L):
    n, k = ((28, 14), (14, 7), (8, 3))[L]; f = lambda t: (4.5 - 1.5 * t ** 2, 6.4 - 3.5 * t ** 1.6) # half width and height from the mouth to the tail
    def ring(t, i=0.0): w, h = f(t); return [(9.6 - 20.6 * t + 1.4 * (z := max(0, sin(a)) ** .8) * (1 - t), (w - i) * sg_(cos(a)) * abs(cos(a)) ** .7, (h - i) * z) for a in (pi * j / n for j in range(n + 1))]
    T = [i / k for i in range(k + 1)][::-1]; skin(m, [ring(t) for t in T], GOLD, u=[(j / n - .5) * 15 for j in range(n + 1)], v=[100 + 21 * (1 - t) for t in T], closed=False, angle=60)
    r = ring(1); m.add((r, [tuple(range(n, -1, -1))]), RIM, solid=False)
    if L == 2: r = [(9.0, y, z) for _, y, z in ring(0)]; m.add((r, [tuple(range(n + 1))]), HALLG, solid=False); return
    skin(m, [ring(t, .3)[::-1] for t in T], LINE, u=[(.5 - j / n) * 15 for j in range(n + 1)], v=[21 * (1 - t) for t in T], closed=False, angle=60)
    a, b, c, d = ring(.02, -.1), [(x + .35, y, z) for x, y, z in ring(0, -.1)], [(x + .35, y, z) for x, y, z in ring(0, .5)], ring(.02, .5); m.add(loft([a, b, c, d], False, False, False), RIM, angle=35, solid=False)
    g = sg.Polygon([(y, z) for _, y, z in ring(.12, .32)]); m.add(flat(g, front(7.6, 0)), HALLG, solid=False)
    for y in (-2.4, -.8, .8, 2.4): m.add(box((7.72, y, 1.35), (.14, .1, 2.7)), DARKS)
    m.add(box((7.75, 0, 2.75), (.16, 7.4, .14)), DARKS); m.add(box((7.9, 0, 3.35), (.14, 5.4, .8)), BLUE); m.add(box((9.7, 0, .06), (3.6, 8.4, .12)), TILE)
    if L == 0:
        text(m, 'METRO', .42, front(7.98, 3.18, -1.25), LETTER); text(m, 'مترو', .42, front(7.98, 3.2, 1.35), LETTER)
        for y in (-3.4, 3.4): m.add(cyl((10.6, y, .1), (10.6, y, 1.0), .09, n=8), STEELW)
        for e in (-1, 1): m.add(box((0, e * 4.5, .3), (16, .3, .6)), CONCR, bevel=.05)
    # a slim pillar shows the way
    m.add(box((10.7, -3.9, 1.9), (.28, .95, 3.8)), BLUE, bevel=.03)
    if L == 0:
        for at in (front(10.85, 2.9, -3.9), back(10.55, 2.9, -3.9)): text(m, 'Metro', .2, at, LETTER)
        for at in (front(10.85, 2.4, -3.9), back(10.55, 2.4, -3.9)): text(m, 'مترو', .22, at, LETTER)


# ---------------------------------------------------------------- tram stops: closed glass platforms with a white wing roof, 46 m
def platform(m, L, y0, y1, e):
    """Platform between y0 (track side) and y1 on the side e."""
    c = e * (y0 + y1) / 2; w = y1 - y0; m.add(loft([[(x, y, z) for y, z in ((c - w / 2, 0), (c + w / 2, 0), (c + w / 2, .34), (c - w / 2, .34))] for x in (-23, 23)]), CONCR, angle=20); m.add(([(-23, c - w / 2, .345), (23, c - w / 2, .345), (23, c + w / 2, .345), (-23, c + w / 2, .345)], [(0, 1, 2, 3)]), TILE, solid=False, uv=[[(c - w / 2, -23), (c - w / 2, 23), (c + w / 2, 23), (c + w / 2, -23)]])
    if L < 2:
        for y, k in ((e * (y0 + .12), DOOR), (e * (y1 - .25), DOOR)):
            for d in (1, -1): V = [(-19.5, y + d * .03, .35), (19.5, y + d * .03, .35), (19.5, y + d * .03, 3.1), (-19.5, y + d * .03, 3.1)]; f = (0, 1, 2, 3) if d < 0 else (3, 2, 1, 0); U = [(-19.5, 0), (19.5, 0), (19.5, 2.7), (-19.5, 2.7)]; m.add((V, [f]), k, solid=False, uv=[[U[i] for i in f]])
        for x in (-19.5, 19.5): m.add(box((x, c, 1.72), (.08, w - .4, 2.75)), HALLG); m.add(box((x + sg_(x) * .05, c, 1.45), (.08, 1.7, 2.2)), DARKS)
    else: m.add(box((0, c, 1.75), (39, w - .4, 2.7)), HALLG)
    # roof: a long wing, thin at the edges, higher over the track
    X = np.linspace(-23, 23, (17, 7, 3)[L]); o = []
    for x in X: t = abs(x) / 23; h = 3.15 + .35 * (1 - t * t); a, b = e * (y0 - .55), e * (y1 + .75); r = [(x, a, h + .72), (x, c, h + .06), (x, b, h - .02), (x, b, h + .1), (x, c, h + .42), (x, a, h + .84)]; o.append(r if e < 0 else r[::-1])
    m.add(loft(o), st(0xeceeec, .35, .1), angle=30)
    if L == 0:
        m.add(box((0, c, 3.12), (38, .3, .06)), LIGHT); m.add(box((0, e * (y0 + .12), 3.02), (39, .16, .28)), BLUE)
        for x in np.arange(-19.5, 20, 3.9): m.add(box((float(x), e * (y1 - .25), 1.72), (.12, .16, 2.75)), STEELW)
        for x in (-14, -5, 5, 14): m.add(box((x, e * (y1 - .8), .8), (2.0, .42, .07)), STEELW, bevel=.02); m.add(box((x, e * (y1 - .8), .57), (1.5, .1, .42)), DARKS)
        for x in (-21.2, 21.2): m.add(box((x, c, 1.5), (.16, .75, 2.3)), BLUE, bevel=.02); [text(m, 'Tram', .19, at((x + d * .09), 2.2, c), LETTER) or text(m, 'ترام', .2, at((x + d * .09), 1.8, c), LETTER) for at, d in ((front, 1), (back, -1))]
    for x in (-15, 0, 15): m.add(cyl((x, e * (y1 + .15), .3), (x, e * (y1 + .15), 3.25), .11, n=(10, 6, 4)[L]), STEELW, angle=60)
def tram_stop(m, L): platform(m, L, 3.2, 6.6, 1); platform(m, L, 3.2, 6.6, -1)
def tram_stop_one(m, L): platform(m, L, 1.42, 5.0, 1)


# ---------------------------------------------------------------- monorail station, 66 x 24 x 17.5 m: island platform between two beams under a curved roof
def mono_station(m, L):
    B = 8.5; n = (25, 11, 5)[L]; ROOFW, TEAL = st(0xe8eae8, .36, .25, 12), st(0x9fb4b4, .3, .3, 14)
    # roof like a wing: one ridge off the middle, both ends lifted
    def rib(x, d):
        t = x / 33; h = 14.2 + 2.0 * t * t; w = 12 - 1.4 * t * t; return [(x, w * u, h + 1.3 * (1 - abs(u + .12) ** 2.0) - (.0 if d else .5 * (1 - u * u) ** .6)) for u in (np.linspace(-1, 1, (15, 7, 4)[L]) if d else np.linspace(1, -1, (15, 7, 4)[L]))]
    X = [float(x) for x in np.linspace(-33, 33, n)]; skin(m, [rib(x, 0) + rib(x, 1) for x in X][::1], ROOFW, angle=50); [m.add((rib(x, 0) + rib(x, 1), [tuple(range(2 * (15, 7, 4)[L]))[::(1 if x > 0 else -1)]]), ROOFW, solid=False) for x in (X[0], X[-1])]
    m.add(loft([[(x, y, z) for y, z in ((-4.2, B - 1.6), (4.2, B - 1.6), (4.2, B + .5), (-4.2, B + .5))] for x in (-31, 31)]), CONCR, angle=20); m.add(([(-31, -4.2, B + .51), (31, -4.2, B + .51), (31, 4.2, B + .51), (-31, 4.2, B + .51)], [(0, 1, 2, 3)]), TILE, solid=False, uv=[[(-4.2, -31), (-4.2, 31), (4.2, 31), (4.2, -31)]])
    # side walls of glass outside the tracks, hung from the roof
    for e in (-1, 1):
        y = e * 9.6; q = [(x, y) for x in X if abs(x) < 29]; V = [(x, y, B - 1.2) for x, _ in q] + [(x, y, 14.1 + 1.9 * (x / 33) ** 2) for x, _ in q]; k = len(q)
        for d in (0, 1): F = [((i, i + 1, k + i + 1, k + i) if (e < 0) ^ bool(d) else (k + i, k + i + 1, i + 1, i)) for i in range(k - 1)]; m.add(([(a, b + (d * -.05 * e), c) for a, b, c in V], F), TEAL, solid=False, angle=20, uv=[[(V[i][0], 0) for i in f] for f in F])
        m.add(box((0, y, B - 1.3), (58, .5, .5)), STEELW)
        if L < 2:
            for x in (-28, -14, 0, 14, 28): m.add(tube([(x, e * 4.4, B - 1.4), (x, e * 9.4, B - 1.3), (x, e * 9.9, 11), (x, e * 9.2, 14.2)], [.28, .22, .2, .12], (8, 5)[L]), STEELW, angle=60)
            for d in (0, 1): V = [(-29, e * 4.1 + d * .06, B + .5), (29, e * 4.1 + d * .06, B + .5), (29, e * 4.1 + d * .06, B + 2.9), (-29, e * 4.1 + d * .06, B + 2.9)]; f = (3, 2, 1, 0) if d else (0, 1, 2, 3); U = [(-29, 0), (29, 0), (29, 2.7), (-29, 2.7)]; m.add((V, [f]), DOOR, solid=False, uv=[[U[i] for i in f]])
    # hall on the ground, stairs and columns
    if L < 2:
        for x in (-24, -8, 8, 24): m.add(cyl((x, 0, 0), (x, 0, B - 1.5), .85, n=(20, 10)[L]), CONCR, angle=50); m.add(cyl((x, 0, B), (x, 0, 14.4), .22, n=(10, 6)[L]), STEELW, angle=60)
    m.add(loft([[(x, y, z) for x, y in ((-15, -3.9), (15, -3.9), (15, 3.9), (-15, 3.9))] for z in (0, 4.1)]), HALLG, angle=20); m.add(box((0, 0, 4.3), (33, 9.4, .4)), STEELW)
    if L == 0:
        m.add(box((0, 0, 13.9), (50, .4, .08)), LIGHT)
        for e in (-1, 1):
            for x in np.arange(-15, 15.1, 3): m.add(box((float(x), e * 3.95, 2.05), (.12, .12, 4.1)), DARKS)
            m.add(box((0, e * 4.75, 4.3), (12, .1, .9)), BLUE); text(m, 'MONORAIL', .5, side(e * 4.82, 4.06, -2.6 * e), LETTER); text(m, 'مونوريل', .5, side(e * 4.82, 4.1, 3.2 * e), LETTER)
        for x in (-20, -10, 0, 10, 20): m.add(box((x, 0, B + .95), (2.4, .5, .08)), STEELW, bevel=.02); m.add(box((x, 0, B + .7), (1.8, .12, .4)), DARKS)


ALL = dict(metro_shell=metro_shell, metro_entrance=metro_entrance, tram_stop=tram_stop, tram_stop_one=tram_stop_one, mono_station=mono_station)
if __name__ == '__main__':
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
    for i in ids or ALL:
        t0 = time.time(); reset(); n = []
        for L, name in enumerate(('near', 'mid', 'far')): m = Hall(); ALL[i](m, L); _, t = to_object(name, m, 6, (32, 32, 48)[L], True, .55, True, 10); n.append(t)
        co = np.array([v.co[:] for v in bpy.data.objects['near'].data.vertices]); export(os.path.join(out, f'landmarks_{i}.glb')); print(f'[landmarks] {i:18s} near {n[0]:6d} mid {n[1]:5d} far {n[2]:5d}  size {np.ptp(co, axis=0).round(1).tolist()}  z {co[:, 2].min():.2f} to {co[:, 2].max():.2f}  {time.time() - t0:.1f}s', flush=True)
