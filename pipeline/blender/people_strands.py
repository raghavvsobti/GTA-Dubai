"""Pictures of hair for people.py: thousands of hair curves in Blender, seen straight from above and rendered with Cycles. One picture holds all tufts.
Colour picture: light and dark of each hair and the shade between hairs, alpha = cover. Normal picture: round normals of the hairs."""
import bpy
import numpy as np
from people_face import smooth

# name -> (first column, columns, u width of one, v from, v to, half width of the tuft in cm, length in cm)
CELL = dict(straight=(0, 10, 1 / 16, 0, .5, .50, 9.), stray=(10, 2, 1 / 16, 0, .5, .55, 9.), wave=(12, 4, 1 / 16, 0, .5, .60, 10.), curl=(0, 8, 1 / 8, .5, .75, .85, 4.2), short=(0, 8, 1 / 16, .75, .875, .34, 1.4), beard=(8, 8, 1 / 16, .75, .875, .36, 1.4), lash=(0, 4, 1 / 4, .875, 1, 1.60, .8))
STRANDS = dict(straight=(150, 135, 120, 105, 92, 80, 66, 54, 44, 34), stray=(12, 7), wave=(150, 120, 90, 60), curl=(210, 190, 170, 150, 130, 110, 80, 55), short=(74, 66, 58, 50, 44, 38, 30, 22), beard=(60, 54, 48, 44, 38, 32, 26, 18))


def tufts(seed=7):
    """Hairs in picture space (0..1), depth in the same unit: list of (points, radius at the root, random value)."""
    r = np.random.default_rng(seed); out = []
    for name, (c0, n, w, v0, v1, half, L) in CELL.items():
        H = v1 - v0; cm = H / (L * 1.05); th = .0042 * cm * (1.0 if name != 'lash' else 1.7)
        for k in range(n):
            u0 = (c0 + k + .5) * w; room = w / 2 * .94; P = []
            if name == 'lash':
                m = 64 if k < 2 else 40
                for i in range(m):
                    x = (i + .5 + r.normal(0, .35)) / m * 2 - 1; g = i // 3 * 3 + 1; to = (g + .5) / m * 2 - 1; t = np.linspace(0, 1, 10); l = r.uniform(.62, 1) * (.95 if k < 2 else .6); X = x + (to - x) * .75 * t + (x * .10 + .05) * t ** 1.7; out.append((np.column_stack([u0 + X * room, v0 + .004 + t * l * H * .93, r.uniform(0, .002) + 0 * t]), th * r.uniform(.8, 1.15), r.uniform(.1, .5)))
                continue
            strands = STRANDS[name][k]
            nc = max(2, int(strands / 13)); cen = np.linspace(-.72, .72, nc) + r.normal(0, .06, nc); cl = r.uniform(.72, 1.0, nc); bend = r.normal(0, .10, nc); ph = r.uniform(0, 6.28, nc)
            for i in range(strands):
                g = r.integers(nc); x = np.clip(r.normal(0, .46), -.95, .95) if name != 'stray' else r.uniform(-.8, .8); g = np.argmin(np.abs(cen - x)) if r.random() < .85 else g; l = cl[g] * (1 - .55 * r.random() ** 2.2) * (1 - .22 * x * x); s = 26 if name not in ('curl', 'wave') else 60; t = np.linspace(0, 1, s); pull = .86 * smooth(.05, .95, t) * (r.random() > .1); X = x + (cen[g] * .8 - x) * pull + bend[g] * t ** 1.6 + r.normal(0, .05) * t ** 2 + .012 * np.sin(t * r.uniform(8, 16) + r.uniform(0, 6)); z = r.uniform(0, 1); Z = z * (1 - .5 * t)
                if name == 'wave': a = .17 * smooth(0, .15, t); q = t * 21 + ph[g] + r.normal(0, .25); X = X * .74 + a * np.sin(q); Z = Z * .5 + .5 * (a / .17) * np.cos(q)
                if name == 'curl': a = .20 * smooth(0, .12, t) * r.uniform(.8, 1.1); q = t * 24 + ph[g] + r.normal(0, .35); X = X * .72 + a * np.sin(q); Z = Z * .3 + 1.2 * (a / .2) * np.cos(q)
                if name == 'beard': a = .10 * smooth(0, .2, t); X = X * .9 + a * np.sin(t * 9 + ph[g] + r.normal(0, .5)) + r.normal(0, .12) * t ** 2
                Y = t * l * .96; out.append((np.column_stack([u0 + np.clip(X, -1, 1) * room, v0 + .001 + Y * H, Z * .010]), th * r.uniform(.75, 1.25), np.clip(r.normal(.5, .20) - .22 * (z < .3), 0, 1)))
    return out


