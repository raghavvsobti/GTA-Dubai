# Performance

## Measured

On 4 shared CPU cores, Node 22, no GPU. `PERF=out.json npx vitest run tests/perf.test.ts` repeats the first five rows.

| What | Result |
|---|--:|
| Mesh one city tile in a worker, median of 54 | 48 ms |
| Slowest of these tiles | 157 ms |
| Triangles per city tile, median and maximum | 46,790 and 84,217 |
| Load the routing graph of the emirate | 264 ms |
| Route Al Karama to Burj Khalifa, and Festival City to Hatta | 28 ms, 428 ms |
| One simulation step with 43 vehicles, 30 per second | 0.4 to 0.9 ms |
| Draw calls on the high tier in Karama | 122 to 140 |
| Triangles on screen on the high tier | 690,000 to 900,000 |
| Tiles in memory during a 9 km drive | 13 at most |
| Main script, gzip | about 345 KB |

**No frame rate from a real graphics card or phone exists yet.** The build machine draws in software and reaches about 10 frames per second. That number says nothing about your device. Open the game with `?debug` to see your own.

## How it stays fast

- One draw call per kind of object. Lane paint lives in the road shader.
- Workers unzip and mesh. The main thread uploads one tile per frame.
- The game drops tiles behind you and frees their memory. A test checks both.
- Models are Draco files with three detail levels for traffic. Textures are KTX2 and stay compressed on the graphics card.
- Mirrors draw one per frame, in turn, and only in the cockpit.
- The game lowers the tier when frames take too long, and raises it once when there is room.

## Budgets

| Tier | Target device | Goal |
|---|---|--:|
| low | Older phone | 30 fps |
| medium | New phone, office laptop | 60 fps |
| high | Laptop with a graphics card | 60 fps |
| ultra | Gaming PC, 4K textures, 352 MB of texture memory | 60 fps |

These are goals. Nobody has confirmed them on hardware.
