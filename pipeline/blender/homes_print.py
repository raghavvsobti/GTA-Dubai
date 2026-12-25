"""The picture sheet of the homes: the drawn family photo, art for the walls, labels, packets and plain colours.

  python homes_print.py MASTERS [ASSETS]     writes MASTERS/homes_print.png, art/textures/homes_print.json and, with ASSETS, the three webp sizes

Everything is drawn here. No photo, no real person, no brand.
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); OUT = sys.argv[1]; N = 4096; R = np.random.default_rng(7); im = Image.new('RGB', (N, N), (200, 196, 188)); BOX = {}; pen = [0, 0, 0]


def font(size, w=600, ar=False):
    f = f'{OUT}/readex_{"ar" if ar else "la"}.ttf'
    if not os.path.exists(f): from fontTools.ttLib import TTFont; t = TTFont(f'{ROOT}/node_modules/@fontsource-variable/readex-pro/files/readex-pro-{"arabic" if ar else "latin"}-wght-normal.woff2'); t.flavor = None; t.save(f)
    f = ImageFont.truetype(f, size); f.set_variation_by_axes([w]); return f
def put(name, pic):
    """Next free place, row by row. Tall pictures come first."""
    w, h = pic.size
    if pen[0] + w + 8 > N: pen[0] = 0; pen[1] += pen[2] + 8; pen[2] = 0
    im.paste(pic, (pen[0], pen[1])); assert pen[1] + h <= N, name; BOX[name] = [(pen[0] + 2) / N, (pen[1] + 2) / N, (w - 4) / N, (h - 4) / N]; pen[0] += w + 8; pen[2] = max(pen[2], h)
def noise(w, h, s, seed=0): a = np.random.default_rng(seed).normal(size=(max(2, h // s), max(2, w // s))).astype(np.float32); return np.asarray(Image.fromarray(a).resize((w, h), Image.BICUBIC))
def grain(p, k=5, seed=0): a = np.asarray(p, np.float32); h, w = a.shape[:2]; return Image.fromarray(np.clip(a + (noise(w, h, 2, seed) * k + noise(w, h, 9, seed + 1) * k * .8 + noise(w, h, 90, seed + 2) * k)[..., None], 0, 255).astype('uint8'))
def paper(w, h, c): return Image.new('RGB', (w, h), c)
def blob(d, pts, c, s=8):
    """Closed soft shape through the points."""
    P = np.array(pts, float); n = len(P); o = []
    for i in range(n):
        a, b, e, f = P[i - 1], P[i], P[(i + 1) % n], P[(i + 2) % n]
        for t in np.arange(s) / s: o.append(tuple(.5 * (2 * b + (e - a) * t + (2 * a - 5 * b + 4 * e - f) * t * t + (3 * b - a - 3 * e + f) * t ** 3)))
    d.polygon(o, fill=c)


def person(d, x, y, k, skin, hair, top, kind, trim=(230, 190, 90)):
    """Half figure of a family portrait: x = middle, y = shoulders, k = size."""
    q = lambda a, b: (x + a * k, y + b * k); sh = tuple(int(v * .84) for v in skin)
    if kind == 'mother': blob(d, [q(-62, -95), q(-50, -165), q(0, -196), q(50, -165), q(62, -95), q(84, 20), q(70, 130), q(-70, 130), q(-84, 20)], tuple(int(v * .8) for v in top))
    if kind == 'girl': blob(d, [q(-52, -100), q(-44, -158), q(0, -180), q(44, -158), q(52, -100), q(62, 20), q(40, 60), q(-40, 60), q(-62, 20)], hair)
    blob(d, [q(-34, -8), q(-92, 16), q(-118, 90), q(-122, 330), q(122, 330), q(118, 90), q(92, 16), q(34, -8)], top)
    blob(d, [q(-22, -52), q(22, -52), q(26, 2), q(0, 26), q(-26, 2)], sh); blob(d, [q(-44, -130), q(-30, -166), q(30, -166), q(44, -130), q(40, -82), q(18, -50), q(-18, -50), q(-40, -82)], skin)
    for s in (-1, 1): d.ellipse([*q(s * 46 - 8, -120), *q(s * 46 + 8, -96)], fill=sh)
    if kind == 'mother': blob(d, [q(-54, -92), q(-46, -160), q(0, -186), q(46, -160), q(54, -92), q(42, -128), q(0, -156), q(-42, -128)], hair); d.ellipse([*q(-4, -140), *q(4, -132)], fill=(168, 40, 48)); blob(d, [q(-30, 0), q(-92, 14), q(-116, 90), q(-60, 200), q(40, 330), q(110, 330), q(10, 160)], tuple(min(255, int(v * 1.12)) for v in top)); d.line([q(-30, 2), q(10, 160), q(110, 330)], fill=trim, width=int(7 * k), joint='curve')
    elif kind == 'girl': blob(d, [q(-48, -96), q(-44, -154), q(0, -176), q(44, -154), q(48, -96), q(30, -140), q(-10, -150)], hair)
    else: blob(d, [q(-48, -106), q(-46, -158), q(-10, -184), q(36, -176), q(50, -140), q(46, -106), q(38, -140), q(0, -150), q(-38, -138)], hair)
    for s in (-1, 1): d.ellipse([*q(s * 17 - 4.5, -112), *q(s * 17 + 4.5, -103)], fill=(36, 26, 24)); d.arc([*q(s * 17 - 11, -128), *q(s * 17 + 11, -112)], 200, 340, fill=hair, width=max(2, int(3.4 * k)))
    d.line([q(1, -104), q(-4, -86), q(4, -84)], fill=sh, width=max(2, int(3 * k)), joint='curve'); d.chord([*q(-15, -84), *q(15, -62)], 12, 168, fill=(250, 244, 236)); d.arc([*q(-17, -86), *q(17, -62)], 10, 170, fill=(150, 66, 60), width=max(2, int(3.6 * k)))
    if kind == 'father': blob(d, [q(-18, -88), q(0, -94), q(18, -88), q(16, -82), q(0, -86), q(-16, -82)], hair); d.polygon([q(-26, -4), q(0, 40), q(26, -4), q(40, 6), q(0, 70), q(-40, 6)], fill=(246, 242, 234))
def family():
    w, h = 2400, 1800; p = paper(w, h, (226, 178, 112)); d = ImageDraw.Draw(p); g = np.linspace(0, 1, h)[:, None, None]; a = np.asarray(p, np.float32) * (1.05 - .22 * g); p = Image.fromarray(a.astype('uint8')); d = ImageDraw.Draw(p)
    d.rectangle([760, 170, 1640, 1800], fill=(44, 104, 118)); d.rectangle([810, 220, 1590, 1800], fill=(60, 132, 146)); d.line([1200, 220, 1200, 1800], fill=(38, 92, 104), width=16)
    for x in (860, 1250): [d.rectangle([x, y, x + 290, y + 380], outline=(40, 98, 110), width=14) for y in (290, 760, 1230)]
    r = np.random.default_rng(3)
    for i in range(520): t = r.random(); x = 250 + 420 * r.random() * (1 - t * .3) + (1450 if i % 2 else 0) - (120 if i % 2 else 160); y = 40 + t * 900 * r.random(); s = r.uniform(16, 38); c = [(196, 52, 110), (222, 84, 140), (80, 118, 62), (60, 98, 52)][int(r.integers(0, 4))]; d.ellipse([x, y, x + s * 1.5, y + s], fill=c)
    for i in range(27): x = 760 + i * 34; y = 200 + 120 * (abs(math.sin(i / 9 * math.pi))) ; d.ellipse([x - 24, y - 24, x + 24, y + 24], fill=(238, 148, 34) if i % 2 else (246, 190, 52))
    person(d, 850, 900, 2.35, (172, 116, 78), (52, 48, 50), (232, 224, 206), 'father'); person(d, 1500, 930, 2.25, (186, 130, 92), (34, 24, 24), (156, 40, 62), 'mother'); person(d, 430, 1230, 1.95, (180, 122, 84), (28, 20, 20), (232, 168, 60), 'girl'); person(d, 1960, 1200, 1.95, (170, 112, 76), (28, 22, 22), (62, 112, 156), 'boy')
    p = p.filter(ImageFilter.GaussianBlur(2.2)).resize((1200, 900), Image.LANCZOS); a = np.asarray(p, np.float32); y, x = np.mgrid[-1:1:900j, -1:1:1200j]; a *= (1 - .20 * (x * x + y * y))[..., None]; a = a * np.array([1.03, 1, .93]) + 6; b = paper(1240, 940, (248, 244, 234)); b.paste(grain(Image.fromarray(np.clip(a, 0, 255).astype('uint8')), 4), (20, 20)); return b
def dunes(w=1080, h=1440):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); x /= w; y /= h; a = np.array([240, 214, 180]) * (1 - y[..., None] * .10) + np.array([-14, -30, -34]) * np.exp(-((y - .45) / .2) ** 2)[..., None]; r = np.hypot(x - .66, (y - .30) * h / w); a = np.where((r < .13)[..., None], np.array([214, 98, 58]), a)
    for i, (c, y0, am, f, ph) in enumerate((((222, 170, 124), .48, .05, 1.1, .3), ((204, 140, 96), .58, .07, .9, 2.2), ((176, 104, 68), .69, .06, 1.3, 4.), ((126, 66, 48), .82, .05, .8, 1.))): e = y0 + am * np.sin(x * f * 6.28 + ph) + .02 * np.sin(x * 17 + i); s = np.clip((y - e) * h / 2, 0, 1)[..., None]; t = np.clip((y - e) / .18, 0, 1)[..., None]; a = a * (1 - s) + s * (np.array(c) * (1.10 - .22 * t))
    return grain(Image.fromarray(np.clip(a, 0, 255).astype('uint8')), 5, 3)
def arches(w=1080, h=1440):
    p = paper(w * 2, h * 2, (238, 231, 217)); d = ImageDraw.Draw(p)
    for x, y, k, c in ((1080, 2500, 820, (32, 82, 84)), (1080, 2500, 640, (222, 172, 112)), (1080, 2500, 470, (190, 92, 58)), (1080, 2500, 300, (238, 231, 217)), (1080, 2500, 150, (44, 48, 56))): d.ellipse([x - k, y - k * 1.55 - k, x + k, y - k * 1.55 + k], fill=c); d.rectangle([x - k, y - k * 1.55, x + k, y], fill=c)
    d.ellipse([260, 240, 560, 540], fill=(190, 92, 58)); return grain(p.resize((w, h), Image.LANCZOS), 5, 5)
def dhow(w=1080, h=1440):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); x /= w; y /= h; a = np.array([236, 214, 190]) + (np.array([52, 112, 128]) - np.array([236, 214, 190])) * np.clip((y - .56) * 60, 0, 1)[..., None]; a = a + (np.sin(y * 260 + np.sin(x * 9) * 3) * 8 * (y > .57) * np.clip((y - .5) * 3, 0, 1))[..., None]; p = Image.fromarray(np.clip(a, 0, 255).astype('uint8')); d = ImageDraw.Draw(p)
    d.ellipse([w * .62, h * .16, w * .80, h * .16 + w * .18], fill=(224, 124, 74)); blob(d, [(230, 860), (300, 930), (620, 950), (820, 880), (900, 800), (760, 850), (420, 860)], (74, 44, 32)); d.line([(520, 870), (560, 330)], fill=(60, 38, 30), width=12); blob(d, [(330, 620), (640, 250), (860, 520), (700, 760), (520, 790)], (244, 234, 214)); d.line([(320, 640), (660, 230)], fill=(60, 38, 30), width=9); return grain(p, 6, 8)
def strokes(w=1920, h=1200):
    """Large quiet painting for the big rooms."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); x /= w; y /= h; n = noise(w, h, 240, 1) * .05 + noise(w, h, 60, 2) * .012; a = np.full((h, w, 3), (236, 228, 214), np.float32); br = noise(w, h, 4, 5) * .5 + np.asarray(Image.fromarray(np.random.default_rng(6).normal(size=(h // 3, 12)).astype(np.float32)).resize((w, h), Image.BICUBIC)) * .7
    for c, y0, hh, x0, x1, k in (((196, 150, 104), .34, .17, .06, .74, .9), ((38, 78, 84), .60, .15, .24, .95, .92), ((186, 88, 54), .78, .05, .10, .52, .9), ((34, 38, 44), .47, .018, .30, .90, .8), ((222, 186, 120), .16, .05, .55, .92, .8)):
        e = np.clip((hh - np.abs(y - y0 - n - .03 * np.sin(x * 4 + y0 * 9))) * 34 + br * 1.1, 0, 1) * np.clip((x - x0) * 26 + br, 0, 1) * np.clip((x1 - x) * 22 + br, 0, 1) * k; a = a * (1 - e[..., None]) + e[..., None] * (np.array(c) * (1 + br[..., None] * .05))
    return grain(Image.fromarray(np.clip(a, 0, 255).astype('uint8')), 4, 9)
