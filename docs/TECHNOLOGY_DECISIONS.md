# Technology decisions

## Engine

The game must run in a browser, as a PWA, and on Android, iOS, Windows, macOS and Linux, from one code base, with free tools.

| Engine | Web | One code base | Cost | Why not |
|---|---|---|---|---|
| **three.js r188** | Native | Yes | MIT | Chosen |
| Babylon.js 9 | Native | Yes | Apache 2.0 | Three times the download, higher cost per frame in our test |
| Unity | Large WebAssembly build | Yes | Licence terms per seat | Heavy web build. Needs its editor and a licence in every build |
| Godot 4 | WebAssembly, WebGL2 only | Yes | MIT | The web export lacks its best renderer. A tile streamer in script would be slower to write and test |
| Unreal 5 | No supported web export | No | Royalty terms | No web |
| Raw WebGPU | Native | Yes | Free | Not present on every target yet. We would write an engine first |

The rows for Unity, Godot and Unreal are a desk comparison. We measured only the two web engines.

### Measured: three.js against Babylon.js

`node tools/bench/run.mjs` builds the same scene in both: four real tiles around Downtown, 238,640 triangles, 31 draw calls, a physically based material per mesh and 500 moving instances.

| | three.js | Babylon.js |
|---|--:|--:|
| Engine and scene code, gzip | 140 KB | 467 KB |
| Data ready to first frame | 77 to 90 ms | 304 to 373 ms |
| JavaScript per frame, median | 0.5 to 0.8 ms | 1.1 to 1.9 ms |
| JavaScript per frame, 95th percentile | 1.8 to 2.8 ms | 3.9 to 5.6 ms |

Setup: headless Chromium on 4 shared CPU cores with software rendering, two runs. The numbers show JavaScript and download cost. They say nothing about GPU speed.

## WebGL2 or WebGPU

WebGL2. It runs on every target today. Our own shader patches use GLSL. A move to the WebGPU renderer of three.js needs a rewrite of `src/render/materials.ts` and `post.ts`. The rest stays.

## Other choices

| Need | Choice | Reason |
|---|---|---|
| Language | TypeScript 7 | One type system for the game, the interface and the server |
| Interface | Preact 11 | 4 KB, normal HTML, works with screen readers |
| Physics | Own code, 120 Hz | A road car needs tyres and roads, not a rigid body engine. It runs the same in tests |
| Traffic | Own code, IDM model | SUMO does not run in a browser |
| Routing | Own A* over typed arrays | Works offline. The whole emirate takes about 20 MB in memory |
| Map format | Own 1 km tiles | Lanes, kerbs and signs need more than map vector tiles hold |
| Models | TypeScript builders, finished in Blender 5.3, Draco | Every model is ours. No asset licence |
| Textures | Own script, KTX2, up to 4096 px | Small in GPU memory, no outside licence |
| Desktop | Electron 45 | Same Chromium on three systems |
| Mobile | Capacitor 9 | Uses the system web view and keeps one build |
| Server | Node 22 with SQLite, no packages | Free to run on one small machine. A PostgreSQL schema exists for growth |
