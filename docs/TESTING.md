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
| `profile.test.ts` | Saves, broken saves, full disk, rewards, levels, rule sources, all three languages complete |
| `perf.test.ts` | Meshing, lookup and routing time, and no leftover data after a tile leaves |
| `models.test.ts`, `props.test.ts` | Every model: size, parts, triangle budget, lamps, fallback |
| `server/*.test.ts` | Accounts, saves, corrections, admin and security rules of the server |
| `e2e/drive.mjs` | First start, search in English and Arabic, saves, **the full drive from Al Karama to Burj Khalifa with the results screen**, crash recovery, start without a network |

## Results on 24 December 2026

| Check | Result |
|---|---|
| Game and model tests | 213 passed |
| Browser test | All four parts passed. The car drove 9.0 km and arrived |
| Al Karama to Burj Khalifa, headless | Arrived, 0 reroutes |
| BurJuman to Dubai Mall, headless | Arrived, 0 reroutes |
| Map release test | Passed |
| Map validation | 10 of 10 |

The autopilot drives in these tests. It presses the same pedals you do. In the browser test time runs up to 16 times faster, with the same simulation steps.

## Not tested

- A real graphics card, phone, tablet, wheel or gamepad.
- Driving feel with a human. This needs you.
- The other eight required journeys from start to end. Their routes pass, the full drives have not run.
- PostgreSQL schema.
- Hindi and Arabic text by a native speaker.
