# Testing

| Command | What it proves |
|---|---|
| `npm run typecheck` | Types agree across game, interface, tools |
| `npm test` | All tests below except the browser and Python ones |
| `npm run e2e` | The production build in Chromium, after `npx vite build` |
| `node tests/e2e/drive.mjs --browser firefox --only start,short` | Start screen, short drive and replay in Firefox. `webkit` runs the engine of Safari |
| `python tests/test_overrides.py` | Landmark and sign corrections: apply, survive a new import, report stale ones |
| `python tests/test_network.py` | Which roads the map build keeps |
| `python tests/test_update.py` | Map release: compare, refuse, publish, roll back |
| `python pipeline/update.py validate` | 10 checks on the live map |

## What the tests cover

| File | Content |
|---|---|
| `journeys.test.ts` | The ten required journeys have legal routes: no gap, no wrong way, no banned turn. Lane advice, exits, tolls, rerouting |
| `sim.test.ts` | Car physics against the showroom, braking, no spin, signals, three minutes of busy traffic, same seed gives same drive |
| `drive.test.ts` | Two whole journeys with physics, traffic, guidance and rules on the real map, from start to arrival |
| `missions/all.test.ts` | Slow. Drives all 12 journeys from start to arrival with simulated traffic, then Al Karama to Burj Khalifa with eight more traffic patterns. Run `npm run test:missions`, about 150 seconds on four cores |
| `profile.test.ts` | Saves, broken saves, full disk, rewards, levels, rule sources, all three languages complete |
| `lang.test.ts` | Every mission, lesson, achievement, rule, car, home, area and interface key exists in English, Arabic and Hindi, with the same numbers in it |
| `replay.test.ts` | Play, pause, seek, speed, marks, a drive too long to keep, a car that was put back on the road |
| `intact.test.ts` | Nothing solid stands in a lane: posts, lamps, trees, rails, walls, houses, kerbs, columns. 30 tiles, or the whole map with `npm run test:roads` before a release |
| `perf.test.ts` | Meshing, lookup and routing time, and no leftover data after a tile leaves |
| `models.test.ts`, `props.test.ts` | Every model: size, parts, triangle budget, lamps, fallback |
| `server/*.test.ts` | Accounts, saves, corrections, admin and security rules of the server |
| `e2e/drive.mjs` | First start, search in English and Arabic, saves, a short drive with its review and replay by key and pointer, **the full drive from Al Karama to Burj Khalifa with the results screen**, crash recovery, start without a network |

## Results on 24 December 2026

| Check | Result |
|---|---|
| Game and model tests | 216 passed |
| Browser test | All five parts passed. The car drove 8.2 km and arrived. Score 95, grade A |
| Al Karama to Burj Khalifa, headless | Arrived, 0 reroutes |
| BurJuman to Dubai Mall, headless | Arrived, 0 reroutes |
| All 12 journeys, headless | 12 of 12 arrived, the 124.8 km drive to Hatta included |
| Al Karama to Burj Khalifa, eight more traffic patterns | 8 of 8 arrived |
| Test driver scores, 20 drives | 17 grade A, one B, one C, one Fail. See below |
| Map release test | Passed |
| Map validation | 10 of 10 |

The autopilot drives in these tests. It presses the same pedals you do. In the browser test time runs up to 16 times faster, with the same simulation steps.

The test driver is not perfect. In 20 drives it touched another car twice, at 4 and 13 km/h, and a barrier once at 5 km/h. One of these ended in a Fail. In four drives it stopped inside a junction while it waited for a gap. The Hatta drive scored 80, mostly for slow driving in the left lane. The game scored these as it scores you.

## Firefox and Safari

The `engines` job in `.github/workflows/build.yml` runs the start screen, a short drive and the replay in two more browsers. Firefox runs on Linux. WebKit runs on macOS, which is the closest a build machine gets to Safari. Neither browser runs on the machine that wrote this. Read the result of that job before you call them supported.

`short` drives for 50 seconds of game time with the belt open, so the review has a mistake. It then plays the whole drive, pauses, moves by key, changes speed, presses the bar and jumps to a mark. It also prints the graphics driver and checks that the picture is not blank. On 25 December 2026 it passed in Chromium 159 with a software renderer.

Every browser job installs the Playwright version in `PLAYWRIGHT` at the top of the workflow.

The game needs Safari 16.4, Firefox 114 or Chrome 94. An older browser without gzip support gets a message that says so.

## Faults these drives found, now fixed

- 25 of 496 motorway exits said "left" for a ramp on the right. Guidance now looks at where a ramp goes, not at its first metre.
- A wide junction counted as three red lights. Routes took slip roads to avoid it.
- Routes used a hairpin between two single lanes, which no car makes.
- A start on a two-way street began with a U-turn at a dead end.
- Traffic drove into you and the game blamed you. A crash you did not cause no longer counts.
- Waiting at a red light near a road joint counted as stopping in a live lane.
- Roads under buildings had walls in some places.

## Not tested

- A real graphics card, phone, tablet, wheel or gamepad.
- Driving feel with a human. This needs you.
- PostgreSQL schema.
- Safari on a real iPhone, iPad or Mac. The voice, the sound after a phone call and the full screen mode need a look there.
- A gamepad in Firefox on Linux and macOS. It can report other button numbers.
- Hindi and Arabic text by a native speaker.
