"""Step 2: finish raw meshes in Blender and write one plain GLB per asset.

  python art/blender/finish.py <rawDir> <outDir> [--samples 24] ids...

For every mesh: weld inside each source part, bevel and weight the normals of parts tagged as hard surface,
subdivide parts tagged as soft (seats), keep the analytic normals of body panels, then bake ambient occlusion
with Cycles into the vertices. Axes: the game is x forward, y up, z right; Blender is z up.
"""
import bpy, json, os, sys, math, time
import numpy as np
from mathutils import Matrix

C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
CI = C.inverted()
SKIP_AO = {'glass', 'screens', 'plates', 'mirrorLeft', 'mirrorRight', 'mirrorCentre', 'head', 'tail', 'brake', 'left', 'right', 'reverse'}


def to_bl(v):
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = 2
    s.world = bpy.data.worlds.new('w')
    return s


def new_mesh(name, pos, tri, attrs=None):
    me = bpy.data.meshes.new(name); n = len(pos); f = len(tri)
    me.vertices.add(n); me.vertices.foreach_set('co', pos.astype(np.float32).ravel())
    me.loops.add(f * 3); me.loops.foreach_set('vertex_index', tri.astype(np.int32).ravel())
    me.polygons.add(f); me.polygons.foreach_set('loop_start', np.arange(0, f * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    for k, a in (attrs or {}).items():
        for c in range(a.shape[1]):
            at = me.attributes.new(f'{k}.{c}', 'FLOAT', 'POINT'); at.data.foreach_set('value', a[:, c].astype(np.float32))
    return me


def weld(pos, nor, tri, isl, attrs):
    """Merge coincident vertices of the same source part, so bevel and subdivision see connected surfaces."""
    key = np.concatenate([np.round(pos * 2e4), isl[:, None]], 1).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); t = inv[tri]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return pos[first], t, {k: a[first] for k, a in attrs.items()}


def corners(ob, names):
    """Evaluated object -> per corner position, normal and attributes."""
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
    L = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', L)
    V = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', V); vi = V[L]
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]
    no = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)[L]
    out = {}
    for k, size in names.items():
        a = np.empty((len(vi), size), np.float32)
        for c in range(size):
            at = me.attributes[f'{k}.{c}']; buf = np.empty(len(at.data), np.float32); at.data.foreach_get('value', buf); a[:, c] = buf[vi if at.domain == 'POINT' else L]
        out[k] = a
    ev.to_mesh_clear(); return co, no, out


def process(name, m, raw):
    get = lambda r, t=np.float32: np.frombuffer(raw, t, r['count'], r['offset'])
    A = {k: get(a).reshape(-1, a['size']) for k, a in m['attrs'].items()}; tri = get(m['index'], np.uint32).reshape(-1, 3).astype(np.int64)
    pos = to_bl(A['position']); nor = to_bl(A['normal']); keep = {k: a for k, a in A.items() if k not in ('position', 'normal', 'aFin', 'aIsl')}; sizes = {k: a.shape[1] for k, a in keep.items()}
    fin = A['aFin'][:, 0] if 'aFin' in A else np.zeros(len(pos)); isl = A['aIsl'][:, 0] if 'aIsl' in A else np.zeros(len(pos))
    parts = []; tf = np.round(fin[tri[:, 0]], 5)
    for f in np.unique(tf):
        t = tri[tf == f]
        if f == 0:
            vi = t.ravel(); parts.append((pos[vi], nor[vi], {k: a[vi] for k, a in keep.items()})); continue
        used, t = np.unique(t, return_inverse=True); t = t.reshape(-1, 3)
        p, t, at = weld(pos[used], nor[used], t, isl[used], {k: a[used] for k, a in keep.items()})
        ob = bpy.data.objects.new('tmp', new_mesh('tmp', p, t, at)); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        ob.data.shade_smooth()
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.tris_convert_to_quads(face_threshold=math.radians(30), shape_threshold=math.radians(50)); bpy.ops.object.mode_set(mode='OBJECT')
        if f > 0:
            md = ob.modifiers.new('bevel', 'BEVEL'); md.width = float(f); md.segments = 2; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(38); md.use_clamp_overlap = True; md.harden_normals = False
            wn = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 60
        else:
            md = ob.modifiers.new('sub', 'SUBSURF'); md.levels = md.render_levels = 1; md.boundary_smooth = 'ALL'
        parts.append(corners(ob, sizes)); bpy.data.objects.remove(ob)
    co = np.concatenate([p[0] for p in parts]); no = np.concatenate([p[1] for p in parts]); at = {k: np.concatenate([p[2][k] for p in parts]) for k in keep}
    # one vertex per distinct corner
    key = np.concatenate([np.round(co * 1e5), np.round(no * 500)] + [np.round(a * 1000) for a in at.values()], 1).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); t = inv.ravel().reshape(-1, 3)
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); return co[first], no[first], t[ok], {k: a[first] for k, a in at.items()}


