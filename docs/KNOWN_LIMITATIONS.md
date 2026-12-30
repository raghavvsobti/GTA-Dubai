# Known limitations

## Map

- No person has checked any district on the ground. All 585 have the status `unverified`.
- 73 % of the network has an estimated lane count. 83 % has an estimated speed limit. The game marks both.
- The mission route Al Karama to Burj Khalifa has open questions. `ROUTE_KARAMA_BURJ.md` lists them.
- The map has no direction for some stop and give-way points on two-way roads. The game gives them to the drivers who reach the nearer end of the road.
- On 13 km of dual carriageway the two directions overlap by more than one lane. The mapped lane count needs more room than the mapped centre lines give. Oncoming cars can touch your side there.
- 24 pieces of road, mostly desert tracks, lie past the edge of the map. No route uses them.
- Bridge and tunnel heights come from layer order. Only the bridges in `data/bridges.json` follow a published clearance.
- Building heights without a map value are estimated. Roof shapes and facades are plausible, not real.
- Recent road changes appear only after someone maps them in OpenStreetMap. The roads opened in 2025 and 2026 are checked one by one in `docs/NEW_ROADS.md`. The side bridges and loops at Al Qudra Road and Sheikh Zayed bin Hamdan Street (November 2026) are missing.
- Signal timing is simulated.
- Dubai Mall, Zabeel Parking: the outline, the street doors, the bridge into the upper floor, the main aisles and the place of the lifts follow OpenStreetMap. Three open floors, the ramps between them, bays, columns, letters, signs and the parked cars are ours. The height limit of 2.3 m is the mapped one of the Cinema and Grand car parks beside it. Nothing stops a van or a bus that is higher. The open part ends 178 m from the entrance, the real one goes on to 339 m. The second bridge, to a higher floor, ends at a closed wall. The building is drawn 16 m high, an estimate from its bridges.
- Dubai Mall, Grand Parking: the entrance and the exit at the boulevard, the second way in from the north, the limit of 2.3 m, the main aisles with their directions and the house around it follow OpenStreetMap. The map does not say where Grand Parking ends and the Cinema car park begins, so the size of the floor is ours, and so are the second floor, the ramp, the cross aisles, bays, columns, letters and the lift lobby. In the map a spiral leads down from the bridge of the upper Financial Centre Road. Here that bridge turns round on the roof and has no way down into the car park.
- Grand Parking has a sign that parking costs money and is charged through Salik. That comes from search summaries, the pages of the mall and of Salik could not be read. There is no price on it, because the summaries do not agree, and the game charges nothing. No gate stops a car.
- The car parks Cinema and Fashion of the Dubai Mall cannot be entered yet as drawn car parks. The mapped aisles of the Cinema car park are open roads inside the hollow house.

## Graphics

- Nobody has measured a frame rate on a real graphics card or phone.
- The city is a model of Dubai, not a copy of each wall. Roads, building outlines and landmark positions come from the map. The game generates windows, balconies and doors from the type and height of a building. 99 places have their own shape. We made those shapes by eye on the outline from the map, so details differ from the real building. The height of Deira Clocktower is an estimate.
- The free satellite pictures show 10 m per pixel. They give ground colour, roof colour and green areas. They show no lane lines and no facades. Sharper pictures need a paid licence.
- Trees stand where the satellite sees green. A single small tree on a bare street is missing.
- Cars far from the camera have flat dark glass without a cabin.
- Real shop names hang where Overture places knows a shop: about every tenth front in Al Karama and Deira, every fourth in Dubai Marina. All other signs are made up. A name can be old, and its place on the wall can be some metres off. There are no logos. Ask a lawyer about trade marks before the game earns money. Houses with a model of their own and malls carry no shop boards. The paving in front of shops is a guess where the map has none.
- Shading creases show on some boot lids up close. Dust strips show where side lanes merge.
- Reference photos guide colours and materials. No photo is in the game, because of licences and the UAE rules on pictures of buildings.

## Rules and law

- 39 of 41 rules and 30 of 31 penalties were checked on official pages on 25 December 2026. The rest have secondary sources: STP-001, RND-002, and the impound days in SHO-002.
- Many rules cite the regulation of 1997. Cabinet Resolution No. 174 of 2026 replaces it on 1 January 2027. We could not open the new text. Compare the rules with it after that date.
- Official sources disagree on some values, such as the bus lane fine and the points for driving too slowly. `docs/UAE_DRIVING_RULES.md` lists each conflict and our choice.
- Salik prices with VAT, the peak hours and the gate list rest on secondary sources.
- The practice test is not the RTA test and has no link to the RTA.
- Get a lawyer's review before you charge money: traffic rules, building images, data licences, consumer law.
- Arabic voice: the model Supertonic 3 has the licence OpenRAIL-M. We read its summary and its rules of use, not the full text. Read the full text before the game earns money. If it does not fit, take `"ar"` out of `langs` of the engine `supertonic` in `pipeline/voice/cast.json` and run `make.py`: the Arabic clips go, and the voice of the device reads Arabic. See `docs/VOICES.md`.

