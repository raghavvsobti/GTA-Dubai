"""Signs, posters and views for the rooms, drawn with code. python rooms_pics.py [name ...]
Fonts: Readex Pro and Mukta from node_modules (OFL). No real authority, brand or logo."""
import io, math, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); OUT = os.path.join(os.environ.get('ASSETS', os.path.join(ROOT, 'public/assets')), 'rooms'); _f = {}
INK, TEAL, SAND, WHITE, CORAL = '#20302f', '#1f6f73', '#e9e2d3', '#fbfaf6', '#d9694a'


def font(size, w=500, ar=False):
    k = (w, ar)
    if k not in _f: t = TTFont(f'{ROOT}/node_modules/@fontsource-variable/readex-pro/files/readex-pro-{"arabic" if ar else "latin"}-wght-normal.woff2'); t = instantiateVariableFont(t, {'wght': w}); t.flavor = None; b = io.BytesIO(); t.save(b); _f[k] = b.getvalue()
    return ImageFont.truetype(io.BytesIO(_f[k]), int(size), layout_engine=ImageFont.Layout.RAQM)


def text(d, x, y, s, size, col=INK, w=500, ar=False, a='l'):
    d.text((x, y), s, font=font(size, w, ar), fill=col, anchor=a + 'm', **(dict(direction='rtl', language='ar') if ar else {}))


def save(im, name, q=90):
    for n in (2048, 1024):
        os.makedirs(f'{OUT}/{n}', exist_ok=True); k = n / 2048; im.resize((max(8, round(im.width * k)), max(8, round(im.height * k))), Image.LANCZOS).convert('RGB').save(f'{OUT}/{n}/{name}.webp', quality=q, method=6)
    print(name, im.size)


def new(w, h, col): im = Image.new('RGB', (w, h), col); return im, ImageDraw.Draw(im)
def mark(d, x, y, r, col=TEAL):
    """Own sign of the clinic: a leaf in a circle of petals."""
    for i in range(8): a = i * math.pi / 4; cx, cy = x + math.cos(a) * r * .62, y + math.sin(a) * r * .62; d.ellipse([cx - r * .30, cy - r * .30, cx + r * .30, cy + r * .30], fill=col)
    d.ellipse([x - r * .30, y - r * .30, x + r * .30, y + r * .30], fill=CORAL)


def sign_medical():
    im, d = new(3072, 336, WHITE); mark(d, 170, 168, 104); text(d, 320, 118, 'Medical Fitness Centre', 104, INK, 600); text(d, 322, 236, 'Check-up  ·  Blood test  ·  X-ray', 60, TEAL, 400); text(d, 2980, 160, 'مركز اللياقة الطبية', 128, INK, 600, True, 'r'); save(im, 'sign_medical')
def sign_id():
    im, d = new(3072, 336, WHITE); mark(d, 170, 168, 104); text(d, 320, 118, 'Identity Service Centre', 104, INK, 600); text(d, 322, 236, 'Fingerprints  ·  Photo  ·  Card', 60, TEAL, 400); text(d, 2980, 160, 'مركز خدمات الهوية', 128, INK, 600, True, 'r'); save(im, 'sign_id')


def rooms_sign(name, n, en, ar, col=TEAL):
    im, d = new(1024, 1024, col); text(d, 90, 300, n, 420, WHITE, 600); text(d, 90, 660, en, 118, WHITE, 500); text(d, 934, 830, ar, 130, '#cfe6e2', 500, True, 'r'); save(im, name)
def door_1(): rooms_sign('door_1', '1', 'Blood test', 'فحص الدم')
def door_2(): rooms_sign('door_2', '2', 'X-ray', 'الأشعة', '#2c4a5e')
def door_3(): rooms_sign('door_3', '3', 'Doctor', 'الطبيب', '#7a6a4c')


def poster_hands():
    """Six drawn steps of washing hands."""
    im, d = new(1448, 2048, '#e6f0ee'); d.rectangle([0, 0, 1448, 420], fill=TEAL); text(d, 100, 150, 'Clean hands', 140, WHITE, 600); text(d, 1348, 310, 'أيدٍ نظيفة', 130, '#cfe6e2', 600, True, 'r'); steps = [('Wet', 'بلّل'), ('Soap', 'صابون'), ('Palms', 'الكفّان'), ('Fingers', 'الأصابع'), ('Rinse', 'اشطف'), ('Dry', 'جفّف')]
    for i, (e, a) in enumerate(steps):
        x, y = 110 + i % 2 * 640, 500 + i // 2 * 500; d.rounded_rectangle([x, y, x + 590, y + 450], 36, fill=WHITE); cx, cy = x + 295, y + 170
        for s in (-1, 1):
            d.rounded_rectangle([cx + s * 62 - 58, cy - 40, cx + s * 62 + 58, cy + 110], 50, fill=['#c98f62', '#ad7348'][s > 0])
            for f in range(4): fx = cx + s * 62 - 45 + f * 30; d.rounded_rectangle([fx - 12, cy - 125 + abs(f - 1.5) * 16, fx + 12, cy + 10], 12, fill=['#c98f62', '#ad7348'][s > 0])
        if i in (0, 4):
            for k in range(5): qx = cx - 120 + k * 60; d.line([qx, cy - 120, qx - 14, cy - 70], fill='#4aa3c4', width=12)
        if i in (1, 2, 3):
            for k in range(9): qx, qy, r = cx + math.cos(k * 2.4) * 130, cy + math.sin(k * 1.7) * 70, 14 + k % 3 * 9; d.ellipse([qx - r, qy - r, qx + r, qy + r], outline='#7fb8c9', width=6)
        d.ellipse([x + 24, y + 24, x + 104, y + 104], fill=CORAL); text(d, x + 64, y + 63, str(i + 1), 54, WHITE, 600, a='m'); text(d, x + 40, y + 390, e, 66, INK, 500); text(d, x + 552, y + 388, a, 66, TEAL, 500, True, 'r')
    save(im, 'poster_hands')
