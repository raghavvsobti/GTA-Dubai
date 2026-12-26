# Lane intelligence

## Where lane data comes from

1. OSM tags `lanes`, `lanes:forward`, `lanes:backward`, `turn:lanes`. They cover 6,706 km, 27 % of the network. On main roads they cover 53 %.
2. Reviewed corrections in `data/overrides`. They beat the tags. `survey.json` holds lane counts from dashcam pictures and RTA announcements, each with its evidence.
3. The nearest mapped piece of the same one-way road, up to 1.5 km away. Bit 1 marks it as an estimate.
4. An estimate from road class and one-way state for the rest. Bit 1 marks it.

The map sometimes contradicts itself. The pipeline then trusts less, not more:

- The arrows list another number of lanes than `lanes`. The arrows go away and the count becomes an estimate.
- A two-way road has an odd lane count and no split per direction. The split is an estimate.
- A lane has a left or right arrow, but the road goes on with fewer lanes and no road leaves for 300 m. The arrows go away. The count becomes an estimate from the same road. This affects 28 edges. Two are the bridge of Sheikh Khalifa Bin Zayed Street over Sheikh Rashid Road, one per direction.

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
- A left turn into a road with two carriageways crosses the first one before it turns. The advice for the turn uses the "left" arrow before the junction.
- When a change is no longer safe, the instructor says to stay in lane and drive on. The route then adapts. You lose no points for a safe miss.

## Honest limits

No open source lists verified lane arrows for all of Dubai. The project has no survey on the ground, and the interface never claims one. Dashcam pictures from KartaView cover parts of seven main roads up to October 2023. [MAP_VALIDATION.md](MAP_VALIDATION.md) lists what agrees, what we corrected and what stays open.
