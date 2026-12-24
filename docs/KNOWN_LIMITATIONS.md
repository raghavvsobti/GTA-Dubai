# Known limitations

## Map

- No person has checked any district on the ground. All 585 have the status `unverified`.
- 75 % of the network has an estimated lane count. 83 % has an estimated speed limit. The game marks both.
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

- All 40 rules rest on secondary sources. The official sites were not reachable from the build machine. Check each rule against the law before you rely on it.
- The practice test is not the RTA test and has no link to the RTA.
- Get a lawyer's review before you charge money: traffic rules, building images, data licences, consumer law.

## Game

- Mission texts are in English only. Menus, guidance and coaching exist in English, Arabic and Hindi. The Arabic and Hindi text needs a native speaker.
- The voice depends on the voices of your device.
- Replay shows the moment around a mistake. It has no timeline.
- Computer cars do not crash into each other and do not park.
- Fault in a crash is an estimate. The game clears you when you stood still, held your lane, or got hit from behind. The police decide with more facts.
- The test driver makes mistakes. See `TESTING.md`.
- No multiplayer and no walking, by your decision.

## Platforms and server

- See the matrix in `DEPLOYMENT.md`. Store builds need your signing keys and developer accounts.
- The server has no password reset by email. It needs a reverse proxy for HTTPS.
- Corrections of type `landmark` and `sign` do not reach the map yet.
- `npm audit` reports issues in build tools only (tar, minimatch, semver, domutils). None ships in the game.
