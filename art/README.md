# Model pipeline

Cars, traffic and people start as TypeScript in `src/render/models`, are finished in Blender and ship as Draco compressed GLBs in `public/assets/models`. Landmarks and street props are modelled in Blender directly and have their own command, described at the top of `art/props.sh`.

```
BLENDER_PYTHON=/path/to/venv/bin/python art/build.sh          # cars, traffic, people
BLENDER_PYTHON=/path/to/venv/bin/python art/build.sh patrol   # one file
```

To rebuild every model, run `art/build.sh` and then `BLENDER_PY=/path/to/venv/bin/python bash art/props.sh`.

You need Node 22, `npm install`, and a Python environment with Blender as a module (`pip install bpy`, built with 5.3.1). Blender runs headless on two threads. The bpy wheel has no Draco encoder, so Node does the compression.

## Steps

| Step | File | What it does |
|---|---|---|
| 1 | `export.mjs` | Runs the builders in Node at export detail, collapses meshes to their triangle budget with meshoptimizer, writes raw meshes to `node_modules/.cache/dd-models/raw`. |
| 2 | `bake.mjs` | Vehicles: subdivides seats, keeps the cars of the player below their triangle limit, bakes ambient occlusion into the vertices with rays, writes plain GLBs. |
| 2 | `blender/finish.py` | People: weights normals, bakes ambient occlusion with Cycles, writes plain GLBs. It can do the same for vehicles. |
| 3 | `compress.mjs` | Packs attributes, shares equal meshes, writes Draco GLBs and `manifest.json` (triangles, draw calls, sizes). |

For cleaner occlusion run `bake.mjs` or `finish.py` yourself with `--samples N` (default 32 and 24).

## Conventions

- Game axes: x forward, y up, z right, metres. Blender gets (x, -z, y) and the exporter turns it back.
- Node names are the contract with `assemble()` in `vehicles.ts`. Rename a node there and in `buildCar` together.
- The GLBs hold geometry only. Materials are made at load time.
- `aORM` is occlusion, roughness, metalness per vertex. `aPart` marks paint, glass, lamps and wheels on traffic. In a GLB `aPart` is called `_PART`, and `load.ts` renames it.
- A style with `f: -1` asks for one level of subdivision. `f: 0.004` asks Blender for a 4 mm bevel, `bake.mjs` leaves such parts as they are.

## Adding a file

Add a function to `SETS` in `src/render/models/export.ts`, or to a `landmarks.export.ts` or `props.export.ts` next to it. `dumpSet` turns a record of geometries into one file with one node per key. Set `target` to give a mesh a triangle budget.

If a GLB is missing or broken, `load.ts` builds the same model in code, with less detail.
