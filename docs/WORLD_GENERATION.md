# World generation

The device builds the world from tile data. Tiles stay small and each device picks its own quality.

## From tile to mesh

A worker reads a tile, unzips it and builds these meshes: ground, water, road, pavement, walls and bridges, road paint, buildings. `src/render/mesh.ts` holds the code.

- Roads are ribbons with lane data per vertex. The shader paints lane lines from it.
- Kerbs, pavements and medians follow the road edge. Kerbs carry the black and yellow paint you know from Dubai.
- Bridges get beams, columns and barriers. Tunnels get walls, a roof and lights.
- Buildings use the real footprint. The height comes from the map, or from neighbours when the map has none.
- Facades come from one shader with 11 types: villa, block, glass tower, warehouse, mosque and so on. The code is in `src/render/facade.ts`.
- Parts that stand out of the walls are real boxes: piers, bands, sills, hoods, cornices, porches, fins, crowns, stair heads, roof pipes, solar heaters. `src/render/grammar.ts` picks them from the type, the height and the seed of the house. `src/render/dress.ts` draws them as instances of 24 bytes each.
- `src/render/life.ts` adds what people leave there: washing, plants, blinds, dishes, cupboards, pipes and tanks.
- `src/render/lived.ts` adds the lowest storeys as a driver sees them: the door to the flats between the shops, meter cupboards, kitchen ducts, shutters, hoods, rain spouts, and garden walls of villas with a gate. It works only on walls with a road within 16 m. Garden walls stand 2 to 3 m before the house and only where no paving, road or house is. They stop cars and people: `src/core/gardens.ts` alone decides where wall and gate stand, for the picture and for `solids.ts`, walkers, parked cars and the police. The low tier draws none and has none.
- Houses that a road touches or runs through (`gate`, see `src/core/passages.ts`) get the same parts. `Dresser.box()` leaves out each piece that would stand in the road. Walls that follow a road are one long wall with a `path` of straight pieces, so windows, bands and sills go round the bend.
- Where a road leaves no room for balconies, `loggias()` puts a parapet or a rail before the painted recess.
- Small parts are left out on walls more than 30 m from every road.
- `grammar.ts` holds the paints and the storey grid for the shader too, so the parts fit the painted windows. Change both only there. `tests/grammar.test.ts` checks it.
- Parts have three reaches: close up, across the street, skyline. The metres for each quality level are `dress` in the tiers of `src/render/scene.ts`. The low level builds none. Parts sink into the wall before they vanish, so nothing pops.
- Some bays of blocks stand forward over the pavement where the street has room. Physics still uses the plain footprint.
- Colour and material of a facade come from the map where it has them: 259 buildings in `data/building_looks.json`, made by `pipeline/18_building_looks.py`, put on by `src/core/looks.ts`. Height, floors and use come with the tiles. The rest gets a paint picked by seed.
- Towers that people know have a shape of their own (`src/core/towers.ts`): 82 buildings found by name in the map (`pipeline/19_towers.py`, `data/towers.json`), shapes and colours read from photos. Heights stay those of the map, the tip included. The far skyline shows the same steps as boxes, with windows and lit rooms from `src/render/skylineMat.ts`.
- **Empty paving between towers** (`src/render/squares.ts`): where the map says nothing is built and at least as many towers as low houses stand within 90 m, lines of planted stone beds run along the roads, two to five pieces of 2.4 m, then a gap of 5 m or more with a lamp, a bench or a bin, now and then a kiosk. Wide squares away from a road get islands. This is an estimate, not a survey. Nothing stands on a road, a footway, a mapped car park, near a junction, among parked cars or within 2.7 m of a wall. At most 1500 pieces per tile and 30 per 100 m square. They are laid out last with a random stream of their own, so nothing else moves. Low quality has the same layout, because cars can hit the beds.
- **Plots between towers** are paved from wall to kerb: `paintSplat` paints them in a cold grey that no other ground has, and the ground shader lays slabs there. Elsewhere only the first 3 m beside walls and kerbs are paved and the middle is bare soil.
- **Bus shelters** (`src/render/posters.ts`): four made-up posters in the lit case, one draw call, not on low quality.
- **Halls behind tall glass**: the base of a glass tower shows the hall at its true size and a gallery with offices above the slab at 3.3 m.
- **Shores** (`src/core/shore.ts`): every shore line is a quay, a natural bank or a beach. Beaches lie only on the open sea, that is water which a disc of 170 m radius reaches from the edge of the map (`pipeline/20_sea.mjs` writes `data/sea.json`, 4 KB packed), with nothing built behind. Natural banks without surf are three marked areas: Ras Al Khor and the fronds of the two palms. Everything else, so the Water Canal, Business Bay, the Marina, the Creek and lakes, is a stone quay.
- **Walks along a quay**: 4.2 m of slabs with a stone coping, a hand rail that stops a car, lamps and benches, where the land is free of roads and houses, narrower beside a road, none in industry, golf courses, farms or building sites. The map does not say where such a walk is, so the width and the furniture are an estimate.
- **Barriers beside water**: a road with water within 6 m of its paved edge has a barrier on that side, whatever its class (`Roadside.waterside`).
- An outline of more than 3800 m2 with 70 m and more is a base of the block with a slim tower on it (`onBase()` in `grammar.ts`). Half of the glass towers have solid strips with small windows at the ends of their walls: `sideOf()` in `grammar.ts` and the same numbers in `facade.ts`.
- The map draws rows of houses as one long block. `src/render/rows.ts` cuts them into houses of 15 to 25 m at the borders of the shop units, with a paint and a height of their own (one storey up or down). Only the worker sees them. Outlines, collisions and heights in the game are those of the map.
- Shop fronts stand on the grid of `shopUnits()` in `grammar.ts`. Number and width stay as they are, because boards hang on them.
- Small houses between blocks of an old quarter get faded plain walls and grilles (`oldHouses` in `grammar.ts`).
- Windows, shop fronts, curtain wall, stone, roller shutters and old plaster are models. Blender turns them into pictures with colour, height, normal, roughness and shade (`pipeline/blender/facade_parts.py`). Near the camera the shader follows the view ray through the height, so a sill hides what is behind it and a frame throws a shadow.
- Behind the glass are 64 rooms, also from Blender (`pipeline/blender/shop_rooms.py`): 52 shops, six homes, four offices, a hotel room and a lobby. Each picture knows how deep every point lies, so the view shifts when you drive by. The shop fits the trade on its sign. No goods carry a brand.
- Walls end in a parapet with a bevelled edge. Far tiles have none.
- `pipeline/blender/facades.sh` rebuilds these pictures.
- `tools/shopsigns.mjs` draws the 88 shop boards. All names are invented. The fonts have the OFL or the Apache licence and stay outside the repository: the head of the script lists them.
- Balconies are real geometry near you: slab, railing and sides. The builder skips walls with a neighbour in front. Farther away the shader draws them.
- Roof colour is the satellite colour of that roof, averaged over the footprint. Small roofs mix with the ground beside them, because one pixel is 10 m wide.
- Ground colour comes from satellite images at 10 m, mixed with detailed sand, grass and paver textures.

