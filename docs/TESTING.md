# Testing

| Command | What it proves |
|---|---|
| `npm run typecheck` | Types agree across game, interface, tools |
| `npm test` | All tests below except the browser and Python ones |
| `npm run e2e` | The production build in Chromium, after `npx vite build` |
| `python tests/test_update.py` | Map release: compare, refuse, publish, roll back |
| `python pipeline/update.py validate` | 10 checks on the live map |

## What the tests cover

| File | Content |
|---|---|
| `journeys.test.ts` | The ten required journeys have legal routes: no gap, no wrong way, no banned turn. Lane advice, exits, tolls, rerouting |
| `sim.test.ts` | Car physics against the showroom, braking, no spin, signals, three minutes of busy traffic, same seed gives same drive |
| `drive.test.ts` | Two whole journeys with physics, traffic, guidance and rules on the real map, from start to arrival |
| `missions/all.test.ts` | Slow. Drives all 12 journeys from start to arrival with live traffic. Run `npm run test:missions`, about 100 seconds |
| `profile.test.ts` | Saves, broken saves, full disk, rewards, levels, rule sources, all three languages complete |
| `perf.test.ts` | Meshing, lookup and routing time, and no leftover data after a tile leaves |
| `models.test.ts`, `props.test.ts` | Every model: size, parts, triangle budget, lamps, fallback |
| `server/*.test.ts` | Accounts, saves, corrections, admin and security rules of the server |
| `e2e/drive.mjs` | First start, search in English and Arabic, saves, **the full drive from Al Karama to Burj Khalifa with the results screen**, crash recovery, start without a network |

## Results on 24 December 2026

| Check | Result |
|---|---|
| Game and model tests | 216 passed |
| Browser test | All four parts passed. The car drove 8.2 km and arrived. Score 95, grade A |
| Al Karama to Burj Khalifa, headless | Arrived, 0 reroutes |
| BurJuman to Dubai Mall, headless | Arrived, 0 reroutes |
| All 12 journeys, headless | 12 of 12 arrived, the 124.8 km drive to Hatta included |
| Test driver scores | Six grade A, one grade B, five Fail. See below |
| Map release test | Passed |
| Map validation | 10 of 10 |

The autopilot drives in these tests. It presses the same pedals you do. In the browser test time runs up to 16 times faster, with the same simulation steps.

The test driver is not perfect. In five journeys it made one serious mistake: it touched a car at 10 to 19 km/h, clipped a kerb after a missed turn, or moved into an occupied lane. The game scored these as it scores you. The journeys are Al Mankhool to Airport, Business Bay to JBR, International City to Downtown, Dubai to Hatta and Mirdif to Expo City. Results go to `test-results/missions.txt`.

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
- Hindi and Arabic text by a native speaker.