def label(t, s=None, c=(248, 240, 214), pen_=(38, 60, 128), size=(560, 150)):
    p = paper(*size, c); d = ImageDraw.Draw(p); d.text((size[0] / 2, size[1] / 2), t, font=font(96 if len(t) < 9 else 66, 500), fill=pen_, anchor='mm'); return grain(p.rotate(.6, Image.BICUBIC, fillcolor=c), 5, len(t))
def note(title, lines, c=(252, 246, 196), size=(620, 760)):
    p = paper(*size, c); d = ImageDraw.Draw(p); d.text((40, 40), title, font=font(60, 700), fill=(160, 44, 40)); [d.text((40, 150 + i * 88), l, font=font(48, 400), fill=(40, 50, 80)) for i, l in enumerate(lines)]; return grain(p, 4, 2)
def calendar():
    p = paper(700, 900, (250, 248, 242)); d = ImageDraw.Draw(p); d.rectangle([0, 0, 700, 330], fill=(30, 98, 100)); blob(d, [(0, 330), (0, 230), (160, 190), (330, 250), (520, 180), (700, 240), (700, 330)], (222, 172, 112), 12); d.ellipse([500, 50, 590, 140], fill=(244, 206, 120))
    for i in range(31): x, y = i % 7, i // 7; q = i < 12; d.text((62 + x * 96, 480 + y * 88), str(i + 1), font=font(40, 500), fill=(60, 60, 66) if x < 5 else (180, 60, 50), anchor='mm'); q and d.line([(38 + x * 96, 500 + y * 88), (86 + x * 96, 460 + y * 88)], fill=(170, 40, 40), width=5)
    [d.text((62 + i * 96, 400), t, font=font(32, 600), fill=(120, 120, 126), anchor='mm') for i, t in enumerate('MTWTFSS')]; return grain(p, 3, 4)
