"""The five homes of the story: partition, studio, onebed, twobed, penthouse. Shapes from homes_kit.py, light and export from rooms_kit.py.

  python rooms_homes.py <id> preview [day|night] [cameras]     path traced pictures, no files in the game
  ROOMS_Q=draft|final python rooms_homes.py <id>               light maps and room_<id>.glb
Suitcase, kettle and family picture are the same in every home.
Afterwards node homes_merge.mjs <file> 'rubber>dark' 'trim>white' 'black>alu' saves three draw calls (surfaces that look alike).
"""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from homes_kit import *


def things(suit, ket, fam):
    """The three things that move along, each (x, y, z, turn)."""
    for q, f in ((suit, suitcase), (ket, kettle), (fam, frame)):
        with at(*q): f()
def view(name, x0, x1, y, z0, z1, pic_, power=1., when='day'): mat(f'view_{when}_{name}', 0xffffff, power=power, pic=f'{pic_}_{when}', max=4096); card(f'view_{when}_{name}', [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)])


# ---- 1. A bed behind a thin wall, Al Karama ---------------------------------------------------------------------------------
def metal_bed(w=.9, l=1.95, z=.36, m='bedmetal'):
    """Single bed of white steel tube, open below, so the suitcase fits under it."""
    for y, h in ((-l / 2, .62), (l / 2, .92)):
        tube(m, path([(-w / 2, y, 0), (-w / 2, y, h), (w / 2, y, h), (w / 2, y, 0)], .07, 8), .016, 14)
        for i in range(5): x = (i - 2) * w / 6; tube(m, [(x, y, z), (x, y, h)], .006, 8)
        tube(m, [(-w / 2, y, z), (w / 2, y, z)], .012, 10)
    for s in (-1, 1): box(m, s * w / 2, 0, z - .03, .024, l, .045, .004)
    for i in range(11): box('wood', 0, -l / 2 + .09 + i * (l - .18) / 10, z, w - .02, .07, .014, .003, grain='x')
