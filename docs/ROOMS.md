# Rooms

How the rooms of the story are built and how the game shows them. The plan is in [EXPAT_LIFE.md](EXPAT_LIFE.md).

A room is a scene of its own. While it is open the city stands still and is not drawn. Light is baked, reflections come from one look around inside the room.

## Files

| File | Content |
|---|---|
| `public/assets/models/room_<id>.glb` | shapes, Draco, no pictures |
| `public/assets/rooms/<size>/<id>_day.webp`, `<id>_night.webp` | light maps |
| `public/assets/rooms/<size>/<set>_albedo.ktx2`, `<set>_nra.ktx2` | tiling sets, shared by all rooms |
| `public/assets/rooms/<size>/<name>.webp` | single pictures: signs, posters, views |
| `src/render/rooms.ts` | the engine |
| `src/render/roomActs.ts` | screens and lamps that move, one function per room |
| `src/core/roomSize.ts` | inner size of each room for floor plans |

`<size>` is 1024 on low, 2048 on medium, 4096 on high and ultra. A set or picture may stop at a smaller size: give `max` in its material.

One room may load 12 MB on high and 3 MB on low, shapes, light map and pictures together. `tests/rooms.test.ts` checks it.

## Build

```
export OUT=<work folder>          # raw files
ROOMS_Q=draft python pipeline/blender/rooms_medical.py medical-hall     # light map 1024, 24 samples
ROOMS_Q=final python pipeline/blender/rooms_medical.py medical-hall     # light map 2048, 48 samples
```

Python needs `bpy`, `numpy`, `scipy`, `pillow` and `pyoidn`. Without `pyoidn` the light map stays noisy. `ASSETS` sends the results to another folder, so tries do not touch the game.

Tiling sets: `art/textures/make_rooms.py` makes them, `art/textures/encode_rooms.sh` packs them. `art/textures/rooms_sets.json` keeps their size and mean colour.

`pipeline/blender/rooms_kit.py` does the rest. A script looks like this:

```python
from rooms_kit import *
mat('floor', 0xb9b4aa, .16, set='tile_floor', mirror=1)
mat('wall', 0xe8e4da, .8, set='paint', macro=.3)
mat('emit_panel', 0xffffff, power=9)
slab('floor', [(-3, -2), (3, -2), (3, 2), (-3, 2)], -.1, .1, r=0, uv='world')
wall('wall', (3, 2), (-3, 2), 2.8, holes=[(1, 2.5, .9, 2.1)])      # front to the left of the way
lamp('emit_panel', 0, 0, 2.79, .6, 1.2, 9)                         # glows and lights
with at(1, 1, turn=30): cushion('fabric', 0, 0, .4, .5, .5, .1)    # everything inside is moved
cam('a', eye, aim, fov); cam('b', ...); cam('c', ...)
finish('studio', box=(-3, -2, 0, 3, 2, 2.8), mark=(0, 0, 0, 90), light=('day', 'night'))
```

Shapes: `box`, `slab`, `round_rect`, `rings`, `lathe`, `cyl`, `path` with `tube`, `cushion`, `card`, `wall`. Light: `lamp`, `area`, `spot`, `sun`, each with `only='day'` or `'night'`. All keep a radius on their edges and get their texture place in metres.

Rows of thin things, such as wood slats or blinds, go into `gang()`, with `cell()` before each piece. The row then shares one smooth piece of the light map. Without it each slat gets a few texels of its own and looks blotchy.

Things that move go into `moving(name)`, and `swing(name, step, keys)` moves them when that step starts. `moving(name, air=.3)` is for things that are hidden at first: they hang higher while the light is baked, so they leave no dark spot.

## Rules for a model

Units are metres, z is up, the floor is z = 0. The game uses the same x, y and z.

| Node | Meaning |
|---|---|
| `mark` | where the cast stands. Its own +x is "ahead", "right" is its -y. The rest of the numbers are its custom properties |
| `cam_a`, `cam_b`, `cam_c` | empties at the eye: wide, face of the player, face of the other person. Properties `aim` [x, y, z] and `fov`, vertical degrees on 16:9 |
| `cam_<step>` | optional close picture while the player does this step |
| `extra_<n>` | a person who belongs to the room. +x is where they look. Properties `pose` and `seed` |
| `go_...` | a person takes this place and pose when a step starts (step `start`: from the beginning), made with `go(step, who, x, y, turn, pose)` |
| `gaze_...` | a person looks at this place while a step runs, made with `gaze(step, who, p)` |
| `hand_...` | a hand goes there while a step runs, made with `hand(step, side, p, fingers, palm, who)` in the kit. p is the wrist |
| `act_<step>` | animation clip, plays once on `act('<step>')` |
| `loop_<name>` | animation clip that always runs |

Properties of `mark`:

| Property | Meaning |
|---|---|
| `box` | inner corners `[x0, y0, z0, x1, y1, z1]`. Reflections bend at these walls |
| `range` | light that is white in the light map. White paper under good room light is about 1 |
| `exposure`, `bloom` | brightness of the picture, glow of lamps from 0 to 1 |
| `env`, `key` | light on people: share from the room, and one lamp `{dir, color, power}` with a shadow. `dir` points to the lamp |
| `light` | `["day"]`, `["night"]` or both. Night is after 18:18 and before 6:06 |
| `probe` | optional place of the look around, else the middle at 1.6 m |

Materials, by name:

| Name starts with | Kind |
|---|---|
| `glass` | see-through with reflections, no light map |
| `emit` | glows with base colour times `power` |
| `view` | the same with a picture `pic`, for the world behind a window |
| `screen_<name>` | glows, `Room.panel('<name>', w, h)` draws on it. Texture place 0..1 over the whole screen, first corner lower left |
| anything else | base colour, roughness, metal, light map on the second texture place |

`_day` or `_night` in a name of `emit` or `view` shows it only then.

Properties of a material: `set`, `size` (metres per tile), `mean` and `rough` of the set (the kit fills them in), `bump`, `macro` (0 to 1, large soft spots against repeats), `max` (largest picture), `mirror` (1 = floor with a true mirror image on high and ultra, only for a flat floor at the height of the mark), `pic`.

Checks before you ship:

- Nothing stands between a camera and the people.
- All parts touch something. Edges have a radius of at least 2 mm.
- Under 350,000 triangles and 40 draw calls.
- A mirror floor shows the room upside down: walls must reach z = 0 and nothing may lie below it.

## In the game

- `Room.open(id, scene, tier, hour)` loads, `act(step)`, `step(dt)`, `before(camera)` right before the picture, `close()` frees everything.
- `RoomStage` in `src/game/story/director.ts` puts the cast in and cuts between the cameras. The first picture is wide, then the camera shows who speaks.
- A scene or task with `room` opens the room. If the model is missing, the scene plays on the street.
- `GameApi.room(id, cx, cy)` shows a room behind a see-through part of the screen, `orbit()` looks around.
