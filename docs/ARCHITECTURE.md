# Architecture

## Parts

```
pipeline/ (Python)  open map data -> tiles, routing graph, places, far terrain, satellite colour
public/world/       4,900 tiles of 1 km, graph, names, places, coverage, manifest
src/core/           simulation with no screen: world index, car, traffic, signals, graph, guidance, rules
src/game/           one drive, missions, scoring, saves, input, sound, download (stock, back), sync
src/render/         three.js scene: tile meshes in workers, materials, post stage, cameras, models
src/ui/             Preact interface in English, Arabic and Hindi
server/             optional Node server: accounts, cloud saves, map corrections, admin
electron/ android/ ios/   thin shells around the same web build
```

`src/core` imports nothing from rendering or the interface. The same code runs in the browser, in tests and in the headless drives.

## Coordinates

- Map frame: transverse Mercator, scale 1, centre 55.3000 E 25.2450 N. x is east, y is north, both in metres.
- Render frame: x east, y up, z is minus north.
- Heading runs counter-clockwise from east. Traffic keeps right. Lane 0 is the leftmost lane.
- An arc is `edge * 2 + (0 forward, 1 backward)`. Tiles and routing graph share edge ids.
- The scene origin moves with the car, so far away places keep full precision. `Scene3.onRebase` tells other parts.

## One frame

1. Input becomes pedals and steering.
2. The car runs at 120 Hz. Traffic, guidance and the rule monitor run at 30 Hz.
3. The scene streams tiles around the car. Workers unzip and mesh them. One tile uploads per frame.
4. Models, cameras, mirrors and particles update.
5. `Post` renders with multisampling, then occlusion, bloom and tone mapping.
6. The interface reads one mutable `hud` object. State changes travel through small stores.

## Contracts

- `src/game/api.ts` is the only surface the interface uses.
- `src/core/types.ts` is the tile format on the client. `pipeline/05_build_tiles.py` writes it.
- `docs/API_SPECIFICATION.md` is the server contract.

## Failure handling

- A lost graphics context shows an error screen. The drive is saved every 5 seconds and comes back after a reload.
- A profile write keeps the previous copy. A broken save falls back to it.
- A missing model file falls back to a model built in code.
- Without a server the game stays in guest mode and says so.