def partition():
    basics(0xe4ddcd, 0xeae6dc); H = 2.78; P = 2.12; t = .04
    paint('floor', 0xb3a48d, .34, set='ceramic', mirror=0); paint('gyps', 0xe9e6de, .82, set='paint', bump=1.1); paint('alu', 0xb9bcbe, .38, 1.); paint('bedmetal', 0xe7e4dc, .36); paint('sheet', 0xdfe3e4, .88, set='linen', bump=.5); paint('blanket', 0x2f6a72, .92, set='linen', bump=.8); paint('kitchen', 0xd8cdb8, .4); paint('counter', 0x8b857b, .3, set='quartz'); paint('tilew', 0xdad8cf, .2, set='zellige')
    paint('cloth1', 0x3b5f8a, .9, set='linen'); paint('cloth2', 0xd8d3c6, .9, set='linen'); paint('cloth3', 0x8c3f36, .9, set='linen'); paint('cloth4', 0x2c3038, .9, set='linen'); paint('mat', 0x7d6a58, .95, set='rug', max=1024)
    X, Y = 5.4, -3.4; slab('floor', [(0, Y), (X, Y), (X, 2.6), (0, 2.6)], -.05, .05, r=0, uv='world'); slab('ceil', [(0, Y), (X, Y), (X, 2.6), (0, 2.6)], H, .05, r=0, uv='world')
    wall('wall', (0, Y), (X, Y), H); wall('wall', (X, Y), (X, 2.6), H, [(.9, 2.3, 1.02, 2.2)]); wall('wall', (X, 2.6), (0, 2.6), H, [(1.3, 2.7, 1.0, 2.2)]); wall('wall', (0, 2.6), (0, Y), H); skirt((0, 2.6), (0, .0)); skirt((2.1, 2.6), (0, 2.6)); skirt((0, 0), (0, Y))
    # windows of the hall and of the neighbour, daylight comes from there
    mat('emit_day_sky', 0xdcebf5, power=2.6); mat('emit_night_sky', 0x1d2740, power=.5)
    for x, y, turn in ((X, -1.8, -90), (3.4, 2.6, 0)):
        with at(x, y, 0, turn):
            for a in (-.7, 0, .7): box('alu', a, .05, 1.0, .045, .05, 1.2, .003)
            for z in (1.0, 2.16): box('alu', 0, .05, z, 1.4, .05, .045, .003)
            slab_front('glass', 0, .05, 1.02, 1.4, 1.16); area((0, .10, 1.6), (1.3, 1.1), 30., (.86, .93, 1), (pi / 2, 0, pi), only='day'); slab_front('emit_day_sky', 0, .14, .9, 1.6, 1.4); slab_front('emit_night_sky', 0, .16, .9, 1.6, 1.4)
    area((1.05, 1.3, H - .01), (1.9, 2.4), .5, (1, .95, .88), only='day')
    # thin walls: gypsum board between metal studs, open above
    def board(x0, y0, x1, y1, z0=0, z1=P): bx = (x0 + x1) / 2, (y0 + y1) / 2; box('gyps', *bx, z0, abs(x1 - x0), abs(y1 - y0), z1 - z0, .0015, 1); box('alu', *bx, z1 - .004, abs(x1 - x0) + .012, abs(y1 - y0) + .012, .022, .002)
    board(2.1, -t, 2.1 + t, 1.32); board(0, -t, 1.16, 0); board(1.16, -t, 1.94, 0, 2.03); board(1.94, -t, 2.1, 0); board(2.1 + t, -t, 3.6, 0); board(4.4, -t, X, 0); board(3.6, -t, 4.4, 0, 2.03)
    for x in (.62,): box('alu', x, .001, .01, .016, .003, P - .02, .001, 1)  # joint profiles
    for y in (.02, 1.305): box('alu', 2.094, y, 0, .012, .03, P, .002)
    # the rest of this side is only a curtain, half a metre behind it stands the bed of the neighbour
    paint('drapery', 0xc98a3a, .93, set='linen', two=True, bump=.7); paint('blanket2', 0x7a3b34, .92, set='linen', bump=.8); tube('alu', [(2.12, 1.32, 2.075), (2.12, 2.6, 2.075)], .011, 12)
    with at(2.12, 0, 0, 90): curtain('drapery', 1.60, 2.56, .05, 2.05, 0, 10, .034, 21); [tube('alu', [(1.64 + i * .098, .012 * cos(k), 2.075 + .016 * sin(k)) for k in np.linspace(0, 2 * pi, 13)[:-1]], .0016, 6, closed=True) for i in range(10)]
    with at(2.82, 1.575):
        metal_bed(); cushion('sheet', 0, 0, .374, .88, 1.93, .15, .04, .004, 8); pillow('sheet', .0, .72, .60, .62, .42, .15, tilt=14, turn=-6, seed=1)
        throw('blanket2', [(-.98, .40), (-.95, .52), (-.6, .53), (0, .53), (.38, .535), (.44, .545)], .90, 0, 5, .008)
    person(1, 2.98, 1.98, 0, 8, 'sit', 12); person(2, 1.42, -2.52, 0, -96, 'stand', 27)
    go('home-sit', 'hero', .80, 1.30, 4, 'sit'); go('home-stand', 'hero', 1.52, 1.05, 200, 'text')
    with at(1.55, -t): door(.74, 2.02, 104, t=t, side=-1, style=0, leaf='gyps')
    with at(4.0, -t): door(.74, 2.02, 0, t=t, side=-1, style=0, leaf='gyps')
    # the bed
    with at(.485, 1.575):
        metal_bed(); cushion('sheet', 0, 0, .374, .88, 1.93, .15, .04, .004, 8); pillow('sheet', .0, .72, .60, .62, .42, .15, tilt=14, turn=4, seed=1)
        duvet('blanket', 1.18, 1.38, .53, [((0, 0, .265), (.88, 1.93, .52), .04)], (.05, -.30), 3, .55, 24, 60, .012, .05, .35)
    with at(.70, 1.12, .152, 80, (-90, 'X')): suitcase()
    # shelf with the kettle and the family picture
    with at(0, 1.52, 0, 90):
        box('wood', 0, -.115, 1.34, .98, .22, .024, .003, grain='x'); [tube('alu', path([(x, -.004, 1.20), (x, -.004, 1.335), (x, -.19, 1.335)], .01, 3), .005, 8) for x in (-.36, .36)]
        with at(-.10, -.115, 1.364, -14): frame()
        with at(.33, -.12, 1.364, 200): kettle()
        with at(.16, -.13, 1.364, 30): mug(cell='yellow')
        with at(-.46, -.02, 1.364): books(.13, .20, .14, 3)
        pic_up('calendar', .74, -.003, 1.42, .30, .386)
        with at(-.62): socket(True, .62)
        with at(-.86): switch(1, z=1.18)
    cable('white', [(.012, .93, .68), (.05, .90, .45), (.12, .82, .08), (.30, .60, .008), (.62, .50, .008), (.96, .62, .008), (1.02, .83, .012)], .0035)
    with at(1.04, 1.02, 0, 88): extension(4)
    cable('dark', [(1.04, 1.0, .06), (1.10, 1.1, .02), (1.02, 1.25, .012), (.96, 1.35, .22), (.93, 1.40, .52), (.80, 1.52, .565)], .0022);
    with at(.74, 1.58, .572, 24): box('dark', 0, 0, 0, .073, .152, .008, .004, 3)
    # clip lamp over the pillow
    with at(.02, 2.42): tube('black', smooth_path([(0, 0, 1.40), (.05, 0, 1.47), (.13, -.05, 1.50), (.17, -.10, 1.44)], 6), .006, 8); paint('lampcloth', 0xc9702f, .6, two=True); shade_lamp(.18, -.115, 1.33, .065, .10, 7, cloth='lampcloth', top=.62)
    # clothes rail, shoes, a box with papers, the fan
    tube('alu', [(1.30, 2.36, 1.70), (2.09, 2.36, 1.70)], .0125, 14); tube('alu', [(1.30, 2.36, 0), (1.30, 2.36, 1.72)], .0125, 14); lathe('alu', 1.30, 2.36, [(.05, 0), (.05, .006), (.014, .02)], 24)
    for i, (m, k) in enumerate((('cloth2', {}), ('cloth1', {}), ('cloth3', dict(L=.66)), ('cloth4', dict(trousers=True, L=.74)), ('cloth2', dict(L=.78)), ('cloth4', {}))):
        with at(1.43 + i * .105, 2.36, 1.662, RND.uniform(-9, 9)): shirt(m, seed=i, **k)
    with at(1.55, 2.30, 0, 6): shoes('dwood')
    with at(1.86, 2.32, 0, -4): shoes('white', 'white')
    with at(1.10, 2.28, 0, 24): fan(1.08, 0)
    box('mat', 1.52, .42, .001, .62, .42, .010, .004); [box('alu', 2.088, .28 + i * .11, 1.62, .014, .02, .05, .003) for i in range(3)]
    paint('towel', 0xd9c7a4, .95, set='rug', two=True, max=1024); sheet('towel', lambda u, v: (2.075 - .016 * abs(sin(u * 9)) - .012, .28 + (u - .5) * (.13 + .20 * (1 - v)), 1.62 - (1 - v) * .62), 18, 8, (.4, .62))
    with at(2.0985, 1.0, 0, -90):  # postcards on tape
        for x, z, c, t in ((-.10, 1.52, 'art_dhow', 3), (.13, 1.60, 'art_dunes', -4), (.10, 1.33, 'art_arches', 2)):
            with at(x, 0, z, 0, (t, 'Y')): pic_up(c, 0, -.002, 0, .135, .18); box('alu', 0, -.003, .170, .012, .003, .012, .001)
    # the shared kitchen through the door
    with at(0, Y, 0, 180): box('tilew', -1.65, -.006, .88, 3.3, .012, .60, .001, uv='world')
    with at(3.3, Y, 0, 180): base_units(3.28, .58, .88, plan=(.6, .6, .45, .6, .55), sink=1.3, hob=2.35, handle='alu', gas=True); wall_shelf()
    with at(3.70, Y + .36, 0, 180): fridge(.60, .64, 1.72, 'white'); pic_up('roster', -.06, -.352, 1.10, .17, .21); pic_up('note', .14, -.352, 1.18, .12, .147)
    with at(.95, Y + .30, .914, 20): pan(.11, .10)
    with at(.62, Y + .24, .884): pan(.085, .07, 'steel', False)
    with at(2.62, Y + .24, .88): ink(box('print', 0, 0, 0, .30, .20, .009, .003), 'cream'); [lathe('ceramic', -.05, 0, [(.05, .01 + i * .012), (.10, .024 + i * .012), (.098, .026 + i * .012), (0, .014 + i * .012)], 32) for i in range(5)]
    with at(2.95, Y + .2, .88, 40): mug(cell='red')
    with at(0, -1.5, 2.2, 90): split_ac()
    mat('emit_tube', 0xfff4e0, power=5.); box('white', 2.0, -1.7, H - .05, 1.24, .075, .05, .006); box('emit_tube', 2.0, -1.7, H - .058, 1.18, .045, .012, .005); area((2.0, -1.7, H - .066), (1.18, .06), 170, (1, .93, .82))
    with at(3.35, -1.55, 0, 20): round_table(.36, .74, 'white', 'alu', foot=False)
    with at(2.80, -1.35, 0, 60): stool('alu', 'dark', .46)
    with at(3.35, -1.55, .742): mug(cell='blue')
    bulb(3.9, 1.4, 1.95, 60, .10, (1, .76, .50))  # the neighbour is awake: a warm glow above the wall
    cam('a', (.10, .09, 2.30), (1.30, 1.35, 1.12), 70); cam('b', (1.08, 2.02, 1.62), (1.50, .45, 1.46), 42); cam('c', (1.02, .30, 1.60), (1.50, 1.66, 1.46), 44); cam('bed', (1.92, .16, 1.62), (.45, 1.75, .80), 62)
    return dict(box=(0, 0, 0, 2.1, 2.6, H), mark=(1.48, 1.05, 0, 0), range=3., exposure=.92, key=dict(dir=[.3, -.35, 1.], color=[1, .93, .84], power=1.1), probe=(1.45, 1.1, 1.5))
def wall_shelf():
    """Open shelves, one field for every person of the flat, with a name on tape."""
    W = 2.5; z0 = 1.46; h = .74; n = 4; q = W / n; x0 = .62
    for z in (0, h / 2, h - .018): box('kitchen', x0 + W / 2, -.15, z0 + z, W, .30, .018, .002, grain='x')
    for i in range(n + 1): box('kitchen', x0 + i * q, -.15, z0, .018, .298, h, .002)
    r = random.Random(4)
    for i, who in enumerate(('you', 'joel', 'arjun', 'bilal')):
        c = x0 + (i + .5) * q; pic_up('label_' + who, c, -.3015, z0 + h / 2 - .022, .17, .046)
        for lvl in (0, 1):
            z = z0 + .018 + lvl * h / 2; x = c - q / 2 + .09
            while x < c + q / 2 - .08:
                k = r.random()
                if who == 'you' and x > c - .02: break
                if k < .55: p = r.randrange(6); w = r.choice((.11, .13)); H_ = w * 1.33; ink(box('print', x, -.16, z, w, .06, H_, .003, 1), ('green', 'red', 'blue', 'orange', 'yellow', 'blue')[p]); pic_up(f'pack{p}', x, -.1908, z + .001, w - .002, H_ - .002); x += w + .015
                elif k < .8: c2 = r.choice(('orange', 'red', 'cream', 'green')); ink(lathe('print', x, -.17, [(.036, 0), (.04, .004), (.04, .11), (.034, .122)], 24, z), c2); lathe('alu', x, -.17, [(.036, .118), (.037, .122), (.037, .136), (0, .138)], 24, z); x += .10
                else:
                    with at(x, -.17, z, r.uniform(0, 360)): mug(cell=r.choice(('blue', 'yellow', 'pink', 'green')))
                    x += .12


