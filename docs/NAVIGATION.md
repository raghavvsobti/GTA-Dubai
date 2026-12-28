# Navigation

## Search

129 KB of places load at the start: districts, malls, metro stations, landmarks, schools, streets. Search covers English and Arabic names, ignores accents and Arabic spelling variants, and ranks by match and importance.

A mission or place never uses the centre of a building. The pipeline picks the nearest public road or marked entrance a car reaches legally.

## Routes

`RoadGraph.route` runs A* over arcs, so turn bans, one-way roads and U-turn costs are exact. The cost is travel time. Options: avoid highways, prefer highways, avoid Salik. `alternatives` returns up to two more routes that share less than 70 % of the length.

Private roads and unpaved tracks cost more, so a route uses them only at its ends.

## Guidance

`buildManeuvers` turns a route into decisions: turn, exit, keep left or right, merge, roundabout with exit number, U-turn, arrival. `Navigator` follows the car and decides when to speak. Highway exits show the exit number and the sign text when OSM has them.

You leave the route: after 2.2 seconds the game plans again from your position. Slow driving and unclear matches wait longer.

## Maps

- Minimap: turns with you, or north up.
- Full map: canvas, all 285,163 edges, three detail groups, draws in slices.
- Trip view: during a trip the full map opens on the route. `src/game/trip.ts` cuts the line at the car and lists each turn with distance and time. Memory mode shows no route, so the trip view stays closed there.
- Own pins: `src/game/pins.ts`. One pin per spot (3 m), 200 at most, stored in `profile.saved` with kind `mine` and a sign. The cloud save merges them by position.
- 3D: the free camera and the top view of the real scene.

## Voice

The voice comes from the device. English, Arabic and Hindi work where the system has a voice for the language. Text always shows as well.

## Learn my commute

Each clean run raises your familiarity. From 55 % the early announcement stops. From 85 % guidance hides. A wrong turn brings it back.