## Game

- All texts exist in English, Arabic and Hindi. No native speaker has read the Arabic and Hindi text yet.
- Street names with more than one Arabic form on the map show in the language the map gives. Commute names stay as you typed them.
- Voices are recorded clips of computer speech. Nobody has listened to them: they were measured and written down by a machine. See `docs/VOICES.md`.
- Navigation by voice: the spoken distance is the nearest of 12 fixed ones, the number of an exit is not spoken, and a street outside the 380 recorded names is not spoken. All three stay on the screen. "Device voice for the rest" in the settings reads them with the voice of your device, which depends on the device.
- Replay shows your car on the real streets. It does not show the other cars and people, because the game does not record them. It keeps the last hour.
- Computer cars do not crash into each other and do not park.
- Fault in a crash is an estimate. The game clears you when you stood still, held your lane, or got hit from behind. The police decide with more facts.
- The test driver makes mistakes. See `TESTING.md`.
- Gangster mode: motorbikes, delivery bikes and bicycles stay with their riders. No showroom sells a car there. Offers have no button on a controller. People who are down disappear after about a minute.
- Police chases are fiction, not the work of a real authority.
- Explore mode: people on foot step aside when they have the time. A person who is hit falls by physics, sits up and walks off. Nobody bleeds or dies and no ambulance comes. Awards for groups of places are not given in Explore mode, they come with the next place seen in a mode with rules.
- Photo spots: the game checks five points over the middle of the place, from near the ground to the top. One of them has to be inside the frame with no house on the line to it. Trees, cars, signs and bridges are not checked, so a palm in front does not stop the photo. The pictures are kept on one device and do not travel with the account, only the list of places does.
- Parcel shift and the small stops in the story: there is one shift, in Business Bay. A door has no marker in the 3D street, the route line and the goal line lead to it. Standing at a door is not checked against parking rules. None of this has been played in a browser yet, only in the simulation without pictures.
- Bad connection in the story: a room file that hangs counts as failed after 12 s without a byte. The people of the story (one file for all of them) have no such limit, and a hanging request is not cancelled, only left behind.
- Desert: the sand near Al Lahbab can be driven in Explore mode. The height data (25 m grid) shows soft hills there, up to 13 m in 200 m and slopes up to 3 degrees, and no dune shapes. So one field of 2 by 2 km has dune shapes from a formula. They are estimated: no real dune stands where one stands in the game. The map data is unchanged. A car has no sideways slip on a slope and does not roll over, so a steep side can be crossed along its length. The grip and drag of sand are estimated. Tyre tracks and footprints last for the newest few hundred marks and change nothing in the ground. Traffic and people stay on the roads.
- Loose leaves, paper, blown sand and dust behind wheels are estimates. How much there is follows the plants, the open sand and the wind of the game, not measurements.
- Desert, second field: 2 by 2 km of low pale dunes south of the Al Qudra lakes (crests up to 9 m) are estimated by the same formula. Also estimated, not from the map: where red sand, pale sand and gravel plains lie, the single shrubs, grass and ghaf trees in empty desert, the heaps of sand behind shrubs, and the four saddled camels beside the road at the Lahbab dunes. The camels, the heaps and the tracks can be seen but not touched.
- Beach: the map gives the shore line. 28 corners that it draws with a sharp bend are rounded with sand (`src/core/bays.ts`), that curve is estimated. Width of the wet strip, the slope of the sea floor, the sand bar 24 m out and the waves are estimated. The low graphics tier has a plain shore without moving foam.
- Streets: where one street parts into two arms less than 2.4 m from each other, the strip between them is drawn as asphalt. The map has only the two middle lines.
- The look ahead at the start of the story lasts 85 seconds on the clock of the game. On a device that draws fewer than ten pictures a second this clock runs slower than a watch.
- No multiplayer, by your decision. You walk in Explore Dubai, and you do not enter houses there. The doors of a car do not swing open when you get in.

## Platforms and server

- Android runs on an emulator only, with its newer graphics driver (`swangle_indirect`). With the older one (`swiftshader_indirect`) the whole emulator stops at the start of a drive. The exact cause is not known. A test on a real, small phone is open.
- The server takes the date of the map from the file time of the manifest. After a fresh copy of the map, the list of open rebuild steps is too short. Rebuild the map before you copy it.
- See the matrix in `DEPLOYMENT.md`. Store builds need your signing keys and developer accounts.
- The server has no password reset by email. It needs a reverse proxy for HTTPS.
- Landmark and sign corrections reach the game after the next map build. A corrected speed limit sign does not change the limit of the road.
- `npm audit` reports issues in build tools only (tar, minimatch, semver, domutils). None ships in the game.