def packet(t, sub, c, e, ar=''):
    p = paper(420, 560, c); d = ImageDraw.Draw(p); d.rectangle([0, 330, 420, 560], fill=e); d.ellipse([110, 210, 310, 410], fill=(250, 244, 230)); d.text((210, 90), t, font=font(76, 700), fill=(252, 248, 240), anchor='mm'); d.text((210, 500), sub, font=font(38, 500), fill=(252, 248, 240), anchor='mm'); ar and d.text((210, 310), ar, font=font(64 if len(ar) < 5 else 42, 600, True), fill=e, anchor='mm'); return grain(p, 3, len(t))
def sticker():
    p = paper(420, 420, (181, 83, 45)); d = ImageDraw.Draw(p); d.ellipse([8, 8, 412, 412], fill=(246, 238, 220)); d.ellipse([30, 30, 390, 390], fill=(28, 106, 107)); blob(d, [(60, 300), (150, 250), (250, 290), (360, 250), (340, 330), (210, 388), (90, 340)], (230, 186, 120)); d.text((210, 170), 'DXB', font=font(120, 700), fill=(246, 238, 220), anchor='mm'); return p
def tag(): p = paper(420, 280, (250, 246, 236)); d = ImageDraw.Draw(p); d.rectangle([0, 0, 420, 70], fill=(30, 40, 60)); d.text((210, 150), 'DUBAI', font=font(80, 700), fill=(30, 40, 60), anchor='mm'); [d.rectangle([40 + i * 14, 210, 40 + i * 14 + (4 + i * 7 % 8), 262], fill=(30, 40, 60)) for i in range(25)]; return p


