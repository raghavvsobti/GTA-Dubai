"""Rooms of the paper trail: python rooms_medical.py medical-hall | blood-room | xray-room | id-counter. Own designs, no real centre."""
import sys
from rooms_kit import *
from rooms_things import *

basics()
mat('floor', 0xc6c0b4, .15, set='tile_floor', mirror=1); mat('wall', 0xeae6dd, .74, set='paint', macro=.25, max=2048); mat('ceil', 0xf1efe9, .8, set='paint', max=2048); mat('teal', 0x2a7377, .5, set='paint', max=2048); mat('oak', 0xc09a6b, .46, set='oak'); mat('quartz', 0xe6e3dc, .22, set='quartz', max=2048)
mat('slat_back', 0x24211d, .95); mat('ink_blue', 0x2a55a8, .3); mat('ink_red', 0xb8372c, .3); mat('belt', 0x1f6f73, .8); mat('glass', 0xe8f3f1, .03, alpha=.07); mat('glass_frost', 0xeef4f2, .45, alpha=.62); mat('emit_panel', 0xfff6e8, power=9); mat('emit_cove', 0xffe2b8, power=5); mat('emit_spot', 0xfff0dc, power=26); mat('pot', 0xe2ddd2, .6, set='plastic', bump=.6, max=1024); mat('alu', 0xb4b8b9, .34, 1.)


def shell(w, d, h, holes_n=(), holes_e=(), holes_s=(), holes_w=(), floor='floor', skirt='alu', walls=None, z_out=.16):
    """Floor and four walls around the middle. holes run along each wall from its left end, seen from inside."""
    x, y = w / 2, d / 2; W = dict(n='wall', e='wall', s='wall', w='wall', **{}); W.update(walls or {})
    slab(floor, [(-x, -y), (x, -y), (x, y), (-x, y)], -.1, .1, r=0, uv='world')
    for k, a, b, H in (('n', (x, y), (-x, y), holes_n), ('w', (-x, y), (-x, -y), holes_w), ('s', (-x, -y), (x, -y), holes_s), ('e', (x, -y), (x, y), holes_e)):
        # seen from inside, the left end of the wall is where the way ends, so holes are turned round
        L = math.hypot(b[0] - a[0], b[1] - a[1]); wall(W[k], a, b, h, [(L - q[1], L - q[0], q[2], q[3]) for q in H], z_out)
        if skirt:
            cuts = sorted([(L - q[1], L - q[0]) for q in H if q[2] < .1]); s = 0
            with at(a[0], a[1], 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))):
                for u, v in cuts + [(L, L)]:
                    if u - s > .02: box(skirt, (s + u) / 2, .006, 0, u - s, .012, .08, .003, 1)
                    s = v


def tile_ceiling(w, d, h, lamps=(), L=9, x0=0, y0=0):
    """Mineral boards 60 by 60 in a metal grid, with light fields in some places [(column, row)]."""
    slab('boards', [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)], h, .06, r=0, uv='world')
    for x, y in lamps:
        for s in (-1, 1): box('white_plastic', x + s * .287, y, h - .006, .02, .594, .012, .002, 1); box('white_plastic', x, y + s * .287, h - .006, .554, .02, .012, .002, 1)
        lamp('emit_panel', x, y, h - .004, .554, .554, L)


def beam_seats(n, m='seat', step=.6):
    """Row of seats on one beam, people look along +y. Seat height 45 cm. The middle of the row is 0."""
    W = n * step; box('dark', 0, -.02, .30, W - .1, .07, .05, .008)
    for s in (-1, 1):
        x = s * (W / 2 - .42); tube('alu', path([(x, .22, .012), (x, .03, .06), (x, -.02, .30)], .05), .017, 12); tube('alu', path([(x, -.30, .012), (x, -.09, .06), (x, -.02, .30)], .05), .017, 12)
        for y in (.22, -.30): cyl('rubber', x, y, 0, .024, .014, 16)
    for i in range(n):
        x = (i - (n - 1) / 2) * step
        with at(x, 0, 0):
            # one moulded shell, seat and back in one line, with two pads
            prof = [(.245, .405), (.235, .428), (.15, .424), (-.08, .408), (-.175, .418), (-.225, .47), (-.255, .60), (-.285, .76), (-.300, .87), (-.306, .895)]; w = [.235, .25, .262, .262, .262, .262, .262, .258, .24, .20]
            shell_strip('shell', prof, w, .011); cushion(m, 0, .02, .424, .47, .40, .042, .018, .007, 8)
            with at(0, -.262, .505, tilt=(-11, 'X')): cushion(m, 0, 0, 0, .46, .038, .36, .017, .008, 8)
            box('alu', 0, -.02, .345, .09, .12, .055, .006)
    for i in range(n + 1):
        x = (i - n / 2) * step
        if i in (0, n): box('alu', x, -.02, .33, .035, .05, .30, .008); cushion('dark', x, .0, .628, .052, .30, .030, .012, .002, 5)


def shell_strip(m, prof, w, t):
    """Bent plate: prof = [(y, z)] of the upper face, half widths w, thickness t."""
    P = np.array(prof, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1); R = []
    for i, (p, n) in enumerate(zip(P, N)):
        q = p + n * t * (1 if n @ np.array([0, -1.]) > 0 or n[1] < 0 else -1); hw = w[i]; ring = []
        a = [(-hw, 0), (-hw * .9, -.0), (hw * .9, -.0), (hw, 0), (hw + t * .3, .5), (hw, 1), (-hw, 1), (-hw - t * .3, .5)]; R.append([(x, p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k) for x, k in a])
    rings(m, R)


def counter(w, stations, front='flute', top='quartz'):
    """Reception desk along x, visitors at -y. Upper ledge 106 cm, work top 74 cm on the staff side. stations = x of each place."""
    slab('black_metal', [(-w / 2 + .06, .10), (w / 2 - .06, .10), (w / 2 - .06, .70), (-w / 2 + .06, .70)], 0, .10, .002); box('emit_cove', 0, .092, .065, w - .16, .010, .014, 0); area((0, .06, .075), (w - .2, .05), 8, lin_of('emit_cove'), (math.radians(60), 0, 0))
    box('oak', 0, .10, .10, w, .055, .90, .004, grain='z'); n = int(w / .05)
    with gang():
        for i in range(n): x = -w / 2 + (i + .5) * w / n; cell(); rings(front, [[(x + math.cos(a) * .0235, .073 - math.sin(a) * .021, z) for a in np.linspace(0, pi, 8)] for z in (.115, .985)])
    for s in (-1, 1): box(top, s * (w / 2 + .012), .36, 0, .036, .76, 1.036, .003)
    box(top, 0, .155, 1.0, w + .06, .40, .036, .004); box('white_plastic', 0, .55, .715, w - .02, .72, .028, .003); box('oak', 0, .145, .74, w - .02, .02, .26, .002, 1)
    for i, x in enumerate(stations):
        with at(x + .32, .50, .743, 180): monitor('screen_desk')
        with at(x + .30, .72, .743, 180): keyboard()
        with at(x + .02, .74, .743): mouse()
        with at(x - .42, .56, .743): desk_things(i)
        with at(x - .30, .14, 1.036, 0): slab('white_plastic', round_rect(0, 0, .20, .13, .01), 0, .012, .003); slab('dark', round_rect(0, -.005, .17, .085, .006), .012, .002, .0005); tube('dark', path([(.12, .02, .006), (.12, .10, .006), (.02, .17, .004), (.02, .24, -.10)], .03), .0028, 6)


def ceiling_bits(h, pts):
    for x, y, k in pts:
        if k == 'smoke': lathe('white_plastic', x, y, [(.050, 0), (.050, -.012), (.040, -.030), (.022, -.038), (0, -.039)][::-1], 28, h)
        else: lathe('chrome', x, y, [(0, -.045), (.012, -.044), (.004, -.03), (.008, -.012), (.030, -.004), (.032, 0)], 16, h)


def big_screen(name, w=1.45, h=.82):
    """Large display facing -y, lower edge at z = 0."""
    slab_v('dark', w, h, .045, .008, .010); box('dark', 0, .05, h * .2, w * .6, .06, h * .55, .01); q = -.0232; card(name, [(-w / 2 + .012, q, .014), (w / 2 - .012, q, .014), (w / 2 - .012, q, h - .012), (-w / 2 + .012, q, h - .012)])


def sanitizer():
    """Hand rub on a stand."""
    slab('alu', round_rect(0, 0, .30, .30, .04), 0, .010, .004); box('alu', 0, .04, .01, .05, .025, 1.12, .006); box('white_plastic', 0, -.02, .98, .11, .10, .24, .018, 3); box('teal', 0, -.0705, 1.06, .07, .002, .10, .0006, 1); box('dark', 0, -.045, .965, .03, .03, .02, .004); slab('alu', round_rect(0, -.05, .16, .12, .02), .80, .006, .002); tube('alu', [(0, .02, .803), (0, -.0, .803)], .008, 8)


def kiosk():
    """Token machine, picture towards -y."""
    slab('alu', round_rect(0, .05, .46, .40, .03), 0, .014, .004); box('white_plastic', 0, .10, .014, .38, .16, .94, .03, 4); box('teal', 0, .018, .30, .385, .008, .06, .002, 1)
    with at(0, .045, .92, tilt=(-28, 'X')): slab_v('white_plastic', .42, .50, .06, .014, .03); card('screen_kiosk', [(-.18, -.0312, .09), (.18, -.0312, .09), (.18, -.0312, .46), (-.18, -.0312, .46)]); box('dark', 0, -.031, .030, .13, .006, .016, .002, 1)
    with at(0, .012, .925, tilt=(35, 'X')): box('paper', 0, -.02, -.06, .078, .0006, .075, 0)


