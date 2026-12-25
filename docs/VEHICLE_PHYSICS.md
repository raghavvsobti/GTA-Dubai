# Vehicle physics

`src/core/vehicle.ts`, 120 steps per second, no outside engine.

## Model

- Two axles with load transfer under braking and power.
- Side force per axle follows a tyre curve. Braking and power reduce it.
- The front axle has 6 % less side grip, so a car pushes wide before it turns round.
- Engine torque curve, 6 gears, idle creep, engine braking. The electric car has one gear.
- Brakes with ABS, traction control and stability control. You turn ABS and traction control off in the settings.
- Rain cuts grip. Sand, grass and gravel cut it more.
- Suspension for pitch and roll, slope force, air drag.
- Kerbs, barriers and walls push the car back. Hits above 3 km/h count as a collision and damage the car.

## Cars

All 23 private cars are real models. Mass, power, torque, wheelbase, track, tyre size, drive and drag come from `data/vehicles.json`, which also holds the source and the level of proof of each row. `src/core/vehicle.ts` reads that file. One number per car is not published: `EFF`, the share of the engine power that reaches the wheels. It is set so that the simulated sprint matches the published one. Each car reaches its sprint and top speed within 2 %.

| Car | Mass | Power | Drive | 0 to 100 km/h | Top speed |
|---|--:|--:|---|--:|--:|
| Nissan Sunny | 1,130 kg | 118 hp | FWD | 10.6 s | 190 |
| Toyota Corolla | 1,330 kg | 121 hp | FWD | 10.9 s | 195 |
| Honda Civic | 1,330 kg | 158 hp | FWD | 9.2 s | 200 |
| Mitsubishi Pajero | 2,110 kg | 250 hp | AWD | 10.0 s | 190 |
| Hyundai Tucson | 1,590 kg | 180 hp | AWD | 9.0 s | 200 |
| Toyota Camry | 1,530 kg | 204 hp | FWD | 8.3 s | 210 |
| Kia Sportage | 1,580 kg | 180 hp | AWD | 9.0 s | 200 |
| Toyota Hilux | 2,020 kg | 235 hp | AWD | 9.9 s | 175 |
| MINI Cooper | 1,205 kg | 136 hp | FWD | 7.9 s | 210 |
| Jetour T2 | 1,920 kg | 254 hp | AWD | 8.9 s | 185 |
| Toyota Fortuner | 2,060 kg | 235 hp | AWD | 9.6 s | 180 |
| Tesla Model Y | 2,003 kg | 378 hp | AWD | 5.0 s | 217 |
| Ford F-150 | 2,200 kg | 400 hp | AWD | 6.2 s | 180 |
| Ford Mustang GT | 1,750 kg | 460 hp | RWD | 4.6 s | 250 |
| GMC Yukon | 2,490 kg | 355 hp | AWD | 7.9 s | 180 |
| Nissan Patrol | 2,745 kg | 400 hp | AWD | 6.9 s | 210 |
| Toyota Land Cruiser | 2,520 kg | 409 hp | AWD | 6.8 s | 210 |
| BMW X5 | 2,135 kg | 340 hp | AWD | 5.5 s | 243 |
| Porsche 911 Carrera | 1,505 kg | 385 hp | RWD | 4.2 s | 293 |
| Lexus LX 600 | 2,660 kg | 409 hp | AWD | 6.9 s | 210 |
| Mercedes-Benz S 500 | 2,065 kg | 449 hp | AWD | 4.9 s | 250 |
| Land Rover Range Rover | 2,585 kg | 530 hp | AWD | 4.6 s | 250 |
| Mercedes-Benz G 63 | 2,560 kg | 585 hp | AWD | 4.5 s | 220 |

The game does not reward the top speed. The limits of the road count for every car.

## Tests

`tests/sim.test.ts` checks sprint and top speed against the showroom, braking distance, wet braking, full steering at 54 km/h without a spin, idle creep, reverse, hills and bad input. The test found the first version spinning in every car. Stability control and a new tyre balance fixed it.

## Limits

No tyre heat, no fuel use, no body deformation. Damage lowers condition and costs money.
