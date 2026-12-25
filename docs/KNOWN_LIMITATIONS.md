# Known limitations

## Map

- No person has checked any district on the ground. All 585 have the status `unverified`.
- 73 % of the network has an estimated lane count. 83 % has an estimated speed limit. The game marks both.
- The mission route Al Karama to Burj Khalifa has open questions. `ROUTE_KARAMA_BURJ.md` lists them.
- A stop or give-way point on a two-way road counts for both directions in the game. The map knows the right direction. This affects 40 points.
- On 13 km of dual carriageway the two directions overlap by more than one lane. The mapped lane count needs more room than the mapped centre lines give. Oncoming cars can touch your side there.
- 24 pieces of road, mostly desert tracks, lie past the edge of the map. No route uses them.
- Bridge and tunnel heights come from layer order.
- Building heights without a map value are estimated. Roof shapes and facades are plausible, not real.
- Recent road changes appear only after someone maps them in OpenStreetMap.
- Signal timing is simulated.

## Graphics

- Nobody has measured a frame rate on a real graphics card or phone.
- Shop signs show invented strokes. Real brands need permission.
- Shading creases show on some boot lids up close. Dust strips show where side lanes merge.
- Reference photos guide colours and materials. No photo is in the game, because of licences and the UAE rules on pictures of buildings.

## Rules and law

- 39 of 41 rules and 30 of 31 penalties were checked on official pages on 25 December 2026. The rest have secondary sources: STP-001, RND-002, and the impound days in SHO-002.
- Many rules cite the regulation of 1997. Cabinet Resolution No. 174 of 2026 replaces it on 1 January 2027. We could not open the new text. Compare the rules with it after that date.
- Official sources disagree on some values, such as the bus lane fine and the points for driving too slowly. `docs/UAE_DRIVING_RULES.md` lists each conflict and our choice.
- Salik prices with VAT, the peak hours and the gate list rest on secondary sources.
- The practice test is not the RTA test and has no link to the RTA.
- Get a lawyer's review before you charge money: traffic rules, building images, data licences, consumer law.

## Game

- All texts exist in English, Arabic and Hindi. No native speaker has read the Arabic and Hindi text yet.
- Street names with more than one Arabic form on the map show in the language the map gives. Commute names stay as you typed them.
- The voice depends on the voices of your device.
- Replay shows your car on the real streets. It does not show the other cars and people, because the game does not record them. It keeps the last hour.
- Computer cars do not crash into each other and do not park.
- Fault in a crash is an estimate. The game clears you when you stood still, held your lane, or got hit from behind. The police decide with more facts.
- The test driver makes mistakes. See `TESTING.md`.
- No multiplayer and no walking, by your decision.

## Platforms and server

- See the matrix in `DEPLOYMENT.md`. Store builds need your signing keys and developer accounts.
- The server has no password reset by email. It needs a reverse proxy for HTTPS.
- Landmark corrections and direction, stop and give-way signs reach the map after the next map build. Other sign kinds reach the map files and the admin map, but the game does not draw them yet.
- `npm audit` reports issues in build tools only (tar, minimatch, semver, domutils). None ships in the game.