def sign_rays():
    """The common warning sign for rays: black trefoil in a yellow triangle."""
    im, d = new(1024, 906, '#f4f4f1'); d.rounded_rectangle([14, 14, 1010, 892], 40, outline='#20302f', width=8); d.polygon([(512, 70), (930, 790), (94, 790)], fill='#141414'); d.polygon([(512, 132), (876, 760), (148, 760)], fill='#f2c21a'); cx, cy, r = 512, 545, 190
    for a in (-120, 0, 120): d.pieslice([cx - r, cy - r, cx + r, cy + r], a - 30 - 0, a + 30, fill='#141414')
    d.ellipse([cx - 62, cy - 62, cx + 62, cy + 62], fill='#f2c21a'); d.ellipse([cx - 40, cy - 40, cx + 40, cy + 40], fill='#141414'); save(im, 'sign_rays')
def poster_dunes():
    """Quiet picture: dunes, a ghaf tree and the sun."""
    im, d = new(2048, 1366, '#f0d9b8'); w, h = im.size
    for y in range(h): t = y / h; d.line([0, y, w, y], fill=tuple(int(a + (b - a) * t) for a, b in zip((201, 220, 222), (250, 222, 184))))
    d.ellipse([1390, 300, 1610, 520], fill='#fff3dc')
    for k, (b, c, a, f, p) in enumerate([(760, '#e3b98a', 60, 420, .4), (860, '#d49d68', 90, 520, 2.), (990, '#c07f4b', 110, 610, 3.6), (1130, '#a2623a', 90, 720, 5.)]):
        pts = [(x, b + a * math.sin(x / f + p) + a * .35 * math.sin(x / f * 2.3 + p * 2)) for x in range(0, w + 16, 16)]; d.polygon(pts + [(w, h), (0, h)], fill=c)
    tx, ty = 520, 940; d.line([tx, ty + 60, tx + 14, ty - 120, tx - 10, ty - 230], fill='#5a3d28', width=22, joint='curve'); import random; g = random.Random(3)
    for _ in range(260): a, r = g.random() * 6.28, g.random() ** .5; x, y = tx + math.cos(a) * r * 210, ty - 270 + math.sin(a) * r * 95; q = 10 + g.random() * 22; d.ellipse([x - q, y - q * .7, x + q, y + q * .7], fill=g.choice(['#4c6b43', '#5d7d4d', '#3f5a3c', '#6f8f58']))
    save(im.filter(ImageFilter.GaussianBlur(1)), 'poster_dunes')
def poster_steps():
    """The way through the centre in four steps."""
    im, d = new(2048, 1152, WHITE); text(d, 90, 130, 'Your visit', 120, INK, 600); text(d, 1958, 130, 'زيارتك', 120, INK, 600, True, 'r')
    for i, (e, a, c) in enumerate([('Token', 'الرقم', TEAL), ('Check-up', 'الفحص', '#2f7f6d'), ('Blood test', 'فحص الدم', CORAL), ('X-ray', 'الأشعة', '#2c4a5e')]):
        x = 90 + i * 478; d.rounded_rectangle([x, 270, x + 434, 1050], 44, fill=c); text(d, x + 50, 430, str(i + 1), 230, WHITE, 600); text(d, x + 50, 790, e, 74, WHITE, 500); text(d, x + 394, 920, a, 70, '#ffffff', 500, True, 'r')
        if i < 3: d.polygon([(x + 440, 640), (x + 472, 660), (x + 440, 680)], fill='#9aa5a3')
    save(im, 'poster_steps')


ALL = [sign_medical, sign_id, door_1, door_2, door_3, sign_rays, poster_hands, poster_dunes, poster_steps]
if __name__ == '__main__':
    for f in ALL:
        if not sys.argv[1:] or f.__name__ in sys.argv[1:]: f()
