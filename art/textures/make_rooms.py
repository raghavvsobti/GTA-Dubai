"""Tileable PBR sets for the rooms of the story. Height fields and noise, no photos.

  python make_rooms.py OUT [N] [set ...]     N = pixels, 4096 by default

Colours are neutral: the material of a room gives the colour, the picture only the variation around the mean.
Writes the same masters as make_textures.py, and art/textures/rooms_sets.json with size, mean colour and mean roughness, which rooms_kit.py reads.
encode_rooms.sh packs them.
"""
import json, os, re, sys
from pathlib import Path
HERE = Path(__file__).parent; exec(compile(re.sub(r'(?s)^if __name__ == "__main__":.*', '', (HERE / "make_textures.py").read_text(), flags=re.M), "make_textures.py", "exec"))
X, Y = np.meshgrid((np.arange(N, dtype=F) + .5) / N, (np.arange(N, dtype=F) + .5) / N)
grey = lambda v: np.repeat(np.asarray(v, F)[..., None], 3, 2)

def grid(nx, ny, gap, size, wob=0., off=None):
    """Joints between nx by ny tiles: 1 in the joint. gap and size in metres. Also an id per tile and the way to the edge in metres."""
    v = Y * ny; r = np.floor(v); u = X * nx + (r % 2 * off if off else 0); c = np.floor(u) % nx; du = (.5 - np.abs(u - np.floor(u) - .5)) * size / nx; dv = (.5 - np.abs(v - r - .5)) * size / ny; e = np.minimum(du, dv) + (wob if np.ndim(wob) else 0); return 1 - S(gap * .5 - .0002, gap * .5 + .0002, e), (r * nx + c).astype(np.int32), e

def tile_floor():
    """Polished porcelain, 120 cm, 2 mm joints. Soft clouds, thin veins and fine grains under the glaze."""
    g, i, e = grid(2, 2, .0022, 2.4); cloud = noise(301, 2, 26, 1.7); warp = noise(302, 3, 40, 1.8); vein = np.exp(-(np.abs(noise(303, 2, 14, 2.) + warp * .35) / .035) ** 1.1) * S(-.2, 1.2, noise(304, 2, 8, 1.)); grain = noise(305, 500, 1900, .2); chip = noise(306, 160, 700, .5); wipe = noise(307, 2, 90, 1.5, .2, 1.)
    c = .56 + .034 * cloud - .055 * vein + .012 * grain - .05 * S(1.7, 2.6, chip) + (rnd(i, 1) - .5) * .022; c = mix(c, .30 + .02 * grain, g); edge = S(.0011, .0032, e); h = -g * .0009 - (1 - edge) * .0004 + noise(308, 3, 14, 1.) * .000025
    save("tile_floor", 2.4, h, grey(c) * rgb(1.006, 1, .985), mix(.15 + .022 * np.clip(wipe, -1.5, 3) + .012 * grain + .05 * vein, .78, g), ao_k=.8)
def vinyl():
    """Homogeneous sheet for clinics: pressed chips in close tones, matt lacquer with a soft orange skin."""
    d, b, i = cells(311, 260, .95, .2); d2, b2, i2 = cells(312, 560, .95, .1); r, r2 = rnd(i, 1), rnd(i2, 2); fine = noise(313, 700, 1900); c = .56 + (r - .5) * .10 + (r2 - .5) * .055 - .17 * (r > .955) + .10 * (r < .05) + .008 * fine + .012 * noise(314, 2, 12, 1.2)
    skin = noise(315, 120, 420, .6); scuff = S(1.5, 3.2, noise(316, 6, 500, .9, .12, 1.) + .5 * noise(317, 3, 12, 1.)); save("vinyl", 2, skin * .000022 + noise(318, 4, 20, 1.) * .00005, grey(c) * rgb(1.0, 1.0, .99), .36 + .03 * skin + .10 * scuff + (r - .5) * .03, ao_k=0)
