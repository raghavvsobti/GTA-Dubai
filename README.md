# Drive Dubai

![Dusk on the way to Sheikh Zayed Road, with the Museum of the Future ahead. Screenshot from the game, ultra tier.](docs/images/museum-dusk.jpg)

![A villa street in the morning, with date palms and parked cars. Screenshot from the game, ultra tier.](docs/images/villa-street.jpg)

Explore Dubai in a game. The whole emirate stands open in 3D on its real road network: take any car, get out and walk, find the places, take a job, see day turn to night. Beside it runs a story: you land with one suitcase and make the city your home, licence and road test included.

The map holds 25,026 km of road, built from open data. No road on it is invented. Where the source has no lane count or speed limit, the game estimates it and says so on screen. Facades, trees along the kerb and parked cars are generated.

**This is a game. It is not an official RTA product, and its practice test is not an RTA test. All traffic is simulated.**

## Start

```
npm install
npm run dev
```

Open http://localhost:5173. Pick "Explore Dubai".

| Key | Action |
|---|---|
| WASD or arrows | Drive, walk |
| Enter or F | Get out of the car, get in |
| Mouse | Click once, then move it to look around |
| Shift | Run |
| Space | Handbrake, on foot: jump, or climb over something low |
| V, C | Next view, look back |
| E, H, Q | Horn, headlights, next radio station |
| Z, X, J | Indicators, hazard lights |
| N | Seat belt |
| M, Esc | Map, pause |

You change every key in the settings. A gamepad, a wheel and touch work too.

Add `?auto&m=karama-burj` to the address to watch the car drive the mission by itself.

## Commands

| Command | Result |
|---|---|
| `npm test` | Tests for routes, physics, traffic, saves, models, server |
| `npm run build`, then `npm run e2e` | The full drive in a real browser |
| `npm run desktop` | Desktop app from `dist/` |
| `npm run server` | Optional server for accounts and map corrections |
| `python pipeline/update.py check` | Asks for newer map data |

You need Node 22 or later. Android and iOS builds need Node 24. The map pipeline needs Python 3.13.

## Tech stack

The game runs on its own engine code, written in TypeScript on top of three.js. One code base serves the web, desktop and phones. A PDF version for sharing: [Drive Dubai, the technology](docs/drive-dubai-tech.pdf).

| Part | Technology |
|---|---|
| Language | TypeScript 7 for game, interface and server. Python 3.13 for the map tools |
| 3D graphics | three.js r188 on WebGL2, own GLSL shaders, multisampling, ambient occlusion, bloom |
| Interface | Preact 11, in English, Arabic and Hindi |
| Build | Vite 8, Node.js |
| Physics | Own car model at 120 steps per second |
| Traffic | Own simulation on the IDM car-following model, with traffic lights and people |
| Navigation | Own A* route search over the whole road network. It works offline |
| Models | Built in code, finished in Blender 5.3, compressed with Draco. Cars have three detail levels |
| Textures | PBR materials up to 4K, compressed with KTX2 |
| Map data | OpenStreetMap, Overture Maps, AWS Terrain Tiles, Copernicus Sentinel ground colour |
| Map pipeline | GDAL through rasterio, shapely, pyproj, pyarrow, osmium |
| Voices | Kokoro-82M for English and Hindi, Supertonic 3 for Arabic. Computer speech |
| Accounts and cloud save | Node.js API, Postgres on Neon, passwords stored as scrypt hashes |
| Hosting | Vercel. The game installs as a web app and has an offline mode |
| Desktop apps | Electron 45 for Windows, macOS and Linux |
| Phone apps | Capacitor 9 for Android and iOS |
| Tests | Vitest and Playwright, 14 jobs on GitHub Actions |

Reasons and measurements: [Technology decisions](docs/TECHNOLOGY_DECISIONS.md). Structure: [Architecture](docs/ARCHITECTURE.md).

## Documents

Start with [Product vision](docs/PRODUCT_VISION.md), [Architecture](docs/ARCHITECTURE.md) and [Known limitations](docs/KNOWN_LIMITATIONS.md).

- Map: [Sources](docs/MAP_DATA_SOURCES.md), [Licences](docs/MAP_LICENSING.md), [Pipeline](docs/GIS_PIPELINE.md), [Validation per district](docs/MAP_VALIDATION.md), [World generation](docs/WORLD_GENERATION.md)
- Driving: [Lane intelligence](docs/LANE_INTELLIGENCE.md), [Navigation](docs/NAVIGATION.md), [Physics](docs/VEHICLE_PHYSICS.md), [Traffic](docs/TRAFFIC_SIMULATION.md), [UAE rules](docs/UAE_DRIVING_RULES.md)
- Game: [Gameplay](docs/GAMEPLAY.md), [Story](docs/STORY.md), [Licence journey](docs/LICENCE_JOURNEY.md), [Theory test](docs/THEORY_TEST.md), [Yard test](docs/YARD_TEST.md), [99 places](docs/SIGHTS.md), [Accounts](docs/ACCOUNTS.md), [Missions](docs/MISSIONS.md), [Voices](docs/VOICES.md), [Design system](docs/DESIGN_SYSTEM.md), [Visual reference](docs/VISUAL_REFERENCE.md)
- Engineering: [Technology decisions](docs/TECHNOLOGY_DECISIONS.md), [Performance](docs/PERFORMANCE.md), [Testing](docs/TESTING.md), [Deployment](docs/DEPLOYMENT.md), [API](docs/API_SPECIFICATION.md), [Database](docs/DATABASE_SCHEMA.md), [Costs](docs/INFRASTRUCTURE_COSTS.md)
- Plan: [Roadmap](docs/ROADMAP.md), [Changelog](docs/CHANGELOG.md)

## Licences

Map data © OpenStreetMap contributors (ODbL) and Overture Maps Foundation. Ground colour contains modified Copernicus Sentinel data 2026. Models and textures were made for this project.

Voices: the recorded clips are computer speech, made ahead of time with Kokoro-82M (model and voices Apache 2.0, English and Hindi) and Supertonic 3 (model OpenRAIL-M, code MIT, Arabic). No voice is a real person. OpenRAIL-M is free also for a sold product and comes with rules of use. Its full text was not read when the clips were made: read it before the first sale. Details, the models that were turned down and the switch for Arabic are in [Voices](docs/VOICES.md) and `public/assets/voice/LICENSE.txt`.
