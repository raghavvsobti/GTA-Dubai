# Lane intelligence

## Where lane data comes from

1. OSM tags `lanes`, `lanes:forward`, `lanes:backward`, `turn:lanes`. They cover 6,201 km, 25 % of the network.
2. An estimate from road class, one-way state and neighbours for the rest. Bit 1 marks it.

## Which lane is right

For each decision point the game picks the first rule that applies:

1. `turn:lanes` from the map. Trust: mapped.
2. Exit geometry. The lanes of the ramp leave on the ramp's side. If the main road loses the same number of lanes, those lanes are exit only.
3. Turn direction. A right turn uses the right lanes, a left turn uses the left lanes.
4. Unknown. The game then gives no lane advice.

`carryLanes` moves the answer back to the current road when the lane count changes on the way. New lanes appear on the side of the turn.

## Advice

- The strip shows one cell per lane. Bright lanes are good.
- "Move right 2" counts the changes you need.
- One calm lane change takes about 7 seconds, more in dense traffic. The advice starts early enough for all changes plus 22 seconds, with 160 m as the minimum.
- When a change is no longer safe, the instructor says to stay in lane and drive on. The route then adapts. You lose no points for a safe miss.

## Honest limits

No open source lists verified lane arrows for all of Dubai. The project has no verified lane data from a survey, and the interface never claims it.
