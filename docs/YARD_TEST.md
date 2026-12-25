# Yard test

The game has a practice yard for the five manoeuvres of the parking test for light vehicles in Dubai. The yard belongs to the Dunes Driving Institute, a fictional school. It stands on an empty plot in Al Quoz Industrial Area 2.

**The yard is not on the real map.** It exists only while a session runs, it is never written to the map data, and the text `YARD_TEXT.note` says so on the screen. The game is no official RTA product. A pass here says nothing about the real test.

## What the sources say

Read on 2026-12-25. The session had no access to the pages themselves, so each entry comes from a search result with its excerpt. Nobody has read the full documents yet. For that reason no fact is `verified_primary`, also where the publisher is the RTA.

| Fact | Source | Date of the source | Level |
| --- | --- | --- | --- |
| The yard test has five parts: parallel parking, 60 degree parking, garage parking, hill, sudden braking | [RTA: full automation of the yard test](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/rta+-announces-full-automatio-of-drivers-testing-at-the-smart+yard) | 2019 | verified_secondary |
| The car decides pass or fail with cameras and sensors, without a person | same source, and [Gulf News](https://gulfnews.com/uae/transport/automated-parking-test-for-trainees-launched-in-dubai-1.1933838) | 2019, unknown | verified_secondary |
| 4 or more demerit points fail a manoeuvre, and the learner repeats it | RTA Light Motor Vehicle Handbook, [2019 copy at EDI](https://edi-uae.com/public/uploads/downloads/20190724133013RTA_Handbook_-_Light_Motor_Vehicle_(LMV)_-_English.pdf) | 2019 | verified_secondary |
| The emergency brake exercise runs at 20 to 30 km/h. The driver reacts in under one second and stops within the required distance | same handbook | 2019 | verified_secondary |
| Moving off on an incline and emergency braking are part of the special manoeuvres. The three point turn is practice only | same handbook | 2019 | verified_secondary |
| A touch of the parking lines costs points | [Khaleej Times](https://www.khaleejtimes.com/uae/transport/dubai-smart-test-system-driving-test-errors) | 2026 | verified_secondary |
| Newer yards measure the position of the car to about 2 cm | [Gulf News](https://gulfnews.com/uae/dubai/dubai-driving-tests-get-smarter-with-ai-powered-system-1.500692280) | 2026 | verified_secondary |
| Time limits: parallel 5 minutes, garage 3 minutes, 60 degrees 2 minutes | [Drive Euae](https://driveeuae.com/tips-pass-dubai-rta-parking-test/), [Smashplus](https://www.smashplus.com/blog/post/4965549749337484779/Avoid_these_mistakes_to_pass_in_your_RTA_dubai_parking_test) | unknown | unverified |
| A kerb, cone or pole hit ends the test | same two pages | unknown | unverified |
| A roll back of more than 30 cm on the hill fails | same two pages | unknown | unverified |

No source gave bay sizes, the slope of the hill, the stopping distance or the points for each mistake.

## What the game does

| Item | Value in the game | Basis |
| --- | --- | --- |
| Demerit points | 1, 2 or 4 for each fault. 4 points fail the manoeuvre | limit from the handbook, points for each fault are our own |
| Score | 100 minus 10 for each point, 50 at most after a fail, average over all tasks | our own |
| Parallel bay | car width + 0.85 m, 1.5 x car length + 0.9 m | our own |
| Garage and 60 degree bay | car width + 0.95 m, car length + 0.8 m | our own |
| Direction | reverse into the garage and the parallel bay, forward into the 60 degree bay | our own |
| Corrections that are free | 60 degrees 2, garage 4, parallel 5 changes of direction | our own |
| Time | parallel 300 s, garage 180 s, 60 degrees 120 s | unverified source above |
| Time for hill and brake | 120 s and 90 s | our own |
| Hill | 13 % slope, 1.3 m high, stop at most 1.5 m before the line, handbrake for 2 s | our own |
| Roll back | more than 30 cm costs 2 points, more than 50 cm fails | our own. The unverified pages fail at 30 cm |
| Emergency brake | 30 km/h, a call at a random place, reaction within 1 s, stop within 14 m (18 m in rain) | speed: the handbook excerpt says 20 to 30 km/h. The rest is our own |
| Plot | 90 x 55 m | our own |

All values are constants at the top of `src/game/yard.ts` (`RULE`, `LIMIT`, `MOVES`, `FAULTS`, `layoutYard`). `RULE.brakeKmh` sets the speed of the emergency brake.

## Faults

| Points | Fault |
| --- | --- |
| 1 | no look in the mirror before moving off, no signal before the turn to the bay, one correction too many |
| 2 | no seat belt, a wheel on a line, roll back over 30 cm, brakes before the call, reaction after more than 1 s, over 40 km/h |
| 4 | cone, kerb or wall, time, roll back over 50 cm, no stop at the hill line, stopping distance, 30 km/h not reached, left the area, wrong way round in the bay |

A test runs every task in a row without help lines. The first failed manoeuvre ends it. In practice a failed try starts again from the blue box after three seconds, and the ground shows the way: white dashes forward, yellow dashes in reverse.

A touch of a cone or a kerb is a fault of the yard only. It does no damage to the car and is no collision in the driving record.

## How it works

- `findYard` looks for a level plot beside a small street with no road, building, pavement, water, lamp or tree. `tests/yard.test.ts` proves this for `YARD_AT` on the shipped tiles.
- `YardRun` sets `world.overlay`, the height of the yard ground, and `drive.touch`, the solid things. `dispose` removes both.
- On the hill and in the brake task a held brake pedal does not select reverse (`drive.noReverse`).
- The car waits in the blue box until a pedal goes down (`drive.still`). The automatic gearbox creeps, and a creep is no move off.
- `YardPilot` drives the yard with the pedals and the wheel of a player. The tests use it with every car of the game.
- `YardView` in `src/render/yard.ts` draws the yard in seven draw calls plus the palms. `learnerKit` in `src/render/learner.ts` puts the yellow box on the roof.

## Still to check

1. Read the current RTA handbook in full, and compare the speed of the emergency brake, the points and the time limits.
2. Ask a driving school for bay sizes and for the slope of the hill.