def medical_hall():
    W, D, H = 14, 9, 3.4; mat('flute', 0x7fa39b, .48, set='paint', max=2048); mat('seat', 0x2f7a7c, .42, set='leather', max=2048); mat('shell', 0xdfe0dc, .42, set='plastic', max=1024); mat('passport', 0x1f3a63, .55, set='leather', bump=.5, max=1024); green()
    for n in ('sign_medical', 'door_1', 'door_2', 'door_3', 'poster_hands', 'poster_dunes', 'poster_steps'): mat('pic_' + n, 0xffffff, .55, pic=n)
    mat('emit_sign', 0xffffff, pic='sign_medical', power=1.25); [mat('screen_' + n, 0xffffff, power=p) for n, p in (('token', 1.5), ('desk', 1.1), ('kiosk', 1.3), ('c1', 1.5), ('c2', 1.5), ('c3', 1.5))]; mat('view_day', 0xffffff, pic='view_clinic', power=1.9)
    shell(W, D, H, holes_w=[(.30, D - .30, .04, 3.05)], holes_n=[(1.75, 2.75, 0, 2.2), (3.55, 4.55, 0, 2.2)], holes_e=[(6.8, 7.8, 0, 2.2)])
    # ceiling: a smooth field with three long light lines, and a wooden raft over the desk
    slab('ceil', [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)], H, .1, r=0, uv='world')
    for x in (-5.2, -2.5, .2, 2.9, 5.6):
        for s in (-1, 1): box('white_plastic', x + s * .067, -1.15, H - .010, .014, 5.62, .012, .002, 1); box('white_plastic', x, -1.15 + s * 2.80, H - .010, .12, .014, .012, .002, 1)
        lamp('emit_panel', x, -1.15, H - .003, .12, 5.58, 9)
    with gang():
        for i in range(24): cell(); box('oak', -.55 + i * .28, 2.62, H - .34, .035, 1.9, .17, .003, 1)
    for y in (1.95, 3.3): box('black_metal', 2.67, y, H - .17, 6.8, .02, .03, .002, 1); [tube('black_metal', [(x, y, H - .14), (x, y, H)], .004, 6) for x in (-.3, 1.7, 3.7, 5.6)]
    for x in (.0, 1.0, 2.6, 4.2, 5.4): downlight('emit_spot', x, 2.2, H - .004); downlight('emit_spot', x, 3.85, H - .004, 18)
    for x in (-6.2, -4.7, -3.0): downlight('emit_spot', x, 3.9, H - .004, 16)
    ceiling_bits(H, [(-3.8, -.5, 'smoke'), (1.5, -.6, 'spr'), (4.3, -.6, 'spr'), (-1.1, .6, 'spr'), (-3.9, 1.8, 'spr'), (4.3, .8, 'smoke')])
    for x, y in ((-1.1, -3.2), (4.3, -3.2)): slab('white_plastic', round_rect(x, y, .60, .60, .01), H - .012, .012, .003); [slab('dark', round_rect(x, y + k * .09, .52, .010, .002), H - .0135, .0015, .0003, 1) for k in range(-2, 3)]
    # back wall
    with at(-1.05, D / 2 - .012): wood_slats('oak', 7.9, 3.02)
    box('alu', 2.9, D / 2 - .02, 3.02, 7.95, .06, .012, .002, 1); area((2.9, D / 2 - .10, 3.06), (7.7, .05), 14, lin_of('emit_cove'), (math.radians(20), 0, 0)); box('emit_cove', 2.9, D / 2 - .035, 3.034, 7.8, .012, .006, 0)
    with at(2.75, D / 2 - .034, 2.24): slab_v('white_plastic', 4.36, .50, .05, .008, .012); card('emit_sign', [(-2.17, -.0262, .012), (2.17, -.0262, .012), (2.17, -.0262, .487), (-2.17, -.0262, .487)])
    with at(2.75, D / 2 - .034 - .012, .0): box('white_plastic', 0, 0, .74, 5.4, .40, .03, .004); box('white_plastic', 0, .0, 0.0, 5.4, .38, .70, .003); [box('dark', -2.7 + i * .6, -.1905, .02, .004, .004, .66, 0) for i in range(1, 9)]; [box('alu', -2.7 + .3 + i * .6, -.20, .60, .16, .012, .012, .004) for i in range(9)]
    with at(5.0, D / 2 - .16, .77): slab_v('white_plastic', .42, .34, .26, .02, .02); box('dark', 0, -.27, .05, .34, .02, .05, .004); box('paper', 0, -.30, .03, .22, .10, .006, .001, 1)
    for i, x in enumerate((.3, .37, .45, .52, .6)): box(['teal', 'paper', 'grey_plastic', 'teal', 'ink_red'][i], x, D / 2 - .15, .77, .055, .25, .31, .003, 1)
    with at(3.95, 4.22, .77): plant('snake', .55, 'pot', 9, .075)
    # desk with three places
    with at(2.75, 2.02): counter(5.6, (-1.75, 0, 1.75))
    for i, x in enumerate((1.0, 2.75, 4.5)):
        with at(x, 2.60, 2.44): slab_v('dark', .46, .30, .03, .005, .008); card(f'screen_c{i + 1}', [(-.22, -.0158, .01), (.22, -.0158, .01), (.22, -.0158, .29), (-.22, -.0158, .29)]); [tube('black_metal', [(s * .16, -.0, .30), (s * .16, -.0, H - 2.44)], .004, 6) for s in (-1, 1)]
    for x in (1.0, 2.75, 4.5):
        with at(x, 3.42, 0, 180 + (x - 2.7) * 8): office_chair()
    # token screen, machine, doors
    with at(-2.15, 3.35, 2.10, 14): big_screen('screen_token'); [tube('black_metal', [(s * .45, .03, .80), (s * .45, .03, 1.3)], .011, 10) for s in (-1, 1)]
    with at(-2.15, 1.75, 0, 200 - 180): kiosk()
    for x, n in ((-4.75, 'door_1'), (-2.95, 'door_2')):
        with at(x, D / 2): door()
        with at(x - .78, D / 2, 1.52): panel_pic('pic_' + n, .30, .30, .008)
    with at(W / 2, -2.8, 0, -90): door()
    with at(W / 2, -2.02, 1.52, -90): panel_pic('pic_door_3', .30, .30, .008)
    with at(W / 2 - .001, .55, 1.62, -90): frame('pic_poster_dunes', 1.8, 1.2, 'oak')
    with at(W / 2, 2.35, .95, -90): panel_pic('pic_poster_steps', 1.35, .76, .010)
    with at(-5.98, D / 2, 1.25): panel_pic('pic_poster_hands', .42, .594, .004)
    # glass front with a sliding door
    gx = -W / 2 - .08
    for i in range(7):
        y = -4.2 + i * 1.4; box('black_metal', gx, y, .04, .14, .055, 3.01, .004)
    for z in (.04, 3.0): box('black_metal', gx, 0, z, .14, 8.45, .05, .004)
    box('black_metal', gx, 0, 2.38, .10, 8.4, .045, .003)
    for i in range(6): y = -3.5 + i * 1.4; box('glass', gx, y, .09, .012, 1.35, 2.29, 0); box('glass', gx, y, 2.425, .012, 1.35, .575, 0); box('glass_frost', gx + .0075, y, .95, .0006, 1.34, .11, 0)
    for y in (-.78, -.62): box('alu', gx + .06, y, .95, .03, .03, .5, .008)
    slab('mat_dark', round_rect(-5.95, -.70, 1.5, 2.3, .02), 0, .010, .004); box('alu', -5.95, -.70, 0, 1.53, 2.33, .006, .002, 1)
    N = 40; RR = 17; pts = [(-W / 2 - 1 - RR * math.cos(t) * .55, RR * 1.05 * math.sin(t)) for t in np.linspace(-1.35, 1.35, N)]
    me = bpy.data.meshes.new('view'); V = [(x, y, z) for x, y in pts for z in (-5.7, 9.9)]; me.from_pydata(V, [], [(2 * i + 2, 2 * i, 2 * i + 1, 2 * i + 3) for i in range(N - 1)]); me.update(); uv = []
    for i in range(N - 1): a, b = i / (N - 1), (i + 1) / (N - 1); uv += [(b, 0), (a, 0), (a, 1), (b, 1)]
    import rooms_kit as K; K._add(me, 'view_day', uv=uv)
    box('stone_out', gx - 2.1, 0, -.12, 4.0, 13, .1, 0)
    area((gx - .25, 0, 1.55), (8.4, 3.0), 3.4, (.93, .97, 1.), (0, math.radians(-90), 0)); sun((.80, .22, -.62), 5.5, soft=.8)
    # seats, plants, small things
    for y in (-2.75, -1.25):
        with at(-3.1, y): beam_seats(5)
    with at(1.45, -2.0, 0): beam_seats(3)
    with at(-.6, -3.72): planter(2.4)
    for x, y, k, h, s in ((-6.45, 3.65, 'fig', 2.05, 2), (6.35, 3.75, 'palm', 1.9, 4), (6.4, -.55, 'fig', 1.7, 7)):
        with at(x, y): plant(k, h, 'pot', s, .23)
    with at(-1.35, 1.25): post((0, -1.5))
    with at(-1.35, -.25): post((1.5, 0))
    with at(.15, -.25): post()
    with at(-.95, 1.9): sanitizer()
    with at(6.62, 1.55): bin_('alu', .15, .55)
    with at(6.55, -1.7, 0, -90): water_cooler()
    for x in (-1.6, 6.0):
        with at(x, D / 2, .30): socket(2)
    with at(1.0, 1.55, 0): slab('teal', round_rect(0, -.42, .9, .06, .01), 0, .0012, 0, uv='world')
    for i, (x, y, p, s) in enumerate(((-3.7, -1.25, 'sit', 4), (-1.9, -1.25, 'sit', 11), (-4.3, -2.75, 'sit', 23), (1.45, -2.0, 'sit', 31))): person(i, x, y, 0, 90, p, s)
    person(7, 4.5, 3.35, 0, -90, 'stand', 15); person(8, 4.45, 1.45, 0, 90, 'stand', 47)
    # the papers on the desk, the receptionist behind it, the visitor first at the machine
    with at(1.0, 2.16, 1.036):
        with moving('papers', air=.4): slab('paper', round_rect(.10, .03, .210, .297, .001), .0002, .0012, .0002, uv='world'); slab('paper', [(.10 + math.cos(.14) * x - math.sin(.14) * y, .025 + math.sin(.14) * x + math.cos(.14) * y) for x, y in ((-.105, -.1485), (.105, -.1485), (.105, .1485), (-.105, .1485))], .0015, .0006, .0001, uv='world'); slab('passport', round_rect(.07, -.02, .088, .125, .006), .0023, .005, .0015)
    go('start', 'clerk', .95, 2.78, -90, 'stand'); go('start', 'hero', 1.0, 1.48, 90, 'stand'); go('token', 'hero', -1.98, 1.26, 110, 'stand'); go('form', 'hero', 1.0, 1.60, 90, 'stand')
    hand('token', 'R', (-2.09, 1.70, 1.24), (-.31, .85, -.35), (-.1, -.35, -.93)); gaze('token', 'hero', (-2.20, 1.88, 1.17))
    hand('form', 'R', (1.16, 1.99, 1.075), (-.25, .95, -.18), (0, -.15, -1)); hand('form', 'L', (.88, 2.52, 1.085), (.35, -.92, -.2), (0, .15, -1), 'clerk'); gaze('form', 'hero', (1.08, 2.17, 1.05)); gaze('form', 'clerk', (1.08, 2.17, 1.05))
    cam('a', (5.75, -3.55, 1.72), (-.35, 1.35, 1.18), 50); cam('b', (.18, 3.05, 1.64), (.98, 1.40, 1.38), 40); cam('c', (1.72, .72, 1.68), (.98, 2.70, 1.38), 42); cam('token', (-.36, .52, 1.66), (-2.0, 2.15, 1.60), 58); cam('form', (-.45, 1.15, 1.62), (1.05, 2.18, 1.13), 46)
    finish('medical-hall', (-W / 2, -D / 2, 0, W / 2, D / 2, H), (1.0, 1.55, 0, 90), range=5, exposure=1.0, bloom=.25, probe=(.2, -.6, 1.7), world=(.35, .45, .6))