## Objects

Street lamps, signals, signs, palms, bus stops and barriers are instances. One draw call covers all lamps. Twenty landmarks have their own model:

- `pipeline/blender/sights_icons.py` builds Burj Khalifa, Burj Al Arab, Museum of the Future, Dubai Frame, Atlantis, Ain Dubai, Emirates Towers (two), Cayan Tower and Jumeirah Beach Hotel.
- Museum of the Future: `pipeline/blender/sights_icons_ring.py` holds the outline of the ring, fitted to 13 photos (Commons and KartaView, used for measuring only). The underside is hidden in them and is estimated. The hill outline is from OpenStreetMap, its height profile and the two entrances are measured from photos. `pipeline/blender/sights_icons_script.py` draws the writing: our own layout in the Amiri font (OFL, font file not in the repository), not a copy of the artist's work. The blades on the bridge to the metro station are estimated.
- `pipeline/blender/landmarks_city.py` builds Dubai World Trade Centre, The Gate, Index Tower, Address Downtown, Address Sky View, Dubai Opera, JW Marriott Marquis, Rose Rayhaan, Princess Tower and Deira Clocktower. Run `landmarks_city.sh` in the same folder.

`data/landmarks.json` holds the place, the size and the height of each one. `height_note` says when the height is not from the map. Source buildings within `clear` metres of the place, or of a point in `clear_at`, are not drawn. Their outlines still stop cars.

