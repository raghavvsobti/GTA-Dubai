"""Kit for the pictures behind and on the walls of ordinary buildings. Used by shop_rooms.py, facade_parts.py and roof_things.py.

One mesh with colour, roughness, metal and light per face, so a room with 8,000 goods stays one object. x right, y away from the viewer, z up, metres.
"""
import bpy, math, os, sys
import numpy as np

pi = math.pi; F = np.float32


def lin(h):
    """0xRRGGBB to linear. A list stays as it is."""
    if not isinstance(h, (int, np.integer)): return np.asarray(h, F)
    c = np.array([h >> 16 & 255, h >> 8 & 255, h & 255]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)


CUBE = np.array([(-.5, -.5, 0), (.5, -.5, 0), (.5, .5, 0), (-.5, .5, 0), (-.5, -.5, 1), (.5, -.5, 1), (.5, .5, 1), (-.5, .5, 1)], F)
CUBE_F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


class Mesh:
    def __init__(self, seed=1): self.v, self.f, self.c, self.m, self.n = [], [], [], [], 0; self.r = np.random.default_rng(seed); self.off = np.zeros(3, F); self.turn = 0.

    def add(self, v, f, col, rough=.6, metal=0., light=0.):
        v = np.asarray(v, F).reshape(-1, 3)
        if self.turn: c, s = math.cos(self.turn), math.sin(self.turn); v = np.stack([v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]], 1)
        self.v.append(v + self.off); self.f += [tuple(i + self.n for i in q) for q in f]; self.n += len(v); self.c += [tuple(lin(col))] * len(f); self.m += [(rough, metal, light)] * len(f)

    def at(self, x=0, y=0, z=0, turn=0):
        """Everything after this call is placed from here. turn in degrees around z. at() goes back."""
        self.off = np.array([x, y, z], F); self.turn = math.radians(turn); return self

    def box(self, x, y, z, w, d, h, col, rough=.6, metal=0., light=0., turn=0., tilt=0.):
        """x, y is the middle, z the underside. turn around z, tilt around x, both in degrees."""
        p = CUBE * np.array([w, d, h], F)
        if tilt: a = math.radians(tilt); c, s = math.cos(a), math.sin(a); p = np.stack([p[:, 0], p[:, 1] * c - p[:, 2] * s, p[:, 1] * s + p[:, 2] * c], 1)
        if turn: a = math.radians(turn); c, s = math.cos(a), math.sin(a); p = np.stack([p[:, 0] * c - p[:, 1] * s, p[:, 0] * s + p[:, 1] * c, p[:, 2]], 1)
        self.add(p + np.array([x, y, z], F), CUBE_F, col, rough, metal, light)

    def lathe(self, x, y, z, prof, col, n=14, rough=.5, metal=0., light=0., axis='z', cols=None):
        """Turned shape, prof = [(radius, height)...]. cols gives one colour per ring."""
        a = np.arange(n) / n * 2 * pi; R = np.concatenate([np.stack([np.cos(a) * r, np.sin(a) * r, np.full(n, h)], 1) for r, h in prof]).astype(F)
        if axis == 'y': R = R[:, [0, 2, 1]]
        elif axis == 'x': R = R[:, [2, 0, 1]]
        P = np.array([x, y, z], F); k = len(prof); side = [[(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)] for i in range(k - 1)]
        caps = [tuple(range(n))[::-1], tuple((k - 1) * n + j for j in range(n))]
        if cols is None: self.add(R + P, [q for s in side for q in s] + caps, col, rough, metal, light)
        else:
            for i, s in enumerate(side): self.add(R + P, s + ([caps[0]] if i == 0 else []) + ([caps[1]] if i == k - 2 else []), cols[min(i, len(cols) - 1)], rough, metal, light)

    def cyl(self, x, y, z, r, h, col, n=12, r2=None, axis='z', **k): self.lathe(x, y, z, [(r, 0), (r if r2 is None else r2, h)], col, n, axis=axis, **k)
    def ball(self, x, y, z, r, col, n=10, sq=1., **k): self.lathe(x, y, z, [(r * math.sin(t), -r * math.cos(t) * sq) for t in np.linspace(.12, pi - .12, max(4, n // 2 + 1))], col, n, **k)

    def tube(self, pts, r, col, n=6, **k):
        P = np.asarray(pts, F); V = []
        for i in range(len(P)):
            t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t = t / (np.linalg.norm(t) + 1e-9); u = np.cross(t, (0, 0, 1) if abs(t[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(t, u); a = np.arange(n) / n * 2 * pi; V.append(P[i] + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) * r)
        self.add(np.concatenate(V), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)] + [tuple(range(n))[::-1], tuple((len(P) - 1) * n + j for j in range(n))], col, **k)

    def grid(self, P, col, **k):
        """Sheet from an array (rows, columns, 3)."""
        P = np.asarray(P, F); a, b = P.shape[:2]; self.add(P.reshape(-1, 3), [(i * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j) for i in range(a - 1) for j in range(b - 1)], col, **k)

    def picture(self, x, y, z, w, h, px, light=0., rough=.45, wall='back'):
        """A flat picture from an array (rows, columns, 3) of linear colours, first row on top. wall: back faces the viewer, left and right hang on the sides."""
        px = np.asarray(px, F); a, b = px.shape[:2]; X, Z = np.meshgrid(np.linspace(-w / 2, w / 2, b + 1), np.linspace(h, 0, a + 1)); O = np.zeros_like(X); P = {'back': (X + x, O + y, Z + z), 'left': (O + x, X + y, Z + z), 'right': (O + x, -X + y, Z + z)}[wall]; V = np.stack(P, 2).reshape(-1, 3); q = b + 1
        self.add(V, [(i * q + j, (i + 1) * q + j, (i + 1) * q + j + 1, i * q + j + 1) for i in range(a) for j in range(b)], (1, 1, 1), rough, 0, light); self.c[-a * b:] = [tuple(v) for v in px.reshape(-1, 3)]

    def done(self, name='m', mat=None):
        me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(self.v).tolist(), [], self.f); n = np.array([len(f) for f in self.f]); c = np.repeat(np.array(self.c, F), n, 0); m = np.repeat(np.array(self.m, F), n, 0)
        for k, d in (('col', c), ('mat', m)): a = me.color_attributes.new(k, 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', np.concatenate([d, np.ones((len(d), 1), F)], 1).ravel())
        me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        if mat: me.materials.append(mat)
        return o


def surface(bevel=.004, grain=.10, glow=6.):
    """The one material: colour, roughness, metal and light from the faces, soft edges, a little grime."""
    m = bpy.data.materials.new('surface'); m.use_nodes = True; t = m.node_tree; N = t.nodes; L = t.links.new; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); at = {}
    for k in ('col', 'mat'): n = N.new('ShaderNodeAttribute'); n.attribute_name = k; at[k] = n
    s = N.new('ShaderNodeSeparateColor'); L(at['mat'].outputs['Color'], s.inputs[0]); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 7; no.inputs['Detail'].default_value = 5; co = N.new('ShaderNodeTexCoord'); L(co.outputs['Object'], no.inputs['Vector'])
    r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7; r.inputs['To Min'].default_value = 1 - grain; r.inputs['To Max'].default_value = 1 + grain * .4; L(no.outputs[0], r.inputs['Value'])
    x = N.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; L(at['col'].outputs['Color'], x.inputs[0]); L(r.outputs[0], x.inputs['Scale']); L(x.outputs[0], b.inputs['Base Color']); L(s.outputs[0], b.inputs['Roughness']); L(s.outputs[1], b.inputs['Metallic'])
    L(at['col'].outputs['Color'], b.inputs['Emission Color']); g = N.new('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = glow; L(s.outputs[2], g.inputs[0]); L(g.outputs[0], b.inputs['Emission Strength'])
    if bevel: v = N.new('ShaderNodeBevel'); v.samples = 3; v.inputs['Radius'].default_value = bevel; L(v.outputs[0], b.inputs['Normal'])
    return m


def emit(make):
    """A material that writes plain data. make(tree) returns the socket with the value."""
    m = bpy.data.materials.new('data'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(make(t), e.inputs['Color']); t.links.new(e.outputs[0], o.inputs[0]); return m


def depth_of(t):
    """Metres from the camera along its axis, divided by 64 so that nothing clips."""
    c = t.nodes.new('ShaderNodeCameraData'); d = t.nodes.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = 64; t.links.new(c.outputs['View Z Depth'], d.inputs[0]); return d.outputs[0]


def render(w, h, samples, path, override=None):
    """One picture as an array (h, w, 4), linear, first row on top. With an override material it is plain data: one ray through the middle of each pixel when samples is 1."""
    s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('THREADS', '3')); c = s.cycles; c.samples = samples; data = override is not None
    c.use_adaptive_sampling = not data; c.adaptive_threshold = .02; c.max_bounces = 0 if data else 5; c.diffuse_bounces = 3; c.sample_clamp_indirect = 3.; c.use_denoising = not data; c.pixel_filter_type = 'BOX' if data and samples == 1 else 'BLACKMAN_HARRIS'; r.film_transparent = False
    s.view_layers[0].material_override = override; s.view_settings.view_transform = 'Raw'; f = r.image_settings; f.file_format = 'OPEN_EXR'; f.color_mode = 'RGBA'; f.color_depth = '32'; r.filepath = path; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path, check_existing=False); a = np.empty(w * h * 4, F); im.pixels.foreach_get(a); bpy.data.images.remove(im); s.view_layers[0].material_override = None; os.remove(path); return a.reshape(h, w, 4)[::-1].copy()


def to_srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
