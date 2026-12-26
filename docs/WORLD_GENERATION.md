# World generation

The device builds the world from tile data. Tiles stay small and each device picks its own quality.

## From tile to mesh

A worker reads a tile, unzips it and builds these meshes: ground, water, road, pavement, walls and bridges, road paint, buildings. `src/render/mesh.ts` holds the code.

- Roads are ribbons with lane data per vertex. The shader paints lane lines from it.
- Kerbs, pavements and medians follow the road edge. Kerbs carry the black and yellow paint you know from Dubai.
- Bridges get beams, columns and barriers. Tunnels get walls, a roof and lights.
- Buildings use the real footprint. The height comes from the map, or from neighbours when the map has none.
- Facades come from one shader with 11 types: villa, block, glass tower, warehouse, mosque and so on. The code is in `src/render/facade.ts`.
- Windows, shop fronts, curtain wall, stone, roller shutters and old plaster are models. Blender turns them into pictures with colour, height, normal, roughness and shade (`pipeline/blender/facade_parts.py`). Near the camera the shader follows the view ray through the height, so a sill hides what is behind it and a frame throws a shadow.
- Behind the glass are 64 rooms, also from Blender (`pipeline/blender/shop_rooms.py`): 52 shops, six homes, four offices, a hotel room and a lobby. Each picture knows how deep every point lies, so the view shifts when you drive by. The shop fits the trade on its sign. No goods carry a brand.
- Walls end in a parapet with a bevelled edge. Far tiles have none.
- `pipeline/blender/facades.sh` rebuilds these pictures.
- Balconies are real geometry near you: slab, railing and sides. The builder skips walls with a neighbour in front. Farther away the shader draws them.
- Roof colour is the satellite colour of that roof, averaged over the footprint. Small roofs mix with the ground beside them, because one pixel is 10 m wide.
- Ground colour comes from satellite images at 10 m, mixed with detailed sand, grass and paver textures.

## Objects

Street lamps, signals, signs, palms, bus stops and barriers are instances. One draw call covers all lamps. Twenty landmarks have their own model:

- `pipeline/blender/sights_icons.py` builds Burj Khalifa, Burj Al Arab, Museum of the Future, Dubai Frame, Atlantis, Ain Dubai, Emirates Towers (two), Cayan Tower and Jumeirah Beach Hotel.
- `pipeline/blender/landmarks_city.py` builds Dubai World Trade Centre, The Gate, Index Tower, Address Downtown, Address Sky View, Dubai Opera, JW Marriott Marquis, Rose Rayhaan, Princess Tower and Deira Clocktower. Run `landmarks_city.sh` in the same folder.

`data/landmarks.json` holds the place, the size and the height of each one. `height_note` says when the height is not from the map. Source buildings within `clear` metres of the place, or of a point in `clear_at`, are not drawn. Their outlines still stop cars.

## Street life

Plants, parked cars and street furniture fill the space beside the lanes. `src/render/streetLayout.ts` places them when the worker builds a tile. The same tile always gives the same street.

What is real and what is not:

- Trees and palms that the map knows stand where the map has them. A tree that the map puts on a lane is left out.
- The amount of green is measured. The game reads the share of living plants from the Sentinel-2 picture of the tile, one value per 8 m. Zero means no plants, apart from mapped trees.
- The single plants are representative. Date palms and flowers stand along main roads and in medians, neem and ghaf in older districts, ghaf and scrub in the desert, shade trees in parks and gardens.
- Parked cars, bins, benches, meters, feeder boxes, planters, barriers, awnings, roof tanks and dishes are representative too. They stand where such things stand in Dubai. Nobody surveyed them.
- Parking areas come from the map. The rows of bays inside them are laid out by the game.

Rules for placement:

- Parked cars stay out of lanes and crossings, 8 m from junctions, and away from bays and start points of missions. Main roads get none at the kerb.
- In dense districts cars also stand in forecourts, nose to the wall, as they do in Al Karama.
- Trees stay off lanes, buildings, crossings and the view on signs and signals.
- A tile checks its edge against its neighbours, so nothing overlaps there.
- Parked cars are solid for you. Traffic never drives where they stand, and people walk round them.

`src/core/parked.ts` keeps the list and answers collision questions. `tests/street.test.ts` checks these rules on eight tiles.

### Models

`pipeline/blender/build.sh` makes all plants and furniture with Blender. It uses no photos and no downloads.

| Step | File | Result |
|---|---|---|
| Leaves | `leaves.py` | One 2048 picture with fronds, leaves, bark and petals: colour, normal, light through the leaf, occlusion |
| Plants | `plants.py` | Eight plants in three levels of detail, and pictures of four trees for the distance |
| Furniture | `street.py` | Ten objects in two levels of detail |
| Pack | `build.sh` | Draco models and KTX2 pictures in `public/assets/plants` |

### Drawing

`src/render/street.ts` draws everything in about ten calls: one batch for plants, one for furniture, one for parked cars, one for bays, one for far trees and one for street names. Each object picks its own level of detail. Trees beyond about 100 m are pictures that turn to you. Leaves move in the wind and let sunlight through. Smooth leaf edges need MSAA, so the low tier has hard edges. The setting `props` of each tier decides how far you see small things and how many there are.

Measured cost, shadows included:

| Place | Tier | Draw calls without | with | Triangles without | with |
|---|---|--:|--:|--:|--:|
| Al Karama, start | high | 183 | 195 | 3,273,000 | 3,671,000 |
| Al Karama, full street | high | 193 | 204 | 3,358,000 | 3,763,000 |
| Sheikh Zayed Road | high | 208 | 216 | 1,234,000 | 1,424,000 |
| Villa street, Jumeirah | high | 184 | 192 | 990,000 | 1,411,000 |
| Villa street, Jumeirah | ultra | 220 | 228 | 1,168,000 | 1,769,000 |
| Al Karama, full street | low | 72 | 77 | 463,000 | 506,000 |

The full street in Al Karama was measured last. The other rows are from just before parked cars switched to simpler shapes at a shorter distance, so they are upper values.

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
- Most trees, all parked cars and all street furniture are plausible, not surveyed. See Street life.
