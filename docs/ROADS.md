# Main roads

The look of the motorways follows dashcam photos of the same places. This page says what a photo proves and what is an estimate.

## Photos

The photos come from KartaView. The licence is CC BY-SA 4.0. They are a reference only. No photo pixel is in the repo or in the game, and no advert or logo was traced. Best drives: 8094857, 8081593, 8081737, 6758601, 7363257, 6894137, 6363433, 6267977, 7167897 and 7173145.

## Rails, barriers and masts

`src/core/roadside.ts` plans them, `src/render/roadside.ts` draws them, `pipeline/blender/roadside.py` makes the models. The planner reads the road network around you, so nothing new is stored in the tiles.

- Steel rails stand 0.35 m outside the paved shoulder, with a post every 4 m. They open at every ramp and near junctions with streets.
- Rails are solid. A car that touches one slides along it. Masts and bridge columns are solid too.
- Concrete barriers stand on bridges, and on the ground where a photo shows them. On Al Khail Road before Al Meydan Street the wall stands on the right (photo 1541055737). Beside the Dubai Mall it also stands along the street under the two storey road (photo 1531479001).
- Masts replace the lamps of the map data where the median has room for them.

| Masts | Distance | Height | Source |
|---|--:|--:|---|
| Sheikh Zayed Road, Jebel Ali | 130 m | 26 m | two photos 31 m apart |
| Sheikh Zayed Road, city | 86 m | 19 m | two photos 49 m apart |
| Other motorways, open land | 52 m | 15 m | one drive, lens assumed |
| Bridge at Business Bay, lamps in pairs | 60 m | 13 m | one photo |

Estimates:

- Al Khail Road and Sheikh Mohammed Bin Zayed Road use the value of the city.
- Post distance and rail height are the common sizes of such rails. Nobody measured them here.
- The mesh fence in the median runs from Dubai Marina to Trade Centre. Photos show it at some places in between.
- Bridge columns stand where the roads below leave room. Their real places are not in the map data.

## Where the lane count changes

The map changes the lane count from one road piece to the next in one step. `src/core/tapers.ts` turns the step into a taper of 90 m, or of the whole piece where it is shorter. The left edge line runs through. The road opens or closes on the right. Where a ramp joins or leaves, the ramp is the extra lane and the road shifts sideways instead. Rails, shoulders, sign posts, cars and the edge of the road all read the same width.

Which lane begins or ends is an estimate. The map does not say it. `tests/tapers.test.ts` checks every joint of Sheikh Zayed Road: no line jumps by more than 0.3 m.

## Asphalt and markings

- White dashes are 3 m long with a gap of 6 m. Four photos on Sheikh Zayed Road agree. One photo at Al Satwa (1834524489) reads shorter dashes. The game does not follow it.
- The yellow line runs along both edges, with a hard shoulder behind it.
- Motorway asphalt is darker and smoother than before. In five photos asphalt has 0.15 to 0.21 of the brightness of a white line.
- Wheel tracks are a little darker than the lane, a faint line of oil runs in the middle, and the asphalt is paler towards the lane lines. Paving joints run along the lane lines, never across a lane. The photos show all of this in kind. Repair patches and the exact places are invented.
- Orange posts and white bars beside the metro stand only at Sobha Realty station, where a photo shows them.

## Bridges, viaduct and stations

- Road bridges are smooth box girders of pale grey concrete with a flared column head. Photos 1637366425 and 1721944329 show this type. All bridges use it.
- The girder is 1.1 to 2.1 m deep. It reads the height of the road and leaves 5.5 m free below it. Where the map puts a road lower than 6.6 m above the ground, less than 5.5 m stays free.
- A narrow ramp stands on single columns, a wider bridge on pairs. They are about 30 m apart. Columns also stand in the median of a motorway where it is wide enough.
- The two storey road beside the Dubai Mall has sand coloured concrete, as in photo 1531479001. The game uses this colour within 900 m of the mall. The pattern on the real beams is missing.
- The metro column has a round shaft and a wide flat head with the red mark. A dark hand rail runs along both edges of the viaduct. Photo 1637366425 shows both. All of the viaduct uses it.
- Metro halls have a whole gold shell in the middle. Towards both ends grey slats and dark glass stand below the roof, and the belly is pale. Photos of seven stations show this. All halls share one model, so differences between stations are missing.

## Roadside

No palms stand in rows at the edge of a motorway. Behind the rail lie sand, shrubs, hedges and flower beds, then broad trees. The satellite decides how much green there is. The kind of each plant is an estimate.

