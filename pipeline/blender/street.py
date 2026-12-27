"""Step 3: street furniture. Shapes follow the types seen on Dubai streets. No brand, badge or real sign face is copied.

  python pipeline/blender/street.py <outDir>

Writes raw/street.glb with <id>_near and <id>_far. x forward (away from the lane), y left, z up, metres, origin on the ground.
Part 1 glows at night, part 5 takes the colour of the instance (the cloth of an awning, the plastic of a barrier).
"""
from kit import *

globals().update({k: v for k, v in PROPS.items() if k not in globals()})
STEEL, INOX, DARK, BLACK, CONC = st(0x9ea4a6, .42, .75), st(0xb4b8ba, .3, .85), st(0x3b3f42, .5, .4), st(0x17181a, .55), st(0xb9b3a6, .9)
TINT = lambda rough=.7: (1, 1, 1, rough, 0, 5)
WOOD, GREY = st(0x8a5f3c, .6), st(0xb9b7ad, .55, .1)


def bin_(m, near):
    b = .012 if near else 0; m.add(extrude(rrect(.46, .46, .07, 3 if near else 1), .06, 1.02, 'z'), st(0xc9c6bb, .6, .1), b, 2); m.add(box((0, 0, .03), (.36, .36, .06)), DARK)
    m.add(extrude(rrect(.54, .54, .09, 3 if near else 1), 1.02, 1.09, 'z'), st(0x2f6b45, .5), b); m.add(extrude([(-.27, 1.36), (.27, 1.36), (.24, 1.43), (-.24, 1.43)], -.27, .27, 'x'), st(0x2f6b45, .5), b)
    for x, y in ((-.22, -.22), (.22, -.22), (.22, .22), (-.22, .22)): m.add(box((x, y, 1.22), (.05, .05, .30)), st(0x2f6b45, .5))
    if near:
        m.add(box((0, 0, 1.095), (.36, .36, .01)), BLACK)
        for a in range(4): c, s = math.cos(a * pi / 2), math.sin(a * pi / 2); m.add(box((c * .235, s * .235, .56), (.012, .30, .62), a * pi / 2), st(0xb7a98c, .8), .004); m.add(box((c * .243, s * .243, .78), (.01, .12, .12), a * pi / 2), st(0x2f6b45, .5)); bolts(m, [(c * .241 - s * t, s * .241 + c * t, z) for t in (-.125, .125) for z in (.28, .84)], (c, s, 0), .009, .004)
        m.add(cyl((.241, .10, .56), (.250, .10, .56), .016, n=8), INOX, solid=False); [m.add(box((x, y, 1.10), (.075, .075, .02)), st(0x24543a, .5), .003) for x, y in ((-.22, -.22), (.22, -.22), (.22, .22), (-.22, .22))]


def bolts(m, pts, axis, r=.011, h=.007, sty=INOX):
    """Round screw heads at pts. axis = the way they look."""
    for p in pts: m.add(cyl(p, tuple(q + a * h for q, a in zip(p, axis)), r, n=6), sty, solid=False)


def bench(m, near):
    boards = [st(c, .62) for c in (0x8a5f3c, 0x7d5535, 0x94683f, 0x84593a, 0x79502f)]
    for y in (-.72, .72):
        m.add(extrude([(-.24, 0), (.26, 0), (.26, .06), (.20, .06), (.20, .40), (-.22, .40), (-.22, .06), (-.24, .06)], y - .035, y + .035, 'y'), DARK, .006 if near else 0); m.add(box((.255, y, .63), (.05, .06, .50), 0, .16), DARK)
    n = 5 if near else 1
    for i in range(n): m.add(box((-.20 + .40 * i / max(1, n - 1) if n > 1 else 0, 0, .43), (.085 if n > 1 else .48, 1.8, .035)), boards[i] if near else WOOD, .008 if near else 0)
    for i in range(3 if near else 1): m.add(box((.262 + .028 * i, 0, .58 + .13 * i) if near else (.29, 0, .71), (.03, 1.8, .10 if near else .36), 0, .16), boards[(i * 2 + 1) % 5] if near else WOOD, .008 if near else 0)
    if near: bolts(m, [(-.20 + .10 * i, y, .447) for i in range(5) for y in (-.72, .72)], (0, 0, 1)); bolts(m, [(.245 + .028 * i, y, .58 + .13 * i) for i in range(3) for y in (-.72, .72)], (-1, 0, .16)); bolts(m, [(x, y, .06) for x in (.23,) for y in (-.72, .72)], (0, 0, 1), .016, .012, STEEL)


