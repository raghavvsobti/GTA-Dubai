"""Small helpers shared by the plant and street scripts. Reuses the modelling kit of art/blender (props.py and finish.py)."""
import bpy, math, os, re, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.normpath(os.path.join(HERE, '../../art/blender'))
PROPS = {'__name__': 'props', '__file__': os.path.join(ART, 'props.py')}  # the kit without running the prop build
exec(compile(re.sub(r'(?m)^if __name__ == .__main__.:\s*\n(?:[ \t]+.*\n?)*|^main\(\)\s*$', '', open(PROPS['__file__']).read()), PROPS['__file__'], 'exec'), PROPS)
reset, new_mesh = PROPS['reset'], PROPS['new_mesh']
pi = math.pi

# The leaf atlas: x, y from the top left, width, height, in pixels of 2048.
CELLS = {
    'frond': (0, 0, 512, 2048), 'dry_frond': (512, 0, 256, 1024), 'date_bark': (512, 1024, 256, 1024), 'fan': (768, 0, 512, 512), 'dry_fan': (1280, 0, 256, 512), 'neem': (1536, 0, 512, 512),
    'ghaf': (768, 512, 512, 512), 'bougainvillea': (1280, 512, 512, 512), 'dates': (1792, 512, 256, 256), 'petals': (1792, 768, 256, 256), 'hedge': (768, 1024, 512, 512), 'shrub': (1280, 1024, 512, 512),
    'fan_bark': (1792, 1024, 256, 512), 'cover': (768, 1536, 512, 512), 'bed': (1280, 1536, 256, 512), 'bark': (1536, 1536, 256, 512), 'grass': (1792, 1536, 256, 512),
}
ATLAS = 2048


def lin(h):
    """sRGB hex to linear, as an array."""
    c = np.array([h >> 16 & 255, h >> 8 & 255, h & 255]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def emit(nodes_of, name='m'):
    """A material that only emits what nodes_of(tree) returns, so a render writes plain data."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(nodes_of(t), e.inputs['Color']); t.links.new(e.outputs[0], o.inputs[0]); return m


def attr(t, name):
    n = t.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; return n.outputs['Color']


def shoot(path, w, h, samples):
    """Render the scene to a 16 bit picture without any view transform."""
    s = bpy.context.scene; r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.film_transparent = True; r.threads = int(os.environ.get('THREADS', '3')); s.cycles.samples = samples; s.cycles.use_denoising = False; s.cycles.use_adaptive_sampling = False
    s.view_settings.view_transform = 'Raw'; s.display_settings.display_device = 'sRGB'; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '32'; r.filepath = path; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path); a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)[::-1].copy()


def bleed(rgb, alpha, limit=0.35):
    """Carry the colour of the nearest solid pixel into the empty ones, so smaller mip levels do not darken at the edge."""
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(alpha < limit, return_distances=False, return_indices=True); return rgb[tuple(i)]


def to_srgb(a): a = np.clip(a, 0, 1); return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)