def office_chair():
    """Swivel chair, sits towards +y... turned by at()."""
    for i in range(5):
        a = i * 2 * pi / 5; tube('alu', path([(0, 0, .10), (math.cos(a) * .15, math.sin(a) * .15, .095), (math.cos(a) * .29, math.sin(a) * .29, .065)], .04), .018, 10); cyl('rubber', math.cos(a) * .29 - .012, math.sin(a) * .29, .028, .028, .024, 18, .004, 'x')
    cyl('chrome', 0, 0, .10, .025, .30, 20); box('dark', 0, 0, .39, .20, .20, .03, .008); cushion('seat', 0, .02, .398, .48, .46, .07, .03, .012, 9)
    tube('dark', path([(0, -.08, .40), (0, -.27, .42), (0, -.30, .62)], .06), .02, 10)
    with at(0, -.265, .56, tilt=(-8, 'X')): cushion('seat', 0, 0, 0, .44, .06, .46, .028, .012, 9)
    for s in (-1, 1): tube('dark', path([(s * .16, 0, .405), (s * .285, 0, .42), (s * .285, 0, .62)], .04), .013, 10); cushion('dark', s * .285, .02, .62, .07, .24, .028, .012, .002, 5)


def planter(w):
    """Low trough with upright blades."""
    slab('pot', round_rect(0, 0, w, .34, .04), 0, .46, .008); slab('soil', round_rect(0, 0, w - .05, .29, .02), .455, .012, .002); g = np.random.default_rng(8)
    for i in range(46): leaf('leaf', (g.uniform(-w / 2 + .1, w / 2 - .1), g.uniform(-.10, .10), .45), g.uniform(0, 360), g.uniform(74, 88), g.uniform(.45, .85), g.uniform(.05, .075), .2, .32, 7, 2.6)


def water_cooler():
    box('white_plastic', 0, 0, .02, .31, .32, 1.02, .018, 3); box('dark', 0, -.150, .66, .24, .03, .24, .006); box('grey_plastic', 0, -.175, .655, .22, .06, .012, .004)
    for s, m in ((-1, 'ink_blue'), (1, 'ink_red')): box(m, s * .05, -.172, .845, .035, .02, .035, .006); cyl('grey_plastic', s * .05, -.175, .81, .010, .035, 12)
    lathe('glass_bottle', 0, 0, [(.05, 1.03), (.12, 1.07), (.135, 1.10), (.135, 1.19), (.130, 1.20), (.135, 1.21), (.135, 1.36), (.11, 1.40), (0, 1.405)], 36); [box('rubber', a * .12, b * .12, 0, .03, .03, .022, .004) for a in (-1, 1) for b in (-1, 1)]


def cabinets(w, d=.60, n=None, top='quartz', front='front', h=.87, sink=None):
    """Base units along x, their back at y = 0, fronts look along -y."""
    n = n or round(w / .5); box('dark', w / 2, -d / 2 + .02, 0, w - .02, d - .08, .09, .002, 1); box('white_plastic', w / 2, -d / 2 + .012, .09, w, d - .026, h - .125, .001, 1); q = w / n
    for i in range(n):
        x = (i + .5) * q
        if i % 3 == 1:
            for k, (z, hh) in enumerate(((.095, .27), (.369, .27), (.643, .19))): box(front, x, -d + .009, z, q - .004, .018, hh, .0025); tube('chrome', path([(x - .07, -d, z + hh - .05), (x - .07, -d - .028, z + hh - .05), (x + .07, -d - .028, z + hh - .05), (x + .07, -d, z + hh - .05)], .012), .005, 8)
        else: box(front, x, -d + .009, .095, q - .004, .018, .738, .0025); s = 1 if i % 2 else -1; X = x + s * (q / 2 - .05); tube('chrome', path([(X, -d, .62), (X, -d - .028, .62), (X, -d - .028, .76), (X, -d, .76)], .012), .005, 8)
    if sink is None: box(top, w / 2, -d / 2 - .01, h - .035, w + .01, d + .02, .035, .004)
    else:
        a, b, c, e = sink - .22, sink + .22, -d + .12, -.14; box(top, a / 2, -d / 2 - .01, h - .035, a, d + .02, .035, .003); box(top, (b + w) / 2, -d / 2 - .01, h - .035, w - b, d + .02, .035, .003); box(top, sink, (c - d - .02) / 2, h - .035, b - a, c + d + .02, .035, .003); box(top, sink, e / 2, h - .035, b - a, -e, .035, .003)
        box('steel', sink, (c + e) / 2, h - .22, b - a, e - c, .006, .001); [box('steel', X, (c + e) / 2, h - .22, .005, e - c, .21, .001) for X in (a + .0025, b - .0025)]; [box('steel', sink, Y, h - .22, b - a, .005, .21, .001) for Y in (c + .0025, e - .0025)]; cyl('chrome', sink, (c + e) / 2, h - .214, .028, .004, 24, .001)
        tube('chrome', path([(sink, -.08, h), (sink, -.08, h + .26), (sink, -.27, h + .26), (sink, -.27, h + .17)], .07), .012, 14); cyl('chrome', sink, -.08, h, .024, .03, 24); tube('chrome', [(sink + .02, -.08, h + .06), (sink + .11, -.10, h + .09)], .006, 10)


def uppers(w, z=1.45, h=.68, d=.34, n=None, front='front'):
    n = n or round(w / .5); q = w / n; box('white_plastic', w / 2, -d / 2 + .01, z, w, d - .022, h, .001, 1)
    for i in range(n): box(front, (i + .5) * q, -d + .009, z - .012, q - .004, .018, h + .012, .0025)
    box('emit_strip', w / 2, -.10, z - .008, w - .1, .016, .006, 0); area((w / 2, -.10, z - .014), (w - .1, .04), 11, lin_of('emit_strip'))