# ---- shared by the flats --------------------------------------------------------------------------------------------------------
def glass_wall(x0, x1, h, n=3, y=0, z=0, m='alu', slide=False, bars=(), t=.06, depth=.1):
    """Glass front along x in a wall that looks to -y. n fields, bars = heights of cross bars."""
    w = (x1 - x0) / n
    for i in range(n + 1): box(m, min(max(x0 + i * w, x0 + t / 2), x1 - t / 2), y, z, t, depth, h, .003)
    for a in (z, z + h - t): box(m, (x0 + x1) / 2, y, a, x1 - x0, depth, t if a > z else .035, .003)
    for b in bars: box(m, (x0 + x1) / 2, y, z + b, x1 - x0, depth, t, .003)
    for i in range(n): slab_front('glass', x0 + (i + .5) * w, y, z + .03, w - t, h - t)
    if slide: tube('black', path([(x0 + w - .012, y - depth / 2, z + .85), (x0 + w - .012, y - depth / 2 - .035, z + .85), (x0 + w - .012, y - depth / 2 - .035, z + 1.25), (x0 + w - .012, y - depth / 2, z + 1.25)], .01, 4), .008, 10)
def outside(pic_, at_, turn=0, dist=42, fov=61.6, drop=0, day=1.5, night=1.1):
    """The city behind the glass: one picture, 2 : 1, as the game sees it from this place. at_ = eye of the picture."""
    h = math.tan(math.radians(fov / 2)) * dist; w = 2 * h
    with at(*at_, turn): view('city', -w, w, dist, -h + drop, h + drop, pic_, day); view('city', -w, w, dist, -h + drop, h + drop, pic_, night, 'night')
def daylight(x0, x1, z0, z1, y, L=5., sun_=None, col=(.84, .92, 1), turn=0):
    """Sky light through a window in a wall that looks to -y, the lamp stands just outside."""
    area(((x0 + x1) / 2, y, (z0 + z1) / 2), (x1 - x0, z1 - z0), L, col, (pi / 2 + .16, 0, pi), only='day'); area(((x0 + x1) / 2, y, (z0 + z1) / 2), (x1 - x0, z1 - z0), L * .035, (.62, .72, 1), (pi / 2, 0, pi), only='night'); sun_ and sun(sun_, 7., (1, .82, .60), 1.0)
def balcony(x0, x1, y0, y1, floor='outfloor', h=1.12):
    slab(floor, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], -.07, .05, uv='world'); n = max(2, round((x1 - x0) / 1.3)); w = (x1 - x0) / n; box('trim', (x0 + x1) / 2, y1, -.1, x1 - x0, .10, .14, .004)
    for i in range(n): slab_front('glass', x0 + (i + .5) * w, y1, .04, w - .03, h - .06)
    for i in range(n + 1): box('alu', x0 + i * w, y1, 0, .03, .045, h, .003)
    tube('alu', [(x0, y1, h + .01), (x1, y1, h + .01)], .024, 14)
def lights(P, z, watt=70, **k): [spotlight(x, y, z, watt, **k) for x, y in P]
def drapes(x0, x1, y, z1, w=.55, m='drape', sheer='sheer', pull=1., seed=0, rail='white'):
    """Curtains on both sides and a thin one in front of the glass."""
    for a, b, s in ((x0, x0 + w, 1), (x1 - w, x1, 2)): curtain(m, a, b, .015, z1, y, 11, .05, seed + s)
    if sheer: curtain(sheer, x0 + w * .6, x0 + w * .6 + (x1 - x0) * .16 * pull, .02, z1, y + .10, 12, .035, seed + 3)
    box(rail, (x0 + x1) / 2, y + .04, z1, x1 - x0 + .1, .16, .035, .004)
def flat_mats(floor, fset, drape=0xbfae95, sofa_=0x8e9a90, sofa2=0xc27b4a, rug_=0xcfc3ae, weave='boucle', kitchen=0xe6e1d6, kitchen2=0xa97c50, counter=0xe5e2da, mirror=1, rough=.16):
    paint('floor', floor, rough, set=fset, mirror=mirror); paint('alu', 0x2b2c2e, .42, .8); paint('drape', drape, .93, set='linen', two=True); paint('sheer', 0xf2eee6, .9, set='linen', two=True, bump=.6); paint('sofa', sofa_, .95, set=weave); paint('sofa2', sofa2, .9, set='linen'); paint('rug', rug_, .97, set='rug', max=2048 if weave == 'boucle' else 1024); paint('sheet', 0xeeebe4, .88, set='linen', bump=.4)
    paint('kitchen', kitchen, .42); paint('kitchen2', kitchen2, .5, set='veneer'); paint('counter', counter, .16, set='slab'); paint('splash', 0xe6e2d8, .16, set='zellige'); paint('blanket', sofa2, .92, set='linen', two=True); paint('cush1', 0x2f6a72, .92, set='linen'); paint('cush2', 0xb5532d, .92, set='linen'); paint('outfloor', 0xa79c8b, .6, set='slab')


