# Private cars

23 real models, drawn for this game. Trucks, buses, taxis, emergency vehicles and motorbikes are in `data/vehicles_heavy.json`.

This game has no link to the makers of these cars. No maker approved, paid for or checked it. Names of makers and models belong to their owners.

## Names

`data/vehicles.json` holds every name once. `realNames: true` shows the real maker and model. `realNames: false` shows the neutral name in the showroom, the garage and all three languages. No other file needs a change.

**Legal note, not legal advice.** Names, badges and the shape of a car can be protected. The models carry no badge and no maker lettering: a plain disc or bar sits in that place. A lawyer has to check the names and the shapes before the game is sold. The switch covers the names only.

## What was available

Search on 2026-12-25 for free car models with a licence that allows use, change and later sale (CC0 or CC BY).

| Place | Result |
|---|---|
| GitHub and npm | Low detail packs without a real model behind them (Kenney, Quaternius and rgsdev, all CC0) |
| Khronos glTF samples | Toy car and concept car, no model from the streets of Dubai |
| Sketchfab, Poly Pizza, BlendSwap, OpenGameArt, Poly Haven, Free3D, CGTrader | Not reachable from the build machine, so not judged |

No reachable model of a real private car had clear rights. All 23 cars are therefore own work, built from published dimensions. No file, mesh or picture of a third party is inside.

## Cars and sources

Sizes in millimetres: length, width without mirrors, height, then wheelbase. Prices in dirhams are near the UAE list price of late 2026 and are rounded for the game.

| Id | Car | Neutral name | Size | Wheelbase | Price | Source | Level |
|---|---|---|---|--:|--:|---|---|
| `sunny` | Nissan Sunny | Sahil 1.6 | 4496 × 1740 × 1455 | 2618 | 61,500 | uae.yallamotor.com Nissan Sunny 2024; mass from the N18 data sheet | verified_secondary |
| `corolla` | Toyota Corolla | Nakhla | 4630 × 1780 × 1435 | 2700 | 82,000 | Toyota press data, E210 sedan 1.6 | unverified |
| `civic` | Honda Civic | Shamal | 4678 × 1802 × 1415 | 2735 | 99,000 | Honda press data, FE sedan 2.0 | unverified |
| `pajero` | Mitsubishi Pajero | Wadi | 4900 × 1875 × 1870 | 2780 | 99,000 | Mitsubishi press data, V93 3.8 V6; price of a used one | unverified |
| `tucson` | Hyundai Tucson | Rimal | 4630 × 1865 × 1665 | 2755 | 112,000 | Hyundai press data, NX4 long wheelbase 1.6 T | unverified |
| `camry` | Toyota Camry | Wahat 2.5 | 4885 × 1840 × 1445 | 2825 | 114,000 | Toyota press data, XV70 2.5 | unverified |
| `sportage` | Kia Sportage | Rimal S | 4660 × 1865 × 1660 | 2755 | 115,000 | Kia press data, NQ5 long wheelbase 1.6 T | unverified |
| `hilux` | Toyota Hilux | Jabal | 5325 × 1855 × 1815 | 3085 | 128,000 | Toyota press data, Hilux double cab 4.0 V6 | unverified |
| `mini` | MINI Cooper | Bujair | 3821 × 1727 × 1414 | 2495 | 135,000 | MINI press data, F56 Cooper | unverified |
| `jetour` | Jetour T2 | Badia | 4785 × 2006 × 1880 | 2800 | 144,000 | uae.yallamotor.com Jetour T2 2025 | verified_secondary |
| `fortuner` | Toyota Fortuner | Hajar | 4795 × 1855 × 1835 | 2745 | 153,900 | uae.yallamotor.com Toyota Fortuner 2024 4.0; mass from the Toyota data sheet | verified_secondary |
| `modely` | Tesla Model Y | Barq | 4751 × 1921 × 1624 | 2890 | 199,000 | Tesla owner manual and press data, Long Range AWD | unverified |
| `f150` | Ford F-150 | Qafila | 5885 × 2030 × 1961 | 3693 | 215,000 | Ford press data, 2021 SuperCrew 5.5 ft box 3.5 V6 | unverified |
| `mustang` | Ford Mustang GT | Faras | 4789 × 1916 × 1381 | 2720 | 225,000 | Ford press data, S550 GT 5.0 | unverified |
| `yukon` | GMC Yukon | Khali | 5334 × 2057 × 1943 | 3071 | 270,000 | autoblog.com GMC Yukon 2021 SLT 4x4 | verified_secondary |
| `patrol` | Nissan Patrol | Sahra V8 | 5175 × 1995 × 1940 | 3075 | 289,000 | carsales.com.au Patrol 2023 (dimensions); drivearabia.com Patrol 2023 (power, mass) | verified_secondary |
| `lc300` | Toyota Land Cruiser | Liwa | 4985 × 1980 × 1945 | 2850 | 319,000 | Toyota press data, 300 series 3.5 V6 | unverified |
| `x5` | BMW X5 | Zafir | 4922 × 2004 × 1745 | 2975 | 359,000 | BMW press data, G05 xDrive40i | unverified |
| `p911` | Porsche 911 Carrera | Saqr | 4519 × 1852 × 1298 | 2450 | 495,000 | Porsche press data, 992 Carrera | unverified |
| `lx600` | Lexus LX 600 | Majlis | 5100 × 1990 × 1885 | 2850 | 510,000 | Lexus press data, LX 600 | unverified |
| `sclass` | Mercedes-Benz S 500 | Noor | 5289 × 1954 × 1503 | 3216 | 620,000 | Mercedes-Benz press data, V223 S 500 4MATIC | unverified |
| `rangerover` | Land Rover Range Rover | Qasr | 5052 × 2047 × 1870 | 2997 | 740,000 | JLR press data, L460 P530 | unverified |
| `gclass` | Mercedes-Benz G 63 | Hisn | 4873 × 1984 × 1966 | 2890 | 950,000 | Mercedes-Benz press data, W463A G 63 | unverified |

