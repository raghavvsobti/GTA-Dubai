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

All seven are original designs with invented names. Sahra matches the class of a 2.5 litre mid-size sedan. The showroom numbers are the numbers the simulation reaches:

| Car | Class | 0 to 100 km/h | Top speed |
|---|---|--:|--:|
| Mina | Compact | 11.1 s | 178 |
| Sahra | Mid-size sedan | 8.3 s | 209 |
| Jabal | Pickup | 8.7 s | 178 |
| Wadi | SUV | 8.3 s | 200 |
| Barq | Electric | 5.3 s | 196 |
| Noor | Luxury sedan | 6.2 s | 245 |
| Saqr | Sports car | 4.3 s | 305 |

## Tests

`tests/sim.test.ts` checks sprint and top speed against the showroom, braking distance, wet braking, full steering at 54 km/h without a spin, idle creep, reverse, hills and bad input. The test found the first version spinning in every car. Stability control and a new tyre balance fixed it.

## Limits

No tyre heat, no fuel use, no body deformation. Damage lowers condition and costs money.