# ---- 2. A door of its own, Jumeirah Village Circle ------------------------------------------------------------------------------
def studio():
    basics(0xeae4d9, 0xf1eee7, 0xb08457); flat_mats(0xc9bca6, 'porcelain', drape=0xc8b89c, sofa_=0x7f8f8a, sofa2=0xc08a4e, kitchen=0xece8de); X, Y, H = 5., 7.6, 2.8
    slab('floor', [(0, 0), (X, 0), (X, Y + .1), (0, Y + .1)], -.05, .05, r=0, uv='world'); slab('ceil', [(0, 0), (X, 0), (X, Y), (0, Y)], H, .05, r=0, uv='world')
    wall('wall', (0, 0), (3.2, 0), H, [(.72, 1.60, 0, 2.07)]); wall('wall', (3.2, 0), (3.2, 2.394), H, [(.80, 1.60, 0, 2.07)]); wall('wall', (3.2, 2.4), (X, 2.4), H); wall('wall', (X, 2.4), (X, Y), H); wall('wall', (X, Y), (0, Y), H, [(1.0, 4.5, 0, 2.42)], t=.16); wall('wall', (0, Y), (0, 0), H)
    skirt((0, 0), (3.2, 0), gaps=[(.66, 1.66)]); skirt((3.2, 0), (3.2, 2.4), gaps=[(.74, 1.66)]); skirt((3.2, 2.4), (4.4, 2.4)); skirt((X, 3.9), (X, Y)); skirt((X, Y), (4.05, Y)); skirt((.45, Y), (0, Y)); skirt((0, Y), (0, 3.9)); box('trim', X / 2, Y - .13, H - .09, X, .26, .09, .003)
    with at(1.16, 0, 0, 180): door(.88, 2.06, leaf='wood', style=0); switch(2, -.62)
    with at(3.2, 1.2, 0, -90): door(.8, 2.06, style=1); switch(1, .62)
    with at(0, Y + .08): glass_wall(.5, 4.0, 2.42, 2, slide=True)
    daylight(.55, 3.95, .1, 2.35, Y + .35, 5.2, (-.42, -.80, -.52)); balcony(-.2, X + .2, Y + .16, Y + 1.5); outside('homes_jvc', (2.4, 5.0, 1.6), 0, 60)
    drapes(.12, 4.42, Y - .13, H - .09, .50)
    # kitchen line on the left
    with at(0, .95, 0, 90):
        box('splash', 1.5, -.006, .88, 3.0, .012, .56, .001, uv='world'); base_units(3.0, .6, .88, plan=(.6, .6, .6, .45, .75), sink=.95, hob=2.05, oven=2.05, handle='black')
        wall_units(3.0, 1.44, .74, .34, 'kitchen2', 5); box('dark', 2.05, -.17, 1.425, .56, .28, .012, .002)
        with at(.28, -.28, .88, 160): kettle()
        with at(1.52, -.2, .88): bowl(r=.13)
        with at(2.12, -.40, .888): pan(.10, .08)
        with at(2.72, -.2, .88, 30): mug('teal')
        with at(2.84, -.24, .88, 80): mug()
        with at(.52, -.12, .88): [ink(box('print', i * .10, 0, 0, .09, .05, .12 + .02 * i, .003), c) for i, c in enumerate(('green', 'red'))]; [pic_up(f'pack{i}', i * .10, -.0258, .001, .088, .117 + .02 * i) for i in (0, 1)]
    with at(.33, .60, 0, 90): fridge(.60, .64, 1.78, 'steel')
    # table for two
    with at(3.42, 3.12): round_table(.38, .74, 'wood', 'wood')
    with at(2.86, 3.02, 0, 84): dining_chair('wood', 'sofa2')
    with at(3.38, 3.74, 0, 4): dining_chair('wood', 'sofa2')
    with at(3.52, 3.02, .74): vase('ceramic', .20, .05, 6, 2)
    with at(3.28, 3.22, .74, -20): stack(2, 2)
    # living and sleeping
    with at(4.69, 3.17, 0, -90): wardrobe(1.42, 2.42, .6, 3, 'wood')
    with at(4.50, 5.42, 0, -90):
        sofa(2.15, .94, 'sofa', 2); pillow('cush2', -.66, .13, .60, .46, .46, .15, tilt=66, turn=9, seed=1); pillow('cush1', .70, .10, .60, .46, .46, .15, tilt=64, turn=-10, seed=2)
        with at(.30): throw('blanket', [(.50, .40), (.49, .66), (.42, .715), (.29, .74), (.20, .60), (.10, .56), (-.20, .545), (-.42, .52), (-.505, .43), (-.51, .22)], .62, 4, 3)
    for y, c in ((4.98, 'art_dunes'), (5.86, 'art_arches')):
        with at(X, y, 1.34, -90): art(c, .60, .80)
    with at(2.62, 5.42): rug(2.1, 2.3, 'rug')
    with at(3.10, 5.42, .015): round_table(.36, .36, 'wood', 'wood', .026, foot=False)
    with at(3.02, 5.50, .375, 12): stack(2, 5, .26, .19)
    with at(3.22, 5.28, .375, 200): mug('teal')
    with at(.215, 5.42, 0, 90):
        console(1.7, .44, .38, 'wood')
        with at(-.05, .02, .50): tv(1.18)
        with at(-.70, .02, .44, 20): frame()
        with at(.72, 0, .44): vase('teal', .16, .045, 0); snake_plant(.34, 3, 7, .055)
    with at(0, 5.42, 2.36, 90): split_ac(.88)
    with at(4.62, 7.08): floor_lamp(1.55)
    with at(.42, 6.95): rubber_plant(1.55, 3, .17)
    with at(4.12, 7.12, 0, -72): suitcase()
    with at(1.55, .34, 0, 178): paint('mat', 0x6f6354, .95, set='rug', max=1024); box('mat', .40, -.10, .001, .75, .45, .012, .004)
    with at(2.62, .24, 0, 176): shoes('white', 'white')
    with at(0, 4.35, 0, 90): socket(True, .34)
    with at(X, 6.72, 0, -90): socket(True, .34)
    lights([(1.3, 1.6), (1.3, 3.2), (3.2, 4.3), (1.6, 6.2), (3.6, 6.2)], H, 70)
    # balcony
    with at(1.0, Y + .95, -.02, 200): folding_chair()
    with at(3.6, Y + 1.0, -.02): palm(1.2, 4, 8, .14, 'case')
    with at(3.42, 3.12): pendant(0, 0, 1.52, H, .17, 'black', 26)
    go('home-sit', 'hero', 4.42, 5.05, 182, 'sit'); go('home-stand', 'hero', 2.30, 6.95, 96, 'text')
    cam('a', (1.30, .45, 1.70), (2.20, 5.9, 1.04), 58); cam('b', (3.20, 5.32, 1.60), (1.62, 4.53, 1.45), 40); cam('c', (1.24, 3.78, 1.60), (2.82, 4.58, 1.45), 42); cam('d', (4.55, 7.0, 1.7), (.9, 2.6, .95), 60)
    return dict(box=(0, 0, 0, X, Y, H), mark=(2.2, 4.55, 0, -90), range=4., exposure=1.0, key=dict(dir=[.1, .8, .9], color=[1, .93, .84], power=1.2), probe=(2.4, 4.6, 1.5))
def folding_chair():
    """Slatted balcony chair."""
    for s in (-1, 1): tube('alu', [(s * .22, -.22, 0), (s * .22, .22, .80)], .011, 10); tube('alu', [(s * .20, .22, 0), (s * .20, -.20, .44)], .011, 10)
    for i in range(6): box('wood', 0, -.18 + i * .072, .435, .44, .058, .016, .004, grain='x')
    for i in range(3): box('wood', 0, .175 + i * .028, .58 + i * .075, .44, .016, .058, .004, grain='x')