def paint():
    """Wall paint from a short roller: small bumps in close rows, matt."""
    b = noise(321, 180, 640, .7); b2 = noise(322, 60, 260, 1.); big = noise(323, 2, 9, 1.4); lap = noise(324, 3, 30, 1., 1., .08); h = np.tanh(b * .9) * .000050 + b2 * .000050 + lap * .00002; save("paint", 2, h, grey(.60 + .006 * big + .005 * b + .004 * lap), .74 + .035 * b + .02 * big, ao_k=.5)
def ceiling():
    """Mineral board, 60 cm, with pin holes and cracks, in a white metal grid of 24 mm."""
    g, i, e = grid(2, 2, .024, 1.2); d, b, j = cells(331, 330, 1., .1); pin = (1 - S(.10, .22, d)) * (rnd(j, 1) > .42); d2, _, j2 = cells(332, 95, 1., .5); worm = (1 - S(.05, .17, d2 + .10 * noise(333, 60, 300, 1.))) * (rnd(j2, 2) > .62); fine = noise(334, 400, 1800, .3); lip = S(.012, .0132, e) * (1 - S(.0205, .0218, e))
    body = 1 - g; h = body * (-.0045 - lip * .0045 - pin * .0016 * (1 - lip) - worm * .0014 * (1 - lip) + fine * .00007 * (1 - lip)); c = .62 + .008 * fine * body - .16 * body * np.maximum(pin, worm * .7) * (1 - lip) - .05 * lip; save("ceiling", 1.2, h, grey(c), mix(.90, .42, g), ao_k=1.2)
def oak():
    """Quarter cut oak veneer, grain along v. Fine dark pores, medullary flecks, leaves of 20 cm."""
    leaf = np.floor(X * 8); s = rnd((leaf % 8).astype(np.int32), 1); sh = lambda k, ay=.05: noise(k, 3, 900, .85, 1., 1 / ay * 1.0) if False else noise(k, 4, 1400, .7, 1., 22.); a = sh(341); a2 = noise(342, 2, 60, 1.3, 1., 16.); ring = np.sin((X * 8 * 11 + a2 * .9 + s * 40) * 2 * np.pi); pore = S(1.0, 2.0, noise(343, 300, 1900, .1, 1., 34.) + ring * .45); fleck = S(1.5, 2.3, noise(344, 40, 500, .4, 1., 3.)); fine = noise(345, 500, 1900, .2, 1., 6.)
    joint = np.exp(-(np.abs((X * 8) % 1 - .5) - .5) ** 2 / .000004); c = .40 + .030 * ring + .030 * a + .024 * a2 + (s - .5) * .06 + .012 * fine; hue = S(.25, .55, c)[..., None]; col = mix(rgb(.30, .205, .125), rgb(.64, .50, .355), hue); col = col * (1 - .30 * pore - .10 * joint)[..., None] + fleck[..., None] * rgb(.045, .038, .028)
    save("oak", 1.6, -pore * .00006 + a * .000014 + fine * .000006 - joint * .00004, col, .44 + .16 * pore - .08 * fleck + .02 * a, ao_k=.4)
def fabric():
    """Upholstery in a basket weave with two tones of yarn. 1.3 mm threads."""
    n = 192; u, v = X * n * 2, Y * n * 2; wu, wv = noise(351, 40, 700, .6) * .16, noise(352, 40, 700, .6) * .16; u, v = u + wu, v + wv; iu, iv = np.floor(u), np.floor(v); fu, fv = u - iu - .5, v - iv - .5; over = ((iu + iv) % 2) == 0
    warp_h = np.sqrt(np.clip(1 - (fu * 2) ** 2, 0, 1)) * (.62 + .38 * np.cos(fv * np.pi)) ; weft_h = np.sqrt(np.clip(1 - (fv * 2) ** 2, 0, 1)) * (.62 + .38 * np.cos(fu * np.pi)); H = np.where(over, warp_h, weft_h); twist = np.sin(np.where(over, v * 5 + u * 3, u * 5 + v * 3) * 2 * np.pi / 1.0); fz = noise(353, 700, 2000)
    yarn = np.where(over, rnd((iu % (2 * n)).astype(np.int32), 1), rnd((iv % (2 * n)).astype(np.int32), 2)); mel = noise(354, 60, 900, .5); c = .46 * (.62 + .46 * H) + (yarn - .5) * .11 + mel * .030 + twist * .010 * H; save("fabric", .5, H * .00038 + twist * .00002 + fz * .00002, grey(np.clip(c, .05, 1)), .88 - .06 * H, ao_k=1.3)
