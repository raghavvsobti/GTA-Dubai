# World generation

The device builds the world from tile data. Tiles stay small and each device picks its own quality.

## From tile to mesh

A worker reads a tile, unzips it and builds these meshes: ground, water, road, pavement, walls and bridges, road paint, buildings. `src/render/mesh.ts` holds the code.

- Roads are ribbons with lane data per vertex. The shader paints lane lines from it.
- Kerbs, pavements and medians follow the road edge. Kerbs carry the black and yellow paint you know from Dubai.
- Bridges get beams, columns and barriers. Tunnels get walls, a roof and lights.
- Buildings use the real footprint. The height comes from the map, or from neighbours when the map has none.
- Facades come from a shader with 11 types: villa, block, glass tower, warehouse, mosque and so on. Shop signs show letter-like strokes and no real brand.
- Balconies are real geometry near you: slab, railing and sides. The builder skips walls with a neighbour in front. Farther away the shader draws them.
- Roof colour is the satellite colour of that roof, averaged over the footprint. Small roofs mix with the ground beside them, because one pixel is 10 m wide.
- Ground colour comes from satellite images at 10 m, mixed with detailed sand, grass and paver textures.

## Objects

Street lamps, signals, signs, palms, bus stops and barriers are instances. One draw call covers all lamps. Ten landmarks have their own model: Burj Khalifa, Burj Al Arab, Museum of the Future, Dubai Frame, Atlantis, Ain Dubai, Emirates Towers (two), Cayan Tower and Jumeirah Beach Hotel.

## Streaming

| Tier | Detail radius | Traffic | Shadow map | Textures |
|---|--:|--:|--:|--:|
| low | 900 m | 24 | none | 512 |
| medium | 1,300 m | 48 | 1024 | 1024 |
| high | 1,900 m | 80 | 2048 | 2048 |
| ultra | 2,600 m | 110 | 4096 | 4096 |

Beyond the radius you see a skyline of simple boxes and a horizon image. The browser test drives 9 km and holds at most 13 tiles.

## Limits

- Roof shapes, facade patterns, balcony positions and shop positions are plausible, not surveyed.
- Bridge height comes from layer order. OSM has almost no measured heights here.
- Parking areas inside malls are simplified.