# ---- 3. One bedroom -------------------------------------------------------------------------------------------------------------
def onebed():
    basics(0xe6e0d5, 0xf1eee7, 0x9a6d45); flat_mats(0xa9835a, 'oak_wide', drape=0x8f9b8e, sofa_=0xcfc5b2, sofa2=0x45635f, rug_=0xd6ccb9, kitchen=0x4d6660, kitchen2=0x4d6660, rough=.42, mirror=0); X, Y, H, W = 8.2, 7.9, 2.85, 4.5
    paint('kitchen2', 0x4d6660, .42); paint('bedfab', 0xb9a98f, .95, set='boucle'); paint('duvet', 0xe9e5db, .9, set='linen', bump=.6); paint('throw', 0x9c4f32, .93, set='linen'); paint('cane', 0xc9a06a, .55, set='cane')
    slab('floor', [(0, 0), (X, 0), (X, Y + .1), (0, Y + .1)], -.05, .05, r=0, uv='world'); slab('ceil', [(0, 0), (X, 0), (X, Y), (0, Y)], H, .05, r=0, uv='world')
    wall('wall', (0, 0), (W, 0), H, [(3.32, 4.2, 0, 2.07)]); wall('wall', (W, 0), (W, Y), H, [(3.75, 4.95, 0, 2.2)]); wall('wall', (W, Y), (0, Y), H, [(.5, 4.1, 0, 2.5)], t=.16); wall('wall', (0, Y), (0, 0), H)
    wall('wall', (W + .12, 3.3), (X, 3.3), H); wall('wall', (X, 3.3), (X, Y), H); wall('wall', (X, Y), (W + .12, Y), H, [(.5, 3.1, 0, 2.5)], t=.16); wall('wall', (W + .12, Y), (W + .12, 3.3), H, [(Y - 4.95, Y - 3.75, 0, 2.2)])
    for q in (((0, 0), (W, 0), [(3.26, 4.26)]), ((W, 0), (W, Y), [(3.68, 5.02)]), ((W, Y), (4.05, Y), []), ((.4, Y), (0, Y), []), ((0, Y), (0, 0), []), ((W + .12, 3.3), (X, 3.3), []), ((X, 3.3), (X, Y), [])): skirt(q[0], q[1], gaps=q[2])
    with at(3.76, 0, 0, 180): door(.88, 2.06, leaf='dwood', style=0, handle='brass'); switch(2, -.62)
    with at(W, 4.35, 0, -90):  # wide opening to the bedroom, the leaf slides
        for s in (-1, 1): box('trim', s * .585, .06, 0, .05, .16, 2.165, .004)
        box('trim', 0, .06, 2.16, 1.22, .16, .06, .004); box('trim', .72, .155, .01, 1.16, .035, 2.16, .004); tube('black', [(-.70, .155, 2.22), (1.36, .155, 2.22)], .010, 8)
    for c, w in (((2.2, Y + .08), (.4, 4.0)), ((X - 1.8, Y + .08), (5.1, 7.7))):
        with at(0, c[1]): glass_wall(*w, 2.5, 3 if w[0] < 1 else 2, slide=True)
    daylight(.45, 3.95, .1, 2.42, Y + .35, 4.6, (-.45, -.78, -.46)); daylight(5.15, 7.65, .1, 2.42, Y + .35, 4.6); balcony(-.1, W + .1, Y + .16, Y + 1.75); outside('homes_marina', (2.6, 5.0, 1.6), 0, 60, drop=-2.1)
    box('trim', W / 2, Y - .13, H - .09, W, .26, .09, .003); box('trim', (W + .12 + X) / 2, Y - .13, H - .09, X - W - .12, .26, .09, .003); drapes(.06, 4.36, Y - .13, H - .09, .55, seed=4); drapes(4.80, 8.02, Y - .13, H - .09, .5, seed=9)
    # kitchen in dark green at the entrance
    with at(3.02, 0, 0, 180):
        base_units(2.38, .6, .9, plan=(.6, .6, .58), sink=.55, hob=1.5, oven=1.5, handle='brass'); box('counter', 1.19, -.008, .9, 2.38, .016, .54, .002); wall_units(2.38, 1.44, .76, .34, 'kitchen2', 4); box('dark', 1.5, -.17, 1.425, .56, .28, .012, .002)
        with at(2.15, -.3, .9, 200): kettle()
        with at(1.02, -.16, .9): bowl(r=.12)
        with at(1.62, -.40, .908): pan(.10, .09)
        with at(2.0, -.13, .9): [ink(lathe('print', i * .10, 0, [(.034, 0), (.04, .004), (.04, .13), (.036, .138), (0, .140)], 28), c) for i, c in enumerate(('cream', 'sand'))]
    with at(.32, .33, 0, 180): fridge(.62, .64, 1.86, 'steel')
    # bar with two stools
    box('kitchen', 1.05, 1.98, 0, 1.9, .42, .87, .003); box('counter', 1.05, 2.03, .87, 2.0, .66, .03, .004)
    for x in (.62, 1.48):
        with at(x, 2.62, 0, 176): stool('brass', 'sofa2', .66)
    with at(1.75, 1.98, .90): vase('ceramic', .26, .07, 8, 5)
    for x in (.62, 1.48): pendant(x, 2.02, 1.58, H, .13, 'brass', 22)
    # living room: sofa against the left wall
    with at(.52, 5.95, 0, 90):
        sofa(2.35, .98, 'sofa', 2); [pillow(m, x, .12, .61, .48, .48, .16, tilt=66, turn=t, seed=i) for i, (m, x, t) in enumerate((('cush1', -.80, 8), ('cush2', .82, -9), ('sofa2', .42, 6)))]
    with at(0, 5.95, 1.42, 90): art('art_big', 1.60, 1.0, 'dwood')
    with at(2.25, 6.0): rug(2.2, 2.7, 'rug')
    with at(1.75, 5.95, .015): round_table(.40, .36, 'dwood', 'dwood', .03, foot=False)
    with at(1.68, 6.05, .375, 20): stack(3, 1, .28, .20)
    with at(1.86, 5.80, .375, 250): mug('teal')
    with at(3.62, 7.05, 0, -128): armchair('sofa2', 'dwood')
    with at(4.29, 6.05, 0, -90):
        console(1.70, .46, .38, 'wood', 'brass')
        with at(.05, .02, .52): tv(1.30)
        with at(-.74, .0, .46, 14): frame()
    with at(.42, 7.35): palm(2.05, 2, 12, .19)
    with at(.34, 4.42): floor_lamp(1.58, 'brass')
    with at(W - .17, 2.6, 0, -90): console(1.0, .80, .30, 'wood', 'brass')
    with at(W, 2.6, 1.18, -90): art('art_dhow', .66, .88, 'dwood')
    with at(4.30, 2.28, .80): table_lamp(.42, 'teal')
    with at(4.32, 2.86, .80, -80): stack(3, 4, .22, .16)
    with at(4.26, 1.64, 0, -84): suitcase()
    # bedroom through the opening
    with at(X - 1.12, 5.62, 0, -90): bed(1.6, 2.0, 'wood', 'sheet', 'duvet', 2, 1.15, 'bedfab', 'throw', seed=2, deco=('cush1', 'cush2'))
    for y in (4.50, 6.74):
        with at(X - .24, y, 0, -90):
            drawers(.46, .40, .50, 2, 'wood')
            with at(0, .02, .50): table_lamp(.42)
    for i, c in enumerate(('art_dunes', 'art_arches')):
        with at(X, 5.24 + i * .76, 1.42, -90): art(c, .60, .80, 'dwood')
    with at(6.2, 5.6): rug(2.4, 2.4, 'rug')
    with at(6.0, 3.62, 0, 180): wardrobe(2.4, 2.5, .6, 4, 'wood', 'brass')
    with at(W, 3.35, 2.46, -90): grille(.8, .13)
    with at(W + .12, 6.6, 2.46, 90): grille(.8, .13)
    lights([(1.1, 1.0), (2.6, 1.0), (3.6, 2.6), (1.3, 3.8), (3.2, 4.4), (1.2, 6.2), (3.4, 6.2), (5.6, 4.6), (5.6, 6.8), (7.4, 4.0)], H, 62)
    # balcony with a table
    with at(2.05, Y + .98, -.02): round_table(.32, .72, 'wood', 'black', .022)
    for x, t in ((1.38, 84), (2.74, -88)):
        with at(x, Y + 1.0, -.02, t): folding_chair()
    with at(2.05, Y + .98, .70): vase('teal', .13, .04, 3, 7)
    with at(4.05, Y + 1.2, -.02): snake_plant(.8, 2, 12, .15, 'case')
    go('home-sit', 'hero', .62, 5.50, 4, 'sit'); go('home-stand', 'hero', 2.95, 7.25, 96, 'text')
    cam('a', (.62, 3.02, 1.66), (3.75, 6.35, 1.04), 62); cam('b', (3.50, 5.25, 1.60), (2.08, 4.40, 1.45), 40); cam('c', (1.75, 3.55, 1.60), (3.30, 4.52, 1.45), 42); cam('d', (4.05, 7.35, 1.7), (1.2, 1.2, .95), 60); cam('bed', (4.44, 3.88, 1.62), (7.4, 5.85, .80), 60)
    return dict(box=(0, 0, 0, X, Y, H), mark=(2.7, 4.45, 0, -90), range=4., exposure=1.0, key=dict(dir=[.1, .8, .9], color=[1, .93, .84], power=1.2), probe=(2.4, 4.9, 1.5))