def feeder(m, near):
    b = .012 if near else 0; m.add(box((0, 0, .07), (.50, 1.24, .14)), CONC, b); m.add(box((0, 0, .73), (.40, 1.12, 1.18)), GREY, b, 2); m.add(box((0, 0, 1.345), (.48, 1.20, .05)), GREY, b)
    if near:
        for y in (-.28, .28):
            m.add(box((-.206, y, .73), (.012, .52, 1.08)), st(0xc2c0b6, .5, .1), .004); m.add(box((-.216, y - .20, .74), (.02, .025, .16)), STEEL, .004)
            for k in range(5): m.add(box((-.215, y, 1.06 + k * .035), (.01, .32, .012)), DARK)
        m.add(([(-.214, .28 + .075, .86), (-.214, .28 - .075, .86), (-.214, .28, .99)], [(0, 1, 2)]), st(0xe8b80e, .5), solid=False); m.add(box((-.216, .28, .915), (.004, .012, .055)), BLACK); [m.add(cyl((-.212, y, z - .04), (-.212, y, z + .04), .010, n=6), STEEL, solid=False) for y in (-.545, .545) for z in (.32, 1.14)]; bolts(m, [(-.225, y, .14) for y in (-.52, .52)], (0, 0, 1), .014, .014)


def glyph_p(m, x, y, z, h, s):
    """The letter P from a stem and a bow. It reads right from the side of x that it stands on."""
    k = 1 if x < 0 else -1; w = h * .17; m.add(box((x, y + k * h * .22, z), (.006, w, h)), s); m.add(tube([(x, y + k * (h * .2 - r * math.sin(a)), z + h * .23 + h * .19 * math.cos(a)) for a, r in ((t, h * .34) for t in np.linspace(0, pi, 9))], w * .5, 5), s, angle=70)


def meter(m, near):
    b = .02 if near else 0; o = st(0xd8681a, .42); m.add(box((0, 0, .04), (.40, .46, .08)), CONC, b * .5); m.add(extrude(rrect(.27, .38, .06, 3 if near else 1), .08, 1.62, 'z'), o, b * .5, 2); m.add(extrude([(-.17, 1.62), (.15, 1.62), (.15, 1.80), (-.04, 1.86)], -.20, .20, 'y'), st(0x3d4448, .45, .3), b * .6)
    m.add(box((0, 0, 2.02), (.05, .05, .36)), STEEL); m.add(box((0, 0, 2.21), (.34, .46, .025), 0, .3), st(0x0f172b, .12), .005 if near else 0); m.add(box((.0, 0, 2.52), (.05, .42, .42)), st(0x1c4f96, .4), .012 if near else 0); m.add(box((0, 0, 2.3), (.05, .05, .16)), STEEL)
    if near:
        m.add(box((-.142, 0, 1.36), (.02, .26, .30)), BLACK, .005); m.add(([(-.154, a, 1.40 + c) for a, c in ((.10, -.065), (-.10, -.065), (-.10, .065), (.10, .065))], [(0, 1, 2, 3)]), st(0x9fc0a8, .25, 0, 1), solid=False); m.add(box((-.146, .05, 1.10), (.02, .12, .12)), DARK, .004); m.add(box((-.146, -.09, 1.10), (.03, .06, .10)), st(0x2f8f4e, .5), .004); m.add(box((-.146, 0, .90), (.02, .17, .07)), BLACK, .004); m.add(box((-.137, 0, .42), (.008, .27, .52)), st(0xc65d15, .45), .003); m.add(cyl((-.141, .10, .60), (-.149, .10, .60), .013, n=8), INOX, solid=False); bolts(m, [(x, y, .08) for x in (-.17, .17) for y in (-.20, .20)], (0, 0, 1), .012, .012)
        glyph_p(m, -.028, 0, 2.52, .28, st(0xf4f4f2, .4)); glyph_p(m, .028, 0, 2.52, .28, st(0xf4f4f2, .4))