def leather():
    """Coated upholstery that a nurse can wipe: round pebbles in soft folds."""
    d, b, i = cells(361, 210, .95, .35); d2, b2, _ = cells(362, 420, .95, .3); p = S(.02, .42, b) * (.75 + .25 * rnd(i, 1)); p2 = S(.02, .4, b2); crease = noise(363, 8, 80, 1.5); fine = noise(364, 700, 2000); h = p * .00011 + p2 * .000035 + crease * .00006 + fine * .000004; save("leather", .6, h, grey(.55 + .035 * p - .02 * (1 - p2) + .010 * crease), .43 - .07 * p + .03 * (1 - p2) + .015 * crease, ao_k=.9)
def metal_brushed():
    """Brushed steel, lines along v."""
    a = noise(371, 30, 1900, .15, 1., 60.); b = noise(372, 6, 400, .8, 1., 40.); sm = noise(373, 2, 30, 1.5); save("metal_brushed", 1, a * .0000035 + b * .000004, grey(.60 + .022 * a + .02 * b), .30 + .035 * a + .025 * b + .03 * sm, ao_k=0)
def plastic():
    """Moulded shell with a fine spark finish."""
    a = noise(381, 260, 1300, .4); d, b, i = cells(382, 420, 1., .2); save("plastic", .4, np.tanh(a) * .000012 + S(.05, .4, b) * .000006, grey(.60 + .006 * a), .46 + .035 * a, ao_k=.3)
def quartz():
    """Engineered stone for counters: fine sand with clear and dark grains, honed."""
    d, b, i = cells(391, 300, 1.); d2, b2, i2 = cells(392, 700, 1.); r, r2 = rnd(i, 1), rnd(i2, 2); fine = noise(393, 600, 1900); g = S(.03, .10, b); c = .62 + (r2 - .5) * .05 + g * (np.where(r > .93, -.24, 0) + np.where(r < .10, .12, 0) + (r - .5) * .035) + .008 * fine + .010 * noise(394, 2, 20, 1.4); save("quartz", 1, noise(395, 60, 400, .8) * .000004, grey(c) * rgb(1.0, .997, .985), .24 + .05 * (r > .93) * g + .015 * fine, ao_k=0)
def wall_tile():
    """Glazed wall tile, 10 by 30 cm on end, running bond, hand feel glaze."""
    g, i, e = grid(12, 4, .0024, 1.2); r = rnd(i, 1); w = noise(401, 8, 60, 1.2); tilt = (rnd(i, 2) - .5) * (X * 12 % 1 - .5) * .1 + (rnd(i, 3) - .5) * (Y * 4 % 1 - .5) * .3; edge = 1 - S(.0012, .005, e); h = -g * .0012 - edge * edge * .0007 + tilt * .0012 + w * .000022; c = mix(.60 + (r - .5) * .05 + .008 * w - .02 * edge, .42 + .012 * noise(402, 300, 1500, .3), g); save("wall_tile", 1.2, h, grey(c), mix(.10 + .012 * w, .82, g), ao_k=.8)

ROOM_SETS = [tile_floor, vinyl, paint, ceiling, oak, fabric, leather, metal_brushed, plastic, quartz, wall_tile]
if __name__ == "__main__":
    want = sys.argv[3:]
    for s in ROOM_SETS:
        if not want or s.__name__ in want: s(); print(s.__name__, flush=True)
    j = json.loads((OUT / "sets.json").read_text()); f = HERE / "rooms_sets.json"; old = json.loads(f.read_text()) if f.exists() else {}
    for k, v in j.items(): old[k] = dict(size=v["size_m"], mean=v["mean_linear"], rough=v["rough"])
    f.write_text("{\n" + ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(old.items())) + "\n}\n")