# ---- 4. Two bedrooms on the 40th floor, Dubai Marina -----------------------------------------------------------------------------
def twobed():
    basics(0xe9e5dd, 0xf0ede6, 0x8d6844); flat_mats(0xd2c6b4, 'porcelain', drape=0xb9b2a4, sofa_=0xd3cabb, sofa2=0x8a5a3a, rug_=0xb9b3a6, kitchen=0xe9e6df, kitchen2=0x7d5a3a, counter=0xe9e6e0, weave='linen'); X, Y, H, W = 11.6, 10., 3.0, 7.2
    paint('bedfab', 0x6f7d7c, .95, set='linen'); paint('duvet', 0xe9e5db, .9, set='linen', bump=.6); paint('throw', 0xa77b4c, .93, set='linen', two=True); paint('leather', 0x8a5232, .42, set='leather'); paint('carpet', 0xb7ac9b, .97, set='rug', max=1024)
    slab('floor', [(-.1, 0), (W + .06, 0), (W + .06, Y + .1), (-.1, Y + .1)], -.05, .05, r=0, uv='world'); slab('carpet', [(W + .06, 4.9), (X, 4.9), (X, Y + .1), (W + .06, Y + .1)], -.05, .052, r=0, uv='world'); slab('ceil', [(0, 0), (X, 0), (X, Y), (0, Y)], H, .05, r=0, uv='world')
    wall('wall', (0, 0), (W, 0), H); wall('wall', (W, 0), (W, Y), H, [(1.1, 1.98, 0, 2.2), (5.45, 7.05, 0, 2.4)]); wall('wall', (W, Y), (0, Y), H, [(.12, W - .1, 0, 2.82)], t=.16); wall('wall', (0, Y), (0, 0), H, [(.1, 5.2, 0, 2.82), (9.0, 9.88, 0, 2.2)], t=.16)
    wall('wall', (W + .12, 4.9), (X, 4.9), H); wall('wall', (X, 4.9), (X, Y), H); wall('wall', (X, Y), (W + .12, Y), H, [(.2, 4.0, 0, 2.82)], t=.16); wall('wall', (W + .12, Y), (W + .12, 4.9), H, [(Y - 7.05, Y - 5.45, 0, 2.4)])
    skirt((W, 0), (W, Y), gaps=[(1.04, 2.04), (5.38, 7.12)]); skirt((0, 4.75), (0, 0), gaps=[(3.69, 4.69)]); skirt((W + .12, 4.9), (X, 4.9)); skirt((X, 4.9), (X, Y))
    with at(W, 1.54, 0, -90): door(.88, 2.18, leaf='wood', style=0, handle='black'); switch(3, .66)
    with at(0, .56, 0, 90): door(.88, 2.18, leaf='wood', style=0, handle='black')
    with at(W, 6.25, 0, -90):
        for s in (-1, 1): box('trim', s * .785, .06, 0, .05, .16, 2.365, .004)
        box('trim', 0, .06, 2.36, 1.62, .16, .06, .004)
    for s in (-1, 1):  # double door, both leaves open into the bedroom
        with at(W + .12, 6.25 + s * .735, 0, s * 8): box('wood', .40, 0, .012, .80, .04, 2.34, .003, grain='z'); lever('black', .72, -.02 * 1, 1.02, -1, -1); lever('black', .72, .02, 1.02, 1, -1)
    with at(0, Y + .08): glass_wall(.1, W - .12, 2.82, 5); glass_wall(W + .32, X - .2, 2.82, 3)
    with at(-.08, 0, 0, 90): glass_wall(4.8, 9.9, 2.82, 4)
    daylight(.15, W - .15, .05, 2.78, Y + .35, 4.2, (.30, -.80, -.42)); daylight(W + .35, X - .25, .05, 2.78, Y + .35, 4.2)
    with at(-.35, 0, 0, 90): daylight(4.85, 9.85, .05, 2.78, 0, 3.6)
    outside('homes_canal', (3.6, 7.0, 1.6), 28, 70, 75, -4.9, day=1.35)
    curtain('drape', .12, .62, .015, H - .02, Y - .14, 11, .05, 3); curtain('drape', W - .60, W - .08, .015, H - .02, Y - .14, 11, .05, 5); curtain('drape', W + .20, W + .75, .02, H - .02, Y - .14, 11, .05, 6); curtain('drape', X - .60, X - .08, .02, H - .02, Y - .14, 11, .05, 7)
    # open kitchen: tall wall, island with stools
    with at(5.35, 0, 0, 180):
        base_units(3.6, .62, .9, plan=(.6, .6, .6, .6), sink=None, hob=1.5, oven=1.5, handle='black'); box('counter', 1.8, -.008, .9, 3.6, .016, .56, .002); wall_units(3.6, 1.46, .86, .36, 'kitchen2', 5); box('dark', 1.5, -.18, 1.445, .60, .30, .012, .002)
        with at(3.1, -.3, .9, 170): kettle()
        with at(2.72, -.2, .9, 0): [ink(lathe('print', i * .11, 0, [(.034, 0), (.042, .004), (.042, .15), (.036, .158), (0, .160)], 28), c) for i, c in enumerate(('cream', 'sand', 'cream'))]
        with at(1.62, -.42, .908): pan(.11, .09)
    with at(6.10, .33, 0, 180): [box('kitchen2', (i - .5) * .72, .0, 0, .716, .64, 2.32, .003, grain='z') for i in range(2)]; [box('black', s * .05, -.33, .95, .012, .02, .8, .003) for s in (-1, 1)]
    with at(1.15, .33, 0, 180): box('kitchen2', 0, 0, 0, 1.16, .64, 2.32, .003, grain='z'); box('dark', 0, -.322, 1.02, .58, .012, .46, .004); slab_front('glass_dark', 0, -.3295, 1.10, .48, .28); box('steel', 0, -.324, 1.42, .56, .012, .07, .002)
    box('kitchen2', 3.55, 2.22, .06, 2.5, .72, .80, .004, grain='z'); box('dark', 3.55, 2.22, 0, 2.4, .62, .06, 0); box('counter', 3.55, 2.32, .86, 2.7, 1.0, .05, .004); [box('counter', 3.55 + s * 1.325, 2.32, 0, .05, 1.0, .86, .004) for s in (-1, 1)]
    with at(2.95, 2.12, .911, 180): sink_top()
    for x in (2.75, 3.55, 4.35):
        with at(x, 3.10, 0, 178): stool('black', 'leather', .66)
        pendant(x, 2.32, 1.72, H, .12, 'black', 24, 'globe')
    with at(4.35, 2.30, .91): bowl(r=.17)
    # dining by the west glass
    with at(1.75, 5.30, 0, 90): table(2.0, .95, .75, 'wood', 'wood', .04, .12, 'blade')
    for y in (4.72, 5.88):
        with at(1.0, y, 0, 90): dining_chair('dwood', 'leather')
        with at(2.50, y, 0, -90): dining_chair('dwood', 'leather')
    with at(1.75, 5.30, .75): vase('ceramic', .30, .09, 10, 3)
    pendant(1.75, 4.90, 1.60, H, .19, 'black', 34); pendant(1.75, 5.70, 1.60, H, .19, 'black', 34)
    # living room
    with at(6.20, 8.50, 0, -90):
        sofa(2.75, 1.0, 'sofa', 3, chaise=.62); [pillow(m, x, .14, .62, .50, .50, .16, tilt=66, turn=t, seed=i) for i, (m, x, t) in enumerate((('cush1', -1.0, 9), ('cush2', -.55, -6), ('sofa2', 1.0, -8)))]
        with at(-.10): throw('throw', [(.53, .40), (.52, .66), (.45, .715), (.32, .74), (.23, .60), (.12, .56), (-.20, .545), (-.45, .52), (-.535, .43), (-.54, .20)], .66, 4, 3)
    with at(4.25, 8.35): rug(3.0, 2.9, 'rug')
    with at(4.05, 8.15, .015): round_table(.46, .34, 'counter', 'black', .03)
    with at(4.42, 8.72, .015): round_table(.30, .44, 'dwood', 'black', .024)
    with at(4.0, 8.05, .355, 24): stack(3, 7, .30, .22)
    with at(4.18, 8.33, .355): vase('teal', .16, .05, 4, 9)
    with at(4.42, 8.70, .455, 40): mug('teal')
    for x, y, t in ((2.35, 9.02, 122), (2.30, 7.72, 72)):
        with at(x, y, 0, t): armchair('leather', 'dwood')
    with at(6.95, 7.42, 0, -90): drawers(.60, .36, .56, 2, 'wood')
    with at(6.95, 7.32, .56): table_lamp(.50, 'teal')
    with at(6.98, 7.60, .56, -76): frame()
    with at(W, 8.55, 1.32, -90): art('art_big', 1.76, 1.10, 'black')
    with at(.45, 9.45): palm(2.3, 5, 13, .22)
    with at(W, 3.9, 0, -90):
        with at(0, -.17): console(1.7, .80, .32, 'wood')
    with at(W, 3.55, 1.20, -90): art('art_dunes', .66, .88, 'black')
    with at(W, 4.30, 1.20, -90): art('art_dhow', .66, .88, 'black')
    with at(7.02, 4.55, .80): table_lamp(.46, 'ceramic')
    with at(6.98, 3.35, .80, -86): books(.36, .26, .18, 2)
    with at(6.92, 5.12, 0, -84): suitcase()
    # master bedroom behind the double door
    with at(X - 1.22, 7.35, 0, -90): bed(1.8, 2.05, 'dwood', 'sheet', 'duvet', 2, 1.25, 'bedfab', 'throw', seed=4, deco=('cush1', 'sofa2'))
    for y in (6.05, 8.65):
        with at(X - .24, y, 0, -90):
            drawers(.50, .42, .50, 2, 'dwood')
            with at(0, .02, .50): table_lamp(.46)
    with at(X, 7.35, 1.62, -90): art('art_arches', .72, .96, 'black')
    with at(9.4, 7.3, .002): rug(2.6, 3.0, 'rug')
    with at(9.6, 5.22, 0, 180): wardrobe(3.0, 2.6, .6, 5, 'wood')
    with at(W, 5.0, 2.62, -90): grille(1.4, .13)
    with at(W, 8.8, 2.62, -90): grille(1.4, .13)
    lights([(1.4, 1.2), (3.0, 1.2), (4.6, 1.2), (6.2, 2.6), (1.0, 3.6), (4.6, 4.4), (3.4, 6.4), (5.6, 6.4), (1.4, 8.0), (3.4, 9.0), (5.6, 9.2), (8.4, 6.0), (8.4, 9.0), (10.6, 9.2)], H, 74)
    go('home-sit', 'hero', 6.12, 8.52, 182, 'sit'); go('home-stand', 'hero', 3.55, 9.35, 96, 'text')
    cam('a', (6.75, 4.35, 1.68), (2.35, 8.55, 1.12), 66); cam('b', (5.25, 7.0, 1.60), (3.75, 6.15, 1.45), 40); cam('c', (3.45, 5.10, 1.60), (4.98, 6.22, 1.45), 42); cam('d', (2.75, 9.55, 1.75), (4.9, 2.2, .95), 62); cam('bed', (7.24, 5.66, 1.62), (10.6, 7.5, .85), 62)
    return dict(box=(0, 0, 0, X, Y, H), mark=(4.35, 6.18, 0, -90), range=4., exposure=1.0, key=dict(dir=[-.2, .8, .9], color=[1, .94, .86], power=1.2), probe=(3.8, 6.6, 1.5))
