# Traffic simulation

**All traffic is simulated. The game has no live traffic and never claims any.**

The code moves everything 30 times per second, inside a circle of 360 m around you.

| File | Job |
|---|---|
| `src/core/traffic.ts` | Drivers: where to go, how fast, who goes first |
| `src/core/ways.ts` | Junctions: which roads belong together, the path of every turn, where to stop |
| `src/core/walkers.ts` | People on foot |
| `src/core/models.ts` | Real sizes, from `data/vehicles.json` and `data/vehicles_heavy.json` |

The high quality setting has up to 160 vehicles and 110 people. Normal density uses 62 % of the vehicles.

## Drivers

- **Following.** Intelligent Driver Model, with a personal speed, headway and acceleration for each driver.
- **Lane changes.** For the next turn, to pass, or to give way to a siren. The driver checks the gap first and signals. One lane takes a little over three seconds. An ambulance or police car goes round who stands in front of it as soon as the lane beside is free.
- **Junctions.** A car enters only when its whole way through is free, with room to stand behind the junction. It keeps the way until its tail has left. A car that waits before one junction holds no other junction after it. Somebody who stands clear of its way does not hold it up.
- **Priority.** The light, then roundabout traffic, then the bigger road. A car that waited long at the line goes next. If it cannot use its turn within 12 seconds, the others go on for a while.
- **Merges.** The driver on the joining lane waits for a gap. After 12 seconds a car on the bigger road slows down and lets one in, with 2 m/s² of braking at most and never on a motorway.
- **Corners.** A car turns where the line of its old lane meets the line of its new one, so it does not jump at the joint of two roads. Before a fork only the lanes beside an exit may take it.
- **Rings.** Each standing car knows whom it waits for. Once a second the simulation looks for cars that wait for each other in a ring. One with a free path goes first. If nobody has one, a car backs up, or first the queue behind it, the last car first. The first car of a queue that has stood for 20 seconds with nothing to wait for goes too. No car vanishes in your view.

## You and the others

- **Start.** No car stands within 60 m behind you when a drive starts.
- **Behind you.** A driver who stops behind you keeps 4 to 5 m.
- **Reverse.** When you are in R, the drivers behind stop 8 m away. One that stands closer backs up, 10 m at most, if the road behind it is clear. If it cannot, it uses the horn once and stays.
- **Fault.** You are at fault when you back into a standing car. You are not when a car rolls into you.
- **Indicator.** Most drivers open a gap when you signal towards their lane.
- **Give way line.** After 10 seconds at the line, drivers who can still stop let you in. At a light this counts from green on.
- **Empty view.** When few cars are on the road ahead of you, new ones start there, out of sight.
- **Mistakes.** Late braking, cutting in, a late exit. The setting depends on the mode. The hazard lessons use them on purpose. A sudden cut-in needs at least 2.6 seconds of room.

## Vehicles

SUVs and sedans are about two thirds of the traffic. The rest are taxis, pickups, vans, delivery riders, buses, trucks, hatchbacks, motorcycles, cyclists, police, road service, ambulances and fire engines. Each has the length and width of its row in the data files. Long vehicles with a hinge bend in the middle.

Some rows name the road classes a vehicle uses. Trucks also keep out of some roads at some hours. The bans are in `data/vehicles_heavy.json`, with source, date and level.

## Signals

Each approach is green on its own, as is common in Dubai. The real timing is not public.

## People

They walk on pavements, more of them in old Dubai and Karama than on the highway. They cross at crossings, on red for cars or in a gap. They do not step out when a driver has no room to stop.

## Tests

- `tests/traffic.test.ts`: three minutes at six places, with the vehicles and people of the high setting. No two vehicles overlap by more than 60 cm. No car passes a red light, waits longer than 120 seconds, appears or vanishes within 170 m. Cars keep their lanes. It also checks sizes, truck bans, crossings, the seed, and that a step takes less than 1.5 ms.
- The same file also checks corners, fair turns at a give way line, the start, the gap behind you, reversing and fault.
- `tests/spots.test.ts`: four places where traffic once locked itself. The car starts 100 m before and has to get past.
- `tests/sim.test.ts`: shorter runs of the same kind.
- `tests/drive.test.ts`: two whole journeys through normal traffic.
- `npm run test:missions`: twenty journeys, twelve missions and one of them with eight more seeds. When a drive does not arrive, the message says where it stands, for how long, and what holds it up.

## Limits

- Traffic outside 360 m does not exist. Cars do not park. Computer cars do not crash into each other.
- The map draws some roads through others at the same height, where in reality one is a bridge. Traffic keeps off the smaller one of the two.
- The map draws some opposite roads too close together. Cars keep right there.