Where the ground beside a motorway is sand, tufts of dry grass stand along the rail and low grey shrubs behind it. Photos 1699185769 and 1738138169 show this. On all other dry stretches it is an estimate.

Broad trees have six shapes: ghaf, neem, a flat umbrella, an old ghaf with several stems, a tall uneven one and a young thin one. Each tree has its own size between 0.8 and 1.2 of the model. They stand in groups with gaps.

At 1637366425 the ground beside the road and under the viaduct is dry, with low shrubs and no trees. The game follows this within 150 m. Other interchanges keep the satellite green.

Before Business Bay, photo 1834522793 shows a concrete wall on the right with the metro viaduct behind it. The game has the wall there and plants no trees between road and viaduct.

## Sheikh Zayed Road, stretch by stretch

`data/roadside/szr.json` says what stands at the right edge of both directions, read from KartaView dashcam pictures. Most are from 2022 and 2023, one stretch relies on 2020. Every row has a direction, a start and an end in km from the Trade Centre roundabout, one picture and its year. Four kinds exist: steel rail, concrete barrier, kerb, and open sand. A row can also have black and white kerb stones, red paving, a low white wall, the ribbed high wall of the cutting at km 3, a lawn, flower beds and hedges. `src/core/szr.ts` reads the file. Drawing, crashes and planting use the same rows.

- The ends of the stretches are good to about 50 m. Heights, widths of lawns and distances of beds are estimates from the pictures.
- Between the listed stretches the general rules of the roadside stay in force.
- Five yellow lines cross all lanes at the places of the pictures. At two exits they cross only the exit lanes. The pictures show at least four lines about 5 m apart, the exact number is an estimate.
- Where a ramp leaves, the wedge has white chevrons (1635185081). Where a ramp joins, it has straight bars (1487502217).
- At km 21.6 towards the Trade Centre every lane is painted red for about 120 m, where the limit changes (1658128489, 1832651017). The white oval with the number and the small white teeth beside the paint are missing.
- Lamps in the median carry light boxes from km 0.2 to 17, km 20.9 to 23.7 and km 28.5 to 37.8. Their pictures are our own and show no maker. The real ones are advertisements.
- Bow lamps stand on both sides of each carriageway from km 5.0 to 6.05, on the bridge at Business Bay and before it.
- Bushes hang over the high wall of the cutting at km 3 and small trees stand behind it (1242686605, 1695812585). Their places are estimates.
- The median has a concrete barrier from km 2.85 to 3.27, and towards the Trade Centre from km 0.1 to 0.4 (1695812585, 1834525417).
- The walkways to the metro stations are grey with a vaulted roof, dark glass and thin slats (1834523577, 1487545753). The advertising panels on them are missing.
- Lane counts between an entry and the next exit were too low in the map. 35 pieces are corrected in `data/overrides/survey.json`, each with its pictures.

## Petrol stations

The canopies are in the map: 73 roofs near a motorway, trunk or primary road that belong to a petrol station. `pipeline/16_fuel.py` writes place, size and direction to `data/roadside/fuel.json`. `src/core/fuel.ts` adds columns, pump islands and the tall sign. Their number and places are estimates. Nothing stands in a lane, and a car can hit all of it.

The brand is invented: Rimal, which means sands. No real brand is shown. The station of photo 1699185769 is in the map at 89 m from the road.

## Sky by day

Twelve photos show a pale sky, nearly white at the horizon. Damp air and dust make it so. By day the clear weather has this pale band and towers fade with distance. Beyond about 800 m the towers grow clearly paler. The sun is a little brighter and warmer than before. These values were set by eye. Nights are as they were.

## Trade Centre tunnel

Photo 1834525721 shows orange light, a row of round lamps along each wall, a dark ceiling, yellow tiles and flag colours with two red blocks on the wall. The painting in the game is our own drawing. The lamp distance of 7 m is an estimate.

The northbound side has two motorway lanes and two lanes to Umm Hurair Street. One solid white line separates the pairs, as in the photo. The distance between the pairs comes from the map and is wider than in the photo.

A wall separates the two directions wherever their paved edges touch in a tunnel or a cutting. It takes the middle of the room that the lanes leave free, here 10 to 80 cm. It is 14 cm thick, which is thinner than a real one. You can hit it.

## Direction boards

The exit tab is white with dark text: the word in Arabic and English, one above the other, and a large number. Photo 1721944329 shows it.

The map has no positions of gantries. Two stand where a photo shows them, good to about 15 m: the one for Exit 55 on Sheikh Mohammed Bin Zayed Road (1699185769) and the one for Al Meydan Street beside Al Khail Road (1541055737). All others stand at 2000, 1000 and 500 m and at the exit, which is an estimate. The names on them come from the map and can differ from the photo.