def build(asset, raw, scene, samples, dist):
    objs = []; info = []
    for n in asset['nodes']:
        if n.get('mesh'):
            co, no, t, at = process(n['name'], n['mesh'], raw); me = new_mesh(n['name'], co, t); me.shade_smooth(); me.normals_split_custom_set_from_vertices(no.tolist())
            if 'uv' in at:
                uv = me.uv_layers.new(name='UVMap'); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); q = at['uv'][li].astype(np.float32); q[:, 1] = 1 - q[:, 1]; uv.data.foreach_set('uv', q.ravel())  # the exporter flips v
            ob = bpy.data.objects.new(n['name'], me); info.append((ob, at, len(t)))
        else:
            ob = bpy.data.objects.new(n['name'], None)
        scene.collection.objects.link(ob); objs.append(ob); ob['_kind'] = asset['kind']
        M = Matrix([n['matrix'][i::4] for i in range(4)])
        if n['parent'] >= 0: ob.parent = objs[n['parent']]
        ob.matrix_basis = C @ M @ CI
        for k, v in (n.get('extras') or {}).items(): ob[k] = v
    for ob in objs: del ob['_kind']
    bpy.context.view_layer.update()
    # --- occlusion
    names = {ob.name for ob, _, _ in info}; car = asset['kind'] == 'car'
    for ob, _, _ in info:
        ob.hide_render = car and ob.name in SKIP_AO
        mat = bpy.data.materials.new(ob.name); mat.use_nodes = True; ob.data.materials.append(mat)
    if car or asset.get('ground', True):
        g = new_mesh('ground', np.array([[-60, -60, 0], [60, -60, 0], [60, 60, 0], [-60, 60, 0]], float) * (1 if car else 30), np.array([[0, 1, 2], [0, 2, 3]])); go = bpy.data.objects.new('ground', g); scene.collection.objects.link(go)
    else: go = None
    scene.world.light_settings.distance = dist; scene.cycles.samples = samples; scene.render.bake.target = 'VERTEX_COLORS'; scene.render.bake.use_clear = True
    for ob, at, _ in info:
        n = len(ob.data.vertices); ao = np.ones(n, np.float32)
        if not (car and ob.name in SKIP_AO):
            layer = ob.data.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); ob.data.color_attributes.active_color = layer
            if not car:  # library models stand apart from one another
                for o2, _, _ in info: o2.hide_render = o2 is not ob
            bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.bake(type='AO')
            buf = np.empty(n * 4, np.float32); ob.data.color_attributes['AO'].data.foreach_get('color', buf); ao = buf[::4].copy(); ob.data.color_attributes.remove(ob.data.color_attributes['AO'])
            # one smoothing pass along edges hides sampling noise
            e = np.empty(len(ob.data.edges) * 2, np.int32); ob.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); s = ao * 2; w = np.full(n, 2.0)
            np.add.at(s, e[:, 0], ao[e[:, 1]]); np.add.at(s, e[:, 1], ao[e[:, 0]]); np.add.at(w, e[:, 0], 1); np.add.at(w, e[:, 1], 1); ao = np.clip(s / w, 0, 1)
        if car and ob.name in ('cabin', 'steeringWheel'): ao = 0.42 + 0.58 * ao  # a closed cabin still gets bounced light
        write_attrs(ob.data, at, ao, 'aORM' in at)
    for ob, _, _ in info: ob.hide_render = False
    if go: bpy.data.objects.remove(go)
    return sum(t for _, _, t in info)


def write_attrs(me, at, ao, orm):
    n = len(me.vertices)
    if 'color' in at:
        c = at['color']; q = np.ones((n, 4), np.float32); q[:, :c.shape[1]] = c
        if not orm and len(np.unique(ao)) > 1: q[:, :3] *= (0.25 + 0.75 * ao)[:, None]  # library models carry occlusion in the colour
        a = me.attributes.new('_COL', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', q.ravel())
    if orm:
        o = at['aORM'].copy(); o[:, 0] = np.minimum(ao, o[:, 0]); a = me.attributes.new('_ORM', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', o.astype(np.float32).ravel())
    for k, v in at.items():  # aPart -> _PART and so on
        if k in ('color', 'uv', 'aORM'): continue
        kind, prop = {1: ('FLOAT', 'value'), 2: ('FLOAT2', 'vector'), 3: ('FLOAT_VECTOR', 'vector'), 4: ('FLOAT_COLOR', 'color')}[v.shape[1]]
        a = me.attributes.new('_' + k[1:].upper(), kind, 'POINT'); a.data.foreach_set(prop, v.astype(np.float32).ravel())


def main():
    a = sys.argv[1:]; samples = 24
    if '--samples' in a: i = a.index('--samples'); samples = int(a[i + 1]); del a[i:i + 2]
    src, out, *ids = a; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
    for i in ids or sorted(f[:-5] for f in os.listdir(src) if f.endswith('.json')):
        t0 = time.time(); asset = json.load(open(os.path.join(src, i + '.json'))); raw = open(os.path.join(src, i + '.bin'), 'rb').read(); scene = reset()
        tris = build(asset, raw, scene, samples, asset.get('aoDistance', 0.7))
        bpy.ops.export_scene.gltf(filepath=os.path.join(out, i + '.glb'), export_format='GLB', export_yup=True, export_normals=True, export_texcoords=True, export_attributes=True, export_extras=True, export_vertex_color='NONE', export_all_vertex_colors=False, export_materials='EXPORT', export_apply=False, export_animations=False, export_skins=False, export_morph=False)
        print(f'[finish] {i}: {tris} triangles, {time.time() - t0:.1f}s', flush=True)


main()
