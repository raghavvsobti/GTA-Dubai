# Buses, trucks, trains and trams

This page says how the game builds and moves everything on wheels or rails besides private cars, what comes from a source, and what is an estimate.

## Tracks

`pipeline/13_rail.py` reads the map caches and writes `public/world/rail.json.gz`: tracks joined over all tiles, heights, stations, piers, footbridges and decks. It also writes `data/sights/metro.json`, the rows of the station models. The tiles stay as they are.

- Lines and stations: OpenStreetMap. Three systems: Dubai Metro (Red and Green Line), Dubai Tram, Palm Monorail.
- Heights: estimated. The map has no track heights. A viaduct leaves 5.5 m above each road it crosses, grades stay below 5.2 percent, and a tunnel starts where the map says so.
- Two metro tracks run 4.2 m apart or more, and 5.0 m apart inside a station hall. Real stations differ: some have one platform between the tracks.
- Metro piers stand about 31 m apart and avoid roads. Where a pier has no place beside the road, a cross beam carries the track. At nine places no pier fits, and the span is longer than in reality.

## Timetable

`src/core/rail.ts` works out every train from the clock. The same time always gives the same trains, on every device. It is a simulation and never shows live trains.

| Line | Trains every (peak / other) | Hours | Basis |
| --- | --- | --- | --- |
| Red Line, each branch | 7:30 / 12:00 | 5:00 to 24:00 | 3:45 on the shared part (secondary source) |
| Green Line | 5:00 / 7:30 | 5:00 to 24:00 | 5 minutes: RTA, May 2020 (secondary source) |
| Dubai Tram | 8:00 / 10:00 | 6:00 to 1:00 | 6 minutes is the published minimum; the rest is estimated |
| Palm Monorail | 15:00 | 9:00 to 22:00 | about 15 minutes (secondary source) |

Peak hours are 7 to 9 and 16 to 20. The longer Friday and the later Sunday start are not checked. One directory says the monorail has been closed since 5 December 2025. No second source confirms it, so the game runs the monorail. Set `open` of `mono` in `SERVICE` to an empty span to stop it.

## Trains and stations

`src/render/transit.ts` draws track, viaduct, piers, footbridges and trains near the player. One instanced mesh per car model draws all trains.

- Metro train: five cars, 85.5 m, 2.78 m wide, 3.88 m high. Gold class sits at one end.
- Tram: seven sections, 44 m, 2.65 m wide. Its colours come from memory.
- Monorail: three cars on one beam. The size of a car is an estimate.
- `pipeline/blender/transit_stations.py` builds five station models: the shell hall over the track, the entrance of an underground station, a tram stop for one or two tracks, and a monorail station. Every elevated metro station uses the same hall. Its roof is 108 m long, from a paper of the Institution of Structural Engineers (2010).

Known limits: cars do not stop for trams, piers have no collision, and trains sink into the ground at tunnel mouths because the terrain has no cut there.

## Vehicles

`data/vehicles_heavy.json` holds size, share, roads, source and level of 33 vehicles. The simulation and the models use the same numbers. "Common size of this vehicle class" means that no data sheet was read.

- `pipeline/blender/transit_buses.py`, `transit_trucks.py` and `transit_bikes.py` build 28 vehicles. `transit_road.py` checks their size against the table. The result is `public/assets/models/traffic_heavy.glb`.
- `src/render/models/heavy.ts` dresses private cars as taxi, police car, Civil Defence pickup and driving school car.
- An articulated bus and a container truck have two parts that meet at the hinge.
- Each vehicle has three levels of detail and a separate glass mesh. Drivers and riders are part 10, so a parked vehicle stands empty.
- No model carries a maker's badge, an operator's logo or company art. Words are plain: TAXI, POLICE, AMBULANCE, SCHOOL BUS, in English and Arabic. Plates show bars and no real number.

Truck bans follow the notice for 1 October 2026: Sheikh Zayed Road and Beirut Street from 6:00 to 22:00, Damascus Street and Amman Street at peak hours, and the creek crossings and three more streets all day. The source is press reports of the notice, not the notice itself.

## Build

```
bash pipeline/blender/transit.sh <work folder> <python with bpy, shapely, fonttools, brotli and uharfbuzz>
python pipeline/13_rail.py
node tools/piers.mjs
npx vitest run tests/rail.test.ts tests/heavy.test.ts
```