## Minimum speed

A blue disc with 60 hangs below the limit where OpenStreetMap has the tag `minspeed`. The list is `min_speed` in `public/world/manifest.json`. Photo 1834522793 near Business Bay shows such a disc too, but the map has no tag there, so the game shows none.

One pair of boards in Jebel Ali stands where photo 1738138169 shows it. All others follow our rule for repeats.

## Nothing stands in a lane

The lane always wins. These rules hold on every level, for ramps and bridges too.

| Thing | Rule | File |
|---|---|---|
| Walls of ramps, cuttings and tunnels | Cut metre by metre where another road joins, passes above or below | `src/render/mesh.ts` |
| Rails and concrete barriers | End where they would enter a lane of any road at their height | `src/core/roadside.ts` |
| Tall lamps | Left out where a road runs above them | `src/core/roadside.ts` |
| Pavements and medians | End at the lane edge, with a kerb. The map data lays some of them across service roads | `src/render/kerbCut.ts` |
| Signal posts | Stand right of the stop line. Where a turning lane runs there, further out, left of the road, up to 24 m before the line or up to 10 m behind it | `src/core/signals.ts` |
| Lamps, palms, bus shelters, trees, building fences | Also know the roads of the next tile | `src/core/world.ts`, `src/core/parked.ts` |
| Metro columns | Move up to 3 m into a median or a verge, else the deck spans the road. The track stays | `tools/piers.ts` |

Houses on a road:

- A house below 16 m on a road without a mark for a roof ends 1 m beside the road, with the roof cut too. The outline is probably wrong there.
- A higher house and a car park keep their upper floors. The road runs through a passage with walls, a ceiling and at least 4.7 m of free height. So does a road that the map marks as covered. That the passage looks like this is an estimate.
- At a sharp corner of a narrow road the houses stand back further, up to 3 m beside the road until 14 m before and after the corner. A car with a turning circle of 11 m needs that room. How far the real houses stand back is not known.
- An open roof stands on posts beside the lanes, at least 4.7 m high over a road.
- `opened()` in `src/core/passages.ts` is the one rule for what is open. The mesh and the collisions use it.

`tests/intact.test.ts` checks about 50 kinds of things in the 30 tiles that had most faults. `npm run test:roads` checks the whole map, run it before a release. A pavement counts as a fault when it lies more than 5 cm inside of a lane, a post when any part of it does. A house wall may reach 15 cm and a ramp wall 30 cm into the outer lane at a bend.

After new tiles run `node tools/beside.mjs`. It lists the tiles where a road of the next tile crosses a house or a pavement. After `pipeline/13_rail.py` run `node tools/piers.mjs`.

Two kinds stay open, because the map data itself is wrong there. The test prints their number:

- Decks and ramps that run less than 3.4 m above a lane of another road. The lanes there are too many or too wide for the distance between the two roads.
- Roads through the outline of a landmark. The outline is not drawn, the model is. The solid models are checked by the traffic tests.

### Counts on the whole map

Places where a thing stands in a lane. "Before" is commit 67462ef. "After" is commit 0bc9b78.

| Thing | Before | After |
|---|--:|--:|
| Kerb of a pavement | 24877 | 0 |
| Drawn pavement | not listed | 1 |
| Wall of a ramp or passage | 3849 | 1 |
| Drawn wall of a house | not listed | 8 |
| Concrete barrier | 1369 | 0 |
| Road through a house | 1181 | 8 |
| Lamp | 980 | 0 |
| Kerb of a median | 576 | 0 |
| Plot fence | 547 | 0 |
| Road under an open roof | 502 | 0 |
| Signal post | 459 | 1 |
| Palm of the map | 245 | 0 |
| Road marked as covered in a house | 226 | 1 |
| Date palm | 116 | 0 |
| Bus shelter | 44 | 2 |
| Washingtonia | 29 | 1 |
| Tall lamp | 28 | 0 |
| Ghaf | 10 | 0 |
| Neem | 8 | 0 |
| Steel rail | 6 | 0 |
| Metro column | 1 | 0 |
| Leg of a toll gate | 1 | 1 |
| Post of an open roof | not listed | 1 |
| Shrub | not listed | 3 |

The check before the change used wrong positions for lamps, palms and bus shelters. It added the tile origin twice. Commit 11ee67b repaired this. So the "before" counts of these three kinds are not reliable. The metro column count of the first check was 182. That was a reading error of the check, and the right count is 1.

The data is wrong in two more kinds. They are not faults: 382 roads through a landmark model and 272 decks too low above a lane.
