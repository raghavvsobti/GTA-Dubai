# Map pipeline

`bash pipeline/build_all.sh` builds the world. `python pipeline/update.py` releases it.

| Step | Output |
|---|---|
| `01_fetch_overture.py` | Overture roads, buildings, land use, places and districts in the search box |
| `02_fetch_osm_tags.py` | Lane counts, turn lanes, toll and roundabout tags from the OSM planet file. Reads only the blocks it needs |
| `02b_fetch_raceways.py` | Race tracks from the same planet file. Overture leaves them out |
| `03_fetch_dem.py` | Bare earth height field from AWS Terrain Tiles |
| `04_build_network.py` | The drivable network: nodes, edges, lanes, limits, signals, signs, turn bans |
| `04b_align_lanes.py` | Ramps start at the outer lane and stay level with it until they are clear of it |
| `04c_bridge_heights.py` | Bridges listed in `data/bridges.json` rise to their published clearance over the water, and their ramps follow at 4.5 % |
| `04d_raceways.py` | Adds the race tracks listed in `data/raceways.json` behind all roads. Flag `RACEWAY` (512), no routing, no traffic, no limit boards |
| `04e_clear_crossings.py` | Gives room to crossings where one road passes too low over another |
| `04f_medians.py` | Keeps room for the median of Sheikh Zayed Road where the corrected lanes would close it |
| `05_build_tiles.py` | 4,900 tiles of 1 km |
| `06_build_index.py` | Routing graph, names, places, districts, Salik gates, manifest |
| `17_shops.py` | Real shops and names of houses on the walls of the tiles, search list. Run it after every build of the tiles |
| `07_build_far.py`, `08_satellite.py` | Horizon ground and Sentinel-2 ground colour |
| `09_reference_photos.py` | The photo catalogue. No photo ships |

## How tags become roads

Overture joins several OSM ways into one segment. The pipeline cuts each segment where the way changes, so every edge reads the tags of its own way.

- Limits: `maxspeed:forward` or `maxspeed:backward`, then `maxspeed`, then the Overture rule. Truck limits never count. Two different values for one road make the limit an estimate.
- Access: the most specific key wins, for example `motor_vehicle` over `access`. A road that is `highway=construction` is closed. `construction=minor` means small works on an open road, so it stays in the map.
- Lanes: see `LANE_INTELLIGENCE.md`.
- Signs: the text sits on the way behind the fork. The pipeline puts it on the road that leads to the fork, in the order of the tag.
- Names: a road piece with only an Arabic name gets the English spelling that the same Arabic name has elsewhere, when at least 80 % of its pieces agree.

A missing lane count or limit on a one-way road comes from the nearest mapped piece of the same road, up to 1.5 km away. It stays marked as an estimate. A test on mapped roads: where both sides agree, this gives the right lane count in 80 % of the length and the right limit in 98 %. The old default per road class gave 43 % and 52 %.

## Bridge heights

OpenStreetMap gives the order of the layers, not the height. Step 04 estimates the rest and marks it.

- A deck stands 7.7 m above a motorway or trunk road. A girder of about 2 m leaves 5.5 m free. The finished map has 7.5 m or more there.
- Every other deck stands 6.6 m above the road below. This includes decks over ramps and streets over a sunken motorway.
- Ramps aim for 8.5 %. No road is steeper than 12 %.
- `04e_clear_crossings.py` repairs places where a road still passes less than 5 m over another one. It moves all roads within 700 m together, by as little as possible. The check of a finished map stops at 4.5 m.
- `04f_medians.py` moves the two directions of Sheikh Zayed Road apart until 1.5 m lie between their paved edges. No road moves by more than 2.7 m, over smooth transitions, and ramps move along. The width is an estimate.
- `13_rail.py` runs after the roads, so that the metro follows a deck that moved.

## Race tracks

`data/raceways.json` lists the OpenStreetMap ways to show: the Dubai Autodrome circuit, four links between its layouts and the pit lane. Kart tracks and horse tracks stay out.

- Each piece is a normal edge with the flags `RACEWAY` (512), `PRIVATE` and `CLOSED`. The tile format did not change, so older tiles still load.
- The pieces come after all roads. No road gets a new number.
- `CLOSED` keeps routes out, `PRIVATE` keeps traffic and walkers out. The game places no limit boards and applies no road rules there.
- The speed field holds 140 with the mark for an estimate. It has no meaning on a track. 140 is the highest limit in the map, so every tile value stays one the game knows.
- The track has its own nodes. The source has no link to a street, so the pipeline does not invent one.
- `manifest.json` lists them under `raceways`: way id, name, length, width, `width_estimated`, `pit`, `ring` and the edge ids in driving order. The source has no width: 12 m for the circuit and 8 m for the pit lane are estimates.
- The pit lane has no direction tag. Its edges run against the direction of the circuit.

## Trust per value

Each edge has confidence bits. Bit 1: the lane count is an estimate. Bit 2: the speed limit is an estimate. Bit 4: the turn arrows contradict the map and are left out. The game shows "Est." beside such a limit and "Estimated lanes" in guidance. The rule monitor halves the penalty when it had to rely on an estimate.

## Corrections that survive an update

A person fixes the map with a correction, not by editing a tile. The admin tool exports approved corrections. The pipeline applies them after each fresh import, by stable source id. Landmarks and signs work the same way. They are keyed by name or position. `data/overrides/README.md` describes the format, and `tests/test_overrides.py` proves each kind.

A correction that finds no target goes into `stale_overrides.json`, the manifest and `MAP_VALIDATION.md`. The build goes on without it.

## Release

```
python pipeline/update.py check      is there newer source data?
python pipeline/update.py build      build into a staging folder
python pipeline/update.py diff       what changed: new, closed, limits, lanes, one-way, tiles
python pipeline/update.py validate   10 automated checks
python pipeline/update.py publish    runs validate first, keeps the old map
python pipeline/update.py rollback   puts an old map back
python pipeline/update.py report     writes MAP_VALIDATION.md
```

`publish` refuses a map that fails a check, and a map that lost more than 2 % of its connected length. `tests/test_update.py` proves compare, refusal, publish and rollback.

## Results of the 2026.12.25 build

226,916 nodes, 296,815 edges, 25,026 km of road in 4,900 tiles, 98 % of it connected both ways. Both sources were the newest on 24 December 2026.

The build of 25 December reads the tags again with the rules above. Against the first build:

| What changed | Road length |
|---|--:|
| Another speed limit | 1,368 km, of which 1,048 km was and stays an estimate |
| Another lane count | 425 km, of which 127 km was and stays an estimate |
| Limit no longer called mapped | 92 km |
| Lane count no longer called mapped | 68 km |
| Lane arrows added, changed, removed | 52, 66 and 73 km |
| New English name | 274 km |
| No longer closed as private | 104 km |
| No longer one-way | 51 km |

Direction signs fell from 17,382 to 3,404. The old ones often sat on a road that does not lead to the fork.

A road that ends just outside the emirate now has its tile too. A road past the edge of the map stays closed for the router.
