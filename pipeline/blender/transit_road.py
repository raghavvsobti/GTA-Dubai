"""Everything on wheels besides the private cars, for the traffic of the game.

  python pipeline/blender/transit_road.py <outDir> [ids...]     writes <outDir>/<id>.glb with nodes <id>_near, <id>_mid, <id>_far, <id>_glass

transit.sh joins the files to public/assets/models/traffic_heavy.glb. Sizes, sources and shares: data/vehicles_heavy.json.
"""
import importlib, json
from transit_body import *
ALL = {}; HERE = os.path.dirname(os.path.abspath(__file__)) # the star import brings the folder of another script
for mod in ('transit_buses', 'transit_trucks', 'transit_bikes'):
    if os.path.exists(os.path.join(HERE, mod + '.py')): ALL.update(importlib.import_module(mod).ALL)

if __name__ == '__main__':
    T0 = time.time()
    out, *ids = sys.argv[1:]; os.makedirs(out, exist_ok=True); bpy.ops.preferences.addon_enable(module='io_scene_gltf2'); T = {q['id']: q for q in json.load(open(os.path.join(ROOT, 'data/vehicles_heavy.json')))['models']}
    for i in (q for q in ids or ALL if not (time.time() - T0 > 85 and print('[road] left', q) is None)):
        t0 = time.time(); reset(); n = []; q = T.get(i.replace('_rear', '')); note = ''
        for L, name in enumerate(('near', 'mid', 'far')):
            m = Veh(L); ALL[i](m); ob, t = veh_object(f'{i}_{name}', m, (24, 16, 16)[L]); n.append(t); co = np.array([v.co[:] for v in ob.data.vertices]); s = np.ptp(co, axis=0); c = (co.max(0) + co.min(0)) / 2
            if L == 0:
                size = s
                if m.glass.out or m.glass.group: _, g = veh_object(f'{i}_glass', m.glass, 4); n.append(g)
        if q and 'hinge' not in q:
            for k, w, tol in ((0, q['len'], .12), (2, q['h'], .08)):
                if abs(size[k] - w) > tol: note += f"  {'xyz'[k]} {size[k]:.2f} is not {w}"
        export(os.path.join(out, f'{i}.glb')); print(f'[road] {i:16s} near+glass+mid+far {n}  size {size.round(2).tolist()} centre {c.round(2).tolist()}  {time.time() - t0:.1f}s{note}', flush=True)
