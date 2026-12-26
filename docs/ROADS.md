# Main roads

The look of the motorways follows dashcam photos of the same places. This page says what a photo proves and what is an estimate.

## Photos

The photos come from KartaView. The licence is CC BY-SA 4.0. They are a reference only. No photo pixel is in the repo or in the game, and no advert or logo was traced. Best drives: 8094857, 8081593, 8081737, 6758601, 7363257, 6894137, 6363433, 6267977, 7167897 and 7173145.

## Rails, barriers and masts

`src/core/roadside.ts` plans them, `src/render/roadside.ts` draws them, `pipeline/blender/roadside.py` makes the models. The planner reads the road network around you, so nothing new is stored in the tiles.

- Steel rails stand 0.35 m outside the paved shoulder, with a post every 4 m. They open at every ramp and near junctions with streets.
- Rails are solid. A car that touches one slides along it. Masts and bridge columns are solid too.
- Concrete barriers stand on bridges, and on the ground where a photo shows them.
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
- Wheel tracks, seams and repair patches follow the photos in kind. Their places are invented.
- Orange posts and white bars beside the metro stand only at Sobha Realty station, where a photo shows them.

## Bridges, viaduct and stations

- Road bridges are smooth box girders of pale grey concrete with a flared column head. Photos 1637366425 and 1721944329 show this type. All bridges use it.
- The metro column has a round shaft and a wide flat head with the red mark. A dark hand rail runs along both edges of the viaduct. Photo 1637366425 shows both. All of the viaduct uses it.
- Metro halls have a whole gold shell in the middle. Towards both ends grey slats and dark glass stand below the roof, and the belly is pale. Photos of seven stations show this. All halls share one model, so differences between stations are missing.

## Roadside

No palms stand in rows at the edge of a motorway. Behind the rail lie sand, shrubs, hedges and flower beds, then broad trees. The satellite decides how much green there is. The kind of each plant is an estimate.

At 1637366425 the ground beside the road and under the viaduct is dry, with low shrubs and no trees. The game follows this within 150 m. Other interchanges keep the satellite green.

## Sky by day

Twelve photos show a pale sky, nearly white at the horizon. Damp air and dust make it so. By day the clear weather has this pale band and towers fade with distance. The light on the ground did not change much. Nights are as they were.

## Trade Centre tunnel

Photo 1834525721 shows yellow light, a row of round lamps along each side and flag colours on the wall. The painting in the game is our own drawing. The lamp distance of 10 m is an estimate.

## Direction boards

The exit tab is white with dark text: the word in Arabic and English, one above the other, and a large number. Photo 1721944329 shows it.

## Minimum speed

A blue disc with 60 hangs below the limit where OpenStreetMap has the tag `minspeed`. The list is `min_speed` in `public/world/manifest.json`. Photo 1834522793 near Business Bay shows such a disc too, but the map has no tag there, so the game shows none.
