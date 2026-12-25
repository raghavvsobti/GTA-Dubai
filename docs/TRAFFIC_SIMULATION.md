# Traffic simulation

**All traffic is simulated. The game has no live traffic and never claims any.**

`src/core/traffic.ts` moves up to 110 vehicles within 480 m of you, 30 times per second.

- Following: Intelligent Driver Model with a personal speed, headway and acceleration for each driver.
- Lane changes: for the next turn, to pass, or to give way to a siren. The driver checks the gap first and signals.
- Signals: one approach at a time, as is common in Dubai. The real timing is not public.
- Priority: roundabout traffic first, then the bigger road. A car that stands for 45 seconds and is far from you leaves the simulation.
- Kinds: sedan, SUV, hatchback, pickup, van, taxi, bus, truck, motorcycle, delivery rider, police, ambulance and cyclist. 13 models.
- Mistakes: late braking, cutting in, a late exit. The setting depends on the mode. The hazard lessons use them on purpose.
- People walk on pavements and cross at crossings. They wait for the signal. They do not step out when a driver has no room to stop.
- Density: empty, light, normal, busy, jam. Rush hour missions raise it.

## Tests

`tests/sim.test.ts` runs busy traffic for three minutes and checks: every value stays a number, cars do not drive through each other, no jam lasts for ever, no car passes a red light. Two cars that brush each other at a tight turn are tolerated, up to two pairs in three minutes.

`tests/drive.test.ts` drives two whole journeys through normal traffic. `npm run test:missions` drives all twelve.

Each car also looks 1.8 seconds ahead along its own path and yours. It brakes when the two would meet. A sudden cut-in, used to train hazard awareness, needs at least 2.6 seconds of room.

## Limits

Traffic outside 480 m does not exist. Cars do not park. Crashes between computer cars do not happen.