def picture(size, samples=24):
    """Returns (shade, cover) and normals, rows from v = 0."""
    s = bpy.context.scene; H = tufts(); n = [len(p) for p, *_ in H]; d = bpy.data.hair_curves.new('h'); d.add_curves(n); P = np.vstack([p for p, *_ in H]).astype(np.float32); d.attributes['position'].data.foreach_set('vector', P.ravel()); t = np.concatenate([np.linspace(0, 1, k) for k in n]).astype(np.float32); rad = np.repeat([q for _, q, _ in H], n) * (1 - .75 * smooth(.55, 1, t)); at = lambda k, v, dom='POINT': (d.attributes.get(k) or d.attributes.new(k, 'FLOAT', dom)).data.foreach_set('value', np.asarray(v, np.float32)); at('radius', rad); at('tone', np.repeat([v for *_, v in H], n)); at('way', t); o = bpy.data.objects.new('h', d); s.collection.objects.link(o)
    m = bpy.data.materials.new('h'); m.use_nodes = True; N = m.node_tree; N.nodes.clear(); add = lambda k, **a: (lambda q: [setattr(q, x, y) for x, y in a.items()] and q or q)(N.nodes.new(k)); em, ou = add('ShaderNodeEmission'), add('ShaderNodeOutputMaterial'); N.links.new(em.outputs[0], ou.inputs[0]); d.materials.append(m)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 1; k = bpy.data.objects.new('c', c); k.location = (.5, .5, 1); c.clip_end = 5; s.collection.objects.link(k); s.camera = k; s.render.resolution_x = s.render.resolution_y = size; s.render.resolution_percentage = 100; s.render.film_transparent = True; s.cycles.samples = samples; s.cycles.use_denoising = False; s.cycles.use_adaptive_sampling = False; s.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; s.cycles.filter_width = 1.2; s.cycles.max_bounces = 0; s.cycles_curves.shape = 'THICK'; s.cycles_curves.subdivisions = 2; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'
    import os, tempfile
    def shot(link):
        link(); f = os.path.join(tempfile.mkdtemp(), 'h.exr'); s.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; a = np.zeros(size * size * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); os.remove(f); return a.reshape(size, size, 4)
    a1 = add('ShaderNodeAttribute', attribute_name='tone'); a2 = add('ShaderNodeAttribute', attribute_name='way'); g = add('ShaderNodeNewGeometry'); sp = add('ShaderNodeSeparateXYZ'); N.links.new(g.outputs['Position'], sp.inputs[0]); cb = add('ShaderNodeCombineXYZ'); mu = add('ShaderNodeVectorMath', operation='MULTIPLY_ADD'); mu.inputs[1].default_value = mu.inputs[2].default_value = (.5, .5, .5)
    def one(): N.links.new(a1.outputs['Fac'], cb.inputs[0]); N.links.new(sp.outputs[2], cb.inputs[1]); N.links.new(a2.outputs['Fac'], cb.inputs[2]); N.links.new(cb.outputs[0], em.inputs[0])
    def two(): N.links.new(g.outputs['Normal'], mu.inputs[0]); N.links.new(mu.outputs[0], em.inputs[0])
    return shot(one), shot(two)


def fill(rgb, a, lo=.02):
    """Runs the colour on past the hairs, so that smaller copies of the picture stay clean."""
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(a < lo, return_distances=False, return_indices=True); return rgb[i[0], i[1]]


def bake(size):
    A, B = picture(size); a = np.clip(A[..., 3], 0, 1); q = A[..., :3] / np.maximum(a, 1e-4)[..., None]; dep = np.clip(q[..., 1] / .010, 0, 1.4); shade = (.30 + .55 * q[..., 0]) * (.55 + .45 * np.clip(dep, 0, 1)) * (.80 + .25 * q[..., 2]); n = B[..., :3] / np.maximum(B[..., 3], 1e-4)[..., None]; k = fill(np.dstack([shade, n[..., :2]]).astype(np.float32), a); return np.clip(k[..., 0], 0, 1), a, np.dstack([k[..., 1:], np.ones_like(a)])