def sink_top(m='dark'):
    """Flat basin set on a stone top, with a bridge tap."""
    slab(m, round_rect(0, 0, .52, .40, .03), 0, .004, .0015); box('black', 0, 0, .0042, .46, .34, .001, 0); lathe('black', 0, .235, [(.024, 0), (.024, .006), (.016, .012), (.015, .12)], 24); tube('black', smooth_path([(0, .235, .12), (0, .235, .30), (0, .19, .36), (0, .11, .36), (0, .06, .31), (0, .058, .26)], 7), .0105, 14)


# ---- 5. Penthouse with a view of the Burj ----------------------------------------------------------------------------------------
def penthouse():
    basics(0xece7de, 0xefebe3, 0x7a5638); flat_mats(0xddd5c8, 'calacatta', drape=0xc9bfae, sofa_=0xddd4c6, sofa2=0x2f5a5a, rug_=0xc4b9a6, kitchen=0x3a2f28, kitchen2=0x6b4a30, counter=0xe9e4da, rough=.11, weave='linen'); X, Y, H, Z = 12., 10., 6.1, 3.05
    paint('leather', 0x7c4a2c, .42); paint('stone', 0xe4ded3, .12, set='calacatta'); paint('cloud', 0xf2eadb, .85, set='linen', two=True); paint('deck', 0x9a7652, .6, set='oak_wide'); paint('water', 0x2f8d99, .04); paint('pooltile', 0x6fb7bd, .2, set='zellige'); paint('throw', 0xa77b4c, .93, set='linen', two=True); paint('duvet', 0xe9e5db, .9, set='linen', bump=.6); paint('bronze', 0x6d5238, .34, .9)
    slab('floor', [(0, 0), (X, 0), (X, Y + .1), (0, Y + .1)], -.05, .05, r=0, uv='world'); slab('ceil', [(0, 0), (X, 0), (X, Y), (0, Y)], H, .05, r=0, uv='world')
    wall('wall', (0, 0), (X, 0), H, [(9.9, 11.1, 0, 2.35)]); wall('wall', (X, 0), (X, Y), H); wall('wall', (X, Y), (0, Y), H, [(.1, X - .1, 0, 5.85)], t=.16); wall('wall', (0, Y), (0, 0), H); skirt((X, 0), (X, Y)); skirt((0, Y), (0, 0), gaps=[(1.7, 6.0)])
    with at(10.5, 0, 0, 180): door(1.18, 2.34, leaf='dwood', style=0, handle='brass'); switch(3, -.82)
    with at(0, Y + .08): glass_wall(.1, X - .1, 5.85, 5, m='bronze', bars=(2.98,), t=.07, depth=.14)
    daylight(.15, X - .15, .05, 5.8, Y + .40, 3.6, (.34, -.80, -.44))
    # terrace, pool edge and the city
    slab('deck', [(-.5, Y + .16), (X + .5, Y + .16), (X + .5, Y + 3.0), (-.5, Y + 3.0)], -.07, .05, uv='world'); box('stone', X / 2, Y + 3.08, -.07, X + 1, .16, .055, .004, uv='world'); box('water', X / 2, Y + 4.5, -.20, X + 1, 2.7, .165, 0); box('pooltile', X / 2, Y + 5.9, -.35, X + 1, .10, .325, .003); slab_front('pooltile', X / 2, Y + 3.17, -.3, X + 1, .25)
    for x in (2.2, 4.5):
        with at(x, Y + 1.75, -.02, 176): lounger()
    with at(3.36, Y + 1.5, -.02): round_table(.22, .40, 'stone', 'bronze', .02)
    for x, k in ((.35, 3), (9.4, 6), (11.4, 8)):
        with at(x, Y + 1.9, -.02): palm(2.1, k, 12, .24, 'case' if k == 6 else 'ceramic')
    outside('homes_downtown', (6.0, 5.0, 1.7), 0, 80, 75, 9.8, day=1.35)
    curtain('drape', .10, .85, .015, H - .06, Y - .16, 10, .06, 3); curtain('drape', X - .85, X - .10, .015, H - .06, Y - .16, 10, .06, 5)
    # gallery over the kitchen, with stairs along the right wall
    box('ceil', X / 2 - .75, 1.8, Z - .28, X - 1.5, 3.6, .26, .004); box('floor', X / 2 - .75, 1.8, Z - .02, X - 1.5, 3.6, .02, 0, uv='world'); box('bronze', X / 2 - .75, 3.61, Z - .29, X - 1.5, .025, .30, .003); g = glow('emit_night_strip', 0xffdcae, 5.); box(g, X / 2 - .75, 3.585, Z - .295, X - 1.7, .012, .006, 0); area((X / 2 - .75, 3.57, Z - .30), (X - 1.7, .03), 70, (1, .82, .6), only='night')
    n = 6; w = (X - 1.56) / n
    for i in range(n): slab_front('glass', .03 + (i + .5) * w, 3.56, Z + .02, w - .02, 1.02)
    tube('bronze', [(.03, 3.56, Z + 1.05), (X - 1.5, 3.56, Z + 1.05)], .02, 14); m_ = 17
    for i in range(m_): z = (i + 1) * Z / m_; y = 8.0 - (i + .5) * .272; box('dwood', X - .72, y, z - .055, 1.36, .30, .055, .004, grain='x')
    box('bronze', X - 1.43, 5.7, 0, .02, .02, .02, 0); [slab_side(X - 1.42, 8.12 - i * .92, 8.12 - (i + 1) * .92, i * .92 / .272 * Z / m_ + .10, (i + 1) * .92 / .272 * Z / m_ + .10) for i in range(5)]; tube('bronze', [(X - 1.42, 8.12, 1.12), (X - 1.42, 3.52, 1.12 + 4.6 / .272 * Z / m_)], .02, 14)
    # bedroom corner on the gallery: only the edge shows
    with at(2.9, 1.25, Z, 180): bed(1.8, 2.0, 'dwood', 'sheet', 'duvet', 2, 1.2, 'sofa2', None, seed=4)
    with at(7.0, .5, Z, 180): wardrobe(3.4, 2.6, .6, 5, 'dwood', 'bronze')
    # kitchen under the gallery
    with at(6.3, 0, 0, 180):
        base_units(4.2, .64, .9, plan=(.6, .6, .6), sink=None, hob=2.1, oven=2.1, handle='bronze'); box('stone', 2.1, -.008, .9, 4.2, .016, .60, .002, uv='world'); wall_units(4.2, 1.5, .90, .36, 'kitchen2', 6); box('dark', 2.1, -.18, 1.485, .60, .30, .012, .002)
        with at(3.6, -.3, .9, 170): kettle()
        with at(.7, -.2, .9): vase('ceramic', .24, .07, 6, 2)
    with at(1.05, .36, 0, 180): [box('kitchen2', (i - .5) * .92, 0, 0, .916, .70, 2.72, .003, grain='z') for i in range(2)]; [box('bronze', s * .05, -.36, .9, .012, .02, 1.0, .003) for s in (-1, 1)]
    with at(7.6, .36, 0, 180): box('kitchen2', 0, 0, 0, 2.4, .70, 2.72, .003, grain='z')
    box('stone', 4.2, 2.35, 0, 3.4, 1.05, .92, .006, 2, uv='world')
    with at(3.4, 2.15, .92, 180): sink_top()
    with at(5.2, 2.35, .92): bowl(r=.19)
    for x in (2.95, 3.75, 4.55, 5.35):
        with at(x, 3.12, 0, 178): stool('bronze', 'leather', .68)
    for x in (3.1, 4.2, 5.3): pendant(x, 2.35, 1.80, Z - .28, .13, 'bronze', 30, 'globe')
    # fire place wall
    box('stone', .10, 6.15, 0, .20, 4.2, H - .02, .004, uv='world'); box('dark', .195, 6.15, .42, .02, 2.2, .34, .003); fire(.24, 6.15, .47, 1.9)
    with at(.215, 6.15, 1.45, 90): tv(2.05, 0, False)
    box('dwood', .34, 6.15, .12, .46, 4.2, .22, .006, grain='y')
    with at(.36, 7.85, .34, 74): frame()
    with at(.36, 4.55, .34, 90): stack(3, 3, .30, .22)
    with at(.36, 5.0, .34): vase('teal', .24, .07, 6, 4)
    # living room
    with at(4.35, 6.35): rug(4.6, 4.0, 'rug')
    with at(6.35, 6.35, 0, -90):
        sofa(3.7, 1.06, 'sofa', 4, chaise=.70); [pillow(m, x, .14, .64, .52, .52, .17, tilt=66, turn=t, seed=i) for i, (m, x, t) in enumerate((('sofa2', -1.45, 9), ('cush2', -.95, -7), ('sofa2', .75, 6), ('leather', 1.42, -8)))]
        with at(-.35): throw('throw', [(.56, .40), (.55, .66), (.48, .715), (.35, .74), (.26, .60), (.15, .56), (-.20, .545), (-.48, .52), (-.565, .43), (-.57, .20)], .70, -4, 3)
    for x, y, t in ((3.2, 8.45, 158), (4.6, 8.55, 196)):
        with at(x, y, 0, t): armchair('sofa2', 'dwood')
    with at(4.05, 6.55, .015): round_table(.58, .33, 'stone', 'bronze', .04)
    with at(3.42, 5.85, .015): round_table(.36, .44, 'dwood', 'bronze', .026)
    with at(4.0, 6.4, .345, 24): stack(3, 7, .34, .25)
    with at(4.22, 6.78, .345): vase('ceramic', .28, .09, 9, 9)
    with at(3.42, 5.85, .455, 40): mug('teal')
    # dining
    with at(8.75, 5.4, 0, 90): table(2.6, 1.05, .75, 'dwood', 'dwood', .045, .5, 'blade')
    for y in (4.55, 5.4, 6.25):
        with at(7.95, y, 0, 90): dining_chair('dwood', 'leather')
        with at(9.55, y, 0, -90): dining_chair('dwood', 'leather')
    with at(8.75, 5.4, .75): bowl(r=.20, fruit=False)
    # a cloud of glass globes over the living room
    r = random.Random(3); mat('emit_day_globe', 0xf4efe4, power=.9)
    for i in range(11): a = i * 2.4; q = 1.05 * (i / 11) ** .5; pendant(4.3 + q * cos(a), 6.4 + q * sin(a), 2.95 + r.uniform(0, 1.5), H, r.uniform(.09, .16), 'bronze', 24, 'globe')
    with at(.55, 9.2): palm(3.0, 5, 14, .28)
    with at(X - .30, 9.0, 0, -100): suitcase()
    with at(X, 8.75, 1.35, -90): art('art_big', 1.92, 1.20, 'bronze')
    with at(X, 2.55, 1.25, -90): art('art_dunes', .90, 1.20, 'bronze')
    with at(.40, 3.95): floor_lamp(1.7, 'bronze')
    lights([(2.0, 1.2), (4.2, 1.2), (6.4, 1.2), (8.6, 1.6), (8.6, 3.0)], Z - .28, 60); lights([(2.0, 5.0), (2.0, 7.6), (6.4, 4.6), (6.6, 8.2), (8.75, 5.4), (9.6, 8.4)], H, 260, deg=70)
    go('home-sit', 'hero', 6.28, 6.35, 182, 'sit'); go('home-stand', 'hero', 6.9, 9.30, 96, 'text')
    cam('a', (9.75, 3.35, 1.72), (3.5, 8.0, 2.05), 68); cam('b', (8.55, 9.15, 1.60), (7.05, 8.35, 1.45), 40); cam('c', (6.75, 7.35, 1.60), (8.25, 8.42, 1.45), 42); cam('d', (2.5, 9.5, 1.85), (8.2, 2.4, 1.85), 66); cam('pool', (8.4, Y - .30, 1.70), (2.2, Y + 7.0, 1.35), 62)
    return dict(box=(0, 0, 0, X, Y, H), mark=(7.6, 8.38, 0, -90), range=4., exposure=1.0, key=dict(dir=[-.2, .8, .9], color=[1, .94, .86], power=1.2), probe=(5.5, 6.0, 1.8))
