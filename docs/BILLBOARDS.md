# Billboards

The billboards in the game advertise a family of eight phone apps. Their words, icons and screens are used with permission of their maker. The boards are our own additions. They do not show real advertising places of Dubai, and none of the real ones is copied. The places are estimates in the same sense as the trees or the parked cars: they fit the map, but nobody has seen them there.

## Pictures

`data/boards.json` holds one entry per app: name, three colours, a sentence for the card in three languages, and its lines. A line has English and Arabic rows of at most six words together, one or two phone screens and a figure for the background. Icons and screens lie in `tools/boards`.

    node tools/boards.mjs public/assets/boards path/to/basisu

draws every line as a wide and a tall picture with Chromium, packs them as KTX2 and writes `data/boards_sheet.json`. From medium up each line has its own file (2048 by 732, tall 512 by 768) and is loaded when a board that shows it comes near. The low setting uses one sheet for all, so all printed boards around you are one draw call. Together they stay below 2.5 MB.

## Places

    node tools/boardPlaces.mjs [zone]

looks for places on the map and writes `data/boards_places.json`. Before each of the ten Salik gates there is one board in each direction, 150 to 350 m ahead. The others are asked for by road and point in the tool. The nearest place that keeps every rule of `tools/boardRules.ts` is taken:

- the column stands beside every road, not in a house, tree, water, landmark or under a metro track;
- nothing hangs lower than 6.5 m over a lane;
- no toll gate, notice, direction board, speed limit or signal is hidden from its drivers, and the Burj Khalifa stays in view on Sheikh Zayed Road;
- the board itself can be read on the way to it, no house, trunk or palm on the map covers it, and no lamp post stands in front of a panel;
- a panel leaves room to walk past it and keeps 12 m and more from a crossing;
- the same picture does not come twice in a row. Three lines are cut in two and stand on two boards 140 to 260 m apart.

`tests/boardsAds.test.ts` checks all of them on the finished map. Run it after a change of the map, and the tool for the zone that fails.

## In the game

Five kinds: a large board of 14 by 5 m on one column, a frame over the road, a lit panel of 1.2 by 1.8 m on the pavement, a banner of 8 by 12 m on a house, and a large screen that changes every 8 s with a change of 0.6 s. With reduced motion it changes at once. At night the pictures shine by themselves, no lamp is added to the scene. Columns are solid. On foot, the card beside a board tells its line and what the app does. There is no link out of the game and nothing is counted.

Trees that the game plants from satellite pictures are not known to the tool. One of them can still cover part of a board.