Levels: `verified_secondary` means read on the named page in December 2026. `unverified` means written from memory of the press data and not read again on a page. Check these rows before you quote them.

## Comparison with the real cars

No photo of a real car was at hand during the work: Wikimedia Commons refused the downloads (HTTP 429) and the work stopped there. The shapes follow knowledge of the cars and the published sizes. A person who knows the cars has to compare them with photos.

Known differences:

- One wheel family with changed spokes, colour and size. The real wheel designs are not copied.
- One cabin layout with changed colours, seats and height. The real dashboards are not copied.
- Bumper and lamp details are simpler than on the real cars.
- One trim level and one model year per car.

## How a car is made

1. `src/render/models/cars/<id>.ts` describes one car: outline, sections, lamps, grille, window line, wheels, cabin. Every form of the car comes from this file.
2. `src/render/models/vehicles.ts` builds the car for the player: cabin, instruments, glass, lamps, wheels that turn and steer. 120,000 triangles at most.
3. `src/render/models/lods.ts` builds the car for traffic and parking: near (9,000 triangles at most, with driver and glass), mid (1,600), far (250).
4. `art/build.sh <id>` or `art/build.sh traffic_cars` finishes the meshes in Blender and writes `public/assets/models`.

The taxi and the school car that the story uses are the Camry and the Corolla with a livery, `src/render/models/heavy.ts`.

`src/render/fleet.ts` draws all moving and parked vehicles in one batch, and the glass of the near ones in a second. The distance to the camera sets the level. Medium: full model up to 25 m (8 moving and 6 parked cars at most), middle level up to 80 m, box after that. High: 40 m and 120 m. Low: middle level up to 45 m. Cars behind the camera count as farther away. `share` in the data file sets how often a model appears. `paint` sets its colours.

## Number plates

The plates follow the layout of a private plate of Dubai: code letter, name of the emirate in two scripts, number. The letters and numbers are made up. Every number starts with a zero. As far as we know, real private plates never do (unverified), so a match with a real car is not expected.

## Old saves

Earlier versions had seven invented cars. A save or an account that holds one gets the real car that took its place, with colour, distance and damage. `src/core/carIds.ts` holds the list, and the game, the import and the account merge use it.

| Old | New |
|---|---|
| Mina | MINI Cooper |
| Sahra | Toyota Camry |
| Jabal | Toyota Hilux |
| Wadi | Toyota Fortuner |
| Barq | Tesla Model Y |
| Noor | Mercedes-Benz S 500 |
| Saqr | Porsche 911 Carrera |

## Tests

`tests/vehicles.test.ts` checks the data file, the names, the old saves and the parking sizes. `tests/models.test.ts` checks sizes, budgets, lamps and the shipped files. `tests/sim.test.ts` checks sprint and top speed. `tests/yard.test.ts` drives each car through the yard test.