def slab_side(x, y0, y1, z0, z1): card('glass', [(x, y0, z0), (x, y1, z1), (x, y1, z1 + .95), (x, y0, z0 + .95)])
def lounger():
    for s in (-1, 1): box('bronze', s * .31, 0, .24, .03, 1.95, .035, .005); [box('bronze', s * .31, y, 0, .03, .03, .25, .003) for y in (-.85, .75)]
    cushion('sheet', 0, -.30, .275, .60, 1.30, .09, .035, .008, 8)
    with at(0, .34, .30, 0, (38, 'X')): cushion('sheet', 0, .32, 0, .60, .68, .09, .035, .008, 8)
    with at(0, .78, .74, 0, (38, 'X')): pillow('cush1', 0, 0, .05, .44, .26, .11, seed=1)
def fire(x, y, z, L):
    """Flat gas fire: a row of small flames, seen by day and night."""
    mat('emit_fire', 0xff9a3c, power=4.); r = random.Random(2); box('black', x, y, z - .03, .06, L, .03, .003)
    for i in range(44): t = y - L / 2 + .04 + i * (L - .08) / 43; h = r.uniform(.05, .15); lathe('emit_fire', x + r.uniform(-.008, .008), t, [(.006, 0), (.013, h * .25), (.009, h * .6), (0, h)], 8, z)
    area((x + .03, y, z + .08), (.12, L), 9, (1, .55, .25), (0, -pi / 2, 0))


ROOMS = dict(partition=partition, studio=studio, onebed=onebed, twobed=twobed, penthouse=penthouse)
if __name__ == '__main__':
    rid = sys.argv[1]; k = ROOMS[rid]()
    if len(sys.argv) > 2 and sys.argv[2] == 'preview':
        for when in (sys.argv[3] if len(sys.argv) > 3 else 'day,night').split(','): preview(rid, when, sys.argv[4].split(',') if len(sys.argv) > 4 else None, spp=int(os.environ.get('SPP', 24)), w=int(os.environ.get('W', 960)), h=int(os.environ.get('W', 960)) * 9 // 16)
        sys.stdout.flush(); os._exit(0)
    finish(rid, light=('day', 'night'), **k)