def bollard(m, near):
    n = 14 if near else 6; m.add(lathe([(.10, 0), (.10, .03), (.057, .05), (.057, .80), (.062, .81), (.062, .84), (.057, .85), (.050, .92), (.02, .955)] if near else [(.057, 0), (.057, .92)], n), st(0x55585a, .45, .5), angle=40)
    m.add(lathe([(.0585, .66), (.0585, .76)], n, cap0=False, cap1=False), st(0xe9e6dc, .25), angle=80, solid=False)


def barrier(m, near):
    """Water-filled plastic barrier, 2 m."""
    P = [(.24, 0), (.24, .10), (.205, .16), (.115, .52), (.095, .92), (.06, .96), (-.06, .96), (-.095, .92), (-.115, .52), (-.205, .16), (-.24, .10), (-.24, 0)]; m.add(extrude([(y, z) for y, z in P], -.97, .97, 'x'), TINT(.42), .02 if near else 0, 2, 40)
    if near:
        for x in (-.55, .55):
            m.add(box((x, 0, .05), (.34, .50, .10)), BLACK)
            for s in (-1, 1): m.add(box((x, s * .148, .42), (.30, .03, .20), 0), st(0xb9b9b4, .5), .01)
        m.add(cyl((0, 0, .95), (0, 0, .985), .05, n=10), BLACK); [m.add(box((s * .985, 0, .5), (.05, .07, .66)), TINT(.42), .01) for s in (-1, 1)]; [m.add(box((0, s * .108, .76), (1.3, .012, .11)), st(0xf1e9da, .2), .003) for s in (-1, 1)]


def planter(m, near):
    b = .03 if near else 0; m.add(loft([[(x * k, y * k, z) for x, y in rrect(1.0, 1.0, .06, 2 if near else 1)] for k, z in ((.86, 0), (1.0, .56), (1.0, .62), (.88, .62), (.87, .52))], True, True), st(0xcfc8b8, .85), .008 if near else 0, angle=25); m.add(box((0, 0, .53), (.86, .86, .02)), st(0x4a3524, .95))
    if near: # a shadow line under the rim, feet, and a drain on two sides
        for a in range(4): c, s = math.cos(a * pi / 2), math.sin(a * pi / 2); k = .86 / 2 + .14 / 2 * .47 / .56; m.add(box((c * (k + .003), s * (k + .003), .47), (.012, .90, .020), a * pi / 2), st(0x8f897c, .95), solid=False)
        for s in (-1, 1): m.add(cyl((s * .436, .0, .07), (s * .447, .0, .07), .022, n=8), DARK, solid=False)


