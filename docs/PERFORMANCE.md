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
| Draw calls on the high tier, five places in the city | 185 to 236 |
| Triangles on screen on the high tier | 1.2 to 3.8 million |
| Tiles in memory during a 9 km drive | 13 at most |
| Main script, gzip | about 345 KB |

After the change that keeps every lane free, on the high tier:

| Place | Draw calls | Triangles |
|---|--:|--:|
| Mall | 288 | 3.15 million |
| Cut | 297 | 2.57 million |
| Cut 2 | 140 | 0.87 million |
| Passage | 174 | 1.26 million |
| Kerb | 154 | 2.05 million |

The function `buildTile` took about 1.0 to 1.5 times the CPU time of the older code. This comes from four tiles on a busy machine.

**No frame rate from a real graphics card or phone exists yet.** The build machine draws in software and reaches about 10 frames per second. That number says nothing about your device. Open the game with `?debug` to see your own.

## How it stays fast

- One draw call per kind of object. Lane paint lives in the road shader.
- Workers unzip and mesh. The main thread uploads one tile per frame.
- The game drops tiles behind you and frees their memory. A test checks both.
- Models are Draco files with three detail levels for traffic. Textures are KTX2 and stay compressed on the graphics card.
- The sun has three shadow rings: 24 m, 105 m and 620 m wide around you. The near ring redraws each frame, the middle one every second frame, the wide one every 14 frames. Only buildings, walls and landmarks draw into the wide ring.
- Balconies are instances in cells of 250 m. The game draws them up to 130 m (medium), 300 m (high) or 480 m (ultra). The low tier has none.
- Car paint mirrors the street on high and ultra. The game redraws one side of the reflection cube at a time.
- Water drops, mist, leaves in the wind, blown sand and what wheels throw up move on the graphics chip, one draw call for each kind. The amounts for low, medium, high and ultra stand in `src/render/waterDrops.ts`, `drift.ts` and `rain.ts`. Reduced motion takes about two thirds of the drops, leaves and sand away.
- A tree and its far picture change places over 14 m, grain by grain.
- Grass blades are one draw call: up to 16,000 tufts within 26 m on high, 34,000 within 36 m on ultra. Placing them takes about 1 ms per frame for 16 frames, once per 5 m of travel. Medium and low show the ground picture alone.
- Mirrors draw one per frame, in turn, and only in the cockpit.
- The frame rate decides the resolution, then the tier. See the next part.

## Picture size and frame rate

`src/render/resolution.ts` works out the pixels, `src/game/governor.ts` holds the frame rate, `src/render/post.ts` draws the frame.

- The canvas has the real pixels of the screen, up to 2160 lines. Ultra and the setting Native take every pixel of a larger screen. Before, a tier capped the pixel ratio: a phone with ratio 3 drew 852 x 393 of its 2556 x 1179 pixels.
- Setting Resolution: Auto, 1080p, 1440p, 4K, Native. A fixed choice is drawn exactly and never above the screen. The settings screen shows the number, for example "Draws 3840 x 2160".
- On Auto the scene is drawn at 100, 85, 75, 66, 58 or 50 percent of that size in each direction. The last pass stretches it to the canvas with a Catmull-Rom filter and sharpens it. Text and HUD are DOM and stay sharp.
- Frames below 82 percent of the target for three seconds take one step of resolution away. Far below, the step is as large as the missing frames ask for. A tier above low never goes under 66 percent. Then a phone gives up a quarter of the far streets, then the tier goes down.
- Steady frames give the pixels back, then try the next tier, up to ultra. A step up that fails is undone and not tried again for one minute, then two, then four. A tier on trial loads its large textures only after it has held for 30 seconds.
- The target is 60, or the FPS cap of the player.
- What a graphics chip held is stored in localStorage `dd.gfx` and used at the next start. An unknown chip starts on high on a computer and medium on a phone. Software rendering starts on low.
- `?q=high` fixes the tier and the size, so tools get the same pixels every time. `?res=auto` (or 1080, 1440, 2160, native) sets the resolution for one run.
- Edges: MSAA with 2 samples on medium and 4 on high and ultra (2 on high above 6 million pixels), then FXAA on medium and SMAA on high and ultra on the finished picture.
- Occlusion from depth at half size on medium (4 directions, 3 steps), high and ultra (6 directions, 4 steps).
- The camera button draws the frame once more, 3840 pixels wide on a computer, with 4 samples, occlusion, bloom, SMAA and 4096 shadow maps, whatever the tier.

## How textures arrive

`src/render/textures.ts` loads up to six files at once, in the order the camera sees them.

| Rank | What | Size |
|--:|---|---|
| 0 | Asphalt and paving | 512 |
| 1 | Shop boards, rooms behind glass, shop fronts and windows | 2048, 1024, 1024 |
| 2 | New asphalt, sand, plaster, concrete, kerb | 512 |
| 3 | The other ground sets | 512 |
| 4 to 6 | Everything again in the size of the tier | up to 4096 |

- Ranks 0 to 2 are the near set. The loading screen waits for them. Its bar counts bytes.
- Until a file is here, its average colour and roughness stand in for it. `art/textures/means.py` writes them to `src/render/textureMeans.ts`. Run it after you pack a texture.
- A new picture grows from blurred to sharp within 200 ms.
- A file that fails is tried three times. After that the game asks again every 30 seconds, when the network is back, and when you come to a new place.
- `game.debug.texturesReady` is true when every texture and every ground picture around you is in its final size. Wait for it before you take a picture. `game.debug.textures` lists what is lost.

## Budgets

| Tier | Target device | Goal |
|---|---|--:|
| low | Older phone | 30 fps |
| medium | New phone, office laptop | 60 fps |
| high | Laptop with a graphics card | 60 fps |
| ultra | Gaming PC, 4K textures, 352 MB of texture memory | 60 fps |

These are goals. Nobody has confirmed them on hardware.