def tube_rack(n=6, m=2):
    """Rack with empty sample tubes, caps in several colours."""
    W, D = n * .024 + .02, m * .026 + .016; slab('white_plastic', round_rect(0, 0, W, D, .006), 0, .012, .002); slab('white_plastic', round_rect(0, 0, W, D, .006), .055, .005, .001); [box('white_plastic', s * (W / 2 - .003), 0, .01, .006, D - .006, .05, .001, 1) for s in (-1, 1)]
    for i in range(n):
        for j in range(m): x, y = (i - (n - 1) / 2) * .024, (j - (m - 1) / 2) * .026; cyl('tube_clear', x, y, .012, .0062, .072, 14, .002); cyl(('cap_red', 'cap_violet', 'cap_gold', 'cap_blue')[(i // 2 + j) % 4], x, y, .078, .0082, .019, 16, .002)


def sharps():
    """Yellow box for used needles."""
    rings('sharps', [[(a, b, z) for a, b in round_rect(0, 0, w, d, .02, 5)] for z, w, d in ((0, .15, .11), (.004, .156, .116), (.19, .176, .134), (.194, .172, .13))]); slab('cap_red', round_rect(0, 0, .184, .142, .024), .188, .026, .008); slab('dark', round_rect(.02, 0, .07, .05, .02), .2142, .001, 0); box('paper', 0, -.0655, .06, .10, .003, .075, .001, 1); box('dark', 0, -.0672, .10, .07, .0012, .012, 0)


def glove_boxes():
    for i, c in enumerate(('teal', 'cap_violet', 'ink_blue')): x = (i - 1) * .135; box('paper', x, -.042, 0, .125, .084, .23, .002, 1); box(c, x, -.0846, .015, .115, .001, .06, 0); box('dark', x, -.0846, .115, .05, .0012, .07, .0005, 1); cushion('glove', x, -.088, .125, .035, .03, .05, .012, .004, 4)
    box('steel', 0, -.045, -.004, .42, .095, .004, .001, 1); box('steel', 0, -.092, -.004, .42, .002, .04, .0005, 1)


def curtain(w, h, m='cloth', folds=9, amp=.045, z=.25):
    """Hanging cloth along x."""
    n = folds * 12; g = np.random.default_rng(3); ph = np.cumsum(g.uniform(.8, 1.2, n + 1)) * 2 * pi * folds / n; V = []; X = np.linspace(0, w, n + 1); Z = np.linspace(z, h, 9)
    for zz in Z:
        k = .55 + .45 * (h - zz) / (h - z)
        for x, p in zip(X, ph): V.append((x + .012 * math.sin(2 * p) * k, amp * k * math.sin(p) + .006 * math.sin(p * .37 + zz * 3), zz))
    me = bpy.data.meshes.new('cur'); b = n + 1; me.from_pydata(V, [], [(i * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j) for i in range(8) for j in range(n)]); me.update(); L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff([amp * math.sin(p) for p in ph])))]); uv = []
    for f in me.polygons:
        for v in f.vertices: uv.append((L[v % b], Z[v // b]))
    import rooms_kit as K; K._add(me, m, uv=uv)
    for i in range(folds * 2 + 1): x = i * w / (folds * 2); cyl('chrome', x, 0, h - .004, .006, .03, 10, .001)


def rail(pts, z, H):
    tube('alu', [(x, y, z) for x, y in pts], .012, 12)
    for x, y in (pts[0], pts[len(pts) // 2], pts[-1]): tube('alu', [(x, y, z), (x, y, H)], .006, 8); cyl('white_plastic', x, y, H - .008, .022, .008, 20, .002)


def draw_chair():
    """Chair for blood samples: the person looks along +y, seat 46 cm, wide arm rests. The right one carries the cushion."""
    slab('steel', round_rect(0, -.02, .56, .60, .08), .018, .022, .006); [cyl('rubber', x, y, 0, .026, .02, 16) for x in (-.22, .22) for y in (-.26, .22)]; box('white_plastic', 0, -.03, .04, .30, .34, .26, .03, 4); box('dark', 0, -.03, .30, .22, .26, .05, .01)
    cushion('chair', 0, .0, .355, .54, .54, .10, .04, .014, 12)
    with at(0, -.275, .43, tilt=(-12, 'X')): cushion('chair', 0, 0, 0, .52, .095, .62, .04, .016, 12); box('white_plastic', 0, -.055, .06, .46, .03, .48, .012)
    with at(0, -.40, 1.03, tilt=(-12, 'X')): cushion('chair', 0, 0, 0, .30, .09, .17, .035, .01, 8)
    for s in (-1, 1):
        tube('chrome', path([(s * .20, -.10, .32), (s * .34, -.10, .32), (s * .34, -.10, .69)], .05), .014, 14); y1 = .47 if s > 0 else .30; box('dark', s * .335, (y1 - .20) / 2, .672, .14, y1 + .16, .018, .006); cushion('chair', s * .335, (y1 - .20) / 2, .688, .175, y1 + .20, .052, .022, .005, 9)
    cushion('pad_white', .335, .33, .738, .15, .21, .036, .016, .004, 8)


def stool(h=.46, m='chair'):
    for i in range(5): a = i * 2 * pi / 5 + .3; tube('chrome', [(0, 0, .085), (math.cos(a) * .13, math.sin(a) * .13, .08), (math.cos(a) * .24, math.sin(a) * .24, .06)], .013, 10); cyl('rubber', math.cos(a) * .24 - .011, math.sin(a) * .24, .026, .026, .022, 16, .004, 'x')
    cyl('chrome', 0, 0, .085, .023, h - .17, 20); cyl('dark', 0, 0, h - .09, .09, .025, 24); lathe(m, 0, 0, [(.14, h - .068), (.176, h - .06), (.186, h - .036), (.182, h - .014), (.165, h - .003), (.10, h + .001), (0, h + .002)], 44)


def trolley(w=.55, d=.42):
    for x in (-w / 2, w / 2):
        for y in (-d / 2, d / 2): tube('steel', [(x, y, .07), (x, y, .92)], .011, 12); cyl('rubber', x - .01, y, .036, .036, .02, 18, .004, 'x'); cyl('dark', x, y, .92, .013, .012, 14, .003)
    for z in (.20, .80): slab('steel', round_rect(0, 0, w + .01, d + .01, .015), z, .014, .004); [tube('steel', [(-w / 2, y, z + .05), (w / 2, y, z + .05)], .004, 8) for y in (-d / 2, d / 2)]; [tube('steel', [(x, -d / 2, z + .05), (x, d / 2, z + .05)], .004, 8) for x in (-w / 2, w / 2)]
    box('white_plastic', 0, 0, .52, w - .03, d - .02, .26, .006); [box('teal', 0, -d / 2 + .004, .53 + i * .12, w - .05, .012, .11, .003) for i in range(2)]; [box('chrome', 0, -d / 2 - .010, .60 + i * .12, .14, .012, .012, .004) for i in range(2)]


def clinic_mats():
    mat('front', 0xe3e6e2, .38, set='paint', bump=.5, max=1024); mat('chair', 0x2b6f79, .38, set='leather', max=2048); mat('pad_white', 0xe8ecec, .5, set='leather', bump=.4, max=1024); mat('tube_clear', 0xdfe8ea, .12); mat('glove', 0x6f9fd0, .5); mat('sharps', 0xf0bd1e, .38, set='plastic', max=1024); mat('cloth', 0x8fb9b4, .9, set='fabric', two=True, max=1024); mat('emit_strip', 0xfff1da, power=6); mat('boards', 0xf0efea, .86, set='ceiling', max=1024); mat('vinyl', 0xb9bfb8, .30, set='vinyl', mirror=1, max=2048); mat('wtile', 0xe9ece8, .14, set='wall_tile', max=2048); mat('blind', 0xf2f0ea, .7, two=True)
    for n, c in dict(cap_red=0xc0392f, cap_violet=0x7a4c9c, cap_gold=0xd6a02c, cap_blue=0x3c79c0).items(): mat(n, c, .36)


def shade_window(w, h, z0, L=4.5, name='view_blind_day'):
    """Window with a drawn roller blind, faces -y. The day glows through the cloth."""
    f = .05
    for x in (-w / 2 + f / 2, w / 2 - f / 2): box('alu', x, .06, z0, f, .06, h, .004)
    for z in (z0, z0 + h - f): box('alu', 0, .06, z, w - 2 * f, .06, f, .004)
    box('quartz', 0, .045, z0 - .03, w + .06, .17, .03, .004); card(name, [(-w / 2 + .06, .075, z0 + .05), (w / 2 - .06, .075, z0 + .05), (w / 2 - .06, .075, z0 + h - .05), (-w / 2 + .06, .075, z0 + h - .05)]); n = int((h - .12) / .024)
    with gang():
      for i in range(n):
        cell()
        with at(0, .030, z0 + .05 + i * .024, tilt=(38, 'X')): box('blind', 0, 0, 0, w - .07, .024, .0009, 0)
    box('blind', 0, .03, z0 + h - .05, w - .05, .04, .05, .004); [tube('blind', [(x, .018, z0 + .03), (x, .018, z0 + h - .05)], .0012, 5) for x in (-w / 3, w / 3)]
    area((0, -.03, z0 + h / 2), (w - .1, h - .1), L, (.90, .96, 1.), (math.radians(-90), 0, 0))


def blood_room():
    X0, X1, Y0, Y1, H = -1.95, 2.05, -1.75, 2.15, 2.7; W, D, cx, cy = X1 - X0, Y1 - Y0, (X0 + X1) / 2, (Y0 + Y1) / 2; clinic_mats(); green(); mat('pic_hands', 0xffffff, .5, pic='poster_hands'); mat('pic_door_1', 0xffffff, .5, pic='door_1'); mat('pic_dunes', 0xffffff, .55, pic='poster_dunes'); mat('screen_lab', 0xffffff, power=1.15); mat('view_blind_day', 0xe6f1fa, power=2.4); mat('sage', 0x9db8ae, .7, set='paint', macro=.25, max=2048); mat('emit_panel', 0xfff4e2, power=5.5) if 'emit_panel' not in MATS else None; mat('band', 0x2f66c4, .6); mat('plaster', 0xe2b48c, .75, two=True); mat('pad_dot', 0xf4e9dc, .8)
    with at(cx, cy):
        shell(W, D, H, holes_e=[(.95, 2.55, .95, 2.15)], holes_s=[(.375, 1.385, 0, 2.17)], floor='vinyl', skirt='white_plastic', walls=dict(e='sage')); tile_ceiling(W, D, H, [(-.75, -.75), (.95, -.75), (-.75, .95), (.95, .95)], 6.5)
    with at(X1, Y1 - 1.75, 0, -90): shade_window(1.6, 1.2, .95)
    with at(X1 - .88, Y0, 0, 180): door(.96, 2.15, 'oak', window=True)
    # work top with sink on the north wall
    with at(X0 + .02, Y1, 0): cabinets(2.45, sink=.50); box('wtile', 1.24, -.004, .87, 2.46, .008, .58, 0, 1, uv='world')
    with at(X0 + .02, Y1, 0): uppers(2.45)
    with at(X0 + 1.02, Y1 - .20, .87): tube_rack(8, 3)
    with at(X0 + 1.33, Y1 - .24, .87): tube_rack(6, 2)
    with at(X0 + 1.72, Y1 - .26, .87): centrifuge()
    with at(X0 + 2.22, Y1 - .22, .87, 0): monitor('screen_lab', .42, .26)
    with at(X0 + 2.20, Y1 - .46, .87): keyboard(.34, .11)
    with at(X0 + .17, Y1 - .10, .87): soap()
    with at(X0 + .86, Y1 - .13, .87): soap('cap_blue')
    with at(X1 - .32, Y1 - .34, 0): fridge()
    # seat, stool, trolley
    with at(1.05, .25, 0, 90): draw_chair()
    with at(.68, 1.10): stool()
    with at(1.34, 1.30, 0, 0): trolley()
    with at(1.20, 1.30, .814): sharps()
    with at(1.42, 1.22, .814, 12): tube_rack(5, 2)
    with at(1.45, 1.38, .814, -8): slab('steel', round_rect(0, 0, .19, .11, .02), 0, .006, .002); [cushion('pad_dot', -.05 + i * .032, .0, .006, .026, .026, .012, .006, .001, 3) for i in range(4)]
    # west side: curtain, poster, gloves, bin
    rail([(X0 + .16, y) for y in np.linspace(-1.55, 1.30, 7)], 2.16, H)
    with at(X0 + .16, -1.50, 0, 90): curtain(1.15, 2.14)
    with at(X0, .50, 1.18, 90): panel_pic('pic_hands', .46, .65, .004)
    with at(X0, 1.12, 1.25, 90): glove_boxes()
    with at(X0 + .24, .92): bin_('steel', .14, .46)
    with at(.35, Y0, 1.62, 180): frame('pic_dunes', .90, .60, 'oak')
    with at(-1.05, Y0 + .30, 0, 0): beam_seats_one()
    with at(-.32, Y0, .30, 180): socket(2)
    with at(X1, -1.05, 1.16, -90): sani_wall()
    with at(X1 - .27, -1.38): plant('snake', 1.05, 'pot', 5, .15)
    with at(X1, .75 - 1.75, 2.18, -90): clock(.14)
    ceiling_bits(H, [(.1, .1, 'spr'), (-.4, 1.2, 'smoke')])
    # what the nurse does: band, then the plaster on the back of the hand
    with at(1.05, .25, 0, 90):
        with moving('band', air=.25): a = np.linspace(0, 2 * pi, 28, endpoint=False); rings('band', [[(.320 + (r + .002) * math.cos(t), y, .827 + (r - .006) * math.sin(t)) for t in a[::-1]] for y, r in ((.156, .048), (.158, .0515), (.182, .0515), (.184, .048))], caps=(False, False))
        with moving('plaster', air=.25):
            for m, hw, hl, dz in (('plaster', .010, .027, 0), ('pad_dot', .0092, .009, .0006)):
                R = [[(.330 + x, .330 + y, .8342 + dz - 11 * x * x) for x in np.linspace(-hl, hl, 9)] for y in np.linspace(-hw, hw, 3)]; me = bpy.data.meshes.new('pl'); me.from_pydata([q for r in R for q in r], [], [(i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j) for i in range(2) for j in range(8)]); me.update(); import rooms_kit as K; K._add(me, m, uv=[(0, 0)] * 64)
    for st in ('cushion', 'tourniquet', 'sample', 'plaster'): hand(st, 'R', (.76, .578, .812), (-1, .02, .16), (-.16, 0, -1))
    hand('tourniquet', 'R', (.66, .73, .90), (.75, -.65, -.25), (0, -.2, -1), 'clerk'); hand('tourniquet', 'L', (.96, .74, .90), (-.45, -.85, -.25), (0, -.2, -1), 'clerk')
    for st in ('sample', 'plaster'): hand(st, 'R', (.60, .72, .89), (.5, -.82, -.28), (.2, -.2, -1), 'clerk'); hand(st, 'L', (.88, .72, .90), (-.35, -.9, -.25), (0, -.2, -1), 'clerk')
    [gaze(n, 'clerk', (.68, .58, .84)) for n in ('tourniquet', 'sample', 'plaster')]; [gaze(n, 'hero', (.70, .58, .84)) for n in ('cushion', 'plaster')]; go('sit', 'hero', 1.05, .25, 180, 'sit'); go('sit', 'clerk', .68, 1.10, -90, 'sit')
    cam('a', (-1.62, -1.42, 1.62), (.62, .85, 1.02), 52); cam('b', (-1.45, 1.20, 1.48), (.45, .22, 1.12), 44); cam('c', (-1.15, -1.15, 1.52), (.45, 1.15, 1.20), 42); [cam(n, (-.30, .05, 1.58), (.76, .72, .98), 45) for n in ('cushion', 'tourniquet', 'sample', 'plaster')]
    finish('blood-room', (X0, Y0, 0, X1, Y1, H), (0, 0, 0, 90), range=4, exposure=1., bloom=.15, probe=(-.2, .1, 1.5))


def soap(m='teal'):
    lathe(m, 0, 0, [(.032, 0), (.035, .004), (.035, .12), (.03, .135), (.014, .142), (.014, .155)], 28); lathe('white_plastic', 0, 0, [(.016, .155), (.016, .17), (.005, .172), (.005, .19), (.010, .192), (.010, .20), (0, .201)], 20); tube('white_plastic', [(0, 0, .196), (0, -.045, .192)], .005, 8); box('paper', 0, -.0348, .03, .045, .002, .07, 0, 1)


def centrifuge():
    box('white_plastic', 0, 0, .012, .30, .34, .15, .03, 4); lathe('white_plastic', 0, .03, [(.135, .155), (.135, .175), (.12, .20), (.06, .214), (0, .216)], 44); lathe('glass_dark', 0, .03, [(.05, .2155), (.03, .2175), (0, .218)], 30); box('dark', .04, -.166, .05, .13, .008, .06, .003); box('emit_led', .065, -.171, .075, .05, .001, .016, 0); cyl('grey_plastic', -.09, -.182, .08, .018, .016, 20, .003, 'y'); [box('rubber', a * .11, b * .13, 0, .025, .025, .014, .003) for a in (-1, 1) for b in (-1, 1)]


def fridge():
    """Lab fridge with a glass door."""
    w, d, h = .58, .58, 1.62
    for x in (-w / 2 + .02, w / 2 - .02): box('white_plastic', x, 0, .06, .04, d, h - .06, .004)
    box('white_plastic', 0, d / 2 - .02, .06, w - .08, .04, h - .06, .001); box('white_plastic', 0, 0, .06, w - .08, d, .10, .002); box('white_plastic', 0, 0, h - .16, w, d + .002, .16, .006); box('dark', 0, 0, 0, w - .04, d - .05, .06, .002); box('dark', .14, -d / 2 - .002, h - .11, .14, .004, .06, .002); box('emit_led', .14, -d / 2 - .005, h - .095, .07, .001, .024, 0)
    f = .045
    for x in (-w / 2 + f / 2 + .002, w / 2 - f / 2 - .002): box('alu', x, -d / 2 - .02, .08, f, .035, h - .26, .004)
    for z in (.08, h - .18 - f): box('alu', 0, -d / 2 - .02, z, w - 2 * f, .035, f, .004)
    box('glass', 0, -d / 2 - .02, .12, w - 2 * f, .006, h - .34, 0); tube('chrome', path([(-w / 2 + .03, -d / 2 - .035, .75), (-w / 2 + .03, -d / 2 - .075, .75), (-w / 2 + .03, -d / 2 - .075, 1.05), (-w / 2 + .03, -d / 2 - .035, 1.05)], .02), .008, 10); box('emit_strip', 0, -.18, h - .172, w - .14, .02, .008, 0); area((0, -.12, h - .18), (w - .14, .22), 5, lin_of('emit_strip')); g = np.random.default_rng(6)
    for k in range(4):
        z = .20 + k * .32; box('steel', 0, 0, z, w - .09, d - .10, .008, .002, 1); x = -w / 2 + .10
        while x < w / 2 - .13: ww = g.uniform(.07, .13); hh = g.uniform(.09, .19); box(('paper', 'cap_blue', 'teal', 'paper', 'cap_gold')[g.integers(5)], x + ww / 2, -.03 + g.uniform(-.03, .03), z + .008, ww, .16, hh, .002, 1); x += ww + g.uniform(.008, .03)


def sani_wall():
    box('white_plastic', 0, -.05, 0, .11, .10, .25, .018, 3); box('teal', 0, -.1005, .10, .07, .002, .09, .0006, 1); box('dark', 0, -.06, -.014, .03, .03, .02, .004); slab('white_plastic', round_rect(0, -.06, .13, .10, .015), -.17, .006, .002); box('white_plastic', 0, -.004, -.17, .05, .008, .18, .002, 1)


def beam_seats_one():
    """One chair for a visitor's bag and jacket."""
    for x in (-.21, .21): tube('chrome', path([(x, .20, .008), (x, .22, .43), (x, -.20, .43), (x, -.27, .84)], .05), .010, 12); tube('chrome', path([(x, -.24, .008), (x, -.17, .43)], .05), .010, 12); [cyl('rubber', x, y, 0, .014, .012, 14) for y in (.20, -.24)]
    cushion('chair', 0, .02, .43, .44, .43, .045, .018, .006, 8)
    with at(0, -.245, .56, tilt=(-9, 'X')): cushion('chair', 0, 0, 0, .43, .035, .28, .015, .006, 8)


def xray_room():
    X0, X1, Y0, Y1, H = -2.75, 1.35, -1.55, 1.95, 2.9; W, D, cx, cy = X1 - X0, Y1 - Y0, (X0 + X1) / 2, (Y0 + Y1) / 2; clinic_mats(); mat('screen_console', 0xffffff, power=1.2); mat('screen_wall', 0xffffff, power=1.1); mat('pic_rays', 0xffffff, .4, pic='sign_rays'); mat('pic_door_2', 0xffffff, .5, pic='door_2'); mat('pic_dunes', 0xffffff, .55, pic='poster_dunes'); mat('screen_warn', 0xffffff, power=1.); mat('warn_box', 0x2b2d30, .4, set='plastic', max=1024); mat('glass_lead', 0xd8ecc8, .03, alpha=.12); mat('enamel', 0xdfe3e4, .28, set='plastic', bump=.4, max=2048); mat('deep', 0x2f5b72, .5, set='paint', max=2048); mat('emit_beam', 0xfff2c4, power=3.); mat('apron', 0x31506e, .55, set='leather', max=1024); mat('emit_dim', 0xffe9cc, power=2.5)
    wx0, wx1 = -2.45, -1.25
    with at(cx, cy): shell(W, D, H, holes_s=[(X1 - wx1, X1 - wx0, 1.02, 2.02), (1.155, 2.145, 0, 2.17)], floor='vinyl', skirt='white_plastic', walls=dict(e='deep')); tile_ceiling(W, D, H, [(-1.35, .6), (.45, .6), (-1.35, -.9), (.45, -.9)], 11)
    # room behind the lead glass
    B0 = Y0 - 1.75
    slab('vinyl', [(X0, B0), (.2, B0), (.2, Y0 - .12), (X0, Y0 - .12)], -.1, .1, r=0, uv='world'); wall('wall', (.2, B0), (.2, Y0 - .12), H); wall('wall', (X0, Y0 - .12), (X0, B0), H); wall('deep', (X0, B0), (.2, B0), H)
    slab('ceil', [(X0, B0), (.2, B0), (.2, Y0 - .12), (X0, Y0 - .12)], H, .06, r=0, uv='world'); lamp('emit_dim', (X0 + .2) / 2, B0 + .85, H - .004, 1.2, .3, 8)
    with at((wx0 + wx1) / 2, Y0): f = .06; [box('steel', s * (.60 - f / 2 + .03), -.06, .99, f, .19, 1.06, .004) for s in (-1, 1)]; [box('steel', 0, -.06, z, 1.20 - .0, .19, f, .004) for z in (.99, 1.99)]; box('glass_lead', 0, -.06, 1.05, 1.14, .022, .94, 0)
    with at((wx0 + wx1) / 2, Y0 - .16, 0, 0): slab('white_plastic', [(-.85, -.62), (.85, -.62), (.85, -.02), (-.85, -.02)], .72, .03, .004); [box('alu', x, -.32, 0, .05, .50, .72, .004) for x in (-.78, .78)]
    with at((wx0 + wx1) / 2 + .42, Y0 - .32, .75, 200): monitor('screen_console', .46, .28)
    with at((wx0 + wx1) / 2 - .05, Y0 - .45, .75, 180): keyboard(.36, .12)
    with at(-.62, B0 + .02, 1.25, 180): panel_pic('pic_dunes', .9, .6, .01)
    # warning lamp over the window, door to the hall
    with at((wx0 + wx1) / 2, Y0, 2.17, 180): box('warn_box', 0, -.045, 0, .46, .09, .17, .012); card('screen_warn', [(-.205, -.0912, .022), (.205, -.0912, .022), (.205, -.0912, .148), (-.205, -.0912, .148)])
    with at(X0 + 2.45, Y0, 0, 180): door(.94, 2.15, 'enamel')
    with at(-1.03, Y0, 1.50, 180): panel_pic('pic_door_2', .26, .26, .006)
    with at(X0 + 2.45, Y0 + .012, 1.62, 180): card('pic_rays', [(-.13, 0, -.115), (.13, 0, -.115), (.13, 0, .115), (-.13, 0, .115)])
    # wall stand: the plate in front of the chest
    with at(.98, 0, 0): box('enamel', .15, 0, 0, .26, .52, .035, .012); box('enamel', .16, 0, .03, .13, .20, 2.12, .018, 3); [box('steel', .088, s * .055, .06, .012, .018, 2.02, .002) for s in (-1, 1)]; box('carbon', .16, 0, 2.15, .13, .20, .03, .008)
    with at(.98, 0, 1.0):
        box('grey_plastic', .035, 0, .18, .13, .24, .24, .012); box('enamel', -.085, 0, .02, .12, .50, .52, .022, 4); q = -.1458; box('carbon', -.1425, 0, .045, .006, .44, .47, .0025); [box('white_plastic', q, 0, .275 + s * .15, .0008, .30, .0025, 0) for s in (-1, 1)]; [box('white_plastic', q, s * .15, .127, .0008, .0025, .30, 0) for s in (-1, 1)]; box('white_plastic', q, 0, .10, .0008, .002, .36, 0); box('white_plastic', q, 0, .277, .0008, .36, .002, 0)
        cushion('apron', -.085, 0, .540, .11, .17, .045, .018, .004, 7)
        for s in (-1, 1): tube('chrome', path([(-.06, s * .25, .14), (-.06, s * .33, .14), (-.06, s * .33, .40), (-.06, s * .25, .40)], .05), .012, 12); tube('rubber', [(-.06, s * .33, .20), (-.06, s * .33, .34)], .016, 12)
        box('emit_led', -.146, .21, .52, .001, .012, .006, 0)
    # ceiling rails and the tube on its column
    for y in (-1.25, 1.55): box('alu', -1.05, y, H - .055, 2.9, .07, .05, .006)
    with moving('gantry', (0, 0, 0)):
        gx, gy = -1.55, -1.08; box('enamel', gx, .15, H - .115, .20, 2.95, .06, .012)
    with moving('tube', (0, 0, 0)):
        with at(gx, gy, 0): box('enamel', 0, 0, H - .22, .34, .36, .11, .02); [box(m, 0, 0, z, w, w, h, .008) for m, z, w, h in (('enamel', 2.32, .20, .40), ('alu', 1.98, .165, .36), ('enamel', 1.66, .13, .36))]; box('enamel', 0, 0, 1.52, .15, .15, .16, .02)
        with at(gx, gy, 1.40): cyl('enamel', 0, -.24, 0, .095, .48, 44, .02, 'y'); cyl('carbon', 0, -.275, 0, .07, .04, 36, .008, 'y'); cyl('carbon', 0, .235, 0, .07, .04, 36, .008, 'y'); box('enamel', .10, 0, -.075, .08, .19, .15, .012); box('enamel', .20, 0, -.10, .15, .22, .20, .016, 3); box('glass_dark', .2765, 0, -.07, .003, .14, .14, .001); cyl('chrome', .20, .108, .0, .016, .02, 20, .003, 'y'); cyl('chrome', .20, .108, -.05, .016, .02, 20, .003, 'y'); tube('chrome', path([(-.02, -.19, .09), (-.02, -.19, .20), (-.02, .19, .20), (-.02, .19, .09)], .04), .011, 12); box('carbon', -.115, 0, .02, .05, .26, .17, .012); card('screen_tube', [(-.1408, .105, .035), (-.1408, -.105, .035), (-.1408, -.105, .175), (-.1408, .105, .175)])
        tube('rubber', path([(gx, gy - .28, 1.42), (gx, gy - .36, 1.50), (gx - .10, gy - .30, 1.95), (gx - .12, gy - .12, 2.45), (gx - .05, gy - .10, H - .2)], .15), .017, 12)
    swing('tube', 'act_stand', [(0, {}), (.35, {}), (2.1, dict(location=(0, 1.08, 0)))]); swing('tube', 'act_done', [(0, dict(location=(0, 1.08, 0))), (1.7, {})])
    # aprons on hooks, bench, bin, plant pictures
    with at(X0, .95, 0, 90):
        box('steel', 0, -.012, 1.62, .80, .02, .05, .004)
        for i, m in enumerate(('apron', 'chair')): x = -.2 + i * .4; tube('chrome', path([(x - .12, -.02, 1.65), (x - .12, -.10, 1.65), (x - .12, -.10, 1.69)], .02), .006, 8); tube('chrome', path([(x + .12, -.02, 1.65), (x + .12, -.10, 1.65), (x + .12, -.10, 1.69)], .02), .006, 8); hang_apron(x, m)
    with at(-.55, Y1 - .27, 0, 180): bench(1.5)
    with at(-.55, Y1, 1.55, 0): slab_v('dark', 1.12, .64, .035, .006, .008); card('screen_wall', [(-.55, -.0182, .012), (.55, -.0182, .012), (.55, -.0182, .628), (-.55, -.0182, .628)])
    with at(.62, Y1 - .22): bin_('steel', .14, .46)
    with at(X1, 1.35, 1.10, -90): sani_wall()
    with at(X1, 1.35, .30, -90): socket(2)
    with at(X0, -.62, 1.15, 90): glove_boxes()
    ceiling_bits(H, [(-.55, .1, 'smoke')])
    slab('teal', [(-.24, -.30), (.14, -.30), (.14, .30), (-.24, .30)], 0, .0012, 0, uv='world'); [slab('paper', [(x + .02 + .075 * math.cos(a) * 1.55, y + .036 * math.sin(a)) for a in np.linspace(0, 2 * pi, 20, endpoint=False)], .0012, .0004, 0) for x in (.02,) for y in (-.09, .09)]
    go('stand', 'hero', .66, 0, 0, 'stand'); go('stand', 'clerk', .02, .72, -35, 'talk'); go('hold', 'hero', .66, 0, 0, 'stand'); go('hold', 'clerk', (wx0 + wx1) / 2 - .05, Y0 - 1.0, 90, 'stand'); go('done', 'hero', 0, 0, 180, 'listen'); go('done', 'clerk', -1.1, .55, -25, 'talk')
    for st in ('stand', 'hold'): [hand(st, k, (.90, -s * .325, 1.235), (.25, 0, 1), (-s * .2, s * 1., 0)) for k, s in (('L', -1), ('R', 1))]
    cam('a', (-2.52, 1.72, 1.70), (-.10, -.32, 1.12), 56); cam('b', (.72, 1.62, 1.55), (-.42, -.05, 1.28), 46); cam('c', (.72, -1.18, 1.56), (-1.05, .10, 1.26), 46); cam('stand', (-1.95, 1.05, 1.62), (.50, .18, 1.22), 46); cam('hold', (-2.0, 1.66, 1.62), (-.85, -.75, 1.30), 52); cam('done', (.95, 1.45, 1.58), (-.55, .10, 1.30), 50)
    finish('xray-room', (X0, Y0, 0, X1, Y1, H), (0, 0, 0, 0), range=5, exposure=1., bloom=.35, probe=(-.6, .5, 1.5))


def hang_apron(x, m):
    """Lead apron on two hooks: heavy cloth with a neck."""
    zs = np.linspace(.62, 1.70, 13); R = []
    for z in zs: u = (z - .62) / 1.08; w = .30 - .10 * max(0, (u - .6) / .4) ** 1.3; R.append([(x + a * w, -.075 - .035 * math.cos(b) - .012 * math.sin(a * 7 + z * 2) * (1 - u), z) for a, b in [(math.cos(t), t * 1.) for t in np.linspace(0, 2 * pi, 26, endpoint=False)]])
    R = [[(q[0], -.085 - .028 * math.sin(t) - .010 * math.sin((q[0] - x) * 26 + 1), q[2]) for q, t in zip(r, np.linspace(0, 2 * pi, 26, endpoint=False))][::-1] for r in R]; rings(m, R)
    box('white_plastic', x, -.122, 1.02, .12, .004, .012, .001, 1)


def bench(w):
    """Low bench with a soft top, stands along x, front +y."""
    [tube('chrome', path([(x, -.17, .008), (x, -.17, .39), (x, .17, .39), (x, .17, .008)], .04), .014, 12) for x in (-w / 2 + .12, w / 2 - .12)]; box('dark', 0, 0, .385, w - .06, .36, .02, .004); cushion('chair', 0, 0, .403, w, .42, .07, .03, .008, 12)


def id_counter():
    X0, X1, Y0, Y1, H = -4.2, 3.8, -3.6, 3.0, 3.2; W, D, cx, cy = X1 - X0, Y1 - Y0, (X0 + X1) / 2, (Y0 + Y1) / 2; clinic_mats(); green(); mat('walnut', 0x7b5638, .42, set='oak'); mat('honey', 0xb58d62, .46, set='oak'); mat('sand', 0xd9cbb2, .7, set='paint', max=2048); mat('seat', 0xb08a5a, .45, set='leather', max=2048); mat('shell', 0x303538, .45, set='plastic', max=1024); mat('flute', 0xcdb893, .5, set='paint', max=2048); mat('emit_glass', 0x0b2a16, power=1.); mat('back_photo', 0xe4e6e6, .85, set='paint', bump=.3, max=1024); mat('passport', 0x1f3a63, .55, set='leather', bump=.5, max=1024); mat('id_card', 0xdfe9ec, .25)
    mat('emit_sign', 0xffffff, pic='sign_id', power=1.25); [mat(f'screen_{n}', 0xffffff, power=1.35) for n in ('scan', 'desk', 'pad', 'c1', 'c2', 'c3', 'queue')]; mat('pic_dunes', 0xffffff, .55, pic='poster_dunes')
    with at(cx, cy): shell(W, D, H, holes_s=[(3.9, 7.1, .04, 2.7)], holes_e=[(4.995, 6.005, 0, 2.17)], walls=dict(n='sand')); slab('ceil', [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)], H, .1, r=0, uv='world')
    # ceiling: two light rings over the hall, a wooden field over the counter
    for x in (-2.35, 1.95): light_ring(x, -1.45, H - .30, .85, H)
    with gang():
        for i in range(int(7.2 / .16)): cell(); box('walnut', X0 + .42 + i * .16, 1.45, H - .20, .05, 2.35, .14, .003, 1)
    for x in (-3.0, -1.2, -.35, .35, 1.6, 2.9): downlight('emit_spot', x, .42, H - .202 + .2, 15); downlight('emit_spot', x + .1, 1.62, H - .001, 13)
    for x in (-3.4, -.2, 3.1): downlight('emit_spot', x, -3.0, H - .004, 12)
    ceiling_bits(H, [(-.2, -1.2, 'smoke'), (-.9, -2.2, 'spr'), (.6, -2.2, 'spr')])
    # counter with glass between the places
    ST = (-2.3, 0, 2.3); cw = 7.2
    with at((X0 + X1) / 2 - .0, .27): counter_id(cw)
    for x in (-3.55, -1.15, 1.15, 3.35): box('glass_frost', x, .66, 1.046, .012, .62, .62, .002, 1); box('alu', x, .66, 1.036, .04, .64, .014, .003)
    for i, x in enumerate(ST):
        with at(x + .72, 1.02, .745, 180 - 12): monitor('screen_desk', .50, .30)
        with at(x + .46, 1.12, .745, 180): keyboard(.38, .12)
        with at(x + .16, 1.13, .745): mouse()
        with at(x - .62, 1.0, .745): desk_things(i + 3)
        with at(x, 1.98 if abs(x) < 1 else 1.70, 0, 180): office_chair()
        with at(x, .92, 2.42): slab_v('dark', .62, .30, .03, .005, .008); card(f'screen_c{i + 1}', [(-.30, -.0158, .01), (.30, -.0158, .01), (.30, -.0158, .29), (-.30, -.0158, .29)]); [tube('black_metal', [(s * .22, 0, .30), (s * .22, 0, H - 2.42)], .004, 6) for s in (-1, 1)]
        with at(x, .50, 1.036): biometrics(i == 1)
    # back wall
    with at(X0 + .30, Y1 - .012): wood_slats('honey', 7.4, 2.72, .06, .034, .024)
    box('alu', cx, Y1 - .02, 2.72, 7.45, .06, .012, .002, 1); area((cx, Y1 - .10, 2.77), (7.2, .05), 13, lin_of('emit_cove'), (math.radians(20), 0, 0)); box('emit_cove', cx, Y1 - .035, 2.735, 7.3, .012, .006, 0)
    with at(-.2, Y1 - .036, 1.98): slab_v('white_plastic', 4.0, .46, .05, .008, .012); card('emit_sign', [(-1.99, -.0262, .012), (1.99, -.0262, .012), (1.99, -.0262, .447), (-1.99, -.0262, .447)])
    with at(-3.2, Y1 - .05, 0): cabinets(5.9, .42, 12, 'quartz', 'front', .80)
    with at(-2.3, Y1 - .26, .80): printer()
    with at(1.55, Y1 - .26, .80): printer()
    for i in range(9): box(('teal', 'paper', 'grey_plastic', 'cap_gold')[i % 4], -.95 + i * .062, Y1 - .22, .80, .055, .25, .31, .003, 1)
    with at(.35, Y1 - .24, .80): plant('snake', .50, 'pot', 9, .075)
    # hall
    for a, b in (((-1.35, -.80), (0, -1.5)), ((1.25, -.80), (0, -1.5)), ((-1.35, -2.30), (0, 0)), ((1.25, -2.30), (0, 0))):
        with at(*a): post(b if any(b) else None)
    for y in (-1.55, -2.65):
        with at(-2.85, y, 0, 0): beam_seats(3)
    with at(2.0, -3.12, 0): beam_seats(3)
    with at(3.40, -1.25): plant('snake', .95, 'pot', 4, .17)
    with at(-3.8, .05): plant('fig', 1.9, 'pot', 7, .21)
    with at(X0, -1.6, 1.62, 90): frame('pic_dunes', 1.65, 1.1, 'walnut')
    with at(X1, -2.5, 0, -90): door(.96, 2.15, 'walnut')
    with at(X1, -.9, 1.35, -90): big_screen('screen_queue', 1.25, .71)
    with at(3.50, -.35, 0, -90): sanitizer()
    # window to the street, south side
    gy = Y0 - .08
    for x in (X0 + .9, X0 + 2.5, X0 + 4.1): box('black_metal', x, gy, .04, .055, .14, 2.66, .004)
    for z in (.04, 2.65): box('black_metal', X0 + 2.5, gy, z, 3.2, .14, .05, .004)
    [box('glass', X0 + 1.7 + i * 1.6, gy, .09, 1.55, .012, 2.56, 0) for i in (0, 1)]; mat('view_day', 0xffffff, pic='view_id', power=1.8); N = 24; pts = [(X0 + 2.5 + 12 * math.sin(t), Y0 - 1 - 9 * math.cos(t)) for t in np.linspace(-1.3, 1.3, N)]; me = bpy.data.meshes.new('view'); me.from_pydata([(x, y, z) for x, y in pts for z in (-2.8, 6.6)], [], [(2 * i + 2, 2 * i, 2 * i + 1, 2 * i + 3) for i in range(N - 1)]); me.update(); uv = []
    for i in range(N - 1): a, b = i / (N - 1), (i + 1) / (N - 1); uv += [(1 - b, 0), (1 - a, 0), (1 - a, 1), (1 - b, 1)]
    import rooms_kit as K; K._add(me, 'view_day', uv=uv); box('stone_out', X0 + 2.5, gy - 1.6, -.12, 7, 3, .1, 0)
    area((X0 + 2.5, gy - .2, 1.4), (3.1, 2.6), 3.2, (.93, .97, 1.), (math.radians(90), 0, 0)); sun((.35, .72, -.60), 5., soft=.8)
    for i, (x, y, t, p, s) in enumerate(((-3.45, -1.55, 90, 'sit', 6), (-2.25, -2.65, 90, 'sit', 27), (2.0, -3.12, 90, 'sit', 19), (-2.3, -.02, 90, 'stand', 33), (-2.3, 1.68, -90, 'sit', 15), (2.3, 1.68, -90, 'sit', 44), (.55, -2.35, 95, 'text', 52))): person(i, x, y, 0, t, p, s)
    # hands: right hand on the scanner, pen on the pad, card
    hand('passport', 'R', (.095, .375, 1.082), (-.62, .77, -.12), (-.1, -.1, -1)); g = (.205, .485, 1.182); hand('fingers', 'R', g, (0, 1, -.10), (0, -.05, -1)); [hand(f'fingers-{i}', 'R', g, (0, 1, -.10), (0, -.05, -1)) for i in range(1, 5)]; [hand(n, 'R', (.27, .47, 1.20), (-.25, 1, -.05), (-.75, 0, -.66)) for n in ('fingers-5', 'hand-thumb')]; hand('sign', 'R', (.52, .46, 1.115), (-.35, 1, -.22), (-.6, 0, -.8)); hand('cream', 'R', (.10, .42, 1.18), (-.5, 1, 0), (-.8, 0, .3)); hand('cream', 'L', (-.06, .42, 1.18), (.5, 1, 0), (.8, 0, .3)); hand('card', 'R', (.115, .345, 1.08), (-.62, .77, -.12), (-.1, -.1, -1))
    cam('a', (2.75, -2.35, 1.72), (-.20, .75, 1.20), 46); cam('b', (.60, 2.05, 1.62), (-.08, .15, 1.36), 46); cam('c', (-.66, -.80, 1.64), (.05, 1.15, 1.38), 44); [cam(n, (-.48, .00, 1.66), (.08, .55, 1.02), 47) for n in ('passport', 'fingers', 'cream', 'card')]; gaze('look', 'hero', (-.44, .60, 1.67)); [gaze(n, 'hero', q) for n, q in (('passport', (0, .48, 1.04)), ('fingers', (.18, .60, 1.15)), ('cream', (.18, .60, 1.15)), ('card', (.02, .46, 1.04)))]; gaze('sign', 'hero', (.53, .56, 1.06)); [gaze(n, 'clerk', (.15, .60, 1.12)) for n in ('passport', 'fingers', 'card', 'sign')]; cam('look', (-.42, 1.02, 1.66), (.03, 0, 1.58), 40); cam('sign', (.98, -.02, 1.64), (.44, .54, 1.01), 44)
    finish('id-counter', (X0, Y0, 0, X1, Y1, H), (0, 0, 0, 90), range=5, exposure=1., bloom=.25, probe=(0, -.7, 1.7), world=(.30, .38, .5))


def counter_id(w):
    """Standing counter for the visitors in front, a desk behind it. Front at y = .09, ledge 104 cm deep 34 cm."""
    box('black_metal', 0, .28, 0, w - .10, .26, .10, .002); box('emit_cove', 0, .148, .07, w - .2, .01, .014, 0); area((0, .11, .08), (w - .2, .05), 7, lin_of('emit_cove'), (math.radians(60), 0, 0)); box('walnut', 0, .165, .10, w, .05, .90, .003, grain='z'); n = int(w / .055)
    with gang():
        for i in range(n): x = -w / 2 + (i + .5) * w / n; cell(); rings('flute', [[(x + math.cos(a) * .0258, .139 - math.sin(a) * .022, z) for a in np.linspace(0, pi, 8)] for z in (.115, .985)])
    box('quartz', 0, .28, 1.0, w + .05, .40, .036, .004); box('white_plastic', 0, .80, .715, w - .02, .72, .03, .003); box('walnut', 0, .455, .745, w - .02, .02, .255, .002, 1); [box('white_plastic', x, .80, 0, .03, .66, .715, .002) for x in (-w / 2 + .1, -1.15, 1.15, w / 2 - .1)]


def biometrics(live):
    """Things on the ledge of one place: scanner, camera on an arm, pad, small screen. Origin = middle of the ledge, visitor at -y."""
    with at(.205, .10, 0):
        rings('carbon', [[(a, b, z) for a, b in round_rect(0, 0, w, d, .022, 6)] for z, w, d in ((0, .205, .205), (.006, .212, .212), (.085, .205, .200), (.100, .196, .190), (.103, .186, .180))]); slab('chrome', round_rect(0, 0, .172, .152, .010), .1028, .0022, .0008); slab('emit_glass' if live else 'glass_dark', round_rect(0, 0, .160, .140, .006), .1040, .0018, 0); [box('emit_led', -.03 + i * .02, -.1005, .080, .008, .004, .004, .001, 1) for i in range(4)] if not live else [box(f'emit_dot{i + 1}', -.04 + i * .02, -.1020, .076, .010, .006, .006, .001, 1) for i in range(5)]
        tube('rubber', path([(0, .10, .02), (0, .15, .006), (.05, .17, -.10), (.05, .19, -.26)], .03), .003, 6)
    with at(-.52, .12, 0): cyl('carbon', 0, 0, 0, .055, .016, 32, .005); tube('carbon', path([(0, 0, .012), (0, 0, .34), (.06, .02, .62)], .10), .010, 14); box('carbon', .075, .02, .60, .062, .046, .062, .014, 3)
    with at(-.52 + .075, .12, .631, 20): cyl('glass_dark', 0, -.030, 0, .019, .010, 28, .002, 'y'); lathe_y('emit_ring' if live else 'white_plastic', 0, -.0245, 0, .032, .045)
    with at(.53, .06, 0, -8, tilt=(12, 'X')): slab('carbon', round_rect(0, 0, .23, .16, .012), .012, .016, .004); card('screen_pad' if live else 'glass_dark', [(-.098, -.060, .0284), (.098, -.060, .0284), (.098, .062, .0284), (-.098, .062, .0284)]); tube('dark', [(.122, -.06, .032), (.122, .07, .032)], .0042, 10)
    with at(-.10, .20, 0, 0, tilt=(-14, 'X')): slab_v('carbon', .30, .20, .016, .005, .010); card('screen_scan' if live else 'screen_desk', [(-.142, -.0086, .008), (.142, -.0086, .008), (.142, -.0086, .192), (-.142, -.0086, .192)])
    with at(-.10, .235, 0): box('carbon', 0, 0, 0, .14, .09, .010, .004); box('carbon', 0, .0, .008, .05, .02, .09, .004)
    if live:
        with at(-.36, .16, 0): soap('cap_gold')
        with moving('pass', air=.4): slab('passport', round_rect(-.02, -.02, .088, .125, .006), .0002, .005, .0015)
        with moving('idcard', air=.4): slab('id_card', round_rect(.02, -.04, .0856, .054, .003), .0002, .0012, .0003); slab('teal', round_rect(.02, -.018, .0856, .008, .001), .0013, .0003, 0); slab('grey_plastic', round_rect(-.005, -.045, .020, .026, .001), .0013, .0003, 0)


def lathe_y(m, x, y, z, r0, r1):
    """Flat ring facing -y."""
    a = np.linspace(0, 2 * pi, 40, endpoint=False); rings(m, [[(x + r * math.cos(t), y + d, z + r * math.sin(t)) for t in a] for r, d in ((r0, 0), (r0, -.006), (r1, -.006), (r1, 0))], closed=True)


def light_ring(x, y, z, r, H):
    a = np.linspace(0, 2 * pi, 72, endpoint=False); prof = [(r - .05, 0), (r + .05, 0), (r + .05, .07), (r - .05, .07)]; rings('white_plastic', [[(x + q[0] * math.cos(t), y + q[0] * math.sin(t), z + q[1]) for q in prof] for t in a], closed=True)
    me = bpy.data.meshes.new('ring'); n = len(a); V = [(x + q * math.cos(t), y + q * math.sin(t), z - .002) for t in a for q in (r - .042, r + .042)]; me.from_pydata(V, [], [(2 * i, 2 * i + 1, (2 * i + 3) % (2 * n), (2 * i + 2) % (2 * n))[::-1] for i in range(n)]); me.update(); import rooms_kit as K; K._add(me, 'emit_panel', uv=[(0, 0)] * 4 * n)
    for t in np.linspace(0, 2 * pi, 16, endpoint=False): area((x + r * math.cos(t), y + r * math.sin(t), z - .006), (.084, 2 * pi * r / 16), 9, lin_of('emit_panel'), (0, 0, t))
    [tube('black_metal', [(x + r * math.cos(t), y + r * math.sin(t), z + .07), (x + r * math.cos(t), y + r * math.sin(t), H)], .002, 5) for t in (.5, 2.6, 4.7)]


def printer():
    box('white_plastic', 0, 0, .012, .46, .36, .24, .02, 3); box('carbon', 0, -.03, .252, .42, .28, .035, .010); box('carbon', 0, -.181, .05, .32, .008, .07, .003); box('paper', 0, -.20, .062, .21, .10, .006, .001, 1); box('screen_desk', .15, -.12, .287, .09, .06, .003, 0)


mat('mat_dark', 0x35373a, .95, set='fabric', size=.8, max=1024); mat('stone_out', 0xb8ad9b, .9); mat('glass_bottle', 0x9fd0e6, .06, alpha=.28); mat('carbon', 0x1d2023, .34, set='plastic', bump=.4, max=1024); mat('emit_ring', 0xffffff, power=1.4); mat('screen_tube', 0xffffff, power=1.1); [mat(f'emit_dot{i}', 0x123018, power=1.) for i in range(1, 6)]
if __name__ == '__main__': {'medical-hall': medical_hall, 'blood-room': blood_room, 'xray-room': xray_room, 'id-counter': id_counter}[sys.argv[1]]()