def dish(m, near):
    n = 18 if near else 8; e = .7; ax = Vector((-math.cos(e), 0, math.sin(e))); c = Vector((-.05, 0, .92)); u = Vector((0, 1, 0)); w = ax.cross(u); ring = lambda r, d: [tuple(c + ax * d + (u * math.cos(2 * pi * k / n) + w * math.sin(2 * pi * k / n)) * r) for k in range(n)]
    m.add(loft([ring(r, .30 * (r / .55) ** 2 * .45) for r in ((.02, .2, .38, .50, .55) if near else (.02, .55))], True, False), st(0xc9c8c2, .5, .1), angle=60, solid=False); m.add(tube([(0, 0, 0), (0, 0, .62), (.03, 0, .90)], .03, 6 if near else 3), STEEL, angle=60)
    f = c + ax * .55; m.add(tube([c - w * .5 + ax * .1, f], .012, 4 if near else 3), STEEL, angle=70); m.add(cyl(tuple(f), tuple(f + ax * .12), .035, n=8 if near else 4), GREY)
    if near: m.add(box((0, 0, .02), (.42, .42, .04)), CONC, .006); [m.add(tube([c + u * s * .5 + ax * .12, f], .008, 4), STEEL, angle=70) for s in (-1, 1)]


def name_sign(m, near):
    """Post with two blue boards. The game writes the street names on the boards."""
    m.add(lathe([(.05, 0), (.05, .02), (.038, .03), (.038, 2.86), (.02, 2.89)] if near else [(.038, 0), (.038, 2.88)], 12 if near else 5), STEEL, angle=50); m.add(box((0, -.62, 2.55), (.035, 1.16, .36)), st(0x17427e, .35), .008 if near else 0)
    for s in (-1, 1) if near else (): [m.add(box((s * .0185, -.62, 2.55 + q), (.002, 1.12, .012)), st(0xf2f2ee, .4)) for q in (-.16, .16)]; m.add(box((0, -.045, 2.55), (.05, .07, .12)), STEEL, .005)


def awning(m, near):
    """Shop awning, 3.4 m wide. x points away from the wall, z 0 is the pavement."""
    n = 24 if near else 1; Y = np.linspace(-1.7, 1.7, n + 1); wv = lambda y: .012 * math.cos(y * 14.8) if near else 0
    rings = [[(.0, y, 3.22) for y in Y], [(.7, y, 2.98 + wv(y)) for y in Y], [(1.35, y, 2.70 + wv(y)) for y in Y], [(1.37, y, 2.70 - .24 - (.05 * abs(math.sin(y * 7.39)) if near else .03)) for y in Y]]
    if not near: rings = [rings[0], rings[2], rings[3]]
    m.add(loft(rings, False, False, closed=False), TINT(.85), angle=40, solid=False)
    for s in (-1, 1): m.add(([(0, s * 1.7, 3.22), (1.35, s * 1.7, 2.70), (1.37, s * 1.7, 2.46), (0, s * 1.7, 2.70)], [(0, 1, 2, 3)]), TINT(.85), solid=False)
    if near: [m.add(tube([(.02, y, 2.62), (1.33, y, 2.66)], .014, 5), STEEL, angle=70) for y in (-1.6, 0, 1.6)]; m.add(tube([(1.34, -1.68, 2.68), (1.34, 1.68, 2.68)], .018, 5), STEEL, angle=70)


# id: builder, reach of the baked shade, stands on the ground
STREET = dict(bin=(bin_, .5, True), bench=(bench, .4, True), feeder=(feeder, .6, True), meter=(meter, .4, True), bollard=(bollard, .3, True), barrier=(barrier, .5, True), planter=(planter, .6, True), dish=(dish, .5, True), nameSign=(name_sign, .4, True), awning=(awning, .9, False))


def main():
    out = sys.argv[1]; os.makedirs(os.path.join(out, 'raw'), exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); reset(); objs = []
    for n, (f, d, g) in STREET.items():
        for lod in ('near', 'far'): m = Model(); f(m, lod == 'near'); ob, t = to_object(f'{n}_{lod}', m, d, 48 if lod == 'near' else 24, g); objs.append(ob); print(f'[street] {ob.name}: {t} triangles', flush=True)
    for o in list(bpy.context.scene.objects):
        if o not in objs: bpy.data.objects.remove(o)
    export(os.path.join(out, 'raw/street.glb'))


main()
