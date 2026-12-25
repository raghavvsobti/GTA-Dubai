"""Two tileable wave layers from the ocean modifier of Blender (deep water spectrum), 4096 px masters for the water shader.

  python make_water.py OUT [size [layer]]     needs bpy, numpy, scipy, Pillow

sea_nra.png     100 m, wind waves of 7 m/s
water_nra.png   12.5 m, chop and ripples of a light breeze
Red and green hold the slope towards +x and +z (0.5 is flat, the range is RANGE), blue the height, alpha the crests that fold over and break.
"""
import sys
import bpy, numpy as np
from PIL import Image
from scipy import fft as sf, ndimage as ndi
OUT = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 4096
LAYERS = {"sea": dict(size=100, metres=100, wind=7.0, seed=11, least=.02, align=1.2, turn=.6, chop=1.15, fine=.35), "water": dict(size=25, metres=12.5, wind=3.2, seed=4, least=.01, align=.35, turn=1.9, chop=.8, fine=.3)}

def ocean(q):
    """Height on an even grid. The modifier moves points sideways as well, so the grid is read back at the moved places."""
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new("sea"); o = bpy.data.objects.new("sea", me); bpy.context.collection.objects.link(o); m = o.modifiers.new("Ocean", "OCEAN"); r = int(round(N ** .5))
    m.geometry_mode = "GENERATE"; m.resolution = m.viewport_resolution = r; m.spatial_size = q["size"]; m.wind_velocity = q["wind"]; m.random_seed = q["seed"]; m.wave_scale_min = q["least"]; m.wave_alignment = q["align"]; m.wave_direction = q["turn"]; m.choppiness = q["chop"]; m.wave_scale = 1; m.damping = .3; m.depth = 200; m.time = 3
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n = len(e.vertices); a = np.empty(n * 3, np.float32); e.vertices.foreach_get("co", a); w = int(round(n ** .5)); a = a.reshape(w, w, 3)[:N, :N]; bpy.ops.wm.read_factory_settings(use_empty=True)
    c = q["size"] / N; i = np.arange(N, dtype=np.float32) * c - q["size"] / 2; dx = a[..., 0] - i[None]; dy = a[..., 1] - i[:, None]; dx -= dx.mean(); dy -= dy.mean(); z = a[..., 2]
    Y, X = np.meshgrid(np.arange(N, dtype=np.float32), np.arange(N, dtype=np.float32), indexing="ij"); u, v = dx, dy
    for _ in range(4): P = (Y - v / c, X - u / c); u, v = (ndi.map_coordinates(d, P, order=1, mode="grid-wrap") for d in (dx, dy))
    P = (Y - v / c, X - u / c); g = lambda f, x: (np.roll(f, -1, x) - np.roll(f, 1, x)) / (2 * c); J = (1 + g(dx, 1)) * (1 + g(dy, 0)) - g(dx, 0) * g(dy, 1); return ndi.map_coordinates(z, P, order=1, mode="grid-wrap"), ndi.map_coordinates(J, P, order=1, mode="grid-wrap")

for name, q in LAYERS.items():
    if len(sys.argv) > 3 and name != sys.argv[3]: continue
    h, J = ocean(q); L = q["metres"]; h = h * (L / q["size"]); k = np.hypot(sf.fftfreq(N, 1 / N)[:, None], sf.rfftfreq(N, 1 / N)[None]).astype(np.float32); H = sf.rfft2(h, workers=2); H[0, 0] = 0
    # The deep water spectrum holds few ripples. Light lives on them, so the short waves get a lift, and the very shortest fade before a texel.
    H *= np.maximum(1, k / 24) ** q["fine"] * np.exp(-(k / (N * .11)) ** 4); s = 2j * np.pi / L; ky = sf.fftfreq(N, 1 / N)[:, None]; kx = sf.rfftfreq(N, 1 / N)[None]; h, sx, sz = (sf.irfft2(f, s=(N, N), workers=2) for f in (H, H * kx * s, H * ky * s))
    S = float(np.sqrt((sx ** 2 + sz ** 2).mean() / 2)); p = np.stack([.5 + sx / (10 * S), .5 + sz / (10 * S), .5 + h / (8 * h.std()), np.clip((np.percentile(J, 6) - J) / (np.percentile(J, 6) - np.percentile(J, .15)), 0, 1)], 2)
    Image.fromarray((np.clip(p, 0, 1) * 255 + .5).astype("uint8")).save(f"{OUT}/{name}_nra.png"); lost = []
    for e in range(0, 11): b = 1 << e; f = np.exp(-(k * b / N * 2.2) ** 2); lost.append(round(1 - float(((sf.irfft2(H * kx * s * f, s=(N, N), workers=2)) ** 2).mean() / (sx ** 2).mean()), 3))
    print(name, "slope", round(S, 4), "height", round(float(h.std()), 3), "tile", L, "m, share of slope lost per mip", lost, flush=True)