## Roofs and walls

`pipeline/blender/roofs.py` builds chillers, rooftop units, water tanks, lift houses, skylights, exhausts, laundry lines, wall units, wall lamps, folding boards, pots, rain pipes with cables, and three awnings (striped on a frame, rolled out on arms, round), each in three levels. `streetLayout.ts` puts them on flat roofs along the longest wall, so that none overlap, and on shop fronts. They are representative, not surveyed.

At night each shop lights the ground in front of it (`shopLight` in `streetMat.ts`).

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
| Plants | `plants.py` | Fourteen plants in up to three levels of detail, and two pictures of each of the eight trees for the distance. All shapes and leaves are made by the scripts, no photo and no foreign model is used |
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

## Estimated dunes

The dunes near Al Lahbab are ESTIMATED. They are not in the map data and no real dune stands where one stands in the game.

- Why: the height data has a 25 m grid. It shows soft hills near Al Lahbab (up to 13 m in 200 m, slopes up to 3 degrees) and no dune. A real dune has a steep side of about 30 degrees that is 5 to 25 m long, so the grid has smoothed it away.
- Where: one field of 2 by 2 km east of the village, x 31000 to 33000, y -24000 to -22000, four tiles. `DUNES` in `src/core/dunes.ts`.
- How: a formula lays ridges across the wind, 135 m apart. The wind comes from the north west. The side that faces it rises at 9 degrees, the side behind the crest falls at 25.5. Crests are 3 to 12 m high. A lower ridge is shorter, not flatter. Ridges swing a little, change their height along the crest and have gaps. With the change along the crest the steepest place is 11.3 degrees on a wind side and 26.8 on a lee side.
- The sand lies on top of the measured ground and never digs into it. Between the ridges the ground is the height data, to the millimetre.
- No sand within 60 m of a road or a house. From there the height grows over 200 m. No sand within 25 m of the edge of the field, the full height 225 m inside it. The roads and houses near the field are a list in `src/core/dunes.keep.ts`. A test writes that list from the tiles and fails when the map has changed: `UPDATE_DUNES=1 npx vitest run tests/dunes.test.ts`.
- One ground for everything: the worker that reads a tile adds the sand on a grid of 5 m (`Tile.fine`). The drawn ground, the wheels, the camera, people and plants all read that grid through `terrainAt`. A coarse cell with sand in it is drawn in cells of 5 m, the others as before, and a fan of triangles joins the two without a gap. `tests/dunes.test.ts` compares the drawn ground with the ground under a wheel and under the camera at 1,000 places.
- Cost: the ground of a tile without dunes has 3,200 triangles. The four tiles with dunes have 14,668 to 40,280, together 125,748. The sand of the four tiles takes about 200 ms to lay, once, in the worker.
- Driving: every car of the game climbs the wind side of the highest dune from a standstill. Only four driven wheels climb the steep side. From 60 places on and between the dunes each kind of drive gets away, forwards or in reverse.

## Limits

- Dune shapes near Al Lahbab are estimated, see above. The game says so where the place is chosen.
- Roof shapes, facade patterns, balcony positions and shop positions are plausible, not surveyed.
- Bridge height comes from layer order. OSM has almost no measured heights here.
- Parking areas inside malls are simplified.
- Most trees, all parked cars and all street furniture are plausible, not surveyed. See Street life.