for n, f in (('art_dunes', dunes), ('art_arches', arches), ('art_dhow', dhow)): put(n, f())
put('art_big', strokes()); put('family', family()); put('calendar', calendar())
put('roster', note('KITCHEN', ['Sat  Bilal', 'Sun  Arjun', 'Mon  Joel', 'Tue  You', 'Wash your pan,', 'thank you!'])); put('note', note('RENT', ['Due on the 1st', 'Water included', 'Shoes at the door'], (206, 230, 240)))
for i, q in enumerate((('RICE', '5 kg', (36, 104, 84), (214, 160, 70), 'أرز'), ('TEA', '200 bags', (160, 46, 40), (228, 178, 90), 'شاي'), ('SUGAR', '1 kg', (58, 104, 160), (240, 206, 120), 'سكر'), ('LENTILS', '1 kg', (212, 128, 44), (96, 60, 36), 'عدس'), ('OATS', '500 g', (232, 196, 120), (70, 100, 60), 'شوفان'), ('PASTA', '400 g', (40, 70, 120), (214, 90, 60), 'معكرونة'))): put(f'pack{i}', packet(*q))
for t in ('ARJUN', 'BILAL', 'JOEL', 'YOU'): put('label_' + t.lower(), label(t))
put('sticker', sticker()); put('tag', tag())
for n, c in dict(ink0=(176, 74, 48), ink1=(36, 84, 88), ink2=(226, 214, 190), ink3=(54, 62, 78), ink4=(214, 164, 86), ink5=(120, 134, 104), ink6=(150, 52, 58), ink7=(92, 120, 142), paper=(238, 231, 214), orange=(232, 128, 34), lime=(140, 168, 60), red=(186, 44, 40), blue=(44, 92, 150), yellow=(236, 188, 60), cream=(240, 230, 208), green=(48, 108, 76), pink=(214, 142, 138), sand=(206, 180, 142)).items(): put(n, grain(paper(96, 96, c), 1))
os.makedirs(OUT, exist_ok=True); im.save(f'{OUT}/homes_print.png'); json.dump(BOX, open(f'{ROOT}/art/textures/homes_print.json', 'w')); print('used', (pen[1] + pen[2]) / N)
if len(sys.argv) > 2:
    for n in (4096, 2048, 1024): os.makedirs(f'{sys.argv[2]}/rooms/{n}', exist_ok=True); f = f'{sys.argv[2]}/rooms/{n}/homes_print.webp'; im.resize((n, n), Image.LANCZOS).save(f, quality=80 if n > 1024 else 78, method=6); print(n, os.path.getsize(f) // 1024, 'KB')
